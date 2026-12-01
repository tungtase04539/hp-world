await import('../net/register.mjs');
const {default:test} = await import('node:test');
const {default:assert} = await import('node:assert/strict');
const fs = await import('node:fs');
const {execFileSync} = await import('node:child_process');
const {createHash} = await import('node:crypto');
const vm = await import('node:vm');
const {compileRules,selectFiles,parseSignBaseline,checkContent,releaseText} = await import('../../tools/build_pages.mjs');
const {createSourceModules,publicPlacesFromSources,classifySourceText} = await import('../../tools/source_text_context.mjs');
const {contentTable,contentText,uiFormat,drawUiText,uiPlain} = await import('../../js/shared/ui_text.js');
const {planRoute} = await import('../../js/shared/v2/jobs/transport/route.js');
const api = await import('../../js/jobs4/transport/route_sheet.js');
const {scanBrandText,scanContentJson} = await import('../../tools/ci_brand_grep.mjs');
const {scanContentPairs} = await import('../../tools/check_i18n_content.mjs');
const root = new URL('../../',import.meta.url), owner = 'js/jobs4/transport/route_sheet.js';
const read = p => fs.readFileSync(new URL(p,root),'utf8');
const source = read(owner), NAMETAGS = JSON.parse(read('content/v2/ui/nametags.json'));
const rankStops = Object.fromEntries(Object.entries(JSON.parse(read('content/v2/jobs_transport.json')).transportDetails.giao_hang.ranks).filter(([,r])=>r.stopCount).map(([rank,r])=>[rank,r.stopCount]));
const hash = value => createHash('sha256').update(JSON.stringify(value)).digest('hex');
const rules = compileRules(JSON.parse(read('tools/pages_manifest.json')));
rules.signBaseline = parseSignBaseline(JSON.parse(read('tools/pages_sign_baseline.json')));
rules.publicPlaces = publicPlacesFromSources({landmarkSigns:read('tools/pano_loop/sign_generic.mjs'),landmarks:read('js/landmarks.js'),soIndex:read('content/v2/so_index.json')});
const files = execFileSync('git',['ls-files','--cached','--others','--exclude-standard'],{cwd:root,encoding:'utf8',timeout:20000,maxBuffer:16<<20}).trim().split('\n');
const shipped = selectFiles([...new Set(files)],rules).files.filter(p=>/\.(?:m?js|html)$/i.test(p));
function configured(overrides = {}) {
  const paths = new Set(shipped);
  return {...rules,sourceModules:createSourceModules({list:()=>paths,read:p=>paths.has(p)?overrides[p]??read(p):null})};
}
const configuredRules = configured();
const errorsFor = (s,rs=configured({[owner]:s})) => checkContent(owner,releaseText(owner,s).check,rs,s).errors;
const sorted = rows => rows.slice().sort();

