await import('./net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {buildTarget,summary}=await import('../tools/qa/nqcampus/probe.mjs');
const {playerVolumeIndex}=await import('../js/footprints.js');
const {roomTerrace,roomContents}=await import('../js/lm/thptnq_rooms.js');
const {roomPoint}=await import('../js/lm/thptnq_rooms_plan.js');

test('contents preserve the actual campus geometry ledger and all existing rescue targets',async()=>{
  const b=await buildTarget(),s=summary(b);
  assert.ok(b.info.campus.rooms,'the production campus build must register its separately furnished rooms');
  assert.equal(s.triangles,b.k.tier<=1?8847:23585);assert.equal(s.calls,6);
  const yard=b.pend.terraces.find(t=>t.playerSolids),before=yard.playerSolids.filter(v=>!v.id.startsWith('NQROOMS1_'));
  assert.ok(before.some(v=>v.id==='D6_shell_ground'),'never silently remove the old blanket blockers');
  assert.equal(before.length,yard.playerSolids.length,'landmark packet unchanged');
  const layout=roomContents(),vi=playerVolumeIndex({decks:b.decks});
  const point=(r,x,z)=>{const p=roomPoint(r,x,z);return {x:p[0],y:p[1],z:p[2]};};
  for(const r of [...layout.rooms.filter(r=>r.level===0),layout.lobby,layout.corridor])
    assert.ok(vi.hits(point(r,r.width/2,r.depth/2),.45).some(v=>v.id==='D6_shell_ground'),r.id+' is actually blocked on this base');
  // Exercise the already-used index, as the runtime installs after boot.
  const own=b.decks.addTerrace(roomTerrace(layout,yard));
  assert.ok(own.playerSolids.length>0&&own.playerSolids.every(v=>v.id.startsWith('NQROOMS1_')));
  const room=layout.rooms[0],door=layout.closures.find(d=>d.id==='D6_main_closed');
  assert.ok(vi.hits(point(room,room.width/2+room.aisle/2+.92,room.depth/2),.45).some(v=>v.id==='NQROOMS1_'+room.id+'_desks_1'),'late furniture is solid');
  assert.ok(vi.hits(point(door,door.width/2,0),.45).some(v=>v.id==='NQROOMS1_D6_main_closed'),'visible fallback leaf has an active collider');
  for(const p of yard.playerSafePoints)assert.deepEqual(vi.hits(p,.45).filter(v=>v.id.startsWith('NQROOMS1_')).map(v=>v.id),[],JSON.stringify(p));
  assert.equal(b.info.campus.rooms.open,false,'closed fallback until blanket-blocker ownership is resolved');
  console.log('NQROOMS1_SHARED '+JSON.stringify({...s,rescueTargets:yard.playerSafePoints.length,delta:0}));
});
