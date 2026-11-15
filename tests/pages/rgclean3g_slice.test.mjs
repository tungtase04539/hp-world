await import('../net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const fs=await import('node:fs');
const {execFileSync}=await import('node:child_process');
const {createHash}=await import('node:crypto');
const vm=await import('node:vm');
const THREE=await import('three');
const {compileRules,selectFiles,parseSignBaseline,checkContent,releaseText}=await import('../../tools/build_pages.mjs');
const {createSourceModules,publicPlacesFromSources,classifySourceText}=await import('../../tools/source_text_context.mjs');
const {sourceModule}=await import('./rgclean3_shared.mjs');
const {recording}=await import('./fixtures/rg4e/oplog.mjs');
const {contentTable,contentText,uiPlain}=await import('../../js/shared/ui_text.js');
const {scanBrandText,scanContentJson}=await import('../../tools/ci_brand_grep.mjs');
const {scanContentPairs}=await import('../../tools/check_i18n_content.mjs');
const {scanJsLiterals}=await import('../../tools/check_i18n_js.mjs');
const {GENERAL_SITES}=await import('../../js/general_sites.js');
const {setLang}=await import('../../js/i18n.js');
const root=new URL('../../',import.meta.url),file='js/lm/general_compound.js';
const tableFile='content/v2/ui/general_compound_labels.json';
const BASE='c189e81ceb28a6e4f6498526b72524ed6d7530d2';
const read=p=>fs.readFileSync(new URL(p,root),'utf8');
const fromBase=p=>execFileSync('git',['show',BASE+':'+p],{cwd:root,encoding:'utf8',timeout:20000,maxBuffer:32*1024*1024});
const digest=value=>createHash('sha256').update(typeof value==='string'?value:JSON.stringify(value)).digest('hex');
const baseSource=fromBase(file),source=read(file),data=JSON.parse(read(tableFile));
const rules=compileRules(JSON.parse(read('tools/pages_manifest.json')));
rules.signBaseline=parseSignBaseline(JSON.parse(read('tools/pages_sign_baseline.json')));
rules.publicPlaces=publicPlacesFromSources({landmarkSigns:read('tools/pano_loop/sign_generic.mjs'),landmarks:read('js/landmarks.js'),soIndex:read('content/v2/so_index.json')});
const files=execFileSync('git',['ls-files','--cached','--others','--exclude-standard'],{cwd:root,encoding:'utf8',timeout:20000}).trim().split('\n');
const paths=new Set(selectFiles([...new Set(files)],rules).files.filter(p=>/\.(?:m?js|html)$/.test(p)));
function configured(override={}){
 return {...rules,sourceModules:createSourceModules({list:()=>paths,read:p=>paths.has(p)?override[p]??read(p):null})};
}
const inspect=(text,override={})=>checkContent(file,releaseText(file,text).check,configured({...override,[file]:text}),text).errors;
const baselineRows=()=>{
 const context=classifySourceText({path:file,source:baseSource,publicPlaces:rules.publicPlaces,modules:configured({[file]:baseSource}).sourceModules});
 const counts=new Map();
 return context.signs.filter(s=>s.unknown).map(s=>{
  const expression=baseSource.slice(s.start,s.end),key=JSON.stringify([expression,s.reason]),occurrence=(counts.get(key)||0)+1;
  counts.set(key,occurrence);return {expression,reason:s.reason,occurrence,line:s.line,column:s.column};
 });
};
const baseRows=baselineRows();
const baselineErrors=['js/lm/general_compound.js:158:69: source-context: Unresolved member text'];
const sorted=rows=>rows.map(row=>JSON.stringify(row)).sort();
function exactMultiset(rows,expected){assert.deepEqual(sorted(rows),sorted(expected));}

test('RGCLEAN3g whole shipped compound family clears exactly the dispatch expression',()=>{
 assert.deepEqual(baseRows,[{expression:'p.text',reason:'Unresolved member text',occurrence:1,line:158,column:69}]);
 assert.deepEqual(inspect(baseSource),baselineErrors);
 assert.deepEqual(inspect(source),[]);
 const context=classifySourceText({path:file,source,publicPlaces:rules.publicPlaces,modules:configured().sourceModules});
 assert.deepEqual(context.errors,[]);
 assert.deepEqual(context.signs.filter(s=>s.unknown),[]);
 assert.deepEqual(context.uiText.contentRefs.map(({api,path})=>({api,path})),[{api:'contentTable',path:tableFile}]);
 assert.ok(selectFiles([tableFile],rules).files.includes(tableFile),'registered table is actually shipped');
 for(const row of Object.values(data))assert.ok(!source.includes(row.title.vi),'no copied finite Vietnamese literal list');
});

test('RGCLEAN3g restoring the owned sink and introducing any extra sink fails unchanged release checking',()=>{
 const sink="drawUiText(g, contentText(GENERAL_LABELS, [titleIds.get(p.text), 'title'], 'vi'),";
 assert.ok(source.includes(sink));
 for(const replacement of ['g.fillText(p.text,','g.strokeText(p.text,']){
  const restored=source.replace(sink,replacement);
  assert.notDeepEqual(inspect(restored),[]);
 }
 for(const suffix of ['\nctx.fillText(externalText,0,0);','\nctx.fillText("UNREVIEWED WORD",0,0);'])assert.notDeepEqual(inspect(source+suffix),[]);
 // Coordinates are retained. Repeated occurrences are a multiset, never a Set.
 const rows=[...baseRows,...baseRows.map(r=>({...r,occurrence:2}))];
 exactMultiset(rows,rows);
 for(const mutate of [r=>r.pop(),r=>r.push({...r[0]}),r=>{r[0].reason='changed reason';},r=>r.push({...r[0],expression:'externalText'})]){
  const changed=structuredClone(rows);mutate(changed);assert.throws(()=>exactMultiset(changed,rows),{code:'ERR_ASSERTION'});
 }
});

// Frozen from BOTH unmodified dispatch planBuild results, including duplicates.
const DISPATCH_ERRORS=Object.freeze([
 "js/cellsink.js:163:128: source-context: Unresolved signage callee binding",
 "js/cellsink.js:163:134: source-context: Unresolved signage callee binding",
 "js/cellsink.js:163:137: source-context: Unresolved signage callee binding",
 "js/cellsink.js:164:57: source-context: Unresolved signage callee binding",
 "js/cellsink.js:164:63: source-context: Unresolved signage callee binding",
 "js/cellsink.js:164:85: source-context: Unresolved signage callee binding",
 "js/facade_atlas.js:417:16: source-context: Unresolved member t",
 "js/facade_atlas.js:417:64: source-context: Unresolved member t",
 "js/facade_atlas.js:1207:26: source-context: Unresolved member t",
 "js/facade_atlas.js:1207:26: source-context: Unresolved member t",
 "js/interior/special/chosat.js:118:151: source-context: Non-string sign input",
 "js/interior/special/kit.js:80:42: source-context: Unresolved binding line",
 "js/interior/special/nhahat.js:45:88: source-context: Non-string sign input",
 "js/interior/special/nhahat.js:84:37: source-context: Branch-dependent sign text",
 "js/interior/special/nhahat.js:84:72: source-context: Non-string sign input",
 "js/interior/special/nhahat.js:84:86: source-context: Branch-dependent sign text",
 "js/interior/special/nhahat.js:84:102: source-context: Non-string sign input",
 "js/jobs4/port/pilot.js:215:82: source-context: Unresolved scalar conversion",
 "js/jobs4/port/pilot.js:289:84: source-context: Unresolved scalar conversion",
 "js/jobs4/port/pilot_props.js:223:163: source-context: Branch-dependent sign text",
 "js/jobs4/port/pilot_props.js:223:244: source-context: Branch-dependent sign text",
 "js/jobs4/transport/route_sheet.js:42:247: source-context: Unresolved scalar conversion",
 "js/life2.js:52:295: source-context: Unresolved scalar conversion",
 "js/lm/buudien.js:93:52: source-context: Unresolved binding ch",
 "js/lm/buudien.js:94:41: source-context: Unresolved binding ch",
 "js/lm/bvviettiep.js:118:309: source-context: Unsupported call in text flow",
 "js/lm/general_compound.js:158:69: source-context: Unresolved member text",
 "js/lm/rap78.js:74:34: source-context: Non-string sign input",
 "js/lm/rap78.js:76:40: source-context: Computed/spread/method object flow",
 "js/lm/rap78.js:89:46: source-context: Non-string sign input",
 "js/lm/school_kit.js:175:23: source-context: Unresolved member title",
 "js/lm/school_kit.js:175:38: source-context: Non-string sign input",
 "js/lm/ubnd.js:204:37: source-context: Non-string sign input",
 "js/ui/tour-postcard.js:71:164: source-context: Unresolved scalar conversion",
 "js/ui/tour-postcard.js:83:13: source-context: Unresolved scalar conversion",
 "js/v2/street_events.js:119:60: source-context: Unresolved scalar conversion",
 "js/v2/street_events.js:190:29: source-context: Unresolved scalar conversion"
]);
function assertDispatchDelta(actual){
 const expected=DISPATCH_ERRORS.filter(row=>!row.startsWith('js/facade_atlas.js:')),index=expected.indexOf(baselineErrors[0]);
 assert.ok(index>=0);expected.splice(index,1);
 // Sibling slices merged later (3d/3f/…) may clear their own rows; anything not in the dispatch multiset is new/changed and fails.
 const pool=[...expected];
 for(const row of actual){const at=pool.indexOf(row);assert.ok(at>=0,`unexpected diagnostic row: ${row}`);pool.splice(at,1);}
 assert.ok(!pool.some(row=>row.startsWith('js/lm/general_compound.js')),'owned general_compound rows must be cleared');
}
test('RGCLEAN3g full dispatch diagnostic multiset permits sibling cleanups and forbids restored facade rows',()=>{
 const owners=[...new Set(DISPATCH_ERRORS.map(error=>error.split(':')[0]))];
 const currentRules=configured(),actual=[];
 for(const owner of [...new Set([...owners,'js/world_labels.js','js/lm/kit.js'])]){
  const text=read(owner);actual.push(...checkContent(owner,releaseText(owner,text).check,currentRules,text).errors);
 }
 assertDispatchDelta(actual);
 assert.equal(actual.filter(error=>error==='js/facade_atlas.js:1207:26: source-context: Unresolved member t').length,0);
 for(let index=0;index<actual.length;index++)for(const mutate of [
  rows=>rows.push(rows[index]),rows=>{rows[index]+=' changed';},
 ]){const changed=[...actual];mutate(changed);assert.throws(()=>assertDispatchDelta(changed),{code:'ERR_ASSERTION'});}
 assert.throws(()=>assertDispatchDelta([...actual,'js/new.js:1:1: source-context: New row']),{code:'ERR_ASSERTION'});
});

function materialState(m,materials,textures){
 const id=(value,list)=>{if(value===null||value===undefined)return null;if(!list.includes(value))list.push(value);return list.indexOf(value);};
 return {id:id(m,materials),type:m.type,name:m.name,color:m.color?.getHex(),emissive:m.emissive?.toArray(),emissiveIntensity:m.emissiveIntensity,
  opacity:m.opacity,transparent:m.transparent,side:m.side,depthWrite:m.depthWrite,depthTest:m.depthTest,
  map:id(m.map,textures),emissiveMap:id(m.emissiveMap,textures),roughness:m.roughness,metalness:m.metalness};
}
function capture(mod,tier,{canvas=true,legacy=false}={}){
 const r=recording({omitEmpty:false}),night=[],materials=[],textures=[],random=[];
 const saved=Math.random,savedDocument=globalThis.document;let state=7351;
 if(!canvas)globalThis.document=undefined;
 Math.random=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;const value=state/4294967296;random.push(value);return value;};
 const claims=[],colliders=[],scene=new THREE.Group(),calls=[];
 const external=new THREE.MeshLambertMaterial({color:0x123456});
 let groups;
 try{
  groups=mod.buildGeneralSites(scene,{THREE,tier,groundHeight:(x,z)=>2+(x-z)/100000,nightMaterials:night,
   canvasFactory:canvas?r.canvas:null,claimPoly:(...args)=>claims.push(args),addCollider:(...args)=>colliders.push(args),
   ...(legacy?{signMaterial:function(text){calls.push({args:[...arguments],type:typeof text});return external;}}:{})});
  const meshes=groups.flatMap(group=>group.children.map(m=>({name:m.name,position:m.position.toArray(),rotation:m.rotation.toArray(),castShadow:m.castShadow,receiveShadow:m.receiveShadow,
   geometry:{type:m.geometry.type,index:m.geometry.index?Array.from(m.geometry.index.array):null,groups:m.geometry.groups,
    attributes:Object.fromEntries(Object.entries(m.geometry.attributes).map(([key,a])=>[key,{itemSize:a.itemSize,normalized:a.normalized,array:Array.from(a.array)}]))},
   material:(Array.isArray(m.material)?m.material:[m.material]).map(mat=>materialState(mat,materials,textures))})));
  const registry=night.map(m=>materials.indexOf(m));
  const textureState=textures.map(t=>({width:t.image.width,height:t.image.height,colorSpace:t.colorSpace,anisotropy:t.anisotropy}));
  const disposals=[];
  for(const [index,m]of materials.entries())m.addEventListener('dispose',()=>disposals.push(['material',index]));
  for(const [index,t]of textures.entries())t.addEventListener('dispose',()=>disposals.push(['texture',index]));
  for(const group of groups)for(const mesh of group.children)mesh.geometry.dispose();
  for(const material of materials)material.dispose();
  assert.deepEqual(night,[],'daynight registry is empty after disposal');
  return {paint:r.ops,canvases:r.summary(),meshes,registry,textures:textureState,claims,colliders,calls,disposals,random};
 }finally{Math.random=saved;globalThis.document=savedDocument;external.dispose();}
}

