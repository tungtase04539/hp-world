#!/usr/bin/env node
// Offline CPU evidence, one browser at a time. Never use these frames as perf data.
import fs from 'node:fs/promises';
import path from 'node:path';
import http from 'node:http';
import { gunzipSync } from 'node:zlib';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
const repo=path.resolve(fileURLToPath(new URL('../../',import.meta.url)));
const evidence=process.env.A2GR_EVIDENCE??'/work/evidence',out=path.join(evidence,'quality'),logRoot=path.join(evidence,'a2gr');
const baseline=process.env.NPC4_CURRENT_ROOT??'/work/attach/A2G-in/src',candidate=process.env.A2GR_OUTPUT??path.join(evidence,'out-assets');
const {chromium}=await import(process.env.PW_PATH??'/usr/local/lib/node_modules/playwright-core/index.mjs');
const require=createRequire(new URL('../../server/package.json',import.meta.url)),sharp=require('sharp');
sharp.cache(false);sharp.concurrency(1);
await fs.mkdir(out,{recursive:true});await fs.mkdir(logRoot,{recursive:true});
const sha=b=>createHash('sha256').update(b).digest('hex');
const requests=[],errors=[],cancellations=[],captures=[],crops=[];
const server=http.createServer(async(req,res)=>{
 try{
  const url=new URL(req.url,'http://localhost'),parts=url.pathname.split('/').filter(Boolean);
  if(url.pathname==='/favicon.ico'){res.writeHead(204);res.end();return;}
  let root=repo,gzip=false;
  if(parts[0]==='baseline'){parts.shift();root=baseline;}else if(parts[0]==='candidate'){parts.shift();root=candidate;gzip=true;}
  const file=path.resolve(root,...parts);if(!file.startsWith(path.resolve(root)+path.sep)){res.writeHead(403);res.end();return;}
  const bytes=gzip?gunzipSync(await fs.readFile(file+'.gz')):await fs.readFile(file);
  if(file.endsWith('.glb'))requests.push({url:url.pathname,sha256:sha(bytes),bytes:bytes.length});
  const mime=file.endsWith('.html')?'text/html':file.endsWith('.js')?'text/javascript':file.endsWith('.json')?'application/json':file.endsWith('.glb')?'model/gltf-binary':'application/octet-stream';
  res.writeHead(200,{'Content-Type':mime,'Content-Length':bytes.length,'Cache-Control':'no-store'});res.end(bytes);
 }catch(e){res.writeHead(404);res.end('missing');}
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const origin=`http://127.0.0.1:${server.address().port}`;
let browser;
try{
 browser=await chromium.launch({executablePath:process.env.CHROME_PATH??'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 for(const tier of [1,3]){
  const context=await browser.newContext({viewport:{width:640,height:360},deviceScaleFactor:1,serviceWorkers:'block'}),page=await context.newPage();
  page.on('pageerror',e=>errors.push({tier,type:'pageerror',message:e.message}));
  page.on('console',m=>{if(m.type()==='error')errors.push({tier,type:'console',message:m.text()});});
  page.on('requestfailed',r=>{
   const row={tier,type:'requestfailed',url:r.url(),message:r.failure()?.errorText??''};
   (row.message==='net::ERR_ABORTED'?cancellations:errors).push(row);
  });
  page.on('response',r=>{if(r.status()>=400)errors.push({tier,type:'http',url:r.url(),status:r.status()});});
  await page.goto(`${origin}/tools/qa/npc4_reexport_studio.html?qa=1&qaTier=${tier}&quality=${tier===1?'lite':'full'}&timefreeze=1&gfx2=0`,{timeout:300000});
  await page.waitForFunction(()=>window.studioReady,{},{timeout:300000});
  const cases=[];
  for(const hour of [10,21]){
   for(const base of [5,6,7,8])for(const side of ['front','back'])for(const view of ['head','body'])cases.push({hour,base,side,view});
   cases.push({hour,view:'lineup'});
  }
  for(const c of cases){
   const pair=[];
   for(const variant of ['baseline','candidate']){
    const name=`a2gr-T${tier}-${c.hour}-${c.base?'P'+c.base+'-'+c.view+'-'+c.side:c.view}-${variant}.png`;
    const metadata=await page.evaluate(c=>window.captureCase(c),{...c,variant});
    const bytes=await page.screenshot({path:path.join(out,name),timeout:300000});
    captures.push({file:name,sha256:sha(bytes),...c,variant,...metadata});pair.push(name);
    await fs.writeFile(path.join(logRoot,'visual-index.json'),JSON.stringify({captures,requests,errors,cancellations},null,2)+'\n');
   }
   if(c.view!=='lineup'){
    const rois=c.view==='head'?[{name:'face-hair-neck',left:170,top:10,width:300,height:340}]:[{name:'forearms',left:155,top:105,width:330,height:150},{name:'garments',left:240,top:115,width:160,height:200}];
    for(const roi of rois){
     const {name,...rect}=roi,patches=await Promise.all(pair.map(f=>sharp(path.join(out,f)).extract(rect).resize(rect.width*2,rect.height*2,{kernel:'nearest'}).png().toBuffer()));
     const file=`a2gr-T${tier}-${c.hour}-P${c.base}-${c.side}-${name}-200pct.png`;
     await sharp({create:{width:rect.width*4,height:rect.height*2,channels:3,background:'#c4d2de'}}).composite(patches.map((input,i)=>({input,left:i*rect.width*2,top:0}))).png().toFile(path.join(out,file));
     crops.push({file,sources:pair,rect,scale:2,order:['baseline','candidate'],sha256:sha(await fs.readFile(path.join(out,file)))});
    }
   }
   console.log(JSON.stringify({tier,...c,captures:captures.length,errors:errors.length}));
   await fs.writeFile(path.join(logRoot,'crops.json'),JSON.stringify(crops,null,2)+'\n');
  }
  await context.close();
 }
}finally{
 await browser?.close();await new Promise(resolve=>server.close(resolve));
 await fs.writeFile(path.join(logRoot,'visual-index.json'),JSON.stringify({captures,requests,errors,cancellations},null,2)+'\n');
}
// GLTFLoader/FileLoader may abort a duplicate fetch after joining an in-flight
// load. Require a completed hash-recorded response for each cancelled asset.
const unresolved=cancellations.filter(r=>!requests.some(done=>done.url===new URL(r.url).pathname));
if(errors.length||unresolved.length)process.exitCode=1;
