await import('../net/register.mjs');
const {default: test} = await import('node:test');
const {default: assert} = await import('node:assert/strict');
const {readFileSync} = await import('node:fs');
const {execFileSync} = await import('node:child_process');
const {createHash} = await import('node:crypto');
const {fileURLToPath} = await import('node:url');
const {compileRules,selectFiles,parseSignBaseline,checkContent,releaseText} = await import('../../tools/build_pages.mjs');
const {createSourceModules,publicPlacesFromSources,classifySourceText} = await import('../../tools/source_text_context.mjs');
const {contentTable,contentText,isUiText,uiPlain} = await import('../../js/shared/ui_text.js');
const {scanBrandText,scanContentJson} = await import('../../tools/ci_brand_grep.mjs');
const {scanContentPairs} = await import('../../tools/check_i18n_content.mjs');
const root = new URL('../../',import.meta.url);
const read = file => readFileSync(new URL(file,root),'utf8');
const FILE='js/lm/school_kit.js';
const BASE='200088bcfcd95df085bf83dc6fbbaa597782e38d';
// Frozen legacy block; reconstruction is certified against the full dispatch SHA.
const REGISTERED_IMPORTS=String.raw`import LANDMARK_CONTENT from '../../content/v2/ui/landmark_labels.json' with { type: 'json' };
import { contentTable, contentText } from '../shared/ui_text.js';

const CAMPUS_LABELS = contentTable(LANDMARK_CONTENT, 'content/v2/ui/landmark_labels.json');
`;
const REGISTERED_CALL=String.raw`  const titleId = options.title === CAMPUS_LABELS.thcsnq.vi ? 'thcsnq' : 'thcstp';
  const subtitleId = options.subtitle === CAMPUS_LABELS.thcsnq.en ? 'thcsnq' : 'thcstp';
  const absentSubtitle = options.subtitle === undefined || options.subtitle === '';
  if (CAMPUS_LABELS[titleId].vi !== options.title || !absentSubtitle && CAMPUS_LABELS[subtitleId].en !== options.subtitle) {
    throw TypeError('school_text_unknown');
  }
  const lettering = signMaterial(contentText(CAMPUS_LABELS, titleId, 'vi'), {
    sub: absentSubtitle ? '' : contentText(CAMPUS_LABELS, subtitleId, 'en'),
    w: 2048, h: 256, bg: '#28457d', fg: '#fff0cf', serif: false, border: '#e8d29e',
  });
  B.use('school_sign', lettering)`;
const LEGACY_CALL=String.raw`  const sign = k.sign(options.title, { sub: options.subtitle, w: 2048, h: 256, bg: '#28457d', fg: '#fff0cf', serif: false, border: '#e8d29e' });
  B.use('school_sign', sign)`;
