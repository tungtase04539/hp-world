await import('../net/register.mjs');

const {default: test} = await import('node:test');
const {default: assert} = await import('node:assert/strict');
const fs = await import('node:fs');
const {createHash} = await import('node:crypto');
const THREE = await import('three');
const {plan} = await import('../../js/schools/plan.js');
const {parseCeremonyTable} = await import('../../js/nq/shared/ceremony.js');
const {RULES} = await import('../../js/gfx/subsys.js');
const {scanJsLiterals} = await import('../../tools/check_i18n_js.mjs');
const {BRAND_WATCH} = await import('../../js/brands.js');
const {contentTable} = await import('../../js/shared/ui_text.js');
const root = new URL('../../', import.meta.url);
const ownURL = new URL('js/schools/index.js', root);
let api;
try {api = await import(ownURL.href);} catch (error) {
  if (error.code !== 'ERR_MODULE_NOT_FOUND' || error.url !== ownURL.href) throw error;
  api = {STREAM: {3:{R:300,K:8,near:150},2:{R:260,K:6,near:130},1:{R:180,K:4,near:90},0:{R:120,K:3,near:60}},
    CALL_CAP:{3:10,2:10,1:8,0:6}, SLICE_VERTS:20000, SLICE_MS:4,
    initSchools: () => ({tick(){},stats:()=>({built:0,resident:0,calls:0,tris:0,texMiB:0}),
      debug:()=>({sliceVertsMax:0,sliceMsMax:0,merges:0,colliders:0,signSlots:0}),resident:()=>[],dispose(){}})};
}
const {STREAM, CALL_CAP, SLICE_VERTS, SLICE_MS, initSchools} = api;
const decorTable = contentTable(JSON.parse(fs.readFileSync(new URL('content/schools/decor.json', root))), 'content/schools/decor.json');
const ceremonyTable = parseCeremonyTable(JSON.parse(fs.readFileSync(new URL('content/nq/ceremony.json', root))));
const before = Date.parse('2026-11-12T23:59:30+07:00'), midnight = before + 30000;
const levels = ['mn','th','thcs','thpt','lc','voc'];
function schools(cluster = false) {
  return Array.from({length: cluster ? 8 : 12}, (_, i) => {
    const x = cluster ? (i % 4) * 60 : i * (1600 / 11), z = cluster ? Math.floor(i / 4) * 80 : 0;
    const synth = cluster ? 0 : i % 3, w = [4,5,6,7,7,7][i % 6];
    return {id:'sc06_'+i,lv:levels[i % 6],zone:'core',synth,seed:2011+i,
      poly:synth === 2 ? [] : [x-25,z,x+25,z,x+25,z+48,x-25,z+48],
      blocks:synth === 2 ? [] : [{ring:[x-22,z+35,x+22,z+35,x+22,z+44,x-22,z+44],fl:4}],
      gate:{x,z,th:Math.PI,w,d:4},flag:{x,z:z+9},road:[[x-80,z-4],[x+80,z-4]],roads:[[x-80,z-4,x+80,z-4,2,2]]};
  });
}
function documentStub() {
  const listeners = new Map(), fontListeners = new Set(), canvases = [], texts = [];
  const face = {family:'Be Vietnam Pro',weight:'700',status:'loaded',unicodeRange:'U+0000-FFFF'};
  const fonts = {load:async()=>[face], [Symbol.iterator]:function*(){yield face;},
    addEventListener:(_type,fn)=>fontListeners.add(fn),removeEventListener:(_type,fn)=>fontListeners.delete(fn)};
  return {listeners,fontListeners,canvases,texts,fonts,
    addEventListener(type,fn){if(!listeners.has(type))listeners.set(type,new Set());listeners.get(type).add(fn);},
    removeEventListener(type,fn){listeners.get(type)?.delete(fn);},
    createElement(tag){
      assert.equal(tag,'canvas');
      const target = {font:'',fillText(text){texts.push({canvas,text});},measureText(s){const px=Number.parseFloat(this.font.replace(/^700\s+/,''))||32;
        return {width:s.length*px*.52,actualBoundingBoxAscent:px*.72,actualBoundingBoxDescent:px*.17};}};
      const ctx = new Proxy(target,{get:(o,k)=>k in o ? o[k] : ()=>{}});
      const canvas={width:0,height:0,getContext:()=>ctx};canvases.push(canvas);return canvas;
    }};
}
function setup(tier = 3, {cluster=false, realClock=false, sliceClock, rows=schools(cluster), anchors, height=()=>0} = {}) {
  const scene = new THREE.Scene(), world = {colliders:[],updaters:[],lmMasses:[]}, solids = [], doc = documentStub();
  const viewer = {x:rows[0]?.gate.x ?? 0,z:rows[0]?.gate.z ?? 0};
  let wall = before;
  const clockSamples = [];
  // Match SC07's registered content boundary; pass each returned table by reference.
  const names=contentTable(Object.fromEntries(rows.map((s,i)=>[s.id,{vi:'SCHOOL '+i,en:'SCHOOL '+i}])), 'content/schools/names.json');
  const deps={scene,tier,schools:rows,names,lang:'vi',decorTable,ceremonyTable,viewer:()=>viewer,
    anchors:anchors ?? [{id:'anchor_a',gate:{x:20,z:-10,th:0,w:6}},{id:'anchor_b',gate:{x:150,z:-10,th:0,w:5}},
      {id:'thptnq',gate:{x:0,z:-30,th:0,w:8}}],
    now:()=>wall,clock:sliceClock ?? (realClock ? ()=>{const n=performance.now();clockSamples.push(n);return n;} : ()=>0),
    addCollider:(x,z,r)=>world.colliders.push({x,z,r}),lmSolid:(ring,key)=>{
      let x0=1e9,z0=1e9,x1=-1e9,z1=-1e9;
      for(const [x,z] of ring){x0=Math.min(x0,x);x1=Math.max(x1,x);z0=Math.min(z0,z);z1=Math.max(z1,z);}
      assert.ok([x0,z0,x1,z1].every(Number.isFinite),'world solid bounds must be finite');
      solids.push({ring,key,x0,z0,x1,z1});
    },
    groundHeightNoDeck:height,doc,flagOn:true,search:''};
  const h=initSchools(world,deps);
  return {h,scene,world,solids,doc,rows,viewer,deps,clockSamples,setNow:n=>{wall=n;}};
}
function tickN(f,n=30,time=5){for(let i=0;i<n;i++)f.h.tick(1/60,time+i/60);}
function schoolRoot(f){return f.scene.getObjectByName('lmp_school_root');}
function drawObjects(f){const out=[];schoolRoot(f)?.traverseVisible(o=>{
  if(o.isMesh && (!o.isInstancedMesh || o.count>0) && (o.geometry.drawRange.count??Infinity)>0 &&
    (o.geometry.index?.count??o.geometry.attributes.position?.count??0)>0)out.push(o);
});return out;}
function measured(f){const objects=drawObjects(f), textures=new Set();
  schoolRoot(f)?.traverse(o=>{for(const m of [o.material].flat().filter(Boolean))for(const value of Object.values(m))if(value?.isTexture)textures.add(value);});
  return {calls:objects.length,tris:objects.reduce((sum,o)=>sum+Math.min(o.geometry.drawRange.count,
    o.geometry.index?.count??o.geometry.attributes.position.count)/3*(o.isInstancedMesh?o.count:1),0),
    texMiB:[...textures].reduce((sum,t)=>sum+(t.image?.width??0)*(t.image?.height??0)*4*(t.generateMipmaps?4/3:1)/2**20,0),textures:textures.size};
}
const caps=[{mass:8000,detail:400,tex:2},{mass:15000,detail:1000,tex:3},{mass:24000,detail:3000,tex:12},{mass:30000,detail:4500,tex:12}];
function checkBudgets(f,tier){const s=f.h.stats(),d=f.h.debug(),m=measured(f),anchors=f.deps.anchors.filter(a=>a.id!=='thptnq').length;
  assert.ok(s.resident<=STREAM[tier].K,JSON.stringify(s));
  assert.ok(s.calls<=CALL_CAP[tier],JSON.stringify(s));
  assert.ok(s.tris<=caps[tier].mass+s.resident*(caps[tier].detail+200)+(s.resident+anchors)*120,JSON.stringify(s));
  assert.ok(s.texMiB<=caps[tier].tex,JSON.stringify(s));
  assert.equal(s.calls,m.calls);assert.equal(s.tris,m.tris);assert.ok(Math.abs(s.texMiB-m.texMiB)<1e-8);
  assert.ok(d.sliceVertsMax<=SLICE_VERTS);assert.ok(d.signSlots<=8);assert.equal(f.world.updaters.length,0);
  return {...s,signSlots:d.signSlots};
}
function walk(f,tier){tickN(f);const initial=[...f.h.resident()].sort(),textures=measured(f).textures;
  f.setNow(midnight);
  const sequence=[],maximum={calls:0,tris:0,texMiB:0,resident:0,signSlots:0};
  const last=f.rows[9].gate.x,start=f.rows[0].gate.x;
  const positions=[];for(let x=start;x<last;x+=10)positions.push(x);positions.push(last);
  positions.push(...positions.slice(0,-1).reverse());
  const colliderCount=f.world.colliders.length;
  for(const x of positions){f.viewer.x=x;for(let k=0;k<2;k++){
    f.h.tick(1/60,10+sequence.length/60);const s=checkBudgets(f,tier);sequence.push(s);
    for(const key of Object.keys(maximum))maximum[key]=Math.max(maximum[key],s[key]);
    assert.equal(f.world.colliders.length,colliderCount);
  }}
  tickN(f);assert.deepEqual([...f.h.resident()].sort(),initial);assert.equal(measured(f).textures,textures);
  for(const s of f.rows.slice(0,10)){Object.assign(f.viewer,s.gate);tickN(f);assert.ok(f.h.resident().includes(s.id),s.id+' must become resident within 30 ticks');}
  return {sequence,maximum};
}

