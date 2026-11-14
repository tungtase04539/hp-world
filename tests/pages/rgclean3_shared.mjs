// Frozen dispatch evidence at ba67c3e6856dad6d0f72424f4c6c899fd75a4b9b.
// A changed source must clear its entire family; the pending oracle is never rebuilt.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {compileRules,selectFiles,parseSignBaseline} from '../../tools/build_pages.mjs';
import {createSourceModules,publicPlacesFromSources} from '../../tools/source_text_context.mjs';
import {classifySourceText} from '../../tools/source_text_context.mjs';
import {checkContent,releaseText} from '../../tools/build_pages.mjs';
const freeze=value=>{if(value&&typeof value==='object'){for(const x of Object.values(value))freeze(x);Object.freeze(value);}return value;};
export const DISPATCH = freeze({
  "js/world_labels.js": {
    "sha256": "4ed1c367f0e2e0dffdef36dc041b0229f5f30cefde1dd3fc8bbf7936862c638c",
    "rows": [
      {
        "expression": "displayText",
        "reason": "Unresolved member displayText",
        "occurrence": 1
      },
      {
        "expression": "ctx",
        "reason": "Unresolved member displayText",
        "occurrence": 1
      }
    ],
    "errors": [
      "js/world_labels.js:276:16: source-context: Unresolved member displayText",
      "js/world_labels.js:379:15: source-context: Unresolved member displayText"
    ]
  },
  "js/lm/kit.js": {
    "sha256": "a8003e6bbd7bb3d1fbd28d31b65f3ac1f6e16f6382a5f771d5981a9e899269c2",
    "rows": [
      {
        "expression": "text",
        "reason": "Unresolved binding text",
        "occurrence": 1
      },
      {
        "expression": "sub",
        "reason": "Unresolved binding sub",
        "occurrence": 1
      },
      {
        "expression": "title",
        "reason": "Unresolved binding title",
        "occurrence": 1
      },
      {
        "expression": "sub",
        "reason": "Unresolved binding sub",
        "occurrence": 2
      }
    ],
    "errors": [
      "js/lm/kit.js:298:16: source-context: Unresolved binding text",
      "js/lm/kit.js:299:71: source-context: Unresolved binding sub",
      "js/lm/kit.js:1347:16: source-context: Unresolved binding title",
      "js/lm/kit.js:1348:78: source-context: Unresolved binding sub"
    ]
  },
  "js/interior/special/kit.js": {
    "sha256": "1f220ab6e127d1c932db460e049803e7f3ea0f9f91dabebd0b816485ff562d08",
    "rows": [
      {
        "expression": "line",
        "reason": "Unresolved binding line",
        "occurrence": 1
      }
    ],
    "errors": [
      "js/interior/special/kit.js:80:42: source-context: Unresolved binding line"
    ]
  },
  "js/interior/special/chosat.js": {
    "sha256": "ac0b00584afca7ef2d24bb41a1e492f1413e438e2dc6ec135460ceff8a19d656",
    "rows": [
      {
        "expression": "[p.x,1.5,p.z]",
        "reason": "Non-string sign input",
        "occurrence": 1
      }
    ],
    "errors": [
      "js/interior/special/chosat.js:118:151: source-context: Non-string sign input"
    ]
  },
  "js/interior/special/nhahat.js": {
    "sha256": "ccceb392fbc058f50c4797a103bc10976b57f458da6d5bdd8bfac068dc13636d",
    "rows": [
      {
        "expression": "[x,.45+i*c.seating.rake,c.seating.z0+i*c.seating.rowPitch]",
        "reason": "Non-string sign input",
        "occurrence": 1
      },
      {
        "expression": "left?[.24,p[1],mid]:[mid,p[1],.24]",
        "reason": "Branch-dependent sign text",
        "occurrence": 1
      },
      {
        "expression": "[u1-u0,y1-y0]",
        "reason": "Non-string sign input",
        "occurrence": 1
      },
      {
        "expression": "left?{ry:90}:{}",
        "reason": "Branch-dependent sign text",
        "occurrence": 1
      },
      {
        "expression": "{bg:id.endsWith('2')?'fb.teal':'fb.velvet',ink:'paper'}",
        "reason": "Non-string sign input",
        "occurrence": 1
      }
    ],
    "errors": [
      "js/interior/special/nhahat.js:45:88: source-context: Non-string sign input",
      "js/interior/special/nhahat.js:84:37: source-context: Branch-dependent sign text",
      "js/interior/special/nhahat.js:84:72: source-context: Non-string sign input",
      "js/interior/special/nhahat.js:84:86: source-context: Branch-dependent sign text",
      "js/interior/special/nhahat.js:84:102: source-context: Non-string sign input"
    ]
  },
  "js/v2/street_events.js": {
    "sha256": "6071f34c9b4024a182ce878f6a76533a4f815d88944dab4235d774594ff745e8",
    "rows": [
      {
        "expression": "String(p.count)",
        "reason": "Unresolved scalar conversion",
        "occurrence": 1
      },
      {
        "expression": "active.filter(e => e.position).map(e => ({ x:e.position.x, z:e.position.z, kind:e.position.kind, id:e.id, icon:e.icon, labelRef:eventLabelRef(ctx.tables, e) }))",
        "reason": "Unresolved scalar conversion",
        "occurrence": 1
      }
    ],
    "errors": [
      "js/v2/street_events.js:119:60: source-context: Unresolved scalar conversion",
      "js/v2/street_events.js:190:29: source-context: Unresolved scalar conversion"
    ]
  },
  "js/ui/tour-postcard.js": {
    "sha256": "6e92e7e9fb68a520e23afd5881aaeb872d559fbfe2595fb0ffc386434847e395",
    "rows": [
      {
        "expression": "String(total)",
        "reason": "Unresolved scalar conversion",
        "occurrence": 1
      },
      {
        "expression": "draw()",
        "reason": "Unresolved scalar conversion",
        "occurrence": 1
      }
    ],
    "errors": [
      "js/ui/tour-postcard.js:71:164: source-context: Unresolved scalar conversion",
      "js/ui/tour-postcard.js:83:13: source-context: Unresolved scalar conversion"
    ]
  }
});
export const STAGE_FAMILIES=freeze({k:['js/interior/special/kit.js','js/interior/special/chosat.js','js/interior/special/nhahat.js'],l:['js/v2/street_events.js'],m:['js/ui/tour-postcard.js']});
const own=new Set(['js/world_labels.js','js/lm/kit.js']);
const hash=s=>createHash('sha256').update(s).digest('hex');
export function stageExpected(file,source) {
  assert.ok(DISPATCH[file], 'Unlisted staged source: '+file);
  return own.has(file)||hash(source)!==DISPATCH[file].sha256 ? [] : DISPATCH[file].rows;
}
export function sourceRows(source,context) {
  const seen=new Map();
  return context.signs.filter(n=>n.unknown).map(n=>{
    const expression=source.slice(n.start,n.end),reason=n.reason,key=JSON.stringify([expression,reason]),occurrence=(seen.get(key)||0)+1;
    seen.set(key,occurrence);return {expression,reason,occurrence};
  });
}
export function assertStage(file,read,rules,context) {
  const source=read(file);
  context??=classifySourceText({path:file,source,publicPlaces:rules.publicPlaces,modules:rules.sourceModules});
  const errors=checkContent(file,releaseText(file,source).check,rules,source).errors;
  assertStageResult(file,source,context,errors);
  return context;
}
export function assertStageResult(file,source,context,errors) {
  const expected=stageExpected(file,source);
  assert.deepEqual(sourceRows(source,context),expected,file+' complete expression/reason/occurrence multiset');
  assert.deepEqual(context.errors,[],file+' provenance');
  assert.deepEqual(errors,expected.length?DISPATCH[file].errors:[],file+' entire release oracle');
  if(!expected.length){
    assert.ok(context.uiText.contentRefs.length>0,file+' registered content references');
    assert.ok(context.uiText.sinks.length>0||context.signs.some(s=>!s.unknown),file+' proven text sinks');
  }
}
export function assertStageFamily(family,read,rules) {
  const files=STAGE_FAMILIES[family];assert.ok(files,'Unknown family');
  const pending=files.every(file=>hash(read(file))===DISPATCH[file].sha256);
  if(!pending)for(const file of files){
    const source=read(file);
    assert.deepEqual(checkContent(file,releaseText(file,source).check,rules,source).errors,[],family+' changed family must be entirely clean');
  }
  for(const file of files)assertStage(file,read,rules);
}

