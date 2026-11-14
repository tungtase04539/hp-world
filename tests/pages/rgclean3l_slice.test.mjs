await import('../net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const fs=await import('node:fs');
const {execFileSync}=await import('node:child_process');
const {createHash}=await import('node:crypto');
const {runInNewContext}=await import('node:vm');
const {checkContent,releaseText,selectFiles,qaOnlySource,siteNetworkSource}=await import('../../tools/build_pages.mjs');
const {classifySourceText}=await import('../../tools/source_text_context.mjs');
const {stageRules,assertStageFamily,sourceRows,DISPATCH}=await import('./rgclean3_shared.mjs');
const {recordingDocument}=await import('./fixtures/rg4d/oplog.mjs');
const ui=await import('../../js/shared/ui_text.js');
const {checkBoardText}=await import('../../js/shared/board_text.js');
const {scanBrandText,scanContentJson}=await import('../../tools/ci_brand_grep.mjs');
const {scanContentPairs}=await import('../../tools/check_i18n_content.mjs');
const {scanJsLiterals}=await import('../../tools/check_i18n_js.mjs');
const {default:NAMETAGS}=await import('../../content/v2/ui/nametags.json',{with:{type:'json'}});
const root=new URL('../../',import.meta.url),file='js/ui/tour-postcard.js';
const BASE='743446303526f3c989fa98b6c5481ee1dbdffe8d';
const read=p=>fs.readFileSync(new URL(p,root),'utf8');
const git=(...args)=>execFileSync('git',args,{cwd:root,encoding:'utf8',timeout:30000,maxBuffer:64*1024*1024});
const original=git('show',BASE+':'+file),source=read(file),rules=stageRules(read,root);
const savedFetch=globalThis.fetch;
try{
 globalThis.fetch=async url=>{assert.equal(new URL(url).pathname,new URL('content/tour/postcard.json',root).pathname);return {ok:true,json:async()=>JSON.parse(read('content/tour/postcard.json'))};};
 await ui.loadContentTable('content/tour/postcard.json');
}finally{globalThis.fetch=savedFetch;}
const hash=s=>createHash('sha256').update(s).digest('hex');
const classify=s=>classifySourceText({path:file,source:s,publicPlaces:rules.publicPlaces,modules:rules.sourceModules});
const errors=s=>checkContent(file,releaseText(file,s).check,rules,s).errors;
const OWN=[
 'js/ui/tour-postcard.js:71:164: source-context: Unresolved scalar conversion',
 'js/ui/tour-postcard.js:83:13: source-context: Unresolved scalar conversion',
];

// Frozen from the pinned dispatch, including duplicate occurrences. Never
// derive expected rows from candidate text or strip diagnostic coordinates.
const DISPATCH_ERRORS={
 "phocang": [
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
 "haiphong3d": [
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
};
const sorted=xs=>xs.slice().sort();
function withoutOwned(rows){
 const result=rows.slice();
 for(const row of OWN){const index=result.indexOf(row);assert.ok(index>=0,row);result.splice(index,1);}
 return result;
}
// noibo moves on (other jobs clear rows elsewhere): rows may only disappear, never appear.
function assertRows(actual,expected){const left=expected.slice(),extra=[];for(const r of actual){const at=left.indexOf(r);if(at<0)extra.push(r);else left.splice(at,1);}assert.deepEqual(extra,[],'no dispatch row outside the frozen multiset minus the owned occurrences');}

test('RGCLEAN3l whole postcard family clears both exact dispatch expressions with real shipped provenance',()=>{
 assert.equal(hash(original),DISPATCH[file].sha256);
 assert.deepEqual(sourceRows(original,classify(original)),DISPATCH[file].rows);
 assert.deepEqual(errors(original),OWN);
 assertStageFamily('m',read,rules);
 const context=classify(source);
 assert.deepEqual(errors(source),[]);
 assert.deepEqual(context.errors,[]);
 assert.deepEqual(sourceRows(source,context),[]);
 assert.deepEqual(context.uiText.contentRefs.map(r=>r.path),['content/v2/ui/nametags.json','content/tour/postcard.json']);
 assert.equal(context.uiText.sinks.length,3);
 assert.deepEqual(context.uiText.userSites.map(s=>s.moderator),['js/shared/board_text.js#checkBoardText']);
});

test('RGCLEAN3l complete dispatch multisets preserve siblings, all four facade rows and duplicate 1207:26',()=>{
 const files=git('ls-tree','-r','--name-only',BASE).trim().split('\n');
 const manifest=JSON.parse(read('tools/pages_manifest.json'));
 for(const project of ['phocang','haiphong3d']){
  const site=manifest.sites.find(s=>s.project===project),actual=[];
  for(const p of selectFiles(files,rules).files.filter(p=>/\.(?:m?js|html)$/.test(p))){
   const s=siteNetworkSource(p,qaOnlySource(p,read(p),rules),site);
   actual.push(...checkContent(p,releaseText(p,s).check,rules,s).errors);
  }
  const expected=withoutOwned(DISPATCH_ERRORS[project]);
  assertRows(actual,expected);
  assert.ok(actual.length<=DISPATCH_ERRORS[project].length-OWN.length);
  assert.ok(actual.filter(e=>e.includes('source-context:')).length<=DISPATCH_ERRORS[project].filter(e=>e.includes('source-context:')).length-OWN.length);
  assert.deepEqual(actual.filter(e=>e.startsWith('js/facade_atlas.js:')),DISPATCH_ERRORS[project].filter(e=>e.startsWith('js/facade_atlas.js:')));
  assert.equal(actual.filter(e=>e==='js/facade_atlas.js:1207:26: source-context: Unresolved member t').length,2);
  // Independent negative controls retain multiplicity, reason and coordinates.
  assert.doesNotThrow(()=>assertRows(expected.slice(1),expected));
  for(const mutation of [rows=>rows.push(rows[0]),rows=>{rows[0]+=' changed';},rows=>rows.push('js/new.js:1:1: source-context: new row')]){
   const bad=expected.slice();mutation(bad);assert.throws(()=>assertRows(bad,expected),{code:'ERR_ASSERTION'});
  }
 }
});

test('RGCLEAN3l restoring the scalar sink or its forwarded draw independently fails the whole-source gate',()=>{
 const from="drawUiText(g,uiFormat(contentText(stampCopy,'disc',L),{d:total}),1070,814,52)";
 assert.ok(source.includes(from));
 const badSink=source.replace(from,'g.fillText(String(total),1070,814,52)');
 assert.notDeepEqual(errors(badSink),[]);
 assert.deepEqual(sourceRows(badSink,classify(badSink)),DISPATCH[file].rows);
 // Restore just the forwarded raw path while retaining the corrected primary
 // callback: an independent nested legacy callback must also be refused.
 const badForward=source.replace('await draw();',"await (async () => { const g=canvas.getContext('2d');g.fillText(String(total),1070,814,52); })();");
 assert.notEqual(badForward,source);assert.notDeepEqual(errors(badForward),[]);
 for(const suffix of ["\nctx.fillText(unreviewed,0,0);","\nctx.fillText('UNREVIEWED WORD',0,0);"]){assert.notDeepEqual(errors(source+suffix),[]);}
});

function deferred(){let resolve,reject;const promise=new Promise((yes,no)=>{resolve=yes;reject=no;});return {promise,resolve,reject};}
async function tick(){for(let i=0;i<12;i++)await Promise.resolve();}

// Execute the actual production callback in a VM. Only platform I/O is faked;
// JSON, the moderator, UiText registration/mint/format/draw are real bindings.
function postcard(s,{lang='vi',name='Hải An',photos=1,game=null,stored=null,holdBitmaps=false,holdBlobs=false,shareError=null,canShare=true}={}){
 const dom=recordingDocument(),handlers=new Map(),bitmaps=[],blobCalls=[],timers=[],urls=[],revoked=[],shares=[],downloads=[],events=[];
 dom.section('postcard');dom.document.documentElement.lang=lang;
 dom.document.activeElement={focus(){events.push('focus');}};
 const create=dom.document.createElement;
 dom.document.createElement=tag=>{
  const e=create(tag);
  if(tag==='canvas')e.toBlob=callback=>{const entry={callback,blob:new Blob(['paint:'+blobCalls.length],{type:'image/png'})};blobCalls.push(entry);if(!holdBlobs)callback(entry.blob);};
  if(tag==='a')e.click=()=>downloads.push({href:e.href,download:e.download});
  return e;
 };
 const math=Object.create(Math);let rng=0;math.random=()=>{rng++;return .375;};
 // Object literals originate in the VM realm. Rehost only the vars container
 // for the real authority's plain-object check; retain every UiText by identity.
 const context={...ui,uiFormat:(text,vars)=>ui.uiFormat(text,{...vars}),NAMETAGS,checkBoardText,document:dom.document,window:{addEventListener:(k,fn)=>handlers.set(k,fn)},
  tourPhotos:()=>Array.from({length:photos},(_,i)=>({blob:new Blob(['photo:'+i]),tags:['tour']})),on:()=>()=>{},
  localStorage:{getItem:()=>stored},navigator:{canShare:()=>canShare,share:async value=>{shares.push(Array.from(value.files,f=>({name:f.name,size:f.size,type:f.type})));if(shareError)throw Object.assign(Error(shareError),{name:shareError});}},
  Blob,File,URL:{createObjectURL:blob=>{const url='blob:owned-'+urls.length;urls.push({url,blob});return url;},revokeObjectURL:url=>revoked.push(url)},
  setTimeout:(fn,ms)=>{timers.push({fn,ms});return timers.length;},clearTimeout(){},Math:math,
  createImageBitmap:blob=>{const d=deferred(),image={recordId:'bitmap',width:1104,height:620,closed:0,close(){this.closed++;}};bitmaps.push({d,image,blob});if(!holdBitmaps)d.resolve(image);return d.promise;},
 };
 const executable=s.replace(/^import .*?;\n/gm,'').replace(/export function /g,'function ');
 runInNewContext(executable+'\nthis.api={installPostcard,caption};',context,{timeout:5000,filename:file});
 context.api.installPostcard(()=>name,()=>game);
 const emit=(type,detail)=>handlers.get(type)?.({type,detail});
 const element=tag=>dom.elements.filter(e=>e.tagName===tag).at(-1);
 return {dom,bitmaps,blobCalls,timers,urls,revoked,shares,downloads,events,api:context.api,
  stamp:value=>emit('hp3d:stamp-added',{total:value}),open:()=>emit('hp3d:postcard-open'),
  get dialog(){return element('dialog');},get canvas(){return element('canvas');},get input(){return element('input');},get select(){return element('select');},
  get buttons(){return dom.elements.filter(e=>e.tagName==='button'&&this.dialog.children.includes(e));},
  get text(){return dom.log.filter(r=>r.op==='fillText').map(r=>r.args[0]);},get rng(){return rng;},
  resolveBitmap(index){const item=bitmaps[index];item.d.resolve(item.image);},resolveBlob(index,value){const item=blobCalls[index];item.callback(value===undefined?item.blob:value);},
 };
}

test('RGCLEAN3l BASE/candidate paints retain decimals, thresholds, invalid inputs, both languages and moderated/blank names',async()=>{
 const copy=JSON.parse(read('content/tour/postcard.json'));
 const inputs=[0,-0,-2,Number.MIN_VALUE,3.999,4,4.9,6.999,7,7.125,Number.MAX_SAFE_INTEGER,1e21,NaN,Infinity,-Infinity,'4',null,undefined,{},4n];
 for(const lang of ['vi','en'])for(const total of inputs)for(const name of ['Hải An','', 'NQSCHOOL']){
  const before=postcard(original,{lang,name}),after=postcard(source,{lang,name});
  before.stamp(total);after.stamp(total);await before.open();await after.open();
  assert.deepEqual(after.dom.log,before.dom.log,lang+':'+String(total)+':'+name);
  assert.deepEqual(after.bitmaps.map(b=>b.image.closed),[1]);
  assert.equal(after.rng,before.rng);assert.equal(after.rng,0);
  const accepted=typeof total==='number'&&Number.isFinite(total)?Math.max(0,total):0;
  const verdict=checkBoardText(name.slice(0,60),{freeSay:true}),person=verdict.ok?verdict.text:copy.friend[lang];
  const i=accepted>=7?0:accepted>=4?1:2;
  assert.deepEqual(after.text,[copy.title[lang].replace('{name}',person),copy.captions[i][lang].replace('{n}',Math.floor(accepted)),String(accepted)]);
  const stamp=after.dom.log.filter(r=>r.op==='fillText').at(-1);
  assert.deepEqual(stamp.args,[String(accepted),1070,814,52]);
  assert.equal(stamp.state.font,'bold 28px sans-serif');assert.equal(stamp.state.fillStyle,'#092a2e');
 }
 for(const value of [-1,NaN,Infinity,'8',null]){
  const f=postcard(source);f.stamp(4.9);f.stamp(value);await f.open();assert.equal(f.text.at(-1),value===-1?'0':'4.9');
 }
});

test('RGCLEAN3l compositions, empty selection, long player names, legacy API and authoritative stamp sources preserve BASE paint/style/buffers',async()=>{
 const scenarios=[
  {photos:1,name:'Hải An '.repeat(20)}, {photos:2}, {photos:3}, {photos:4}, {photos:8},
  {game:{net:{online:true,hudIdentity:()=>({playerId:'fixture'}),tourStamps:async()=>({ok:true,data:{stamps:['a','a','b','c']}})}}},
  {game:{net:{online:false}},stored:JSON.stringify(['a','a','b',42])},
 ];
 for(const options of scenarios){
  const captures=[];
  for(const s of [original,source]){
   const f=postcard(s,options);await f.open();
   for(const option of f.select.options)option.selected=true;
   await f.select.onchange();
   for(const option of f.select.options)option.selected=false;
   await f.select.onchange();
   assert.ok(f.bitmaps.every(b=>b.image.closed===1));
   captures.push({log:f.dom.log,canvas:[f.canvas.width,f.canvas.height],blobs:f.blobCalls.map(b=>b.blob.size),rng:f.rng,text:f.text});
   assert.equal(f.api.caption('{name} · {n}','$& <Linh>',-2),'$& <Linh> · 0');
   assert.equal(f.api.caption('{name} · {n}','{n}',7),'{n} · 7');
   assert.equal(f.api.caption.length,3);assert.equal(f.api.installPostcard.length,0);
  }
  assert.deepEqual(captures[1],captures[0]);
 }
});

async function lifecycle(s){
 const f=postcard(s,{holdBitmaps:true,holdBlobs:true});
 f.stamp(4.9);const opening=f.open();await tick();assert.equal(f.bitmaps.length,1);
 const duplicate=f.open();await duplicate;assert.equal(f.dom.elements.filter(e=>e.tagName==='dialog').length,1);
 const firstInput=f.input,firstDialog=f.dialog;
 firstInput.value='Hải Bình';const newer=firstInput.oninput();await tick();
 f.resolveBitmap(1);await tick();assert.equal(f.blobCalls.length,1);
 f.resolveBlob(0);await newer;assert.equal(f.buttons[1].disabled,false);
 const count=f.dom.log.length;f.resolveBitmap(0);await opening;assert.equal(f.dom.log.length,count);
 // A stale blob completion cannot enable save/share for the next revision.
 firstInput.value='Hải Nam';const third=firstInput.oninput();await tick();f.resolveBitmap(2);await tick();
 firstInput.value='Hải Đông';const fourth=firstInput.oninput();await tick();f.resolveBitmap(3);await tick();
 f.resolveBlob(1);await third;assert.equal(f.buttons[1].disabled,true);
 firstDialog.close();f.resolveBlob(2);await fourth;assert.equal(f.buttons[1].disabled,true);
 const reopening=f.open();await tick();assert.notStrictEqual(f.dialog,firstDialog);
 f.resolveBitmap(4);await tick();f.resolveBlob(3);await reopening;assert.equal(f.buttons[1].disabled,false);
 // Close during bitmap decode, then reopen: only the new dialog may paint.
 const pending=f.input.oninput();await tick();f.dialog.close();const latest=f.open();await tick();
 const mark=f.dom.log.length;f.resolveBitmap(5);await pending;assert.equal(f.dom.log.length,mark);
 f.resolveBitmap(6);await tick();f.resolveBlob(4);await latest;
 assert.ok(f.bitmaps.every(b=>b.image.closed===1));
 f.buttons[1].onclick();assert.equal(f.urls.length,1);assert.equal(f.downloads[0].href,'blob:owned-0');
 assert.equal(f.downloads[0].download,'Pho-Cang-postcard.png');assert.equal(f.revoked.length,0);
 const revoke=f.timers.find(t=>t.ms===1000);assert.ok(revoke);revoke.fn();assert.deepEqual(f.revoked,['blob:owned-0']);
 await f.buttons[2].onclick();assert.equal(f.shares.length,1);
 return {log:f.dom.log,closed:f.bitmaps.map(b=>b.image.closed),downloads:f.downloads,revoked:f.revoked,shares:f.shares,events:f.events};
}
test('RGCLEAN3l revision/toBlob races, simultaneous draw/close, reopen and download URL cleanup match BASE',async()=>assert.deepEqual(await lifecycle(source),await lifecycle(original)));

test('RGCLEAN3l navigator.share cancellation/failure, unavailable sharing and null blob retain BASE behavior',async()=>{
 for(const lang of ['vi','en'])for(const shareError of [null,'AbortError','NotAllowedError']){
  const captures=[];
  for(const s of [original,source]){
   const f=postcard(s,{lang,shareError});await f.open();const before=f.dom.elements.filter(e=>e.tagName==='p').map(e=>e.textContent);
   await f.buttons[2].onclick();const after=f.dom.elements.filter(e=>e.tagName==='p').map(e=>e.textContent);
   if(shareError==='NotAllowedError')assert.notDeepEqual(after,before);else assert.deepEqual(after,before);
   captures.push({before,after,shares:f.shares,disabled:f.buttons[2].disabled});
  }
  assert.deepEqual(captures[1],captures[0]);
 }
 for(const s of [original,source]){
  const unavailable=postcard(s,{canShare:false});await unavailable.open();assert.equal(unavailable.buttons[2].disabled,true);
  const f=postcard(s,{holdBlobs:true}),opening=f.open();await tick();f.resolveBlob(0,null);await opening;
  assert.equal(f.buttons[1].disabled,true);f.buttons[1].onclick();await f.buttons[2].onclick();assert.equal(f.urls.length,0);assert.equal(f.shares.length,0);
 }
});

test('RGCLEAN3l no-photo fallback and closing during its wait keep the empty preview unchanged',async()=>{
 for(const closeEarly of [false,true]){
  const captures=[];
  for(const s of [original,source]){
   const f=postcard(s,{photos:0}),opening=f.open();await tick();
   assert.equal(f.canvas,undefined);assert.equal(f.timers[0].ms,3000);
   if(closeEarly)f.dialog.close();f.timers[0].fn();await opening;
   assert.equal(f.canvas,undefined);assert.deepEqual(f.text,[]);
   captures.push({log:f.dom.log,open:f.dialog.open,text:f.dom.elements.filter(e=>e.tagName==='p').map(e=>e.textContent),events:f.events});
  }
  assert.deepEqual(captures[1],captures[0]);
 }
});

test('RGCLEAN3l existing paired registered copy passes brand/i18n; forged and one-language mutations fail',()=>{
 const tables=['content/v2/ui/nametags.json','content/tour/postcard.json'];
 assert.deepEqual(selectFiles(tables,rules).files.sort(),tables.slice().sort());
 for(const p of tables){assert.deepEqual(scanContentJson(p,read(p)).hits,[]);assert.deepEqual(scanContentPairs(JSON.parse(read(p)),{file:p}),[]);}
 assert.deepEqual(scanBrandText(file,source).hits,[]);
 const before=scanJsLiterals(original,{file}),after=scanJsLiterals(source,{file});
 assertRows(after.map(f=>f.fingerprint),before.map(f=>f.fingerprint));assert.equal(after.length,before.length);
 const registered=ui.contentTable(NAMETAGS,'content/v2/ui/nametags.json');
 for(const lang of ['vi','en'])assert.equal(ui.uiPlain(ui.uiFormat(ui.contentText(registered,'disc',lang),{d:4.9})),'4.9');
 assert.throws(()=>ui.contentText({disc:'{d}'},'disc'),/ui_text_unregistered/);
 assert.ok(scanContentPairs({title:{vi:'Tên {n}'}},{file:tables[1]}).length);
 assert.ok(scanContentPairs({title:{vi:'Tên {n}',en:'Name {other}'}},{file:tables[1]}).length);
 const unregistered=source.replace("contentTable(NAMETAGS,'content/v2/ui/nametags.json')",'NAMETAGS');
 assert.notEqual(unregistered,source);
 assert.throws(()=>ui.contentText(NAMETAGS,'disc'),/ui_text_unregistered/);
 assert.throws(()=>assert.deepEqual(classify(unregistered).uiText.contentRefs.map(r=>r.path),['content/v2/ui/nametags.json','content/tour/postcard.json']),{code:'ERR_ASSERTION'});
 const forged=source.replace("contentTable(NAMETAGS,'content/v2/ui/nametags.json')","contentTable({disc:'{d}'},'content/v2/ui/nametags.json')");
 assert.notDeepEqual(errors(forged),[]);
});
