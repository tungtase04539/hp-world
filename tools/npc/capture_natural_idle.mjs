// Bounded, offline Metal capture; laptop encodes the 240 JPEGs to MP4.
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { fileURLToPath } from 'node:url';
import { execFileSync, execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { PW_URL } from '../qa/pw.mjs';
import { acquireGpu, gpuChromeArgs } from '../qa/gpulock.mjs';
import { pinnedAsset } from './extract_n1_idle.mjs';
const root=path.resolve(fileURLToPath(new URL('../../',import.meta.url))),out=process.argv[2];
if(!out)throw Error('usage: node tools/npc/capture_natural_idle.mjs E [--checks]');
const BASE='811ae2d423b0199280664dc7951da234d2abab72',owner=path.join(out,'owner');
fs.mkdirSync(path.join(owner,'nam_tu_nhien'),{recursive:true});
const git=file=>execFileSync('git',['show',BASE+':'+file],{encoding:'utf8',timeout:30000,maxBuffer:8*1024*1024});
const sha=b=>createHash('sha256').update(b).digest('hex');
const before=git('js/npc_idle_variant.js').replace("'../lib/three.module.js'","'/lib/three.module.js'")
  .replaceAll("'../content/","'/_idle-before/content/");
const assets=new Map(),requests=[],errors=[],frames=[];
let cachedBytes=0;
const types={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json',
  '.glb':'model/gltf-binary','.css':'text/css','.woff2':'font/woff2','.png':'image/png','.jpg':'image/jpeg',
  '.webp':'image/webp','.svg':'image/svg+xml','.wasm':'application/wasm','.ogg':'audio/ogg','.mp3':'audio/mpeg'};
const server=http.createServer((req,res)=>{
  let rel;
  try{
    const pathname=decodeURIComponent(new URL(req.url,'http://localhost').pathname);
    if(pathname==='/favicon.ico'){res.writeHead(204);res.end();return;}
    rel=pathname.replace(/^\/_idle-assets\//,'').replace(/^\//,'');
    let bytes,extension=path.extname(rel);
    if(rel==='_idle-before.js')bytes=Buffer.from(before);
    else if(rel.startsWith('_idle-before/content/npc4/'))bytes=Buffer.from(git(rel.replace('_idle-before/','')));
    else {
      const file=path.resolve(root,rel);
      if(!file.startsWith(root+path.sep)||rel.includes('..'))throw Error('path');
      if(/^(assets|assets_lite)\/[a-zA-Z0-9_/.-]+\.glb$/.test(rel)||!fs.existsSync(file)&&/^(assets|assets_lite)\//.test(rel)){
        if(!assets.has(rel)){
          const bytes=pinnedAsset(rel);
          while(cachedBytes+bytes.length>96*1024*1024&&assets.size){const key=assets.keys().next().value;cachedBytes-=assets.get(key).length;assets.delete(key);}
          assets.set(rel,bytes);cachedBytes+=bytes.length;
          if(!requests.some(r=>r.file===rel))requests.push({file:rel,bytes:bytes.length,sha256:sha(bytes)});
        }
        bytes=assets.get(rel);
      }else bytes=fs.readFileSync(file);
    }
    res.writeHead(200,{'Content-Type':types[extension]??'application/octet-stream','Content-Length':bytes.length,'Cache-Control':'no-store'});res.end(bytes);
  }catch{errors.push('http_missing:'+rel);res.writeHead(404);res.end('missing');}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const origin='http://127.0.0.1:'+server.address().port;
const evidence={base:BASE,commit:execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8',timeout:30000}).trim(),
  sources:Object.fromEntries(['js/npc_idle_variant.js','tools/npc/natural_idle_studio.html','content/npc4/idle_male_m1.json','content/npc4/idle_male_m2.json']
    .map(f=>[f,sha(fs.readFileSync(path.join(root,f)))])),size:[1280,720],fps:15,seconds:16,quality:85,requests,errors,frames};
let browser,release;
try{
  release=await acquireGpu('NPCIDLE4 natural idle owner JPEGs',60*60*1000);
  const {chromium}=await import(PW_URL);
  browser=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true,
    args:['--use-angle=metal','--enable-gpu','--ignore-gpu-blocklist',...gpuChromeArgs()]});
  const context=await browser.newContext({viewport:{width:1280,height:720},deviceScaleFactor:1,serviceWorkers:'block'});
  await context.route('**/*',r=>r.request().url().startsWith(origin)||/^(data:|blob:)/.test(r.request().url())?r.continue():r.abort());
  const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,300));});
  await page.goto(origin+'/tools/npc/natural_idle_studio.html?qa=1&qaTier=3&quality=full',{timeout:120000});
  await page.waitForFunction(()=>window.studioReady,null,{timeout:180000});
  evidence.studio=await page.evaluate(()=>window.studioInfo);
  if(!/Metal/.test(evidence.studio.renderer)||/SwiftShader|llvmpipe/i.test(evidence.studio.renderer))throw Error('native_metal_required');
  for(let f=0;f<240;f++){
    await page.evaluate(t=>window.drawFrame(t),f/15);
    const file='nam_tu_nhien/'+String(f).padStart(5,'0')+'.jpg';
    const bytes=await page.screenshot({path:path.join(owner,file),type:'jpeg',quality:85,timeout:120000});
    frames.push({file,time:f/15,bytes:bytes.length,sha256:sha(bytes)});
    if(f%30===0)console.log('FRAME',f,evidence.studio.renderer);
  }
  const contact=[];
  for(const variant of ['M1','M2']){
    await page.evaluate(v=>window.drawFrame(.8,{contact:true,variant:v}),variant);
    const bytes=await page.screenshot({type:'jpeg',quality:85,timeout:120000});contact.push(bytes);
  }
  const require=createRequire(new URL('../../server/package.json',import.meta.url)),sharp=require('sharp');
  const still=await sharp({create:{width:1280,height:1440,channels:3,background:'#dae5e9'}})
    .composite(contact.map((input,i)=>({input,left:0,top:i*720}))).jpeg({quality:85}).toBuffer();
  fs.writeFileSync(path.join(owner,'nam_tu_nhien_ben.jpg'),still);
  frames.push({file:'nam_tu_nhien_ben.jpg',time:.8,bytes:still.length,sha256:sha(still),size:[1280,1440]});
  if(errors.length)throw Error('capture_errors:'+JSON.stringify(errors));
  // The diagnostics acquire their own lease. Close the studio first so the
  // parent never waits for a child while holding its GPU reservation.
  await browser.close();browser=null;release();release=null;
  if(process.argv.includes('--checks')){
    for(const name of ['diag','waterbfs']){
      const args=name==='diag'?['tools/diag.mjs','--port',String(server.address().port)]:['--import','./tests/net/register.mjs','tools/waterbfs.mjs'];
      try{const result=await promisify(execFile)(process.execPath,args,{cwd:root,timeout:480000,encoding:'utf8',maxBuffer:4*1024*1024,
        env:{...process.env,HPW_NO_DEPLOY:'1',HPW_DEBUG_DIR:out}});fs.writeFileSync(path.join(out,name+'.log'),result.stdout+result.stderr);evidence[name]={exit:0};}
      catch(e){fs.writeFileSync(path.join(out,name+'.log'),String(e.stdout??'')+String(e.stderr??''));evidence[name]={exit:e.status,error:e.message};throw e;}
    }
  }
  console.log(JSON.stringify({frames:frames.length,errors,studio:evidence.studio}));
}finally{
  fs.writeFileSync(path.join(out,'capture-natural-idle.json'),JSON.stringify(evidence,null,2)+'\n');
  fs.writeFileSync(path.join(owner,'frames-manifest.json'),JSON.stringify(frames,null,2)+'\n');
  await browser?.close();release?.();await new Promise(r=>server.close(r));
}
