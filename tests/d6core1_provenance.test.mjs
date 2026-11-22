await import('./net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {readFileSync}=await import('node:fs');
const {execFileSync}=await import('node:child_process');
const {createHash}=await import('node:crypto');
const {beforeD6CORE1}=await import('../tools/qa/d6core/oracles.mjs');
const {beforeCamkeys1}=await import('./staircam1_oracles.mjs'); // CAMKEYS1: owner-authorized movement hook in js/main.js + js/cam_stairs.js.
const {beforeNQROOMS3}=await import('../tools/qa/nqrooms3/oracles.mjs'); // Owner 20/11: shared room-space interiors only.
const {beforeNQPASS1}=await import('./nqpass1_oracles.mjs'); // NQPASS1: WC Nam passage insertions in js/lm/thptnq_campus.js.
const proof=JSON.parse(readFileSync(new URL('../tools/qa/d6core/source_hunks.json',import.meta.url)));
const census=JSON.parse(readFileSync(new URL('../tools/qa/d6core/census.json',import.meta.url)));
const BASE='64498e7c743af6537978c7196cd4a4b5567064bb',sha=s=>createHash('sha256').update(s).digest('hex');
assert.equal(proof.base,BASE);
test('D6CORE1 final shared census has one explicit sum and measured headroom',()=>{
  assert.deepEqual(census.base,[15088,15142,31345,34833]);
  assert.deepEqual(census.final,census.base.map((v,i)=>v+census.delta[i]));
  assert.equal(census.caps[1],census.final[1]+150);
  assert.equal(census.caps[3],census.final[3]+500);
  assert.equal(census.landmarks[1],140313+census.delta[1]);
  assert.equal(census.landmarks[3],325388+census.delta[3]);
  assert.ok(census.delta.slice(0,2).every(n=>n<=2500));
  assert.ok(census.delta.slice(2).every(n=>n<=6000));
});
test('regenerating D6 preserves every other live plan record exactly',async()=>{
  const {NQ_PLAN}=await import('../js/lm/thptnq_plan.js');
  const source=execFileSync('git',['show',BASE+':js/lm/thptnq_plan.js'],{encoding:'utf8',timeout:30000,maxBuffer:4<<20});
  const {NQ_PLAN:prior}=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
  const final=structuredClone(NQ_PLAN);delete final.elements.D6.centralStair;
  assert.deepEqual(final,prior);
});
for(const row of proof.files)test('D6CORE1 exact reviewed hunks recover live base: '+row.file,()=>{
  const old=execFileSync('git',['show',BASE+':'+row.file],{encoding:'utf8',timeout:30000,maxBuffer:4<<20});
  const source=readFileSync(new URL('../'+row.file,import.meta.url),'utf8');
  const live=beforeNQPASS1(beforeNQROOMS3(source,row.file),row.file); // composition: finalSha256 pins the D6CORE1-only tree
  assert.equal(sha(old),row.baseSha256);assert.equal(sha(live),row.finalSha256);
  assert.equal(beforeD6CORE1(live,row.file),old);
  const h=row.blocks[0];assert.throws(()=>beforeD6CORE1(live.replace(h.after,h.after.replace(/\S/,'!')),row.file),{code:'ERR_ASSERTION'});
});
test('NOSLOGAN1 khôi phục chính xác hai tệp dựng cảnh ở bản live ngày 22/11',async()=>{
  const base='4ae890b1e3a1a6842d6930f15ede156768ace7f9';
  const {beforeNoSlogan1}=await import('../tools/qa/noslogan1/world_delta.mjs');
  const {beforeNoSloganStreetLife}=await import('../tools/qa/noslogan1/streetlife_delta.mjs');
  for(const [file,restore] of [['js/world.js',beforeNoSlogan1],['js/streetlife.js',beforeNoSloganStreetLife]]){
    const source=readFileSync(new URL('../'+file,import.meta.url),'utf8');
    const old=execFileSync('git',['show',base+':'+file],{encoding:'utf8',timeout:30000,maxBuffer:4<<20});
    assert.equal(restore(source),old,file);
    assert.throws(()=>restore(source.replace('// NOSLOGAN1','// ?')),{code:'ERR_ASSERTION'});
  }
});
test('D6CORE1 leaves the camera solver, main loop and unrelated runtime files exact',async()=>{
  for(const file of ['js/main.js','js/cam_stairs.js','js/world.js','js/n1_character.js','js/npc4.js','js/lm/index.js','js/citygen.js','js/props.js','js/lm/kit.js']){
    let raw=readFileSync(new URL('../'+file,import.meta.url),'utf8');
    if(file==='js/main.js')raw=(await import('../tools/qa/drive2/main_delta.mjs')).beforeDriveMain(raw); // DRIVE1, owner 22/11.
    if(file==='js/world.js')raw=(await import('../tools/qa/noslogan1/world_delta.mjs')).beforeNoSlogan1(raw); // NOSLOGAN1, chủ dự án 22/11.
    if(file==='js/world.js'&&raw.includes('// NOMURAL1 '))raw=(await import('../tools/qa/nomural1/world_delta.mjs')).beforeNoMural1(raw); // NOMURAL1, owner 22/11.
    if(file==='js/world.js')raw=(await import('../tools/qa/drive2/world_delta.mjs')).beforeDriveWorld(raw); // DRIVE1 facade colliders.
    if(file==='js/world.js'&&raw.includes('buildPortFleet'))raw=(await import('../tools/qa/portship1/world_delta.mjs')).beforePortFleet(raw); // PORTSHIP1: owner-approved river fleet hunks (21/11)
    if(file==='js/npc4.js')raw=(await import('../tools/qa/npcmeshy7/provenance.mjs')).beforeNpcMeshy7(raw); // NPCMESHY7, owner 22/11.
    if(file==='js/npc4.js'&&raw.includes('crowdStandingClips'))raw=(await import('../tools/qa/npclook1/npc4_delta.mjs')).beforeNpcLook1(raw); // NPCLOOK1: owner rule 22/11, no look-around standing idle
    const source=beforeCamkeys1((await import('./spawn1_oracles.mjs')).beforeSPAWN1(raw,file),file);
    assert.equal(source,execFileSync('git',['show',BASE+':'+file],{encoding:'utf8',timeout:30000,maxBuffer:4<<20}),file);
    if(file==='js/main.js')assert.equal(source.split('\n').length-1,1798);
  }
});
