#!/usr/bin/env node
// FIX2 functional/crop evidence, never a CPU performance measurement.
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { createHash } from 'node:crypto';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { virtualClockInit, startServer } from './gfx/golden.mjs';
import { parityClockInit } from './gfx/xb10_probe.mjs';
import { enterSolo } from './gfx/perf_gate_lib.mjs';
import { decodePng, comparePng } from './gfx/png.mjs';

const signs = [
  { id:'shipping', text:'CÔNG TY VẬN TẢI BIỂN', variable:'bb', fg:'#ffffff', px:50, inset:26, distance:12,
    call:"bcSign('CÔNG TY VẬN TẢI BIỂN', '#000000', '#ffffff', 50)" },
  { id:'hospital', text:'BỆNH VIỆN QUỐC TẾ', variable:'s', fg:'#f6e7c1', px:46, inset:26, distance:12,
    call:"tbSign('BỆNH VIỆN QUỐC TẾ', '#17181a', '#f6e7c1', 46)" },
  { id:'atm', text:'ATM', variable:'s', fg:'#f6e7c1', px:60, inset:24, distance:12,
    call:"cbSign('ATM', '#365169', '#f6e7c1', 60)" },
];
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const write = (file, value) => fs.writeFileSync(file, JSON.stringify(value, null, 2) + '\n');
const run = promisify(execFile);

// Capture refs before merging; isolate only the three target material instances
// AFTER the original atlas packing. Baseline map pixels/UVs and shader features
// stay original. Final uses its actual runtime lightbox materials/registry.
export function instrumentWorld(source, variant) {
  for (const sign of signs) {
    const lines = source.split('\n'), indexes = lines.flatMap((line, i) => line.includes(sign.call) ? [i] : []);
    if (indexes.length !== 1) throw Error('Target call anchor moved: ' + sign.id);
    lines.splice(indexes[0] + 1, 0, `    (window.__fix2Pending ||= []).push({id:${JSON.stringify(sign.id)}, mesh:${sign.variable}});`);
    source = lines.join('\n');
  }
  const anchor = '  world.cellShops = world.cellSink.shops || [];';
  if (source.split(anchor).length !== 2) throw Error('Post-atlas anchor moved');
  return source.replace(anchor, `  window.__fix2Targets = window.__fix2Pending.map(({id,mesh}) => {
    mesh.updateWorldMatrix(true, false);
    const p = mesh.geometry.parameters, uv = mesh.geometry.attributes.uv, us=[], vs=[];
    for(let i=0;i<uv.count;i++){us.push(uv.getX(i));vs.push(uv.getY(i));}
    const corners=[[-p.width/2,-p.height/2,0],[p.width/2,-p.height/2,0],[p.width/2,p.height/2,0],[-p.width/2,p.height/2,0]].map(v=>new THREE.Vector3(...v).applyMatrix4(mesh.matrixWorld).toArray());
    const center=new THREE.Vector3().setFromMatrixPosition(mesh.matrixWorld).toArray(),normal=new THREE.Vector3(0,0,1).transformDirection(mesh.matrixWorld).toArray();
    ${variant === 'base' ? 'mesh.material = mesh.material.clone();' : ''}
    mesh.material.name='fix2_qa_'+id;
    return {id,material:mesh.material,corners,center,normal,uv:[Math.min(...us),Math.min(...vs),Math.max(...us),Math.max(...vs)]};
  });
${anchor}`);
}

