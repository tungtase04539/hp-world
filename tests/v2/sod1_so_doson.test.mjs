await import('../net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');

test('SOD1 variant module exists',async()=>{
 const m = await import('../../js/shared/v2/so16/doson_variant.js').catch(e => e.code === 'ERR_MODULE_NOT_FOUND' ? {} : Promise.reject(e));
 assert.equal(typeof m.applySoDoson, 'function', 'SOD1 applySoDoson missing');
});

const {readFile,readdir}=await import('node:fs/promises');
const {spawnSync}=await import('node:child_process');
const root=new URL('../../',import.meta.url);
const read=async path=>JSON.parse(await readFile(new URL(path,root),'utf8'));
const fixture=name=>read('tests/v2/fixtures/sod1/'+name+'.json');
const prefix='so.landmarks.',opera=prefix+'passport_opera',quanhoa=prefix+'passport_quanhoa',tour=prefix+'tour_quanhoa';
const ds=['doson','hondau','baodai','tuonglong'].map(s=>prefix+'lm_'+s);
const content=async variant=>(await import('../../js/v2/so_http.js')).loadSoContent({fetchJson:read,...(variant?{variant}:{} )});
const getInputs=async()=>{
 const names=['rows','overlay','missions_src','kites_extra','art','layout','frames','rewards'];
 const d=Object.fromEntries(await Promise.all(names.map(async n=>[n,await read('content/v2/so16/'+n+'.json')])));
 return {index:await read('content/v2/so_index.json'),rows16:d.rows,overlay:d.overlay,missions:d.missions_src,kites:d.kites_extra,art:{...d.art,layout:d.layout,frames:d.frames,rewards:d.rewards}};
};
const variantModule=()=>import('../../js/shared/v2/so16/doson_variant.js');
const freeze=v=>{if(v&&typeof v==='object'){Object.values(v).forEach(freeze);Object.freeze(v);}return v;};
const memoryStorage=initial=>{
 const values=new Map(initial===undefined?[]:[['hp3d.v2.so.v1',JSON.stringify(initial)]]);
 return {getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v)};
};
const stored=state=>({version:1,accounts:{solo:{...structuredClone(state),receipts:{},photoClaims:{}}}});

test('SOD1 composes 364 frozen rows, 27 landmark keys, three hidden and four open DS vistas',async()=>{
 const {catalog:c}=await content('doson'),{soProgress}=await import('../../js/shared/v2/so.js');
 assert.equal(c.rows.length,364);assert.equal(Object.keys(c.byId).length,364);
 assert.deepEqual(c.variant,{id:'doson',rows:364});assert.ok(Object.isFrozen(c)&&Object.isFrozen(c.byId[opera].aliases));
 assert.equal(new Set(c.rows.filter(r=>r.page==='landmarks'&&r.countsTowardProgress!==false).map(r=>r.progressKey)).size,27);
 assert.equal(soProgress(await fixture('none'),c).overall.total,281);
 assert.deepEqual(c.rows.filter(r=>r.hidden).map(r=>r.id).sort(),[quanhoa,tour,prefix+'lm_catba'].sort());
 assert.equal(c.byId[prefix+'lm_catba'].countsTowardProgress,false);
 for(const id of ds){const row=c.byId[id];assert.equal(row.zone,'DS');assert.equal(row.waiting,false);assert.equal(row.hidden,undefined);assert.equal(row.art.kind,'vista');assert.ok(row.art.tile&&row.art.plate);assert.equal(c.places[id].visitRadiusM,18);}
 for(const id of [quanhoa,tour]){assert.equal(c.byId[id].progressKey,opera);assert.equal(c.byId[id].countsTowardProgress,true);assert.deepEqual(c.places[id],(await content()).catalog.places[id]);}
 assert.deepEqual(c.byId[opera].aliases,[quanhoa,tour]);
 const zones=await read('content/v2/zones_ext.json').catch(e=>e.code==='ENOENT'?null:Promise.reject(e));
 if(zones?.zones?.some(z=>z.id==='DS'))assert.deepEqual(c.zoneLabels.DS,zones.zones.find(z=>z.id==='DS').name);
 const off=await content();assert.deepEqual(c.places[ds[0]],{...off.catalog.places[ds[0]],zone:'DS',waiting:false});
 assert.deepEqual([c.places[ds[1]].x,c.places[ds[1]].z],[12891,19586]);
 assert.deepEqual([c.places[ds[2]].x,c.places[ds[2]].z],[11601,18790]);
 assert.deepEqual([c.places[ds[3]].x,c.places[ds[3]].z],[9206,15833]);
 const {groundHeightNoDeck}=await import('../../js/terrain.js');
 for(const [id,h]of [[ds[1],22.7],[ds[2],14.581],[ds[3],37.14]]){const p=c.places[id];assert.equal(p.y,Number((groundHeightNoDeck(p.x,p.z)+h/2).toFixed(3)));}
});