const candidate=await import('../../js/lm/general_compound.js');
const baseline=await sourceModule(file,baseSource);

test('RGCLEAN3g independent dispatch T1/T3 complete paint/style/buffers/RNG/cache/disposal parity in both sessions',t=>{
 const old=globalThis.document;
 globalThis.document={...old,documentElement:{lang:'vi'},querySelectorAll:()=>[]};
 try{
  for(const lang of ['vi','en']){
   setLang(lang);
   for(const tier of [1,3]){
    for(const options of [{},{canvas:false},{legacy:true}]){
     const expected=capture(baseline,tier,options),actual=capture(candidate,tier,options);
     assert.deepEqual(actual,expected,`${lang} T${tier} ${JSON.stringify(options)}`);
     assert.ok(actual.meshes.length>0);
     t.diagnostic(JSON.stringify({lang,tier,options,paint:digest(actual.paint),buffers:digest(actual.meshes),registry:digest(actual.registry),textures:actual.textures.length,rngDraws:actual.random.length,rng:digest(actual.random)}));
    }
   }
  }
 }finally{setLang('vi');globalThis.document=old;}
});

test('RGCLEAN3g all site IDs, missing/empty slots, repeated builds and the raw legacy callback retain their shapes',async()=>{
 const registered=contentTable(data,tableFile);
 const callback=async mod=>{
  for(const tier of [1,3])for(const site of GENERAL_SITES){
   const before=baseline.sitePlan(site.id,tier),after=mod.sitePlan(site.id,tier);
   assert.deepEqual(after,before,site.id+' entire public plan');
   assert.equal(mod.sitePlan(site.id,tier),after,'plan cache identity');
   const r=recording({omitEmpty:false}),night=[],calls=[];
   const marker=new THREE.MeshLambertMaterial();
   const built=mod.buildGeneralSite(site.id,{THREE,tier,groundHeight:()=>2,canvasFactory:r.canvas,nightMaterials:night,
    signMaterial:function(text){calls.push([...arguments]);return marker;}});
   const expected=before.parts.filter(p=>p.text);
   assert.deepEqual(calls,expected.map(p=>[p.text]),site.id+' signMaterial(text), exactly one string argument');
   for(const mesh of built.children.filter(m=>m.name.endsWith('_sign')))assert.equal(mesh.material,marker);
   if(data[site.id]){
    for(const lang of ['vi','en'])assert.equal(uiPlain(contentText(registered,[site.id,'title'],lang)),data[site.id].title[lang]);
   }else{
    assert.deepEqual(calls,[]);assert.ok(!r.ops.some(o=>o.call==='fillText'));
   }
   const used=new Set(built.children.flatMap(m=>Array.isArray(m.material)?m.material:[m.material]));
   used.forEach(m=>m.dispose());marker.dispose();built.children.forEach(m=>m.geometry.dispose());assert.deepEqual(night,[]);
  }
 };
 await callback(candidate);
 // A VM realm invokes the actual module/UiText/JSON imports, with no fake mint.
 const loader=vm.compileFunction('return import(url)', ['url'],{importModuleDynamically:vm.constants.USE_MAIN_CONTEXT_DEFAULT_LOADER});
 const real=await loader(new URL(file,root).href);await callback(real);
 const factory=await sourceModule(file,source+'\nexport { materials as fixtureMaterials };');
 for(const tier of [1,3]){
  const r=recording({omitEmpty:false}),night=[];
  const materialFor=factory.fixtureMaterials({THREE,tier,nightMaterials:night,canvasFactory:r.canvas});
  for(const text of ['',null,undefined]){
   const a=materialFor({kind:'sign',text,color:0x19272d,size:[10,1.4,.14]}),b=materialFor({kind:'sign',text,color:0x19272d,size:[10,1.4,.14]});
   assert.equal(a,b);assert.equal(a.map,null);a.dispose();
  }
  assert.equal(r.ops.length,0);assert.deepEqual(night,[]);
  for(const id of Object.keys(data)){
   const part={kind:'sign',text:data[id].title.vi,size:[10,1.4,.14]};
   assert.equal(materialFor(part),materialFor({...part}));
  }
  const guests=Object.values(data).filter(row=>row.title.vi===data.I037.title.vi);
  assert.equal(guests.length,2);
  const a=materialFor({kind:'sign',text:data.I037.title.vi,size:[10,1.4,.14]});
  const b=materialFor({kind:'sign',text:data.I061.title.vi,size:[10,1.4,.14]});
  assert.equal(a,b,'duplicate site copy shares the original text/width cache');
  const wide=materialFor({kind:'sign',text:data.I037.title.vi,size:[12,1.4,.14]});assert.notEqual(a,wide);
  const live=[...night];live.forEach(m=>m.dispose());assert.deepEqual(night,[]);
 }
});

