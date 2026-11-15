await import('./net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {spawnSync}=await import('node:child_process');
const {fileURLToPath,pathToFileURL}=await import('node:url');
const ROOT=process.env.LTSTADEXT_ROOT||fileURLToPath(new URL('../',import.meta.url));
// Subject first: BASE lacks the requested braces/palette, not a test helper.
const stadium=await import(pathToFileURL(ROOT+'/js/lm/svd_lachtray.js'));

test('LTSTADEXT exact gate + stands suppression uses ten coordinate/radius matches',()=>{
  assert.deepEqual(stadium.suppress.names,['dl_svd_khandai150','dl_svd_khandai240','dl_svd_cong'],'K1 official gate replaces legacy gate');
  assert.equal(stadium.suppress.circles.length,15,'ten original records plus five exact reconciled alternatives');
  assert.equal(stadium.suppress.radius,undefined,'no radius purge');
  assert.equal(stadium.suppress.groups,undefined,'no group predicate purge');
});

for(const tier of [1,3])for(const mode of ['default','only','fallback','worker','cache','reject','off','reconciled'])test(`LTSTADEXT T${tier} ${mode}: one publication, 3/10 removal, roof/piers/leaves, fence/neighbours`,()=>{
  const r=spawnSync(process.execPath,['tests/fixtures/ltstada/hook_probe.mjs',mode],{cwd:new URL('../',import.meta.url),env:{...process.env,HP_TIER:String(tier)},encoding:'utf8',timeout:60000,maxBuffer:12<<20});
  assert.equal(r.status,0,r.stdout+'\n'+r.stderr);
  const p=JSON.parse(r.stdout.split('\n').find(s=>s.startsWith('LTSTADA_PLAN ')).slice(13));
  if(mode==='off'){assert.equal(p.plan,null);assert.equal(p.standMasses,0);return;}
  assert.ok(p.plan.info.exterior?.parts.some(p=>p.id==='gate.brace.0'),'K1 brace geometry survives production publication');
  assert.equal(p.plan.solids.length,12);assert.equal(p.standMasses,4);assert.equal(p.plan.seats.length,810);
  assert.equal(p.plan.info.exterior.materials.sign,'S\u00e2n v\u1eadn \u0111\u1ed9ng L\u1ea1ch Tray');
  if(mode==='cache')assert.equal(p.cacheHits,1);
});

test('LTSTADEXT real browser canvas: net holes, translucent roof, exact sign ink at T1/T3',async()=>{
  // A missing feature on BASE fails here before launching any GPU helper.
  assert.ok(stadium.suppress.names.includes('dl_svd_cong'),'K1 gate refinement required before raster gate');
  const {rasterAudit}=await import('../tools/qa/ltstadext/run.mjs');
  const result=await rasterAudit(ROOT);
  assert.equal(result.backend,'swiftshader');assert.match(result.gpu,/SwiftShader/i);
  assert.deepEqual(result.pageErrors,[]);
  assert.ok(result.texts.includes('S\u00e2n v\u1eadn \u0111\u1ed9ng L\u1ea1ch Tray'));assert.ok(result.texts.includes('L\u1ea0CH TRAY'));
  assert.equal(result.palette.letters.length,8);assert.ok(result.palette.letters.every(c=>c.ink>0));
  assert.ok(result.palette.redPink>=.90&&result.palette.greenBlue<=.01);
  assert.ok(result.glyphProjectedPixels.every(n=>n>=8),'every official letter projects at least eight pixels high in V6');
  assert.equal(result.mutationGlyphCount,7,'a deleted official letter fails the eight-letter raster oracle');
  for(const scene of result.scenes){assert.equal(scene.actualTier,scene.tier);assert.equal(scene.counts.calls,5,'actual WebGL calls include both transparent sides');assert.equal(scene.counts.triangles,scene.tier===1?3577:14899);assert.ok(scene.singlePass.every(m=>m.source&&m.hydrated),'single-pass state survives worker material hydration');assert.equal(scene.v3DrawOrder.at(-1),'lmp_svd_lachtray_stadium_rail','net/atlas is the last transparent draw at frozen V3');assert.ok(scene.v3DrawOrder.indexOf('lmp_svd_lachtray_flat')<scene.v3DrawOrder.length-1);}
  for(const row of result.rows){
    assert.ok(row.netHoles>=.60,'real alpha-cutout area');assert.ok(row.dugoutAlpha>0&&row.dugoutAlpha<1);
    assert.ok(row.signInk>1000,'real official sign raster');assert.ok(row.width<=(row.tier===1?1024:2048));
    assert.equal(row.netDepthWrite,false);assert.ok(row.emissiveIntensity<=.6);assert.ok(row.emissionPixels>0);assert.equal(row.emissionOutside,0,'no emission outside soffit atlas region');
  }
  console.log('LTSTADEXT_RASTER '+JSON.stringify(result));
});

test('LTSTADEXTG2 frozen V1 has unoccluded projected sign ink and four visible photo ties in the real world',{timeout:900000},async()=>{
  const {gateVisibilityAudit}=await import('../tools/qa/ltstadext/run.mjs');
  const {checkGateSignVisibility}=await import('../tools/qa/ltstadext/visibility.mjs');
  const native=process.platform==='darwin';
  let rows;
  if(native){
    // Mac jobs may also enter through the selector: launch every real-GPU
    // browser through the required CLI lease, even without an outer wrapper.
    const r=spawnSync(process.execPath,['tools/qa/gpulock.mjs','run','--',process.execPath,'tools/qa/ltstadext/run.mjs','--gate','--gpu','--root',ROOT],
      {cwd:new URL('../',import.meta.url),env:process.env,encoding:'utf8',timeout:880000,maxBuffer:8<<20});
    assert.equal(r.status,0,r.stdout+'\n'+r.stderr);
    const line=r.stdout.split('\n').find(s=>s.startsWith('LTSTADEXTG2_GATE '));assert.ok(line,'native audit result');
    rows=JSON.parse(line.slice('LTSTADEXTG2_GATE '.length));
  }else rows=await gateVisibilityAudit(ROOT,{native});
  for(const row of rows){
    assert.equal(row.actualTier,row.tier);
    assert.equal(row.backend,native?'native':'swiftshader');
    checkGateSignVisibility(row.visible);
    assert.ok(row.visible.visibleTieCount>=4,'four independently visible metre/photo ties at frozen V1: '+JSON.stringify(row.visible));
    assert.throws(()=>checkGateSignVisibility(row.blocked),/unoccluded projected sign ink/,'an opaque foreground blocker must fail even with the unchanged panel/arch ratio');
    assert.equal(row.blocked.visibleTieCount,0,'an opaque transparent-bucket blocker must hide every tie even with depthWrite=false');
    assert.throws(()=>checkGateSignVisibility(row.erased),/unoccluded projected sign ink/,'a blank nameplate cannot pass');
    assert.equal(row.erased.projectedInk,0);
    checkGateSignVisibility(row.restored);
    assert.equal(row.atlasUnchanged,true,'the checker must preserve the live worker atlas');
  }
  console.log('LTSTADEXTG2_GATE '+JSON.stringify(rows));
});

test('LTSTADEXT real module worker and cold/warm IndexedDB publish identical T1/T3 atlases and geometry',async()=>{
  assert.ok(stadium.suppress.names.includes('dl_svd_cong'),'K1 new gate required before real worker/cache gate');
  const {workerAudit}=await import('../tools/qa/ltstadext/run.mjs');
  const rows=await workerAudit(ROOT);
  for(const row of rows){
    assert.equal(row.fallback,false);assert.equal(row.error,null);assert.equal(row.backend,'swiftshader');assert.match(row.gpu,/SwiftShader/i);
    assert.deepEqual(row.pageErrors,[]);assert.deepEqual(row.railState,{depthWrite:false,forceSinglePass:true,emissiveIntensity:.55});
    assert.equal(row.built.cacheHit,row.cache==='warm');
    assert.deepEqual(row.built.removed,{masses:0,solids:0,colliders:10,objects:3});
    assert.equal(row.counts.calls,5);assert.equal(row.counts.triangles,row.tier===1?3577:14899);
    assert.equal(row.terraces,4);assert.equal(row.seats,810);assert.equal(row.solids,12);assert.equal(row.retained,true);
    assert.ok(row.built.exterior.parts.every(p=>p.ranges.length>0),'published geometry comes from full worker build');
    assert.equal(row.camSlabs.length,1);
  }
  for(const tier of [1,3])assert.deepEqual(rows.find(r=>r.tier===tier&&r.cache==='warm').atlases,rows.find(r=>r.tier===tier&&r.cache==='cold').atlases,'actual cached pixels match at T'+tier);
  console.log('LTSTADEXT_WORKER '+JSON.stringify(rows.map(r=>({tier:r.tier,cache:r.cache,hit:r.built.cacheHit,tris:r.counts.triangles,calls:r.counts.calls}))));
});
