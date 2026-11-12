import { qaAllowed } from '../../qagate.js';
import { TIER } from '../../device.js';
import { mergeClassASteps } from './merge.js';
import { selectedClasses, roadMaterialAllowlist, exclusion, landmarkKey, blockerCensus } from './classes.js';
import { smallCasterRule, casterCull, casterCullSources } from './shadow.js';
import { dietOn } from './flag.js';
export { dietOn } from './flag.js';
let current = Object.freeze({ on: false, classes: {}, buildMs: 0, extraGeoBytes: 0, excluded: {} });
let lastTick = -Infinity;
let qaTiming=false;
const tickSamples=[];
const applied = new WeakSet();
function geometryBytes(meshes) {
  const seen=new Set();let n=0;
  for(const o of meshes)if(o.geometry)for(const a of [...Object.values(o.geometry.attributes),o.geometry.index].filter(Boolean)){
    const buffer=(a.array||a.data?.array)?.buffer;if(buffer&&!seen.has(buffer)){seen.add(buffer);n+=buffer.byteLength;}
  }return n;
}
export function dietStats() {
  const samples=[...tickSamples].sort((a,b)=>a-b);
  return structuredClone({...current,tick:{n:samples.length,p95:samples[Math.min(samples.length-1,Math.floor(samples.length*.95))]||0,max:samples.at(-1)||0}});
}
function expose(swap) {
  if (!qaAllowed() || !globalThis.window) return;
  const attach = () => {
    if (!window.__hp) return;
    if (!Object.hasOwn(window.__hp, 'diet')) Object.defineProperty(window.__hp, 'diet', { enumerable: true, get: dietStats });
    if(swap && dietOn() && selectedClasses(undefined,true)('A'))
      Object.defineProperty(window.__hp,'dietQA',{configurable:true,value:Object.freeze({swap})});
  };
  if (window.__hp) attach();
  else window.addEventListener?.('hp3d:world-started', attach, { once: true });
}
export function applyDiet(ctx) {
  if (applied.has(ctx.scene)) return dietStats();
  const begin = performance.now();
  let seed = 0x58423133;
  const seeded=fn=>{
    const original=Math.random;
    Math.random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
    try{return fn();}finally{Math.random=original;}
  };
  current = { on: dietOn(), classes: {}, buildMs: 0, freezeMs: 0, sliceMs: 0, maxSliceMs: 0, slices: 0, pending: false, extraGeoBytes: 0, excluded: {} };
  const state=current,transactions=[];
  const swap=on=>{
    if(!qaAllowed() || !dietOn() || !selectedClasses(undefined,true)('A'))return {disabled:true};
    if(state.pending)throw Error('diet A build is still pending');
    if(state.error)throw Error(state.error);
    for(const group of transactions){
      // Sources keep their own matrices/materials/buffers. Reattach only for QA;
      // their original handles remain valid and no source geometry is disposed.
      for(const entry of group.sources){if(!entry.o.parent)entry.parent.add(entry.o);entry.o.visible=on?false:entry.visible;}
      for(const mesh of group.meshes)mesh.visible=!!on;
    }
    return {on:!!on,groups:transactions.length,meshesIn:state.classes.A?.meshesIn || 0};
  };
  try {
    const search = globalThis.location?.search || '', qa = qaAllowed();
    const use = selectedClasses(search, qa);
    qaTiming=qa;tickSamples.length=0;
    ctx = { ...ctx, TIER: ctx.TIER ?? TIER, qaProfile: ctx.qaProfile ?? new URLSearchParams(search).get('qaProfile') };
    const runA=dietOn(search)&&use('A'),runShadow=dietOn(search)&&qa && ctx.shadowOn && ctx.qaProfile==='T2M';
    const runCull=dietOn(search)&&(ctx.TIER===1 || qa && ctx.qaProfile==='T2M');
    // Keep the complete flag-off stats shape and scene bytes from the base.
    if(state.on)state.shadowCull={on:false,casters:0,triangles:0,buildMs:0};
    const captureStart=runCull?performance.now():0;
    const casterSources=runCull?casterCullSources(ctx.scene):null;
    const captureMs=runCull?performance.now()-captureStart:0;
    // Real browser builds always defer, including the setTimeout fallback.
    // CPU class A fixtures may inject a fake queue; an isolated CPU cull is sync.
    const browser=typeof globalThis.requestAnimationFrame==='function';
    const schedule=(runA || browser) ? (ctx.scheduleIdle || (browser ?
      (fn=>typeof globalThis.requestIdleCallback==='function'?globalThis.requestIdleCallback(fn,{timeout:100}):setTimeout(()=>fn({didTimeout:true,timeRemaining:()=>0}),0)) : null)) : null;
    if((runA && !schedule) || runShadow) ctx.scene.updateMatrixWorld(true);
    if(runA){
      ctx.farSet=new Set((ctx.farHideList || []).map(e=>e[0]));
      // freezeStatic immediately flattens/prunes static ancestry. Snapshot owner
      // decisions and landmark identity now; all geometry work happens later.
      ctx.sources=[];ctx.ownerReasons=new WeakMap();ctx.landmarkKeys=new WeakMap();
      ctx.scene.traverse(o=>{
        if(!o.isMesh)return;ctx.sources.push(o);
        const reason=exclusion(o,ctx);
        // The exact road shader allowlist is resolved in the idle task. Its
        // material callback is not an ancestry/visibility ownership decision.
        ctx.ownerReasons.set(o,reason==='onBeforeCompile'?null:reason);
        ctx.landmarkKeys.set(o,landmarkKey(o));
      });
    }
    state.shadow=runShadow?seeded(()=>smallCasterRule(ctx)):{on:false,casters:0,triangles:0};
    if (runA || runCull) {
      if(runA){
        const result=state.classes.A={meshesIn:0,meshesOut:0,callsSavedEst:0,candidates:0,materialAllowlist:0,groupsRejectedNoSaving:0};
        ctx={...ctx,result,transactions,onPublish:meshes=>{state.extraGeoBytes+=geometryBytes(meshes);if(casterSources)for(const o of meshes)casterSources.add(o);},onPlan:()=>{state.blockerCensus=blockerCensus(ctx.scene,ctx);}};
      }
      function* work(){
        if(runA){
          // The initial static pass precedes deferred procedural landmarks. Their
          // core meshes become eligible only after the owner's completion promise;
          // near/fade/GFX meshes retain their metadata and remain excluded.
          if(ctx.TIER===1){
            const seen=new Set(ctx.sources);
            ctx.farSet=new Set((ctx.farHideList || []).map(e=>e[0]));
            ctx.scene.traverse(o=>{
              if(!o.isMesh || seen.has(o) || !/^lmp_/.test(o.name || '') || o.matrixAutoUpdate)return;
              ctx.sources.push(o);ctx.ownerReasons.set(o,exclusion(o,ctx));ctx.landmarkKeys.set(o,landmarkKey(o));
            });
          }
          ctx.materialAllowlist=roadMaterialAllowlist(ctx.scene,ctx.THREE);ctx.result.materialAllowlist=ctx.materialAllowlist.size;
          yield;
          yield* mergeClassASteps(ctx,state);
        }
        // A must finish publishing first; the sun is created after freezeStatic.
        if(runCull){state.shadowCull=casterCull({...ctx,casterSources});state.shadowCull.buildMs+=captureMs;}
      }
      const steps=work();state.pending=true;
      const finish=()=>{state.pending=false;state.elapsedMs=performance.now()-begin;console.log('[gfx/diet]',JSON.stringify(state));};
      const slice=deadline=>{
        const start=performance.now();let done=false;
        try{
          // A timed-out callback still makes one bounded chunk of progress.
          // Never yield in the middle of publishing a replacement transaction.
          do{const step=seeded(()=>steps.next());done=step.done;if(done)break;}
          while(performance.now()-start<3 && deadline.timeRemaining()>1);
        }catch(e){state.error=String(e?.stack || e);steps.return();done=true;}
        finally{const ms=performance.now()-start;state.sliceMs+=ms;state.maxSliceMs=Math.max(state.maxSliceMs,ms);state.slices++;}
        state.buildMs=state.freezeMs+state.sliceMs;
        if(done)finish();else schedule(slice);
      };
      if(schedule){
        const start=()=>Promise.resolve(globalThis.window?.__hp?.world?.lmProc?.done).then(()=>schedule(slice),error=>{
          state.error=String(error?.stack || error);finish();
        });
        if((ctx.TIER===1 || runCull) && typeof globalThis.window?.addEventListener==='function'){
          if(window.__hp?.world)start();else window.addEventListener('hp3d:world-started',start,{once:true});
        }else schedule(slice);
      }
      else{
        try{let step;do{step=seeded(()=>steps.next());}while(!step.done);}finally{finish();}
      }
      expose(runA?swap:undefined);
    }else{
      expose();
    }
    applied.add(ctx.scene);
  } finally {
    state.freezeMs=performance.now()-begin;
    state.buildMs=state.freezeMs+state.sliceMs;
  }
  if(!state.pending)console.log('[gfx/diet]',JSON.stringify(state));
  return dietStats();
}
export function dietTick(_px, _pz, now = performance.now()) {
  if (now - lastTick < 250) return;
  const start=qaTiming?performance.now():0;
  lastTick = now;
  // B has no safe production owners in this base; no scene traversal here.
  if(qaTiming&&tickSamples.length<4096)tickSamples.push(performance.now()-start);
}
