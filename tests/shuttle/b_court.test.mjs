await import('../net/register.mjs');
const {test}=await import('node:test');
const assert=(await import('node:assert/strict')).default;
const {readFile}=await import('node:fs/promises');
const {createHash}=await import('node:crypto');
const {beforeCvhFlagWorld}=await import('../cvhflag1_oracles.mjs');
const {beforeGfxN2World}=await import('../gfxn2_oracles.mjs');
const {SHUTTLE_COURT:c}=await import('../../js/shared/shuttle_court.js');
const {candidateReasons,rectDistance,measure,moduleText,evidenceDigest,sourceHashes}=await import('../../tools/shuttle/measure_court.mjs');
test('court: measured 12 by 7 rectangle recomputes clearances and reproduces the first valid candidate byte for byte',async()=>{
 const hashes=sourceHashes();
 // BACKLOG_Q4: preserve the court's frozen source pin outside the exact CVH restoration.
 // GFX-N2: likewise outside the exact Opera-paving texture/UV/emissive hunks (court clearances and heights unchanged).
 hashes['js/world.js']=createHash('sha256').update(beforeCvhFlagWorld(beforeGfxN2World(await readFile(new URL('../../js/world.js',import.meta.url),'utf8')))).digest('hex');
 assert.deepEqual(c.court,{w:10,l:5});assert.deepEqual(c.clear,{w:12,l:7});assert.equal(c.net,1.5);assert.equal(c.site,'garden');assert.ok(Math.hypot(c.x+9,c.z-102)<=18);assert.ok(rectDistance(c,-9,102)>=4);assert.ok(rectDistance(c,-23.49,107.5)>=1.5);assert.ok(rectDistance(c,-15,111)>=1.5);
 assert.deepEqual(candidateReasons(c,c.reasons.runtime),[]);assert.deepEqual(c.reasons.sourceHashes,hashes);assert.equal(evidenceDigest(c.reasons.runtime),c.reasons.runtimeDigest);assert.equal(c.reasons.probe.samples,375);assert.ok(c.reasons.probe.heightRange<=.15);assert.equal(c.reasons.probe.walks.length,6);assert.ok(c.reasons.probe.walks.every(n=>n>=.9));
 const result=await measure({runtime:c.reasons.runtime,probe:async()=>c.reasons.probe});assert.deepEqual([result.winner.x,result.winner.z,result.winner.yaw],[c.x,c.z,c.yaw]);
 assert.deepEqual(result.evidence.sourceHashes,sourceHashes(),'the producer still records the actual current bytes');
 assert.equal(moduleText(result.winner,{...result.evidence,sourceHashes:hashes}),await readFile(new URL('../../js/shared/shuttle_court.js',import.meta.url),'utf8'));
 assert.ok(candidateReasons({...c,x:-9,z:102},c.reasons.runtime).includes('circle_4m'));
});
