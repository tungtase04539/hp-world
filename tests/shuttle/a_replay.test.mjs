await import('../net/register.mjs');
const {test}=await import('node:test');
const assert=(await import('node:assert/strict')).default;
const {createRun,replay,validateInputs}=await import('../../js/shared/shuttle_sim.js');
const {replayShuttle}=await import('../../server/src/game/shuttle2.js');
const {assistBits,freePoints}=await import('../../js/shared/shuttle_score.js');
function script(id,opts={}){const run=createRun(id,{seed:28,...opts}),inputs=[];while(!run.result().ended&&inputs.length<(id==='free'?35:100)){const f=run.next(),i=[f.due,f.calledReceiver,f.pigeonBlocks.length?1:0];inputs.push(i);run.press({t:i[0],aim:i[1],flags:i[2]});}return {run,inputs,opts:{seed:28,...opts}};}
test('L1–8 input logs replay to the same complete result on both authority paths',()=>{
 for(let id=1;id<=8;id++){const {run,inputs,opts}=script(id);assert.ok(run.result().passed,'level '+id);assert.deepEqual(replay(id,opts,inputs),run.result());assert.deepEqual(replayShuttle(String(id),opts,inputs),run.result());}
 const {inputs,opts}=script('free',{unlockedKinds:['inside','outside','heel','thigh']});assert.deepEqual(replay('free',opts,inputs),replayShuttle('free',opts,inputs));assert.equal(replay('free',opts,inputs).bits,0);
});
test('tampering, ignored spam, monotonic validation and bounded incomplete training',()=>{
 const {inputs,opts}=script(7);assert.equal(replay(7,opts,inputs.map(i=>[i[0]+500,i[1],i[2]])).passed,false);
 assert.throws(()=>validateInputs([[2,0,0],[1,0,0]]),/bad_inputs/);assert.throws(()=>validateInputs(Array.from({length:601},()=>[0,0,0])),/bad_inputs/);
 assert.throws(()=>validateInputs([[0,8,0]]));assert.throws(()=>validateInputs([[1.2,0,0]]));
 assert.equal(replay(1,{seed:1},[[1,0,0],[2,0,0]]).kicks,0);
 for(const level of [1,2,'free']){const at=performance.now(),r=replay(level,{seed:2},[]);assert.ok(performance.now()-at<50);assert.equal(r.bits,0);assert.equal(r.ended,true);assert.ok(r.simMs<=createRun(level).maxFlightMs+1200);}
 for(const level of [3,4,5,6,7,8,'free']){const live=createRun(level,{seed:2});live.tick(25000);assert.deepEqual(replay(level,{seed:2},[]),live.result(),'no-input losses '+level);}
 const r=createRun(1,{seed:3});r.tick(1800000);assert.ok(r.result().ended);
});
test('assist cap, calibration fixed at start, no transcendental rule decisions',()=>{
 assert.equal(assistBits(7,true),3);assert.equal(assistBits(5,true),5);assert.equal(freePoints('heel','perfect',10),25);
 const {run,inputs,opts}=script(4,{assist:true,offsetMs:40});assert.equal(run.result().bits,3);assert.deepEqual(run.result(),replay(4,opts,inputs));
 const saved=Object.fromEntries(['exp','pow','sin','cos'].map(k=>[k,Math[k]]));try{for(const k of Object.keys(saved))Math[k]=()=>{throw Error('transcendental decision');};for(const id of [1,2,3,4,5,6,7,8,'free']){const {inputs,opts}=script(id);replay(id,opts,inputs);}}finally{Object.assign(Math,saved);}
});
test('receiver ramps, no-input target accuracy and quantized next-flight deviation follow the accepted kick',()=>{
 const circle=createRun(7,{seed:0});for(let n=0;n<9;n++){const f=circle.next();assert.equal(f.calledReceiver,Math.floor(n/3)%3);circle.press({t:f.due,aim:f.calledReceiver,flags:0});}
 const silent=createRun(7,{seed:0});silent.tick(25000);assert.equal(silent.result().correctTargets,0);assert.equal(silent.result().bits,0);
 for(const grade of ['good','ok']){const run=createRun(6,{seed:42}),first=run.next(),at=first.due+(grade==='good'?first.win.perfect+1:first.win.good+1),v=run.press({t:at,aim:0,flags:0}),next=run.next();assert.equal(v.grade,grade);assert.equal(next.at,at);assert.equal(next.T,1700+v.deviation.timeMs);assert.equal(next.landing.xMm,v.deviation.xMm);assert.equal(next.landing.zMm,-300+v.deviation.zMm);if(grade==='good')assert.equal(v.deviation.timeMs,0);}
});


test('three wrong receivers cost one life while a correctly timed circle streak continues',()=>{
 const run=createRun(7,{seed:0});
 for(let n=0;n<3;n++){const f=run.next(),v=run.press({t:f.due,aim:(f.calledReceiver+1)%3,flags:0});assert.equal(v.grade,'perfect');}
 const s=run.result();assert.equal(s.lives,2);assert.equal(s.streak,3);assert.equal(s.points,0);assert.equal(s.wrongTargets,3);assert.equal(s.misses,1);
});


test('L8 beat centres stay locked when the preceding press is slightly early or late',()=>{
 const runs=[-30,0,30].map(offset=>({offset,run:createRun(8,{seed:7})}));
 for(let n=0;n<8;n++){
  const due=runs[1].run.next().due;
  for(const {offset,run}of runs){const f=run.next();assert.equal(f.due,due);run.press({t:f.due+offset,aim:f.calledReceiver,flags:0});}
 }
});
