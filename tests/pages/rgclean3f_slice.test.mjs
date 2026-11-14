await import('../net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const fs=await import('node:fs');
const {execFileSync}=await import('node:child_process');
const {createHash}=await import('node:crypto');
const {createRequire}=await import('node:module');
const {Script}=await import('node:vm');
const {compileRules,selectFiles,parseSignBaseline,checkContent,releaseText}=await import('../../tools/build_pages.mjs');
const {createSourceModules,publicPlacesFromSources,classifySourceText}=await import('../../tools/source_text_context.mjs');
const {scanBrandText,scanContentJson}=await import('../../tools/ci_brand_grep.mjs');
const {scanContentPairs}=await import('../../tools/check_i18n_content.mjs');
const {scanJsLiterals}=await import('../../tools/check_i18n_js.mjs');
const {contentTable,contentText,uiUpper,uiPlain}=await import('../../js/shared/ui_text.js');
const {recording}=await import('./fixtures/rg4e/oplog.mjs');
const {makeCtx,TARGETS}=await import('../../js/lm/index.js');
const {initKit,nightMaterial}=await import('../../js/lm/kit.js');
const {groundHeightNoDeck}=await import('../../js/terrain.js');
const {setLang}=await import('../../js/i18n.js');
const root=new URL('../../',import.meta.url),file='js/lm/bvviettiep.js',tablePath='content/v2/ui/hospital_labels.json';
const BASE='c189e81ceb28a6e4f6498526b72524ed6d7530d2';
const read=p=>fs.readFileSync(new URL(p,root),'utf8');
const git=(...args)=>execFileSync('git',args,{cwd:root,encoding:'utf8',timeout:30000,maxBuffer:16<<20});
const legacy=git('show',BASE+':'+file);
const source=process.env.RGCLEAN3F_SOURCE_REF?git('show',process.env.RGCLEAN3F_SOURCE_REF+':'+file):read(file);
const sha=s=>createHash('sha256').update(s).digest('hex');
const json=value=>JSON.parse(JSON.stringify(value));
const rules=compileRules(JSON.parse(read('tools/pages_manifest.json')));
rules.signBaseline=parseSignBaseline(JSON.parse(read('tools/pages_sign_baseline.json')));
rules.publicPlaces=publicPlacesFromSources({landmarkSigns:read('tools/pano_loop/sign_generic.mjs'),landmarks:read('js/landmarks.js'),soIndex:read('content/v2/so_index.json')});
const tracked=git('ls-files','--cached','--others','--exclude-standard').trim().split('\n');
const shipped=new Set(selectFiles([...new Set(tracked)],rules).files.filter(p=>/\.(?:m?js|html)$/.test(p)));
function configured(value){
 return {...rules,sourceModules:createSourceModules({list:()=>shipped,read:p=>shipped.has(p)?p===file?value:read(p):null})};
}
function inspect(value){
 const r=configured(value),context=classifySourceText({path:file,source:value,publicPlaces:r.publicPlaces,modules:r.sourceModules});
 return {context,errors:checkContent(file,releaseText(file,value).check,r,value).errors};
}
function rows(value,context){
 const seen=new Map();
 return context.signs.filter(n=>n.unknown).map(n=>{
  const expression=value.slice(n.start,n.end),key=JSON.stringify([expression,n.reason]),occurrence=(seen.get(key)||0)+1;seen.set(key,occurrence);
  return {start:n.start,end:n.end,line:n.line,column:n.column,expression,reason:n.reason,occurrence};
 });
}
const dispatch=[{start:10066,end:10070,line:118,column:309,expression:'text',reason:'Unsupported call in text flow',occurrence:1}];
function assertClean(value){
 const {context,errors}=inspect(value);
 assert.deepEqual(errors,[],file+' entire release source');
 assert.deepEqual(rows(value,context),[],file+' entire source-context family');
 assert.deepEqual(context.errors,[]);
 assert.deepEqual(context.uiText.contentRefs.map(r=>({api:r.api,path:r.path})),[{api:'contentTable',path:tablePath}]);
 assert.equal(context.uiText.sinks.filter(s=>s.api==='drawUiText').length,1);
 assert.match(value,/uiUpper\(contentText\(HOSPITAL_LABELS, 'title', 'vi'\)\)/);
 assert.match(value,/g\.measureText\(uiPlain\(text\)\)/);
}

test('RGCLEAN3f whole hospital source clears the one dispatch expression through real shipped proofs',()=>{
 assert.equal(sha(legacy),'30dce8c64531ab935797bb083e0b8d5d269f20a1c43054696b920c61886f9fbd');
 const base=inspect(legacy);
 assert.deepEqual(base.errors,[file+':118:309: source-context: Unsupported call in text flow']);
 assert.deepEqual(rows(legacy,base.context),dispatch);
 assertClean(source);
});

test('RGCLEAN3f frozen expression/reason/occurrence oracle rejects added, removed, changed and duplicate rows',()=>{
 const actual=rows(legacy,inspect(legacy).context);
 for(const alter of [r=>r.push({...r[0],start:0,end:4}),r=>r.splice(0,1),r=>{r[0].reason='changed reason';},r=>{r[0].occurrence=2;},r=>r.push({...r[0]})]){
  const bad=json(actual);alter(bad);assert.throws(()=>assert.deepEqual(bad,dispatch),{code:'ERR_ASSERTION'});
 }
});

test('RGCLEAN3f restoring each text expression or bypassing registration fails the whole source gate',()=>{
 const oldExpression="'Bệnh viện Hữu nghị Việt Tiệp'.toUpperCase()";
 const changes=[
  ["uiUpper(contentText(HOSPITAL_LABELS, 'title', 'vi'))",oldExpression],
  ['drawUiText(g,text,','g.fillText(uiPlain(text),'],
  ['g.measureText(uiPlain(text))','g.measureText(text)'],
  ["contentTable(HOSPITAL_COPY, 'content/v2/ui/hospital_labels.json')",'HOSPITAL_COPY'],
 ];
 for(const [from,to]of changes){assert.ok(source.includes(from),from);assert.throws(()=>assertClean(source.replace(from,to)),{code:'ERR_ASSERTION'},to);}
 for(const suffix of ["\ng.fillText(unreviewed,0,0);","\ng.fillText('UNREVIEWED WORD',0,0);"])
  assert.throws(()=>assertClean(source+suffix),{code:'ERR_ASSERTION'});
});

test('RGCLEAN3f paired registered copy adds no brand or JS i18n fingerprint; one-language and unregistered controls fail',()=>{
 const table=JSON.parse(read(tablePath));
 assert.deepEqual(Object.keys(table),['title']);
 assert.equal(table.title.vi,/'([^']+)'\.toUpperCase\(\)/.exec(legacy)[1]);
 assert.equal(table.title.en,'Viet Tiep Friendship Hospital');
 assert.ok(table.title.vi.trim()&&table.title.en.trim());
 assert.deepEqual(scanContentPairs(table,{file:tablePath}),[]);
 assert.deepEqual(scanContentJson(tablePath,read(tablePath)).hits,[]);
 assert.deepEqual(scanBrandText(file,source).hits,[]);
 const {properNames}=JSON.parse(read('tools/i18n_js_baseline.json'));
 assert.deepEqual(scanJsLiterals(source,{file,properNames}),[],'NX126 inventory remains zero');
 assert.throws(()=>contentText(table,'title','vi'),/ui_text_unregistered/);
 for(const bad of [{title:{vi:table.title.vi}},{title:{vi:table.title.vi,en:''}},{title:{vi:table.title.vi+' {ward}',en:table.title.en}}])assert.ok(scanContentPairs(bad,{file:tablePath}).length);
 const registered=contentTable(table,tablePath);
 for(const lang of ['vi','en'])assert.equal(uiPlain(uiUpper(contentText(registered,'title',lang))),table.title[lang].toLocaleUpperCase('vi').normalize('NFC'));
});

