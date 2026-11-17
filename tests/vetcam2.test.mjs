await import('./net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {skinnedBox}=await import('./fixtures/a2g/skinned_box.mjs');
const {transferIdentity,acceptance}=await import('../tools/qa/vetcam2/audit.mjs');
const {accessorBytes}=await import('../tools/qa/vetcam2/finish.mjs');

test('UV-only changes preserve exact corner skin, geometry, sparse morph and rig bytes',()=>{
  const before=skinnedBox(),after=structuredClone(before);
  after.bin=Buffer.from(after.bin);
  const uv=after.json.accessors[after.json.meshes[0].primitives[0].attributes.TEXCOORD_0],v=after.json.bufferViews[uv.bufferView];
  after.bin.writeFloatLE(.125,v.byteOffset);
  const audit=transferIdentity(before,after);
  assert.equal(audit.pass,true);assert.equal(audit.checksums['0/0/WEIGHTS_0'].before,audit.checksums['0/0/WEIGHTS_0'].after);
});
test('unchanged bone/triangle/clip counts cannot conceal changed skin weights',()=>{
  const before=skinnedBox(),after=structuredClone(before);after.bin=Buffer.from(after.bin);
  const p=after.json.meshes[0].primitives[0],v=after.json.bufferViews[after.json.accessors[p.attributes.WEIGHTS_0].bufferView];
  after.bin.writeFloatLE(.999,v.byteOffset);
  assert.ok(transferIdentity(before,after).failures.includes('WEIGHTS_0 corner bytes'));
});
test('animation samples and bind matrices must retain every original byte',()=>{
  for(const which of ['clip','bind']){
    const before=skinnedBox(),after=structuredClone(before);after.bin=Buffer.from(after.bin);
    const ai=which==='clip'?after.json.animations[0].samplers[0].output:after.json.skins[0].inverseBindMatrices;
    const v=after.json.bufferViews[after.json.accessors[ai].bufferView];after.bin.writeFloatLE(.125,v.byteOffset);
    assert.equal(transferIdentity(before,after).pass,false,which);
  }
});
test('sparse morph values are expanded losslessly and checked independently',()=>{
  const before=skinnedBox(),after=structuredClone(before);after.bin=Buffer.from(after.bin);
  const ai=after.json.meshes[0].primitives[0].targets[0].POSITION,sparse=after.json.accessors[ai].sparse;
  assert.equal(accessorBytes(before,ai).readFloatLE(0),Math.fround(.025));
  after.bin.writeFloatLE(.05,after.json.bufferViews[sparse.values.bufferView].byteOffset);
  assert.ok(transferIdentity(before,after).failures.includes('morph POSITION'));
});
test('rig node transforms are protected even when geometry and weights match',()=>{
  const before=skinnedBox(),after=structuredClone(before);after.json.nodes[2].translation[1]+=.01;
  assert.ok(transferIdentity(before,after).failures.includes('nodes'));
});
const observation=()=>({identity:{pass:true},bytesRatio:1.05,fidelity:{pass:true},densityRatio:1,padding:{pass:true},
  speckle:[6,8,20].flatMap(distance=>['day','night'].map(light=>({distance,light,before:1,after:.1}))),native:{pass:true}});
test('promotion requires all six distances/lightings; missing or duplicate views fail closed',()=>{
  assert.equal(acceptance(observation()).pass,true);
  for(const mutate of [o=>o.speckle.pop(),o=>o.speckle[5]=o.speckle[0],o=>o.speckle[0].after=.21,o=>o.speckle[0].before=NaN]){
    const o=observation();mutate(o);assert.equal(acceptance(o).pass,false);
  }
});
test('a clean-looking bake cannot waive density, padding, fidelity, size, rig or native gates',()=>{
  for(const mutate of [o=>o.densityRatio=.61,o=>o.padding=null,o=>o.padding.pass=false,o=>o.bytesRatio=1.101,o=>o.fidelity.pass=false,o=>o.identity.pass=false,o=>o.native=null]){
    const o=observation();mutate(o);assert.equal(acceptance(o).pass,false);
  }
});
