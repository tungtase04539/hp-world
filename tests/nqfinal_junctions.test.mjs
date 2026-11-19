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
    const collision={solids:b.pend.solids,colliders:b.pend.colliders,terraces:b.pend.terraces,stairs:b.info.campus.stairs};
    assert.equal(createHash('sha256').update(JSON.stringify(collision)).digest('hex'),'82f743e4498e5bcc3d80e83cc950e7e93dbbc354ed361da3a5d6199cd14b95b0');
  });
  console.log('NQFINAL_JUNCTIONS '+JSON.stringify({tier:b.k.tier,tested:a.tested,failures:a.failures.length,edges:[...new Set(a.rows.map(row=>row.id+':'+row.edge))]}));
}