async function diag(page, label, out, bootMs) {
  const pw = process.env.PW_PATH || '/usr/local/lib/node_modules/playwright-core/index.mjs';
  const adapter = `import {chromium} from ${JSON.stringify(pathToFileURL(pw).href)};
export function args(){return {get:(_key,fallback)=>fallback,has:()=>false};}
export async function openGame(){const browser=await chromium.connectOverCDP('http://127.0.0.1:18279');const pg=browser.contexts()[0].pages()[0];const facts=await pg.evaluate(()=>({tier:__hp.tier,gpu:__hp.gpu}));return {...facts,pg,hpReadyMs:${bootMs},startReadyMs:${bootMs},errors:[],close:async()=>{}};}`;
  const loader = path.join(out, 'diag-loader.mjs'), preload = path.join(out, 'diag-register.mjs');
  fs.writeFileSync(loader, `export async function resolve(spec,ctx,next){const r=await next(spec,ctx);return r.url.endsWith('/tools/qa/launch.mjs')?{url:${JSON.stringify('data:text/javascript;base64,' + Buffer.from(adapter).toString('base64'))},shortCircuit:true}:r;}`);
  fs.writeFileSync(preload, `import {register} from 'node:module';register(${JSON.stringify(pathToFileURL(loader).href)},import.meta.url);`);
  let output, exitCode = 0;
  try { const r = await run(process.execPath, ['--import', preload, 'tools/diag.mjs'], {timeout:120000,maxBuffer:2e6}); output = r.stdout + r.stderr; }
  catch (e) { output = (e.stdout || '') + (e.stderr || ''); exitCode = e.code; }
  fs.writeFileSync(path.join(out, `diag-${label}.txt`), output + '\nexit=' + exitCode + '\n');
  return { exitCode, completed:output.includes('Phương tiện:'), problems:output.split('VẤN ĐỀ:\n')[1]?.trim().split('\n').filter(Boolean) || [] };
}

function luminance(data, i) {
  const linear = v => (v /= 255) <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4;
  return .2126 * linear(data[i]) + .7152 * linear(data[i+1]) + .0722 * linear(data[i+2]);
}
export function classify(normal, mask, expected) {
  if (normal.width !== mask.width || normal.height !== mask.height) throw Error('Mask dimensions differ');
  const w=normal.width,h=normal.height,classes=new Uint8Array(w*h);
  let core=0,occluded=0;
  for(let p=0;p<w*h;p++) {
    const e=expected[p]; if(e===128) continue;
    core++;
    const i=p*4, rgb=[mask.data[i],mask.data[i+1],mask.data[i+2]],lo=Math.min(...rgb),hi=Math.max(...rgb);
    if(lo>=160 && hi-lo<=8)classes[p]=1;
    else if(hi<=40 && hi-lo<=3)classes[p]=2;
    else occluded++;
  }
  const sums=[0,0,0],counts=[0,0,0];
  for(let y=1;y<h-1;y++) for(let x=1;x<w-1;x++) {
    const p=y*w+x,c=classes[p]; if(!c)continue;
    let eroded=true;for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++)if(classes[p+dy*w+dx]!==c)eroded=false;
    if(eroded){sums[c]+=luminance(normal.data,p*4);counts[c]++;}
  }
  if(counts[1]<20 || counts[2]<20) throw Error('Insufficient eroded text/background pixels: '+counts);
  const text=sums[1]/counts[1],background=sums[2]/counts[2];
  let markerArea=0,nonMarker=0;
  for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++){
    const p=y*w+x;if(expected[p]===128)continue;
    let interior=true;for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++)if(expected[p+dy*w+dx]===128)interior=false;
    if(!interior)continue;markerArea++;
    const rgb=[mask.data[p*4],mask.data[p*4+1],mask.data[p*4+2]];
    if(Math.max(...rgb)-Math.min(...rgb)>3)nonMarker++;
  }
  return {textLuminance:text,backgroundLuminance:background,contrast:(text+.05)/(background+.05),textPixels:counts[1],backgroundPixels:counts[2],occlusionFraction:markerArea?nonMarker/markerArea:null,occlusionMethod:'non-gray foreground within eroded projected sign; verify foliage in crop',markerArea,nonMarker,unclassifiedCoreFraction:core?occluded/core:null,erosionPx:1,markerThresholds:{whiteMin:160,whiteChromaMax:8,blackMax:40,blackChromaMax:3}};
}

