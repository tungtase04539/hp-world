await import('../net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const fs=await import('node:fs');
const {execFileSync}=await import('node:child_process');
const {createHash}=await import('node:crypto');
const {checkContent,releaseText,selectFiles}=await import('../../tools/build_pages.mjs');
const {classifySourceText}=await import('../../tools/source_text_context.mjs');
const {stageRules,assertStageFamily,assertStageResult,sourceRows,sourceModule,DISPATCH}=await import('./rgclean3_shared.mjs');
const {contentTable,contentText,uiPlain,isUiText}=await import('../../js/shared/ui_text.js');
const {scanContentPairs}=await import('../../tools/check_i18n_content.mjs');
const {scanBrandText,scanContentJson}=await import('../../tools/ci_brand_grep.mjs');
const {BRAND_WATCH}=await import('../../js/brands.js');
const root=new URL('../../',import.meta.url),read=file=>fs.readFileSync(new URL(file,root),'utf8');
const family=['js/interior/special/kit.js','js/interior/special/chosat.js','js/interior/special/nhahat.js'];
const tablePath='content/v2/ui/interior_labels.json';
const rules=stageRules(read,root);
const errors=(file,source=read(file),configured=rules)=>checkContent(file,releaseText(file,source).check,configured,source).errors;

for(const file of family)test('RGCLEAN3k entire shipped source has exactly errors=[]: '+file,()=>{
 const source=read(file),context=classifySourceText({path:file,source,publicPlaces:rules.publicPlaces,modules:rules.sourceModules});
 assert.deepEqual(errors(file),[]);
 assert.deepEqual(sourceRows(source,context),[]);
 assert.deepEqual(context.errors,[]);
 assert.ok(context.uiText.contentRefs.some(ref=>ref.path===tablePath));
 assertStageResult(file,source,context,[]);
});
test('RGCLEAN3k independent staged oracle admits the WHOLE family and retains sibling dispatch states',()=>{
 assertStageFamily('k',read,rules);
 for(const sibling of ['l','m'])assertStageFamily(sibling,read,rules);
});

test('RGCLEAN3k the registered table ships, stays paired, preserves authored matrices and all four approvals',async()=>{
 const table=JSON.parse(read(tablePath)),registered=contentTable(table,tablePath);
 assert.deepEqual(selectFiles([tablePath],rules).files,[tablePath]);
 assert.deepEqual(scanContentPairs(table,{file:tablePath}),[]);
 assert.deepEqual(scanContentJson(tablePath,read(tablePath)).hits,[]);
 const {DATA:M}=await import('../../js/interior/special/data_chosat.js');
 for(const cell of M.market.cells)assert.equal(table.market[cell.id].vi,cell.vi);
 const original=execFileSync('git',['show','743446303526f3c989fa98b6c5481ee1dbdffe8d:js/interior/special/chosat.js'],{cwd:root,encoding:'utf8',timeout:20000});
 assert.deepEqual(table.market,JSON.parse(original.match(/const MARKET_SIGN = Object\.freeze\(([\s\S]*?)\);/)[1]));
 assert.deepEqual(Object.fromEntries(Object.entries(table.points).map(([key,row])=>[key,row.vi])),{floor_up:'Lên tầng',floor_down:'Xuống tầng','1A':'Khu 1A','1B':'Khu 1B','1C':'Khu 1C','2A':'Khu 2A','2B':'Khu 2B','2C':'Khu 2C'});
 assert.deepEqual(table.rows.map(row=>row.vi),Array.from({length:12},(_,i)=>String.fromCharCode(65+i)));
 assert.deepEqual(table.rows.map(row=>row.en),table.rows.map(row=>row.vi));
 assert.deepEqual(table.lobby.info_board.vi,'Lịch diễn\nNhà hát lớn');
 assert.deepEqual(table.lobby.poster_board.vi,'Đêm nhạc\nGiai điệu phố cảng');
 const approved=['Lịch diễn','Đêm nhạc','Tạm đóng','Giai điệu phố cảng'];
 assert.deepEqual(Object.values(table.phrases).map(row=>row.vi),approved);
 const manifest=JSON.parse(read('tools/pages_manifest.json'));
 for(const phrase of approved)assert.equal(manifest.signTextAllowed.filter(row=>row===phrase).length,1);
 const visit=(node,key=[])=>{
  if(node&&typeof node.vi==='string'){
   assert.ok(node.vi.trim()&&typeof node.en==='string'&&node.en.trim(),key.join('.'));
   for(const lang of ['vi','en']){const value=contentText(registered,key,lang);assert.ok(isUiText(value));assert.equal(uiPlain(value),node[lang]);}
  }else for(const [part,value]of Object.entries(node))visit(value,[...key,part]);
 };
 visit(table);
 assert.ok(!Object.keys(table).some(key=>/npc/i.test(key)));
 for(const file of family)assert.deepEqual(scanBrandText(file,read(file)).hits,[]);
 const unpaired=structuredClone(table);delete unpaired.market.chosat_1A.en;
 assert.ok(scanContentPairs(unpaired,{file:tablePath}).length);
 assert.throws(()=>contentText(table,'marketTitle'),/ui_text_unregistered/);
});

test('RGCLEAN3k exact frozen rows reject every missing, duplicate, changed and added occurrence',()=>{
 for(const file of family){
  const source=execFileSync('git',['show','743446303526f3c989fa98b6c5481ee1dbdffe8d:'+file],{cwd:root,encoding:'utf8',timeout:20000});
  const input=p=>p===file?source:read(p),configured=stageRules(input,root);
  const context=classifySourceText({path:file,source,publicPlaces:configured.publicPlaces,modules:configured.sourceModules});
  assert.deepEqual(sourceRows(source,context),DISPATCH[file].rows);
  assertStageResult(file,source,context,DISPATCH[file].errors);
  for(let i=0;i<DISPATCH[file].rows.length;i++)for(const mutate of [rows=>rows.splice(i,1),rows=>rows.push(rows[i]),rows=>{rows[i]={...rows[i],reason:'changed reason'};}]){
   const rows=context.signs.filter(row=>row.unknown);mutate(rows);
   assert.throws(()=>assertStageResult(file,source,{...context,signs:[...context.signs.filter(row=>!row.unknown),...rows]},DISPATCH[file].errors),{code:'ERR_ASSERTION'});
  }
  assert.throws(()=>assertStageResult(file,source,{...context,signs:[...context.signs,{unknown:true,start:0,end:1,reason:'extra'}]},DISPATCH[file].errors),{code:'ERR_ASSERTION'});
 }
});

test('RGCLEAN3k restoring EACH of the seven owned expression paths fails the unchanged release checker',()=>{
 const mutations=[
  [family[0],"drawUiText(ctx,item,","ctx.fillText(line,","line"],
  [family[1],"kit.sign([1.5,.35])","kit.sign([p.x,1.5,p.z],[1.5,.35])","[p.x,1.5,p.z]"],
  [family[2],"kit.sign([.22,.22])","kit.sign([x,.45+i*c.seating.rake,c.seating.z0+i*c.seating.rowPitch],[.22,.22])","[x,.45+i*c.seating.rake,c.seating.z0+i*c.seating.rowPitch]"],
  ...["left?[.24,p[1],mid]:[mid,p[1],.24]","[u1-u0,y1-y0]","left?{ry:90}:{}","{bg:id.endsWith('2')?'fb.teal':'fb.velvet',ink:'paper'}"].map(expression=>[family[2],"const text=contentText(LOBBY_TEXT,prop)","kit.sign("+expression+");const text=contentText(LOBBY_TEXT,prop)",expression]),
 ];
 assert.equal(mutations.length,7);
 for(const [file,from,to,expression]of mutations){
  const source=read(file);assert.ok(source.includes(from),file+': '+from);
  const bad=source.replace(from,to),configured=stageRules(p=>p===file?bad:read(p),root);
  assert.notDeepEqual(errors(file,bad,configured),[],expression);
  const context=classifySourceText({path:file,source:bad,publicPlaces:configured.publicPlaces,modules:configured.sourceModules});
  assert.ok(sourceRows(bad,context).some(row=>row.expression===expression),expression);
  assert.throws(()=>assertStageFamily('k',p=>p===file?bad:read(p),configured),{code:'ERR_ASSERTION'});
 }
});

test('RGCLEAN3k actual text, brand, geometry and registration mutations remain refused',()=>{
 for(const [file,from,to]of [
  [family[0],"uiSlice(uiJoin([value]),offset,offset+line.length)","plain"],
  [family[1],"[1.5,.35]","[external,.35]"],
  [family[2],"[.22,.22]","[external,.22]"],
  [family[1],"kit.sign('CHỢ SẮT',","kit.sign('NQSCHOOL',"],
  [family[2],"kit.sign('Quầy vé',","kit.sign('UNREVIEWED WORD',"],
  [family[0],"contentTable(LABELS,","contentTable({forged:{vi:'Tên',en:'Name'}},"],
 ]){
  const source=read(file);assert.ok(source.includes(from));const bad=source.replace(from,to);
  assert.notDeepEqual(errors(file,bad,stageRules(p=>p===file?bad:read(p),root)),[],file+': '+to);
 }
 const brand=JSON.parse(read(tablePath));brand.market.chosat_1A.vi=BRAND_WATCH.find(token=>/^[A-Z]{4,}$/.test(token));
 assert.ok(scanContentJson(tablePath,JSON.stringify(brand)).hits.length);
});

const {recordingDocument}=await import('./fixtures/rg4d/oplog.mjs');
const {createKit}=await import('../../js/interior/special/kit.js');
const {createChosatScene,stallPlate}=await import('../../js/interior/special/chosat.js');
const {createNhahatScene}=await import('../../js/interior/special/nhahat.js');
const {DATA:M}=await import('../../js/interior/special/data_chosat.js');
const {DATA:N}=await import('../../js/interior/special/data_nhahat.js');
const {stallSlots}=await import('../../js/interior/special/layout.js');
const {V2_CLOCK_EPOCH_MS,GAME_DAY_S}=await import('../../js/shared/v2/clock.js');
const THREE=await import('three');
const day=V2_CLOCK_EPOCH_MS+GAME_DAY_S*1000/3;

// Freeze source identity rather than native float bytes: Linux and arm64 run
// the SAME immutable dispatch source in an independent, fresh Node process.
// Both processes retain complete paint/style/scene/buffer/RNG records.
function capture(factory,options){
 const dom=recordingDocument(),oldDoc=globalThis.document,oldRandom=Math.random;let seed=123456789;const random=[];
 globalThis.document=dom.document;Math.random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;const n=seed/4294967296;random.push(n);return n;};
 let view;
 try{
  view=factory(options);view.scene.updateMatrixWorld(true);
  const snapshot={paint:dom.log,scene:view.scene.toJSON(),labels:view.current.labels,stats:view.stats(),random};
  const json=JSON.stringify(snapshot);
  return {sha256:createHash('sha256').update(json).digest('hex'),bytes:Buffer.byteLength(json),paint:dom.log.length,random:random.length};
 }finally{view?.dispose();globalThis.document=oldDoc;Math.random=oldRandom;}
}
function matrixCases(){
 const cases=[];
 for(const tier of [0,1,2,3]){
 for(const cell of M.market.cells)for(const mode of ['npc','vacant','open1','open2','open3','closed','temp_closed']){
  const lots=new Map(stallSlots().map(slot=>[slot.slotId,{holder:'me',open:mode.startsWith('open'),tempClosed:mode==='temp_closed',level:Number(mode.at(-1))||3,name:'Anh Nam'}]));
  cases.push([`market/T${tier}/${cell.id}/${mode}`,capture(createChosatScene,{tier,cell:cell.id,now:day,npcFill:mode!=='vacant',...(mode==='npc'||mode==='vacant'?{}:{lots})})]);
 }
 for(const cell of Object.values(N.theatre).filter(cell=>cell.id))for(const state of Object.keys(N.theatre.hall.showStates))for(const seating of [false,true])cases.push([`theatre/T${tier}/${cell.id}/${state}/${seating}`,capture(createNhahatScene,{tier,cell:cell.id,now:0,showState:state,seating})]);
 }
 return cases;
}
let matrices;
function matrixRuns(){
 if(matrices)return matrices;
 const run=baseline=>{
  const program=`await import(${JSON.stringify(new URL('tests/net/register.mjs',root).href)});
const fs=await import('node:fs');
const {execFileSync}=await import('node:child_process');
const {createHash}=await import('node:crypto');
const root=new URL(${JSON.stringify(root.href)});
const {recordingDocument}=await import(new URL('tests/pages/fixtures/rg4d/oplog.mjs',root));
const {DATA:M}=await import(new URL('js/interior/special/data_chosat.js',root));
const {DATA:N}=await import(new URL('js/interior/special/data_nhahat.js',root));
const {stallSlots}=await import(new URL('js/interior/special/layout.js',root));
const {V2_CLOCK_EPOCH_MS,GAME_DAY_S}=await import(new URL('js/shared/v2/clock.js',root));
const day=V2_CLOCK_EPOCH_MS+GAME_DAY_S*1000/3;
const family=${JSON.stringify(family)};
let market,theatre;
if(${JSON.stringify(baseline)}){
 const expected=${JSON.stringify(Object.fromEntries(family.map(file=>[file,DISPATCH[file].sha256])))};
 const sources=Object.fromEntries(family.map(file=>[file,execFileSync('git',['show','743446303526f3c989fa98b6c5481ee1dbdffe8d:'+file],{cwd:root,encoding:'utf8',timeout:20000})]));
 for(const file of family)if(createHash('sha256').update(sources[file]).digest('hex')!==expected[file])throw Error('Dispatch source identity: '+file);
 let kitURL;
 const uri=(file,source)=>{
  const dir=new URL('.',new URL(file,root));
  const rewritten=source.replace(/(\\bfrom\\s*|\\bimport\\s*\\(\\s*)(['"])([^'"\\n]+)\\2/g,(all,start,quote,spec)=>{
   const target=spec.startsWith('./kit.js')?kitURL:spec==='three'?new URL('lib/three.module.js',root).href:spec.startsWith('.')?new URL(spec,dir).href:null;
   return target?start+quote+target+quote:all;
  });
  return 'data:text/javascript;base64,'+Buffer.from(rewritten).toString('base64');
 };
 kitURL=uri(family[0],sources[family[0]]);
 market=await import(uri(family[1],sources[family[1]]));theatre=await import(uri(family[2],sources[family[2]]));
}else{
 market=await import(new URL(family[1],root));theatre=await import(new URL(family[2],root));
}
const {createChosatScene}=market,{createNhahatScene}=theatre;
${capture.toString()}
${matrixCases.toString()}
process.stdout.write(JSON.stringify(matrixCases()));`;
  return JSON.parse(execFileSync(process.execPath,['--input-type=module','--eval',program],{cwd:root,encoding:'utf8',timeout:90000,maxBuffer:16*1024*1024,stdio:['ignore','pipe','inherit']}));
 };
 return matrices={base:run(true),candidate:run(false)};
}
for(const tier of [0,1,2,3])test('RGCLEAN3k frozen full market/lobby/hall matrices, styles, buffers and RNG at T'+tier,()=>{
 const {base,candidate}=matrixRuns(),pick=rows=>rows.filter(([name])=>name.includes('/T'+tier+'/'));
 assert.equal(pick(base).length,58);
 assert.deepEqual(pick(candidate),pick(base));
});

