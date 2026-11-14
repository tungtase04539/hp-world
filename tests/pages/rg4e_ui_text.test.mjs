await import('../net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {gate,owned}=await import('./fixtures/rg4e/gate.mjs');
const results=gate();
test('RG4e listed sinks prove their text',()=>{
 const refused=owned.flatMap(p=>results[p]).filter(e=>e.includes('source-context:')&&!/js\/v2\/street_events\.js:\d+:\d+: source-context: Unresolved scalar conversion$/.test(e));
 assert.deepEqual(refused, [], 'RG4e unproven sinks: ' + JSON.stringify(refused));
});

const fs=await import('node:fs');
const path=await import('node:path');
const {fileURLToPath}=await import('node:url');
const {spawnSync}=await import('node:child_process');
const {runInNewContext}=await import('node:vm');
const {read,root}=await import('./fixtures/rg4e/gate.mjs');
const {capture,recording}=await import('./fixtures/rg4e/oplog.mjs');
const {BRAND_WATCH}=await import('../../js/brands.js');
const {contentTable,contentText,uiUpper,uiPlain,isUiText}=await import('../../js/shared/ui_text.js');
const values=JSON.parse(read('tests/pages/fixtures/rg4e/base_values.json'));
const before=JSON.parse(read('tests/pages/fixtures/rg4e/findings_base.json'));
const oplog=JSON.parse(read('tests/pages/fixtures/rg4e/oplog_base.json'));
const json=p=>JSON.parse(read(p));
const tables=Object.fromEntries(['transit','transit_geo','world_v2','world_copy','events','objects','economy','needs'].map(n=>[n,json('content/v2/'+n+'.json')]));

test('RG4e residuals are exactly RG4a scalars and the two deferred world labels after RG2 approval',()=>{
 const normalize=e=>e.replace(/:\d+:\d+:/,':<row>:');
 // RG2/RG2F approved NƯỚC MÁT and VÉ ĐÒ; the fixture retains their historical warning.
 const expected=before.findings.filter(e=>/Unresolved scalar conversion|js\/world_labels\.js:/.test(e)).map(normalize).sort();
 const actual=Object.values(results).flat().map(normalize).sort();
 assert.deepEqual(actual,expected);
 assert.equal(results['js/v2/street_events.js'].length,2);
 assert.equal(results['js/world_labels.js'].length,2);
 assert.deepEqual(results['js/shopsigns.js'],[],'The source catalogue remains strict-checked');
});

test('RG4e canvas operations and style state equal the detached base capture',async()=>{
 const actual=await capture(root);
 assert.deepEqual(actual.cases,oplog.cases);
 assert.equal(Object.keys(actual.cases).length,18);
});

test('RG4e content JSON contains exactly the original NFC banner lines and sorted catalogue words',async()=>{
 assert.deepEqual(json('content/v2/ui/opera_banners.json'),values.opera);
 const words=json('content/v2/ui/shop_sign_words.json').words;
 const {SHOP_SIGNS}=await import('../../js/shopsigns.js');
 assert.deepEqual(words,values.words);
 assert.deepEqual(words,[...new Set(SHOP_SIGNS.map(row=>row[3]))].sort());
 assert.equal(words.length,95);assert.equal(SHOP_SIGNS.length,1154);
 for(const s of [...words,...values.opera.left,...values.opera.right])assert.equal(s,s.normalize('NFC'));
 const {scanContentPairs}=await import('../../tools/check_i18n_content.mjs');
 for(const file of ['content/v2/ui/opera_banners.json','content/v2/ui/shop_sign_words.json'])assert.deepEqual(scanContentPairs(json(file),{file}),[]);
});

test('RG4e canonical stop names, route coverage and locale uppercase preserve base values',async()=>{
 const {VEHICLE_KIT_DATA}=await import('../../js/v2/vehicle_kit_data.js');
 assert.deepEqual(tables.transit.positions.map(({id,name,routes})=>({id,name,...(routes?{routes}:{})})),values.stops);
 assert.deepEqual(tables.transit_geo.routes.map(({id,name})=>({id,name})),values.routes);
 assert.deepEqual(tables.transit_geo.routes.map(r=>r.id).sort(),Object.keys(VEHICLE_KIT_DATA.liveries.bus.routeBand).sort());
 const ids=new Set(tables.transit.routes.map(r=>r.id));
 for(const stop of tables.transit.positions.filter(p=>p.kind==='bus_stop')){
  assert.ok(stop.name.vi.trim());assert.ok(stop.name.en.trim());
  assert.ok(stop.routes.length);
  for(const id of stop.routes)assert.ok(ids.has(id));
 }
 const geo=contentTable(tables.transit_geo,'content/v2/transit_geo.json');
 for(const [i,route]of geo.routes.entries())assert.equal(uiPlain(uiUpper(contentText(geo,['routes',i,'name'],'vi'))),route.name.vi.normalize('NFC').trim().toUpperCase());
});

test('RG4e absent canonical map names are omitted and counted',async()=>{
 const {createTransitLayers}=await import('../../js/v2/transit.js');
 const t=structuredClone(tables),stop=t.transit.positions.find(p=>p.kind==='bus_stop'),pier=t.transit.positions.find(p=>p.kind==='ferry_pier');
 const ids=[stop.id,pier.id];
 for(const route of t.transit.routes)route.stops=route.stops.map(id=>id===stop.id?'unregistered-stop':id);
 stop.id='unregistered-stop';pier.id='unregistered-pier';
 t.transit.positions=[stop,pier];
 const layers=createTransitLayers(t),r=recording(),draw={ctx:r.canvas().getContext('2d'),width:1800,height:1400,project:(x,z)=>[900+x/5,700+z/5],large:true};
 layers.bus.draw(draw);layers.ferry.draw(draw);
 assert.equal(layers.stats.unknownNames,2);
 const drawn=r.ops.filter(o=>o.call==='fillText').map(o=>o.args[0]);
 for(const id of ids)assert.ok(!drawn.includes(tables.transit.positions.find(p=>p.id===id).name.vi));
});

test('RG4e bus destinations use canonical names, reject unknown text and retain default indices',async()=>{
 const {buildBusGeometry}=await import('../../js/v2/vehicle_kit_transit.js');
 const r=recording({omitEmpty:false}),bus=buildBusGeometry({profile:'T1',route:'01'}),name=tables.transit_geo.routes[0].name.vi;
 const display=bus.userData.resources.createDisplay({doc:r.doc,destination:name.normalize('NFD')+'  '});
 display.update();display.update({routeNumber:'03'});display.update();
 const drawn=r.ops.filter(o=>o.call==='fillText').map(o=>o.args[0]);
 assert.ok(drawn.includes(name.toUpperCase()));assert.equal(drawn.at(-1),'03');
 assert.throws(()=>display.update({destination:'unregistered destination'}),TypeError);
 assert.throws(()=>display.update({destination:null}),TypeError);
 display.update({destination:''});
 assert.ok(!r.ops.some(o=>o.call==='fillText'&&o.args[0]===''));
 display.dispose();bus.dispose();
});

test('RG4e every event lead/title and object title has a plain-free marker reference in both languages',async()=>{
 const {eventLabelRef,eventPresentation}=await import('../../js/v2/street_events.js');
 const {objectLabel,objectLabelRef}=await import('../../js/v2/world_objects.js');
 const {setLang}=await import('../../js/i18n.js');
 const {GAME_DAY_S,V2_CLOCK_EPOCH_MS}=await import('../../js/shared/v2/clock.js');
 const registered={copy:contentTable(tables.world_copy,'content/v2/world_copy.json'),events:contentTable(tables.events,'content/v2/events.json'),objects:contentTable(tables.objects,'content/v2/objects.json')};
 const resolve=ref=>uiPlain(contentText(registered[ref.table],ref.key,lng));
 let lng='vi';
 try{for(lng of ['vi','en']){
  setLang(lng);
  for(const type of tables.events.rows)for(let i=0;i<40;i++)for(const copy of [true,false]){
   const t=copy?tables:{...tables,world_copy:{...tables.world_copy,variants:[]}};
   const event={id:'event-'+i,type:type.id,zone:tables.transit_geo.zones[0].id,endHour:12},now=V2_CLOCK_EPOCH_MS+10*GAME_DAY_S/24*1000;
   const ref=eventLabelRef(t,event),text=resolve(ref);
   assert.equal(text,eventPresentation(t,event,now).lead);assert.doesNotMatch(text,/[{}]/);
   assert.equal(isUiText(ref),false);assert.ok(!Object.hasOwn(ref,'label'));
  }
  for(const type of tables.events.rows){
   const t={...tables,world_copy:{...tables.world_copy,variants:[]},events:{...tables.events,variants:[]}};
   const ref=eventLabelRef(t,{id:'fallback',type:type.id});
   assert.equal(resolve(ref),type.title[lng]);assert.doesNotMatch(type.title[lng],/[{}]/);
  }
  for(const row of tables.objects.rows){const ref=objectLabelRef(tables,row.id);assert.equal(resolve(ref),objectLabel(tables,row.id));assert.doesNotMatch(resolve(ref),/[{}]/);}
 }}finally{setLang('vi');}
});

test('RG4e actual event layer carries only reference keys to the painter',async()=>{
 const {startStreetEvents}=await import('../../js/v2/street_events.js');
 const {zoneEventsForDay}=await import('../../js/shared/v2/events.js');
 const {V2_CLOCK_EPOCH_MS,GAME_DAY_S}=await import('../../js/shared/v2/clock.js');
 const event=zoneEventsForDay(tables.events,'K1',0,'v2-street-events')[0],now=V2_CLOCK_EPOCH_MS+(event.startHour+.25)*GAME_DAY_S/24*1000;
 const layers=new Map(),r=recording(),ctx={tables,tier:3,nowMs:()=>now,player:{pos:()=>({x:0,z:0})},uiState:()=>({minigame:true}),map:{registerLayer:(key,layer)=>layers.set(key,layer)},icons:{},notify(){}};
 const controller=startStreetEvents(ctx,{document:null,hooks:{on:()=>()=>{}},realNow:()=>0});
 try{
  let i=0;const markers=layers.get('v2events').draw({ctx:r.canvas().getContext('2d'),width:2000,height:1000,large:true,project:()=>[80+(i++)*100,100]});
  assert.ok(markers.length);
  for(const marker of markers){assert.ok(marker.labelRef);assert.ok(!Object.hasOwn(marker,'label'));assert.deepEqual(structuredClone(marker.labelRef),marker.labelRef);}
 }finally{controller.dispose();}
});

test('RG4e shop catalogue indices survive worker cloning and unknown words are skipped',async()=>{
 const {prepareShopSigns,createSignPainter,signAtlasLayout}=await import('../../js/shopsign_atlas.js');
 const {SHOP_SIGNS}=await import('../../js/shopsigns.js');
 const {scanBrandText}=await import('../../tools/ci_brand_grep.mjs');
 const rows=[SHOP_SIGNS[0],[0,0,0,'unregistered display words']];
 const signs=prepareShopSigns(rows,null,()=>null,()=>true,()=>0);
 assert.equal(signs.length,1);assert.equal(signs.stats.unknownWords,1);assert.equal(signs[0].word,values.words.indexOf(SHOP_SIGNS[0][3]));
 const cloned=structuredClone(signs),r=recording(),paint=createSignPainter(signAtlasLayout(1),cloned,r.canvas());
 paint(0);assert.deepEqual(r.ops.filter(o=>o.call==='fillText').map(o=>o.args[0]),[SHOP_SIGNS[0][3]]);
 const token=BRAND_WATCH.find(t=>/^[A-Z]{4,}$/.test(t));assert.ok(token);
 assert.equal(prepareShopSigns([[0,0,0,token]],null,()=>null,()=>true,()=>0).length,0);
 assert.ok(scanBrandText('js/use.js','ctx.fillText('+JSON.stringify(token)+',0,0);').hits.length);
});

test('RG4e each new content JSON rejects a runtime-selected deny token through the brand CLI',t=>{
 const token=BRAND_WATCH.find(t=>/^[A-Z]{4,}$/.test(t));assert.ok(token);
 const fixtures=fileURLToPath(new URL('./fixtures/rg4e/',import.meta.url));
 for(const [file,owner,key]of [['content/v2/ui/opera_banners.json','js/opera_banners.js','left'],['content/v2/ui/shop_sign_words.json','js/shopsign_atlas.js','words']]){
  const tmp=fs.mkdtempSync(path.join(fixtures,'.tmp-'));
  t.after(()=>fs.rmSync(tmp,{recursive:true,force:true}));
  fs.mkdirSync(path.dirname(path.join(tmp,owner)),{recursive:true});fs.writeFileSync(path.join(tmp,owner),read(owner));
  fs.mkdirSync(path.dirname(path.join(tmp,file)),{recursive:true});const data=json(file);fs.writeFileSync(path.join(tmp,file),JSON.stringify(data));
  const run=()=>spawnSync(process.execPath,['tools/ci_brand_grep.mjs','--root',tmp],{cwd:root,encoding:'utf8',timeout:30000});
  const clean=run();assert.ifError(clean.error);assert.equal(clean.status,0,clean.stdout+clean.stderr);
  data[key][0]=token;fs.writeFileSync(path.join(tmp,file),JSON.stringify(data));
  const bad=run();assert.ifError(bad.error);assert.equal(bad.status,1);assert.ok(bad.stderr.includes(file+'#/'));assert.ok(bad.stderr.includes(token));
 }
});

test('RG4e life literal glyph snapshot and font-load sample remain identical to the engine and base',async()=>{
 const source=read('js/life.js'),{GLYPHS}=await import('../../js/shared/xiangqi.js');
 const glyphs=runInNewContext(source.match(/const GLYPHS = (Object\.freeze\([^;]+\));/)[1]);
 const keys=runInNewContext(source.match(/const GLYPH_KEYS = (Object\.freeze\([^;]+\));/)[1]);
 assert.deepEqual(JSON.parse(JSON.stringify(glyphs)),GLYPHS);assert.deepEqual(GLYPHS,values.glyphs);
 assert.deepEqual([...keys],values.glyphKeys);
 assert.equal(keys.map(k=>glyphs[k]).join(''),values.fontSample);
 assert.ok(Object.isFrozen(glyphs));assert.ok(Object.isFrozen(keys));
 assert.match(source,/initialBoard as initialPosition/);assert.doesNotMatch(source,/initialBoard\(\)/);
 assert.ok(source.includes("document.fonts.load('900 56px \"Noto Serif TC Chess\"',keys.map(k=>GLYPHS[k]).join(''))"));
});