// Both loaders execute the complete source with real repo dependencies and the
// actual JSON import; only VM's module linkage is supplied by this fixture.
let moduleSerial=0;
async function loadSource(value,mode){
 const directory=new URL('js/lm/',root),serial=moduleSerial++;
 if(mode==='direct'&&value===read(file))return import(new URL(file+'?rgclean3f='+serial,root));
 const imports=[...value.matchAll(/\bfrom\s*(['"])([^'"\n]+)\1/g)];
 const resolve=spec=>spec==='three'?new URL('lib/three.module.js',root):new URL(spec,directory);
 if(mode==='vm'){
  const dependencies=new Map();
  for(const [, ,spec]of imports){
   const namespace=await import(resolve(spec),spec.endsWith('.json')?{with:{type:'json'}}:{});
   dependencies.set(spec,spec.endsWith('.json')?namespace.default:{__esModule:true,...namespace});
  }
  const require=createRequire(new URL('tools/qa/package.json',root));
  const code=require('esbuild').transformSync(value,{format:'cjs',platform:'node',target:'node24'}).code;
  const module={exports:{}};
  new Script('(function(require,module,exports){'+code+'\n})',{filename:file}).runInThisContext()(
   spec=>{assert.ok(dependencies.has(spec),'real import '+spec);return dependencies.get(spec);},module,module.exports);
  return module.exports;
 }
 const rewritten=value.replace(/(\bfrom\s*)(['"])([^'"\n]+)\2/g,(all,start,quote,spec)=>start+quote+resolve(spec).href+quote);
 return import('data:text/javascript;base64,'+Buffer.from(rewritten+'\n// fixture '+serial).toString('base64'));
}
function capture(mod,hi,lang){
 const originalDocument=globalThis.document,originalOffscreen=globalThis.OffscreenCanvas,originalRandom=Math.random;
 const rec=recording({omitEmpty:false}),random=[],materials=[];let state=7351;
 const oldLang=originalDocument?.documentElement?.lang||'vi';
 globalThis.document={...originalDocument,...rec.doc,documentElement:{lang},querySelectorAll:()=>[]};
 globalThis.OffscreenCanvas=undefined;
 Math.random=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;const n=state/4294967296;random.push(n);return n;};
 try{
  setLang(lang);
  const world={lmMasses:[],facadeMats:[],roadNet:null};initKit(world);
  function build(){
   const {k,pend}=makeCtx('bvviettiep',TARGETS.bvviettiep,{world,LAND_H:2,groundHeightNoDeck,colliders:[],addCollider(){},lmSolid(){},lmSolids:[]},null);
   k.hi=hi;k.tier=hi?3:1;
   const info=mod.build(k);
   return {info,pend};
  }
  assert.equal(mod.default.build,mod.build);
  assert.deepEqual(Object.keys(mod.default).sort(),['build','suppress']);
  assert.deepEqual(Object.keys(mod).sort(),['build','default','suppress']);
  const first=build(),ops=json(rec.ops),before=rec.ops.length,second=build();
  assert.equal(rec.ops.length,before,'material cache does not repaint');
  for(let i=0;i<first.pend.builders.length;i++)for(const [key,{m}]of first.pend.builders[i].custom){
   assert.strictEqual(m,second.pend.builders[i].custom.get(key).m,'cached '+key);
   if(key==='sign'){
    assert.strictEqual(m.map,m.emissiveMap,'sign day/night share texture');
    const night=nightMaterial(m);assert.strictEqual(night,nightMaterial(m));
    assert.strictEqual(night.map,m.map);assert.strictEqual(night.emissiveMap,m.map);
    assert.ok(world.facadeMats.includes(m));assert.equal(world.facadeMats.filter(x=>x===m).length,1);
   }
   const tex=t=>t?{width:t.image.width,height:t.image.height,colorSpace:t.colorSpace,anisotropy:t.anisotropy,wrapS:t.wrapS,wrapT:t.wrapT,repeat:t.repeat.toArray(),offset:t.offset.toArray(),flipY:t.flipY}:null;
   materials.push({key,name:m.name,type:m.type,color:m.color.getHex(),emissive:m.emissive.getHex(),emissiveIntensity:m.emissiveIntensity,map:tex(m.map),emissiveMap:tex(m.emissiveMap)});
  }
  const buffers=first.pend.builders.flatMap(B=>[...B.bufs]);
  const snapshot=json({ops,materials,buffers,metadata:{info:first.info,solids:first.pend.solids,colliders:first.pend.colliders,plants:first.pend.plants,terraces:first.pend.terraces},random});
  const drawn=ops.filter(o=>o.call==='fillText');assert.equal(drawn.length,1);
  const expected=/'([^']+)'\.toUpperCase\(\)/.exec(legacy)[1].toUpperCase().normalize('NFC');
  assert.equal(drawn[0].args[0],expected,'fixed real-world sign in '+lang);
  assert.ok(ops.filter(o=>o.call==='measureText').length>1,'shrinking loop exercised');
  assert.equal(drawn[0].style.textAlign,'center');assert.equal(drawn[0].style.textBaseline,'middle');
  return snapshot;
 }finally{
  Math.random=originalRandom;globalThis.document=originalDocument;globalThis.OffscreenCanvas=originalOffscreen;
  if(originalDocument){originalDocument.documentElement??={};originalDocument.querySelectorAll??=()=>[];setLang(oldLang);}
 }
}
for(const hi of [false,true])for(const mode of ['direct','vm'])test(`RGCLEAN3f T${hi?3:1} ${mode}: independent BASE paint/style/buffers/material cache/RNG parity in both sessions`,async()=>{
 const cases={};
 for(const lang of ['vi','en']){
  const before=capture(await loadSource(legacy,mode),hi,lang),after=capture(await loadSource(source,mode),hi,lang);
  assert.deepEqual(after,before,'full independent BASE capture '+mode+' '+lang);
  cases[lang]={paint:sha(JSON.stringify(after.ops)),buffers:sha(JSON.stringify(after.buffers)),materials:sha(JSON.stringify(after.materials)),metadata:sha(JSON.stringify(after.metadata)),rng:sha(JSON.stringify(after.random)),operations:after.ops.length,rngDraws:after.random.length};
 }
 assert.deepEqual(cases.en,cases.vi);
 if(process.env.RGCLEAN3F_EVIDENCE)fs.writeFileSync(process.env.RGCLEAN3F_EVIDENCE+`/parity-T${hi?3:1}-${mode}.json`,JSON.stringify({base:BASE,cases},null,2)+'\n');
});