function legacySchoolSource(source){
 const before=source.replace(REGISTERED_IMPORTS,'').replace(REGISTERED_CALL,LEGACY_CALL).replace("import { hash2, COL, signMaterial } from './kit.js';","import { hash2, COL } from './kit.js';");
 assert.equal(createHash('sha256').update(before).digest('hex'),'929ef2d0873481b61ce0d8ca5837760a602b6ed6f2c13fced0d13f5c1e19289d','complete immutable dispatch source');
 return before;
}
// Frozen from the complete dispatch BASE, before any edit. Duplicates are intentional.
const DISPATCH_ERRORS=[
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
  "js/lm/bvviettiep.js:118:309: source-context: Unsupported call in text flow",
  "js/lm/general_compound.js:158:69: source-context: Unresolved member text",
  "js/lm/school_kit.js:175:23: source-context: Unresolved member title",
  "js/lm/school_kit.js:175:38: source-context: Non-string sign input",
  "js/lm/ubnd.js:204:37: source-context: Non-string sign input",
  "js/ui/tour-postcard.js:71:164: source-context: Unresolved scalar conversion",
  "js/ui/tour-postcard.js:83:13: source-context: Unresolved scalar conversion",
  "js/v2/street_events.js:119:60: source-context: Unresolved scalar conversion",
  "js/v2/street_events.js:190:29: source-context: Unresolved scalar conversion"
];
const OWN_ERRORS=[
  "js/lm/school_kit.js:175:23: source-context: Unresolved member title",
  "js/lm/school_kit.js:175:38: source-context: Non-string sign input"
];
const OWN_ROWS=[
  {
    "expression": "options.title",
    "reason": "Unresolved member title",
    "occurrence": 1,
    "line": 175,
    "column": 23,
    "start": 9429,
    "end": 9442
  },
  {
    "expression": "{ sub: options.subtitle, w: 2048, h: 256, bg: '#28457d', fg: '#fff0cf', serif: false, border: '#e8d29e' }",
    "reason": "Non-string sign input",
    "occurrence": 1,
    "line": 175,
    "column": 38,
    "start": 9444,
    "end": 9549
  }
];
function minusOccurrences(rows,removed){
 const result=rows.slice();
 for(const item of removed){const at=result.indexOf(item);assert.ok(at>=0,'missing owned occurrence: '+item);result.splice(at,1);}
 return result;
}
let EXPECTED;let LEGACY_ALL;
const files=execFileSync('git',['ls-files','--cached','--others','--exclude-standard'],{cwd:root,encoding:'utf8',timeout:30000,maxBuffer:8*1024*1024}).trim().split('\n');
function configure(override={}){
 const input=file=>Object.hasOwn(override,file)?override[file]:read(file);
 const rules=compileRules(JSON.parse(input('tools/pages_manifest.json')));
 rules.signBaseline=parseSignBaseline(JSON.parse(input('tools/pages_sign_baseline.json')));
 rules.publicPlaces=publicPlacesFromSources({landmarkSigns:input('tools/pano_loop/sign_generic.mjs'),landmarks:input('js/landmarks.js'),soIndex:input('content/v2/so_index.json')});
 const paths=selectFiles([...new Set(files)],rules).files.filter(p=>/\.(?:m?js|html)$/.test(p));
 rules.sourceModules=createSourceModules({list:()=>paths,read:input});
 return {rules,paths,input};
}
function errors(file,configured=current){const s=configured.input(file);return checkContent(file,releaseText(file,s).check,configured.rules,s).errors;}
// Self-relative census: the same tree with the legacy k.sign school source, minus exactly the two owned rows.
// Retain only raw diagnostics; the legacy parser graph must be collectible
// before constructing/scanning the current graph (the old pair used ~4 GB RSS).
LEGACY_ALL=(()=>{
 const configured=configure({[FILE]:legacySchoolSource(read(FILE))});
 return configured.paths.flatMap(file=>errors(file,configured));
})();
EXPECTED=minusOccurrences(LEGACY_ALL,OWN_ERRORS).sort();
const current=configure();
function cleanSource(source){assert.ok(source.includes("signMaterial(contentText(CAMPUS_LABELS, titleId, 'vi')"),'registered title at material API');assert.ok(source.includes("sub: absentSubtitle ? '' : contentText(CAMPUS_LABELS, subtitleId, 'en')"),'registered optional subtitle');assert.deepEqual(errors(FILE,configure({[FILE]:source})),[],'whole school source must clear BOTH findings');}

test('RGCLEAN3hF requires the whole campus source to clear with the real shipped provider',()=>{
 cleanSource(read(FILE));
 assert.deepEqual(errors('js/lm/kit.js'),[],'upstream a remains clear');
 const registered=classifySourceText({path:FILE,source:read(FILE),publicPlaces:current.rules.publicPlaces,modules:current.rules.sourceModules});
 assert.deepEqual(registered.errors,[]);
 assert.deepEqual(registered.signs.filter(row=>row.unknown),[]);
 assert.ok(registered.uiText.contentRefs.some(ref=>ref.path==='content/v2/ui/landmark_labels.json'));
});

test('RGCLEAN3hF entire shipped raw multiset equals the legacy-source plan minus exactly TWO owned occurrences',()=>{
 const actual=current.paths.flatMap(file=>errors(file));
 assert.deepEqual(LEGACY_ALL.filter(e=>e.startsWith(FILE+':')).sort(),OWN_ERRORS.slice().sort(),'legacy source carries exactly the two owned rows');
 assert.deepEqual(actual.slice().sort(),EXPECTED,'no added, changed, duplicate or unrelated removed diagnostic');
 assert.equal(actual.length,LEGACY_ALL.length-OWN_ERRORS.length);
 assert.equal(actual.filter(e=>e.startsWith(FILE+':')).length,0);
 assert.equal(actual.filter(e=>e.includes('source-context:')).length,LEGACY_ALL.filter(e=>e.includes('source-context:')).length-2);
});