test('RGCLEAN3k legacy raw and real UiText APIs share geometry, metadata, slot counts and material cache',()=>{
 const dom=recordingDocument(),old=globalThis.document;globalThis.document=dom.document;
 const table=contentTable(JSON.parse(read(tablePath)),tablePath),value=contentText(table,'lobby.info_board');
 const a=createKit(M,1),b=createKit(M,1),c=createKit(M,1);
 try{
  assert.equal(a.sign(uiPlain(value),[2,3,4],[5,.6],{ry:90},{font:'Baloo 2'}),undefined);
  assert.equal(b.sign(value,[2,3,4],[5,.6],{ry:90},{font:'Baloo 2'}),undefined);
  assert.equal(c.sign([5,.6])(value,[2,3,4],{ry:90},{font:'Baloo 2'}),undefined);
  const groups=[a,b,c].map(kit=>{const group=new THREE.Group();kit.build(group);return group;});
  const mesh=group=>group.children[0];
  for(const group of groups.slice(1)){
   assert.deepEqual([...mesh(group).instanceMatrix.array],[...mesh(groups[0]).instanceMatrix.array]);
   for(const attr of ['position','normal','uv','g23Uv','g23Taper'])assert.deepEqual([...mesh(group).geometry.attributes[attr].array],[...mesh(groups[0]).geometry.attributes[attr].array]);
  }
  assert.deepEqual(a.labels,b.labels);assert.deepEqual(a.labels,c.labels);assert.deepEqual(a.labels,['Lịch diễn\nNhà hát lớn']);
  assert.equal(a.material('decal'),a.material('decal'));assert.equal(a.material('wood'),a.material('wood'));
  const before=dom.log.length,raw='Hải An\n\nAnh Nam\n';a.label(raw);
  assert.deepEqual(dom.log.slice(before).filter(row=>row.op==='fillText').map(row=>row.args[0]),['Hải An','Anh Nam']);
  assert.equal(a.labels.at(-1),raw);
  const count=dom.log.filter(row=>row.op==='fillText').length;
  for(const refused of ['NQSCHOOL',BRAND_WATCH.find(token=>/^[A-Z]{4,}$/.test(token))])a.label(refused);
  assert.equal(dom.log.filter(row=>row.op==='fillText').length,count,'refused generic lines keep blank slots');
  a.label(42);assert.equal(a.labels.at(-1),'42');
  assert.equal(stallPlate('cs-1A-07','Anh Nam'),'1A-07\nAnh Nam');
 }finally{for(const kit of [a,b,c])kit.dispose();globalThis.document=old;}
});

