await import('./net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {spawnSync}=await import('node:child_process');
const {pathToFileURL}=await import('node:url');
const path=await import('node:path');
const fs=await import('node:fs');
const root=path.resolve(process.env.TEST_TARGET_ROOT||'.');
const production=p=>import(pathToFileURL(path.join(root,p)).href);

test('CENTRALSTRIPF approved petrol inscription has both languages and preserves strict kit rejection',async()=>{
  const labels=JSON.parse(fs.readFileSync(path.join(root,'content/v2/ui/landmark_labels.json'),'utf8'));
  const pair=Object.values(labels).find(p=>p.vi==='XĂNG DẦU');
  assert.ok(pair,'approved XĂNG DẦU must be registered before world construction');
  assert.equal(pair.en,'PETROL AND DIESEL');
  const kit=await production('js/lm/kit.js');
  for(const text of Object.values(pair))assert.ok(kit.signMaterial(text));
  assert.throws(()=>kit.signMaterial('unregistered petrol brand'),/landmark_text_unknown/);
});

test('CENTRALSTRIPF cumulative landmark budget has exactly the owner-authorised one-time increase',async()=>{
  const {LM_TOTAL_BUDGETS}=await production('js/lm/registry.js');
  assert.deepEqual(LM_TOTAL_BUDGETS,{3:340000,1:142000});
  assert.ok(Object.isFrozen(LM_TOTAL_BUDGETS));
});

test('CENTRALSTRIPF structural pavilion guard accepts independent world edits and rejects each lost contract',async()=>{
  const {assertNhakenWorld}=await import('../tools/qa/centralstrip/source_guards.mjs');
  const source=fs.readFileSync(path.join(root,'js/world.js'),'utf8');
  assertNhakenWorld(source+'\n// unrelated later world edit\n');
  const mutations=[
    s=>s.replace('await buildProcLandmarks(scene,','await missingLandmarkHook(scene,'),
    s=>s.replace('colliders, addCollider, lmSolid, lmSolids: _lmSolids','colliders, lmSolid, lmSolids: _lmSolids'),
    s=>s.replace('cx0 - LM.nhaken[0]','cx0 - 0'),
    s=>s.replace('if (!isKen) heroBed','if (isKen) heroBed'),
    s=>s.replace('// lát đá trên nền cỏ','else addCollider(bcx,bcz,5);\n      // lát đá trên nền cỏ'),
    s=>s.replace('buildCentralStrip(scene,','missingStrip(scene,'),
    s=>s+'\nbuildCentralStrip(scene, {});',
    s=>s+'\nconst [kx,kz] = LM.nhaken; addCollider(kx,kz,5.4);',
  ];
  for(const mutate of mutations){const changed=mutate(source);assert.notEqual(changed,source);assert.throws(()=>assertNhakenWorld(changed),{code:'ERR_ASSERTION'});}
});

test('CENTRALSTRIPF fresh ground evidence rejects actual overlap and unintended repaint or height drift',async()=>{
  const {checkStripGround}=await import('../tools/qa/centralstrip/ground_check.mjs');
  const read=n=>JSON.parse(fs.readFileSync(new URL('./fixtures/opsq/'+n+'.json',import.meta.url),'utf8'));
  const base=read('base_t3'),capture=read('centralstripf_t3');
  assert.equal(checkStripGround(capture,{base}).ok,true);
  assert.ok(capture.stripSeams.length>0,'actual cut-edge triangle proof is required');
  const overlap=structuredClone(capture);
  for(const proof of overlap.stripSeams)proof.replacement.push(structuredClone(proof.original[0]));
  assert.ok(checkStripGround(overlap,{base}).fails.some(f=>f.rule==='C3'),'a real overlapping triangle cannot use the seam exception');
  for(const field of ['height','material','producer']){
    const c=structuredClone(capture);
    for(const h of c.hits.filter(h=>h.mesh==='centralstrip_paving')){
      if(field==='height')h.y+=10;
      if(field==='material')h.material='unapproved_paving';
      if(field==='producer'){h.mesh='other_producer';h.meshKey='other_producer';}
    }
    assert.ok(checkStripGround(c,{base}).fails.some(f=>f.rule==='C5'),field+' drift must retain C5 protection');
  }
  const noProof=structuredClone(capture);delete noProof.stripSeams;
  assert.ok(checkStripGround(noProof,{base}).fails.some(f=>f.rule==='C3'),'missing physical seam proof fails');
});

for(const tier of [0,1,2,3])test('CENTRALSTRIPF petrol sign cannot abort actual environment build T'+tier,()=>{
  const script=`await import('./tests/net/register.mjs');
    const {environment,parts,bounds}=await import('./tools/qa/centralstrip/fixture.mjs');
    const assert=(await import('node:assert/strict')).default;
    const f=await environment();assert.equal(f.legacy,false);
    assert.equal(parts(f,'fuel_canopy').length,1);
    assert.equal(parts(f,'fuel_sign').length,1);
    const sign=bounds(parts(f,'fuel_sign')[0].points);
    assert.ok(Math.abs(sign.size[2]-9)<1e-5&&Math.abs(sign.size[1]-.75)<1e-5,'sign is 1.5 times larger on both axes');
    assert.equal(parts(f,'fuel_support').length,12);`;
  const env={...process.env,HP_TIER:String(tier)};delete env.NODE_TEST_CONTEXT;
  const r=spawnSync(process.execPath,['--input-type=module','-e',script],{encoding:'utf8',env,timeout:30000,maxBuffer:2<<20});
  assert.equal(r.status,0,r.stdout+'\n'+r.stderr);
});
