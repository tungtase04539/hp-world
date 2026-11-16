await import('../net/register.mjs');
const {test}=await import('node:test');
const assert=(await import('node:assert/strict')).default;
const {judge,judgeWindows,landingDeviation}=await import('../../js/shared/shuttle_judge.js');
const {SHUTTLE_LEVELS,THIGH_BEAT2}=await import('../../js/shared/shuttle_levels.js');
test('every window and kick factor is inclusive at both boundaries and changes at one ms',()=>{
 for(const l of [...SHUTTLE_LEVELS,THIGH_BEAT2])for(const kind of ['inside','outside','thigh','heel','high']){
  const w=judgeWindows(l.win,{kind});
  for(const sign of [-1,1])for(const [edge,at,after] of [['perfect','perfect','good'],['good','good','ok'],['ok','ok','miss']]){
   assert.equal(judge(sign*w[edge],l.win,{kind}).grade,at);
   assert.equal(judge(sign*(w[edge]+1),l.win,{kind}).grade,after);
  }
 }
});
test('talent widens only ok, offset is frozen and reduced motion cannot affect grading',()=>{
 const w={ok:240,good:150,perfect:85};assert.deepEqual(judgeWindows(w,{windowPct:99}),{ok:300,good:150,perfect:85});
 assert.equal(judge(301,w,{windowPct:.25}).grade,'miss');assert.equal(judge(300,w,{windowPct:.25}).grade,'ok');
 assert.equal(judge(80,w,{offsetMs:80}).errMs,0);assert.equal(judge(0,w,{offsetMs:-80}).errMs,80);
 assert.deepEqual(judge(-151,w,{reducedMotion:true}),judge(-151,w,{reducedMotion:false}));
 assert.equal(judgeWindows(w,{windowPct:-1}).ok,240);
});
test('quantized deviation is seeded, bounded and does not alter good flight time',()=>{
 for(let i=0;i<2000;i++)for(const grade of ['perfect','good','ok']){const d=landingDeviation(42,i,grade),r=grade==='ok'?600:grade==='good'?250:0;assert.ok(Math.hypot(d.xMm,d.zMm)<=r+.001);assert.ok(Math.abs(d.timeMs)<=120);if(grade!=='ok')assert.equal(d.timeMs,0);assert.deepEqual(d,landingDeviation(42,i,grade));}
});
