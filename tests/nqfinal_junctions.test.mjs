await import('./net/register.mjs');
// INTEG2: base 74882c498 + NQFINAL d5c6fe756 Stage 1 only (+49/+61 T1/T3; WALLGAME remains reverted) + NQFENCE1 abd896d2 (+549/+613) = 9496/24382; calls 6 -> 7. owner 19/11: campus shell integrity fixes; T1 cap 9496 + 150 = 9646, conditional on packaged phone proof; T3 cap stays 25000.
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {spawnSync}=await import('node:child_process');
const {fileURLToPath}=await import('node:url');
const {createHash}=await import('node:crypto');
const {buildTarget}=await import('../tools/qa/nqcampus/probe.mjs');
const {junctionAudit}=await import('../tools/qa/nqfinal/junction_audit.mjs');
if(!process.env.NQFINAL_JUNCTION_CHILD){
  for(const tier of [1,3])test('NQFINAL upper wall at adjoining lower wings T'+tier,()=>{
    const env={...process.env,HP_TIER:String(tier),NQFINAL_JUNCTION_CHILD:'1'};delete env.NODE_TEST_CONTEXT;
    const r=spawnSync(process.execPath,['--test',fileURLToPath(import.meta.url)],{env,encoding:'utf8',timeout:180000,maxBuffer:4<<20});assert.equal(r.status,0,r.stdout+r.stderr);console.log(r.stdout);
  });
}else{
  const b=await buildTarget(),a=junctionAudit(b);
  test('height steps have an actual wall above each lower neighbour',()=>{
    assert.ok(a.tested>2000);assert.equal(a.failures.length,0,JSON.stringify(a.failures.slice(0,4)));
    assert.equal(new Set(a.rows.map(row=>row.id+':'+row.edge)).size,3);
  });
  test('removing an emitted junction triangle reopens the independently sampled gap',()=>{
    const hit=a.rows.find(row=>row.hit)?.hit;assert.ok(hit);
    const indices=b.buffers.get(hit.key).i,start=hit.triangle*3,old=indices.slice(start,start+3);
    indices.fill(old[0],start,start+3);
    try{assert.ok(junctionAudit(b).failures.length>0);}finally{indices.splice(start,3,...old);}
  });
  test('junction closure leaves all walking and collision data byte-identical',()=>{
    // INTEG2: STAIRCAM1's stairCameras carry tier-dependent render faces for the camera only; they are not walking data.
    const collision={solids:b.pend.solids,colliders:b.pend.colliders,terraces:b.pend.terraces.map(({stairCameras,...t})=>t),stairs:b.info.campus.stairs};
    // NQROOF1 task 2 requires camRoofs to follow changed roof envelopes.
    // INTEG2 (A+B+NQROOF1): walking data = everything except the camera volumes
    // (terrace roofs/walls). It is byte-identical before and after the NQROOF1 merge
    // (3546748a… on 7eda73f42 and on the merge). `physical` 31c40027… -> 6dc43943…:
    // only the six NQLINK1 J1 soffit camera strips moved, because they are derived
    // from roofY and NQROOF1 corrected the J1 roof at the D7 join. `collision`
    // 82f743e4… -> 02467107…: the same six strips plus NQROOF1's camRoofs.
    // STAIRCAM1 then appends six stairHall camera walls: physical 6dc43943… -> 56b0401e…,
    // collision 02467107… -> affcb963…; walking stays 3546748a…. NQPASS1 (20/11, owner: lối cạnh WC Nam): D7_shell_ground subtraction extended past S2 ⇒ walking 3546748a→6874157c, physical 56b0401e→859e3557, collision affcb963→866d196f.
    const physical={...collision,terraces:collision.terraces.map(({roofs,...t})=>t)};
    const walking={...collision,terraces:collision.terraces.map(({roofs,walls,...t})=>t)};
    assert.equal(createHash('sha256').update(JSON.stringify(walking)).digest('hex'),'6874157c0642d3523245b276b31234ad424c89f18a40cd2a0c383e87edc04460');
    assert.equal(createHash('sha256').update(JSON.stringify(physical)).digest('hex'),'859e35577dffc065540cc3e75c9c63caabc5d28a1818a498bb5beb6795468e4f');
    assert.equal(createHash('sha256').update(JSON.stringify(collision)).digest('hex'),'866d196f9552b4aad311e161ad54e352f20527baca071e598c7670359847274d');
  });
  console.log('NQFINAL_JUNCTIONS '+JSON.stringify({tier:b.k.tier,tested:a.tested,failures:a.failures.length,edges:[...new Set(a.rows.map(row=>row.id+':'+row.edge))]}));
}