test('SC06 red: residency follows the player',()=>{
  const f=setup();try{Object.assign(f.viewer,f.rows[3].gate);tickN(f);
    assert.ok(f.h.stats().resident>=1,'player at a school gate must have that school resident');
  }finally{f.h.dispose();}
});

test('CIFIX64 SC06 registered fixtures paint school names and ceremony text',async()=>{
  for(const tier of [0,3]){
    const f=setup(tier);
    try{
      const names=f.deps.names,decor=f.deps.decorTable;
      assert.ok(Object.isFrozen(names));assert.ok(Object.isFrozen(decor));
      const snapshot=JSON.stringify({names,decor});
      for(let i=0;i<8;i++)await Promise.resolve();
      f.setNow(midnight);tickN(f);
      const signCanvas=f.scene.getObjectByName('lmp_school_signs').material.map.image;
      const signTexts=f.doc.texts.filter(row=>row.canvas===signCanvas).map(row=>row.text);
      assert.ok(signTexts.length>0,'font-ready resident schools must paint their names');
      for(const id of f.h.resident())assert.ok(signTexts.includes(names[id].vi),id+' must paint its supplied name');
      const captionCanvas=f.scene.getObjectByName('lmp_school_decor_banner').material.map.image;
      const captions=f.doc.texts.filter(row=>row.canvas===captionCanvas).map(row=>row.text);
      assert.ok(captions.length>0,'ceremony text must reach the decor canvas');
      for(const text of captions)assert.equal(text,decor.banner.vi.normalize('NFC').toLocaleUpperCase('vi'));
      assert.equal(f.deps.names,names);assert.equal(f.deps.decorTable,decor);
      assert.equal(JSON.stringify({names,decor}),snapshot,'painting must preserve the supplied tables');
      checkBudgets(f,tier);
    }finally{f.h.dispose();}
  }
});