test('RGCLEAN3hF strict multiset rejects each added, removed, changed and duplicate row',()=>{
 const exact=rows=>assert.deepEqual(rows.slice().sort(),EXPECTED);
 exact(EXPECTED);
 for(let i=0;i<EXPECTED.length;i++)for(const mutate of [
  rows=>rows.splice(i,1),rows=>rows.push(rows[i]),rows=>{rows[i]+=' changed';},
 ]){const rows=EXPECTED.slice();mutate(rows);assert.throws(()=>exact(rows),{code:'ERR_ASSERTION'});}
 assert.throws(()=>exact([...EXPECTED,'js/new.js:1:1: source-context: unexpected']),{code:'ERR_ASSERTION'});
});

test('RGCLEAN3hF the same clean-source assertion fails on pinned BASE and each restored raw expression',()=>{
 const before=legacySchoolSource(read(FILE));
 assert.throws(()=>cleanSource(before),{code:'ERR_ASSERTION'});
 const context=classifySourceText({path:FILE,source:before,publicPlaces:current.rules.publicPlaces,modules:configure({[FILE]:before}).rules.sourceModules});
 const seen=new Map();
 const rows=context.signs.filter(r=>r.unknown).map(r=>{
  const expression=before.slice(r.start,r.end),key=JSON.stringify([expression,r.reason]),occurrence=(seen.get(key)||0)+1;seen.set(key,occurrence);
  return {expression,reason:r.reason,occurrence,line:r.line,column:r.column,start:r.start,end:r.end};
 });
 assert.deepEqual(rows,OWN_ROWS,'dispatch spans map to exact expressions/reasons/occurrences');
 const source=read(FILE);
 for(const [from,to]of [
  ["contentText(CAMPUS_LABELS, titleId, 'vi')",'options.title'],
  ["absentSubtitle ? '' : contentText(CAMPUS_LABELS, subtitleId, 'en')",'options.subtitle'],
 ]){assert.ok(source.includes(from),'candidate expression: '+from);assert.throws(()=>cleanSource(source.replace(from,to)),{code:'ERR_ASSERTION'});}
});

test('RGCLEAN3hF registered existing campus content is shipped, paired, nonblank and brand clean',()=>{
 const file='content/v2/ui/landmark_labels.json',raw=JSON.parse(read(file)),table=contentTable(raw,file);
 assert.deepEqual(selectFiles([file],current.rules).files,[file]);
 assert.deepEqual(scanContentPairs(raw,{file}),[]);assert.deepEqual(scanContentJson(file,read(file)).hits,[]);
 for(const id of ['thcsnq','thcstp'])for(const lang of ['vi','en']){
  assert.ok(raw[id][lang].trim());const text=contentText(table,id,lang);assert.ok(isUiText(text));assert.equal(uiPlain(text),raw[id][lang]);
 }
 assert.deepEqual(scanBrandText(FILE,read(FILE)).hits,[]);
 assert.throws(()=>contentText(raw,'thcsnq','vi'),/ui_text_unregistered/);
 for(const id of ['thcsnq','thcstp']){const bad=structuredClone(raw);delete bad[id].en;assert.ok(scanContentPairs(bad,{file}).length);}
 const forged=read(FILE).replace(/contentTable\(LANDMARK_CONTENT, 'content\/v2\/ui\/landmark_labels.json'\)/,"contentTable({thcsnq:{vi:external,en:external}}, 'content/v2/ui/landmark_labels.json')");
 assert.notEqual(forged,read(FILE),'real import registration is present');
 assert.throws(()=>cleanSource(forged),{code:'ERR_ASSERTION'});
});

test('RGCLEAN3hF preserves export defaults and all FIVE frozen SC07 source blocks',()=>{
 // Release 1995c369, approved in bd485478: NQ/schools ON, sync/v2 still OFF.
 for(const [file,name,value]of [['js/nq/flag.js','NQ_DEFAULT',true],['js/nq/flag.js','NQ_SYNC_DEFAULT',false],['js/schools/flag.js','SCHOOLS_DEFAULT',true],['js/v2/flag.js','V2_DEFAULT',false]])assert.match(read(file),new RegExp('^export const '+name+' = '+value+';$','m'));
 const blocks=[...read('js/world.js').matchAll(/^[ \t]*\/\/ SCHOOLS2011:begin (flag|claim|init|legacy)\n([\s\S]*?)^[ \t]*\/\/ SCHOOLS2011:end\n/gm)];
 assert.deepEqual(blocks.map(m=>({kind:m[1],sha256:createHash('sha256').update(m[0]).digest('hex')})),JSON.parse(read('tests/schools/fixtures/sc07_source_blocks.json')).blocks);
 assert.deepEqual(blocks.map(m=>m[1]),['flag','flag','legacy','claim','init']);
});

