await import('./net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {spawnSync}=await import('node:child_process');
const {fileURLToPath}=await import('node:url');
const {buildTarget}=await import('../tools/qa/nqcampus/probe.mjs');
const {roofAudit}=await import('../tools/qa/nqfinal/audit.mjs');
if(!process.env.NQFINAL_CHILD){
  for(const tier of [1,3])test('NQFINAL long hips and seated ridge caps T'+tier,()=>{
    const env={...process.env,HP_TIER:String(tier),NQFINAL_CHILD:'1'};delete env.NODE_TEST_CONTEXT;
    const r=spawnSync(process.execPath,['--test',fileURLToPath(import.meta.url)],{env,encoding:'utf8',timeout:180000,maxBuffer:4<<20});assert.equal(r.status,0,r.stdout+r.stderr);console.log(r.stdout);
  });
}else{
  const built=await buildTarget(),a=roofAudit(built);
  test('four classroom/office roofs have actual long ridge segments with supported caps',()=>{
    for(const r of a.rows){assert.ok(r.ridgeLength>(r.id==='D6'?24:r.id==='D4'?10:1),JSON.stringify(r));assert.deepEqual(r.floating,[]);if(built.k.tier>1||r.id==='D6')assert.ok(r.capTriangles>=4,r.id+' restored cap');}
  });
  test('the raised hip is finite, inside the lot, without duplicate or inverted triangles',()=>{
    for(const k of ['invalid','badNormals','degenerate','duplicates','outside'])assert.equal(a.geometry[k],0,k);assert.equal(a.geometry.calls,8); // INTEG2: NQFENCE1 abd896d2 private inward boundary material (+1) and NQWIN2 task A shared opaque atlas batch (+1), no transparent glass pass; roof gates stay exact.
    const gate=built.info.campus.features.find(f=>f.id==='G1_roof_caps');assert.equal(gate?.ranges.reduce((s,r)=>s+r.count,0)||0,0,'approved main gate pyramid cap stays absent');
  });
  console.log('NQFINAL_ROOFS '+JSON.stringify(a));
}
