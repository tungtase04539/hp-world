import { qaAllowed } from '../qagate.js';
import { installXb4, deferXb4Compiles } from './xb4_install.js';
import { keyBlend } from './sky/tod.js';
import { sunDirection, elevDeg } from '../skymodel.js';
import { parseGfx2 } from './flags.js';
import { pickProfile, renderProfile } from './profile.js';
import { readBenchCache, runMicrobench } from './microbench.js';
import { createGovernor, readDemotion } from './governor.js';
import { createDynres } from './dynres.js';
import { createRTPool } from './rtpool.js';
import { createFinalPass2 } from './finalpass.js';
import { createLutDriver } from './lut.js';
import { LUT_DATA } from './lut_data.js';
import { registerWarm, registerBloomWarm, warmAll, warmupAPI } from './warmup.js';

/** Owner GQ4/GQ5. refreshHz affects scheduling in frameDue, not this policy. */
export function frameCap(graphics={}, {isMobile=false,profile='T1',refreshHz=60}={}) {
  const id=typeof profile==='string'?profile:profile.id;
  if(graphics.battery||graphics.fps==='30')return 30;
  return graphics.fps==='120'&&!isMobile&&['T3','T2'].includes(id)?120:60;
}
const unchanged=value=>value,noop=()=>{},resolved=()=>Promise.resolve();
const normalizedBloom=new WeakSet();
function retainAuthoredBloom(bloom) {
  if(!bloom?.copyUniforms?.opacity||normalizedBloom.has(bloom))return;
  // XD6's strengths were authored with r160's alpha-based additive bloom:
  // RGB=s*sum(mips), alpha=3*s, SrcAlpha/One => 3*s*s*sum(mips).
  // r186 bakes 3 into RGB and uses One/One, losing one factor of s.
  // Adapt that composition boundary; keep the recipe, threshold and blur intact.
  const render=bloom.render;
  bloom.render=function(...args) {
    const opacity=this.copyUniforms.opacity,previous=opacity.value;
    opacity.value=previous*this.strength;
    try{return render.apply(this,args);}finally{opacity.value=previous;}
  };
  normalizedBloom.add(bloom);
}
let runtimeId=0;
export function initGfx2({params=new URLSearchParams(),device={},graphics={},bootLite=false}={}) {
  const flags=parseGfx2(params,{qa:qaAllowed()});
  // Inert before reading storage, device properties or the recovery getter.
  if(!flags.on)return {core:false,grade:false,flags,profile:null,rendererOpts:unchanged,canvasPixelRatio:unchanged,
    sceneOpts:unchanged,createFinalPass:unchanged,frameCap:(_g,_hz,base)=>base,install:noop,resize:noop,
    frameBegin:noop,frameEnd:noop,look:noop,warm:resolved};
  const id=++runtimeId,isMobile=!!device.IS_MOBILE,lite=!!(typeof bootLite==='function'?bootLite():bootLite),gpu=device.GPU_NAME??'';
  let storage;try{storage=globalThis.localStorage;}catch{}
  const cachedBench=readBenchCache(storage,{gpu}),demotion=readDemotion(storage,gpu);
  // Existing localhost qaTier is also an explicit profile diagnostic. This is
  // needed to exercise T1/T3 on a software renderer without changing its GPU name.
  const local=/^(localhost|127\.0\.0\.1)$/.test(globalThis.location?.hostname??'');
  const qaTier=local&&params.get('qa')==='1'&&/^[0-3]$/.test(params.get('qaTier')??'')?`T${params.get('qaTier')}`:undefined;
  const choose=bench=>pickProfile({tier:device.TIER,isMobile,isIOS:!!device.IS_IOS,software:!!device.SOFTWARE_GL,
    quality:graphics.quality,qaProfile:flags.qa.profile??qaTier,bootLite:lite,bench,cached:demotion??cachedBench});
  const profile=choose(),grade=flags.has('grade');let row=renderProfile(profile.id),cap=frameCap(graphics,{isMobile,profile});
  let ctx=null,frameStart=null,frameTs=null,previousTs=null,lastSecond=-Infinity,lastHours=null,warmed=false;
  let benchResult=null,governor=createGovernor({profile,gpu,storage});
  const fixed=globalThis.navigator?.webdriver===true||params.get('aq')==='0'||flags.qa.dynres==='off'||!row.dynres;
  const controller=createDynres({range:row.dynresRange??[1,1],fixed,pinned:typeof flags.qa.dynres==='number'?flags.qa.dynres:null});
  const unregister=[];
  let xb4=null,compileGate=null,lateWarm=null;
  const pool=createRTPool({maxRenderMP:row.maxRenderMP,onMaterials:(material,key)=>registerWarm({id:`x0d.${id}.dynres.${key}`,material,targets:['post'],profiles:key==='copy'?undefined:['T3','T2']})});
  const identity=createLutDriver({identity:true,taps:1});
  const authored=grade?createLutDriver({data:LUT_DATA,taps:row.lutTaps,pickKeys:flags.has('sky')?keyBlend:undefined}):null;
  let activeLut=flags.qa.lutIdentity||!authored?identity:authored,final=null;
  const dynres={get scale(){return controller.scale;},get floor(){return controller.floor;},get range(){return controller.range;},
    get pinned(){return controller.pinned;},get cpuBound(){return controller.cpuBound;},get overBudget(){return controller.overBudget;},
    history:n=>controller.history(n),pin(value){if(!qaAllowed())return controller.scale;const s=controller.pin(value);pool.setScale(s);return s;}};
  function canvasPixelRatio(){return Math.min(globalThis.window?.devicePixelRatio||1,row.dprCap);}
  function resize(options) {
    if(options)ctx={...ctx,...options};if(!ctx?.renderer||!ctx.composer)return;
    compileGate??=deferXb4Compiles(ctx.renderer,flags);
    const {renderer,composer,bloomPass}=ctx,pr=canvasPixelRatio(),w=globalThis.window.innerWidth,h=globalThis.window.innerHeight;
    if(renderer.getPixelRatio()!==pr)renderer.setPixelRatio(pr);
    if(composer._pixelRatio!==pr)composer.setPixelRatio(pr);
    composer.setSize(w,h);
    if(bloomPass){
      if(!['T3','T2'].includes(profile.id))bloomPass.enabled=false;
      if(profile.id!=='T3')bloomPass.setSize(Math.round(w*pr/2),Math.round(h*pr/2));
    }
    pool.setScale(controller.scale);
  }
  function createFinalPass(){
    final=createFinalPass2({profile,lut:activeLut,fxaa:flags.qa.fxaa});
    for(const material of final.warmMaterials())unregister.push(registerWarm({id:`x0d.${id}.${material.name}`,material,targets:['screen']}));
    unregister.push(registerWarm({id:`x0d.${id}.lut.upload`,material:final.material,targets:['screen']}));
    return final;
  }
  function describe(){const size=pool.describe();return {profile:profile.id,source:profile.source,aa:row.aa,msaaSamples:row.msaaSamples,
    lutTaps:activeLut.taps,sharpen:final?.material.uniforms.uSharpen.value??0,internalW:size.internalW,internalH:size.internalH,
    outputW:size.outputW,outputH:size.outputH,scale:controller.scale,frameCap:cap};}
  function changeProfile(next) {
    Object.assign(profile,next);row=renderProfile(profile.id);pool.setCap(row.maxRenderMP);controller.setRange(row.dynresRange??[1,1]);
    if(ctx?.scenePass){ctx.scenePass.aoEnabled=['T3','T2'].includes(profile.id)&&!!device.GFX?.ao;ctx.scenePass.sceneRT.samples=row.msaaSamples;}
    // The governor can only change T2M -> T1; both use the same final shader.
    resize();
  }
  function frameBegin(ts) {
    if(frameStart!==null)previousTs=null; // a previous frame returned without drawing (interior/loading)
    frameStart=performance.now();frameTs=ts??frameStart;
  }
  function frameEnd() {
    if(frameStart===null)return;
    const now=performance.now(),cpuMs=now-frameStart;
    if(previousTs!==null) {
      const b=row;
      // Never start a TIME_ELAPSED query here. X0b owns the one active query.
      // Phones without a timer use rendered rAF deltas + measured CPU time.
      const stats=ctx?.hp?.gfx?.stats;
      let gpuMs=null;
      if(now-lastSecond>=1000){lastSecond=now;if(stats?.active)gpuMs=stats.window(1000).gpuP95;}
      const scale=controller.push({frameMs:frameTs-previousTs,cpuMs,gpuMs,targetMs:1000/cap,cpuBudgetMs:b.cpuFrameMs??Infinity,gpuBudgetMs:b.gpuMs??Infinity});
      pool.setScale(scale);final?.autoSharpen(row.sharpen&&scale<.9?.16:0);
      if(now===lastSecond&&!controller.pinned) {
        const next=governor.push({scale,floor:controller.floor,overBudget:controller.overBudget,cpuBound:controller.isCpuBound});
        if(next!==profile.id)changeProfile({id:next,source:'phone-demoted',reason:'10 seconds over budget at the dynres floor'});
      }
    }
    xb4?.frameEnd();
    previousTs=frameTs;frameStart=null;
  }
  function look(sky,weatherState) {
    xb4?.update(sky,weatherState);
    const hours=sky.hours,delta=lastHours===null?0:((hours-lastHours+24)%24);lastHours=hours;
    const seasonal=xb4?.sky?{doy:xb4.date().doy}:{};
    authored?.update({...seasonal,hours,sunEl:sky.sunEl,weather:weatherState?.state??'clear',weatherIntensity:weatherState?.intensity??1,gameDtHours:delta});
    authored?.slice();
  }
  function install(options) {
    ctx={...ctx,...options};const gfx=options.hp.gfx ||= {};
    retainAuthoredBloom(options.hp.bloomPass??options.bloomPass);
    Object.assign(gfx,{flags,profile,dynres,pipeline:{describe,resize,pool},warmup:warmupAPI(options.renderer),
      lut:{useIdentity(on=true){activeLut=on||!authored?identity:authored;final?.setLut(activeLut);},describe:()=>activeLut.describe(),
        describeAll:()=>({active:activeLut.describe(),authored:authored?.describe()??null}),get driver(){return activeLut;}},
      governor:{get profile(){return governor.profile;},get demoted(){return governor.demoted;},get overBudgetAtFloor(){return governor.overBudgetAtFloor;}}});
    if(!isMobile&&['T3','T2'].includes(profile.id)) {
      const select=globalThis.document.querySelector('select[data-graphics="fps"]');
      if(select&&!select.querySelector('option[value="120"]')){const option=document.createElement('option');option.value='120';option.textContent='120 FPS';select.append(option);if(graphics.fps==='120')select.value='120';}
    }
    xb4=installXb4({...options,flags,profile,registerWarm});
    // Dynamic: late_warm.js is fetched only when gfx2 is on (the OFF path returns before install).
    lateWarm=import('./late_warm.js').then(({installLateWarm})=>installLateWarm({...options,profile}));
    if(xb4){xb4.info().firstCompile.deferred=compileGate?.info();compileGate?.release();}
    resize();
  }
  async function warm(renderer,camera,rt) {
    if(warmed)return;warmed=true;
    await compileGate?.release();
    await xb4?.ready;
    await xb4?.warm();
    await (await lateWarm)?.ready;
    unregister.push(registerBloomWarm({id:`x0d.${id}.bloom`,bloomPass:ctx?.bloomPass}));
    if(isMobile&&!lite) {
      benchResult=runMicrobench({renderer,gpu,screen:`${globalThis.screen?.width??window.innerWidth}x${globalThis.screen?.height??window.innerHeight}@${window.devicePixelRatio||1}`,
        storage,software:!!device.SOFTWARE_GL});
      const next=choose(benchResult);if(next.id!==profile.id)changeProfile(next);else Object.assign(profile,next);
      profile.bench=benchResult;governor=createGovernor({profile,gpu,storage});
    }
    if(authored){const hours=ctx?.hp?.dayNight.hours??12;look({hours,sunEl:elevDeg(sunDirection(hours)[1])},ctx?.hp?.weather.current??{state:'clear'});}
    await authored?.flush();
    for(const driver of [identity,authored].filter(Boolean))for(const tex of new Set(Object.values(driver.textures)))renderer.initTexture(tex);
    await warmAll(renderer,camera,{sceneRT:rt??ctx?.scenePass?.sceneRT,postRT:ctx?.composer?.writeBuffer,profile,lightingScene:ctx?.scene});
    ctx.hp.gfx.warmup.journal.mark('warm-done');
  }
  return {core:true,grade,flags,profile,rendererOpts:(base={})=>({...base,antialias:false}),canvasPixelRatio,
    sceneOpts:()=>({samples:row.msaaSamples,ao:['T3','T2'].includes(profile.id)&&!!device.GFX?.ao,aoSamples:device.GFX?.aoSamples??(device.TIER>=3?12:8),dynres:pool}),
    createFinalPass,frameCap(g,refreshHz){cap=frameCap(g,{isMobile,profile,refreshHz});row=renderProfile(profile.id,{targetFps:cap===120?120:60});return cap;},install,resize,frameBegin,frameEnd,look,warm};
}