export function stageRules(read,root=new URL('../../',import.meta.url)) {
  const rules=compileRules(JSON.parse(read('tools/pages_manifest.json')));
  rules.signBaseline=parseSignBaseline(JSON.parse(read('tools/pages_sign_baseline.json')));
  rules.publicPlaces=publicPlacesFromSources({landmarkSigns:read('tools/pano_loop/sign_generic.mjs'),landmarks:read('js/landmarks.js'),soIndex:read('content/v2/so_index.json')});
  const files=execFileSync('git',['ls-files','--cached','--others','--exclude-standard'],{cwd:root,encoding:'utf8',timeout:20000}).trim().split('\n');
  const paths=new Set(selectFiles([...new Set(files)],rules).files.filter(p=>/\.(?:m?js|html)$/.test(p)));
  rules.sourceModules=createSourceModules({list:()=>paths,read:p=>paths.has(p)?read(p):null});
  return rules;
}
export function stageErrors(file,source) {
  return stageExpected(file,source).length?DISPATCH[file].errors:[];
}

// Independent clean admission control. It runs real JSON/UiText, and is never
// used as an expected diagnostic list for production sources.
export function cleanStageControl(file) {
  const depth=file.split('/').length-1;
  const top='../'.repeat(depth);
  const shared='../'.repeat(depth-1)+'shared/ui_text.js';
  return `import DATA from '${top}content/v2/ui/world_labels.json' with { type: 'json' };
import {contentTable,contentText,drawUiText} from '${shared}';
const TABLE=contentTable(DATA,'content/v2/ui/world_labels.json');
export function paint(ctx) { drawUiText(ctx,contentText(TABLE,'mall','vi'),0,0); }
`;
}