test('RGCLEAN3k empty and blank lines reserve their exact slots without painting empty text',()=>{
 const dom=recordingDocument(),old=globalThis.document;globalThis.document=dom.document;
 const fixture=contentTable({lines:{vi:'A\n\nB\n',en:'A\n\nB\n'}},tablePath),kit=createKit(M,1);
 try{
  const before=dom.log.length;
  assert.deepEqual(kit.label(contentText(fixture,'lines')),[0,15/16,1/4,1/16]);
  const draws=dom.log.slice(before).filter(row=>row.op==='fillText');
  assert.deepEqual(draws.map(row=>row.args[0]),['A','B']);
  assert.deepEqual(draws.map(row=>row.args[2]),[16,80]);
  assert.ok(draws.every(row=>row.state.font==='600 25px "Saira Condensed", "Be Vietnam Pro", sans-serif'));
  assert.ok(draws.every(row=>row.args[3]===500));
  const n=dom.log.filter(row=>row.op==='fillText').length;
  for(const empty of ['',null,undefined])kit.label(empty);
  assert.equal(dom.log.filter(row=>row.op==='fillText').length,n);
  assert.deepEqual(kit.labels,['A\n\nB\n','','','']);
  for(const empty of ['\n','\n\n','  \n '])kit.label(empty);
  assert.deepEqual(kit.labels.slice(4),['\n','\n\n','  \n ']);
  assert.equal(dom.log.filter(row=>row.op==='fillText').length,n);
  for(let i=kit.labels.length;i<64;i++)kit.label('');
  assert.equal(kit.labels.length,64);assert.throws(()=>kit.label(''),/g23_sign_atlas_full/);
 }finally{kit.dispose();globalThis.document=old;}
});

