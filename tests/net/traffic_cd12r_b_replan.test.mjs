// Diagnostic guards, not a claimed presentation repair. They intentionally
// pass on BASE; no rejected route-policy assertion is activated.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {setup} from './traffic_e1b_replan_fixture.mjs';
import {setTrafficClock} from '../../js/traffic_rules.js';

const file=new URL('../../js/traffic.js',import.meta.url),source=fs.readFileSync(file,'utf8');
async function observedRuntime(){
  const directory=fs.mkdtempSync(path.join(os.tmpdir(),'cd12rb-replan-'));
  const change=(s,old,replacement)=>{assert.equal(s.split(old).length,2);return s.replace(old,replacement);};
  let code=source.replace(/from '\.\/([^']+)'/g,(_m,f)=>`from '${new URL(f,file).href}'`);
  code=change(code,'let _seed = 0x5eed1234;','let _count=0;const _calls=[];let _seed = 0x5eed1234;');
  code=change(code,'const rnd = () => { _seed =','const rnd = () => { _count++; _seed =');
  code=change(code,'a.capacityReplan=true;const next=chooseNext(a,false,a.next.e*2+a.next.dir);a.capacityReplan=false;',
    'a.capacityReplan=true;const next=chooseNext(a,false,a.next.e*2+a.next.dir);a.capacityReplan=false;_calls.push({kind:"choose",id:a.audioId,t:trafficNow(),count:_count,seed:_seed,x:a.x,z:a.z,v:a.v});');
  code=change(code,'junctionControl.release(a);a.next=next;a.rb=newRb;',
    'junctionControl.release(a);_calls.push({kind:"release",id:a.audioId,t:trafficNow(),count:_count,seed:_seed,x:a.x,z:a.z,v:a.v});a.next=next;a.rb=newRb;');
  code+='\nexport const observation={calls:_calls,rng:()=>[_count,_seed]};\n';
  const target=path.join(directory,'traffic.mjs');fs.writeFileSync(target,code);
  const runtime=await import(pathToFileURL(target).href);
  return {...runtime,setTrafficClock,remove:()=>fs.rmSync(directory,{recursive:true,force:true})};
}

async function traceReplan(){
  const runtime=await observedRuntime(),f=setup('passThrough',t=>t,runtime);
  const frames=[];let time=0,lastRng=runtime.observation.rng()[0];
  try{
    for(let i=0;i<1300;i++){
      const before={x:f.a.x,z:f.a.z,h:f.a.h,e:f.a.e,dir:f.a.dir,s:f.a.s};
      f.step();time+=.05;
      const after={x:f.a.x,z:f.a.z,h:f.a.h,e:f.a.e,dir:f.a.dir,s:f.a.s};
      const rng=runtime.observation.rng();assert.ok(rng[0]>=lastRng);lastRng=rng[0];
      frames.push({t:time,before,after,displacement:Math.hypot(after.x-before.x,after.z-before.z),
        headingStep:Math.abs(Math.atan2(Math.sin(after.h-before.h),Math.cos(after.h-before.h))),
        age:f.a.stationary,curve:!!f.a.prev&&f.a.s<f.a.prevRb+2||!!f.a.next&&f.a.s>f.traffic.graph.edges[f.a.e].L-f.a.rb-2,rng});
    }
    const calls=runtime.observation.calls.filter(v=>v.id===f.a.audioId),release=calls.filter(v=>v.kind==='release');
    const reversals=frames.filter(v=>v.before.e===v.after.e&&v.before.dir!==v.after.dir);
    if(process.env.CD12RB_FIXTURE_OUT)fs.writeFileSync(process.env.CD12RB_FIXTURE_OUT,JSON.stringify({calls,frames,reversals}));
    return {calls,release,frames,reversals};
  }finally{f.close();runtime.remove();}
}

test('CD12Rb diagnosis: real chooseNext/release replans a moving old walker; heading cusp is at the curve',async()=>{
  const {calls,release,frames,reversals}=await traceReplan();
  assert.ok(release.length>0);assert.ok(release.some(v=>v.v>1),'replan does not imply stopped pose');
  for(const event of release){const i=calls.indexOf(event);assert.equal(calls[i-1].kind,'choose');assert.equal(calls[i-1].t,event.t);assert.equal(calls[i-1].count,event.count);}
  assert.ok(frames.some(v=>v.age>90&&v.displacement>.05));
  assert.ok(reversals.length>0);assert.ok(reversals.every(v=>v.curve));
  assert.ok(frames.every(v=>Number.isFinite(v.headingStep)));
});

test('CD12Rb unconfirmed B hypothesis: the real E1b fixture has a sharp heading step',{
  skip:'NO_CANDIDATE: BASE max is 0.066418 rad/update; no sharp heading symptom to repair. Original failed hypothesis retained.',
  todo:'See CD12Rb report and heading-hypothesis-confirm.tap; this is not a red/green presentation fix.'
},async()=>{
  const {frames}=await traceReplan();
  assert.ok(frames.some(v=>v.headingStep>.5&&v.curve),'measure heading itself, not route progress');
});

test('CD12Rb contract: createTraffic constructor parameters and returned keys stay compatible',()=>{
  assert.match(source,/export function createTraffic\(scene, world, opts = \{\}\)/);
  const f=setup('deadEnd');
  try{assert.deepEqual(Object.keys(f.traffic).sort(),[
    'setWalkDensity','setWalkCap','setRiderSkin','update','graph','junctionControl','pushOut','setEnabled','setNight','check','agents','parkStats','levelStats','stats'].sort());}
  finally{f.close();}
});