test('SOD1 pure projection never mutates inputs and rejects malformed schemas and catalog variants',async()=>{
 const {applySoDoson}=await variantModule(),{buildSoCatalog}=await import('../../js/shared/v2/so16/catalog.js');
 const inputs=freeze(await getInputs()),v=freeze(await read('content/v2/so16/doson_variant.json')),before=JSON.stringify({inputs,v});
 const projected=applySoDoson(inputs,v);assert.equal(projected.ok,undefined);assert.ok(Object.isFrozen(projected.rows16.rows));assert.equal(JSON.stringify({inputs,v}),before);
 assert.equal(buildSoCatalog(projected).rows.length,364);
 for(const key of ['format','hide','fold','overlay','open','rows','places','art','briefs','rewards','zoneLabels']){
  const bad=structuredClone(v);delete bad[key];assert.equal(applySoDoson(inputs,bad).code,'invalid_so_variant',key);
 }
 for(const [key,value]of [['rows',[]],['hide',[null]],['places',{[ds[2]]:{}}],['briefs',{[opera]:{vi:'',en:'x'}}],['overlay',{[tour]:{progressKey:'bad'}}]])assert.equal(applySoDoson(inputs,{...v,[key]:value}).code,'invalid_so_variant',key);
 for(const key of ['hide','fold','overlay','open','places','art','briefs','rewards'])assert.equal(applySoDoson(inputs,{...v,[key]:key==='hide'?[]:{}}).code,'invalid_so_variant',key+':empty');
 for(const mutate of [v=>v.rows[0].art={kind:'bad'},v=>v.rows[0].landmarkId='other',v=>v.rewards.so_landmarks_24.metric='other',v=>v.open[ds[0]].extra=true,v=>v.places[ds[1]].ref='other']){
  const bad=structuredClone(v);mutate(bad);assert.equal(applySoDoson(inputs,bad).code,'invalid_so_variant');
 }
 assert.equal(applySoDoson(null,v).code,'invalid_so_variant');
 for(const mutate of [i=>delete i.missions,i=>i.rows16.format='other',i=>delete i.art.layout]){
  const bad=structuredClone(inputs);mutate(bad);assert.equal(applySoDoson(bad,v).code,'invalid_so_variant');
 }
 assert.equal(buildSoCatalog({...inputs,variant:{id:'other',rows:364}}).code,'invalid_so_catalog');
 assert.equal(buildSoCatalog({...inputs,variant:{id:'doson',rows:362}}).code,'invalid_so_catalog');
 assert.equal(buildSoCatalog({...projected,variant:undefined}).code,'invalid_so_catalog_count');
});

test('SOD1 exact query flag matches the optional world flag and rejects lookalikes',async()=>{
 const {soDosonFlag}=await variantModule();
 const truth=['?doson=1','?a=2&doson=1'],falsehood=['','?doson=0','?doson=true','?doson=01'];
 for(const search of truth)assert.equal(soDosonFlag(search),true,search);
 for(const search of falsehood)assert.equal(soDosonFlag(search),false,search);
 const path=new URL(['js','doson_loader.js'].join('/'),root);
 try{await readFile(path);const m=await import(path);for(const search of [...truth,...falsehood])assert.equal(soDosonFlag(search),m.dosonEnabled(search),search);}
 catch(e){if(e.code!=='ENOENT')throw e;}
});

