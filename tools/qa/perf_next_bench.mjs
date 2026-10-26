// Isolate this package on real captured populations; no renderer/GPU or changed AI.
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {createActorFrame} from '../../js/npc4_frame.js';
const out=process.env.PERF_OUT||'C:/Users/Admin/hp-world-work/phaseD/qa/perf-next',results=[];
for(const file of fs.readdirSync(out).filter(s=>s.startsWith(process.env.PERF_BENCH_PREFIX||'after-t')&&s.endsWith('-actors.json'))){
  const f=JSON.parse(fs.readFileSync(path.join(out,file))),named=f.actors.filter(a=>a.namedRef),cells=new Map();
  for(const a of f.actors)if(!a.namedRef){const k=`${Math.floor(a.home.x/64)}:${Math.floor(a.home.z/64)}`;const list=cells.get(k)??[];list.push(a);cells.set(k,list);}
  const previous=new Set(f.actors.filter(a=>a.lod!=='hidden')),scratch=createActorFrame();
  function old(interacting){
    const found=new Set([...named,...previous]),ix=Math.floor(f.camera.x/64),iz=Math.floor(f.camera.z/64);
    for(let dx=-3;dx<=3;dx++)for(let dz=-3;dz<=3;dz++)for(const a of cells.get(`${ix+dx}:${iz+dz}`)??[])found.add(a);
    const pool=[...found];
    const candidates=pool.filter(a=>a.open&&(a.interactingNow||a.inView&&a.camDist<(f.tier===0?84:144)))
      .sort((a,b)=>Number(b.interactingNow)-Number(a.interactingNow)||Number(!!b.namedRef)-Number(!!a.namedRef)||a.camDist-b.camDist).slice(0,f.limit);
    const selected=new Set(candidates),ordered=interacting?[...pool].sort((a,b)=>Number(b.interactingNow)-Number(a.interactingNow)):pool;
    return {pool,selected,ordered};
  }
  function next(interacting){const pool=scratch.local(f.camera,named,previous,cells,64);return {pool,selected:scratch.select(pool,f.tier,f.limit),ordered:scratch.order(pool,interacting)};}
  for(const interacting of [false,true]){
    const expected=old(interacting),actual=next(interacting);
    assert.deepEqual(actual.pool,expected.pool);assert.deepEqual([...actual.selected],[...expected.selected]);assert.deepEqual(actual.ordered,expected.ordered);
  }
  for(let i=0;i<1000;i++){old(false);next(false);}
  const a=[],b=[],iterations=3000;
  const measure=fn=>{const t=performance.now();for(let i=0;i<iterations;i++)fn(false);return (performance.now()-t)/iterations;};
  for(let trial=0;trial<9;trial++){if(trial%2){b.push(measure(next));a.push(measure(old));}else{a.push(measure(old));b.push(measure(next));}}
  a.sort((x,y)=>x-y);b.sort((x,y)=>x-y);
  results.push({file,tier:f.tier,actors:f.actors.length,pool:old(false).pool.length,iterations,trials:9,beforeMs:a[4],afterMs:b[4],changePct:(b[4]/a[4]-1)*100,equivalent:true});
}
fs.writeFileSync(path.join(out,'bookkeeping-bench.json'),JSON.stringify(results,null,2));console.log(JSON.stringify(results,null,2));
