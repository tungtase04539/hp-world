await import('./net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {spawnSync}=await import('node:child_process');
const {fileURLToPath}=await import('node:url');
const {buildTarget}=await import('../tools/qa/nqcampus/probe.mjs');
const {windowBackingAudit}=await import('../tools/qa/nqfinal/window_audit.mjs');
const {openingAudit}=await import('../tools/qa/nqwin/audit.mjs');
if(!process.env.NQFINAL_WINDOW_CHILD){
  for(const tier of [1,3])test('NQFINAL closed windows stop views from both sides T'+tier,()=>{
    const env={...process.env,HP_TIER:String(tier),NQFINAL_WINDOW_CHILD:'1'};delete env.NODE_TEST_CONTEXT;
    const r=spawnSync(process.execPath,['--test',fileURLToPath(import.meta.url)],{env,encoding:'utf8',timeout:180000,maxBuffer:4<<20});assert.equal(r.status,0,r.stdout+r.stderr);console.log(r.stdout);
  });
}else{
  const b=await buildTarget(),a=windowBackingAudit(b),mat=b.pend.builders[0].custom.get('nq_louvres').m;
  test('every emitted closed shutter triangle blocks the inward and outward ray',()=>{
    // NQWIN1 task §§2–3 replaces old shutter cards with 315 glazed openings.
    // INTEG2: 212 -> 228: the live base's NQLINK1 junction doubles the J1/J2 arcade blind panels (4 -> 8 triangles each, two rays per triangle); NQWIN2's own base d5c6fe756 did not contain NQLINK1.
    // NQPASS1: three visible closures add two triangles with two rays each; every ray and the culling control remain checked.
    assert.equal(a.tested,240,'all remaining blind panels/stair shutters are still audited');
    const glazed=openingAudit(b);assert.equal(glazed.openings,322);assert.equal(glazed.rays,3864);assert.deepEqual(glazed.failures,[]); // NQEND1 B: seven portals, twelve probes each.
    assert.equal(a.failures.length,0,JSON.stringify(a.failures.slice(0,3)));
    const clone=mat.clone();clone.map=null;
    assert.equal(new b.T.MaterialLoader().parse(clone.toJSON()).side,b.T.DoubleSide);clone.dispose();
  });
  test('backface culling reproduces the inward leak',()=>{
    const before=mat.side;mat.side=b.T.FrontSide;
    try{assert.equal(windowBackingAudit(b).failures.length,a.tested/2);}finally{mat.side=before;}
  });
  console.log('NQFINAL_WINDOW_BACKS '+JSON.stringify({tier:b.k.tier,tested:a.tested,failures:a.failures.length}));
}