function projectedInterior(points, clip) {
  const xs=points.map(p=>p[0]),ys=points.map(p=>p[1]),left=Math.min(...xs)+1,right=Math.max(...xs)-1,top=Math.min(...ys)+1,bottom=Math.max(...ys)-1;
  return Array.from({length:clip.width*clip.height},(_,p)=>{
    const x=clip.x+p%clip.width+.5,y=clip.y+Math.floor(p/clip.width)+.5;
    return x>left&&x<right&&y>top&&y<bottom?0:128;
  });
}
export function analyzeSummary(result, out) {
  // Re-analyse saved crops without another world boot. Thresholds are identical
  // for BASE/FINAL and all hours; reject coloured occluders in BOTH classes.
  for(const entry of result.cases){
    Object.assign(entry,classify(decodePng(path.join(out,entry.normal)),decodePng(path.join(out,entry.mask)),projectedInterior(entry.points,entry.clip)));
    entry.pass=entry.hour==='12:00'||entry.contrast>=4.5;
  }
  result.newErrors=[];
  for(const profile of ['T1','T3'])for(const kind of ['pageErrors','consoleErrors']){
    const base=result.sessions.find(s=>s.profile===profile&&s.variant==='base')?.[kind]||[],final=result.sessions.find(s=>s.profile===profile&&s.variant==='final')?.[kind]||[],remaining=base.slice();
    for(const message of final){const i=remaining.indexOf(message);if(i>=0)remaining.splice(i,1);else result.newErrors.push({profile,kind,message});}
  }
  result.pass=result.cases.length===24&&result.cases.filter(c=>c.variant==='final').every(c=>c.pass)&&result.dayIdentity.length===6&&result.dayIdentity.every(c=>c.identical)&&result.programDelta?.every(r=>r.delta===0)&&!result.newErrors.length&&result.sessions.filter(s=>s.variant==='final').every(s=>s.signMats===3&&s.registryAfter===3);
  result.analysis={sourceSha256:hash(fs.readFileSync(new URL(import.meta.url))),method:'unlit mask marker classes; projected interior; WCAG mean luminance; 1px erosion',at:new Date().toISOString()};
  return result;
}

