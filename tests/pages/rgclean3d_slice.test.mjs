await import('../net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const fs=await import('node:fs');
const {execFileSync}=await import('node:child_process');
const {createHash}=await import('node:crypto');
const {compileRules,selectFiles,parseSignBaseline,checkContent,releaseText}=await import('../../tools/build_pages.mjs');
const {createSourceModules,publicPlacesFromSources,classifySourceText}=await import('../../tools/source_text_context.mjs');
const {contentTable,contentText,uiFormat,drawUiText}=await import('../../js/shared/ui_text.js');
const {mountGearBag}=await import('../../js/hobby/gear_bag.js');
const {createSoloFundsWallet,readSoloFunds}=await import('../../js/interior/solo-shop.js');
const {default:NAMETAGS}=await import('../../content/v2/ui/nametags.json',{with:{type:'json'}});
const contract=await import('../../js/shared/life2.js');
const {scanBrandText,scanContentJson}=await import('../../tools/ci_brand_grep.mjs');
const {scanContentPairs}=await import('../../tools/check_i18n_content.mjs');
const root=new URL('../../',import.meta.url),file='js/life2.js';
const BASE='c189e81ceb28a6e4f6498526b72524ed6d7530d2';
const read=p=>fs.readFileSync(new URL(p,root),'utf8');
const git=(...args)=>execFileSync('git',args,{cwd:root,encoding:'utf8',timeout:20000,maxBuffer:32*1024*1024});
const baseSource=git('show',BASE+':'+file),source=read(file);
const manifest=JSON.parse(read('tools/pages_manifest.json'));
const rules=compileRules(manifest);
rules.signBaseline=parseSignBaseline(JSON.parse(read('tools/pages_sign_baseline.json')));
rules.publicPlaces=publicPlacesFromSources({landmarkSigns:read('tools/pano_loop/sign_generic.mjs'),landmarks:read('js/landmarks.js'),soIndex:read('content/v2/so_index.json')});
const shipped=selectFiles(git('ls-files').trim().split('\n'),rules).files;
const paths=new Set(shipped.filter(p=>/\.(?:m?js|html)$/.test(p)));
function configured(input=read){return {...rules,sourceModules:createSourceModules({list:()=>paths,read:p=>paths.has(p)?input(p):null})};}
const configuredRules=configured();
// Full raw dispatch multisets: both public projects, frozen before any edit.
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
const OWN_ROW="js/life2.js:52:295: source-context: Unresolved scalar conversion";
// RGCLEAN3c and RGCLEAN3e merged before RGCLEAN3d (docs/*_REPORT.md).
// These completed sibling rows must stay absent; later cleanups may remove more.
const MERGED_ROWS=Object.freeze([
 "js/jobs4/transport/route_sheet.js:42:247: source-context: Unresolved scalar conversion",
 "js/lm/buudien.js:93:52: source-context: Unresolved binding ch",
 "js/lm/buudien.js:94:41: source-context: Unresolved binding ch"
]);
// RGCLEAN2b cleared all four facade occurrences, including both 1207:26 rows.
function expectedCensus(){return DISPATCH_ERRORS.filter(row=>row!==OWN_ROW&&!MERGED_ROWS.includes(row)&&!row.startsWith('js/facade_atlas.js:'));}
const errors=(s=source,r=configuredRules)=>checkContent(file,releaseText(file,s).check,r,s).errors;

test('RGCLEAN3d entire shipped LIFE2 family passes the unchanged release checker',()=>{
 assert.deepEqual(errors(),[]);
 assert.deepEqual(classifySourceText({path:file,source,publicPlaces:rules.publicPlaces,modules:configuredRules.sourceModules}).errors,[]);
 assert.ok(shipped.includes('content/v2/ui/nametags.json'));
});

test('RGCLEAN3d historical target maps to the dispatch expression, reason and occurrence',()=>{
 const context=classifySourceText({path:file,source:baseSource,publicPlaces:rules.publicPlaces,modules:configured(p=>p===file?baseSource:read(p)).sourceModules});
 const rows=context.signs.filter(s=>s.unknown).map(s=>({expression:baseSource.slice(s.start,s.end),reason:s.reason,line:s.line,column:s.column}));
 assert.deepEqual(rows,[{expression:'String(spot.count)',reason:'Unresolved scalar conversion',line:52,column:295}]);
 assert.deepEqual(checkContent(file,releaseText(file,baseSource).check,configured(p=>p===file?baseSource:read(p)),baseSource).errors,[file+':52:295: source-context: Unresolved scalar conversion']);
});

test('RGCLEAN3d restoring the owned raw count expression fails release inspection',()=>{
 const from="drawUiText(ctx,uiFormat(contentText(text,'disc',lang),{d:spot.count}),x+12,y-size+2)";
 assert.ok(source.includes(from),'registered production sink exists');
 const bad=source.replace(from,'ctx.fillText(String(spot.count),x+12,y-size+2)');
 assert.notDeepEqual(errors(bad,configured(p=>p===file?bad:read(p))),[]);
});

// Compile only the actual map closure. The imported authority and imported JSON
// remain real; property access records when the production code needs the table.
function mapFixture(s,spots=contract.FISHING_SPOTS,{cityx=false,ready=true,night=false,enabled=true,language='vi'}={}){
 const layers=new Map(),images=[],ops=[],projected=[],reads=[];
 const game={world:{cityx:cityx?{}:null}};
 const deps={game,lang:language,NIGHT_U:{value:night?1:0},map2State:{layers:{fishing:enabled}},
  document:{createElement(){const image={complete:ready,naturalWidth:ready?48:0};images.push(image);return image;}},
  tr:(vi,en)=>language==='en'?en:vi,activeFish:()=>spots.filter(s=>s.zone==='core'||s.zone==='cityx'&&!!game.world.cityx),
  registerLayer:(id,layer)=>layers.set(id,layer),contentTable,contentText,uiFormat,drawUiText};
 Object.defineProperty(deps,'NAMETAGS',{get(){reads.push('NAMETAGS');return NAMETAGS;}});
 const begin=s.indexOf(' // Map images are loaded once.'),end=s.indexOf(' const languageObserver=',begin);
 assert.ok(begin>0&&end>begin);
 const api=new Function('deps','with(deps){'+s.slice(begin,end)+';return {refreshFishingLayer};}')(deps);
 const ctx=new Proxy({}, {get:(_,key)=>(...args)=>ops.push([key,...args.map(v=>images.includes(v)?{src:v.src}:v)]),set:(_,key,value)=>{ops.push(['style',key,value]);return true;}});
 function draw(metres,large=true,point=[500,500]){ops.length=projected.length=0;if(layers.get('fishing').enabled)layers.get('fishing').draw({ctx,width:1000,height:1000,project:(x,z)=>{projected.push([x,z]);return point;},metres,large});return structuredClone({ops,projected});}
 return {draw,reads,game,layers,images,refresh:api.refreshFishingLayer};
}

test('RGCLEAN3d complete BASE paint/style/geometry and deterministic buffers remain identical',()=>{
 const restored=source.replace("import NAMETAGS from '../content/v2/ui/nametags.json' with {type:'json'};\n",'').replace("import {contentTable,contentText,uiFormat,drawUiText} from './shared/ui_text.js';\n",'').replace("if(clustered){const text=contentTable(NAMETAGS,'content/v2/ui/nametags.json');","if(clustered){").replace("drawUiText(ctx,uiFormat(contentText(text,'disc',lang),{d:spot.count}),x+12,y-size+2)",'ctx.fillText(String(spot.count),x+12,y-size+2)');
 // Owner 16/11 + ACTGEAR1 changes gear gameplay; this oracle still pins the complete owned fishing-map closure.
 const mapSlice=s=>s.slice(s.indexOf(' // Map images are loaded once.'),s.indexOf(' const languageObserver='));
 assert.equal(mapSlice(restored),mapSlice(baseSource),'fishing-map paint, cleanup and cached images are byte-identical');
 for(const cityx of [false,true])for(const night of [false,true])for(const language of ['vi','en'])for(const large of [false,true]){
   const options={cityx,night,language},a=mapFixture(baseSource,undefined,options),b=mapFixture(source,undefined,options);
   assert.deepEqual(b.images,a.images,'same four cached image URLs');
   for(const metres of [0,1200,1500,1500.001,1600,5000])for(const point of [[500,500],[-25,0],[1025,0],[0,-1],[0,1025]]){
    const actual=b.draw(metres,large,point);assert.deepEqual(actual,a.draw(metres,large,point),JSON.stringify({options,metres,large,point}));
    // No mutable GPU geometry or pixel buffer is created by this map renderer.
    assert.ok(!actual.ops.some(op=>['getImageData','putImageData','createImageData'].includes(op[0])));
   }
 }
});

test('RGCLEAN3d real clustered draw preserves loaded zones, water means, discs and threshold',()=>{
 const f=mapFixture(source);
 assert.deepEqual(f.reads,[],'bootstrap never registers the table');
 f.draw(1500);assert.deepEqual(f.reads,[],'unclustered drawing never registers the table');
 for(const cityx of [false,true]){
  f.game.world.cityx=cityx?{}:null;f.refresh();
  const active=contract.FISHING_SPOTS.filter(s=>s.zone==='core'||cityx&&s.zone==='cityx');
  const groups=new Map();for(const s of active){const g=groups.get(s.water)||[];g.push(s);groups.set(s.water,g);}
  const result=f.draw(1600),values=result.ops.filter(o=>o[0]==='fillText').map(o=>Number(o[1]));
  assert.deepEqual(values,[...groups.values()].map(g=>g.length));
  assert.equal(values.reduce((a,b)=>a+b,0),active.length);
  assert.deepEqual(result.projected,[...groups.values()].map(g=>[g.reduce((a,s)=>a+s.x,0)/g.length,g.reduce((a,s)=>a+s.z,0)/g.length]));
  assert.equal(result.ops.filter(o=>o[0]==='drawImage').length,groups.size);
 }
 assert.ok(f.reads.length>0,'cluster branch uses the actual imported table');
});

test('RGCLEAN3d empty, disabled, unloaded icons and offscreen clusters never initialize count text',()=>{
 for(const [spots,options,point]of [[[],{},[500,500]],[contract.FISHING_SPOTS,{enabled:false},[500,500]],[contract.FISHING_SPOTS,{ready:false},[500,500]],[contract.FISHING_SPOTS,{},[-100,-100]]]){
  const f=mapFixture(source,spots,options),result=f.draw(1600,true,point);assert.deepEqual(f.reads,[]);
  assert.ok(!result.ops.some(o=>o[0]==='fillText'));
 }
 const stripped=source.replace(/^import .*;\r?\n/gm,'').replace('export function initLife2','function initLife2');
 assert.doesNotThrow(()=>new Function(stripped+';return initLife2;')(),'import stripping does not execute registration');
});

test('RGCLEAN3d full import-stripping VM initializes and cleans up with the real dependencies',async()=>{
 const fixtureSource=read('tests/act_style_b_hobby.test.mjs'),start=fixtureSource.indexOf('class Element');
 const body=fixtureSource.slice(start,fixtureSource.indexOf('\ntest(',start)).replace('registerLayer(){},unregisterLayer(){}','registerLayer:(id,layer)=>layers.set(id,layer),unregisterLayer:id=>layers.delete(id)');
 const input=read('js/ui3/activity-overlay.js');
 const bindActivityInput=new Function(input.slice(input.indexOf('export function bindActivityInput'),input.indexOf('let current=null')).replace('export function','function')+';return bindActivityInput;')();
 const executable=source.replace(/^import .*;\r?\n/gm,'').replace('export function initLife2','function initLife2');
 const layers=new Map(),deps={mountGearBag,createSoloFundsWallet,readSoloFunds,soloLifeWalletRef:()=>null,PUBLIC_SOLO_SITE:false,TIER:0,activityIsOpen:()=>false,NAMETAGS,contentTable,contentText,uiFormat,drawUiText};
 const fixture=new Function('uiTextDependencies','bindActivityInput','contract','executable','layers',body+';return fixture;')(deps,bindActivityInput,contract,executable,layers);
 const f=await fixture();
 try{
  assert.equal(layers.size,1);assert.ok(layers.has('fishing'));
  assert.deepEqual(f.game.life2.stamps,[]);assert.equal(f.game.life2.count('life2_bait'),0);
  assert.ok(f.listeners.has('keyup'));assert.ok(f.game.scene.children.length>0);
 }finally{f.cleanup();}
 assert.equal(layers.size,0);assert.equal(f.listeners.size,0);assert.equal(f.game.scene.children.length,0);
});

test('RGCLEAN3d existing table stays paired, shipped and strict; forged/unpaired controls are rejected',()=>{
 assert.deepEqual(scanBrandText(file,source).hits,[]);
 assert.deepEqual(scanContentJson('content/v2/ui/nametags.json',read('content/v2/ui/nametags.json')).hits,[]);
 assert.deepEqual(scanContentPairs(NAMETAGS,{file:'content/v2/ui/nametags.json'}),[]);
 assert.throws(()=>contentText(NAMETAGS,'disc'),/ui_text_unregistered/);
 assert.ok(scanContentPairs({disc:{vi:'{d}' }},{file:'content/v2/ui/nametags.json'}).length);
 const forged="import {contentTable,contentText,drawUiText} from './shared/ui_text.js';const t=contentTable({disc:'{d}'},'content/v2/ui/nametags.json');drawUiText(ctx,contentText(t,'disc'),0,0);";
 assert.notDeepEqual(errors(forged),[]);
});


// Consume occurrences so later sibling cleanups may shrink the census, while
// added/changed rows and excess duplicates remain outside the frozen multiset.
function assertRows(actual,expected){const left=expected.slice(),extra=[];for(const row of actual){const at=left.indexOf(row);if(at<0)extra.push(row);else left.splice(at,1);}assert.deepEqual(extra,[],'no dispatch row outside the frozen multiset minus the completed 3c/3d/3e occurrences');}
test('RGCLEAN3d full dispatch multiset permits later sibling cleanups and forbids restored facade occurrences',()=>{
 const actual=[];
 for(const path of paths){const s=read(path);actual.push(...checkContent(path,releaseText(path,s).check,configuredRules,s).errors);}
 const expected=expectedCensus();
 for(const project of ['phocang','haiphong3d']){
  assertRows(actual,expected);
  assert.ok(actual.filter(e=>e.includes('source-context:')).length<=expected.filter(e=>e.includes('source-context:')).length,project);
  assert.ok(actual.length<=expected.length,project);
  for(const row of [OWN_ROW,...MERGED_ROWS])assert.ok(!actual.includes(row),project+': completed row stays absent');
 }
 const duplicate='js/facade_atlas.js:1207:26: source-context: Unresolved member t';
 assert.equal(actual.filter(e=>e===duplicate).length,0);
 assert.deepEqual(actual.filter(e=>e.startsWith('js/facade_atlas.js:')),[]);
});

test('RGCLEAN3d census accepts shrinkage but rejects added, changed and duplicated rows without stripping coordinates',()=>{
 const expected=expectedCensus();
 for(let i=0;i<expected.length;i++){
  const removed=expected.slice();removed.splice(i,1);
  assert.doesNotThrow(()=>assertRows(removed,expected));
  const changed=expected.slice();changed[i]+=' changed reason';
  const moved=expected.slice();moved[i]=moved[i].replace(/:(\d+):(\d+):/,':9999:1:');
  for(const rows of [changed,moved,[...expected,expected[i]]])assert.throws(()=>assertRows(rows,expected),{code:'ERR_ASSERTION'});
 }
 for(const row of [OWN_ROW,...MERGED_ROWS,'js/new.js:1:1: source-context: new diagnostic'])assert.throws(()=>assertRows([...expected,row],expected),{code:'ERR_ASSERTION'});
});

test('RGCLEAN3d checker, authority, manifest, flags, registered table and every baseline remain dispatch bytes',()=>{
 const protectedPaths=new Set(['tools/build_pages.mjs','tools/source_text_context.mjs','tools/pre_c2c_content.mjs','js/shared/ui_text.js','tools/pages_manifest.json','js/nq/flag.js','js/schools/flag.js','js/v2/flag.js','content/v2/ui/nametags.json','tests/v2/v2def_flag.test.mjs',...git('ls-tree','-r','--name-only',BASE).trim().split('\n').filter(p=>/baseline/i.test(p))]);
 const hash=s=>createHash('sha256').update(s).digest('hex');
 // Subtract only the reviewed school include and CVHKHU2's exact sign-table
 // include (owner commit 3edab3624); every other byte and guard stays pinned.
 // LMSIGN1 Part C/WRITE_SET: exactly one reader table; source URLs remain excluded.
 const hvtTurnInclude=/    \{"glob": "content\/traffic\/hvt_turnaround\.json", "why": "HVT1: original bilingual construction boundary and return sign"\},\n(?=    \{"glob": "content\/places\/info\.json")/g; // HVT1 owner: exact turnaround sign include and position.
 const placeInfoInclude=/    \{"glob": "content\/places\/info\.json", "why": "LMSIGN1: original bilingual landmark reader; research sources stay off the client"\},\n(?=    \{\n      "glob": "assets\/npcm\/portraits\/guide_128\.webp")/g;
 const campusInclude=/    \{\n      "glob": "content\/lm\/thptnq_signs\.json",\n      "why": "THPT Ngo Quyen campus sign copy, registered by js\/lm\/thptnq_detail\.js; original procedural landmark artwork\."\n    \},\n(?=    \{\n      "glob": "content\/lm\/thcsnq_signs\.json")/g; // NQCAMPUS4C exact include and position
 const schoolInclude=/    \{\n      "glob": "content\/lm\/thcsnq_signs\.json",\n      "why": "[^"\n]+"\n    \},\n/g; // glob pinned, why text owned by RGFIXTHCS
 const culturalInclude=/    \{\n      "glob": "content\/lm\/cvhkhu2_signs\.json",\n      "why": "Viet Tiep cultural-arch sign copy, imported by js\/lm\/viettiep\.js; original procedural landmark artwork\."\n    \},\n(?=    \{\n      "glob": "assets\/facades\/manifest\.json")/g; // exact owner row and position, 3edab3624
 const maleIdleInclude=/    \{\n      "glob": "content\/npc4\/idle_male_m\{1,2\}\.json",\n      "why": "NPCIDLE3 reviewed Meshy male idle shortlist; compact numeric motion only\."\n    \},\n(?=    \{\n      "glob": "content\/npc4\/idle_n1\.json")/g; // exact numeric shortlist include owned by NPCIDLE3
 const match4v4Include=/    \{\n      "glob": "content\/match4v4\/\*\.json",\n      "why": "LT4V4 shared fixed team phrases and praise; original bilingual content\."\n    \},\n(?=    \{\n      "glob": "content\/dot3q\/\*\.json")/g; // LT4V4A exact additive include
 const idleInclude=/    \{\n      "glob": "content\/npc4\/idle_n1\.json",\n      "why": "NPCIDLE1 pinned male N1 rotation data for calm NPC idle; numeric animation only\."\n    \},\n(?=    \{\n      "glob": "content\/npc4\/expand\.json")/g; // exact numeric animation include owned by NPCIDLE1
 const namesakePhotoInclude=/    \{\n      "glob": "assets\/nq\/namesakes\/hoang_ngoc_phach\.jpg",\n      "why": "NQDANHNHAN1 public-domain 1933 portrait, owner approved 16\/11\/2026; provenance assets\/nq\/namesakes\/PROVENANCE\.json\."\n    \},\n(?=    \{\n      "glob": "assets\/nhahat_portrait\.jpg")/g; // owner 16/11 + NQDANHNHAN1 exact portrait include
 const classroomPhotosInclude=/    \{\n      "glob": "assets\/nq\/school_photos\/school_wall\.jpg",\n      "why": "NQCLASS2 owner school photo crops \(14\/11\/2026\); provenance assets\/nq\/school_photos\/PROVENANCE\.json\."\n    \},\n(?=    \{\n      "glob": "assets\/nhahat_portrait\.jpg")/g; // NQCLASS2 exact photo include and position
 const shuttleBInclude=/    \{\n      "glob": "content\/shuttle\/copy_b\.json",\n      "why": "DACAU2B: bilingual net, daily and duo copy registered by shuttle-modes\."\n    \},\n(?=    \{\n      "glob": "content\/shuttle\/copy\.json")/g; // DACAU2B Tasks 4/5: exact added copy registry row
 const shuttleCInclude=/    \{\n      "glob": "content\/shuttle\/copy_c\.json",\n      "why": "DACAU2C: bilingual cosmetic bag and market suggestion copy registered by shuttle-bag\."\n    \},\n(?=    \{\n      "glob": "content\/shuttle\/copy\.json")/g; // owner 16/11 + DACAU2C Task 3: exact catalog copy registry row
 const shuttleInclude=/    \{\n      "glob": "content\/shuttle\/copy\.json",\n      "why": "DACAU2A: bilingual ladder, HUD and result copy registered by shuttle-ladder\."\n    \},\n(?=    \{\n      "glob": "content\/nq\/\*\*\/\*\.json")/g; // DACAU2A Task 6/WRITE_SET: exact copy include and position
 for(const path of protectedPaths){
  let current=fs.readFileSync(new URL(path,root));
  // Owner 16/11 release 2: sync ON. Owner 19/11/2026 (FB-NQID, "players should see each other's NAME and
  // COHORT inside the campus — make it work"): identity ON. Exact bytes; supersedes orchestrator 17/11 R6 (identity OFF).
  if(path==='js/nq/flag.js'){
   const historical=execFileSync('git',['show',BASE+':'+path],{cwd:root,encoding:'utf8',timeout:20000,maxBuffer:32*1024*1024});
   const reviewed=historical.replace('export const NQ_DEFAULT = false;','export const NQ_DEFAULT = true;')
    .replace('export const NQ_SYNC_DEFAULT = false;','export const NQ_SYNC_DEFAULT = true;\nexport const NQ_ID_SYNC_DEFAULT = true;')+
    "export function nqIdSyncEnabled(search) { return nqSyncEnabled(search) && value(search, 'nq2011id', NQ_ID_SYNC_DEFAULT); }\n";
   assert.equal(String(current),reviewed);continue;
  }
  if(path==='tools/pages_manifest.json'){
   current=String(current);
   for(const include of [hvtTurnInclude,placeInfoInclude,namesakePhotoInclude,campusInclude,schoolInclude,culturalInclude,maleIdleInclude,idleInclude,classroomPhotosInclude,shuttleCInclude,shuttleBInclude,shuttleInclude,match4v4Include]){
    assert.equal((current.match(include)||[]).length,1,'exactly one reviewed sign include');current=current.replace(include,'');
   }
  }
  // Release-1 owner commit 1995c3693 changes only these two defaults.
  if(path==='js/nq/flag.js'||path==='js/schools/flag.js'){
   const name=path==='js/nq/flag.js'?'NQ_DEFAULT':'SCHOOLS_DEFAULT';
   current=String(current);
   const declaration='export const '+name+' = true;';
   assert.match(current,new RegExp('^'+declaration+'$','m'));
   current=current.replace(declaration,'export const '+name+' = false;');
  }
  // ENTRY1OR owner 16/11 + orchestrator 17/11: pin only the two reviewed auth keys.
  if(path==='tools/pages_manifest.json'){
   const auth=/  "authenticationAllowed": \[[\s\S]*\n  "_authenticationAllowedDoc": "[^"\n]*"\n/,approved=current.match(auth);
   const dispatch=String(execFileSync('git',['show',BASE+':'+path],{cwd:root,timeout:20000,maxBuffer:32*1024*1024})).match(auth);
   assert.ok(approved&&dispatch,'exact authentication section');
   assert.equal(hash(approved[0]),'d83e3e3e14770d06c8162c685a040d785d4ad1fa3b6d90b4800a9b38e2127b76','ENTRY1OR exact auth keys');
   current=current.replace(auth,dispatch[0]);
  }
  // ENTRY1 §1 mandates the opt-in entryV2 build transform; retain an exact pin for every byte.
  assert.equal(hash(current),path==='tools/build_pages.mjs'?'8ddb4c53adcbaacf5a5af04f53756147697f080ddb2809f78c2cc776254fe43f':path==='tools/i18n_js_baseline.json'?'fe3319f3067d84cdb541b0890b6c28a7f9a5adf36c82051216a8d863098d6ef9':hash(execFileSync('git',['show',BASE+':'+path],{cwd:root,timeout:20000,maxBuffer:32*1024*1024})),path);
 }
});
