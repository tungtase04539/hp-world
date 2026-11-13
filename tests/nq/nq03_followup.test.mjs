await import('../net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {readFileSync}=await import('node:fs');
const THREE=await import('three');
const {buildCell}=await import('../../js/nq/rooms/truyen_thong.js');

// NQ03FU changes evidence, not the atlas API. Keep the missing-evidence failure
// reproducible in CI without requiring this Mac's PNG directory or a GPU.
function evidence() {
  const report=readFileSync(new URL('../../docs/NQ03_REPORT.md',import.meta.url),'utf8');
  const block=/```nq03fu-evidence\n([\s\S]*?)\n```/.exec(report);
  assert.ok(block,'NQ03FU evidence must retain the measured Metal frames and explicit regression results');
  return {report,data:JSON.parse(block[1])};
}

test('NQ03FU evidence retains first-room-frame Metal counters and Vietnamese font admission',()=>{
  const {data}=evidence();
  assert.equal(data.base,'1aa0c2629f1b0c727f3f810a8ad5045aa57296ac');
  assert.deepEqual(data.metal.map(row=>row.tier),[1,3]);
  for(const row of data.metal) {
    assert.match(row.gpu,/Apple.*Metal|Metal.*Apple/);
    assert.equal(row.roomFrame,1);
    assert.equal(row.consoleErrors,0);
    assert.ok(row.lumaStddev>=4);
    assert.deepEqual(row.fontWeights,[400,600]);
    assert.equal(row.glyphCoverage,'U+1EA0-1EF9');
    assert.equal(row.fontLoadedBeforeBuild,true);
    const built=buildCell({tier:row.tier});
    try {assert.deepEqual({calls:row.calls,triangles:row.triangles},built.stats());}
    finally {built.dispose();}
    for(const field of ['roomPng','panel01Crop2x','pendingPanel11Crop2x','standsMinusZPng'])assert.match(row[field],new RegExp('^metal-t'+row.tier+'-.+\\.png$'));
  }
  assert.deepEqual(data.westPanelsReviewed,['panel_07','panel_08','panel_09','panel_10','panel_11','panel_12']);
  assert.equal(data.phoneWidth,390);
  assert.equal(data.standTextReviewed,true);
});

test('NQ03FU reading points hit the text face before the wooden stand',()=>{
  const built=buildCell({tier:1});
  try {
    built.group.updateMatrixWorld(true);
    for(const [tile,pointId]of [['names','view_names'],['sources','view_sources'],['dedication',null]]) {
      const rect=built.cell.rects.find(r=>r.o?.tile===tile);
      const point=pointId?built.cell.pointsOut.find(p=>p.id===pointId):{x:rect.x+rect.w/2,z:rect.z-.6};
      const origin=new THREE.Vector3(point.x,1.65,point.z),target=new THREE.Vector3(rect.x+rect.w/2,1.65,rect.z+.02);
      const ray=new THREE.Raycaster(origin,target.clone().sub(origin).normalize());
      const first=ray.intersectObject(built.group,true)[0];
      assert.equal(first?.object.name,'nq_exhibit_surfaces',tile+' is drawn on the reachable -z face');
      assert.ok(first.face.normal.dot(ray.ray.direction)<0,tile+' faces its reader');
      assert.ok(Math.abs(first.point.z-target.z)<1e-5,tile+' is in front of the wood');
    }
  }finally{built.dispose();}
});

test('NQ03FU evidence records every explicit regression gate and a selector result',()=>{
  const {report,data}=evidence();
  const required=[
    'tests/v2/g23_client.test.mjs','tests/v2/g23_places.test.mjs',
    'tests/i18n/nx131_js_scan.test.mjs','tests/pages/czp1_source_context.test.mjs',
    'tests/rel1_worker_imports.test.mjs','tests/a11_lm_budget.test.mjs','tests/e10_hermetic_census.test.mjs',
    'tests/nx225_hermetic_census.test.mjs','tests/asset1_brand_grep.test.mjs','tests/net/interior_scene.test.mjs',
    'tools/check_i18n_content.mjs --ci'
  ];
  for(const file of required)assert.ok(data.regressions.some(row=>row.file===file&&row.exit===0),file+' has a passing recorded exit');
  assert.ok(data.regressions.filter(row=>row.file.startsWith('tests/nq/')).length>=13);
  assert.match(data.selectorPreflight,/^TEST_SELECT_INFO base=1aa0c2629f1b0c727f3f810a8ad5045aa57296ac changed=\d+ selected=\d+\/\d+ full=no /);
  assert.ok(data.selectorFailures.every(row=>['inherited','base/env'].includes(row.classification)));
  assert.equal(data.fullSuiteRun,false);
  assert.match(report,/^## NQ03 \(2026-11-13\)$/m);
  assert.match(report.trim().split('\n').at(-1),/^STATUS: (?:GO|NO-GO: .+)$/);
});
