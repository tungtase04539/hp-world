await import('../net/register.mjs');
const {test}=await import('node:test');
const assert=(await import('node:assert/strict')).default;
const {DAILY_TEMPLATES,dailyFor,vnDay,createDailyRun}=await import('../../js/shared/shuttle_daily.js');
test('daily: all twelve authored templates, deterministic seed and VN midnight rollover',()=>{
 assert.equal(DAILY_TEMPLATES.length,12);assert.equal(vnDay(Date.parse('2026-11-16T16:59:59.999Z')),'2026-11-16');assert.equal(vnDay(Date.parse('2026-11-16T17:00:00Z')),'2026-11-17');assert.deepEqual(dailyFor('2026-11-16'),dailyFor('2026-11-16'));assert.notEqual(dailyFor('2026-11-16').seed,dailyFor('2026-11-17').seed);assert.equal(dailyFor('2026-11-16').template,dailyFor('2026-11-16').seed%12);assert.throws(()=>dailyFor('bad'),/bad_day/);
 const seen=new Set();for(let i=0;i<90;i++)seen.add(dailyFor(vnDay(Date.parse('2026-01-01T00:00:00Z')+i*86400000)).template);assert.equal(seen.size,12);
});
test('daily: every template is replayable without assist or ladder stars',()=>{
 for(let template=0;template<12;template++){
  assert.throws(()=>createDailyRun('daily',{seed:template,assist:true}),/assist_not_allowed/);
  const r=createDailyRun('daily',{seed:template});for(let n=0;n<200&&!r.result().ended;n++){const f=r.next();r.press({t:f.due,aim:template===11?5:f.pigeonBlocks?.length?(f.calledReceiver+1)%3:f.calledReceiver||0,flags:template===11?(f.raised?0:1):f.pigeonBlocks?.length?1:0});}
  const result=r.finish(r.result().simMs);assert.equal(result.bits,0);assert.equal(result.level,'daily');assert.ok(Number.isSafeInteger(result.best));assert.equal(result.template,template);
 }
});