function fixture(rank, count = 3) {
  const table = {roads:{segments:[{id:1,oneway:0,points:[[0,0],[200,0],[200,200]],roadClass:'r'}]}};
  const access = (segmentIndex,t) => ({roadId:1,segmentIndex,t,x:segmentIndex?200:200*t,z:segmentIndex?200*t:0});
  // Door coordinates deliberately differ from the access projection.
  const stops = [access(1,.75),access(0,.25),access(1,.25),access(0,.75),access(1,.5),access(0,.5)].slice(0,count).map((a,i)=>({id:'stop.'+i,access:a,door:{x:a.x+17,z:a.z-9},address:{label:{vi:'Điểm '+i,en:'Stop '+i}},windowS:[10+i,40+i],parcel:{kind:['fragile','hot','heavy'][i%3]}}));
  return {table,task:{rank,start:access(0,0),stops,vehicleKind:'bike',etaS:179,rack:{pieces:[{id:'parcel.0',cols:1,rows:2},{id:'parcel.1',cols:2,rows:1}]}}};
}
function recording(context = true) {
  const ops=[],elements=[],style={};
  const ctx = new Proxy({}, {
    set(_,key,value){style[key]=value;ops.push(['set',key,value]);return true;},
    get(_,key){if(key in style)return style[key];return (...args)=>ops.push([key,args,{...style}]);},
  });
  class Element {
    constructor(tag='div'){this.tagName=tag;this.children=[];this.attrs={};this.dataset={};this.listeners=new Map();this.textContent='';this.ownerDocument=doc;elements.push(this);}
    appendChild(e){e.remove();this.children.push(e);e.parentNode=this;return e;}
    remove(){if(this.parentNode)this.parentNode.children.splice(this.parentNode.children.indexOf(this),1);this.parentNode=null;}
    replaceChildren(){for(const c of [...this.children])c.remove();}
    setAttribute(k,v){this.attrs[k]=v;}
    addEventListener(k,fn){if(!this.listeners.has(k))this.listeners.set(k,new Set());this.listeners.get(k).add(fn);}
    removeEventListener(k,fn){assert.ok(this.listeners.get(k)?.delete(fn),'remove the exact registered listener');}
    getContext(kind){assert.equal(kind,'2d');return context?ctx:null;}
    dispatch(type,extra={}){for(const fn of this.listeners.get(type)||[])fn({type,preventDefault(){},...extra});}
  }
  const doc={createElement:tag=>new Element(tag)},host=new Element();
  const snapshot=e=>({tag:e.tagName,text:e.textContent,attrs:e.attrs,dataset:e.dataset,className:e.className??'',width:e.width??null,height:e.height??null,disabled:e.disabled??false,draggable:e.draggable??false,listeners:[...e.listeners].map(([k,v])=>[k,v.size]),children:e.children.map(snapshot)});
  return {host,ops,elements,snapshot:()=>snapshot(host),live:()=>elements.reduce((n,e)=>n+[...e.listeners.values()].reduce((s,v)=>s+v.size,0),0)};
}
function rawModule(s) {
  const body=s.replace(/^import[^;]+;\s*/gm,'').replaceAll('export const ','const ');
  // Import-stripping fixtures bind the real UiText mint/draw functions and JSON.
  const factory = vm.runInThisContext('(function(planRoute,NAMETAGS,contentTable,contentText,uiFormat,drawUiText){'+body+'\nreturn {createRouteSheet,createRackPuzzle};})',{timeout:2000});
  return factory(planRoute,NAMETAGS,contentTable,contentText,uiFormat,drawUiText);
}
function capture(module,lang,rank,mode) {
  const count=mode==='one'?1:mode.startsWith('empty')?0:mode==='production-min'?rankStops[rank][0]:mode==='production-max'?rankStops[rank][1]:3;
  const r=recording(mode!=='empty-dom'),{task,table}=fixture(rank,count),events=[];
  const before=JSON.stringify({task,table});let sheet,error;
  try {sheet=module.createRouteSheet(r.host,{task,table,lang,onChange:order=>events.push(['change',Array.from(order)]),onStart:order=>events.push(['start',Array.from(order)]),onClose:()=>events.push(['close'])});}
  catch(e){error={name:e.name,message:e.message};}
  if(mode==='empty-canvas'){
    // planRoute refuses an empty assignment on BASE; retain that legacy result.
    assert.equal(error?.name,'TypeError');assert.equal(r.ops.filter(x=>x[0]==='fillText').length,0);
    return {error,ops:r.ops,tree:r.snapshot(),live:r.live()};
  }
  assert.equal(error,undefined);assert.ok(Object.isFrozen(sheet));
  const initial=r.snapshot(),initialOps=r.ops.slice(),initialOrder=Array.from(sheet.order);
  const labels=initialOps.filter(x=>x[0]==='fillText');
  assert.deepEqual(labels.map(x=>x[1][0]),Array.from({length:count},(_,i)=>String(i+1)));
  if(count){
    const route=planRoute(table,{start:task.start,stops:task.stops,order:initialOrder,vehicleKind:task.vehicleKind});
    const xs=route.points.map(p=>p[0]),zs=route.points.map(p=>p[1]);
    for(let i=0;i<count;i++){
      const {access:a}=task.stops[i],x=28+(a.x-Math.min(...xs))/(Math.max(...xs)-Math.min(...xs)||1)*584,y=24+(a.z-Math.min(...zs))/(Math.max(...zs)-Math.min(...zs)||1)*212;
      assert.deepEqual(labels[i][1],[String(i+1),x,y]);
      assert.equal(labels[i][2].font,'700 20px sans-serif');assert.equal(labels[i][2].fillStyle,'#FFFFFF');
      assert.equal(labels[i][2].textAlign,'center');assert.equal(labels[i][2].textBaseline,'middle');
    }
    const external=sheet.order;external.reverse();assert.deepEqual(Array.from(sheet.order),initialOrder);
    assert.equal(sheet.reorder(['missing']),false);
    assert.equal(sheet.reorder(initialOrder.slice().reverse()),true);
    const list=sheet.root.children.find(e=>e.tagName==='ol');
    if(count>1){
      list.children[0].children[2].dispatch('click'); // Upper boundary: no change.
      list.children[0].children[3].dispatch('keydown',{key:'ArrowDown'});
      list.children[0].dispatch('dragstart',{dataTransfer:{setData:(type,id)=>events.push(['drag',type,id])}});
      list.children.at(-1).dispatch('dragover');list.children.at(-1).dispatch('drop');
    }
    assert.equal(sheet.suggest(),rank==='hoc_viec');
    const footer=sheet.root.children.find(e=>e.className==='g5d-sheet-footer');
    footer.children.find(e=>e.className==='g5d-primary').dispatch('click');
    footer.children.at(-1).dispatch('click');
    sheet.lock();assert.equal(sheet.reorder(initialOrder),false);assert.equal(sheet.suggest(),false);
    assert.ok(list.children.every(e=>e.draggable===false&&e.children.filter(c=>c.tagName==='button').every(c=>c.disabled)));
  }
  const final=r.snapshot(),order=Array.from(sheet.order);sheet.dispose();sheet.dispose();
  assert.equal(sheet.reorder(initialOrder),false);assert.equal(r.host.children.length,0);assert.equal(r.live(),0);
  for(const e of r.elements)e.dispatch('click');
  assert.equal(JSON.stringify({task,table}),before,'source stop catalogue and task route are immutable');
  return {initial,initialOps,final,ops:r.ops,order,events,live:r.live()};
}
// Frozen dispatch paint/style/DOM/listener captures; generated from BASE only.
const PAINT = {
  "vi/hoc_viec/empty-dom": "3f1f5227c25e02ed7b20fed9805c809e90808ac8b9a0a2216e9b57e8b1fb758f",
  "vi/hoc_viec/empty-canvas": "152a73cc04fa5ed6d8497abbbd3377ae4eb8fb08b376eba916057b0a9d7b5dc9",
  "vi/hoc_viec/one": "97429ba4e9d627bcfcad47b48c4e126ecdf8063309762d341b9f7673d7808013",
  "vi/hoc_viec/reordered": "e2ccb16ad689669c2426fecbb637926fe5039e2254d1ccc7d03d05a03a62e1ec",
  "vi/hoc_viec/production-min": "e2ccb16ad689669c2426fecbb637926fe5039e2254d1ccc7d03d05a03a62e1ec",
  "vi/hoc_viec/production-max": "e2ccb16ad689669c2426fecbb637926fe5039e2254d1ccc7d03d05a03a62e1ec",
  "vi/tho/empty-dom": "62532bce46f5b8d5e29112e911645cd7111eba94d5b702df40b399604195d08d",
  "vi/tho/empty-canvas": "d949e41bcb73297766a20e9c9d19c25abade5ef2a75d0a067e9ed2ef465ba4a2",
  "vi/tho/one": "ac0e5f7e4cdf62c94109794506212d2e2d66fdbe9eace7f0c0446f29bcb8de14",
  "vi/tho/reordered": "6ace0acaee7114103438277293ad4463031110db8e71fb72e58769b1febebd40",
  "vi/tho/production-min": "16e82e4a425fdd8bfeae1e6259dc46a0b2b2a88c95280f3f674781f423d828e0",
  "vi/tho/production-max": "266a92c47b9bbf035c4bdfa67fd73e3da8f132a73936ec23b7604b8f66a598fc",
  "vi/tho_ca/empty-dom": "62532bce46f5b8d5e29112e911645cd7111eba94d5b702df40b399604195d08d",
  "vi/tho_ca/empty-canvas": "d949e41bcb73297766a20e9c9d19c25abade5ef2a75d0a067e9ed2ef465ba4a2",
  "vi/tho_ca/one": "ac0e5f7e4cdf62c94109794506212d2e2d66fdbe9eace7f0c0446f29bcb8de14",
  "vi/tho_ca/reordered": "6ace0acaee7114103438277293ad4463031110db8e71fb72e58769b1febebd40",
  "vi/tho_ca/production-min": "266a92c47b9bbf035c4bdfa67fd73e3da8f132a73936ec23b7604b8f66a598fc",
  "vi/tho_ca/production-max": "094f53721aad4527df1cbf38824a4108e43f965479e20581de61c102085fa004",
  "en/hoc_viec/empty-dom": "16090095ed6c28751afd60b0deff05b4238d7c4b2216a3e5408c04ac1b2b88e7",
  "en/hoc_viec/empty-canvas": "9eceaf22b29c6fa13ce3c40fe212f7c9470ad581c9959b801510d49f657705b3",
  "en/hoc_viec/one": "f2d8ddc8c3c507d44b7acb35b02278702e69d7336fe6481773d5f370d681c100",
  "en/hoc_viec/reordered": "fac536e1b4946ca0484618ea32c5aa347ab4b2ac016525f167f90451a51f4d1f",
  "en/hoc_viec/production-min": "fac536e1b4946ca0484618ea32c5aa347ab4b2ac016525f167f90451a51f4d1f",
  "en/hoc_viec/production-max": "fac536e1b4946ca0484618ea32c5aa347ab4b2ac016525f167f90451a51f4d1f",
  "en/tho/empty-dom": "32332a17fb72702378f717c10f4b1976f70d62b98704e1702cb862eacae9203f",
  "en/tho/empty-canvas": "fd3b8905a792a1de469959a6b067d5238d2e4fd559df111c95a2d95c0b79370c",
  "en/tho/one": "d54e6cacfb32f65528b6f99b7479b8adf312ac02a4da7dc015139d0c9ac6472a",
  "en/tho/reordered": "6ce99e6898c17e511eb39b07f4efe619b6db04dafef10541f41b03edd82ce96e",
  "en/tho/production-min": "0d14c2bbf5c74eee62bc120bd606942c7565cec131398f6c0f98ec8828fd8256",
  "en/tho/production-max": "a47c8bb0a93f294ffe8368da35c03a36053f44d616cf680a6561b6b9358d60e0",
  "en/tho_ca/empty-dom": "32332a17fb72702378f717c10f4b1976f70d62b98704e1702cb862eacae9203f",
  "en/tho_ca/empty-canvas": "fd3b8905a792a1de469959a6b067d5238d2e4fd559df111c95a2d95c0b79370c",
  "en/tho_ca/one": "d54e6cacfb32f65528b6f99b7479b8adf312ac02a4da7dc015139d0c9ac6472a",
  "en/tho_ca/reordered": "6ce99e6898c17e511eb39b07f4efe619b6db04dafef10541f41b03edd82ce96e",
  "en/tho_ca/production-min": "a47c8bb0a93f294ffe8368da35c03a36053f44d616cf680a6561b6b9358d60e0",
  "en/tho_ca/production-max": "0814dde5c14ed1f59d0bf5b81c553ca1fea2712b65c5c1b98b2213703da49dc3"
};

