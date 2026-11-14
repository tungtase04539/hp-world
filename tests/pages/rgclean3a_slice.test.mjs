await import('../net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const fs=await import('node:fs');
const {execFileSync}=await import('node:child_process');
const {compileRules,checkContent,releaseText,selectFiles,parseSignBaseline}=await import('../../tools/build_pages.mjs');
const {createSourceModules,publicPlacesFromSources,classifySourceText}=await import('../../tools/source_text_context.mjs');
const {assertStage,assertStageResult,assertStageFamily,stageExpected,stageRules,sourceRows,DISPATCH,STAGE_FAMILIES,sourceModule,sharedPaintCapture,DISPATCH_PAINT,cleanStageControl}=await import('./rgclean3_shared.mjs');
const root=new URL('../../',import.meta.url),read=p=>fs.readFileSync(new URL(p,root),'utf8');
const rules=compileRules(JSON.parse(read('tools/pages_manifest.json')));
rules.publicPlaces=publicPlacesFromSources({landmarkSigns:read('tools/pano_loop/sign_generic.mjs'),landmarks:read('js/landmarks.js'),soIndex:read('content/v2/so_index.json')});
rules.signBaseline=parseSignBaseline(JSON.parse(read('tools/pages_sign_baseline.json')));
const files=execFileSync('git',['ls-files','--cached','--others','--exclude-standard'],{cwd:root,encoding:'utf8',timeout:20000}).trim().split('\n');
const paths=new Set(selectFiles([...new Set(files)],rules).files.filter(p=>/\.(?:m?js|html)$/.test(p)));
rules.sourceModules=createSourceModules({list:()=>paths,read:p=>paths.has(p)?read(p):null});
for(const file of ['js/world_labels.js','js/lm/kit.js'])test('RGCLEAN3a whole shipped source is clean: '+file,()=>{
 const s=read(file);assert.deepEqual(checkContent(file,releaseText(file,s).check,rules,s).errors,[]);
 assertStage(file,read,rules);
});
for(const family of Object.keys(STAGE_FAMILIES))test('RGCLEAN3 persistent pending/clean family '+family,()=>assertStageFamily(family,read,rules));

test('RGCLEAN3 all eight k/l/m pending/clean combinations use the same strict oracle and real UiText',async()=>{
 const legacy=Object.fromEntries(Object.values(STAGE_FAMILIES).flat().map(file=>[file,execFileSync('git',['show','ba67c3e6856dad6d0f72424f4c6c899fd75a4b9b:'+file],{cwd:root,encoding:'utf8',timeout:20000})]));
 for(const [file,source]of Object.entries(legacy))assert.equal((await import('node:crypto')).createHash('sha256').update(source).digest('hex'),DISPATCH[file].sha256);
 for(let mask=0;mask<8;mask++){
  const sources={...legacy};
  for(const [index,family]of Object.keys(STAGE_FAMILIES).entries())if(mask&(1<<index))for(const file of STAGE_FAMILIES[family])sources[file]=cleanStageControl(file);
  const input=file=>sources[file]??read(file),configured=stageRules(input,root);
  for(const family of Object.keys(STAGE_FAMILIES))assertStageFamily(family,input,configured);
 }
 for(const file of Object.values(STAGE_FAMILIES).flat()){
  const control=await sourceModule(file,cleanStageControl(file)),r=recording();control.paint(r.canvas().getContext('2d'));
  assert.deepEqual(r.ops.filter(o=>o.call==='fillText').map(o=>o.args[0]),['Trung tâm thương mại']);
 }
 // A single changed byte revokes the entire frozen pending family.
 for(const family of Object.keys(STAGE_FAMILIES))for(const file of STAGE_FAMILIES[family]){
  const input=p=>p===file?legacy[p]+'\n// partial rewrite\n':legacy[p]??read(p);
  assert.throws(()=>assertStageFamily(family,input,stageRules(input,root)),{code:'ERR_ASSERTION'},file);
 }
});

test('RGCLEAN3 pending multisets reject each missing/duplicate/changed/new row, and clean revisions reject reverts',()=>{
 for(const file of Object.values(STAGE_FAMILIES).flat()){
  const source=execFileSync('git',['show','ba67c3e6856dad6d0f72424f4c6c899fd75a4b9b:'+file],{cwd:root,encoding:'utf8',timeout:20000});
  const input=p=>p===file?source:read(p),configured=stageRules(input,root);
  const context=classifySourceText({path:file,source,publicPlaces:configured.publicPlaces,modules:configured.sourceModules});
  assertStage(file,input,configured,context);
  for(let index=0;index<DISPATCH[file].rows.length;index++)for(const change of [
   rows=>rows.splice(index,1),rows=>rows.push(rows[index]),rows=>{rows[index]={...rows[index],reason:'changed diagnostic'};},
  ]){
   const unknown=context.signs.filter(s=>s.unknown);change(unknown);
   const corrupt={...context,signs:[...context.signs.filter(s=>!s.unknown),...unknown]};
   assert.throws(()=>assertStageResult(file,source,corrupt,DISPATCH[file].errors),{code:'ERR_ASSERTION'},file+':'+index);
  }
  const extra={...context,signs:[...context.signs,{unknown:true,start:0,end:1,reason:'new diagnostic'}]};
  assert.throws(()=>assertStageResult(file,source,extra,DISPATCH[file].errors),{code:'ERR_ASSERTION'});
  const clean=cleanStageControl(file);
  for(const suffix of ["\nctx.fillText(externalText,0,0);","\nctx.fillText('UNREVIEWED WORD',0,0);","\nkit.sign(externalText,[external,0,0],[1,1]);"]){
   const bad=clean+suffix,mutated=p=>p===file?bad:read(p);
   assert.throws(()=>assertStage(file,mutated,stageRules(mutated,root)),{code:'ERR_ASSERTION'},file+': clean mutation');
  }
 }
});

const {contentTable,contentText,uiPlain,isUiText}=await import('../../js/shared/ui_text.js');
const {recording}=await import('./fixtures/rg4e/oplog.mjs');
const THREE=await import('three');
const {BRAND_WATCH}=await import('../../js/brands.js');
const {scanBrandText,scanContentJson}=await import('../../tools/ci_brand_grep.mjs');
const {scanContentPairs}=await import('../../tools/check_i18n_content.mjs');

test('RGCLEAN3a restoring each of the SIX owned raw expression paths fails the whole-source oracle',()=>{
 const mutations=[
  ['js/world_labels.js','if (displayUiText) drawUiText(ctx, uiJoin([displayUiText]),','if (displayUiText) ctx.fillText(entry.displayText,'],
  ['js/world_labels.js','drawEntry(ctx, entry, fontFamily, tokens);','ctx.fillText(entry.displayText, 0, 0);'],
  ['js/lm/kit.js','drawUiText(g, value, w / 2,','g.fillText(text, w / 2,'],
  ['js/lm/kit.js','drawUiText(g, uiJoin([secondary]), w / 2,','g.fillText(sub, w / 2,'],
  ['js/lm/kit.js','drawUiText(g, value, 256,','g.fillText(title, 256,'],
  ['js/lm/kit.js','drawUiText(g, uiJoin([secondary]), 256,','g.fillText(sub, 256,'],
 ];
 assert.equal(mutations.length,6);
 for(const [file,from,to]of mutations){
  const source=read(file);assert.ok(source.includes(from),file+': '+from);
  const bad=source.replace(from,to);
  assert.notDeepEqual(checkContent(file,releaseText(file,bad).check,rules,bad).errors,[],file+': restore '+to);
 }
});

test('RGCLEAN3a complete paint/style/geometry/RNG captures remain equal to dispatch T1/T3',async()=>{
 const world=await sourceModule('js/world_labels.js',read('js/world_labels.js'));
 const kit=await sourceModule('js/lm/kit.js',read('js/lm/kit.js'));
 const capture=await sharedPaintCapture({world,kit});
 assert.deepEqual(capture.cases,DISPATCH_PAINT[process.env.HP_TIER||3]);
});

test('RGCLEAN3a raw labels, canonical captain, hidden empty slots and real UiText use one synchronous API',async()=>{
 const {NPC_DATA}=await import('../../js/npcs.js');
 const table=JSON.parse(read('content/v2/ui/npc_labels.json'));
 assert.equal(NPC_DATA.length,7);
 assert.deepEqual(table.captain,{vi:'Thuyền trưởng Hải',en:'Captain Hai'});
 for(const row of NPC_DATA)assert.deepEqual(row.name,table[row.id]);
 assert.ok(!Object.keys(JSON.parse(read('content/v2/ui/world_labels.json'))).some(k=>/npc/i.test(k)));
 const world=await sourceModule('js/world_labels.js',read('js/world_labels.js')+'\n// raw API fixture');
 const r=recording({omitEmpty:false}),old=globalThis.document;
 r.doc.documentElement={dataset:{}};r.doc.fonts={load:async()=>[{}],check:()=>true};globalThis.document=r.doc;
 try{
  const atlas=world.createWorldLabelAtlas(THREE);await atlas.ready;
  const initial=r.ops.filter(o=>o.call==='fillText').length;
  for(const raw of ['',null,undefined]){
   const sprite=atlas.makeSprite(raw);assert.equal(typeof sprite.then,'undefined');assert.equal(sprite.userData.labelEntry.text,'');sprite.dispose();
  }
  assert.equal(r.ops.filter(o=>o.call==='fillText').length,initial,'empty slots draw no blank text');
  const captain=NPC_DATA.find(n=>n.id==='captain'),a=atlas.makeSprite(captain.name.vi),b=atlas.makeSprite(captain.name.en),again=atlas.makeSprite(captain.name.vi);
  assert.strictEqual(a.userData.labelRect,again.userData.labelRect);
  assert.equal(b.userData.labelEntry.text,'Captain Hai');
  const registered=contentTable(table,'content/v2/ui/npc_labels.json'),value=contentText(registered,'captain');
  const c=atlas.makeSprite(value);assert.strictEqual(c.userData.labelRect,a.userData.labelRect);
  for(const raw of ['unknown authored name','Linh — Hướng dẫn viên extra',BRAND_WATCH.find(t=>/^[A-Z]{4,}$/.test(t)),42,{}])assert.throws(()=>atlas.makeSprite(raw),TypeError);
  for(const sprite of [a,b,again,c])sprite.dispose();assert.equal(atlas.stats().liveSprites,0);assert.equal(atlas.stats().labels,0);atlas.dispose();
 }finally{globalThis.document=old;}
});

test('RGCLEAN3a kit raw/UiText forms share exact material and sheet identities; absent sub never mints or draws',async()=>{
 const kit=await sourceModule('js/lm/kit.js',read('js/lm/kit.js')+'\n// public API fixture');
 const source=JSON.parse(read('content/v2/ui/landmark_labels.json')),table=contentTable(source,'content/v2/ui/landmark_labels.json');
 assert.deepEqual(source.fuel,{vi:'XĂNG DẦU',en:'PETROL AND DIESEL'},'CENTRALSTRIPF approved generic fuel sign');
 const r=recording({omitEmpty:false}),old=globalThis.document;globalThis.document=r.doc;
 try{
  for(const key of Object.keys(source))for(const lang of ['vi','en']){
   const value=contentText(table,key,lang),raw=source[key][lang],options={sub:''};
   assert.ok(isUiText(value));assert.equal(kit.signMaterial(raw,options),kit.signMaterial(value,options),key+': material');
   assert.equal(kit.templeAtlas(raw,options),kit.templeAtlas(value,options),key+': temple');
  }
  const title=contentText(table,'ubnd'),sub=contentText(table,'ubnd','en');
  assert.equal(kit.signMaterial(title,{sub}),kit.signMaterial(source.ubnd.vi,{sub:source.ubnd.en}));
  assert.equal(kit.templeAtlas(title,{sub}),kit.templeAtlas(source.ubnd.vi,{sub:source.ubnd.en}));
  assert.ok(!r.ops.some(o=>o.call==='fillText'&&o.args[0]===''));
  for(const raw of ['',null,undefined,'unknown official name',BRAND_WATCH.find(t=>/^[A-Z]{4,}$/.test(t)),{}]){
   assert.throws(()=>kit.signMaterial(raw),TypeError);assert.throws(()=>kit.templeAtlas(raw),TypeError);
  }
 }finally{globalThis.document=old;}
});

test('RGCLEAN3a registered tables are shipped, paired and strict-scanned; forged and unpaired controls fail',()=>{
 const registered=['content/v2/ui/npc_labels.json','content/v2/ui/world_labels.json','content/v2/ui/landmark_labels.json','content/dot3q/npcs.json','content/v2/npc_index.json'];
 assert.deepEqual(selectFiles(registered,rules).files.sort(),registered.slice().sort());
 for(const file of registered){assert.deepEqual(scanContentPairs(JSON.parse(read(file)),{file}),[]);assert.deepEqual(scanContentJson(file,read(file)).hits,[]);}
 for(const file of ['js/world_labels.js','js/lm/kit.js','js/npcs.js','js/gfx/caps.js'])assert.deepEqual(scanBrandText(file,read(file)).hits,[]);
 assert.throws(()=>contentText({captain:{vi:'Thuyền trưởng Hải',en:'Captain Hai'}},'captain'),/ui_text_unregistered/);
 assert.ok(scanContentPairs({captain:{vi:'Thuyền trưởng Hải'}},{file:'content/v2/ui/npc_labels.json'}).length);
 const forged="import {contentTable,contentText,drawUiText} from './shared/ui_text.js'; const t=contentTable({name:{vi:'Tên',en:'Name'}},'content/v2/ui/npc_labels.json');drawUiText(ctx,contentText(t,'name'),0,0);";
 assert.notDeepEqual(checkContent('js/forged.js',releaseText('js/forged.js',forged).check,rules,forged).errors,[]);
});
