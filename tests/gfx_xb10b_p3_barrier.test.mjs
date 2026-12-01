import test from 'node:test';
import assert from 'node:assert/strict';
import {prepareDrive,probeChecks} from './fixtures/gfx_xb10b/p3_checks.mjs';

const street=(ready=false,passCounts={3:1,4:1,5:1,6:1,7:1,8:1},failure=null)=>({profile:'T1',passCounts,frame:{ready,failure,planning:!ready,needsInitialPlan:!ready,builds:ready?1:0,replans:2}});
async function pageFixture(states,run) {
  const previous={hp:globalThis.__hp,window:globalThis.window,now:Date.now};
  let now=10000,reads=0,marks=0,listener;
  const events=[],programs=[{},{}],waits=[];
  Date.now=()=>now;globalThis.window={};
  globalThis.__hp={gfx:{street:{stats:()=>structuredClone(states[Math.min(reads++,states.length-1)])},warmup:{journal:{mark(label){assert.equal(label,'ready');marks++;},events(label){assert.equal(label,'ready');if(!marks)throw Error('Unknown program journal mark: ready');return structuredClone(events);}}}},renderer:{info:{programs}},hooks:{on(name,fn){assert.equal(name,'rendered');listener=fn;return ()=>{listener=null;};}}};
  const page={evaluate:async(fn,arg)=>fn(arg),waitForTimeout:async ms=>{assert.ok(ms>=0);waits.push(ms);now+=ms;}};
  try{return await run({page,waits,events,programs,frame:()=>listener?.(),marks:()=>marks});}
  finally {Date.now=previous.now;if(previous.hp===undefined)delete globalThis.__hp;else globalThis.__hp=previous.hp;if(previous.window===undefined)delete globalThis.window;else globalThis.window=previous.window;}
}

test('P3 waits for actual frame readiness and every street pass before marking ready',async()=>{
  await pageFixture([street(),street(true,{3:1,4:1,5:1,6:1,7:1,8:0}),street(true)],async({page,waits,marks})=>{
    const record=await prepareDrive(page,{timeoutMs:3000});
    assert.equal(record.pass,true);assert.equal(record.samples.length,3);assert.deepEqual(waits,[1000,1000]);assert.equal(record.elapsedMs,2000);assert.equal(marks(),1);
    assert.equal(window.__xb10Ready.admission.samples[0].stats.frame.ready,false);
  });
});
test('P3 enforces its bounded timeout and ignores a misleading top-level ready',async()=>{
  await pageFixture([{...street(),ready:true}],async({page,waits,marks})=>{
    await assert.rejects(prepareDrive(page,{timeoutMs:2}),/XB5b: street admission failed after bounded wait/);
    assert.deepEqual(waits,[2]);assert.equal(marks(),0);assert.equal(window.__xb10Ready,undefined);
  });
});
test('P3 reports a real planning failure immediately without a ready mark',async()=>{
  await pageFixture([street(false,{}, {phase:'planning',message:'slice rejected'})],async({page,waits,marks})=>{
    await assert.rejects(prepareDrive(page,{timeoutMs:300000}),/slice rejected/);
    assert.deepEqual(waits,[]);assert.equal(marks(),0);
  });
});
test('P3 reads events from its ready mark and rejects a late create even at equal count',async()=>{
  await pageFixture([street(true)],async({page,frame,events})=>{
    await prepareDrive(page,{timeoutMs:1});window.__xb10Ready.at=performance.now()-60001;frame();
    events.push({phase:'create',id:7,cacheKeySha256:'late-program'});
    const result=await probeChecks({page,profile:'T1'}),flat=result.checks.find(c=>c.id==='programsFlat');
    assert.equal(result.checks.find(c=>c.id==='streetAdmission').pass,true);assert.equal(flat.pass,false);assert.equal(flat.evidence.events[0].cacheKeySha256,'late-program');
  });
});
test('P3 accepts a measured 60 s drive with rendered samples, flat count and zero creates',async()=>{
  await pageFixture([street(true)],async({page,frame})=>{
    await prepareDrive(page,{timeoutMs:1});window.__xb10Ready.at=performance.now()-60001;frame();frame();
    const result=await probeChecks({page,profile:'T1'}),flat=result.checks.find(c=>c.id==='programsFlat');
    assert.equal(flat.pass,true);assert.equal(flat.evidence.ready.samples.length,2);assert.deepEqual(flat.evidence.events,[]);
  });
});
test('P3 fails closed when the drive has no rendered sample or no ready mark',async()=>{
  await pageFixture([street(true)],async({page})=>{
    const missing=await probeChecks({page,profile:'T1'});assert.equal(missing.checks.find(c=>c.id==='programsFlat').pass,false);
    await prepareDrive(page,{timeoutMs:1});window.__xb10Ready.at=performance.now()-60001;
    const empty=await probeChecks({page,profile:'T1'});assert.equal(empty.checks.find(c=>c.id==='programsFlat').pass,false);
  });
});
