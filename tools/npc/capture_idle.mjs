// Offline, bounded owner review: four GPU stills and two captioned MP4s.
// Usage: node tools/npc/capture_idle.mjs E [videos] (videos makes no stills).
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { PW_URL } from '../qa/pw.mjs';
import { acquireGpu, gpuChromeArgs } from '../qa/gpulock.mjs';
import { pinnedAsset } from './extract_n1_idle.mjs';

const root=fileURLToPath(new URL('../../',import.meta.url)),out=process.argv[2];
if(!out)throw Error('usage: node tools/npc/capture_idle.mjs E');
const videosOnly=process.argv[3]==='videos';
const owner=path.join(out,'owner');fs.mkdirSync(owner,{recursive:true});
const assets=new Map(),requests=[],errors=[],frames=[],videos=[];
const sha=b=>createHash('sha256').update(b).digest('hex');
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json',
  '.glb':'model/gltf-binary','.css':'text/css','.woff2':'font/woff2','.png':'image/png','.jpg':'image/jpeg',
  '.webp':'image/webp','.svg':'image/svg+xml','.wasm':'application/wasm','.ogg':'audio/ogg','.mp3':'audio/mpeg'};
let cachedBytes=0;
const server=http.createServer((req,res)=>{
  try{
    const pathname=decodeURIComponent(new URL(req.url,'http://localhost').pathname);
    if(pathname==='/favicon.ico'){res.writeHead(204);res.end();return;}
    const rel=pathname.replace(/^\/_idle-assets\//,'').replace(/^\//,'');
    const file=path.resolve(root,rel);if(!file.startsWith(root))throw Error('path');
    let bytes;
    if(/^(assets|assets_lite)\/[a-zA-Z0-9_/.-]+\.glb$/.test(rel)
      ||!fs.existsSync(file)&&/^(assets|assets_lite)\//.test(rel)){
      if(rel.includes('..'))throw Error('path');
      if(!assets.has(rel)){
        const input=pinnedAsset(rel);
        while(cachedBytes+input.length>96*1024*1024&&assets.size){
          const key=assets.keys().next().value;cachedBytes-=assets.get(key).length;assets.delete(key);
        }
        assets.set(rel,input);cachedBytes+=input.length;
        if(!requests.some(r=>r.file===rel))requests.push({file:rel,bytes:input.length,sha256:sha(input)});
      }
      bytes=assets.get(rel);
    }else bytes=fs.readFileSync(file);
    res.writeHead(200,{'Content-Type':mime[path.extname(file)]??'application/octet-stream',
      'Content-Length':bytes.length,'Cache-Control':'no-store'});res.end(bytes);
  }catch{res.writeHead(404);res.end('missing');}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const origin='http://127.0.0.1:'+server.address().port;
let browser,release;
const evidence={commit:execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8',timeout:30000}).trim(),
  sources:Object.fromEntries(['js/npc_idle_variant.js','tools/npc/idle_studio.html',
    'content/npc4/idle_male_m1.json','content/npc4/idle_male_m2.json'].map(file=>[file,sha(fs.readFileSync(path.join(root,file)))])),
  cell:[640,720],size:[1280,816],requests,frames,videos,errors};
try{
  release=await acquireGpu('NPCIDLE3F four stills and owner videos',75*60*1000);
  const {chromium}=await import(PW_URL);
  browser=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true,
    args:['--use-angle=metal','--enable-gpu','--ignore-gpu-blocklist',...gpuChromeArgs()]});
  const context=await browser.newContext({viewport:{width:1280,height:816},deviceScaleFactor:1,serviceWorkers:'block'});
  await context.route('**/*',r=>r.request().url().startsWith(origin)
    ||/^(data:|blob:)/.test(r.request().url())?r.continue():r.abort());
  const page=await context.newPage();
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  async function shot(file,metadata={}){
    if(frames.length>=4)throw Error('four_still_limit');
    const dest=path.join(owner,file);fs.mkdirSync(path.dirname(dest),{recursive:true});
    const bytes=await page.screenshot({path:dest,type:'jpeg',quality:85,timeout:120000});
    frames.push({file,...metadata,bytes:bytes.length,sha256:sha(bytes)});console.log('SHOT',file);
  }

  // Actual game actor, same pin/material as the studio. Keep C3 as shipped.
  if(!videosOnly){
  await page.goto(origin+'/index.html?qa=1&qaTier=3&quality=full&time=12&timefreeze=1&weather=clear',{timeout:120000});
  await page.waitForFunction(()=>window.__hp?.npc4?.actors?.length,null,{timeout:180000});
  await page.evaluate(()=>{
    for(const d of document.querySelectorAll('dialog[open]'))d.close();
    document.querySelector('#appearanceChoice [data-gender="male"]')?.click();
    document.getElementById('startBtn')?.click();
    const hp=window.__hp,a=hp.npc4.actors.find(a=>a.namedRef?.data.id==='hien_lai');
    if(!a)throw Error('named_P3_missing');
    hp.pinQuality(true);hp.teleport(a.x+3.5,a.z+3.5);
  });
  await page.waitForFunction(()=>{
    const a=window.__hp.npc4.actors.find(a=>a.namedRef?.data.id==='hien_lai');
    return a?.model&&a.model.visible&&a.modelSourceKey?.startsWith('P3:');
  },null,{timeout:180000});
  await page.evaluate(()=>{
    const hp=window.__hp,a=hp.npc4.actors.find(a=>a.namedRef?.data.id==='hien_lai');
    for(const id of ['titleScreen','hud','dialogue','prompt','toast','banner','touchControls','demoToolbar']){
      const el=document.getElementById(id);if(el)el.style.display='none';
    }
    a.namedRef.sprite.visible=false;
    hp.camera.fov=30;hp.camera.updateProjectionMatrix();
    const yaw=a.yaw+Math.atan2(1.65,3.7),distance=4.6;
    hp.camera.position.set(a.x+Math.sin(yaw)*distance,a.y+1.25,a.z+Math.cos(yaw)*distance);
    hp.camera.lookAt(a.x,a.y+.865,a.z);hp.cine.free();
  });
  await page.waitForTimeout(1500);
  evidence.game=await page.evaluate(()=>{
    const hp=window.__hp,a=hp.npc4.actors.find(a=>a.namedRef?.data.id==='hien_lai'),materials=[];
    a.model.traverse(o=>{if(o.isMesh)for(const m of Array.isArray(o.material)?o.material:[o.material]){
      materials.push({name:m.name,mapColorSpace:m.map?.colorSpace,normalColorSpace:m.normalMap?.colorSpace,
        roughness:m.roughness,metalness:m.metalness,normalScale:m.normalScale?.toArray(),
        minFilter:m.map?.minFilter,magFilter:m.map?.magFilter,emissiveIntensity:m.emissiveIntensity});
    }});
    return {tier:hp.tier,gpu:hp.gpu,id:a.namedRef.data.id,source:a.modelSourceKey,
      clip:a.clip?.name,materials,diag:hp.diag(),npc4:hp.npc4.check(),traffic:hp.traffic.check()};
  });
  if(!/Apple|Metal/.test(evidence.game.gpu)||/SwiftShader|llvmpipe/i.test(evidence.game.gpu))throw Error('native_game_required');
  await shot('p3_in_game.jpg',{kind:'game',tier:evidence.game.tier,gpu:evidence.game.gpu});
  // Record HTTP/optional base asset issues separately from studio page errors.
  evidence.gameErrors=errors.splice(0);
  }
  await page.goto(origin+'/tools/npc/idle_studio.html?qa=1&qaTier=3&quality=full',{timeout:120000});
  await page.waitForFunction(()=>window.studioReady,null,{timeout:120000});
  evidence.studio=await page.evaluate(()=>window.studioInfo);
  if(!/Apple|Metal/.test(evidence.studio.renderer)||/SwiftShader|llvmpipe/i.test(evidence.studio.renderer))throw Error('native_metal_required');
  console.log(JSON.stringify(evidence.studio));
  for(const [dir,file] of [['idle_chon','assets/npc4_P3_l0_f1.glb'],['idle_chon_nguoi_choi','assets/n2/nq_hs_male.glb']]){
    await page.evaluate(file=>window.loadGrid(file),file);
    await page.evaluate(()=>window.drawFrame(6));
    const coverage=await page.evaluate(()=>window.figureCoverage());
    if(coverage.some(r=>r.fraction<.65||r.fraction>.75))throw Error('figure_coverage:'+JSON.stringify(coverage));
    if(!videosOnly)await shot(dir+'/00090.jpg',{kind:'studio',time:6,side:'front',source:file,coverage});
    // MediaRecorder captures the composited canvas, including Vietnamese copy.
    const result=await page.evaluate(async()=>{
      const mime=['video/mp4;codecs=avc1.42001f','video/mp4'].find(t=>MediaRecorder.isTypeSupported(t));
      if(!mime)throw Error('mp4_encoder_unavailable');
      const stream=window.reviewCanvas.captureStream(15),chunks=[];
      const rec=new MediaRecorder(stream,{mimeType:mime,videoBitsPerSecond:8_000_000});
      rec.ondataavailable=e=>{if(e.data.size)chunks.push(e.data);};
      const stopped=new Promise((resolve,reject)=>{rec.onstop=resolve;rec.onerror=reject;});
      window.drawFrame(0);rec.start();const start=performance.now();let count=0;
      await new Promise(resolve=>{
        function frame(now){
          const time=(now-start)/1000;
          if(time*15>=count){window.drawFrame(Math.min(count/15,16));count++;}
          if(time>=16)resolve();else requestAnimationFrame(frame);
        }
        requestAnimationFrame(frame);
      });
      rec.stop();await stopped;stream.getTracks().forEach(t=>t.stop());
      const blob=new Blob(chunks,{type:mime});
      const data=await new Promise(resolve=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result.split(',')[1]);reader.readAsDataURL(blob);});
      return {mime,data,drawnFrames:count,durationSeconds:(performance.now()-start)/1000};
    });
    const video=Buffer.from(result.data,'base64');delete result.data;
    fs.writeFileSync(path.join(owner,dir+'.mp4'),video);
    videos.push({file:dir+'.mp4',...result,bytes:video.length,sha256:sha(video)});
    console.log('VIDEO',dir,result.durationSeconds);
  }
  if(!videosOnly){
  await page.evaluate(()=>window.loadGrid('assets/npc4_P3_l0_f1.glb'));
  await page.evaluate(()=>window.drawFrame(6,'side'));
  await shot('idle_chon_side.jpg',{kind:'studio',time:6,side:'side'});
  const require=createRequire(new URL('../../server/package.json',import.meta.url)),sharp=require('sharp');
  await sharp({create:{width:1280,height:1632,channels:3,background:'#d8e2e7'}})
    .composite([{input:path.join(owner,'idle_chon/00090.jpg'),left:0,top:0},
      {input:path.join(owner,'idle_chon_side.jpg'),left:0,top:816}]).jpeg({quality:85}).toFile(path.join(owner,'idle_chon.jpg'));
  }
  if(errors.length)throw Error(JSON.stringify(errors));
}finally{
  fs.writeFileSync(path.join(out,videosOnly?'capture-videos.json':'capture.json'),JSON.stringify(evidence,null,2)+'\n');
  await browser?.close();release?.();await new Promise(r=>server.close(r));
}
