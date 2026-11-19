await import('./net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {spawnSync}=await import('node:child_process');
const {fileURLToPath}=await import('node:url');
const {buildTarget}=await import('../tools/qa/nqcampus/probe.mjs');
const {gableAudit}=await import('../tools/qa/nqfinal/gable_audit.mjs');
if(!process.env.NQFINAL_GABLE_CHILD){
  for(const tier of [1,3])test('NQFINAL gable-to-tile attachment T'+tier,()=>{
    const env={...process.env,HP_TIER:String(tier),NQFINAL_GABLE_CHILD:'1'};delete env.NODE_TEST_CONTEXT;
    const r=spawnSync(process.execPath,['--test',fileURLToPath(import.meta.url)],{env,encoding:'utf8',timeout:180000,maxBuffer:4<<20});assert.equal(r.status,0,r.stdout+r.stderr);console.log(r.stdout);
  });
}else{
  const b=await buildTarget(),a=gableAudit(b);
  test('all gable tops meet the roof surface rather than a rectangular bounding envelope',()=>{
    assert.ok(a.tested>=8);assert.equal(a.failures,0,JSON.stringify(a.rows.filter(r=>r.failures.length)));
    assert.ok(a.rows.some(r=>r.id==='D8_roof'&&r.tested>0));
  });
  test('raising one emitted gable vertex produces an unsupported attachment',()=>{
    const p=a.rows.find(r=>r.id==='D8_roof').points[0];assert.ok(p);
    const positions=b.buffers.get(p.key).p;positions[p.index*3+1]+=1;
    try{assert.ok(gableAudit(b).failures>0);}finally{positions[p.index*3+1]-=1;}
  });
  console.log('NQFINAL_GABLES '+JSON.stringify({tier:b.k.tier,tested:a.tested,failures:a.failures,roofs:a.rows.map(r=>({id:r.id,tested:r.tested}))}));
}
