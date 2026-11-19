await import('./net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {spawnSync}=await import('node:child_process');
const {fileURLToPath}=await import('node:url');
const {buildTarget}=await import('../tools/qa/nqcampus/probe.mjs');
const {ceilingAudit,doorBackingAudit}=await import('../tools/qa/nqfinal/audit.mjs');
if(!process.env.NQFINAL_CEILING_CHILD){
  for(const tier of [1,3])test('NQFINAL interior ceiling ray grid T'+tier,()=>{
    const env={...process.env,HP_TIER:String(tier),NQFINAL_CEILING_CHILD:'1'};delete env.NODE_TEST_CONTEXT;
    const r=spawnSync(process.execPath,['--test',fileURLToPath(import.meta.url)],{env,encoding:'utf8',timeout:180000,maxBuffer:4<<20});assert.equal(r.status,0,r.stdout+r.stderr);console.log(r.stdout);
  });
}else{
  const b=await buildTarget(),report=ceilingAudit(b);
  test('all covered upper-floor cells meet a downward facing ceiling before the eave',()=>{
    assert.ok(report.tested>4500);assert.equal(report.failures,0,JSON.stringify(report.rows.map(r=>({id:r.id,failures:r.failures.length,first:r.failures[0]}))));
  });
  test('removing the D6 ceiling makes the independent rays fail',()=>{
    const f=b.info.campus.features.find(f=>f.id==='D6_roof_ceiling');assert.ok(f?.ranges.length,'ceiling must be real emitted geometry');
    const changes=f.ranges.map(r=>{const a=b.buffers.get(r.key).i,old=a.slice(r.start,r.start+r.count);a.fill(old[0],r.start,r.start+r.count);return {a,r,old};});
    try{assert.ok(ceilingAudit(b).failures>1000);}finally{for(const {a,r,old}of changes)a.splice(r.start,r.count,...old);}
  });
  test('open veranda doorways see their masonry back wall, including after hydration',()=>{
    const a=doorBackingAudit(b);assert.equal(a.tested,72);assert.deepEqual(a.failures,[]);
    const mat=b.pend.builders[0].custom.get('stucco').m,clone=mat.clone();clone.map=null;
    assert.equal(new b.T.MaterialLoader().parse(clone.toJSON()).side,b.T.DoubleSide);clone.dispose();
    const prior=mat.side;mat.side=b.T.FrontSide;
    try{assert.ok(doorBackingAudit(b).failures.length>0,'negative control: inward culling reopens the sky');}finally{mat.side=prior;}
  });
  console.log('NQFINAL_CEILINGS '+JSON.stringify({tier:b.k.tier,tested:report.tested,failures:report.failures}));
}