// Full raw dispatch multiset: no coordinate stripping, reason changes or deduplication.
const DISPATCH_ERRORS = [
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
];
const OWN = 'js/jobs4/transport/route_sheet.js:42:247: source-context: Unresolved scalar conversion';
// Exact sibling removals reviewed in docs/RGCLEAN3{b,d,e,f,g,hF,i,j,k,l,m,n}_REPORT.md.
// Keep the dispatch ledger immutable and require every other occurrence verbatim.
const MERGED_ROWS = [
  // RGCLEAN3n: six cellsink wrapper occurrences.
  'js/cellsink.js:163:128: source-context: Unresolved signage callee binding',
  'js/cellsink.js:163:134: source-context: Unresolved signage callee binding',
  'js/cellsink.js:163:137: source-context: Unresolved signage callee binding',
  'js/cellsink.js:164:57: source-context: Unresolved signage callee binding',
  'js/cellsink.js:164:63: source-context: Unresolved signage callee binding',
  'js/cellsink.js:164:85: source-context: Unresolved signage callee binding',
  // RGCLEAN3k: complete market/theatre/kit family.
  'js/interior/special/chosat.js:118:151: source-context: Non-string sign input',
  'js/interior/special/kit.js:80:42: source-context: Unresolved binding line',
  'js/interior/special/nhahat.js:45:88: source-context: Non-string sign input',
  'js/interior/special/nhahat.js:84:37: source-context: Branch-dependent sign text',
  'js/interior/special/nhahat.js:84:72: source-context: Non-string sign input',
  'js/interior/special/nhahat.js:84:86: source-context: Branch-dependent sign text',
  'js/interior/special/nhahat.js:84:102: source-context: Non-string sign input',
  // RGCLEAN3b: port number labels.
  'js/jobs4/port/pilot.js:215:82: source-context: Unresolved scalar conversion',
  'js/jobs4/port/pilot.js:289:84: source-context: Unresolved scalar conversion',
  'js/jobs4/port/pilot_props.js:223:163: source-context: Branch-dependent sign text',
  'js/jobs4/port/pilot_props.js:223:244: source-context: Branch-dependent sign text',
  // RGCLEAN3d/e/f/g: fishing counts and registered landmark lettering.
  'js/life2.js:52:295: source-context: Unresolved scalar conversion',
  'js/lm/buudien.js:93:52: source-context: Unresolved binding ch',
  'js/lm/buudien.js:94:41: source-context: Unresolved binding ch',
  'js/lm/bvviettiep.js:118:309: source-context: Unsupported call in text flow',
  'js/lm/general_compound.js:158:69: source-context: Unresolved member text',
  // RGCLEAN3i: explicit cinema style options.
  'js/lm/rap78.js:74:34: source-context: Non-string sign input',
  'js/lm/rap78.js:76:40: source-context: Computed/spread/method object flow',
  'js/lm/rap78.js:89:46: source-context: Non-string sign input',
  // RGCLEAN3hF/j: registered campus and UBND lettering.
  'js/lm/school_kit.js:175:23: source-context: Unresolved member title',
  'js/lm/school_kit.js:175:38: source-context: Non-string sign input',
  'js/lm/ubnd.js:204:37: source-context: Non-string sign input',
  // RGCLEAN3l/m: postcard and event counts.
  'js/ui/tour-postcard.js:71:164: source-context: Unresolved scalar conversion',
  'js/ui/tour-postcard.js:83:13: source-context: Unresolved scalar conversion',
  'js/v2/street_events.js:119:60: source-context: Unresolved scalar conversion',
  'js/v2/street_events.js:190:29: source-context: Unresolved scalar conversion',
];
const expectedResidual = DISPATCH_ERRORS.slice();
for (const row of [OWN, ...MERGED_ROWS]) {
  assert.equal(expectedResidual.filter(e=>e===row).length,1,'exactly one reviewed occurrence: '+row);
  expectedResidual.splice(expectedResidual.indexOf(row),1);
}
// RGCLEAN2b: subtract each reviewed facade occurrence, keeping the dispatch ledger intact.
const completedFacade = DISPATCH_ERRORS.filter(row=>row.startsWith('js/facade_atlas.js:'));
assert.equal(completedFacade.length,4);
for(const row of completedFacade){
  const at=expectedResidual.indexOf(row);assert.ok(at>=0,row);expectedResidual.splice(at,1);
}
const assertResidual = rows => assert.deepEqual(sorted(rows),sorted(expectedResidual));