test('SC06 public contracts and missing dependency diagnostics',()=>{
  assert.deepEqual(STREAM,{3:{R:300,K:8,near:150},2:{R:260,K:6,near:130},1:{R:180,K:4,near:90},0:{R:120,K:3,near:60}});
  assert.ok(Object.isFrozen(STREAM));for(const row of Object.values(STREAM))assert.ok(Object.isFrozen(row));
  assert.deepEqual(CALL_CAP,{3:10,2:10,1:8,0:6});assert.ok(Object.isFrozen(CALL_CAP));
  assert.equal(SLICE_MS,4);assert.ok(SLICE_VERTS>0&&SLICE_VERTS<=20000);
  const f=setup();try{for(const key of ['scene','tier','schools','names','decorTable','ceremonyTable','viewer','addCollider']){
    const deps={...f.deps};delete deps[key];assert.throws(()=>initSchools(f.world,deps),e=>e instanceof TypeError&&e.message.includes(key));
  }}finally{f.h.dispose();}
});

const budgetRows=[];
for(const tier of [0,1,2,3])test('SC06 T'+tier+': deterministic walk, budgets and G8',t=>{
  const first=setup(tier),second=setup(tier);
  try{const a=walk(first,tier),b=walk(second,tier);assert.deepEqual(a.sequence,b.sequence);
    assert.equal(first.h.stats().built,12);assert.ok(first.h.debug().merges>1);budgetRows.push({tier,gpu:'node',case:'walk',...a.maximum});
    t.diagnostic('SC06_SEQUENCE tier='+tier+' sha256='+createHash('sha256').update(JSON.stringify(a.sequence)).digest('hex'));
  }finally{first.h.dispose();second.h.dispose();}
});

