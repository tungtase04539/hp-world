await import('./net/register.mjs');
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
    const collision={solids:b.pend.solids,colliders:b.pend.colliders,terraces:b.pend.terraces,stairs:b.info.campus.stairs};
    // NQROOF1 task 2 requires camRoofs to follow changed roof envelopes.
    // Pinned live base d5c6fe756: all non-roof walking/collision bytes stay exact.
    const physical={...collision,terraces:collision.terraces.map(({roofs,...t})=>t)};
    assert.equal(createHash('sha256').update(JSON.stringify(physical)).digest('hex'),'67435f81cd51431689729f84180213a77ce89ac8912f7d7b4b7fe64ff4eff788');
    assert.equal(createHash('sha256').update(JSON.stringify(collision)).digest('hex'),'56d00bade2b617aad8ef766d766af08425dc2d2ac12595faabad9a7217ae1978');
  });
  console.log('NQFINAL_JUNCTIONS '+JSON.stringify({tier:b.k.tier,tested:a.tested,failures:a.failures.length,edges:[...new Set(a.rows.map(row=>row.id+':'+row.edge))]}));
}