test('RGCLEAN3g registered pairs have no brand/i18n growth; unregistered and one-language controls fail',async()=>{
 assert.deepEqual(Object.keys(data).sort(),['I037','I038','I059','I061','I063']);
 assert.deepEqual(scanContentPairs(data,{file:tableFile}),[]);
 assert.deepEqual(scanContentJson(tableFile,read(tableFile)).hits,[]);
 assert.deepEqual(scanBrandText(file,source).hits,[]);
 const names=JSON.parse(read('tools/i18n_js_baseline.json')).properNames;
 const prior=new Set(scanJsLiterals(baseSource,{file,properNames:names}).map(row=>row.fingerprint));
 const current=scanJsLiterals(source,{file,properNames:names});
 assert.deepEqual(current.filter(row=>!prior.has(row.fingerprint)),[]);
 assert.ok(current.length<=prior.size);
 assert.throws(()=>contentText(data,['I037','title'],'vi'),/ui_text_unregistered/);
 const oneLanguage=structuredClone(data);delete oneLanguage.I037.title.en;
 assert.ok(scanContentPairs(oneLanguage,{file:tableFile}).length);
 const unregistered=source.replace("contentTable(GENERAL_COPY, 'content/v2/ui/general_compound_labels.json')",'GENERAL_COPY');
 assert.notEqual(unregistered,source);
 const unregisteredModule=await sourceModule(file,unregistered);
 assert.throws(()=>capture(unregisteredModule,1),/ui_text_unregistered/);
 const forged=source.replace("contentTable(GENERAL_COPY, 'content/v2/ui/general_compound_labels.json')","contentTable({I037:{title:{vi:'Tên',en:'Name'}}}, 'content/v2/ui/general_compound_labels.json')");
 assert.notDeepEqual(inspect(forged),[]);
});