// THCSNQ2 replaces this caller; retain the complete RGCLEAN3hF dispatch input
// for shared school_kit parity, independently of the new gate architecture.
const LEGACY_THCSNQ_SOURCE=String.raw`// The western teaching bar, southern wing and narrow north-east arm follow the
// Ngô Quyền polygon; the old front gate and animated flag stay in place.
import { buildSchool, schoolSuppress } from './school_kit.js';

export function build(k) {
  const signName = { vi: 'THCS NGÔ QUYỀN', en: 'NGO QUYEN SECONDARY SCHOOL' };
  return buildSchool(k, {
    title: signName.vi, subtitle: signName.en, facade: 'shutters',
    wings: [
      { edge: 3, depth: 8, floors: 3, roof: 'gable', start: 3, end: 3 },
      { edge: 4, depth: 7, floors: 2, roof: 'gable', start: 11, end: 3 },
      { edge: 9, depth: 6.5, floors: 2, roof: 'hip', start: 2, end: 2 },
      { edge: 12, depth: 5, floors: 2, roof: 'gable', start: 2, end: 4 },
    ],
  });
}
const suppress = schoolSuppress('thcsnq');
export default { build, suppress };
`;

const CAPTURE_PROGRAM=String.raw`
await import((await import('node:url')).pathToFileURL(process.argv[1]+'/tests/net/register.mjs').href);
const fs=await import('node:fs');
const {pathToFileURL}=await import('node:url');
const {createHash}=await import('node:crypto');
const vm=await import('node:vm');
const root=process.argv[1], version=process.argv[2], rootURL=pathToFileURL(root+'/');
const load=p=>import(pathToFileURL(root+'/'+p).href), read=p=>fs.readFileSync(root+'/'+p,'utf8');
const {recording}=await load('tests/pages/fixtures/rg4e/oplog.mjs');
const {sourceModule}=await load('tests/pages/rgclean3_shared.mjs');
const {makeCtx,TARGETS}=await load('js/lm/index.js');
const {groundHeightNoDeck}=await load('js/terrain.js');
const {setLang}=await load('js/i18n.js');
const {contentTable,contentText,isUiText,uiPlain}=await load('js/shared/ui_text.js');
const raw=JSON.parse(read('content/v2/ui/landmark_labels.json'));
const table=contentTable(raw,'content/v2/ui/landmark_labels.json');
const {parse}=await load('tools/gfx/patch_audit.mjs');
const digest=value=>createHash('sha256').update(JSON.stringify(value)).digest('hex');
if(createHash('sha256').update(process.argv[4]).digest('hex')!=='e2cf1a88e3e04d371bf07ee2712e0e301df4b7a4061df4dfd39db2c2074bb87a')throw Error('frozen THCS dispatch caller changed');
const material=m=>({type:m.type,name:m.name,color:m.color?.toArray(),emissive:m.emissive?.toArray(),emissiveIntensity:m.emissiveIntensity,opacity:m.opacity,transparent:m.transparent,side:m.side,vertexColors:m.vertexColors,map:m.map?{width:m.map.image?.width,height:m.map.image?.height,colorSpace:m.map.colorSpace,anisotropy:m.map.anisotropy,wrapS:m.map.wrapS,wrapT:m.map.wrapT,repeat:m.map.repeat.toArray(),offset:m.map.offset.toArray(),center:m.map.center.toArray(),rotation:m.map.rotation,minFilter:m.map.minFilter,magFilter:m.map.magFilter,generateMipmaps:m.map.generateMipmaps,premultiplyAlpha:m.map.premultiplyAlpha,flipY:m.map.flipY,unpackAlignment:m.map.unpackAlignment}:null});
const original={document:globalThis.document,random:Math.random,observe:globalThis.__rgcleanObserve};
let observedCase=null;const apiTypes=[];
globalThis.__rgcleanObserve=(title,style)=>{if(!observedCase)return;const {id,lang,subtitle}=observedCase;
 apiTypes.push({id,lang,subtitle,title:isUiText(title),secondary:style.sub===''||style.sub===undefined?'empty':isUiText(style.sub),w:style.w,h:style.h,bg:style.bg,fg:style.fg,serif:style.serif,border:style.border});
 if((isUiText(title)?uiPlain(title):title)!==raw[id].vi)throw Error('fixed VI title changed');
 if((style.sub===''||style.sub===undefined?'':isUiText(style.sub)?uiPlain(style.sub):style.sub)!==(subtitle==='paired'?raw[id].en:''))throw Error('fixed EN subtitle changed');
};
const r=recording({omitEmpty:false});
r.doc.documentElement={lang:'vi',dataset:{}};r.doc.querySelectorAll=()=>[];
globalThis.document=r.doc;
let state=7351;const random=[];
Math.random=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;const value=state/4294967296;random.push(value);return value;};
try{
 // Observe the named material API before its cache lookup, including repeats.
 const kitSource=read('js/lm/kit.js');
 const signAPI=parse(kitSource).body.find(n=>n.type==='ExportNamedDeclaration'&&n.declaration?.id?.name==='signMaterial')?.declaration;
 if(!signAPI)throw Error('signMaterial API missing');
 const hook=signAPI.body.start+1;
 const instrumented=kitSource.slice(0,hook)+'\n  globalThis.__rgcleanObserve?.(text,{w,h,bg,fg,font,serif,border,sub});'+kitSource.slice(hook);
 const kit=await sourceModule('js/lm/kit.js',instrumented+'\nexport const inspectModuleUrl=import.meta.url;export const inspectCache=()=>({materials:[..._mats],textures:[..._tex]});',rootURL);
 const schoolSource=version==='base'?process.argv[3]:read('js/lm/school_kit.js');
 const school=await sourceModule('js/lm/school_kit.js',schoolSource.replace("'./kit.js'",JSON.stringify(kit.inspectModuleUrl))+'\nexport const inspectSurfaces=()=>[...surfaces];',rootURL);
 const cases=[];
 for(const lang of ['vi','en']){
  setLang(lang);
  for(const id of ['thcsnq','thcstp'])for(const subtitle of ['paired','empty','omitted']){
   const source=id==='thcsnq'?process.argv[4]:read('js/lm/'+id+'.js');
   const exported=parse(source).body.find(n=>n.type==='ExportNamedDeclaration'&&n.declaration?.id?.name==='build').declaration;
   const fn=new vm.Script('('+source.slice(exported.start,exported.end)+')').runInNewContext({buildSchool:(_k,options)=>options});
   const options=fn({});
   if(subtitle==='empty')options.subtitle='';if(subtitle==='omitted')delete options.subtitle;
   const beforeOptions=JSON.stringify(options),start=r.ops.length,startRandom=random.length;
   const world={lmMasses:[],facadeMats:[],roadNet:null};kit.initKit(world);
   observedCase={id,lang,subtitle};
   const make=()=>{
    const {k,pend}=makeCtx(id,TARGETS[id],{world,LAND_H:2,groundHeightNoDeck},null);
    k.builder=(opt={})=>{const B=new kit.Builder(k.F,opt);pend.builders.push(B);return B;};
    k.sign=(title,style)=>kit.signMaterial(title,style);
    return {k,pend};
   };
   const a=make();
   // Replay the live Trần Phú wrapper (and the frozen THCS dispatch caller)
   // with its actual context and options on both cold and cached builds.
   const run=new vm.Script('('+source.slice(exported.start,exported.end)+')').runInNewContext({buildSchool:(k,o)=>{
    if(subtitle==='empty')o.subtitle='';if(subtitle==='omitted')delete o.subtitle;
    if(JSON.stringify(o)!==beforeOptions)throw Error('live wrapper options changed');
    const info=school.buildSchool(k,o);
    if(JSON.stringify(o)!==beforeOptions)throw Error('live wrapper options mutated');
    return info;
   }});
   const info=run(a.k);
   const meshes=[];for(const B of a.pend.builders)B.flush({add:m=>meshes.push(m)},'lmp_'+id);
   const paintEnd=r.ops.length;
   const b=make(),second=run(b.k);
   const handles=[a,b].map(({pend})=>pend.builders[0].custom.get('school_sign').m);
   observedCase=null;
   if(handles[0]!==handles[1])throw Error('campus material cache identity changed');
   if(r.ops.length!==paintEnd)throw Error('repeat build repainted a cached canvas');
   if(JSON.stringify(info)!==JSON.stringify(second)||JSON.stringify(options)!==beforeOptions)throw Error('metadata/options changed');
   const params={w:2048,h:256,bg:'#28457d',fg:'#fff0cf',serif:false,border:'#e8d29e',sub:subtitle==='paired'?raw[id].en:''};
   if(kit.signMaterial(raw[id].vi,params)!==handles[0])throw Error('legacy API cache identity changed');
   if(kit.signMaterial(contentText(table,id,'vi'),{...params,sub:subtitle==='paired'?contentText(table,id,'en'):''})!==handles[0])throw Error('UiText API cache identity changed');
   const snapshot=p=>p.builders.map(B=>({M:B.M,bufs:[...B.bufs],custom:[...B.custom].map(([key,{m,tile,raw}])=>({key,tile,raw,material:material(m)})),tris:B.tris,nearR:B.nearR}));
   cases.push({id,lang,subtitle,tier:+process.env.HP_TIER,signature:[school.buildSchool.length,school.schoolSuppress.length],paint:r.ops.slice(start),buffers:snapshot(a.pend),repeatBuffers:snapshot(b.pend),meshes:meshes.map(m=>({name:m.name,attributes:Object.fromEntries(Object.entries(m.geometry.attributes).map(([key,a])=>[key,{itemSize:a.itemSize,normalized:a.normalized,array:[...a.array]}])),index:[...m.geometry.index.array],groups:m.geometry.groups,material:material(m.material)})),metadata:{info,solids:a.pend.solids,colliders:a.pend.colliders,plants:a.pend.plants,terraces:a.pend.terraces},random:random.slice(startRandom),surfaceCache:school.inspectSurfaces().map(([key,m])=>({key,material:material(m)})),kitCache:{materials:kit.inspectCache().materials.map(([key,m])=>({key,material:material(m)})),textures:kit.inspectCache().textures.map(([key,t])=>({key,width:t.image?.width,height:t.image?.height,colorSpace:t.colorSpace,anisotropy:t.anisotropy,wrapS:t.wrapS,wrapT:t.wrapT}))}});
  }
 }
 if(r.ops.some(o=>o.call==='fillText'&&o.args[0]===''))throw Error('empty optional subtitle was painted');
 for(const [i,row]of apiTypes.entries())if(i%2===0&&version==='candidate'&&(!row.title||(row.subtitle==='paired'&&!row.secondary)))throw Error('candidate passed raw text');
 const data={root,tier:+process.env.HP_TIER,cases,apiTypes,randomDigest:digest(random),randomDraws:random.length,paintDigest:digest(r.ops)};
 console.log(JSON.stringify({tier:data.tier,cases:cases.length,randomDraws:random.length,randomDigest:data.randomDigest,paintDigest:data.paintDigest,sha256:digest(cases),typed:apiTypes.length===24&&apiTypes.every(row=>row.title&&(row.subtitle!=='paired'||row.secondary===true))}));
}finally{globalThis.document=original.document;Math.random=original.random;globalThis.__rgcleanObserve=original.observe;}
`;

test('RGCLEAN3hF T1/T3 x VI/EN real paint, buffers, geometry, cache and RNG match independent BASE',()=>{
 for(const tier of ['1','3']){
  const capture=version=>JSON.parse(execFileSync(process.execPath,['--input-type=module','--eval',CAPTURE_PROGRAM,fileURLToPath(new URL('../../',import.meta.url)).slice(0,-1),version,legacySchoolSource(read(FILE)),LEGACY_THCSNQ_SOURCE],{
   cwd:root,encoding:'utf8',timeout:180000,maxBuffer:8*1024*1024,env:{...process.env,HP_TIER:tier},
  }).trim().split('\n').at(-1));
  const before=capture('base');
  assert.equal(before.cases,12);
  assert.equal(before.typed,false,'independent legacy control must pass raw campus text first');
  const after=capture('candidate');
  assert.equal(after.cases,12);assert.equal(after.typed,true,'both campus text arguments carry real UiText');
  const {typed:oldType,...expected}=before,{typed:newType,...actual}=after;
  assert.deepEqual(actual,expected,'all paint/style/buffer/cache/RNG payloads at tier '+tier);
 }
});