test('SOD1 fold fixtures count once and opera opens from either Quán Hoa alias',async()=>{
 const {catalog}=await content('doson'),{soProgress}=await import('../../js/shared/v2/so.js'),{entryPresentation}=await import('../../js/v2/so_view.js');
 for(const name of ['quanhoa','tour_quanhoa','opera+quanhoa','opera+tour_quanhoa']){
  const state=await fixture(name);assert.equal(soProgress(state,catalog).pages.landmarks.confirmed,1,name);
  assert.equal(entryPresentation(catalog.byId[opera],state,catalog).state,'open',name);
 }
 const state=await fixture('quanhoa');state.entries[opera]={state:'seen_unconfirmed'};
 assert.equal(entryPresentation(catalog.byId[opera],state,catalog).state,'open');
 state.entries[quanhoa].state='seen_unconfirmed';assert.equal(entryPresentation(catalog.byId[opera],state,catalog).state,'pending');
});

test('SOD1 all-24 retains every title/frame and uses the 23-key in-city threshold',async()=>{
 const {catalog:on}=await content('doson'),{catalog:off}=await content(),state=await fixture('all-24');
 const {soProgress}=await import('../../js/shared/v2/so.js'),{soRewards}=await import('../../js/shared/v2/so16/rewards.js');
 const a=soRewards(soProgress(state,off),state,off),b=soRewards(soProgress(state,on),state,on);
 assert.equal(soProgress(state,on).pages.landmarks.confirmed,23);
 for(const key of ['titles','frames'])for(const id of a[key])assert.ok(b[key].includes(id),key+':'+id);
 assert.ok(a.titles.includes('so_landmarks_24')&&b.titles.includes('so_landmarks_24'));
 assert.equal(on.pages.rewards.rules.find(r=>r.id==='so_landmarks_24').threshold,23);
 assert.equal(off.pages.rewards.rules.find(r=>r.id==='so_landmarks_24').threshold,24);
});

test('SOD1 ON→OFF→ON projects baodai DTO without changing stored bytes; OFF writes preserve it',async()=>{
 const {createSoloSo,createStandaloneSoStore}=await import('../../js/v2/solo/so.js'),{validateSoResponse}=await import('../../js/shared/v2/so16/api.js');
 const {catalog:on}=await content('doson'),{catalog:off}=await content(),storage=memoryStorage(stored(await fixture('baodai'))),store=createStandaloneSoStore({storage});
 const bytes=storage.getItem('hp3d.v2.so.v1');
 for(const catalog of [on,off,on]){
  const api=createSoloSo({store,catalog,now:()=>2000,albumStore:{}}),result=await api.state();api.dispose();
  assert.equal(result.ok,true);assert.equal(validateSoResponse('state',result.data,catalog),true);
  assert.equal(result.data.progress.pages.landmarks.confirmed,catalog===on?1:0);
  assert.equal(Object.hasOwn(result.data.entries,ds[2]),catalog===on);
  assert.equal(storage.getItem('hp3d.v2.so.v1'),bytes);
 }
 const p=off.places[quanhoa],api=createSoloSo({store,catalog:off,now:()=>2000,position:()=>p,albumStore:{}});
 const result=await api.command({action:'visit',entryId:quanhoa,requestId:'10000000-0000-4000-8000-000000000001'});assert.equal(result.ok,true);api.dispose();
 assert.deepEqual(JSON.parse(storage.getItem('hp3d.v2.so.v1')).accounts.solo.entries[ds[2]],JSON.parse(bytes).accounts.solo.entries[ds[2]]);
 const again=createSoloSo({store,catalog:on,now:()=>2000,albumStore:{}});assert.equal((await again.state()).data.progress.pages.landmarks.confirmed,2);again.dispose();
});

