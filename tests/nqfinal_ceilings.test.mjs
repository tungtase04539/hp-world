await import('./net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {spawnSync}=await import('node:child_process');
const {fileURLToPath}=await import('node:url');
const {buildTarget}=await import('../tools/qa/nqcampus/probe.mjs');
const {ceilingAudit,doorBackingAudit}=await import('../tools/qa/nqfinal/audit.mjs');
const {openingAudit}=await import('../tools/qa/nqwin/audit.mjs');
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
    // NQWIN1 task §3 adds real room ceilings under the unchanged roof ceiling.
    // Remove both layers in this negative control; retain the >1000-ray oracle.
    const targets=[f,...b.info.campus.features.filter(f=>f.kind==='opening-backing'&&f.id.startsWith('D6_'))],changes=[];
    for(const target of targets)for(const r of target.ranges){const buf=b.buffers.get(r.key),a=buf.i;for(let j=r.start;j<r.start+r.count;j+=3){const old=a.slice(j,j+3),ys=old.map(i=>buf.p[i*3+1]);if(target===f||(Math.max(...ys)-Math.min(...ys)<1e-7&&buf.n[old[0]*3+1]<-.9)){a.fill(old[0],j,j+3);changes.push({a,r:{start:j,count:3},old});}}}
    try{assert.ok(ceilingAudit(b).failures>1000);}finally{for(const {a,r,old}of changes)a.splice(r.start,r.count,...old);}
  });
  test('open veranda doorways see their closed room backing, including after hydration',()=>{
    const a=doorBackingAudit(b);assert.equal(a.tested,72);assert.deepEqual(a.failures,[]);
    const mat=b.pend.builders[0].custom.get('stucco').m,clone=mat.clone();clone.map=null;
    assert.equal(new b.T.MaterialLoader().parse(clone.toJSON()).side,b.T.DoubleSide);clone.dispose();
    // NQWIN1 task §3 replaces the outward masonry backface with inward room
    // geometry. Removing the new backing must fail every external probe.
    const openings=b.info.campus.openings;assert.equal(openings.length,334); // owner 20/11: D6 corridor section and central stair; all backing probes remain.
    const frame=b.pend.builders[0].custom.get('nq_opening_frames').m;assert.equal(frame.side,b.T.DoubleSide);
    assert.deepEqual(openingAudit(b).failures,[]);
    assert.equal(openingAudit(b,{omitBacking:true}).failures.filter(f=>f.side==='outside').length,openings.length*8);
  });
  console.log('NQFINAL_CEILINGS '+JSON.stringify({tier:b.k.tier,tested:report.tested,failures:report.failures}));
}
