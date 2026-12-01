await import('../net/register.mjs');
// NQEND1 B (owner 20/11): all seven remaining entries now have modeled doors; zero cream cards.
// INTEG2 (NQWIN2 merge, owner 19/11: windows per photos): NQENTER1's lit doorway card is drawn only where the campus
// shell has no surveyed door. Prompts and entry behaviour are covered unchanged by tests/nq/nqenter1_*.test.mjs.
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const fs=await import('node:fs');
const {buildTarget}=await import('../../tools/qa/nqcampus/probe.mjs');
const {doorSpecs,CARD_ONLY_ENTRIES}=await import('../../js/nq/world/door_signs.js');
const entries=JSON.parse(fs.readFileSync(new URL('../../content/nq/entries.json',import.meta.url),'utf8')).rooms;
const b=await buildTarget(),openings=b.info.campus.openings;
const doorAt=room=>openings.filter(o=>o.door&&Math.abs(o.floor+2.08-room.door.y)<.01&&Math.hypot(o.frame.a[0]+o.frame.u[0]*(o.u0+o.u1)/2-room.door.x,o.frame.a[1]+o.frame.u[1]*(o.u0+o.u1)/2-room.door.z)<.002);
test('the card list is exactly the set of entries without a surveyed door opening',()=>{
  assert.equal(entries.length,47);
  const without=entries.filter(room=>doorAt(room).length===0).map(room=>room.id).sort();
  assert.deepEqual(without,[...CARD_ONLY_ENTRIES].sort());assert.equal(without.length,0);
  for(const room of entries.filter(room=>!CARD_ONLY_ENTRIES.has(room.id))){
    const [o,...rest]=doorAt(room);assert.equal(rest.length,0,room.id+' has one door opening');
    for(const part of ['frame','glass','backing'])assert.ok(b.info.campus.features.find(f=>f.id===o.id+'_'+part)?.ranges.length,room.id+' door has '+part);
  }
});
test('NQEND1 B: no cream card remains; all 47 entries keep floor chevrons and positions',()=>{
  const rows=doorSpecs({}, {allRooms:true}).filter(row=>entries.some(room=>room.id===row.id));
  assert.equal(rows.length,47);
  for(const row of rows){
    const room=entries.find(r=>r.id===row.id);
    assert.equal(row.leaf,CARD_ONLY_ENTRIES.has(row.id),row.id+' card only without a built door');
    assert.equal(row.mat,true,row.id+' keeps the chevron mat');assert.equal(row.sign,null);
    assert.deepEqual([row.x,row.y,row.z],[room.door.x,room.door.y,room.door.z],row.id+' stays on the NQENTER1 anchor');
  }
  assert.equal(rows.filter(row=>row.leaf).length,0);assert.equal(rows.filter(row=>!row.leaf).length,47);
});