test('SOD1 cached command DTOs project on replay while stored receipts/entries keep their bytes',async()=>{
 const {createSoloSo,createStandaloneSoStore}=await import('../../js/v2/solo/so.js'),{validateSoResponse}=await import('../../js/shared/v2/so16/api.js');
 const {catalog:on}=await content('doson'),{catalog:off}=await content(),storage=memoryStorage(stored(await fixture('baodai'))),store=createStandaloneSoStore({storage});
 const body={action:'visit',entryId:quanhoa,requestId:'10000000-0000-4000-8000-000000000002'};
 const first=createSoloSo({store,catalog:on,now:()=>2000,position:()=>on.places[quanhoa],albumStore:{}});assert.equal((await first.command(body)).ok,true);first.dispose();
 const bytes=storage.getItem('hp3d.v2.so.v1');
 for(const catalog of [off,on]){
  const api=createSoloSo({store,catalog,now:()=>3000,albumStore:{}}),result=await api.command(body);api.dispose();
  assert.equal(result.ok,true);assert.equal(validateSoResponse('state',result.data,catalog),true);
  assert.equal(result.data.progress.pages.landmarks.confirmed,catalog===on?2:1);
  assert.equal(storage.getItem('hp3d.v2.so.v1'),bytes);
 }
});

async function boot({search='',online=false,loadContent,backend,onTick,position,prepared}={}){
 const old=Object.getOwnPropertyDescriptor(globalThis,'location');Object.defineProperty(globalThis,'location',{value:{search},configurable:true});
 try{
  const {startSo}=await import('../../js/v2/so_boot.js');
  const game={v2:{getV2Enabled:()=>true},net:{online},soOptions:{identity:()=>online?'player':'solo',registry:{registerSolo:()=>true},eventTarget:new EventTarget(),overlay:false,import:false,loadContent,backend,position,content:prepared,setInterval(fn){onTick?.(fn);return 1;},clearInterval(){}}};
  const service=startSo(game);await service.ready;return service;
 }finally{if(old)Object.defineProperty(globalThis,'location',old);else delete globalThis.location;}
}

test('SOD1 boot leaves OFF/online load arguments exact and only solo exact flag opts in',async()=>{
 const off=await content(),calls=[];
 const backend={state:async()=>({ok:true,data:await fixture('none')})};
 for(const [search,online,on]of [['',false,false],['?doson=0',false,false],['?doson=true',false,false],['?doson=01',false,false],['?doson=1',true,false],['?doson=1',false,true],['?a=2&doson=1',false,true]]){
  const service=await boot({search,online,backend,loadContent:async args=>{calls.push(args);return off;}});
  assert.deepEqual(calls.at(-1),on?{signal:service.signal,variant:'doson'}:{signal:service.signal},search+':'+online);service.dispose();
 }
});

test('SOD1 I1 preloaded BASE is projected in solo ON, while OFF/online reuse BASE without loading',async()=>{
 const off=await content(),on=await content('doson'),backend={state:async()=>({ok:true,data:await fixture('none')})};
 for(const [search,online,prepared,want,loads]of [['?doson=1',false,off,on,1],['',false,off,off,0],['?doson=1',true,off,off,0],['?doson=1',false,on,on,0],['',false,on,off,1],['?doson=1',true,on,off,1]]){
  const calls=[],service=await boot({search,online,prepared,backend,loadContent:async args=>{calls.push(args);return want;}});
  try{assert.equal(service.content,want);assert.equal(calls.length,loads);if(loads)assert.deepEqual(calls[0],want===on?{signal:service.signal,variant:'doson'}:{signal:service.signal});}
  finally{service.dispose();}
 }
});

test('SOD1 hidden Quán Hoa place still sends a proximity visit and opens opera',async()=>{
 const on=await content('doson'),{createSoloSo,createStandaloneSoStore}=await import('../../js/v2/solo/so.js');
 const store=createStandaloneSoStore({storage:memoryStorage()}),p=on.catalog.places[quanhoa];
 const backend=createSoloSo({store,catalog:on.catalog,now:()=>2000,position:()=>p,albumStore:{}}),calls=[];
 let tick;const service=await boot({search:'?doson=1',position:()=>p,loadContent:async()=>on,backend:{state:()=>backend.state(),command(body){calls.push(body);return backend.command(body);},dispose:()=>backend.dispose()},onTick:fn=>tick=fn});
 try{tick();await service.whenIdle();assert.equal(calls[0]?.action,'visit');assert.equal(calls[0]?.entryId,quanhoa);assert.equal(service.state.progress.pages.landmarks.confirmed,1);const {entryPresentation}=await import('../../js/v2/so_view.js');assert.equal(entryPresentation(on.catalog.byId[opera],service.state,on.catalog).state,'open');}
 finally{service.dispose();}
});