test('RGCLEAN3c whole shipped family clears the owned ordinal and reviewed sibling occurrences',()=>{
  assert.deepEqual(errorsFor(source,configuredRules),[]);
  const actual=shipped.flatMap(file=>{const s=read(file);return checkContent(file,releaseText(file,s).check,configuredRules,s).errors;});
  assert.equal(actual.length,expectedResidual.length);assertResidual(actual);
  assert.equal(actual.filter(e=>e.startsWith('js/facade_atlas.js:')).length,0);
  assert.equal(actual.filter(e=>e==='js/facade_atlas.js:1207:26: source-context: Unresolved member t').length,0);
});

test('RGCLEAN3c exact residual multiset rejects each restored, changed, moved and duplicate dispatch row',()=>{
  assertResidual(expectedResidual);
  for(const row of DISPATCH_ERRORS)for(const restored of [[row],[row,row],[row+' changed reason'],[row.replace(/:\d+:\d+:/,':9999:1:')]]){
    assert.throws(()=>assertResidual([...expectedResidual,...restored]),{code:'ERR_ASSERTION'});
  }
  assert.throws(()=>assertResidual([...expectedResidual,'new diagnostic']),{code:'ERR_ASSERTION'});
});

test('RGCLEAN3c restored scalar expression and extra raw sinks are refused with real provenance',()=>{
  const current="drawUiText(ctx, uiFormat(contentText(TEXT, 'disc'), {d: i + 1}), x, y)";
  assert.ok(source.includes(current));
  const bad=source.replace(current,'ctx.fillText(String(i + 1), x, y)');
  const errors=errorsFor(bad);assert.equal(errors.length,1);assert.match(errors[0],/source-context: Unresolved scalar conversion$/);
  const context=classifySourceText({path:owner,source:bad,publicPlaces:rules.publicPlaces,modules:configured({[owner]:bad}).sourceModules});
  const unknown=context.signs.filter(s=>s.unknown);
  assert.equal(unknown.length,1);assert.equal(bad.slice(unknown[0].start,unknown[0].end),'String(i + 1)');
  for(const addition of ['ctx.fillText(external,0,0);','ctx.fillText(String(external),0,0);'])assert.notDeepEqual(errorsFor(source+'\n'+addition),[]);
});