async function readMaskBeforeBloom(page, clip) {
  return page.evaluate(clip=>{
    const h=__hp,r=h.renderer,rt=h.post?.scenePass?.sceneRT;
    if(!rt)return null;
    if(rt.width!==1280||rt.height!==720)throw Error('Unexpected mask render-target size');
    const gl=r.getContext(),previous=gl.getParameter(gl.READ_FRAMEBUFFER_BINDING),pack=gl.getParameter(gl.PIXEL_PACK_BUFFER_BINDING),fbo=gl.createFramebuffer();
    try{
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER,null);gl.bindFramebuffer(gl.READ_FRAMEBUFFER,fbo);
      gl.framebufferTexture2D(gl.READ_FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,r.properties.get(rt.texture).__webglTexture,0);
      if(gl.checkFramebufferStatus(gl.READ_FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('Mask target not readable');
      const type=gl.getParameter(gl.IMPLEMENTATION_COLOR_READ_TYPE),format=gl.getParameter(gl.IMPLEMENTATION_COLOR_READ_FORMAT);
      const Type=type===gl.FLOAT?Float32Array:type===gl.HALF_FLOAT?Uint16Array:type===gl.UNSIGNED_BYTE?Uint8Array:null;
      if(format!==gl.RGBA||!Type)throw Error('Unsupported mask readback format');
      const pixels=new Type(clip.width*clip.height*4);
      gl.readPixels(clip.x,720-clip.y-clip.height,clip.width,clip.height,format,type,pixels);
      if(gl.getError()!==gl.NO_ERROR)throw Error('Mask readback GL error');
      const half=v=>{const s=v&0x8000?-1:1,e=v>>10&31,f=v&1023;return s*(e?e===31?Infinity:(1+f/1024)*2**(e-15):f*2**-24);};
      const white=1.18/r.toneMappingExposure,rgba=new Uint8ClampedArray(pixels.length);
      for(let y=0;y<clip.height;y++)for(let x=0;x<clip.width;x++){
        const a=((clip.height-1-y)*clip.width+x)*4,b=(y*clip.width+x)*4;
        for(let c=0;c<3;c++){const raw=type===gl.HALF_FLOAT?half(pixels[a+c]):type===gl.UNSIGNED_BYTE?pixels[a+c]/255:pixels[a+c];rgba[b+c]=Math.round(raw/white*255);}
        rgba[b+3]=255;
      }
      const canvas=document.createElement('canvas');canvas.width=clip.width;canvas.height=clip.height;
      canvas.getContext('2d').putImageData(new ImageData(rgba,clip.width,clip.height),0,0);
      return {png:canvas.toDataURL('image/png').split(',')[1],source:'sceneRT before AO/bloom/tone mapping; unlit radiance normalised by HP_UNLIT_K',whiteReference:white,readType:type};
    }finally{gl.bindFramebuffer(gl.READ_FRAMEBUFFER,previous);gl.bindBuffer(gl.PIXEL_PACK_BUFFER,pack);gl.deleteFramebuffer(fbo);}
  },clip);
}

export async function runSignProbe(options={}) {
  const root=path.resolve(options.root||'.'),out=path.resolve(options.out||'/work/evidence/fix2/contrast');
  fs.mkdirSync(out,{recursive:true});
  const baseFile=path.resolve(options['base-world']||'/work/evidence/fix2/source/base-js-world.js');
  const sources={base:fs.readFileSync(baseFile,'utf8'),final:fs.readFileSync(path.join(root,'js/world.js'),'utf8')};
  const result={schema:'hp-fix2-sign-contrast/1',startedAt:new Date().toISOString(),viewport:{width:1280,height:720},dpr:1,seed:314159,renderer:'CPU SwiftShader: functional/contrast only',sources:Object.fromEntries(Object.entries(sources).map(([k,v])=>[k,hash(v)])),sessions:[],cases:[],dayIdentity:[],pass:false};
  const save=()=>write(path.join(out,'summary.json'),result);
  let browser,server;
  try {
    server=await startServer(root,18276,{env:'box'});
    const {chromium}=await import(process.env.PW_PATH||'/usr/local/lib/node_modules/playwright-core/index.mjs');
    browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/chromium',timeout:180000,args:['--no-sandbox','--disable-dev-shm-usage','--use-angle=swiftshader','--enable-unsafe-swiftshader','--remote-debugging-port=18279','--disable-background-networking','--disable-component-update','--disable-sync','--mute-audio','--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows']});
    result.chromium=browser.version();result.browserProcesses=1;save();
    for(const profile of (options.profiles||'T1,T3').split(',')) for(const variant of (options.variants||'base,final').split(',')) {
      const session={profile,variant,pageErrors:[],consoleErrors:[],httpErrors:[],requestFailures:[],closed:false};result.sessions.push(session);save();
      const ctx=await browser.newContext({viewport:result.viewport,deviceScaleFactor:1,serviceWorkers:'block'});
      try {
        await ctx.addInitScript(parityClockInit,{seed:result.seed,virtualSource:virtualClockInit.toString()});
        const page=await ctx.newPage();page.setDefaultTimeout(300000);
        const body=instrumentWorld(sources[variant],variant);session.instrumentedSourceSha256=hash(body);
        fs.writeFileSync(path.join(out,`served-${variant}-${profile}-world.js`),body);
        await page.route(/\/js\/world\.js(?:\?.*)?$/,route=>route.fulfill({status:200,contentType:'text/javascript; charset=utf-8',body}));
        page.on('pageerror',e=>session.pageErrors.push(e.message));
        page.on('console',m=>{if(m.type()==='error')session.consoleErrors.push(m.text());});
        page.on('requestfailed',r=>session.requestFailures.push({url:r.url(),error:r.failure()?.errorText}));
        page.on('response',r=>{if(r.status()>=400)session.httpErrors.push({url:r.url(),status:r.status()});});
        const params=new URLSearchParams({qa:'1',server:'off',qaTier:profile==='T1'?'1':'3',qaProfile:profile,quality:profile==='T1'?'lite':'full',aq:'0',gfx2:'0',cityx:'1',time:'12:00',timefreeze:'1',weather:'clear',assetsrc:'local'});
        console.log('Boot contrast '+variant+' '+profile);const start=Date.now();
        await page.goto('http://127.0.0.1:18276/index.html?'+params,{waitUntil:'domcontentloaded',timeout:300000});await enterSolo(page);
        session.bootMs=Date.now()-start;
        await page.evaluate(()=>{__hp.pinQuality(true);const rt=__hp.post?.scenePass?.sceneRT;if(rt?.samples){rt.samples=0;rt.dispose();}});
        Object.assign(session,await page.evaluate(()=>({tier:__hp.tier,gpu:__hp.gpu,signMats:__hp.world.signMats?.length||0,targets:window.__fix2Targets.map(t=>({id:t.id,center:t.center,normal:t.normal,corners:t.corners,uv:t.uv,map:t.material.map.name,mapSize:[t.material.map.image.width,t.material.map.image.height],emissive:t.material.emissive.toArray()}))})));
        if(session.tier!==(profile==='T1'?1:3))throw Error('Forced tier mismatch');save();
        if(profile==='T1' && options.diag!=='0') { session.diag=await diag(page,variant,out,session.bootMs);save(); }
        await page.evaluate(async()=>{await import('/js/gfx/golden_hook.js');for(const d of document.querySelectorAll('dialog[open]'))d.close();(await import('/js/ui3/activity-overlay.js')).closeActivity();(await import('/js/phone/registry.js')).closePhone();(await import('/js/ui.js')).closeDialogue();});
        await page.addStyleTag({content:'body>*:not(#scene),body>*:not(#scene) *{visibility:hidden!important}'});
        for(const sign of signs.filter(s=>!options.signs||options.signs.split(',').includes(s.id))) for(const hour of (options.hours||'12:00,21:00').split(',')) {
          console.log('Capture '+variant+' '+profile+' '+sign.id+' '+hour);save();
          const entry={variant,profile,sign:sign.id,hour};result.pending=entry;save();
          entry.pose=await page.evaluate(async({sign,hour})=>{
            const h=__hp,t=window.__fix2Targets.find(t=>t.id===sign.id),eye=t.center.map((v,i)=>v+t.normal[i]*sign.distance),target=t.center;
            const ground=h.gh(eye[0],eye[2]),yaw=Math.atan2(target[0]-eye[0],target[2]-eye[2]);
            h.golden.load({schema:'hp-golden-scenes/1',scenes:[{id:'sign',conditions:{main:{hour,weather:'clear',wetness:0,date:'2026-10-04'}},cameras:{walk:{lm:'opera',dx:eye[0],dz:eye[2],eyeAboveGround:eye[1]-ground,yaw,pitch:0,fov:60}}}]});
            __goldenClock.beginShot(60000);await h.golden.apply('sign','main','walk');h.golden.aim({eye,target,fov:60},{absolute:true});
            return {eye,target,fov:60,distance:sign.distance};
          },{sign,hour});
          entry.settleAttempts=[];
          for(let attempt=0;attempt<3;attempt++){
            entry.settle=await page.evaluate(()=>{__goldenClock.resume();return __hp.golden.settle({timeoutMs:90000,minFrames:6,stableFrames:3});});
            entry.settleAttempts.push(entry.settle);save();
            if(entry.settle.settled)break;
            console.log(JSON.stringify({retrySettle:sign.id,attempt,frames:entry.settle.frames,queues:entry.settle.queues}));
          }
          if(!entry.settle.settled)throw Error('Sign view did not settle '+sign.id);
          const projected=await page.evaluate(id=>{
            const h=__hp,t=window.__fix2Targets.find(t=>t.id===id),c=h._aerialCam||h.camera;
            const points=t.corners.map(v=>new h.THREE.Vector3(...v).project(c).toArray()).map(v=>[(v[0]+1)*640,(1-v[1])*360]);
            return {points,programs:h.renderer.info.programs.length,emissiveIntensity:t.material.emissiveIntensity,clock:__goldenClock.state(),weather:h.weather.rendered?.state,signMats:h.world.signMats?.length||0};
          },sign.id);
          Object.assign(entry,projected);
          const xs=projected.points.map(p=>p[0]),ys=projected.points.map(p=>p[1]),clip={x:Math.max(0,Math.floor(Math.min(...xs))-2),y:Math.max(0,Math.floor(Math.min(...ys))-2)};
          clip.width=Math.min(1280-clip.x,Math.ceil(Math.max(...xs))+2-clip.x);clip.height=Math.min(720-clip.y,Math.ceil(Math.max(...ys))+2-clip.y);entry.clip=clip;
          const stem=`${variant}-${profile}-${sign.id}-${hour.replace(':','')}`;
          entry.normal=stem+'-normal.png';const normal=await page.screenshot({clip,path:path.join(out,entry.normal),timeout:180000});
          const maskSwap=await page.evaluate(({id,sign})=>{
            const h=__hp,t=window.__fix2Targets.find(t=>t.id===id),map=t.material.map,c=document.createElement('canvas');c.width=map.image.width;c.height=map.image.height;
            const g=c.getContext('2d'),[u0,v0,u1,v1]=t.uv;
            g.fillStyle='#000000';g.fillRect(0,0,c.width,c.height);g.translate(u0*c.width,(1-v1)*c.height);g.scale((u1-u0)*c.width/512,(v1-v0)*c.height/84);
            g.fillStyle='#ffffff';g.font=`bold ${sign.px}px system-ui, sans-serif`;g.textAlign='center';g.textBaseline='middle';g.fillText(sign.text,256,44,512-sign.inset);
            const mask=new h.THREE.CanvasTexture(c);mask.colorSpace=map.colorSpace;mask.anisotropy=map.anisotropy;
            t.qaMask=mask;t.qaOriginal=t.material;t.qaMaterial=new h.THREE.MeshBasicMaterial({map:mask,fog:false});t.qaMeshes=[];
            h.scene.traverse(o=>{if(o.material===t.material){t.qaMeshes.push(o);o.material=t.qaMaterial;}});
            if(!t.qaMeshes.length)throw Error('Target material not retained after freezeStatic '+id);
            return {targetMeshes:t.qaMeshes.map(o=>o.name),registry:h.world.signMats?.length||0};
          },{id:sign.id,sign});
          await page.evaluate(()=>__goldenClock.step(0));
          entry.mask=stem+'-mask.png';let mask=await page.screenshot({clip,path:path.join(out,entry.mask),timeout:180000});
          const rawMask=await readMaskBeforeBloom(page,clip);
          if(rawMask){entry.maskPost=stem+'-mask-post.png';fs.renameSync(path.join(out,entry.mask),path.join(out,entry.maskPost));mask=Buffer.from(rawMask.png,'base64');fs.writeFileSync(path.join(out,entry.mask),mask);const {png,...meta}=rawMask;entry.maskReadback=meta;}
          Object.assign(entry,classify(decodePng(normal),decodePng(mask),projectedInterior(entry.points,entry.clip)),{targetMeshes:maskSwap.targetMeshes,normalRgbaSha256:hash(decodePng(normal).data),maskRgbaSha256:hash(decodePng(mask).data)});
          await page.evaluate(id=>{const t=window.__fix2Targets.find(t=>t.id===id);for(const o of t.qaMeshes)o.material=t.qaOriginal;t.qaMask.dispose();t.qaMaterial.dispose();delete t.qaMeshes;},sign.id);
          entry.pass=hour==='12:00'||entry.contrast>=4.5;result.cases.push(entry);delete result.pending;save();console.log(JSON.stringify({variant,profile,sign:sign.id,hour,contrast:entry.contrast,occlusion:entry.occlusionFraction,programs:entry.programs,pass:entry.pass}));
        }
        session.programCount=await page.evaluate(()=>__hp.renderer.info.programs.length);
        session.registryAfter=await page.evaluate(()=>__hp.world.signMats?.length||0);save();
      } finally { await ctx.close();session.closed=true;save(); }
    }
    for(const profile of ['T1','T3'])for(const sign of signs){
      const a=result.cases.find(c=>c.variant==='base'&&c.profile===profile&&c.sign===sign.id&&c.hour==='12:00'),b=result.cases.find(c=>c.variant==='final'&&c.profile===profile&&c.sign===sign.id&&c.hour==='12:00');
      if(a&&b)result.dayIdentity.push({profile,sign:sign.id,...comparePng(path.join(out,a.normal),path.join(out,b.normal))});
    }
    result.programDelta=['T1','T3'].map(profile=>{const a=result.sessions.find(s=>s.profile===profile&&s.variant==='base'),b=result.sessions.find(s=>s.profile===profile&&s.variant==='final');return {profile,base:a?.programCount,final:b?.programCount,delta:a&&b?b.programCount-a.programCount:null};});
    analyzeSummary(result,out);
  } catch(e) {result.fatal=e.stack;console.error(e.stack);}
  finally {if(browser)await browser.close();if(server)await server.close();result.closed=true;result.finishedAt=new Date().toISOString();save();}
  return result;
}
if(process.argv[1]&&pathToFileURL(path.resolve(process.argv[1])).href===import.meta.url){
  const options={};for(let i=2;i<process.argv.length;i+=2){const key=process.argv[i].replace(/^--/,'');if(!['root','out','base-world','profiles','variants','diag','analyze-only','signs','hours'].includes(key)||!process.argv[i+1])throw Error('Unknown/missing '+process.argv[i]);options[key]=process.argv[i+1];}
  let result;
  if(options['analyze-only']){const out=path.resolve(options['analyze-only']);result=analyzeSummary(JSON.parse(fs.readFileSync(path.join(out,'summary.json'))),out);write(path.join(out,'summary.json'),result);}
  else result=await runSignProbe(options);
  console.log(JSON.stringify({pass:result.pass,fatal:result.fatal||null,closed:result.closed}));if(!result.pass)process.exitCode=1;
}
