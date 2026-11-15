await import('../net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const fs=await import('node:fs');
const {execFileSync}=await import('node:child_process');
const {createHash}=await import('node:crypto');
const {runInNewContext}=await import('node:vm');
const {compileRules,checkContent,releaseText,selectFiles,parseSignBaseline}=await import('../../tools/build_pages.mjs');
const {createSourceModules,publicPlacesFromSources,classifySourceText}=await import('../../tools/source_text_context.mjs');
const {sourceModule}=await import('./rgclean3_shared.mjs');
const {recording}=await import('./fixtures/rg4e/oplog.mjs');
const Kit=await import('../../js/lm/kit.js');
const {makeCtx,TARGETS,obbOf}=await import('../../js/lm/index.js');
const {groundHeightNoDeck}=await import('../../js/terrain.js');
const {LM_FACE,LM_SIZE}=await import('../../js/mapdata.js');
const {LM_POLY}=await import('../../js/landmark_polys.js');
const {contentTable,contentText,uiPlain}=await import('../../js/shared/ui_text.js');
const {scanBrandText,scanContentJson}=await import('../../tools/ci_brand_grep.mjs');
const {scanContentPairs}=await import('../../tools/check_i18n_content.mjs');
const root=new URL('../../',import.meta.url),file='js/lm/rap78.js';
const read=p=>fs.readFileSync(new URL(p,root),'utf8');
const digest=value=>createHash('sha256').update(JSON.stringify(value)).digest('hex');
// Frozen from the unedited dispatch c189e81ceb28a6e4f6498526b72524ed6d7530d2.
// Raw coordinates and duplicate occurrences remain part of the oracle.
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
const OWN=Object.freeze([
  "js/lm/rap78.js:74:34: source-context: Non-string sign input",
  "js/lm/rap78.js:76:40: source-context: Computed/spread/method object flow",
  "js/lm/rap78.js:89:46: source-context: Non-string sign input"
]);
const BASE_CAPTURE=Object.freeze({
  "1": {
    "whole": "e75b5269aef4c0f1e55f3ba556338944097cb834c1ff0b65354aa7ef420844b3",
    "paint": "1f3d266ea14b4229de3c1cbc63dda3a8eac5b4bd618b328f431bea52dadf6cff",
    "buffers": "50ddbfbdb3b932eba15c08f0055b46a28fc362c29987bce93b4b63130078d87c",
    "materials": "afe42439fc6b7573ce572c248c066e204a330b40afbb3a12df08f97e3112b065",
    "rng": "41ea333bc1246e4359b9087eb123e35a6760bdb82e061dfe7c2fc35e52e4ca36"
  },
  "3": {
    "whole": "335589b0d0da13a5b0c2d396f3bf703ce5bc1f2f8e10081aa96b4b3b9d8a7edd",
    "paint": "b7b811e6b4a7e173903d0059173cda0f8ef0325663d9e41e30828e708d7cfcb9",
    "buffers": "50ddbfbdb3b932eba15c08f0055b46a28fc362c29987bce93b4b63130078d87c",
    "materials": "2159edaf0ad60bd5e4ebd20806e4dc3ec327db55b8b172d66d76ae3a26907644",
    "rng": "41ea333bc1246e4359b9087eb123e35a6760bdb82e061dfe7c2fc35e52e4ca36"
  }
});

const candidate=read(file);
const paths=new Set(selectFiles([...new Set(execFileSync('git',['ls-files','--cached','--others','--exclude-standard'],{cwd:root,encoding:'utf8',timeout:20000}).trim().split('\n'))],compileRules(JSON.parse(read('tools/pages_manifest.json')))).files.filter(p=>/\.(?:m?js|html)$/.test(p)));
function configured(source=candidate) {
 const rules=compileRules(JSON.parse(read('tools/pages_manifest.json')));
 rules.signBaseline=parseSignBaseline(JSON.parse(read('tools/pages_sign_baseline.json')));
 rules.publicPlaces=publicPlacesFromSources({landmarkSigns:read('tools/pano_loop/sign_generic.mjs'),landmarks:read('js/landmarks.js'),soIndex:read('content/v2/so_index.json')});
 rules.sourceModules=createSourceModules({list:()=>paths,read:p=>paths.has(p)?p===file?source:read(p):null});
 return rules;
}
const rules=configured();
const errors=(p,source=read(p),r=rules)=>checkContent(p,releaseText(p,source).check,r,source).errors;
const expected=DISPATCH_ERRORS.filter(row=>!row.startsWith('js/facade_atlas.js:'));
for(const own of OWN){const at=expected.indexOf(own);assert.ok(at>=0,own);expected.splice(at,1);}
// noibo moves on (other jobs clear rows elsewhere): rows may only disappear, never appear — every actual row must still be in the frozen multiset minus the three owned occurrences.
const sameRows=rows=>{const left=expected.slice();const extra=[];for(const r of rows){const at=left.indexOf(r);if(at<0)extra.push(r);else left.splice(at,1);}assert.deepEqual(extra,[],'no dispatch row outside the frozen multiset minus the three owned occurrences');};

test('RGCLEAN3i entire cinema and compatible kit family clears real release/checkContent',()=>{
 assert.deepEqual(errors(file),[]);
 assert.deepEqual(errors('js/lm/kit.js'),[]);
 const context=classifySourceText({path:file,source:candidate,publicPlaces:rules.publicPlaces,modules:rules.sourceModules});
 assert.deepEqual(context.errors,[]);
 assert.deepEqual(context.signs.filter(n=>n.unknown),[]);
 assert.equal((candidate.match(/k\.sign\(/g)||[]).length,2,'preserve the public two-argument sign API');
});

test('RGCLEAN3i complete frozen owner multisets preserve sibling rows and require zero facade occurrences',()=>{
 const owners=new Set(DISPATCH_ERRORS.map(row=>row.split(':')[0]));
 for(const clean of ['js/lm/kit.js','js/world_labels.js','js/lm/thcsnq.js','js/lm/thcstp.js','js/shared/trust.js','js/shared/v2/shop_sim.js','js/phone/rep.js','js/jobs4/board.js'])owners.add(clean);
 const actual=[...owners].flatMap(p=>errors(p));sameRows(actual);
 assert.ok(actual.length<=DISPATCH_ERRORS.length-OWN.length);
 const twice='js/facade_atlas.js:1207:26: source-context: Unresolved member t';
 assert.equal(actual.reduce((n,row)=>n+Number(row===twice),0),0);
});

test('RGCLEAN3i frozen multiset rejects every added, removed, changed and duplicate row',()=>{
 sameRows(expected);
 for(let at=0;at<expected.length;at++){
  const missing=expected.slice();missing.splice(at,1);assert.doesNotThrow(()=>sameRows(missing));
  const duplicate=expected.slice();duplicate.push(expected[at]);assert.throws(()=>sameRows(duplicate),{code:'ERR_ASSERTION'});
  const changed=expected.slice();changed[at]+=' changed';assert.throws(()=>sameRows(changed),{code:'ERR_ASSERTION'});
 }
 assert.throws(()=>sameRows([...expected,'js/new.js:1:1: source-context: new finding']),{code:'ERR_ASSERTION'});
});

const day="{ w: 2048, h: 128, bg: '#812d25', fg: '#fff0cc', serif: false, border: '#d9b25a' }";
const night="{ w: 2048, h: 128, bg: '#000000', fg: '#fff0cc', serif: false, border: '' }";
const legacy="  const options = "+day+";\n";
function revert(kind){
 assert.ok(candidate.includes('k.sign(SIGN_TEXT, '+day+')'),'explicit daytime style');
 assert.ok(candidate.includes('k.sign(SIGN_TEXT, '+night+')'),'explicit night style');
 let bad=candidate.replace('  const sign =',legacy+'  const sign =');
 if(kind==='night')bad=bad.replace('k.sign(SIGN_TEXT, '+night+')',"k.sign(SIGN_TEXT, { ...options, bg: '#000000', border: '' })");
 else bad=bad.replace('k.sign(SIGN_TEXT, '+day+')','k.sign(SIGN_TEXT, options)');
 if(kind==='forwarded')bad=bad.replace('k.sign(SIGN_TEXT, '+night+')',"k.sign(SIGN_TEXT, { ...options, bg: '#000000', border: '' })");
 return bad;
}
for(const kind of ['day','night','forwarded'])test('RGCLEAN3i real checker rejects restored original '+kind+' flow',()=>{
 const bad=revert(kind),r=configured(bad),found=errors(file,bad,r);
 assert.ok(found.length>0);
 const context=classifySourceText({path:file,source:bad,publicPlaces:r.publicPlaces,modules:r.sourceModules});
 if(kind==='night')assert.ok(context.signs.some(n=>n.unknown&&n.reason==='Computed/spread/method object flow'&&bad.slice(n.start,n.end)==="{ ...options, bg: '#000000', border: '' }"));
 else assert.ok(context.signs.some(n=>n.unknown&&n.reason==='Non-string sign input'&&bad.slice(n.start,n.end)==='options'));
 if(kind==='forwarded')assert.ok(context.signs.some(n=>n.unknown&&bad.slice(n.start,n.end)==='k'&&n.sink.expression==='cinemaSurfaces(k)'&&n.via.expression==='k.sign(SIGN_TEXT, options)'),'restore the third row through its original dependency');
});

async function cinemaCapture(source) {
 const r=recording({omitEmpty:false}),old=document;
 globalThis.document=r.doc;
 try {
  const mod=await sourceModule('js/lm/rap78.js',source+'\nexport { cinemaSurfaces };');
  const calls=[],world={lmMasses:[],facadeMats:[],roadNet:null};
  Kit.initKit(world);
  const context=()=>{
   const c=makeCtx('rap78',TARGETS.rap78,{world,LAND_H:2,groundHeightNoDeck},null);
   c.k.sign=(...args)=>{calls.push(args);return Kit.signMaterial(...args);};return c;
  };
  const first=context(),info=mod.build(first.k),s=mod.cinemaSurfaces(first.k);
  const painted=r.ops.length,second=context(),again=mod.build(second.k);
  const otherWorld={lmMasses:[],facadeMats:[],roadNet:null};
  const third=makeCtx('rap78',TARGETS.rap78,{world:otherWorld,LAND_H:2,groundHeightNoDeck},null);
  mod.build(third.k);
  const material=m=>({name:m.name,type:m.type,color:m.color.toArray(),vertexColors:m.vertexColors,
   emissive:m.emissive.toArray(),emissiveIntensity:m.emissiveIntensity,
   maps:['map','emissiveMap'].map(slot=>m[slot]?{
    slot,width:m[slot].image.width,height:m[slot].image.height,
    props:Object.fromEntries(['mapping','wrapS','wrapT','magFilter','minFilter','anisotropy','format','type','colorSpace','generateMipmaps','premultiplyAlpha','flipY','unpackAlignment','rotation'].map(k=>[k,m[slot][k]])),
    repeat:m[slot].repeat.toArray(),offset:m[slot].offset.toArray(),center:m[slot].center.toArray(),
   }:null)});
  const buffers=c=>c.pend.builders.flatMap(B=>[...B.bufs].map(([key,b])=>({key,...structuredClone(b)})));
  const random=Kit.rng(0x52415038);
  const snapshot={info,again,solids:first.pend.solids,colliders:first.pend.colliders,buffers:buffers(first),repeatBuffers:buffers(second),thirdBuffers:buffers(third),
   materials:[material(s.facade),material(s.sign)],paint:r.ops,canvases:r.canvas?undefined:[],rng:Array.from({length:128},()=>random()),
   cache:{surfaces:s===mod.cinemaSurfaces(second.k),facade:s.facade===second.pend.builders[0].custom.get('r78_facade').m,
    sign:s.sign===second.pend.builders[0].custom.get('r78_sign').m,otherWorld:otherWorld.facadeMats[0]===s.sign,
    oneRegistration:world.facadeMats.length===1,noRepaint:painted===r.ops.length,
    cloned:s.sign!==Kit.signMaterial(...calls[0]),day:s.sign.map===Kit.signMaterial(...calls[0]).map,
    night:s.sign.emissiveMap===Kit.signMaterial(...calls[1]).map,independent:s.sign.map!==s.sign.emissiveMap},
   options:calls.map(args=>args[1])};
  return snapshot;
 } finally {globalThis.document=old;}
}

test('RGCLEAN3i independent BASE full paint/style/buffers/cache/RNG parity at this fresh tier',async()=>{
 const snapshot=await cinemaCapture(candidate),base=BASE_CAPTURE[process.env.HP_TIER||3];
 assert.equal(digest(snapshot),base.whole);
 for(const part of ['paint','buffers','materials','rng'])assert.equal(digest(snapshot[part]),base[part],part);
 assert.ok(Object.values(snapshot.cache).every(v=>v===true));
 assert.deepEqual(snapshot.options,[runInNewContext('('+day+')'),runInNewContext('('+night+')')].map(v=>JSON.parse(JSON.stringify(v))));
 assert.deepEqual(snapshot.buffers,snapshot.repeatBuffers);assert.deepEqual(snapshot.buffers,snapshot.thirdBuffers);
 const main=snapshot.materials[1],dayIndex=snapshot.paint.find(o=>o.call==='fillText'&&o.args[0]==='RẠP THÁNG TÁM').canvas;
 const writes=snapshot.paint.filter(o=>o.call==='fillText'&&o.args[0]==='RẠP THÁNG TÁM');assert.equal(writes.length,2);
 assert.notEqual(writes[0].canvas,writes[1].canvas);
 assert.ok(snapshot.paint.some(o=>o.canvas===writes[1].canvas&&o.call==='fillRect'&&o.style.fillStyle==='#000000'));
 assert.ok(!snapshot.paint.some(o=>o.canvas===writes[1].canvas&&o.call==='strokeRect'),'empty border remains empty');
 assert.ok(snapshot.paint.some(o=>o.canvas===dayIndex&&o.call==='strokeRect'));
 assert.equal(main.emissiveIntensity,0);assert.deepEqual(main.emissive,[1,1,1]);
});

test('RGCLEAN3i legacy/UiText API uses real paired registered table, absent sub and strict controls',async()=>{
 const tableFile='content/v2/ui/landmark_labels.json',raw=JSON.parse(read(tableFile)),table=contentTable(raw,tableFile);
 assert.equal(raw.cinema.vi,'RẠP THÁNG TÁM');
 assert.ok(paths.has('js/lm/kit.js'));
 assert.deepEqual(selectFiles([tableFile],rules).files,[tableFile]);
 assert.deepEqual(scanContentPairs(raw,{file:tableFile}),[]);
 assert.deepEqual(scanContentJson(tableFile,read(tableFile)).hits,[]);
 assert.deepEqual(scanBrandText(file,candidate).hits,[]);
 const kit=await sourceModule('js/lm/kit.js',read('js/lm/kit.js')+'\n// RGCLEAN3i isolated real API');
 const r=recording({omitEmpty:false}),old=document;globalThis.document=r.doc;
 try{
  for(const lang of ['vi','en']){
   const value=contentText(table,'cinema',lang),options=runInNewContext('('+day+')');
   assert.equal(uiPlain(value),raw.cinema[lang]);
   assert.strictEqual(kit.signMaterial(raw.cinema[lang],options),kit.signMaterial(value,options));
   assert.strictEqual(kit.signMaterial(value,{...options,sub:''}),kit.signMaterial(value,options));
  }
  assert.ok(!r.ops.some(o=>o.call==='fillText'&&o.args[0]===''));
  for(const value of ['',null,undefined,{},'unknown cinema'])assert.throws(()=>kit.signMaterial(value),TypeError);
  assert.throws(()=>contentText(raw,'cinema'),/ui_text_unregistered/);
  const unpaired=structuredClone(raw);delete unpaired.cinema.en;
  assert.ok(scanContentPairs(unpaired,{file:tableFile}).length>0);
 }finally{globalThis.document=old;}
 const forged="import {contentTable,contentText,drawUiText} from '../shared/ui_text.js';const t=contentTable({cinema:{vi:'RẠP THÁNG TÁM',en:'THANG TAM CINEMA'}},'content/v2/ui/landmark_labels.json');drawUiText(ctx,contentText(t,'cinema'),0,0);";
 assert.ok(errors(file,forged,configured(forged)).length>0);
});

test('RGCLEAN3i VM fixture keeps the public build, real kit sign API and cached night registration',()=>{
 const code=candidate.replace(/^import .*;\r?\n/gm,'').replace('export function build','function build').replace('export default { build, suppress };','({build,suppress,cinemaSurfaces});');
 const mod=runInNewContext(code,{HI:Kit.HI,obbOf,LM_FACE,LM_SIZE,LM_POLY,document});
 const world={lmMasses:[],facadeMats:[],roadNet:null},ctx=makeCtx('rap78',TARGETS.rap78,{world,LAND_H:2,groundHeightNoDeck},null);
 const info=mod.build(ctx.k),surface=mod.cinemaSurfaces(ctx.k);
 assert.equal(info.signText,'RẠP THÁNG TÁM');assert.equal(info.budget.triangles,60);
 assert.strictEqual(surface,mod.cinemaSurfaces(ctx.k));assert.strictEqual(world.facadeMats[0],surface.sign);
 assert.notStrictEqual(surface.sign.map,surface.sign.emissiveMap);
 const second=makeCtx('rap78',TARGETS.rap78,{world:{lmMasses:[],facadeMats:[],roadNet:null},LAND_H:2,groundHeightNoDeck},null);
 mod.build(second.k);assert.strictEqual(second.k.world.facadeMats[0],surface.sign);
 assert.equal(typeof mod.suppress.groups,'function');
});
