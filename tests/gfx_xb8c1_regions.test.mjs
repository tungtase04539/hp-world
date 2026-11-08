import test from 'node:test';
import assert from 'node:assert/strict';

const load = () => import('../tools/gfx/ring_regions.mjs');
const square = (x,z,w=8) => [[x-w/2,z-w/2],[x+w/2,z-w/2],[x+w/2,z+w/2],[x-w/2,z+w/2]];

test('XB8c1 R0 ownership keeps the RB band once, negative tiles and exact radial edges', async () => {
  const {resolveRingRegion} = await load();
  const r=resolveRingRegion();
  assert.equal(r.tile,450);
  assert.equal(r.classify([1599.999,0],{src:'band'}).owner,'core');
  assert.equal(r.classify([1600,0],{src:'band'}).owner,'rb-band');
  assert.equal(r.classify([1750,0],{src:'band'}).owner,'rb-band');
  assert.equal(r.classify([1750,0],{src:'ring'}).reason,'core-owned');
  assert.equal(r.classify([1750.001,0]).owner,'A');
  assert.equal(r.classify([10000,0]).accepted,true);
  assert.equal(r.classify([10000.001,0]).reason,'outside-radius');
  assert.equal(r.classify([-1800.001,-.01]).key,'-5,-1');
  // R0 chooses the A/B owner from the sector centre, including crossing cells.
  assert.equal(r.classify([6000,0]).owner,r.sectors.find(s=>s.key==='13,0').ring);
  assert.equal(resolveRingRegion({ring:'B'}).owns([6000,0]),true);
  assert.throws(()=>resolveRingRegion({ring:'C'}),/ring/);
});

test('XB8c1 polygons crossing core, CITYX, WORLD and water holes retain a single source owner', async () => {
  const {resolveRingRegion,dedupeRows}=await load();
  const water=[{kind:'river',outer:square(2000,0,100),holes:[square(2000,0,20)]},{kind:'wetland',outer:square(2200,0,100),holes:[]}];
  const r=resolveRingRegion({water,world:{minX:-1900,maxX:2100,minZ:-100,maxZ:100}});
  assert.equal(r.waterAt(2000,0),false);
  assert.equal(r.waterAt(2030,0),true);
  assert.equal(r.waterAt(2200,0),false);
  assert.equal(r.classify([2100,0]).outsideWorld,false);
  assert.equal(r.classify([2100.001,0]).outsideWorld,true);
  const rows=[{id:'same',footprint:square(1799,0,120)},{id:'same',footprint:square(1799,0,120)},{id:'same',footprint:square(1900,0)}];
  const d=dedupeRows(rows);
  assert.equal(d.rows.length,2);assert.equal(d.exactDuplicates,1);assert.equal(d.duplicateUuids,2);
  assert.notEqual(d.rows[0].id,d.rows[1].id);
  assert.equal(r.ownership({...d.rows[0],cx:1799,cz:0}),'ring-a');
  assert.equal(r.classify([2000,0]).cityx,true);
  assert.equal(r.classify([5000,0]).cityx,false);
});

test('XB8c1 needCells evaluates continuous tile phases including edge/corner maxima', async () => {
  const {worstNeedCells,discCells}=await load();
  for(const radius of [180,250,300,400,450]){
    const got=worstNeedCells(radius);
    let sampled=0;
    for(let x=0;x<=450;x+=15)for(let z=0;z<=450;z+=15)sampled=Math.max(sampled,discCells(x,z,radius).length);
    assert.ok(got.count>=sampled,`${radius}: ${got.count} < ${sampled}`);
    assert.equal(discCells(...got.phase,radius).length,got.count);
    assert.ok(got.count>discCells(225,225,1).length);
  }
  assert.equal(worstNeedCells(450).count,12);
  assert.equal(worstNeedCells(180).count,4);
  assert.throws(()=>worstNeedCells(NaN),/radius/);
});
