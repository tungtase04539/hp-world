await import('../net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {readFileSync,readdirSync}=await import('node:fs');
const {createHash}=await import('node:crypto');
const {spawnSync}=await import('node:child_process');
const {fileURLToPath}=await import('node:url');
const {Script}=await import('node:vm');
const {gunzipSync}=await import('node:zlib');
const {compileRules,selectFiles,parseSignBaseline,checkContent,releaseText}=await import('../../tools/build_pages.mjs');
const {createSourceModules,publicPlacesFromSources,classifySourceText}=await import('../../tools/source_text_context.mjs');
const {contentTable,contentText,uiPlain,isUiText}=await import('../../js/shared/ui_text.js');

const {recording,hash}=await import('./fixtures/rg4e/oplog.mjs');
const {makeCtx,TARGETS,obbOf}=await import('../../js/lm/index.js');
const {groundHeightNoDeck}=await import('../../js/terrain.js');
const {setLang}=await import('../../js/i18n.js');
const {scanBrandText,scanContentJson}=await import('../../tools/ci_brand_grep.mjs');
const {scanContentPairs}=await import('../../tools/check_i18n_content.mjs');
const root=new URL('../../',import.meta.url),file='js/lm/ubnd.js';
const read=p=>readFileSync(new URL(p,root),'utf8');
const sha=value=>createHash('sha256').update(value).digest('hex');
const walk=(dir='')=>readdirSync(new URL(dir||'.',root),{withFileTypes:true}).flatMap(e=>e.name.startsWith('.')||e.name==='node_modules'?[]:e.isDirectory()?walk(dir+e.name+'/'):[dir+e.name]);
const paths=walk();
function sourceRules(overrides={}) {
 const rules=compileRules(JSON.parse(read('tools/pages_manifest.json')));
 rules.signBaseline=parseSignBaseline(JSON.parse(read('tools/pages_sign_baseline.json')));
 rules.publicPlaces=publicPlacesFromSources({landmarkSigns:read('tools/pano_loop/sign_generic.mjs'),landmarks:read('js/landmarks.js'),soIndex:read('content/v2/so_index.json')});
 const selected=new Set(selectFiles(paths,rules).files.filter(p=>/\.(?:m?js|html)$/.test(p)));
 rules.sourceModules=createSourceModules({list:()=>selected,read:p=>selected.has(p)?overrides[p]??read(p):null});
 return {rules,selected};
}
const {rules,selected}=sourceRules();
const check=(p,s=read(p),configured=rules)=>checkContent(p,releaseText(p,s).check,configured,s).errors;
const table=contentTable(JSON.parse(read('content/v2/ui/landmark_labels.json')),'content/v2/ui/landmark_labels.json');
// Independent captures from pinned dispatch 743446303526f3c989fa98b6c5481ee1dbdffe8d.
const BASE_ERRORS=[
  "js/cellsink.js:163:128: source-context: Unresolved signage callee binding",
  "js/cellsink.js:163:134: source-context: Unresolved signage callee binding",
  "js/cellsink.js:163:137: source-context: Unresolved signage callee binding",
  "js/cellsink.js:164:57: source-context: Unresolved signage callee binding",
  "js/cellsink.js:164:63: source-context: Unresolved signage callee binding",
  "js/cellsink.js:164:85: source-context: Unresolved signage callee binding",
  "js/facade_atlas.js:1207:26: source-context: Unresolved member t",
  "js/facade_atlas.js:1207:26: source-context: Unresolved member t",
  "js/facade_atlas.js:417:16: source-context: Unresolved member t",
  "js/facade_atlas.js:417:64: source-context: Unresolved member t",
  "js/interior/special/chosat.js:118:151: source-context: Non-string sign input",
  "js/interior/special/kit.js:80:42: source-context: Unresolved binding line",
  "js/interior/special/nhahat.js:45:88: source-context: Non-string sign input",
  "js/interior/special/nhahat.js:84:102: source-context: Non-string sign input",
  "js/interior/special/nhahat.js:84:37: source-context: Branch-dependent sign text",
  "js/interior/special/nhahat.js:84:72: source-context: Non-string sign input",
  "js/interior/special/nhahat.js:84:86: source-context: Branch-dependent sign text",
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
];
// Exact immutable BASE source, compressed only to keep this fixture compact.
const BASE_SOURCE=gunzipSync(Buffer.from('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','base64')).toString('utf8');
assert.equal(sha(BASE_SOURCE),'61c60fb4fe56ce47205c2585149efa6a7892b64e9e9670cd4793dba78a617760');
// Reviewed sibling source changes: RGCLEAN3hF / THCSNQ2, also recorded by CIFIX103 f6aa429e2.
const DISPATCH_UNCHANGED={
  // HFF 07e2d56af (18/11/2026) adds terrace ceiling/camera-only walls (terraceWalls) to the shared kit. Dispatch bytes
  // were 4fe5734e…e50a3; tests/hf1811_repin_provenance.test.mjs proves the new bytes are those plus exactly that block.
  // FLAGGAME: optional flag dimensions; exact replay in hf1811_repin_provenance.test.mjs.
  "js/lm/kit.js": "a19ca5eaa092376d04f24691bf25d5d5dcfc891653b5edca27ffa524e523e456",
  // RGCLEAN3hF 2757dcba and THCSNQ2 ae657d60 intentionally replace these dispatch sources.
  "js/lm/school_kit.js": "794826a93d3c594accd74447854a6d26f0597a2a1ce2c579d0efe02478ae3ace",
  // THCSNQ1 tasks 1-5: exact source delta is checked in thcsnq1_provenance.test.mjs.
  "js/lm/thcsnq.js": "00b4684c3eba74eb446153df0e4a478ddfbb66fd5b628e5a52f4ce84793d0cd0",
  "js/lm/thcstp.js": "9a8c7483aadee95509f2204f2dc98d804fd3d0e200e15ebf2774308dff7764d8"
};
// Frozen JSON.stringify({vi,en}) hashes of all 12 dispatch pairs. That table's
// whole-file SHA was d57654c6123fdfa9fbb6ec85e6f1bc4173838bb3018c59b4e0886d0708266493;
// later sibling keys (including CENTRALSTRIP's fuel) may extend it.
const DISPATCH_LABEL_PAIRS={
  dennghe:'e1bffeae57257d400d4208be02dba2f030ac1dba4b9acf57b4d1807b44c98022',
  dinhhk:'ac71794a4997b9da06888b119da299c00c17ac218c3c9aeefeed6084139ec03d',
  heritage:'2ea6d72b525fef6ccef09d64e871e4922ccafaa02c63b581398853d0e1e02282',
  chuahang:'d5175fe2abbc00982b12c1fa127bafe9c26b36b37390543d6846883610c32849',
  cinema:'08162cdda677670a83826c64d6bce931ca57490c2e0ae7ee80e0163f9e50fcc1',
  thcsnq:'a06745bdffec93063a4d2615f643459e8fff0a8e81ef2d00f3c4764087ab4f1a',
  thcstp:'a587dee44e4c1706a94a30a4b14c6866ef60aa63752f8493dc7bbb9f99a25fb5',
  ubnd:'3a7d966c8df54e4bcf4663d8ceffd90af514673cc1dd0834ba36ba05795483bc',
  guesthouse:'3b421485827eeb869f552cd12dc75a90717e3e77471bed566a998641f297a2f9',
  office:'e107580e898fa7a6440a53313c1fec73d7447f84b2b382570f8eb6e5ed2ab348',
  petrol:'c9f0826f57dfb36eb68adabc58d034c57ce90312ea24e5ec9eef13f875ba5e6c',
  dummy:'965ab54cb406328b61a00f6e9c96df85d84c80096c4c65bc6934dda4ac8f84f2'
};
function sameLandmarkPairs(labels) {
 const path='content/v2/ui/landmark_labels.json';
 for(const [key,digest]of Object.entries(DISPATCH_LABEL_PAIRS)){
  assert.ok(Object.hasOwn(labels,key),path+': '+key);
  assert.equal(sha(JSON.stringify({vi:labels[key].vi,en:labels[key].en})),digest,path+': '+key+' vi/en');
 }
 assert.deepEqual(scanContentPairs(labels,{file:path}),[]);
 const registered=contentTable(labels,path);
 for(const lang of ['vi','en']){
  const text=contentText(registered,'ubnd',lang);
  assert.ok(isUiText(text));assert.equal(uiPlain(text),labels.ubnd[lang]);
 }
}
const OWN_ROW='js/lm/ubnd.js:204:37: source-context: Non-string sign input';
const expected=BASE_ERRORS.filter(row=>!row.startsWith('js/facade_atlas.js:')),ownIndex=expected.indexOf(OWN_ROW);
assert.ok(ownIndex>=0);assert.equal(expected.lastIndexOf(OWN_ROW),ownIndex);expected.splice(ownIndex,1);
// Sibling cleanups may remove dispatch rows; consume each raw occurrence so no new row or extra duplicate can pass.
const sameRows=actual=>{
 const left=expected.slice(),extra=[];
 for(const row of actual){const at=left.indexOf(row);if(at<0)extra.push(row);else left.splice(at,1);}
 assert.deepEqual(extra,[],'no row outside the frozen dispatch multiset minus the owned UBND occurrence');
};
// Replay the immutable pre-slice UBND source against the SAME shipped siblings.
// Their existing findings remain visible; this slice must remove exactly its own row.
function sameCensus(actual,legacy) {
 const residual=legacy.slice(),at=residual.indexOf(OWN_ROW);
 assert.ok(at>=0,'the frozen UBND source must reproduce the owned occurrence');
 assert.equal(residual.lastIndexOf(OWN_ROW),at,'exactly one owned legacy occurrence');
 residual.splice(at,1);
 assert.deepEqual(actual.slice().sort(),residual.sort(),'whole shipped multiset loses exactly the owned UBND occurrence');
}
function collectCensus(mode) {
 const env={...process.env,RGCLEAN3J_CENSUS:mode};delete env.NODE_TEST_CONTEXT;
 // Release each whole-family parser graph on close, before the next scan/runtime check.
 const result=spawnSync(process.execPath,[fileURLToPath(import.meta.url)],{cwd:root,env,encoding:'utf8',timeout:120000,maxBuffer:8*1024*1024});
 assert.equal(result.status,0,result.stderr||result.stdout);return JSON.parse(result.stdout);
}
function moduleUrl(file,source,overrides={}) {
 const directory=new URL('.',new URL(file,root));
 const rewritten=source.replace(/(\bfrom\s*|\bimport\s*\(\s*)(['"])([^'"\n]+)\2/g,(all,start,quote,spec)=>{
  const resolved=overrides[spec]??(spec==='three'?new URL('lib/three.module.js',root).href:spec.startsWith('three/addons/')?new URL('lib/jsm/'+spec.slice(13),root).href:spec.startsWith('.')?new URL(spec,directory).href:null);
  return resolved?start+quote+resolved+quote:all;
 });
 return 'data:text/javascript;base64,'+Buffer.from(rewritten).toString('base64');
}
let captureSerial=0;
async function captureUbnd(source,session) {
 const kitUrl=moduleUrl('js/lm/kit.js',read('js/lm/kit.js')+'\n// independent cache '+session+' '+captureSerial++);
 const kit=await import(kitUrl);
 const ubnd=await import(moduleUrl('js/lm/ubnd.js',source,{'./kit.js':kitUrl}));
 const r=recording({omitEmpty:false}),old=globalThis.document;
 r.doc.documentElement={lang:session};r.doc.querySelectorAll=()=>[];
 globalThis.document=r.doc;
 try {
  setLang(session);
  const {k,pend}=makeCtx('ubnd',TARGETS.ubnd,{world:{lmMasses:[],facadeMats:[],roadNet:null},LAND_H:2,groundHeightNoDeck,colliders:[],addCollider(){},lmSolid(){},lmSolids:[]},{add(){}});
  const inputs=[];
  k.sign=(title,options)=>{inputs.push({title:isUiText(title)?uiPlain(title):title,sub:isUiText(options.sub)?uiPlain(options.sub):options.sub,titleUi:isUiText(title),subUi:isUiText(options.sub),style:{...options,sub:undefined}});return kit.signMaterial(title,options);};
  const info=await ubnd.build(k);
  const raw={paint:r.ops.slice(),geometry:pend.builders.map(B=>({frame:B.f,bufs:[...B.bufs],custom:[...B.custom].map(([key,{tile,raw,m}])=>[key,{tile,raw,name:m.name,width:m.map.image.width,height:m.map.image.height}]),tris:B.tris})),info,solids:pend.solids,colliders:pend.colliders,plants:pend.plants,terraces:pend.terraces};
  const options={sub:contentText(table,'ubnd','en'),w:2048,h:128,bg:'#e6cd7e',fg:'#584e38',border:'',serif:false};
  const m=k.sign(contentText(table,'ubnd','vi'),options),before=r.ops.length;
  const built=pend.builders.flatMap(B=>[...B.custom]).find(([key])=>key==='sign')[1].m;
  assert.strictEqual(m,built,'the real builder and legacy k.sign share exactly the same material/cache entry');
  assert.strictEqual(kit.signMaterial(table.ubnd.vi,{...options,sub:table.ubnd.en}),m);
  assert.strictEqual(kit.signMaterial(contentText(table,'ubnd','vi'),options),m);
  assert.equal(r.ops.length,before,'legacy and UiText cache hits repaint nothing');
  const emptyStart=r.ops.length;
  const empty=kit.signMaterial(contentText(table,'ubnd','vi'),{...options,sub:''});
  assert.strictEqual(kit.signMaterial(table.ubnd.vi,{...options,sub:''}),empty);
  raw.emptyPaint=r.ops.slice(emptyStart);
  assert.deepEqual(raw.emptyPaint.filter(o=>o.call==='fillText').map(o=>o.args[0]),[table.ubnd.vi]);
  const random=kit.rng(0x12345678);raw.rng=Array.from({length:128},()=>random());
  return {raw,inputs,summary:{paint:hash(raw.paint),geometry:hash(raw.geometry),info:hash(raw.info),solids:hash(raw.solids),colliders:hash(raw.colliders),plants:hash(raw.plants),terraces:hash(raw.terraces),emptyPaint:hash(raw.emptyPaint),rng:hash(raw.rng),draws:raw.paint.filter(o=>o.call==='fillText').map(o=>({text:o.args[0],at:o.args.slice(1),style:o.style})),flags:raw.info.layout.flags,detail:raw.info.detail}};
 }finally {globalThis.document=old;}
}

async function verifyRuntime() {
 const tier=String(process.env.HP_TIER||3);
 for(const session of ['vi','en']){
  const result=await captureUbnd(read(file),session);
  const baseline=await captureUbnd(BASE_SOURCE,session);
  assert.deepEqual(result.raw,baseline.raw,session+' exact BASE paint, buffers, poles, flags, empty subtitle and RNG');
  assert.deepEqual(result.summary,baseline.summary);
  assert.deepEqual(result.summary.draws.map(row=>row.text),[table.ubnd.vi,table.ubnd.en]);
  assert.equal(result.summary.flags.length,9);
  assert.equal(result.inputs[0].titleUi,true);assert.equal(result.inputs[0].subUi,true);
  assert.deepEqual(result.inputs[0].style,{sub:undefined,w:2048,h:128,bg:'#e6cd7e',fg:'#584e38',border:'',serif:false});
 }
}
if(['legacy','current'].includes(process.env.RGCLEAN3J_CENSUS)) {
 const input=process.env.RGCLEAN3J_CENSUS==='legacy'?BASE_SOURCE:read(file);
 const configured=sourceRules({[file]:input}).rules;
 console.log(JSON.stringify([...selected].flatMap(p=>check(p,p===file?input:read(p),configured))));
} else if(process.env.RGCLEAN3J_RUNTIME==='1') {
 await verifyRuntime();console.log('UBND runtime parity T'+process.env.HP_TIER+' vi/en PASS');
} else {
 function assertCaller(source) {
  assert.deepEqual(check(file,source,sourceRules({[file]:source}).rules),[]);
  for(const lang of ['vi','en'])assert.ok(source.includes("contentText(LANDMARK_LABELS, 'ubnd', '"+lang+"')"));
 }
 test('RGCLEAN3j whole UBND source uses the registered title/subtitle and clears every owned finding',()=>{
  assertCaller(read(file));
  const context=classifySourceText({path:file,source:read(file),publicPlaces:rules.publicPlaces,modules:rules.sourceModules});
  assert.equal(context.signs.filter(s=>s.unknown).length,0);
  assert.match(read(file),/contentTable\(LANDMARK_CONTENT, 'content\/v2\/ui\/landmark_labels\.json'\)/);
  for(const lang of ['vi','en'])assert.ok(read(file).includes("contentText(LANDMARK_LABELS, 'ubnd', '"+lang+"')"));
 });
 test('RGCLEAN3j full shipped multiset loses exactly the owned occurrence against frozen UBND source and the same siblings',()=>{
  const before=collectCensus('legacy'),actual=collectCensus('current');sameCensus(actual,before);
  assert.equal(actual.length,before.length-1);
  assert.ok(!actual.includes(OWN_ROW),'the owned UBND occurrence remains absent');
 });
 test('RGCLEAN3j subset census oracle permits removals and rejects every excess duplicate, changed or added row',()=>{
  sameRows(expected);sameRows([]);
  for(let i=0;i<expected.length;i++){
   const removed=expected.slice();removed.splice(i,1);assert.doesNotThrow(()=>sameRows(removed));
   assert.throws(()=>sameRows([...expected,expected[i]]),{code:'ERR_ASSERTION'});
   const changed=expected.slice();changed[i]+=' changed reason';assert.throws(()=>sameRows(changed),{code:'ERR_ASSERTION'});
  }
  assert.throws(()=>sameRows([...expected,OWN_ROW]),{code:'ERR_ASSERTION'});
  assert.throws(()=>sameRows([...expected,'js/lm/ubnd.js:1:1: source-context: new row']),{code:'ERR_ASSERTION'});
 });
 test('RGCLEAN3jFU advanced dispatch accepts sibling removals and retains raw row identity and multiplicity',()=>{
  const advanced=expected.slice();
  for(const row of [
   'js/jobs4/transport/route_sheet.js:42:247: source-context: Unresolved scalar conversion',
   'js/life2.js:52:295: source-context: Unresolved scalar conversion',
   'js/lm/buudien.js:93:52: source-context: Unresolved binding ch',
   'js/lm/buudien.js:94:41: source-context: Unresolved binding ch',
   'js/lm/bvviettiep.js:118:309: source-context: Unsupported call in text flow',
   'js/lm/rap78.js:74:34: source-context: Non-string sign input',
   'js/lm/rap78.js:76:40: source-context: Computed/spread/method object flow',
   'js/lm/rap78.js:89:46: source-context: Non-string sign input',
  ]){const at=advanced.indexOf(row);assert.ok(at>=0,row);advanced.splice(at,1);}
  assert.doesNotThrow(()=>sameRows(advanced));
  const twice='js/facade_atlas.js:1207:26: source-context: Unresolved member t';
  assert.throws(()=>sameRows([...advanced,twice]),{code:'ERR_ASSERTION'});
  const once=advanced.slice();once.splice(once.indexOf(twice),1);assert.doesNotThrow(()=>sameRows(once));
  assert.throws(()=>sameRows([...advanced,twice.replace(':1207:26:',':1208:26:')]),{code:'ERR_ASSERTION'});
  assert.throws(()=>sameRows([OWN_ROW]),{code:'ERR_ASSERTION'});
 });
 test('RGCLEAN3j restoring either raw expression or the original options object fails the whole-source caller gate',()=>{
  const source=read(file),legacy="const signName = { vi: 'ỦY BAN NHÂN DÂN THÀNH PHỐ HẢI PHÒNG', en: 'HAI PHONG CITY PEOPLE’S COMMITTEE' };";
  for(const lang of ['vi','en']){
   const from="contentText(LANDMARK_LABELS, 'ubnd', '"+lang+"')";
   assert.ok(source.includes(from));
   const bad=source.replace(from,'signName.'+lang).replace("  B.use('sign',",'  '+legacy+"\n  B.use('sign',");
   assert.throws(()=>assertCaller(bad),{code:'ERR_ASSERTION'},lang+' raw expression must fail the same caller gate');

  }
  const old="{ sub: signName.en, w: 2048, h: 128, bg: '#e6cd7e', fg: '#584e38', border: '', serif: false }";
  const bad=source.replace(/\{ sub: contentText\(LANDMARK_LABELS, 'ubnd', 'en'\), w: 2048[^\n]+?serif: false \}/,old).replace("  B.use('sign',",'  '+legacy+"\n  B.use('sign',");
  assert.notEqual(bad,source);assert.throws(()=>assertCaller(bad),{code:'ERR_ASSERTION'});
  const historical=bad.replace("signMaterial(contentText(LANDMARK_LABELS, 'ubnd', 'vi'),",'k.sign(signName.vi,');
  assert.notDeepEqual(check(file,historical,sourceRules({[file]:historical}).rules),[],'original injected options expression remains refused');
 });
 test('RGCLEAN3j shared kit remains clear and school family/table bytes retain dispatch state',()=>{
  assert.deepEqual(check('js/lm/kit.js'),[]);
  for(const [p,digest]of Object.entries(DISPATCH_UNCHANGED))assert.equal(sha(read(p)),digest,p);
  const labels=JSON.parse(read('content/v2/ui/landmark_labels.json'));
  sameLandmarkPairs(labels);
  const sibling={...labels,rgclean3jfufu:{vi:'Nhãn kiểm thử',en:'Test label'}};
  assert.doesNotThrow(()=>sameLandmarkPairs(sibling),'valid sibling pairs may extend the dispatch table');
  for(const key of Object.keys(DISPATCH_LABEL_PAIRS)){
   for(const lang of ['vi','en']){
    const changed=structuredClone(sibling);changed[key][lang]+='!';
    assert.throws(()=>sameLandmarkPairs(changed),{code:'ERR_ASSERTION'},key+' '+lang+' dispatch bytes remain pinned');
   }
   const removed=structuredClone(sibling);delete removed[key];
   assert.throws(()=>sameLandmarkPairs(removed),{code:'ERR_ASSERTION'},key+' must remain present');
  }
  const one=structuredClone(sibling);delete one.rgclean3jfufu.en;
  assert.throws(()=>sameLandmarkPairs(one),{code:'ERR_ASSERTION'},'new sibling pairs must retain both languages');
  const mismatch=structuredClone(sibling);mismatch.rgclean3jfufu.vi+=' {name}';
  assert.throws(()=>sameLandmarkPairs(mismatch),{code:'ERR_ASSERTION'},'new sibling pairs must retain placeholder parity');
  assert.deepEqual(check('js/lm/school_kit.js'),[],'RGCLEAN3hF clears both registered campus inputs');
 });
 for(const tier of [1,3])test('RGCLEAN3j independent BASE paint/style/buffers/flags/cache/RNG parity, both sessions, empty legacy subtitle T'+tier,()=>{
  const r=spawnSync(process.execPath,[fileURLToPath(import.meta.url)],{cwd:root,env:{...process.env,HP_TIER:String(tier),RGCLEAN3J_RUNTIME:'1'},encoding:'utf8',timeout:120000,maxBuffer:8*1024*1024});
  assert.equal(r.status,0,r.stderr||r.stdout);assert.match(r.stdout,/vi\/en PASS/);
 });
 test('RGCLEAN3j VM uses real UiText imports and the shipped registered table',async()=>{
  const {HI,hipRoof,clockFace,signMaterial}=await import('../../js/lm/kit.js');
  const {LM_POLY}=await import('../../js/landmark_polys.js');const {LM_FACE}=await import('../../js/mapdata.js');
  const source=read(file).replace(/^import .*;\r?$/gm,'').replace('export function build(','function build(').replace('export default { build, suppress };','build;');
  const {k,pend}=makeCtx('ubnd',TARGETS.ubnd,{world:{lmMasses:[],facadeMats:[],roadNet:null},LAND_H:2,groundHeightNoDeck},{add(){}});
  const real=k.sign,seen=[];assert.strictEqual(real,signMaterial,'legacy public API identity');
  const observe=(title,options)=>{seen.push([isUiText(title),isUiText(options.sub),uiPlain(title),uiPlain(options.sub)]);return real(title,options);};
  k.sign=observe;
  const build=new Script(source,{filename:file}).runInNewContext({HI,hipRoof,clockFace,signMaterial:observe,obbOf,LM_POLY,LM_FACE,LANDMARK_CONTENT:table,contentTable,contentText});
  const info=await build(k);assert.deepEqual(seen,[[true,true,table.ubnd.vi,table.ubnd.en]]);
  const baseline=await captureUbnd(BASE_SOURCE,'vi');
  assert.equal(hash(JSON.parse(JSON.stringify(info))),baseline.summary.info);
  assert.ok(pend.builders.length>0);
 });
 test('RGCLEAN3j registered paired copy is shipped and strictly scanned; unregistered/one-language controls fail',()=>{
  const path='content/v2/ui/landmark_labels.json';
  assert.deepEqual(selectFiles([path],rules).files,[path]);
  assert.deepEqual(scanBrandText(file,read(file)).hits,[]);assert.deepEqual(scanContentJson(path,read(path)).hits,[]);
  assert.deepEqual(scanContentPairs(JSON.parse(read(path)),{file:path}),[]);
  assert.throws(()=>contentText(JSON.parse(read(path)),'ubnd'),/ui_text_unregistered/);
  const one=JSON.parse(read(path));delete one.ubnd.en;assert.ok(scanContentPairs(one,{file:path}).length);
  const forged=read(file).replace("contentTable(LANDMARK_CONTENT, 'content/v2/ui/landmark_labels.json')", "contentTable({ubnd:{vi:'Tên',en:'Name'}}, 'content/v2/ui/landmark_labels.json')");
  assert.notDeepEqual(check(file,forged,sourceRules({[file]:forged}).rules),[]);
 });
}
