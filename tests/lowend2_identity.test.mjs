await import('./net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {readFileSync}=await import('node:fs');
const {fileURLToPath}=await import('node:url');
const {spawnSync}=await import('node:child_process');
const {readWorld,groupHash,dispatch}=await import('../tools/qa/lowend2/identity.mjs');
const expected=JSON.parse(readFileSync(new URL('../tools/qa/lowend2/identity.json',import.meta.url)));
const fixture=fileURLToPath(new URL('../tools/qa/lowend2/world.mjs',import.meta.url));
const builds=[];
for(const tier of [0,1,2,3]){
  const r=spawnSync(process.execPath,[fixture],{env:{...process.env,HP_TIER:String(tier)},encoding:'utf8',timeout:48000,maxBuffer:8<<20});
  assert.equal(r.status,0,r.error?.message??r.stderr.slice(-1200));
  builds.push(readWorld(r.stdout));
}
test('A1 default placement and orientation of every installed sign, landmark and sprite match the live line',()=>{
  assert.equal(expected.dispatch,dispatch);
  for(const d of builds){
    assert.equal(d.placed.length,29);
    assert.deepEqual(d.placed,expected.placed);
    assert.deepEqual(d.unplaced,[]);
    assert.deepEqual(d.landmarks,expected.landmarks);
    assert.deepEqual(d.labels,expected.labels[d.tier<2?'0-1':'2-3']);
    for(const group of ['landmarkMeshes','landmarkMasses']){
      const pin=expected.tiers[d.tier][group];
      assert.equal(d[group].length,pin.count);
      assert.equal(groupHash(d[group]),pin.sha256);
    }
    assert.equal(d.placementBits,expected.tiers[d.tier].placementBits);
    assert.ok(d.signAttributeReads<6000000,'default sign rays must stay bounded on T'+d.tier+': '+d.signAttributeReads);
  }
});
test('A2 every actual strip partition retains all source channels, vertex/index order and cut count',()=>{
  for(const d of builds){
    const pin=expected.tiers[d.tier].partitions;
    assert.equal(d.partitions.length,pin.count);
    assert.equal(groupHash(d.partitions),pin.sha256);
    assert.equal(d.work.subtractions,0,'source triangles must not construct temporary Three vectors');
  }
});
test('A3 built road, terrain and water buffers and exact shoreline distances survive reuse',()=>{
  for(const d of builds){
    for(const group of ['roads','ground','surfaces']){
      const pin=expected.tiers[d.tier][group];
      assert.equal(d[group].length,pin.count);
      assert.equal(groupHash(d[group]),pin.sha256);
    }
    assert.equal(d.work.samples,expected.samples);
    assert.equal(d.work.sha256,expected.shoreHash);
    assert.ok(d.work.lookups<10000,'use the prepared water edge classes: '+d.work.lookups);
  }
});
