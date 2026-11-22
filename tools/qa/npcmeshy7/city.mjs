import fs from 'node:fs';
import path from 'node:path';
import { PW_URL } from '../pw.mjs';
import { gpuChromeArgs } from '../gpulock.mjs';
import {trackTextureStorage} from './gpu_memory.mjs';
import { reviewHost, dispatch } from './host.mjs';
const [mode, out, temp, ...tiers] = process.argv.slice(2);
if (!['base','after','shots','field','stream','crossings','stalls'].includes(mode) || !out || !temp) throw Error('city.mjs base|after|shots|field|stream|crossings|stalls OUTPUT TEMP [3 1]');
const host=await reviewHost(mode), tmp=fs.mkdtempSync(path.join(temp,'npcmeshy7-chrome-'));
process.env.TMPDIR=tmp;
const {chromium}=await import(PW_URL);
const headed=process.env.NPCMESHY7_HEADED==='1';
const sampleFrames=Number(process.env.NPCMESHY7_FRAMES??180);
if(!Number.isInteger(sampleFrames)||sampleFrames<30||sampleFrames>1200)throw Error('Expected 30–1200 rendered frames');
const report={mode,dispatch,pin:host.pin,headed,sampleFrames,runs:[]};
const save=()=>fs.writeFileSync(path.join(out,mode+'.json'),JSON.stringify(report,null,2)+'\n');
const scenes=[
  {key:'street',x:-20,z:104,dx:8,dz:10},
  {key:'market',x:-1119,z:276,dx:4,dz:8},
  {key:'pier',x:-24,z:-1009,dx:12,dz:9},
];
async function pose(page,s) {
  return page.evaluate(s=>{
    const h=__hp; const y=h.world.footSurfaceY(s.x,s.z,h.world.groundHeight(s.x,s.z));
    h.teleport(s.x,s.z,Math.atan2(s.dx,s.dz),0,.1);
    const c=new h.THREE.PerspectiveCamera(52,h.camera.aspect,.12,6000);
    c.position.set(s.x+s.dx,y+3,s.z+s.dz); c.lookAt(s.x,y+1,s.z); c.updateMatrixWorld(true);
    h._aerialCam=c; h.camera.position.copy(c.position);h.camera.quaternion.copy(c.quaternion);h.camera.updateMatrixWorld(true);
  },s);
}
async function measure(pg,count) {
  return pg.evaluate(async count=>{
    const h=__hp,r=h.renderer,old=h.scene.onAfterRender,reset=r.info.autoReset;
    let painted=false,last=0;const rows=[];
    h.scene.onAfterRender=function(...args){old.apply(this,args);if(args[2]===h._aerialCam)painted=true;};
    try{
      r.info.autoReset=false;r.info.reset();const start=performance.now();
      while(rows.length<count && performance.now()-start<90000){
        const t=await new Promise(requestAnimationFrame);if(!painted)continue;
        if(last)rows.push([t-last,r.info.render.calls,r.info.render.triangles]);last=t;painted=false;r.info.reset();
      }
      if(rows.length!==count)throw Error('Incomplete rendered-frame sample '+rows.length);
      const pct=(col,p)=>rows.map(a=>a[col]).sort((a,b)=>a-b)[Math.floor((count-1)*p)];
      const stats=h.npc4?.stats();return {frames:count,fps:1000*count/rows.reduce((s,a)=>s+a[0],0),p50:pct(0,.5),p95:pct(0,.95),calls:pct(1,.5),triangles:pct(2,.5),stats,raw:rows,textureCount:r.info.memory.textures,pixelRatio:r.getPixelRatio(),drawingBuffer:[r.domElement.width,r.domElement.height],
        roleCounts:Object.fromEntries([...new Set(h.npc4.actors.map(a=>a.role.base))].map(base=>[base,h.npc4.actors.filter(a=>a.role.base===base).length])),
        castSites:h.npc4.actors.filter(a=>a.castSite).map(a=>[a.id,a.castSite,a.role.base,a.home.x,a.home.z]),gpuTextures:window.castTextureCensus?.(),castSources: h.castResidency?.()??[],
        actors:h.npc4?.actors.filter(a=>a.model?.visible).map(a=>[a.id,a.role.base,a.lod])};
    }finally{r.info.autoReset=reset;h.scene.onAfterRender=old;}
  },count);
}
let browser;
try{
  browser=await chromium.launch({headless:!headed,executablePath:process.env.CHROME_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',args:['--use-angle=metal','--enable-gpu','--ignore-gpu-blocklist','--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows',...gpuChromeArgs()]});
  for(const tier of (tiers.length?tiers:['3','1']).map(Number)){
    const mobile=tier<=1;
    const ctx=await browser.newContext({viewport:mobile?{width:932,height:430}:{width:1280,height:720},deviceScaleFactor:1,hasTouch:mobile,isMobile:mobile,serviceWorkers:'block',...(mobile&&{userAgent:'Mozilla/5.0 (Linux; Android 14; Mobile) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/144.0.0.0 Mobile Safari/537.36'})});
    await ctx.route('**/*',r=>new URL(r.request().url()).hostname==='127.0.0.1'?r.continue():r.abort());
    if(['base','after'].includes(mode))await ctx.addInitScript(trackTextureStorage);
    await ctx.addInitScript(()=>{let seed=49031;Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);localStorage.setItem('hp3d.graphics.v1',JSON.stringify({fps:'60'}));});
    const pg=await ctx.newPage(),row={requested:tier,errors:[],scenes:[]};report.runs.push(row);save();
    pg.on('pageerror',e=>{row.errors.push(e.message);console.error(e.message);});
    pg.on('console',m=>{if(/Shader Error|VALIDATE_STATUS false|\[npc4\].*(failed|unavailable)/.test(m.text()))console.error(m.text().slice(0,350));});
    await pg.goto(host.url+'/?qa=1&qaTier='+tier+'&server=off&weather=clear&time=09:00&timefreeze=1&labels=0',{waitUntil:'domcontentloaded',timeout:240000});
    await pg.waitForFunction(()=>window.__hp?.world&&!document.querySelector('#startBtn')?.classList.contains('loading'),null,{timeout:360000});
    await pg.evaluate(()=>{for(const d of document.querySelectorAll('dialog[open]'))d.close();document.querySelector('#appearanceChoice [data-gender="male"]')?.click();document.querySelector('#mpSolo')?.click();document.querySelector('#startBtn')?.click();__hp.pinQuality(true);});
    await pg.waitForFunction(()=>window.__hp?.npc4?.isEnabled(),null,{timeout:150000});
    Object.assign(row,await pg.evaluate(async()=>({tier:__hp.tier,gpu:__hp.gpu,lite:(await import('/js/device.js')).LITE})));
    if(row.tier!==tier||row.lite!==mobile||!/Metal|Apple/.test(row.gpu)||/SwiftShader/.test(row.gpu))throw Error('Unexpected profile '+JSON.stringify(row));
    if(mode==='after'||mode==='stream')await pg.evaluate(async()=>{__hp.castResidency=(await import('/js/cast/skin.js')).castResidency;});
    await pg.addStyleTag({content:'body > :not(#scene){visibility:hidden!important} #scene{visibility:visible!important}'});
    for(const s of ['base','after'].includes(mode)?scenes:[]){
      await pose(pg,s);await pg.waitForTimeout(4500);await measure(pg,60);const m=await measure(pg,sampleFrames);
      row.scenes.push({key:s.key,...m});save();console.log(mode,tier,s.key,m.fps,m.stats?.residentTextureBytes);
    }
    if(mode==='stream'){
      for(const scene of [...scenes,{key:'empty',x:1050,z:-1340,dx:6,dz:8}]){
        await pose(pg,scene);await pg.waitForTimeout(3500);
        const data=await pg.evaluate(()=>({sources:__hp.castResidency(),budget:__hp.npc4.stats().active,
          active:__hp.npc4.actors.filter(a=>a.cast&&a.lod!=='hidden').map(a=>({base:a.role.base,lod:a.lod,distance:a.camDist}))}));
        row.scenes.push({key:scene.key,...data});save();
      }
    }
    if(mode==='crossings'){const {captureRoles,sampleCrossing}=await import('./roles.mjs');await captureRoles(pg,tier,out,[]);row.crossing=await sampleCrossing(pg,tier,out);save();}
    if(mode==='field'){const {captureRoles}=await import('./roles.mjs');row.shots=await captureRoles(pg,tier,out,['kite']);save();}
    if(mode==='stalls'){const {checkMarketStalls}=await import('./roles.mjs');row.marketRoom=await checkMarketStalls(pg);save();}
    if(mode==='shots'){const {captureRoles,sampleCrossing}=await import('./roles.mjs');row.shots=await captureRoles(pg,tier,out);row.crossing=await sampleCrossing(pg,tier,out);save();}
    await ctx.close();
  }
}catch(e){report.error=e.stack;console.error(e.stack);process.exitCode=1;}
finally{await browser?.close();await host.close();fs.rmSync(tmp,{recursive:true,force:true});save();}
