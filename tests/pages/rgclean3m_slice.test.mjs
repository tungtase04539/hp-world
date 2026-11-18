await import('../net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const fs=await import('node:fs');
const path=await import('node:path');
const {fileURLToPath,pathToFileURL}=await import('node:url');
const {execFileSync}=await import('node:child_process');
const {createHash}=await import('node:crypto');
const {runInNewContext}=await import('node:vm');
const {parse}=await import('../../tools/gfx/patch_audit.mjs');
const {checkContent,releaseText,planBuild}=await import('../../tools/build_pages.mjs');
const {classifySourceText}=await import('../../tools/source_text_context.mjs');
const {assertStageFamily,stageRules,sourceRows,sourceModule,DISPATCH,STAGE_FAMILIES}=await import('./rgclean3_shared.mjs');
const {recording}=await import('./fixtures/rg4e/oplog.mjs');
const {contentTable,contentText,uiFormat,uiPlain,isUiText}=await import('../../js/shared/ui_text.js');
const {setLang}=await import('../../js/i18n.js');
const {scanBrandText,scanContentJson}=await import('../../tools/ci_brand_grep.mjs');
const {scanContentPairs}=await import('../../tools/check_i18n_content.mjs');
const {scanJsLiterals}=await import('../../tools/check_i18n_js.mjs');
globalThis.document.documentElement??={lang:'vi'};
globalThis.document.querySelectorAll??=()=>[];
const root=fileURLToPath(new URL('../../',import.meta.url));
const BASE='743446303526f3c989fa98b6c5481ee1dbdffe8d';
const file='js/v2/street_events.js';
const git=(args,options={})=>execFileSync('git',args,{cwd:root,encoding:'utf8',timeout:120000,maxBuffer:32*1024*1024,...options});
const original=p=>git(['show',BASE+':'+p]);
const disk=p=>fs.readFileSync(path.join(root,p),'utf8');
const read=p=>p===file&&process.env.RGCLEAN3M_BASE_SOURCE==='1'?original(p):disk(p);
const source=read(file),baseSource=original(file),rules=stageRules(read);
const errors=s=>checkContent(file,releaseText(file,s).check,stageRules(p=>p===file?s:read(p)),s).errors;
const context=s=>classifySourceText({path:file,source:s,publicPlaces:rules.publicPlaces,modules:stageRules(p=>p===file?s:read(p)).sourceModules});
const digest=s=>createHash('sha256').update(s).digest('hex');

// Frozen from complete, unfiltered planBuild calls on the pinned dispatch.
// Retain raw coordinates, reasons and duplicate occurrences. No candidate
// diagnostics, historical serial totals, or coordinate stripping define this.
const DISPATCH_PLANS = Object.freeze({
  "committed:phocang": [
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
  ],
  "committed:haiphong3d": [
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
  ],
  "release:phocang": [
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
  ],
  "release:haiphong3d": [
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
  ]
});
const targets=[file+':119:60: source-context: Unresolved scalar conversion',file+':190:29: source-context: Unresolved scalar conversion'];
function assertRemoval(actual,dispatch){
 const expected=dispatch.slice();
 for(const row of targets){const index=expected.indexOf(row);assert.ok(index>=0,row);expected.splice(index,1);}
 assert.equal(actual.filter(row=>row.includes('source-context:')).length,dispatch.filter(row=>row.includes('source-context:')).length-targets.length);
 assert.equal(actual.length,dispatch.length-targets.length);
 assert.deepEqual(actual.slice().sort(),expected.sort());
}

test('RGCLEAN3m whole shipped family is clean; sibling families retain dispatch state',()=>{
 assert.equal(digest(baseSource),DISPATCH[file].sha256);
 assert.deepEqual(sourceRows(baseSource,context(baseSource)),DISPATCH[file].rows);
 assert.deepEqual(errors(source),[]);
 assert.deepEqual(sourceRows(source,context(source)),[]);
 for(const family of Object.keys(STAGE_FAMILIES))assertStageFamily(family,read,rules);
});

test('RGCLEAN3m restoring either owned expression fails, including the live drawWorldMarkers forwarder',()=>{
 const from="drawUiText(o, uiFormat(contentText(NAMETAGS, 'disc', lang), { d: p.count }), p.sx, p.sy)";
 assert.ok(source.includes(from));
 const restored=source.replace(from,'o.fillText(String(p.count), p.sx, p.sy)');
 const rows=sourceRows(restored,context(restored));
 assert.deepEqual(rows,DISPATCH[file].rows,'both shifted spans map to dispatch expression/reason/occurrence');
 assert.equal(errors(restored).length,targets.length);
 const forwarded=source.replace('return drawWorldMarkers(active.filter',"draw.ctx.fillText(String(active.length), 0, 0); return drawWorldMarkers(active.filter");
 assert.notDeepEqual(errors(forwarded),[],'a raw count reintroduced at the registered callback is rejected');
});

test('RGCLEAN3m raw multiset oracle rejects missing, duplicate, changed and additional rows',()=>{
 for(const dispatch of Object.values(DISPATCH_PLANS)){
  const clean=dispatch.filter(row=>!targets.includes(row));assertRemoval(clean,dispatch);
  for(let index=0;index<clean.length;index++)for(const mutate of [
   rows=>rows.splice(index,1),rows=>rows.push(rows[index]),rows=>{rows[index]+=' changed reason';},
  ]){const bad=clean.slice();mutate(bad);assert.throws(()=>assertRemoval(bad,dispatch),{code:'ERR_ASSERTION'});}
  assert.throws(()=>assertRemoval([...clean,'js/new.js:1:1: source-context: Unresolved binding newText'],dispatch),{code:'ERR_ASSERTION'});
  assert.equal(clean.filter(row=>row==='js/facade_atlas.js:1207:26: source-context: Unresolved member t').length,2);
 }
});

for(const mode of ['committed','release'])for(const project of ['phocang','haiphong3d'])test('RGCLEAN3m '+mode+' '+project+' plan removes only the two owned dispatch occurrences',()=>{
 const parent=process.env.RGCLEAN3M_E||path.join(root,'jobs-out');fs.mkdirSync(parent,{recursive:true});
 const temp=fs.mkdtempSync(path.join(parent,'rgclean3m-plans-'));
 try{
  const objects=path.join(temp,'objects');fs.mkdirSync(objects);
  const primary=git(['rev-parse','--path-format=absolute','--git-path','objects']).trim();
  const env={...process.env,GIT_OBJECT_DIRECTORY:objects,GIT_INDEX_FILE:path.join(temp,'index'),GIT_ALTERNATE_OBJECT_DIRECTORIES:[primary,process.env.GIT_ALTERNATE_OBJECT_DIRECTORIES].filter(Boolean).join(path.delimiter),GIT_AUTHOR_NAME:'RGCLEAN3m test',GIT_AUTHOR_EMAIL:'rgclean3m@local',GIT_COMMITTER_NAME:'RGCLEAN3m test',GIT_COMMITTER_EMAIL:'rgclean3m@local'};
  const run=(args,options={})=>git(args,{env,...options});
  const put=(p,s)=>run(['update-index','--add','--cacheinfo','100644',run(['hash-object','-w','--stdin'],{input:s}).trim(),p]);
  run(['read-tree',BASE]);put(file,source);
  const make=()=>run(['-c','commit.gpgsign=false','commit-tree',run(['write-tree']).trim(),'-p',BASE],{input:'RGCLEAN3m isolated plan fixture\n'}).trim();
  const committed=make();
  for(const p of ['js/nq/flag.js','js/schools/flag.js','js/v2/flag.js']){
   const historical=original(p),current=disk(p);
   // Release 1995c369 flips NQ/schools only; retain the complete approved bytes
   // and build BOTH historical OFF and release ON plans from the frozen input.
   const approved=p==='js/v2/flag.js'?historical:git(['show','1995c3693357c4a0be49280f285cede645695caf:'+p]);
   // Owner 16/11 release 2: board sync ON. Owner 19/11/2026 (FB-NQID, "players should see each other's NAME and
   // COHORT inside the campus — make it work"): identity ON; supersedes orchestrator 17/11 R6 (identity OFF).
   const reviewed=p==='js/nq/flag.js'?approved.replace('export const NQ_SYNC_DEFAULT = false;',
     'export const NQ_SYNC_DEFAULT = true;\nexport const NQ_ID_SYNC_DEFAULT = true;')+
     "export function nqIdSyncEnabled(search) { return nqSyncEnabled(search) && value(search, 'nq2011id', NQ_ID_SYNC_DEFAULT); }\n":approved;
   assert.equal(current,reviewed);
   const changed=p==='js/nq/flag.js'?current:historical.replace(/(export const (?:NQ|SCHOOLS|V2)_DEFAULT = )false;/,'$1true;');assert.notEqual(changed,historical);put(p,changed);
  }
  const pin='tests/v2/v2def_flag.test.mjs',pinSource=disk(pin);assert.equal(pinSource,original(pin));
  const enabledPin=pinSource.replace("assert.equal(V2_DEFAULT, false, 'V2DEF noibo default');","assert.equal(V2_DEFAULT, true, 'V2DEF noibo default');");
  assert.notEqual(enabledPin,pinSource);put(pin,enabledPin);
  const release=make();assert.match(run(['show',release+':js/nq/flag.js']),/^export const NQ_SYNC_DEFAULT = true;$/m);
  const previous=process.env.GIT_ALTERNATE_OBJECT_DIRECTORIES;
  process.env.GIT_ALTERNATE_OBJECT_DIRECTORIES=objects+path.delimiter+env.GIT_ALTERNATE_OBJECT_DIRECTORIES;
  try{
   const commit=mode==='committed'?committed:release;
   const result=planBuild({repo:root,commit,targetProject:project,date:new Date('2026-11-14T00:00:00Z')});
   assertRemoval(result.errors,DISPATCH_PLANS[mode+':'+project]);
   assert.ok(result.plan.some(entry=>entry.path==='content/v2/ui/nametags.json'));
   assert.equal(result.assetsSha,'0120be106238e95d8db230ce960061a1defa15ec');
  }finally{if(previous===undefined)delete process.env.GIT_ALTERNATE_OBJECT_DIRECTORIES;else process.env.GIT_ALTERNATE_OBJECT_DIRECTORIES=previous;}
 }finally{fs.rmSync(temp,{recursive:true,force:true});}
});

const tables=Object.fromEntries(['transit','transit_geo','world_v2','world_copy','events','objects','economy','needs'].map(name=>[name,JSON.parse(disk('content/v2/'+name+'.json'))]));
const registered=Object.fromEntries([['copy','world_copy'],['events','events'],['objects','objects']].map(([key,name])=>[key,contentTable(tables[name],'content/v2/'+name+'.json')]));
const real=await sourceModule(file,source),before=await sourceModule(file,baseSource);
const row=(id,x,z)=>({id,x,z,icon:'evt-mua-rao',labelRef:{table:'events',key:['rows',0,'title']}});
const scenarios=[
 {name:'empty',rows:[]},
 {name:'one',rows:[row('a',100,100)]},
 {name:'zero quota',rows:[row('a',100,100)],options:{limit:0}},
 {name:'two merged',rows:[row('a',100,100),row('b',180,100)],options:{limit:1}},
 {name:'six separate',rows:Array.from({length:6},(_,i)=>row(String(i),100+i,100))},
 {name:'seven clustered',rows:Array.from({length:7},(_,i)=>row(String(i),100+i,100))},
 {name:'multiple groups',rows:Array.from({length:22},(_,i)=>row(String(i),80+(i%3)*100,80+Math.floor(i/3)))},
 {name:'projection clipping and boundary',rows:[row('a',-1,30),row('b',501,30),row('c',30,-1),row('d',30,401),row('e',0,0),row('f',500,400)]},
];
function paint(api,scenario,{shape,large,pulse,realNow=375}){
 const r=recording({omitEmpty:false}),images=[];
 const ctx=r.canvas().getContext('2d');
 const input=structuredClone(scenario.rows),frozen=structuredClone(input);
 const options={shape,pulse,realNow,icons:{image:(icon,tint)=>{images.push([icon,tint]);return {width:18,height:18};}},...scenario.options};
 const markers=api.drawWorldMarkers(input,{ctx,width:500,height:400,project:(x,z)=>[x,z],large},options);
 assert.deepEqual(input,frozen,'draw preserves input rows and labelRef payloads');
 assert.deepEqual(JSON.parse(JSON.stringify(structuredClone(markers))),JSON.parse(JSON.stringify(markers)),'worker-cloneable marker payloads across realms');
 for(const marker of markers){assert.ok(!Object.hasOwn(marker,'label'));assert.ok(!isUiText(marker.labelRef));}
 const counts=markers.filter(marker=>marker.count>1).map(marker=>String(marker.count));
 const texts=r.ops.filter(op=>op.call==='fillText').map(op=>op.args[0]);
 assert.ok(!texts.includes(''),'empty/single markers never draw a blank count');
 if(!large)assert.deepEqual(texts,Array.from(counts));
 else assert.deepEqual(texts,Array.from(markers,marker=>marker.count>1?String(marker.count):uiPlain(contentText(registered[marker.labelRef.table],marker.labelRef.key,lng))));
 return {markers,ops:r.ops,images};
}
let lng='vi';
test('RGCLEAN3m BASE paint/style/marker/cache payload parity covers counts, clipping, shapes, quotas and languages',()=>{
 try{for(lng of ['vi','en']){setLang(lng);for(const scenario of scenarios)for(const shape of ['circle','diamond'])for(const large of [false,true])for(const pulse of [false,true]){
  const options={shape,large,pulse};assert.deepEqual(paint(real,scenario,options),paint(before,scenario,options),lng+': '+scenario.name+': '+JSON.stringify(options));
 }}}finally{lng='vi';setLang(lng);}
 for(const tier of [1,2,3])for(const count of [0,1,7,100])assert.deepEqual(real.markerQuota(tables,count,tier),before.markerQuota(tables,count,tier));
 const empty={...tables,transit:{...tables.transit,positions:[]}};
 assert.deepEqual(real.markerQuota(empty,70,1),{events:60,objects:0,transit:0});
 assert.deepEqual(real.markerQuota(empty,0,1),{events:0,objects:60,transit:0});
 assert.deepEqual(Object.keys(real).sort(),Object.keys(before).sort());
 for(const name of Object.keys(before))assert.equal(real[name].length,before[name].length,name+' public arity');
});

// VM fixtures import every dependency and JSON table for real. Only the VM's
// clock-independent Math.random and host media query are controlled.
async function vmModule(text,{reduced=()=>false}={}){
 const tree=parse(text),bindings={},ranges=[],names=[];
 for(const node of tree.body){
  if(node.type==='ImportDeclaration'){
   const url=new URL(node.source.value,new URL(file,pathToFileURL(root+'/')));
   const imported=await import(url.href,node.source.value.endsWith('.json')?{with:{type:'json'}}:undefined);
   for(const spec of node.specifiers){
    const value=spec.type==='ImportDefaultSpecifier'?imported.default:imported[spec.imported.name];
    // uiFormat checks the prototype of its options. Move only the VM-created
    // options into the real module's realm; its UiText mint/sink stay real.
    bindings[spec.local.name]=spec.imported?.name==='uiFormat'?(text,vars)=>value(text,structuredClone(vars)):value;
   }
   ranges.push([node.start,node.end,'']);
  }else if(node.type==='ExportNamedDeclaration'){
   ranges.push([node.start,node.declaration.start,'']);
   if(node.declaration.id)names.push(node.declaration.id.name);else names.push(...node.declaration.declarations.map(d=>d.id.name));
  }
 }
 let body=text;for(const [start,end,value]of ranges.sort((a,b)=>b[0]-a[0]))body=body.slice(0,start)+value+body.slice(end);
 let randomCalls=0;const math=Object.create(Math);math.random=()=>{randomCalls++;return .375;};
 const factory=runInNewContext('(function('+Object.keys(bindings).join(',')+'){'+body+'\nreturn {'+names.join(',')+'};})',{Math:math,performance,structuredClone,matchMedia:()=>({matches:reduced()})},{timeout:5000});
 return {api:factory(...Object.values(bindings)),randomCalls:()=>randomCalls};
}
test('RGCLEAN3m real-import VM fixtures and live registered layer preserve quotas, references, pulse and RNG',async()=>{
 const {zoneEventsForDay}=await import('../../js/shared/v2/events.js');
 const {V2_CLOCK_EPOCH_MS,GAME_DAY_S}=await import('../../js/shared/v2/clock.js');
 const event=zoneEventsForDay(tables.events,'K1',0,'v2-street-events')[0],now=V2_CLOCK_EPOCH_MS+(event.startHour+.25)*GAME_DAY_S/24*1000;
 try{for(lng of ['vi','en']){setLang(lng);let reduced=false;
  const current=await vmModule(source,{reduced:()=>reduced}),base=await vmModule(baseSource,{reduced:()=>reduced});
  for(const tier of [1,3])for(reduced of [false,true])for(const clustered of [false,true]){
   const run=module=>{
    const layers=new Map(),listeners=new Map(),removed=[];
    const ctx={tables,tier,nowMs:()=>now,player:{pos:()=>({x:0,z:0})},uiState:()=>({minigame:true}),map:{registerLayer:(id,layer)=>layers.set(id,layer)},icons:{},notify(){}};
    const controller=module.api.startStreetEvents(ctx,{document:null,hooks:{on:(id,fn)=>{listeners.set(id,fn);return ()=>listeners.delete(id);}},unregisterLayer:id=>removed.push(id),realNow:()=>375});
    const r=recording({omitEmpty:false});let i=0;
    const markers=layers.get('v2events').draw({ctx:r.canvas().getContext('2d'),width:4000,height:1000,large:true,project:()=>[clustered?100:80+(i++)*100,100]});
    assert.equal(layers.size,1);assert.equal(layers.get('v2events').enabled,true);assert.ok(markers.length);
    assert.ok(markers.length<=module.api.markerQuota(tables,controller.active().length,tier).events);
    for(const marker of markers){assert.ok(marker.labelRef);assert.ok(!Object.hasOwn(marker,'label'));assert.deepEqual(JSON.parse(JSON.stringify(structuredClone(marker.labelRef))),JSON.parse(JSON.stringify(marker.labelRef)));}
    const pulses=r.ops.filter(op=>op.call==='arc'&&op.args[2]>=20);
    if(tier===1||reduced)assert.equal(pulses.length,0);else if(!clustered)assert.ok(pulses.length);
    const active=controller.active(),today=controller.today('K1');listeners.get('frame')();controller.dispose();
    assert.deepEqual(removed,['v2events']);assert.equal(listeners.size,0);
    return JSON.parse(JSON.stringify({markers,ops:r.ops,active,today,label:layers.get('v2events').label,random:module.randomCalls()}));
   };
   assert.deepEqual(run(current),run(base),lng+': tier '+tier+': reduced '+reduced+': clustered '+clustered);
  }
  assert.equal(current.randomCalls(),0);assert.equal(base.randomCalls(),0);
  for(const scenario of scenarios)assert.deepEqual(JSON.parse(JSON.stringify(paint(current.api,scenario,{shape:'diamond',large:false,pulse:false}))),JSON.parse(JSON.stringify(paint(base.api,scenario,{shape:'diamond',large:false,pulse:false}))));
 }}finally{lng='vi';setLang(lng);}
});

test('RGCLEAN3m existing registered copy is shipped, paired, brand clean and introduces zero JS fingerprints',async()=>{
 const paths=['content/v2/ui/nametags.json','content/v2/world_copy.json','content/v2/events.json','content/v2/objects.json'];
 for(const p of paths){assert.equal(disk(p),original(p));assert.deepEqual(scanContentJson(p,disk(p)).hits,[]);assert.deepEqual(scanContentPairs(JSON.parse(disk(p)),{file:p}),[]);}
 const raw=JSON.parse(disk(paths[0])),table=contentTable(raw,paths[0]);
 for(const lang of ['vi','en']){
  assert.equal(uiPlain(contentText(table,'disc',lang)),'{d}');
  assert.equal(uiPlain(uiFormat(contentText(table,'disc',lang),{d:7})),'7');
 }
 assert.deepEqual(scanBrandText(file,source).hits,[]);
 const fingerprints=s=>scanJsLiterals(s,{file}).map(row=>row.fingerprint).sort();
 assert.deepEqual(fingerprints(source),fingerprints(baseSource));
 assert.throws(()=>contentText(raw,'disc'),/ui_text_unregistered/);
 assert.ok(scanContentPairs({disc:{vi:'{d}'}},{file:paths[0]}).length);
 const forged=source.replace("contentTable(nametagsCopy, 'content/v2/ui/nametags.json')","contentTable({disc:'{d}'}, 'content/v2/ui/nametags.json')");
 assert.notEqual(forged,source);assert.notDeepEqual(errors(forged),[]);
 const unregistered=source.replace("contentTable(nametagsCopy, 'content/v2/ui/nametags.json')",'nametagsCopy');
 assert.notEqual(unregistered,source);
 const bad=await sourceModule(file,unregistered);
 assert.throws(()=>paint(bad,scenarios.find(row=>row.name==='two merged'),{shape:'circle',large:false,pulse:false}),/ui_text_unregistered/);
});
