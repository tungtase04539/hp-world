// CPU microbenchmark only: fake-renderer paths, no graphics performance claims.
import fs from 'node:fs';
import { performance } from 'node:perf_hooks';
import { spawnSync } from 'node:child_process';
import { createStats } from '../../../js/gfx/stats.js';
const out=process.argv[2]||'/work/evidence/x0b/overhead.json';
const percentile=(a,p)=>a.sort((x,y)=>x-y)[Math.ceil(a.length*p)-1];
function fixture(){
  let frame=0;const scene={children:[]},post={},listeners={};
  const hooks={on(k,f){listeners[k]=f;return()=>delete listeners[k];},emit(k){listeners[k]?.();}};
  const renderer={info:{autoReset:true,render:{calls:0,triangles:0},programs:[],memory:{}},getContext:()=>({getExtension:()=>null}),getPixelRatio:()=>1,getDrawingBufferSize:s=>s.set(640,360),shadowMap:{render(){if(frame%4===0){renderer.info.render.calls+=50;renderer.info.render.triangles+=10000;}}},render(s){if(s===scene)this.shadowMap.render();this.info.render.calls=s===scene?639-(frame%4===0?50:0):1;this.info.render.triangles=s===scene?100000:1;}};
  const stats=createStats({renderer,scene,hooks});
  function run(mode){if(mode!=='absent')stats.frameBegin(frame*16.667);hooks.emit('frame');renderer.render(scene);for(let i=0;i<11;i++)renderer.render(post);hooks.emit('rendered');frame++;}
  return {stats,run};
}
async function memoryProbe(){
  const scene={isObject3D:true,children:Array.from({length:3000},(_,i)=>({isObject3D:true,children:[],material:{map:{isTexture:true,format:1023,type:1009,image:{width:1024,height:1024},generateMipmaps:true,userData:{gfx2:i%4===0}}}}))};
  const stats=createStats({scene,renderer:{},hooks:{}}),slices=[],cpuSlices=[];let bytes;
  do{const cpu=process.threadCpuUsage?.(),t=performance.now();bytes=stats.bytes();slices.push(performance.now()-t);if(cpu){const d=process.threadCpuUsage(cpu);cpuSlices.push((d.user+d.system)/1000);}if(bytes.pending)await new Promise(r=>setImmediate(r));}while(bytes.pending);
  return {textures:3000,slices:slices.length,maxSliceMs:Math.max(...slices),maxThreadCpuMs:cpuSlices.length?Math.max(...cpuSlices):null,p95ThreadCpuMs:cpuSlices.length?percentile(cpuSlices,.95):null,p95SliceMs:percentile(slices,.95),estimate:bytes};
}
if(process.argv.includes('--bytes-only'))console.log(JSON.stringify(await memoryProbe()));
else {
  const repeats=[];
  for(let repeat=0;repeat<3;repeat++){
    const base=fixture(),off=fixture(),on=fixture();on.stats.start();
    for(let i=0;i<1000;i++){base.run('absent');off.run('off');on.run('on');}
    const absent=[],inactive=[],active=[],onDelta=[],offDelta=[];
    for(let i=0;i<5000;i++){
      const measure=(f,mode)=>{const t=performance.now();f.run(mode);return performance.now()-t;};
      let a,b,c;if(i%2){c=measure(on,'on');b=measure(off,'off');a=measure(base,'absent');}else{a=measure(base,'absent');b=measure(off,'off');c=measure(on,'on');}
      absent.push(a);inactive.push(b);active.push(c);onDelta.push(c-a);offDelta.push(b-a);
    }
    repeats.push({repeat,frames:5000,absentP95:percentile(absent,.95),inactiveP95:percentile(inactive,.95),activeP95:percentile(active,.95),addedInactiveP95:percentile(offDelta,.95),addedActiveP95:percentile(onDelta,.95),bufferAllocations:on.stats.diagnostics().bufferAllocations});on.stats.stop();
  }
  // Isolate scanning from the timing recorder's garbage; GC is not disabled in the child.
  const child=spawnSync(process.execPath,[new URL(import.meta.url).pathname,'--bytes-only'],{encoding:'utf8'});
  if(child.status!==0)throw Error(child.stderr);const bytes=JSON.parse(child.stdout);
  const result={kind:'box CPU fake renderer; not GPU or in-game overhead',repeats,bytes,pass:repeats.every(r=>r.addedActiveP95<=.05&&r.addedInactiveP95<=.002)&&bytes.maxSliceMs<=2};
  fs.mkdirSync(new URL('.',`file://${out}`),{recursive:true});fs.writeFileSync(out,JSON.stringify(result,null,2));console.log(JSON.stringify(result));process.exitCode=result.pass?0:1;
}