test('SC06 near detail and exit hysteresis use independent distance thresholds',()=>{
  const f=setup(3,{rows:schools().slice(0,1),anchors:[]});
  const detailTris=()=>drawObjects(f).filter(o=>/^lmp_school_detail_/.test(o.name)).reduce((n,o)=>n+o.geometry.index.count/3,0);
  try{tickN(f);const near=detailTris();assert.ok(near>0);
    f.viewer.x=STREAM[3].near+1;tickN(f);assert.ok(detailTris()<near,'near-only geometry must leave beyond near');
    f.viewer.x=STREAM[3].R+10;tickN(f);assert.deepEqual(f.h.resident(),[f.rows[0].id]);
    f.viewer.x=STREAM[3].R+21;tickN(f);assert.deepEqual(f.h.resident(),[]);
    f.viewer.x=STREAM[3].R+10;tickN(f);assert.deepEqual(f.h.resident(),[],'entry requires R');
    f.viewer.x=STREAM[3].R;tickN(f);assert.deepEqual(f.h.resident(),[f.rows[0].id]);
  }finally{f.h.dispose();}
});

test('SC06 caches exactly one plan per injected school and preserves input data',()=>{
  const row=schools()[0];let reads=0;
  const proxy=new Proxy(row,{get(object,key){if(key==='roads')reads++;return object[key];}});
  plan(proxy,3);const once=reads;reads=0;const before=JSON.stringify(row);
  const f=setup(3,{rows:[proxy],anchors:[]});try{assert.equal(reads,once);tickN(f,100);assert.equal(reads,once);assert.equal(JSON.stringify(row),before);}finally{f.h.dispose();}
});

test('SC06 massing admits the nearest unbuilt campus at tick time',()=>{
  const f=setup();try{Object.assign(f.viewer,f.rows[3].gate);tickN(f);
    const mesh=f.scene.getObjectByName('lmp_school_massing');
    const x=mesh.geometry.attributes.position.getX(mesh.geometry.index.getX(0));
    assert.ok(Math.abs(x-f.rows[3].gate.x)<30,'first installed mass must be at the current viewer school');
  }finally{f.h.dispose();}
});

