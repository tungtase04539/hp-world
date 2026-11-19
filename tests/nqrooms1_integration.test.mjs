await import('./net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {buildTarget,summary}=await import('../tools/qa/nqcampus/probe.mjs');
const {playerVolumeIndex}=await import('../js/footprints.js');
const {roomTerrace,roomContents}=await import('../js/lm/thptnq_rooms.js');

test('contents preserve the actual campus geometry ledger and all existing rescue targets',async()=>{
  const b=await buildTarget(),s=summary(b);
  assert.ok(b.info.campus.rooms,'the production campus build must register its separately furnished rooms');
  assert.equal(s.triangles,b.k.tier<=1?8847:23585);assert.equal(s.calls,6);
  const yard=b.pend.terraces.find(t=>t.playerSolids),before=yard.playerSolids.filter(v=>!v.id.startsWith('NQROOMS1_'));
  assert.ok(before.some(v=>v.id==='D6_shell_ground'),'never silently remove the old blanket blockers');
  assert.equal(before.length,yard.playerSolids.length,'landmark packet unchanged');
  const own=b.decks.addTerrace(roomTerrace(roomContents(),yard));
  const vi=playerVolumeIndex({decks:b.decks});
  assert.ok(own.playerSolids.length>0&&own.playerSolids.every(v=>v.id.startsWith('NQROOMS1_')));
  for(const p of yard.playerSafePoints)assert.deepEqual(vi.hits(p,.45).filter(v=>v.id.startsWith('NQROOMS1_')).map(v=>v.id),[],JSON.stringify(p));
  assert.equal(b.info.campus.rooms.open,false,'closed fallback until blanket-blocker ownership is resolved');
  console.log('NQROOMS1_SHARED '+JSON.stringify({...s,rescueTargets:yard.playerSafePoints.length,delta:0}));
});