test('SOD1 OFF and online never import the variant; ON import has a positive control',()=>{
 const script=`import {register} from 'node:module';register('./tests/v2/fixtures/sod1/block_variant.mjs',import.meta.url);const {loadSoContent}=await import('./js/v2/so_http.js');const {readFile}=await import('node:fs/promises');const fetchJson=async p=>{if(p.includes('doson_variant'))throw Error('unexpected variant fetch');return JSON.parse(await readFile(p,'utf8'));};await loadSoContent({fetchJson});const {startSo}=await import('./js/v2/so_boot.js');globalThis.location={search:'?doson=1'};let args;const game={v2:{getV2Enabled:()=>true},net:{online:true},soOptions:{identity:()=> 'online',registry:{registerSolo:()=>true},eventTarget:new EventTarget(),overlay:false,import:false,setInterval:()=>1,clearInterval(){},loadContent:a=>{args=a;return loadSoContent({...a,fetchJson});},backend:{state:async()=>({ok:true,data:{entries:{}}})}}};const service=startSo(game);await service.ready;if(service.status!=='ready'||Object.keys(args).join()!=='signal')throw Error('online variant');service.dispose();let blocked=false;try{await loadSoContent({fetchJson:async p=>JSON.parse(await readFile(p,'utf8')),variant:'doson'});}catch(e){blocked=e.message==='SOD1_FORBIDDEN_VARIANT_IMPORT';}if(!blocked)throw Error('import control did not reject');console.log('SOD1_LAZY_IMPORT_PASS');`;
 const r=spawnSync(process.execPath,['--import','./tests/net/register.mjs','--input-type=module','-e',script],{cwd:root,encoding:'utf8',timeout:30000});
 assert.equal(r.error,undefined);assert.equal(r.status,0,r.stdout+r.stderr);assert.match(r.stdout,/SOD1_LAZY_IMPORT_PASS/);
});

