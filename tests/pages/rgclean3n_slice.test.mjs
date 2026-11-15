await import('../net/register.mjs');
const {default:test} = await import('node:test');
const {default:assert} = await import('node:assert/strict');
const fs = await import('node:fs');
const {createHash} = await import('node:crypto');
const {execFileSync} = await import('node:child_process');
const {checkContent,releaseText,selectFiles,qaOnlySource,siteNetworkSource} = await import('../../tools/build_pages.mjs');
const {classifySourceText} = await import('../../tools/source_text_context.mjs');
const {stageRules,sourceModule,sourceRows} = await import('./rgclean3_shared.mjs');
const {parse,walk} = await import('../../tools/gfx/patch_audit.mjs');
const {contentTable,contentText,uiPlain} = await import('../../js/shared/ui_text.js');
const {scanBrandText,scanContentJson,validateAllowlist} = await import('../../tools/ci_brand_grep.mjs');
const {scanContentPairs} = await import('../../tools/check_i18n_content.mjs');
const {scanJsLiterals} = await import('../../tools/check_i18n_js.mjs');
const {BRAND_WATCH,debrand} = await import('../../js/brands.js');
const THREE = await import('three');
const root = new URL('../../',import.meta.url);
const read = file => fs.readFileSync(new URL(file,root),'utf8');
const digest = value => createHash('sha256').update(value).digest('hex');
const file = 'js/cellsink.js', source = read(file), rules = stageRules(read,root);
const manifest = JSON.parse(read('tools/pages_manifest.json'));
const tracked = execFileSync('git',['ls-files','--cached','--others','--exclude-standard'],{cwd:root,encoding:'utf8',timeout:20000}).trim().split('\n');
const shipped = selectFiles([...new Set(tracked)],rules).files.filter(p=>/\.(?:m?js|html)$/.test(p));
// Frozen from pinned dispatch 743446303526f3c989fa98b6c5481ee1dbdffe8d, before candidate validation.
const DISPATCH_ERRORS = {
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
const DISPATCH_SOURCES = {
  "js/facade_atlas.js": "b26b9ec7042d5321180f76d99b2f80b1e0a387813448edc3f033e5f7a8b54bd4",
  "js/interior/special/chosat.js": "ac0b00584afca7ef2d24bb41a1e492f1413e438e2dc6ec135460ceff8a19d656",
  "js/interior/special/kit.js": "1f220ab6e127d1c932db460e049803e7f3ea0f9f91dabebd0b816485ff562d08",
  "js/interior/special/nhahat.js": "ccceb392fbc058f50c4797a103bc10976b57f458da6d5bdd8bfac068dc13636d",
  "js/jobs4/port/pilot.js": "716fadd7785f051c43ffca907947e2b4bb45b5b3fce873ebfa029834eb816a26",
  "js/jobs4/port/pilot_props.js": "43ef6e81224dbd8676eab4a09ea3490313dccea7a0584ba96d6048bdb7d2fb8f",
  "js/jobs4/transport/route_sheet.js": "9d36a2fbf0e8b06fbe0f4b6ceeb4e9df662bda5991a55c7c9de0d8528c19de37",
  "js/life2.js": "7e901bac05f228bf4b0d6697ed6386a9f224fc66368744f8599bf58c8384b64d",
  "js/lm/buudien.js": "8d05b6f1b06dbb368d41a9649a13232dc7435e893b12ac652a3d9cd24efbf9da",
  "js/lm/bvviettiep.js": "30dce8c64531ab935797bb083e0b8d5d269f20a1c43054696b920c61886f9fbd",
  "js/lm/general_compound.js": "34fa23205a3f3507ea54da3e1efa0a76118e3cab87c76605386410263dcfbb35",
  "js/lm/rap78.js": "3f697bd8b9bb809a98023bac30ceab66ff9423d738d11967c7f28f94410b230e",
  "js/lm/school_kit.js": "929ef2d0873481b61ce0d8ca5837760a602b6ed6f2c13fced0d13f5c1e19289d",
  "js/lm/ubnd.js": "61c60fb4fe56ce47205c2585149efa6a7892b64e9e9670cd4793dba78a617760",
  "js/ui/tour-postcard.js": "6e92e7e9fb68a520e23afd5881aaeb872d559fbfe2595fb0ffc386434847e395",
  "js/v2/street_events.js": "6071f34c9b4024a182ce878f6a76533a4f815d88944dab4235d774594ff745e8",
  "js/lm/kit.js": "4fe5734e7ef86347da7fa0a0c3b6588c83021119b5a732848eec540cef2e50a3",
  "js/world_labels.js": "688614da0f3df8a1f7070e66dc23f2c5b4e6bf48b494e6f5954719dcd047cdb2"
};
const OWNED_ROWS = [
  {
    "expression": "this",
    "reason": "Unresolved signage callee binding",
    "occurrence": 1,
    "start": 9696,
    "end": 9700,
    "line": 163,
    "column": 128
  },
  {
    "expression": "s",
    "reason": "Unresolved signage callee binding",
    "occurrence": 1,
    "start": 9702,
    "end": 9703,
    "line": 163,
    "column": 134
  },
  {
    "expression": "...a",
    "reason": "Unresolved signage callee binding",
    "occurrence": 1,
    "start": 9705,
    "end": 9709,
    "line": 163,
    "column": 137
  },
  {
    "expression": "this",
    "reason": "Unresolved signage callee binding",
    "occurrence": 2,
    "start": 9771,
    "end": 9775,
    "line": 164,
    "column": 57
  },
  {
    "expression": "guardText(s0, stats)",
    "reason": "Unresolved signage callee binding",
    "occurrence": 1,
    "start": 9777,
    "end": 9797,
    "line": 164,
    "column": 63
  },
  {
    "expression": "...a",
    "reason": "Unresolved signage callee binding",
    "occurrence": 2,
    "start": 9799,
    "end": 9803,
    "line": 164,
    "column": 85
  }
];
const CATALOGUE_SHA = "90c49bc065d0b7b7db52f16dcecb011fd7d14cd8bc63c7ff7dd480cbc5a26089";
const CELL_COPY_SHA = "a501fc3b33dd4dfe50b6acee15255aa13aa0a4584cc8335684f913c7d7ea0695";
const DISPATCH_JS_FINDINGS = [
  {
    "path": "js/cellsink.js",
    "line": 1000,
    "column": 41,
    "literal": "(vô danh)",
    "rule": "unpaired-vietnamese",
    "occurrence": 1,
    "fingerprint": "b0b7721749f1c0934215a6db1a425aabc7e20d31a30160a0116bdb92ba3e6716"
  },
  {
    "path": "js/cellsink.js",
    "line": 1034,
    "column": 51,
    "literal": "[cellsink] ${MODE}: ${bl . length} nhà ô → giữ ${_report . keptBuildings}, gỡ ${nRem} (đè ${_report . removed . overlap}, gần ${_report . removed . near}, cỏ ${_report . removed . park}, trùng ${_report . removed . dup}, hero ${nHero}, đồ treo ${propsRemoved}); collider −${deadCol . size}, FC −${deadFC . size}; claim ${nClaims}; khoảng trống: dời ${clr . moved . length}, gỡ ${clr . removed . length}, kẹt ${clr . stuck . length} (${clr . ms} ms); ${_report . ms} ms",
    "rule": "unpaired-vietnamese",
    "occurrence": 1,
    "fingerprint": "1fcc8f561452d25c1faa181b57d9e95860db52131ea503c95b54330a23a53ea2"
  }
];
const BASE_RUN_DRAW = "(t, L, g) => {\n    let texts = null, base = null;\n    const ft = g.fillText, st = g.strokeText, fr = g.fillRect, W = L.w, H = L.h;\n    g.fillText = function (s0, ...a) { const s = guardText(s0, stats); (texts || (texts = [])).push(String(s)); return ft.call(this, s, ...a); };\n    g.strokeText = function (s0, ...a) { return st.call(this, guardText(s0, stats), ...a); };\n    g.fillRect = function (x, y, ww, hh) { if (base === null && x <= 0 && y <= 0 && ww >= W && hh >= H) base = String(this.fillStyle); return fr.call(this, x, y, ww, hh); };\n    try { L.draw(g, W, H); } finally { delete g.fillText; delete g.strokeText; delete g.fillRect; }\n    if (texts) t.userData.signTexts = texts;\n    if (base) t.userData.base = base;\n  }";
const REGISTERED = [
  "content/v2/ui/cell_labels.json",
  "content/v2/ui/landmark_labels.json",
  "content/v2/ui/nametags.json"
];
const ownedErrors = DISPATCH_ERRORS.phocang.filter(row=>row.startsWith(file+':'));
assert.equal(ownedErrors.length,6);
const expected = site => {
  const rows = DISPATCH_ERRORS[site].filter(row=>!row.startsWith('js/facade_atlas.js:'));
  for(const row of ownedErrors){const i=rows.indexOf(row);assert.notEqual(i,-1);rows.splice(i,1);}
  return rows.sort();
};
const assertRows = (site,actual) => {
  // Sibling slices may clear more rows after dispatch; compare complete raw rows, counting duplicates.
  const left=expected(site);
  for(const row of actual){
    assert.ok(!row.startsWith(file+':'),'owned cellsink rows must be cleared');
    const at=left.indexOf(row);assert.ok(at>=0,'unexpected diagnostic row: '+row);left.splice(at,1);
  }
};
const ownErrors = s => checkContent(file,releaseText(file,s).check,rules,s).errors;
const classify = (p,s=read(p)) => classifySourceText({path:p,source:s,publicPlaces:rules.publicPlaces,modules:rules.sourceModules});

test('RGCLEAN3n complete cellsink source is proven with the shipped public-place provider',()=>{
  assert.deepEqual(ownErrors(source),[]);
  const context=classify(file,source);
  assert.deepEqual(sourceRows(source,context),[]);
  assert.deepEqual(context.errors,[]);
  assert.deepEqual(context.uiText.contentRefs.map(r=>r.path).sort(),REGISTERED.slice().sort());
  assert.equal(context.uiText.sinks.filter(s=>s.api==='drawUiText').length,1);
  assert.deepEqual(context.uiText.userSites,[],'authored labels never use a moderator');
});

for(const site of ['phocang','haiphong3d'])test('RGCLEAN3n WHOLE shipped '+site+' diagnostic multiset permits cleared siblings and bounds duplicates',()=>{
  const errors=[],config=manifest.sites.find(s=>s.project===site);
  for(const p of shipped){
    const s=siteNetworkSource(p,qaOnlySource(p,read(p),rules),config);
    errors.push(...checkContent(p,releaseText(p,s).check,rules,s).errors);
  }
  assertRows(site,errors);
  assert.ok(errors.length<=DISPATCH_ERRORS[site].length-6);
  assert.equal(errors.filter(r=>r.startsWith('js/facade_atlas.js:')).length,0);
  assert.equal(errors.filter(r=>r==='js/facade_atlas.js:1207:26: source-context: Unresolved member t').length,0);
});

test('RGCLEAN3n full multiset permits cleared siblings and rejects added, changed, shifted and duplicate rows',()=>{
  for(const site of ['phocang','haiphong3d']){
    const rows=expected(site);assertRows(site,rows);assertRows(site,[]);
    for(let i=0;i<rows.length;i++){
      const missing=rows.slice();missing.splice(i,1);assert.doesNotThrow(()=>assertRows(site,missing));
      for(const change of [
        r=>r.push(r[i]),r=>{r[i]=r[i].replace('source-context:','source-context: changed');},
        r=>{r[i]=r[i].replace(/:(\d+):/,(_,n)=>':'+(+n+1)+':');},
      ]){const bad=rows.slice();change(bad);assert.throws(()=>assertRows(site,bad),{code:'ERR_ASSERTION'});}
    }
    for(const row of ownedErrors)assert.throws(()=>assertRows(site,[...rows,row]),{code:'ERR_ASSERTION'});
    assert.throws(()=>assertRows(site,[...rows,'js/new.js:1:1: source-context: new expression']),{code:'ERR_ASSERTION'});
  }
});

test('RGCLEAN3n restoring EACH owned receiver/text/rest expression fails the complete source gate',()=>{
  const fill='return paintCellText(this, s, a, ft, st, false);';
  const stroke='return paintCellText(this, guardText(s0, stats), a, ft, st, true);';
  assert.ok(source.includes(fill));assert.ok(source.includes(stroke));
  const controls=[
    [fill,'ft.call(this)',0],[fill,'ft.call(null, s)',1],[fill,'ft.call(null, 0, ...a)',2],
    [stroke,'st.call(this)',3],[stroke,'st.call(null, guardText(s0, stats))',4],[stroke,'st.call(null, 0, ...a)',5],
  ];
  for(const [from,expression,index]of controls){
    const bad=source.replace(from,'return '+expression+';'),context=classify(file,bad);
    assert.notDeepEqual(ownErrors(bad),[],OWNED_ROWS[index].expression);
    assert.ok(sourceRows(bad,context).some(row=>row.expression===OWNED_ROWS[index].expression),JSON.stringify(OWNED_ROWS[index]));
  }
});

const ownCopy=JSON.parse(read('content/v2/ui/cell_labels.json'));
const canonicalCopy=JSON.parse(read('content/v2/ui/landmark_labels.json'));
// These paired labels preserve the dispatch list even when siblings remove live signs.
const DISPATCH_CATALOGUE=Object.freeze([...Object.values(ownCopy).map(r=>r.vi),canonicalCopy.thcsnq.vi,canonicalCopy.thcstp.vi].sort());
const coveredCatalogue=new Set([...DISPATCH_CATALOGUE,...Object.values(ownCopy).flatMap(r=>[r.vi,r.en])]);
const independentCatalogue=()=>[...new Set(classify('js/world.js').signs.filter(s=>!s.unknown).map(s=>s.text))].sort();
function catalogue(){
  const live=new Set(independentCatalogue());
  return [...coveredCatalogue].filter(text=>live.has(text)).sort();
}
function assertCatalogue(independent){
  assert.ok(independent.length<=391,'live catalogue is bounded by dispatch');
  for(const text of independent)assert.ok(coveredCatalogue.has(text),'unowned catalogue text: '+text);
}
test('RGCLEAN3n complete independent authored catalogue: stable paired JSON, canonical reuse, no JS copy allowance',()=>{
  const independent=independentCatalogue();
  assertCatalogue(independent);
  // Pins the content of the cell_labels/landmark_labels JSON the catalogue is derived from (not a literal list).
  assert.equal(digest(JSON.stringify(DISPATCH_CATALOGUE)),CATALOGUE_SHA,'frozen dispatch catalogue');
  assert.deepEqual(catalogue(),independent);
  assert.equal(digest(JSON.stringify(ownCopy)),CELL_COPY_SHA,'stable cellsink vi/en pairs');
  // Regression: removed siblings and already paired copy are allowed; unowned growth is not.
  assertCatalogue(DISPATCH_CATALOGUE);assertCatalogue([]);
  for(let i=0;i<DISPATCH_CATALOGUE.length;i++)assertCatalogue(DISPATCH_CATALOGUE.filter((_,j)=>j!==i));
  const translation=Object.values(ownCopy).map(r=>r.en).find(text=>!DISPATCH_CATALOGUE.includes(text));
  assert.ok(translation);assertCatalogue([translation]);
  for(const text of ['UNOWNED_SIBLING_LABEL',DISPATCH_CATALOGUE[0]+' changed']){
    assert.throws(()=>assertCatalogue([text]),{code:'ERR_ASSERTION'});
  }
  assert.throws(()=>assertCatalogue([...coveredCatalogue].slice(0,392)),{code:'ERR_ASSERTION'});
  assert.equal(Object.keys(ownCopy).length,389);
  assert.ok(Object.keys(ownCopy).every(key=>/^cell_\d{4}$/.test(key)));
  for(const p of REGISTERED){
    assert.ok(selectFiles([p],rules).files.includes(p),p+' shipped');
    assert.deepEqual(scanContentPairs(JSON.parse(read(p)),{file:p}),[]);
    assert.deepEqual(scanContentJson(p,read(p)).hits,[]);
  }
  for(const row of Object.values(ownCopy)){
    assert.ok(row.vi.trim()&&row.en.trim());
    assert.deepEqual(row.vi.match(/\{[^{}]+\}/g)??[],row.en.match(/\{[^{}]+\}/g)??[]);
  }
  const allow=validateAllowlist(JSON.parse(read('tools/data/brand_grep_allow.json')));
  assert.deepEqual(scanBrandText(file,source,allow).hits,[]);
  // Thirty inserted lines shift the two unchanged legacy inventory spans.
  assert.deepEqual(scanJsLiterals(source,{file}),DISPATCH_JS_FINDINGS.map(row=>({...row,line:row.line+30})),'no new fingerprint or owner growth, even for registered copy');
  const table=contentTable(ownCopy,'content/v2/ui/cell_labels.json'),key=Object.keys(table)[0];
  assert.throws(()=>contentText(ownCopy,key),/ui_text_unregistered/);
  const unpaired=structuredClone(ownCopy);delete unpaired[key].en;
  assert.ok(scanContentPairs(unpaired,{file:'content/v2/ui/cell_labels.json'}).length);
  const forged=source.replace('contentTable(CELL_CONTENT,',"contentTable({name:{vi:'Tên',en:'Name'}},");
  assert.notDeepEqual(ownErrors(forged),[]);
  assert.ok(!/jobs_service|scene_labels|checkBoardText|userText|Object\.setPrototypeOf/.test(source));
});

function functionSource(s,name){
  const found=[];walk(parse(s),n=>{
    if(n.type==='VariableDeclarator'&&n.id.name===name)found.push(n.init);
    if(n.type==='FunctionDeclaration'&&n.id?.name===name)found.push(n);
  });
  assert.equal(found.length,1,name);return s.slice(found[0].start,found[0].end);
}
async function runtime(s=source){
  const helpers=['guardText','recorderCtx'];if(s.includes('function paintCellText('))helpers.push('paintCellText');
  const module=await sourceModule(file,s+'\nexport { '+helpers.join(',')+' };');
  return {module,make(stats){return Function('guardText','paintCellText','stats','return ('+functionSource(s,'runDraw')+');')(module.guardText,module.paintCellText,stats);}};
}
function nativeContext(){
  const calls=[],styles=[],returns={fill:Symbol('fill'),stroke:Symbol('stroke'),rect:Symbol('rect')};
  const style=receiver=>styles.push(Object.fromEntries(['fillStyle','strokeStyle','font','textAlign','textBaseline','lineWidth','globalAlpha'].map(k=>[k,receiver[k]])));
  // Native canvas converts the text argument through WebIDL before painting.
  const proto={fillText(text,...args){style(this);calls.push({op:'fill',receiver:this,args:[String(text),...args]});return returns.fill;},strokeText(text,...args){style(this);calls.push({op:'stroke',receiver:this,args:[String(text),...args]});return returns.stroke;},fillRect(...args){style(this);calls.push({op:'rect',receiver:this,args});return returns.rect;}};
  return {calls,styles,returns,proto,g:Object.assign(Object.create(proto),{fillStyle:'#abcdef'})};
}
function clean(ctx){for(const key of ['fillText','strokeText','fillRect'])assert.equal(Object.hasOwn(ctx,key),false,key+' deleted in finally');}

test('RGCLEAN3n actual interposer preserves borrowed/frozen receivers, prototype methods, every argument and returned value',async()=>{
  const {make}=await runtime(),stats={brandHits:[]},run=make(stats),n=nativeContext();
  const borrowed=Object.freeze(Object.create(n.proto)),tail={tail:true},text=ownCopy.cell_0019.vi,t={userData:{}};
  const args=[[1,2],[1,2,0],[1,2,undefined],[1,2,NaN],[1,2,Infinity,tail,'last'],[]];
  run(t,{w:32,h:16,draw(c){
    for(const a of args){assert.equal(c.fillText.call(borrowed,text,...a),n.returns.fill);assert.equal(c.strokeText(text,...a),n.returns.stroke);}
    assert.equal(c.fillRect(0,0,32,16),n.returns.rect);
  }},n.g);
  const expected=args.flatMap(a=>[{op:'fill',receiver:borrowed,args:[text,...a]},{op:'stroke',receiver:n.g,args:[text,...a]}]);
  expected.push({op:'rect',receiver:n.g,args:[0,0,32,16]});assert.deepEqual(n.calls,expected);
  assert.deepEqual(t.userData,{signTexts:args.map(()=>text),base:'#abcdef'});clean(n.g);clean(borrowed);
});

test('RGCLEAN3n exact BASE paint/style traces for every whole label and both languages, numeric/empty slots and recorder metadata',async()=>{
  const {module,make}=await runtime(),base=Function('guardText','stats','return ('+BASE_RUN_DRAW+');')(module.guardText,{brandHits:[]});
  const values=[...Object.values(ownCopy).flatMap(r=>[r.vi,r.en]),canonicalCopy.thcsnq.vi,canonicalCopy.thcsnq.en,canonicalCopy.thcstp.vi,canonicalCopy.thcstp.en,'',0,-0,-7,.5,Number.MAX_SAFE_INTEGER,'+','★','0787.286.999'];
  const paint=(run,ctx,t)=>run(t,{w:64,h:32,draw(c){c.fillStyle='#123456';c.fillRect(0,0,64,32);for(const [i,v]of values.entries()){c.font='bold 18px serif';c.fillText(v,i,2,0,'rest');c.strokeStyle='#abcdef';c.strokeText(v,i,4,Infinity,'tail');}}},ctx);
  const a=nativeContext(),b=nativeContext(),at={userData:{}},bt={userData:{}};
  paint(base,a.g,at);paint(make({brandHits:[]}),b.g,bt);
  assert.deepEqual(b.calls.map(({op,args})=>({op,args})),a.calls.map(({op,args})=>({op,args})));
  assert.deepEqual(b.styles,a.styles,'every native operation retains the full canvas text style');
  assert.deepEqual(bt.userData,at.userData);
  const ar={userData:{}},br={userData:{}};paint(base,module.recorderCtx(64,32),ar);paint(make({brandHits:[]}),module.recorderCtx(64,32),br);assert.deepEqual(br,ar);
});

test('RGCLEAN3n unknown and nonfinite values are refused after the original brand policy; refusal counters and recording survive',async()=>{
  const {module,make}=await runtime(),n=nativeContext(),stats={brandHits:[]},t={userData:{}};
  const raw=BRAND_WATCH.find(s=>debrand(s.toUpperCase())!==s.toUpperCase().trim());assert.ok(raw);
  const expectedStats={brandHits:[]},filtered=module.guardText(raw,expectedStats);
  make(stats)(t,{w:32,h:16,draw(c){c.fillText('UNREGISTERED_RUNTIME_LABEL',1,2);c.strokeText('UNREGISTERED_RUNTIME_LABEL',3,4);c.fillText(NaN,1,2);c.strokeText(Infinity,3,4);c.fillText(raw,5,6);}},n.g);
  assert.ok(n.calls.every(c=>c.args[0]===filtered));
  assert.deepEqual(stats.brandHits,expectedStats.brandHits);
  assert.deepEqual(t.userData.signTexts,['UNREGISTERED_RUNTIME_LABEL','NaN',String(filtered)]);
  clean(n.g);
});

test('RGCLEAN3n exact thrown errors, nested calls and three-method cleanup use the actual function',async()=>{
  const {module,make}=await runtime(),label=ownCopy.cell_0019.vi;
  for(const nativeFailure of [false,true]){
    const n=nativeContext(),error={sentinel:'paint'},t={userData:{}},stats={brandHits:[]};
    if(nativeFailure)n.proto.fillText=function(){throw error;};
    assert.throws(()=>make(stats)(t,{w:32,h:16,draw(c){c.fillText(label,1,2);throw error;}},n.g),e=>e===error);
    assert.deepEqual(t.userData,{});clean(n.g);
  }
  function nested(runFactory){
    const n=nativeContext(),stats={brandHits:[]},outer={userData:{}},inner={userData:{}};
    runFactory(stats)(outer,{w:32,h:16,draw(c){c.fillText(label,1,2);runFactory(stats)(inner,{w:32,h:16,draw(d){d.strokeText(label,3,4,0);d.fillText(label,5,6,7,'nested');}},c);}},n.g);
    clean(n.g);return {calls:n.calls.map(({op,args})=>({op,args})),outer,inner,stats};
  }
  const old=stats=>Function('guardText','stats','return ('+BASE_RUN_DRAW+');')(module.guardText,stats);
  assert.deepEqual(nested(make),nested(old));
});

test('RGCLEAN3n real imports preserve lazy texture/cache identities, recording, empty slots and post-release drawing',async()=>{
  const {module}=await runtime(),n=nativeContext(),label=ownCopy.cell_0019.vi,created=[];
  const scene=new THREE.Scene(),outer=(w,h,draw)=>{const t={image:{getContext:()=>n.g},userData:{},isTexture:true,source:{}};created.push(t);draw(n.g,w,h);return t;};
  const sink=module.makeCellSink(THREE,scene,()=>{},[],[],outer);
  const draw=(g,w,h)=>{g.fillStyle='#123456';g.fillRect(0,0,w,h);g.fillText(label,1,2,0);g.strokeText('',3,4);};
  const first=sink.makeTex(32,16,draw,'same'),again=sink.makeTex(32,16,draw,'same');
  assert.equal(first,again);assert.equal(created.length,1);assert.deepEqual(n.calls,[]);
  sink.recordTexts(first);assert.deepEqual(first.userData,{signTexts:[label],base:'#123456'});assert.deepEqual(n.calls,[]);
  sink.settleTextures(new Set());assert.deepEqual(n.calls.map(c=>c.op),['rect','fill','stroke']);
  assert.deepEqual(first.userData,{signTexts:[label],base:'#123456'});assert.equal(sink.stats.texHit,1);assert.equal(sink.stats.texDrawn,1);clean(n.g);
  sink.release();const next=sink.makeTex(32,16,draw);assert.notEqual(first,next);assert.equal(sink.stats.texDrawn,2);assert.equal(n.calls.length,6);clean(n.g);
});