test('SC06 merge slices obey both clocks and vertex bounds and publish atomically',()=>{
  let time=0;const f=setup(3,{cluster:true,sliceClock:()=>time+=.05});
  try{f.viewer.x=90;f.viewer.z=40;f.h.tick(1/60,1);
    assert.equal(f.h.stats().resident,0,'unfinished merge must not publish a partial resident set');
    for(let i=0;i<30;i++){f.h.tick(1/60,2+i/60);assert.ok(f.h.debug().sliceVertsMax<=SLICE_VERTS);assert.ok(f.h.debug().sliceMsMax<=SLICE_MS);}
    assert.equal(f.h.stats().resident,8);const old=f.scene.getObjectByName('lmp_school_detail_solid');let released=0;
    old.geometry.addEventListener('dispose',()=>released++);f.viewer.x=1000;
    for(let i=0;i<30;i++)f.h.tick(1/60,3+i/60);
    assert.equal(f.h.stats().resident,0);assert.equal(released,1,'atomic replacement must dispose the previous geometry');
  }finally{f.h.dispose();}
});

test('SC06 G2: eight dense T3 campuses share the call and geometry ledger',()=>{
  const f=setup(3,{cluster:true});try{f.viewer.x=90;f.viewer.z=40;tickN(f,100);f.setNow(midnight);f.h.tick(1/60,20);
    assert.equal(f.h.stats().resident,8);const s=checkBudgets(f,3);assert.equal(f.h.debug().signSlots,8);
    budgetRows.push({tier:3,gpu:'node',case:'cluster',...s});
  }finally{f.h.dispose();}
});

function circlePush(p,colliders,pr=.45){
  for(const c of colliders){const ddx=p.x-c.x,ddz=p.z-c.z,d=Math.hypot(ddx,ddz),min=c.r+pr;
    if(d<min&&d>.001){p.x=c.x+ddx/d*min;p.z=c.z+ddz/d*min;}}
}
for(const tier of [0,1,2,3])test('SC06 T'+tier+': static collision registration preserves every gate passage',()=>{
  const f=setup(tier);try{
    assert.ok(f.world.colliders.length>0);assert.equal(f.h.debug().colliders,f.world.colliders.length);
    let expectedSolids=0;
    for(const s of f.rows){const p=plan(s,tier);expectedSolids+=p.blocks.length;
      const own=f.world.colliders.filter(c=>Math.abs(c.x-s.gate.x)<60&&Math.abs(c.z-s.gate.z)<70);
      let perimeter=0;for(let i=0;i<s.poly.length;i+=2){const j=(i+2)%s.poly.length;perimeter+=Math.hypot(s.poly[i]-s.poly[j],s.poly[i+1]-s.poly[j+1]);}
      assert.ok(own.length<=2+Math.ceil(perimeter/3),s.id+' collider cap '+own.length);
      for(let d=-4;d<=4;d+=.1){const probe={x:p.gate.x+Math.sin(p.gate.th)*d,z:p.gate.z+Math.cos(p.gate.th)*d},original={...probe};
        circlePush(probe,f.world.colliders);assert.ok(Math.hypot(probe.x-original.x,probe.z-original.z)<=.05,s.id+' gate probe '+d);}
    }
    assert.equal(f.solids.length,expectedSolids);assert.equal(f.world.lmMasses.length,expectedSolids);
    for(const [i,mass] of f.world.lmMasses.entries()){
      assert.match(mass.key,/^school_sc06_/);assert.ok(mass.h>0);
      assert.ok(mass.ring.length>=3&&mass.ring.every(point=>Array.isArray(point)&&point.length===2&&point.every(Number.isFinite)),
        'world polygon API requires coordinate pairs');
      assert.equal(mass.ring,f.solids[i].ring);
    }
    const count=f.world.colliders.length;tickN(f,100);assert.equal(f.world.colliders.length,count);assert.equal(f.world.updaters.length,0);
    f.h.dispose();assert.equal(f.world.colliders.length,count);assert.equal(f.world.lmMasses.length,expectedSolids);
  }finally{f.h.dispose();}
});

