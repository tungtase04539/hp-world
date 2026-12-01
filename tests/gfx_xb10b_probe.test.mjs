import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

async function fixture(){
  assert.ok(fs.existsSync(new URL('./fixtures/gfx_xb10b/probe_checks.mjs',import.meta.url)),'live-state combined fixture exists');
  return import('./fixtures/gfx_xb10b/probe_checks.mjs');
}
const good=()=>({
  library:{promiseSame:true,instanceSame:true,kitsSame:true,sceneMaterials:2,mismatches:[]},
  patch:{materials:2,idempotent:true,countBefore:2,countAfter:2,ids:['shadow','weather']},
  exposure:{lut:{identity:false,selection:{a:'K06',b:'K07',t:.5}},sky:{exposureMul:1,evBias:.1},lutEvBias:.1,source:{lutApplications:1,skyUnityAssignments:1,skyApplications:0}},
  solar:{C4:{date:'2026-06-20',elevation:1.7},C8:{date:'2026-06-20',elevation:4.9}}
});
test('XB10b A4 checks reject absent and contradictory live evidence',async()=>{
  const {combinedChecks}=await fixture();assert.ok(combinedChecks(good()).every(x=>x.pass));
  assert.ok(combinedChecks({}).every(x=>!x.pass));
  const mutations=[x=>x.library.kitsSame=false,x=>x.library.mismatches.push('other library'),x=>x.patch.countAfter++,x=>x.patch.ids.push('shadow'),x=>x.exposure.sky.exposureMul=2,x=>x.exposure.source.lutApplications=2,x=>x.solar.C8.elevation=5.21];
  for(const mutate of mutations){const value=good();mutate(value);assert.ok(combinedChecks(value).some(x=>!x.pass));}
});
test('XB10b probe preserves the unchanged GBFXa ready journal result',async()=>{
  const {probeChecks}=await fixture();let calls=0;
  const events=[{type:'create',name:'late-program'}],journal={at:1,available:true,events,warmDone:[]};
  const page={evaluate:async()=>++calls===1?journal:good()};
  const result=await probeChecks({page,profile:'T1'});
  assert.equal(result.checks[0].id,'programsFlat');assert.equal(result.checks[0].pass,false);
  assert.deepEqual(result.checks[0].evidence.events,events);assert.equal(calls,2);
});
