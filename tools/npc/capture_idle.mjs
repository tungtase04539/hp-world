// Local-only owner review on native GPU. All URLs, including GLBs, stay offline.
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { PW_URL } from '../qa/pw.mjs';
import { acquireGpu, gpuChromeArgs } from '../qa/gpulock.mjs';
import { pinnedAsset } from './extract_n1_idle.mjs';
const root=fileURLToPath(new URL('../../',import.meta.url)),out=process.argv[2];
if(!out)throw Error('usage: node tools/npc/capture_idle.mjs E [preview|owner|contact|audit]');
const mode=process.argv[3]??'preview';fs.mkdirSync(path.join(out,'owner'),{recursive:true});
const assets=new Map(),requests=[],errors=[],frames=[];
const sha=b=>createHash('sha256').update(b).digest('hex');
const server=http.createServer((req,res)=>{
 try{
  const url=new URL(req.url,'http://localhost'),p=decodeURIComponent(url.pathname);
  if(p==='/favicon.ico'){res.writeHead(204);res.end();return;}
  let bytes;
  if(p.startsWith('/_idle-assets/')){
   const file=p.slice('/_idle-assets/'.length);if(!/^(assets|assets_lite)\/[a-zA-Z0-9_/.-]+\.glb$/.test(file)||file.includes('..'))throw Error('path');
   if(!assets.has(file))assets.set(file,pinnedAsset(file));bytes=assets.get(file);
   if(!requests.some(r=>r.file===file))requests.push({file,bytes:bytes.length,sha256:sha(bytes)});
  }else{
   const file=path.resolve(root,'.'+p);if(!file.startsWith(root))throw Error('path');bytes=fs.readFileSync(file);
  }
  const type=/\.html$/.test(p)?'text/html':/\.(m?js)$/.test(p)?'text/javascript':/\.json$/.test(p)?'application/json':/\.glb$/.test(p)?'model/gltf-binary':/\.woff2$/.test(p)?'font/woff2':'application/octet-stream';
  res.writeHead(200,{'Content-Type':type,'Content-Length':bytes.length,'Cache-Control':'no-store'});res.end(bytes);
 }catch(e){res.writeHead(404);res.end('missing');}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin=`http://127.0.0.1:${server.address().port}`;
const release=await acquireGpu('NPCIDLE3 owner motion review',75*60*1000);let browser;
try{
 const {chromium}=await import(PW_URL);
 browser=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true,args:['--use-angle=metal','--enable-gpu','--ignore-gpu-blocklist',...gpuChromeArgs()]});
 const context=await browser.newContext({viewport:{width:1280,height:720},deviceScaleFactor:1,serviceWorkers:'block'}),page=await context.newPage();
 await context.route('**/*',route=>route.request().url().startsWith(origin)||route.request().url().startsWith('data:')||route.request().url().startsWith('blob:')?route.continue():route.abort());
 page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
 await page.goto(origin+'/tools/npc/idle_studio.html?qa=1&qaTier=3&quality=full',{timeout:120000});
 await page.waitForFunction(()=>window.studioReady,null,{timeout:120000});const info=await page.evaluate(()=>window.studioInfo);
 if(!/Apple|Metal/.test(info.renderer)||/SwiftShader|llvmpipe/i.test(info.renderer))throw Error('native_metal_required:'+info.renderer);
 console.log(JSON.stringify(info));
 async function shot(file,time,side='front',single=-1){
  await page.evaluate(c=>window.drawFrame(c.time,c.side,c.single),{time,side,single});
  const dest=path.join(out,'owner',file);fs.mkdirSync(path.dirname(dest),{recursive:true});
  const bytes=await page.screenshot({path:dest,type:'jpeg',quality:85,timeout:120000});frames.push({file,time,side,single,bytes:bytes.length,sha256:sha(bytes)});
 }
 if(mode==='preview'){
  for(const [kind,file] of [['npc','assets/npc4_P3_l0_f1.glb'],['player','assets/n2/nq_hs_male.glb']]){
   await page.evaluate(file=>window.loadGrid(file),file);
   for(const time of [0,.7,2,4,6,8])for(const side of ['front','side'])await shot(`preview_${kind}_${time}_${side}.jpg`,time,side);
  }
 }else if(mode==='owner'||mode==='contact'){
  if(mode==='owner'){
  for(const [dir,file] of [['idle_chon','assets/npc4_P3_l0_f1.glb'],['idle_chon_nguoi_choi','assets/n2/nq_hs_male.glb']]){
   await page.evaluate(file=>window.loadGrid(file),file);
   for(let f=0;f<240;f++){await shot(`${dir}/${String(f).padStart(5,'0')}.jpg`,f/15);if(f%30===0)console.log(dir,f);}
  }
  }
  await page.evaluate(()=>window.loadGrid('assets/npc4_P3_l0_f1.glb'));
  const {createRequire}=await import('node:module'),require=createRequire(new URL('../../server/package.json',import.meta.url)),sharp=require('sharp');
  const panels=[];
  for(let i=0;i<2;i++)for(const [k,side] of ['straight','side'].entries()){
   const file=`contact_m${i+1}_${side}.jpg`;await shot(file,1,side,i);
   const input=await sharp(path.join(out,'owner',file)).resize(640,360).jpeg({quality:85}).toBuffer();panels.push({input,left:k*640,top:i*360});
  }
  // Each row keeps its M label in an HTML-rendered caption above the captures.
  await sharp({create:{width:1280,height:720,channels:3,background:'#d8e2e7'}}).composite(panels).jpeg({quality:85}).toFile(path.join(out,'owner','idle_chon.jpg'));
 }else if(mode==='audit'){
  for(const folder of ['assets','assets_lite'])for(const body of ['npc4_P3_l0_f1.glb','npc4_P4_l0_f0.glb','npc4_P5_l0_f0.glb',...['hs','hsw','cn','le'].map(k=>`n2/nq_${k}_male.glb`)]){
   await page.evaluate(file=>window.loadGrid(file),`${folder}/${body}`);
   for(const time of [0,1,3,5,7,9,12,15])for(const side of ['front','side'])await shot(`audit/${folder}_${body.replaceAll('/','_')}_${time}_${side}.jpg`,time,side);
  }
 }else throw Error('unknown_mode:'+mode);
 fs.writeFileSync(path.join(out,`capture-${mode}.json`),JSON.stringify({commit:execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8',timeout:30000}).trim(),mode,info,requests,frames,errors},null,2)+'\n');
 if(errors.length)throw Error(JSON.stringify(errors));
}finally{await browser?.close();release();await new Promise(r=>server.close(r));}