test('RGCLEAN3k detached VM fixtures bind real UiText imports, tables and scene constructors',async()=>{
 const dom=recordingDocument(),old=globalThis.document;globalThis.document=dom.document;
 try{
  const kitModule=await sourceModule(family[0],read(family[0]));
  const table=contentTable(JSON.parse(read(tablePath)),tablePath),kit=kitModule.createKit(M,1);
  try{kit.label(contentText(table,'marketTitle'));assert.deepEqual(kit.labels,['CHỢ SẮT']);}finally{kit.dispose();}
  for(const [file,name,options]of [[family[1],'createChosatScene',{tier:1,npcFill:false}],[family[2],'createNhahatScene',{tier:1,cell:'nhahat_khan_phong'}]]){
   const module=await sourceModule(file,read(file)),view=module[name](options);assert.ok(view.stats().labels.length>0);view.dispose();
  }
  assert.ok(dom.log.some(row=>row.op==='fillText'&&row.args[0]==='CHỢ SẮT'));
 }finally{globalThis.document=old;}
});

test('RGCLEAN3k real UiText runtime rejects a plain callback line at the actual mutated paint site',async()=>{
 const source=read(family[0]).replace('drawUiText(ctx,item,','drawUiText(ctx,line,');
 assert.notEqual(source,read(family[0]));
 const module=await sourceModule(family[0],source),dom=recordingDocument(),old=globalThis.document;globalThis.document=dom.document;
 const kit=module.createKit(M,1),table=contentTable(JSON.parse(read(tablePath)),tablePath);
 try{assert.throws(()=>kit.label(contentText(table,'marketTitle')),/ui_text_untagged/);}finally{kit.dispose();globalThis.document=old;}
});

test('RGCLEAN3k no-canvas failures retain the synchronous legacy contract',()=>{
 const old=globalThis.document;globalThis.document=undefined;
 try{assert.throws(()=>createKit(M,1),TypeError);}finally{globalThis.document=old;}
 const dom=recordingDocument();dom.document.createElement=()=>({width:0,height:0,getContext:()=>null});globalThis.document=dom.document;
 let kit;
 try{kit=createKit(M,1);assert.throws(()=>kit.label('CHỢ SẮT'),TypeError);}finally{kit?.dispose();globalThis.document=old;}
});