test('SC06 decor midnight, shared wind time and excluded anchor',async()=>{
  const f=setup();try{await Promise.resolve();await Promise.resolve();tickN(f);
    assert.equal(drawObjects(f).filter(o=>/^lmp_school_decor_/.test(o.name)).length,0);
    const banner=f.scene.getObjectByName('lmp_school_decor_banner'),bunting=f.scene.getObjectByName('lmp_school_decor_bunting');
    const ids=[banner.geometry.uuid,bunting.geometry.uuid];f.setNow(midnight);f.h.tick(1/60,123.5);
    assert.equal(drawObjects(f).filter(o=>/^lmp_school_decor_/.test(o.name)).length,2);
    assert.deepEqual([banner.geometry.uuid,bunting.geometry.uuid],ids);
    const expected=f.h.resident().length+2;assert.equal(banner.count,expected,'thptnq must not be a decor gate');
    const matrix=new THREE.Matrix4();for(let i=0;i<banner.count;i++){banner.getMatrixAt(i,matrix);
      assert.ok(Math.hypot(matrix.elements[12],matrix.elements[14]+30)>.01,'excluded anchor must not be added');}
    const cloth=f.scene.getObjectByName('lmp_school_flag_cloth'),shader={uniforms:{},vertexShader:'#include <common>\n#include <begin_vertex>'};
    cloth.material.onBeforeCompile(shader);assert.equal(shader.uniforms.uTime.value,123.5);
    f.h.tick(1/60,128);assert.equal(shader.uniforms.uTime.value,128);
  }finally{f.h.dispose();}
});

test('SC06 __hp survives replacement after init and exposes exactly the stats fields',()=>{
  const previous=globalThis.__hp,f=setup();try{globalThis.__hp={};f.h.tick(1/60,7);
    assert.deepEqual(Object.keys(globalThis.__hp.schools),['built','resident','calls','tris','texMiB']);
    assert.deepEqual(globalThis.__hp.schools,f.h.stats());assert.equal(Object.getOwnPropertyDescriptor(globalThis.__hp,'schools').configurable,true);
    const other={owned:true};globalThis.__hp={schools:other};f.h.tick(1/60,8);assert.equal(globalThis.__hp.schools,other);
  }finally{f.h.dispose();if(previous===undefined)delete globalThis.__hp;else globalThis.__hp=previous;}
});

test('SC06 dispose releases all created resources and listeners, including pending jobs',()=>{
  const created=new Set(),disposed=new Set(),restores=[];let disposeCalls=0;
  function wrap(proto,key,observe){const original=proto[key];proto[key]=function(...args){observe(this,...args);return original.apply(this,args);};restores.push(()=>{proto[key]=original;});}
  wrap(THREE.BufferGeometry.prototype,'setAttribute',o=>created.add(o));wrap(THREE.Material.prototype,'setValues',o=>created.add(o));
  wrap(THREE.Object3D.prototype,'add',(_o,...objects)=>{for(const object of objects)if(object?.isInstancedMesh)created.add(object);});
  const descriptor=Object.getOwnPropertyDescriptor(THREE.Texture.prototype,'needsUpdate');
  Object.defineProperty(THREE.Texture.prototype,'needsUpdate',{...descriptor,set(value){created.add(this);descriptor.set.call(this,value);}});
  restores.push(()=>Object.defineProperty(THREE.Texture.prototype,'needsUpdate',descriptor));
  for(const proto of [THREE.BufferGeometry.prototype,THREE.Material.prototype,THREE.Texture.prototype,THREE.InstancedMesh.prototype])wrap(proto,'dispose',o=>{disposed.add(o);disposeCalls++;});
  let f;try{f=setup(3,{cluster:true});tickN(f,2);f.viewer.x=120;f.h.tick(1/60,12);tickN(f,100);
    f.viewer.x=1000;f.h.tick(1/60,13);f.h.dispose();
    for(const object of created)assert.ok(disposed.has(object),object.type+' '+object.uuid+' must be disposed');
    assert.ok(created.size>20);assert.equal(f.doc.fontListeners.size,0);assert.equal([...f.doc.listeners.values()].reduce((n,s)=>n+s.size,0),0);
    assert.equal(f.scene.children.filter(o=>/^lmp_school_/.test(o.name)).length,0);assert.equal(f.world.updaters.length,0);
    const count=disposeCalls,s=f.h.stats();f.h.dispose();f.h.tick(1/60,50);assert.equal(disposeCalls,count);assert.deepEqual(f.h.stats(),s);
  }finally{f?.h.dispose();for(const restore of restores.reverse())restore();}
});

