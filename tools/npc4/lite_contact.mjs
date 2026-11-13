#!/usr/bin/env node
// One local studio, one browser, one real GPU lease. No game/world mutation.
import fs from 'node:fs/promises';
import path from 'node:path';
import http from 'node:http';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {verifyTar,VARIANTS48,gitSource} from './lite_from_full.mjs';
import {getSharp} from '../npc4_lite_rebuild.mjs';
import {acquireGpu} from '../qa/gpulock.mjs';
import {PW_URL} from '../qa/pw.mjs';

const root=path.resolve(fileURLToPath(new URL('../../',import.meta.url))),hash=b=>createHash('sha256').update(b).digest('hex');
const variants=[...Array.from({length:8},(_,i)=>`npc4_P${i+1}_l0_f0.glb`),'npc4_P6_l2_f0.glb','npc4_P3_l0_f1.glb'];
const cropVariants=['npc4_P6_l0_f0.glb','npc4_P6_l2_f0.glb','npc4_P3_l0_f0.glb','npc4_P3_l0_f1.glb'];
const columns=['full','new','old'],labels=['FULL','NEW LITE','OLD LITE'];
const viewports=[{id:'desktop',width:1280,height:720,dpr:1},{id:'phone',width:390,height:844,dpr:3}];
const sharp=getSharp(),json=o=>JSON.stringify(o,null,2)+'\n';
function textSvg(text,width,height){return Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><rect width="100%" height="100%" fill="#f4f5f6"/><text x="12" y="${height*.70}" font-size="${Math.min(24,height*.6)}" font-family="sans-serif" fill="#1b2731">${text.replaceAll('&','&amp;').replaceAll('<','&lt;')}</text></svg>`);}
export async function contact({tar,srcRef,out}){
  await fs.mkdir(out,{recursive:true});
  const archive=await verifyTar(await fs.readFile(tar),{srcRef}),newFiles=new Map(archive.files.map(f=>[path.basename(f.path),f.bytes]));
  const main=await fs.readFile(path.join(root,'js/main.js'),'utf8'),match=main.match(/const camera = new THREE\.PerspectiveCamera\((\d+)/);if(!match)throw Error('Game third-person FOV contract missing');const fov=Number(match[1]);
  const served=[],ancillaryServed=[],sourceCache=new Map(),errors=[];
  const source=v=>{if(!sourceCache.has(v))sourceCache.set(v,gitSource(archive.manifest.sourcePin,v));return sourceCache.get(v);};
  const server=http.createServer(async(req,res)=>{try{
    const url=new URL(req.url,'http://127.0.0.1'),parts=url.pathname.split('/').filter(Boolean);
    if(columns.includes(parts[0])){
      if(parts.length!==2||!VARIANTS48.includes(parts[1])){res.writeHead(404).end();return;}
      const [kind,v]=parts,s=source(v),bytes=kind==='new'?newFiles.get(v):kind==='full'?s.fullBytes:s.oldLiteBytes,sha256=hash(bytes);
      const row=archive.manifest.files.find(f=>f.path==='assets_lite/'+v),expected=kind==='new'?row.sha256:kind==='full'?row.full.sha256:row.replaces.sha256;
      if(sha256!==expected)throw Error('Served SHA256 differs from manifest '+url.pathname);
      served.push({url:url.pathname,sha256,bytes:bytes.length,manifestMatch:true});res.writeHead(200,{'content-type':'model/gltf-binary','cache-control':'no-store','x-npcqb-sha256':sha256});res.end(bytes);return;
    }
    if(url.pathname==='/favicon.ico'){res.writeHead(204).end();return;}
    // daynight imports assets.js, whose real module prefetches this landmark.
    // Serve its actual pinned bytes locally even though it is never rendered.
    if(url.pathname==='/tools/npc4/assets_lite/lechan.glb'){
      const asset='assets_lite/lechan.glb',bytes=execFileSync('git',['cat-file','blob',archive.manifest.sourcePin+':'+asset],{cwd:root,timeout:30000,maxBuffer:16*1024*1024});
      ancillaryServed.push({url:url.pathname,path:asset,sourcePin:archive.manifest.sourcePin,sha256:hash(bytes),bytes:bytes.length,rendered:false});
      res.writeHead(200,{'content-type':'model/gltf-binary','cache-control':'no-store'}).end(bytes);return;
    }
    if(!['lib','js','content'].includes(parts[0])&&url.pathname!=='/tools/npc4/lite_contact.html'){res.writeHead(404).end();return;}
    const file=path.resolve(root,'.'+decodeURIComponent(url.pathname));if(!file.startsWith(root+path.sep))throw Error('Invalid static path');
    const ext=path.extname(file),mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.png':'image/png','.jpg':'image/jpeg','.wasm':'application/wasm'}[ext]??'application/octet-stream';
    const bytes=await fs.readFile(file);res.writeHead(200,{'content-type':mime,'cache-control':'no-store'});res.end(bytes);
  }catch(e){errors.push('server: '+e.message);if(!res.headersSent)res.writeHead(500);res.end();}});
  await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});
  const port=server.address().port,origin=`http://127.0.0.1:${port}`;let context,release=()=>{};
  const shots=[],crops=[],index={schema:'hp.npcqb-contact/1',sourcePin:archive.manifest.sourcePin,tarSha256:hash(await fs.readFile(tar)),columns:labels,viewports,query:'qa=1&qaTier=1&quality=lite&time=10&timefreeze=1',fov:{value:fov,source:'js/main.js',sourceSha256:hash(Buffer.from(main)),expression:match[0]},browserCount:1,angleBackend:'metal',served,ancillaryServed,shots,crops,errors};
  try{
    release=await acquireGpu('NPCQB contact studio',20*60*1000);
    const {chromium}=await import(PW_URL),profile=path.join(out,'browser-profile');
    context=await chromium.launchPersistentContext(profile,{executablePath:process.env.CHROME_PATH??'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true,viewport:{width:1280,height:720},deviceScaleFactor:1,serviceWorkers:'block',args:['--use-angle=metal','--enable-gpu','--ignore-gpu-blocklist','--disable-background-timer-throttling','--disable-renderer-backgrounding']});
    const page=context.pages()[0]??await context.newPage();page.on('pageerror',e=>errors.push('pageerror: '+e.message));page.on('console',m=>{if(m.type()==='error')errors.push('console: '+m.text());});page.on('requestfailed',r=>errors.push('requestfailed: '+r.url()+' '+r.failure()?.errorText));page.on('response',r=>{if(r.status()>=400)errors.push('HTTP '+r.status()+' '+r.url());});
    const studioUrl=origin+'/tools/npc4/lite_contact.html?'+index.query;index.studioUrl=studioUrl;
    await page.goto(studioUrl,{waitUntil:'networkidle',timeout:120000});await page.waitForFunction(()=>window.npcqb?.ready,null,{timeout:120000});
    const probe=await page.evaluate(()=>({renderer:window.npcqb.renderer,tier:window.npcqb.tier}));index.renderer=probe.renderer;index.tier=probe.tier;
    if(probe.tier!==1||!/Metal/i.test(probe.renderer)||/SwiftShader|llvmpipe|software/i.test(probe.renderer))throw Error('Expected real Metal GPU, TIER 1: '+JSON.stringify(probe));
    const cdp=await context.newCDPSession(page);
    for(const viewport of viewports){
      const {id,width,height,dpr}=viewport,prefix=id==='desktop'?'':id+'_';
      await page.setViewportSize({width,height});
      await cdp.send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:dpr,mobile:false});
      for(const variant of variants)for(const angle of [0,45])for(const kind of columns){
      const url=`/${kind}/${variant}`,meta=await page.evaluate(args=>window.npcqb.shot(args),{url,variant,angle,fov}),row=archive.manifest.files.find(f=>f.path==='assets_lite/'+variant);
      const expected=kind==='new'?row.sha256:kind==='full'?row.full.sha256:row.replaces.sha256;if(meta.sha256!==expected)throw Error('Browser SHA256 mismatch '+url);
      if(meta.pixelRatio!==dpr||meta.viewport[0]!==width||meta.viewport[1]!==height||meta.drawingBuffer[0]!==width*dpr||meta.drawingBuffer[1]!==height*dpr)throw Error('Viewport/DPR mismatch '+JSON.stringify(meta));
      // Export the native WebGL drawing buffer: a CDP DPR change must not be
      // normalized back to the persistent context's initial screenshot scale.
      const filename=`${prefix}${variant.slice(0,-4)}_${angle===0?'front':'threequarter'}_${kind}.png`,file=path.join(out,filename);
      const png=await page.evaluate(()=>document.querySelector('canvas').toDataURL('image/png').split(',')[1]);
      await fs.writeFile(file,Buffer.from(png,'base64'));
      const image=await sharp(file).metadata();if(image.width!==width*dpr||image.height!==height*dpr)throw Error('Screenshot dimensions mismatch '+filename);
      shots.push({variant,kind,angle,view:id,file:filename,...meta,capture:'native WebGL drawing buffer PNG; no resampling',url:origin+url});
      console.log(`NPCQB_CONTACT ${id} ${variant} angle=${angle} ${kind} sha256=${meta.sha256}`);
      if(cropVariants.includes(variant))for(const [region,r] of Object.entries(meta.regions)){
        const w=Math.round(r.width*dpr),h=Math.round(r.height*dpr),left=Math.max(0,Math.min(width*dpr-w,Math.round(r.x*dpr-w/2))),top=Math.max(0,Math.min(height*dpr-h,Math.round(r.y*dpr-h/2)));
        const crop=`${prefix}crop200_${variant.slice(0,-4)}_${angle}_${region}_${kind}.png`;await sharp(file).extract({left,top,width:w,height:h}).resize(w*2,h*2,{kernel:'nearest'}).png().toFile(path.join(out,crop));crops.push({variant,angle,kind,view:id,region,file:crop,source:filename,rect:{left,top,width:w,height:h},scale:2});
      }
      }
    }
    await cdp.detach();
    if(errors.length)throw Error('Studio errors: '+errors.join('; '));
    // Keep every original render plus a compact sheet for each viewport.
    for(const viewport of viewports){
    const {id,width,height}=viewport,prefix=id==='desktop'?'':id+'_';
    const tileW=426,tileH=Math.round(tileW*height/width),rowH=tileH+32,headerH=40,composite=[];
    for(let col=0;col<3;col++)composite.push({input:await sharp(textSvg(labels[col],tileW,headerH)).png().toBuffer(),left:col*tileW,top:0});
    let row=0;for(const variant of variants)for(const angle of [0,45]){
      for(let col=0;col<3;col++){
        const shot=shots.find(s=>s.variant===variant&&s.angle===angle&&s.kind===columns[col]&&s.view===id);
        composite.push({input:await sharp(textSvg(`${variant.slice(5,-4)} / ${angle===0?'front':'3/4'} / ${labels[col]}`,tileW,32)).png().toBuffer(),left:col*tileW,top:headerH+row*rowH});
        composite.push({input:await sharp(path.join(out,shot.file)).resize(tileW,tileH).png().toBuffer(),left:col*tileW,top:headerH+row*rowH+32});
      }row++;
    }
    await sharp({create:{width:1280,height:headerH+row*rowH,channels:3,background:'#f4f5f6'}}).composite(composite).png().toFile(path.join(out,prefix+'contact_T1_3m.png'));
    // One sheet per variant/view: 4 regions × FULL|NEW|OLD, every crop at 200%.
    for(const variant of cropVariants)for(const angle of [0,45]){
      const selected=crops.filter(c=>c.variant===variant&&c.angle===angle&&c.view===id),cellW=Math.max(...selected.map(c=>c.rect.width*2))+20;
      const layers=[];for(let col=0;col<3;col++)layers.push({input:await sharp(textSvg(labels[col],cellW,36)).png().toBuffer(),left:col*cellW,top:0});
      let y=36;for(const region of ['face','hair','hem','shoes']){
        layers.push({input:await sharp(textSvg(region,cellW*3,30)).png().toBuffer(),left:0,top:y});y+=30;
        for(let col=0;col<3;col++){const crop=selected.find(c=>c.kind===columns[col]&&c.region===region);layers.push({input:await fs.readFile(path.join(out,crop.file)),left:col*cellW+10,top:y});}y+=Math.max(...selected.filter(c=>c.region===region).map(c=>c.rect.height*2))+10;
      }
      await sharp({create:{width:cellW*3,height:y,channels:3,background:'#d9e0e5'}}).composite(layers).png().toFile(path.join(out,`${prefix}crops200_${variant.slice(0,-4)}_${angle}.png`));
    }
    }
    index.verdict='CAPTURE_COMPLETE';
  }catch(e){index.verdict='FAIL';index.failure=e.message;throw e;
  }finally{
    try{await context?.close();}finally{release();await new Promise(resolve=>server.close(resolve));await fs.writeFile(path.join(out,'index.json'),json(index));await fs.rm(path.join(out,'browser-profile'),{recursive:true,force:true});}
  }
  console.log(`NPCQB_CONTACT_COMPLETE shots=${shots.length} crops=${crops.length} renderer=${index.renderer}`);return index;
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const a=process.argv.slice(2),get=k=>a[a.indexOf('--'+k)+1];
  if(!a.includes('--tar')||!a.includes('--src-ref')||!a.includes('--out'))throw Error('lite_contact.mjs --tar T --src-ref SHA --out D');
  contact({tar:get('tar'),srcRef:get('src-ref'),out:get('out')}).catch(e=>{console.error('NPCQB_CONTACT:',e.message);process.exitCode=1;});
}
