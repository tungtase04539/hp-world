await import('../net/register.mjs');
const {test}=await import('node:test');
const assert=(await import('node:assert/strict')).default;
const {readFile}=await import('node:fs/promises');
const {SHUTTLE_COURT:c}=await import('../../js/shared/shuttle_court.js');
const {candidateReasons,rectDistance,measure,moduleText,evidenceDigest,sourceHashes}=await import('../../tools/shuttle/measure_court.mjs');
test('court: measured 12 by 7 rectangle recomputes clearances and reproduces the first valid candidate byte for byte',async()=>{
 assert.deepEqual(c.court,{w:10,l:5});assert.deepEqual(c.clear,{w:12,l:7});assert.equal(c.net,1.5);assert.equal(c.site,'garden');assert.ok(Math.hypot(c.x+9,c.z-102)<=18);assert.ok(rectDistance(c,-9,102)>=4);assert.ok(rectDistance(c,-23.49,107.5)>=1.5);assert.ok(rectDistance(c,-15,111)>=1.5);
 assert.deepEqual(candidateReasons(c,c.reasons.runtime),[]);assert.deepEqual(c.reasons.sourceHashes,sourceHashes());assert.equal(evidenceDigest(c.reasons.runtime),c.reasons.runtimeDigest);assert.equal(c.reasons.probe.samples,375);assert.ok(c.reasons.probe.heightRange<=.15);assert.equal(c.reasons.probe.walks.length,6);assert.ok(c.reasons.probe.walks.every(n=>n>=.9));
 const result=await measure({runtime:c.reasons.runtime,probe:async()=>c.reasons.probe});assert.deepEqual([result.winner.x,result.winner.z,result.winner.yaw],[c.x,c.z,c.yaw]);assert.equal(moduleText(result.winner,result.evidence),await readFile(new URL('../../js/shared/shuttle_court.js',import.meta.url),'utf8'));
 assert.ok(candidateReasons({...c,x:-9,z:102},c.reasons.runtime).includes('circle_4m'));
});