test('SOD1 JS has no static variant imports or world loader dependencies',async()=>{
 async function walk(dir){let paths=[];for(const e of await readdir(new URL(dir,root),{withFileTypes:true})){const p=dir+e.name;if(e.isDirectory())paths.push(...await walk(p+'/'));else if(p.endsWith('.js'))paths.push(p);}return paths;}
 for(const path of await walk('js/')){const source=await readFile(new URL(path,root),'utf8');assert.doesNotMatch(source,/(?:\bimport\s+(?!\s*\()[^;]*?\bfrom|\bexport\s+[^;]*?\bfrom)\s*['"][^'"]*doson_variant\.js['"]/,path);}
 const source=await readFile(new URL('js/shared/v2/so16/doson_variant.js',root),'utf8');
 assert.deepEqual([...source.matchAll(/\bfrom\s*['"]([^'"]+)['"]/g)].map(m=>m[1]),['../econ.js']);
 for(const path of ['js/shared/v2/so16/doson_variant.js','js/v2/so_boot.js','js/v2/so_http.js'])assert.doesNotMatch(await readFile(new URL(path,root),'utf8'),/['"][^'"\n]*\/(?:doson|doson_loader)\.js['"]/);
});

test('SOD1 authored briefs match the task exactly in NFC and all four SVGs are safe D6 vistas',async()=>{
 const v=await read('content/v2/so16/doson_variant.json');
 const expected={
  [ds[2]]:{vi:'Biệt thự hai tầng thời Pháp trên đồi Vung, hàng vòm mặt biển nhìn ra bãi Khu 2. Lên sân đá trước nhà để ghi dấu.',en:'A two-storey French-era villa on Vung hill; its arched sea front looks over the Khu 2 beach. Reach the stone terrace to log it.'},
  [ds[3]]:{vi:'Tháp chín tầng cao khoảng 37 m, dựng lại trên nền ngôi tháp có từ thời Lý và khánh thành năm 2017.',en:'A nine-storey tower about 37 m tall, rebuilt on the site of a Lý-dynasty tower and opened in 2017.'},
  [opera]:{vi:'Mục này gồm quảng trường Nhà hát và dãy ki-ốt hoa Quán Hoa; ghé một trong hai nơi đều được tính.',en:'This entry covers the theatre square and the Quán Hoa flower kiosks; a visit to either counts.'}
 };assert.deepEqual(v.briefs,expected);
 for(const brief of Object.values(v.briefs))for(const s of Object.values(brief))assert.equal(s.normalize('NFC'),s);
 for(const a of Object.values(v.art))for(const key of ['tile','plate']){const svg=await readFile(new URL(a[key],root),'utf8');assert.ok(Buffer.byteLength(svg)<=24*1024);assert.match(svg,new RegExp('viewBox="0 0 '+(key==='tile'?'480':'720')+' 480"'));assert.doesNotMatch(svg,/<(?:text|tspan|image|script)\b|\bhref\s*=/i);}
});

test('SOD1 journal filters/hints/chips use DS labels and content text reaches setUiText',async()=>{
 const {createTestDocument}=await import('../../tools/qa/i1d_test_support.mjs'),{mountJournal}=await import('../../js/v2/so_view.js');
 const on=await content('doson'),d=createTestDocument(),old=globalThis.document;
 const prototype=Object.getPrototypeOf(d.createElement('p')),descriptor=Object.getOwnPropertyDescriptor(prototype,'textContent'),writes=[],untyped=[];
 const v=await read('content/v2/so16/doson_variant.json'),controlled=new Set(['Đồ Sơn',...Object.values(v.briefs).flatMap(Object.values),...v.rows.flatMap(r=>Object.values(r.title)),...Object.values(on.labels[opera])]);
 Object.defineProperty(prototype,'textContent',{...descriptor,set(value){if(controlled.has(value)){writes.push(value);if(!/shared\/ui_text\.js/.test(new Error().stack))untyped.push(value);}descriptor.set.call(this,value);}});
 globalThis.document=d;
 try{
  const state=await fixture('baodai'),service={enabled:true,status:'ready',current:()=>true,content:on,state,online:false,ready:Promise.resolve(),subscribe:()=>()=>{},api:{persistence:()=>({persistent:true})}},host=d.createElement('main');d.body.append(host);
  let stop=mountJournal(host,{lang:'vi'},{page:'landmarks'},service);
  const selects=host.querySelectorAll('select');assert.equal(selects[1].options.find(o=>o.value==='DS').textContent,'Đồ Sơn');selects[1].value='DS';selects[1].onchange();
  assert.deepEqual(host.querySelectorAll('.so16-entry').map(e=>e.dataset.entryId).sort(),ds.slice().sort());
  assert.match(host.textContent,/Ở khu Đồ Sơn/);assert.equal(host.querySelectorAll('[data-entry-id="'+quanhoa+'"]').length,0);
  host.querySelector('[data-entry-id="'+ds[2]+'"]').click();assert.equal(host.querySelector('.so16-chip').textContent,'Đồ Sơn');assert.match(host.textContent,/Lên sân đá trước nhà/);stop();
  service.state=await fixture('tour_quanhoa');stop=mountJournal(host,{lang:'en'},{page:'landmarks',entryId:opera},service);
  assert.ok(host.querySelector('.so16-detail.so16-open'));assert.match(host.textContent,/This entry covers the theatre square/);stop();
  // Exercise the real I1 phone adapter as well as the native journal. Its
  // CollectionTile upgrade must retain the already typed variant body.
  const {mount}=await import('../../js/phone/so.js');
  service.state=await fixture('baodai');
  service.content={...on,catalog:{...on.catalog,rows:[...on.catalog.rows.filter(r=>r.zone==='DS'),...on.catalog.rows.filter(r=>r.zone!=='DS')]}};
  const game={v2:{getV2Enabled:()=>true},net:{online:false}};
  stop=mount(host,{game,lang:'vi',solo:true},{service,page:'landmarks'});
  try{await stop.ready;await new Promise(r=>setImmediate(r));assert.ok(host.querySelector('[data-entry-id="'+ds[2]+'"]'));}
  finally{stop();}
  for(const value of ['Đồ Sơn','Biệt thự Bảo Đại',v.briefs[ds[2]].vi,v.briefs[opera].en])assert.ok(writes.includes(value),value);
  assert.deepEqual(untyped,[],'variant text must stay in setUiText through the I1 phone adapter');
 }finally{globalThis.document=old;Object.defineProperty(prototype,'textContent',descriptor);}
});