test('SC06 policy, Provides and landmarks naming',()=>{
  const source=fs.existsSync(ownURL)?fs.readFileSync(ownURL,'utf8'):'';
  assert.match(source,/export function initSchools\(/);assert.match(source,/export const STREAM\b/);assert.match(source,/export const CALL_CAP\b/);assert.match(source,/'lmp_school_root'/);
  assert.deepEqual(scanJsLiterals(source,{file:'js/schools/index.js'}),[]);
  assert.doesNotMatch(source,/[À-ỹ]/u);for(const token of BRAND_WATCH)assert.ok(!new RegExp('\\b'+token+'\\b','i').test(source),token);
  assert.doesNotMatch(source,/<svg|<text|setInterval|setTimeout|Math\.random|\bfetch\b|Google|Street View|audit\//i);
  assert.doesNotMatch(source,/(?:from\s*|import\s*\()\s*['"][^'"]*(?:data\.js|names\.json|world\.js|main\.js)['"]/);
  const f=setup();try{tickN(f);schoolRoot(f).traverse(o=>{assert.match(o.name,/^lmp_school_/);assert.equal(RULES.find(([,re])=>re.test(o.name))?.[0],'landmarks');});}finally{f.h.dispose();}
});

test('SC06 empty schools and injected terrain keep runtime resources bounded',()=>{
  const empty=setup(0,{rows:[],anchors:[]});try{tickN(empty);assert.deepEqual(empty.h.resident(),[]);assert.equal(empty.h.stats().built,0);assert.equal(empty.h.stats().calls,0);}finally{empty.h.dispose();}
  const f=setup(1,{height:()=>7});try{tickN(f);const sign=f.scene.getObjectByName('lmp_school_signs'),matrix=new THREE.Matrix4();sign.getMatrixAt(0,matrix);assert.ok(matrix.elements[13]>7);}finally{f.h.dispose();}
});

if(process.env.SC06_BUDGET_OUT)test('SC06 write measured walk and cluster evidence',()=>{fs.writeFileSync(process.env.SC06_BUDGET_OUT,JSON.stringify(budgetRows,null,2)+'\n');});
if(process.env.SC06_SLICES_OUT)test('SC06 T3 real monotonic slice calibration, three runs',()=>{
  const runs=[];
  for(let run=0;run<3;run++){
    const f=setup(3,{cluster:true,realClock:true}),samples=[];
    try{for(let i=0;i<300;i++){
      f.viewer.x=(i%60)*5;f.clockSamples.length=0;f.h.tick(1/60,i/60);
      if(f.clockSamples.length>1)samples.push(f.clockSamples.at(-1)-f.clockSamples[0]);
    }
    const sorted=samples.toSorted((a,b)=>a-b),p95=sorted[Math.floor((sorted.length-1)*.95)]??0,max=sorted.at(-1)??0;
    runs.push({run:run+1,tier:3,gpu:'node',sliceVerts:SLICE_VERTS,samples:sorted.length,p95,max,debug:f.h.debug(),milliseconds:samples});
    assert.ok(p95<=4,'slice p95 '+p95);assert.ok(max<=8,'slice max '+max);
    }finally{f.h.dispose();}
  }
  fs.writeFileSync(process.env.SC06_SLICES_OUT,JSON.stringify({tier:3,gpu:'node',SLICE_MS,SLICE_VERTS,runs},null,2)+'\n');
});
