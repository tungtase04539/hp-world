await import('./net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {setup,poseAudit}=await import('../tools/qa/staircam/audit.mjs');
test('STAIRCAM1 real production hide state: all enclosed treads, landings, approaches; 8 yaws x 4 pitches x up/down',async()=>{
  const ctx=await setup(),r=poseAudit(ctx);
  console.log('STAIRCAM1_POSES '+JSON.stringify(r));
  assert.equal(r.hidden,0,'production cam.hid');assert.equal(r.blocked,0,'two-sided emitted geometry visibility');assert.equal(r.short,0,'minimum third-person boom');assert.equal(r.outside,0,'below stair ceiling');
});
