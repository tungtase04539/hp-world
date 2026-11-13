await import('../net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {readFileSync}=await import('node:fs');
const THREE=await import('three');
const {buildCell}=await import('../../js/nq/rooms/truyen_thong.js');
const {contentTable,isUiText,uiPlain}=await import('../../js/shared/ui_text.js');
const fixture=file=>JSON.parse(readFileSync(new URL('./fixtures/nq03/'+file+'.json',import.meta.url),'utf8'));
const history=contentTable(fixture('history'),'content/nq/history.json');
const plaques=contentTable(fixture('plaques'),'content/nq/plaques.json');
const panelIds=Array.from({length:12},(_,i)=>'panel_'+String(i+1).padStart(2,'0'));
const years=[2010,2011,2012,2013,2014,2015,2016,2017,2018,2019,2020,2023];

// Check the recorded evidence against a populated room, without a GPU or access
// to this Mac's PNG directory. Fixture tables retain the production provenance.
function assertRoomContent(built) {
  assert.equal(built.cell.id,'nq_truyen_thong');
  const stands=built.cell.rects.filter(rect=>rect.prop==='reading_stand');
  assert.equal(stands.length,3);
  assert.deepEqual(stands.map(rect=>rect.id).sort(),['dedication_slot','names_slot','sources_slot']);
  assert.deepEqual(stands.map(rect=>rect.o.tile).sort(),['dedication','names','sources']);
  assert.deepEqual(built.cell.rects.filter(rect=>/^panel_\d\d$/.test(rect.id)).map(rect=>rect.id),panelIds);
  assert.deepEqual(built.cell.pointsOut.filter(point=>point.act==='view_exhibit').map(point=>point.o.panel),panelIds);
  const entries=panelIds.flatMap((panel,i)=>{
    const list=built.entriesFor('view_'+String(i+1).padStart(2,'0'));
    assert.equal(list.length,1,panel+' exposes one fixture entry');
    return list;
  });
  assert.equal(entries.length,12);
  assert.equal(new Set(entries.map(entry=>entry.id)).size,12);
  assert.deepEqual(entries.map(entry=>entry.year),years);
  assert.ok(entries.every(entry=>isUiText(entry.text)&&isUiText(entry.sourceLine)));
  assert.deepEqual(entries.filter(entry=>entry.pending).map(entry=>entry.year),[2020]);
}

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
    const built=buildCell({tier:row.tier,history,plaques});
    try {
      assertRoomContent(built);
      assert.deepEqual({calls:row.calls,triangles:row.triangles},built.stats());
    }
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
  const built=buildCell({tier:1,history,plaques});
  try {
    assertRoomContent(built);
    built.setHistory(history,plaques);
    assertRoomContent(built);
    assert.deepEqual(built.stats(),{calls:9,triangles:1390});
  }finally{built.dispose();}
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

test('NQ03FUFU pending panel keeps standard body type and its complete source footer',()=>{
  // Font-dependent advance widths exercise fitting, unlike register's fixed
  // 14 px stub. Actual Be Vietnam Pro rasterisation is checked in Metal evidence.
  const previous=document.createElement;
  let calls=[];
  document.createElement=name=>{
    assert.equal(name,'canvas');
    const canvas={width:0,height:0};
    const ctx=new Proxy({
      canvas,
      measureText(value){return {width:[...value].length*parseFloat(this.font.slice(4))*.55};},
      fillText(text,x,y,maxWidth){calls.push({text,x,y,maxWidth,font:this.font,fill:this.fillStyle});}
    },{
      get(target,key){if(key in target)return target[key];return ()=>{};},
      set(target,key,value){target[key]=value;return true;}
    });
    canvas.getContext=()=>ctx;
    return canvas;
  };
  try {
    for(const tier of [0,1,2,3])for(const lang of ['vi','en']) {
      calls=[];
      const built=buildCell({tier,history,plaques,lang});
      try {
        const tile=tier<2?256:512,standard=tile*.075;
        for(const index of [6,7,8,9,10,11]) {
          const x=index%4*tile,y=Math.floor(index/4)*tile;
          const local=calls.filter(call=>call.x>=x&&call.x<x+tile&&call.y>=y&&call.y<y+tile);
          const body=local.filter(call=>call.fill==='#293b3d'&&call.font.startsWith('400 '));
          assert.ok(body.length>0);
          assert.ok(body.every(call=>Math.abs(parseFloat(call.font.slice(4))-standard)<1e-8),JSON.stringify({tier,lang,panel:panelIds[index],body}));
          if(index===10) {
            const footer=local.filter(call=>call.fill==='#2f4643');
            const text=footer.map(call=>call.text).join(''),entry=built.entriesFor('view_11')[0];
            assert.ok(text.includes(plaques.labels.pending[lang]),'complete pending label stays in the source footer');
            assert.ok(text.includes(uiPlain(entry.sourceLine)),'source stays complete');
            assert.ok(footer.every(call=>parseFloat(call.font.slice(4))<standard));
            assert.equal(entry.pending,true);
          }
          assert.ok(local.every(call=>call.maxWidth===undefined),'text is never squeezed');
        }
      }finally{built.dispose();}
    }
  }finally{document.createElement=previous;}
});