test('RGCLEAN3c real module and import-stripping VM preserve every BASE paint/style/order/lifecycle capture',()=>{
  const ranks=Object.keys(rankStops);
  assert.deepEqual(ranks,['hoc_viec','tho','tho_ca']);
  const isolated=rawModule(source);
  assert.deepEqual(Object.keys(api).sort(),['createRackPuzzle','createRouteSheet']);
  for(const module of [api,isolated])for(const lang of ['vi','en'])for(const rank of ranks)for(const mode of ['empty-dom','empty-canvas','one','reordered','production-min','production-max']){
    const key=[lang,rank,mode].join('/'),record=capture(module,lang,rank,mode);
    assert.equal(hash(record),PAINT[key],key);
  }
});

test('RGCLEAN3c legacy rack API, optional callbacks, absent canvas and neutral disc authority remain valid',()=>{
  assert.equal(api.createRouteSheet.length,1);assert.equal(api.createRackPuzzle.length,1);
  assert.ok(Object.isFrozen(api.createRouteSheet));assert.ok(Object.isFrozen(api.createRackPuzzle));
  for(const module of [api,rawModule(source)])for(const lang of ['vi','en']){
    const {task,table}=fixture('hoc_viec',1),r=recording(false);
    const sheet=module.createRouteSheet(r.host,{task,table,lang});sheet.dispose();assert.equal(r.live(),0);
    const rack=module.createRackPuzzle(r.host,{task,lang,validate:()=>({ok:true,strapId:'strap'}),onLoad:()=>{}});
    assert.ok(Object.isFrozen(rack));rack.dispose();rack.dispose();assert.equal(r.live(),0);
  }
  const table=contentTable(NAMETAGS,'content/v2/ui/nametags.json');
  for(const lang of ['vi','en'])assert.equal(uiPlain(uiFormat(contentText(table,'disc',lang),{d:6})),'6');
  assert.throws(()=>contentText(NAMETAGS,'disc'),/unregistered/);
  assert.throws(()=>contentText({disc:'{d}'},'disc'),/unregistered/);
});

test('RGCLEAN3c registered existing table is shipped, brand clean and bilingual controls fail',()=>{
  const file='content/v2/ui/nametags.json';
  assert.deepEqual(selectFiles([file],rules).files,[file]);
  assert.deepEqual(scanBrandText(owner,source).hits,[]);assert.deepEqual(scanContentJson(file,read(file)).hits,[]);
  assert.deepEqual(scanContentPairs(NAMETAGS,{file}),[]);
  assert.ok(scanContentPairs({label:{vi:'Tên'}},{file}).length);
  const forged="import {contentTable,contentText,drawUiText} from '../../shared/ui_text.js';const t=contentTable({disc:'{d}'},'content/v2/ui/nametags.json');drawUiText(ctx,contentText(t,'disc'),0,0);";
  assert.notDeepEqual(errorsFor(forged),[]);
});