// Detached modules still use the real UiText authority and the real JSON files.
// Rewriting module URLs is only a Node fixture seam; no mint or sink is stubbed.
export async function sourceModule(file,source,root=new URL('../../',import.meta.url)) {
  const directory=new URL('.',new URL(file,root));
  const rewritten=source.replace(/(\bfrom\s*|\bimport\s*\(\s*)(['"])([^'"\n]+)\2/g,(all,start,quote,spec)=>{
    const url=spec==='three'?new URL('lib/three.module.js',root):spec.startsWith('three/addons/')?new URL('lib/jsm/'+spec.slice(13),root):spec.startsWith('.')?new URL(spec,directory):null;
    return url?start+quote+url.href+quote:all;
  });
  return import('data:text/javascript;base64,'+Buffer.from(rewritten).toString('base64'));
}

export async function sharedPaintCapture({world,kit,root=new URL('../../',import.meta.url)}) {
  const {recording}=await import('./fixtures/rg4e/oplog.mjs');
  const THREE=await import('three');
  const read=p=>readFileSync(new URL(p,root),'utf8');
  const values=JSON.parse(read('content/v2/ui/landmark_labels.json'));
  const labels=JSON.parse(read('content/v2/ui/world_labels.json'));
  const npcs=JSON.parse(read('content/v2/ui/npc_labels.json'));
  const quests=JSON.parse(read('content/dot3q/npcs.json')).npcs;
  const old=new Map(['document','window','location','getComputedStyle'].map(key=>[key,Object.getOwnPropertyDescriptor(globalThis,key)]));
  const patch=(key,value)=>Object.defineProperty(globalThis,key,{configurable:true,writable:true,value});
  const r=recording({omitEmpty:false});
  r.doc.documentElement={dataset:{theme:'day'}};
  r.doc.fonts={load:async()=>[{}],check:()=>true};
  patch('document',r.doc);patch('window',{addEventListener(){},removeEventListener(){}});
  patch('location',{search:''});patch('getComputedStyle',()=>({getPropertyValue:()=>''}));
  const cases={},raw={};
  const finish=(name,start)=>{const ops=r.ops.slice(start);raw[name]=ops;cases[name]={sha256:hash(JSON.stringify(ops)),operations:ops.length,draws:ops.filter(o=>o.call==='fillText').length};};
  try {
    let start=r.ops.length;
    const atlas=world.createWorldLabelAtlas(THREE);await atlas.ready;
    const names=[...labels.landmarks,...Object.values(npcs),...quests.map(n=>n.name),labels.mall];
    for(const n of quests.filter(n=>n.afterHours)){
      const hours=(n.hourRanges?.length?n.hourRanges:[n.hours]).map(([from])=>`${String(from).padStart(2,'0')}:00`).join(', ');
      names.push({vi:'Bảng tin · mở '+hours,en:'Notice board · opens '+hours});
    }
    const sprites=[];
    for(const lang of ['vi','en','vi'])for(const pair of names)sprites.push(atlas.makeSprite(pair[lang]));
    for(const sprite of sprites)sprite.dispose();
    atlas.dispose();finish('world',start);
    start=r.ops.length;
    // The dispatch paint receipt predates CENTRALSTRIPF's additional fuel row.
    // Exercise exactly its original set; current-table coverage lives in slice.
    const dispatchLabels=freeze({
      "dennghe": {
        "vi": "ĐỀN NGHÈ",
        "en": "NGHE TEMPLE"
      },
      "dinhhk": {
        "vi": "ĐÌNH HÀNG KÊNH",
        "en": "HANG KENH COMMUNAL HOUSE"
      },
      "heritage": {
        "vi": "DI TÍCH LỊCH SỬ – VĂN HOÁ QUỐC GIA",
        "en": "NATIONAL HISTORICAL AND CULTURAL SITE"
      },
      "chuahang": {
        "vi": "CHÙA DƯ HÀNG",
        "en": "DU HANG PAGODA"
      },
      "cinema": {
        "vi": "RẠP THÁNG TÁM",
        "en": "THANG TAM CINEMA"
      },
      "thcsnq": {
        "vi": "THCS NGÔ QUYỀN",
        "en": "NGO QUYEN SECONDARY SCHOOL"
      },
      "thcstp": {
        "vi": "THCS TRẦN PHÚ",
        "en": "TRAN PHU SECONDARY SCHOOL"
      },
      "ubnd": {
        "vi": "ỦY BAN NHÂN DÂN THÀNH PHỐ HẢI PHÒNG",
        "en": "HAI PHONG CITY PEOPLE’S COMMITTEE"
      },
      "guesthouse": {
        "vi": "NHÀ KHÁCH",
        "en": "GUEST HOUSE"
      },
      "office": {
        "vi": "TRỤ SỞ CƠ QUAN",
        "en": "GOVERNMENT OFFICE"
      },
      "petrol": {
        "vi": "CÂY XĂNG",
        "en": "PETROL STATION"
      },
      "dummy": {
        "vi": "LMPROC — KIỂM HẠ TẦNG",
        "en": "LMPROC — INFRASTRUCTURE CHECK"
      }
    });
    for(const key of Object.keys(dispatchLabels))for(const lang of ['vi','en']){
      const pair=values[key];assert.deepEqual(pair,dispatchLabels[key],'historical label is unchanged: '+key);
      const options={w:2048,h:256,bg:'#28457d',fg:'#fff0cf',serif:false,border:'#e8d29e'};
      const first=kit.signMaterial(pair[lang],options);
      assert.equal(kit.signMaterial(pair[lang],options),first,'legacy material identity');
      kit.signMaterial(pair[lang],{...options,sub:pair[lang==='vi'?'en':'vi']});
    }
    finish('material',start);
    start=r.ops.length;
    const temple=kit.templeAtlas('ĐÌNH HÀNG KÊNH',{sub:'DI TÍCH LỊCH SỬ – VĂN HOÁ QUỐC GIA'});
    assert.equal(kit.templeAtlas('ĐÌNH HÀNG KÊNH',{sub:'DI TÍCH LỊCH SỬ – VĂN HOÁ QUỐC GIA'}),temple);
    kit.templeAtlas('CHÙA DƯ HÀNG');finish('temple',start);
    const B=new kit.Builder(),roof={R0:[-8,10,0],R1:[8,10,0],yr:10};
    kit.ridgeDragons(B,roof,temple,{width:3.6,height:1.8,y:.8});
    cases.geometry={sha256:hash(JSON.stringify([...B.bufs])),buckets:[...B.bufs.keys()]};
    const random=kit.rng(0x12345678);cases.rng=Array.from({length:128},()=>random());
    return {cases,raw};
  } finally {
    for(const [key,descriptor]of old)if(descriptor)Object.defineProperty(globalThis,key,descriptor);else delete globalThis[key];
  }
}

// Complete operation/buffer captures taken from the pinned dispatch source.
export const DISPATCH_PAINT=freeze({
  "1": {
    "world": {
      "sha256": "9db2929b7d4466d564d4b493b69af9774c9402379d6ef013223f1851ae6a5f84",
      "operations": 2681,
      "draws": 90
    },
    "material": {
      "sha256": "216cb9f87fad7d706a19177fe7a9a52a41b26a95bf37f217c95d50903c9ba743",
      "operations": 264,
      "draws": 72
    },
    "temple": {
      "sha256": "d7025dd8852cda2a63999d5c7faea09934a36533a18140ac8e144169a0e7a397",
      "operations": 423,
      "draws": 3
    },
    "geometry": {
      "sha256": "5732348e7967c6a07c13d1d3ddcbc9de45198b626620f442e0ab2f837b9d2448",
      "buckets": [
        "templeDetail|core"
      ]
    },
    "rng": [
      0.10615200875326991,
      0.941276284167543,
      0.9398706152569503,
      0.2338848018553108,
      0.9045877147000283,
      0.778330324916169,
      0.2794336583465338,
      0.3410122946370393,
      0.1999083326663822,
      0.35710932151414454,
      0.3698200259823352,
      0.6530541232787073,
      0.6123106309678406,
      0.8474816563539207,
      0.2628940457943827,
      0.306836876552552,
      0.4325747499242425,
      0.18641589721664786,
      0.27501042908988893,
      0.36868147761560977,
      0.574087395099923,
      0.598942592041567,
      0.8741120130289346,
      0.9132595073897392,
      0.7754866706673056,
      0.1558466232381761,
      0.4937057748902589,
      0.17097709723748267,
      0.7343312003649771,
      0.1474314145743847,
      0.14961971971206367,
      0.4821847111452371,
      0.42053504032082856,
      0.6971595727372915,
      0.26152311242185533,
      0.6251088138669729,
      0.13204855262301862,
      0.4541531309951097,
      0.5918003097176552,
      0.15856919949874282,
      0.7309470786713064,
      0.7649589616339654,
      0.17076099151745439,
      0.055594393983483315,
      0.11134625971317291,
      0.7243468279484659,
      0.5085992983076721,
      0.4704125141724944,
      0.6769696197006851,
      0.3044279464520514,
      0.006923730950802565,
      0.4838360706344247,
      0.8768412314821035,
      0.574011230841279,
      0.2416714399587363,
      0.34105417132377625,
      0.7132192275021225,
      0.062298992881551385,
      0.32126353634521365,
      0.7832310944795609,
      0.4502495196647942,
      0.21615292271599174,
      0.8971975487656891,
      0.27404558984562755,
      0.35889286850579083,
      0.04420767817646265,
      0.6433496146928519,
      0.6353564753662795,
      0.7826028009876609,
      0.586486293701455,
      0.0777255657594651,
      0.9254788402467966,
      0.379558163927868,
      0.6495438292622566,
      0.6929616883862764,
      0.15389910736121237,
      0.6395761186722666,
      0.9596985257230699,
      0.16596367582678795,
      0.8856485073920339,
      0.7538661202415824,
      0.9610229644458741,
      0.3734069289639592,
      0.8282742623705417,
      0.8107889869716018,
      0.15987865789793432,
      0.0528685599565506,
      0.16433539730496705,
      0.8941167122684419,
      0.4911637641489506,
      0.04448461555875838,
      0.9569737855345011,
      0.21305058803409338,
      0.17251378134824336,
      0.3415392772294581,
      0.12288294010795653,
      0.5078919704537839,
      0.0941847104113549,
      0.5245085470378399,
      0.7443565111607313,
      0.19778359052725136,
      0.29717957274988294,
      0.7895629529375583,
      0.6700319130904973,
      0.010605668881908059,
      0.741384380729869,
      0.6381505765020847,
      0.6443107409868389,
      0.0703167465981096,
      0.2275053234770894,
      0.0007368349470198154,
      0.8748281768057495,
      0.4439599539618939,
      0.7986166146583855,
      0.059770309599116445,
      0.5191518764477223,
      0.5721928742714226,
      0.3301358534954488,
      0.17837694892659783,
      0.9666428361088037,
      0.4448204862419516,
      0.8343671660404652,
      0.8204377514775842,
      0.7050524316728115,
      0.7182733844965696,
      0.44995215884409845,
      0.20346087962388992,
      0.05329621420241892
    ]
  },
  "3": {
    "world": {
      "sha256": "9db2929b7d4466d564d4b493b69af9774c9402379d6ef013223f1851ae6a5f84",
      "operations": 2681,
      "draws": 90
    },
    "material": {
      "sha256": "35033a732875e9d32ae63841bbd6ee9af91130abc9d74c8622a5ac5098dbae50",
      "operations": 216,
      "draws": 72
    },
    "temple": {
      "sha256": "b81db4040e356cb625f23d5e4d59176e664bc139307c693a02833648d37fe465",
      "operations": 421,
      "draws": 3
    },
    "geometry": {
      "sha256": "5732348e7967c6a07c13d1d3ddcbc9de45198b626620f442e0ab2f837b9d2448",
      "buckets": [
        "templeDetail|core"
      ]
    },
    "rng": [
      0.10615200875326991,
      0.941276284167543,
      0.9398706152569503,
      0.2338848018553108,
      0.9045877147000283,
      0.778330324916169,
      0.2794336583465338,
      0.3410122946370393,
      0.1999083326663822,
      0.35710932151414454,
      0.3698200259823352,
      0.6530541232787073,
      0.6123106309678406,
      0.8474816563539207,
      0.2628940457943827,
      0.306836876552552,
      0.4325747499242425,
      0.18641589721664786,
      0.27501042908988893,
      0.36868147761560977,
      0.574087395099923,
      0.598942592041567,
      0.8741120130289346,
      0.9132595073897392,
      0.7754866706673056,
      0.1558466232381761,
      0.4937057748902589,
      0.17097709723748267,
      0.7343312003649771,
      0.1474314145743847,
      0.14961971971206367,
      0.4821847111452371,
      0.42053504032082856,
      0.6971595727372915,
      0.26152311242185533,
      0.6251088138669729,
      0.13204855262301862,
      0.4541531309951097,
      0.5918003097176552,
      0.15856919949874282,
      0.7309470786713064,
      0.7649589616339654,
      0.17076099151745439,
      0.055594393983483315,
      0.11134625971317291,
      0.7243468279484659,
      0.5085992983076721,
      0.4704125141724944,
      0.6769696197006851,
      0.3044279464520514,
      0.006923730950802565,
      0.4838360706344247,
      0.8768412314821035,
      0.574011230841279,
      0.2416714399587363,
      0.34105417132377625,
      0.7132192275021225,
      0.062298992881551385,
      0.32126353634521365,
      0.7832310944795609,
      0.4502495196647942,
      0.21615292271599174,
      0.8971975487656891,
      0.27404558984562755,
      0.35889286850579083,
      0.04420767817646265,
      0.6433496146928519,
      0.6353564753662795,
      0.7826028009876609,
      0.586486293701455,
      0.0777255657594651,
      0.9254788402467966,
      0.379558163927868,
      0.6495438292622566,
      0.6929616883862764,
      0.15389910736121237,
      0.6395761186722666,
      0.9596985257230699,
      0.16596367582678795,
      0.8856485073920339,
      0.7538661202415824,
      0.9610229644458741,
      0.3734069289639592,
      0.8282742623705417,
      0.8107889869716018,
      0.15987865789793432,
      0.0528685599565506,
      0.16433539730496705,
      0.8941167122684419,
      0.4911637641489506,
      0.04448461555875838,
      0.9569737855345011,
      0.21305058803409338,
      0.17251378134824336,
      0.3415392772294581,
      0.12288294010795653,
      0.5078919704537839,
      0.0941847104113549,
      0.5245085470378399,
      0.7443565111607313,
      0.19778359052725136,
      0.29717957274988294,
      0.7895629529375583,
      0.6700319130904973,
      0.010605668881908059,
      0.741384380729869,
      0.6381505765020847,
      0.6443107409868389,
      0.0703167465981096,
      0.2275053234770894,
      0.0007368349470198154,
      0.8748281768057495,
      0.4439599539618939,
      0.7986166146583855,
      0.059770309599116445,
      0.5191518764477223,
      0.5721928742714226,
      0.3301358534954488,
      0.17837694892659783,
      0.9666428361088037,
      0.4448204862419516,
      0.8343671660404652,
      0.8204377514775842,
      0.7050524316728115,
      0.7182733844965696,
      0.44995215884409845,
      0.20346087962388992,
      0.05329621420241892
    ]
  }
});

export const DISPATCH_RELEASE_ERRORS=freeze({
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
    "js/lm/kit.js:298:16: source-context: Unresolved binding text",
    "js/lm/kit.js:299:71: source-context: Unresolved binding sub",
    "js/lm/kit.js:1347:16: source-context: Unresolved binding title",
    "js/lm/kit.js:1348:78: source-context: Unresolved binding sub",
    "js/lm/rap78.js:74:34: source-context: Non-string sign input",
    "js/lm/rap78.js:76:40: source-context: Computed/spread/method object flow",
    "js/lm/rap78.js:89:46: source-context: Non-string sign input",
    "js/lm/school_kit.js:175:23: source-context: Unresolved member title",
    "js/lm/school_kit.js:175:38: source-context: Non-string sign input",
    "js/lm/ubnd.js:204:37: source-context: Non-string sign input",
    "js/ui/tour-postcard.js:71:164: source-context: Unresolved scalar conversion",
    "js/ui/tour-postcard.js:83:13: source-context: Unresolved scalar conversion",
    "js/v2/street_events.js:119:60: source-context: Unresolved scalar conversion",
    "js/v2/street_events.js:190:29: source-context: Unresolved scalar conversion",
    "js/world_labels.js:276:16: source-context: Unresolved member displayText",
    "js/world_labels.js:379:15: source-context: Unresolved member displayText",
    "js/gfx/caps.js → ../../docs/gfx/sampler_budget.json (docs/gfx/sampler_budget.json) không có trong bản dựng"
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
    "js/lm/kit.js:298:16: source-context: Unresolved binding text",
    "js/lm/kit.js:299:71: source-context: Unresolved binding sub",
    "js/lm/kit.js:1347:16: source-context: Unresolved binding title",
    "js/lm/kit.js:1348:78: source-context: Unresolved binding sub",
    "js/lm/rap78.js:74:34: source-context: Non-string sign input",
    "js/lm/rap78.js:76:40: source-context: Computed/spread/method object flow",
    "js/lm/rap78.js:89:46: source-context: Non-string sign input",
    "js/lm/school_kit.js:175:23: source-context: Unresolved member title",
    "js/lm/school_kit.js:175:38: source-context: Non-string sign input",
    "js/lm/ubnd.js:204:37: source-context: Non-string sign input",
    "js/ui/tour-postcard.js:71:164: source-context: Unresolved scalar conversion",
    "js/ui/tour-postcard.js:83:13: source-context: Unresolved scalar conversion",
    "js/v2/street_events.js:119:60: source-context: Unresolved scalar conversion",
    "js/v2/street_events.js:190:29: source-context: Unresolved scalar conversion",
    "js/world_labels.js:276:16: source-context: Unresolved member displayText",
    "js/world_labels.js:379:15: source-context: Unresolved member displayText",
    "js/gfx/caps.js → ../../docs/gfx/sampler_budget.json (docs/gfx/sampler_budget.json) không có trong bản dựng"
  ]
});
