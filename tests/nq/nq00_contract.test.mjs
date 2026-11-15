await import('../net/register.mjs');
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {fileURLToPath} from 'node:url';
const ownImport=async relative=>{
  const url=new URL(relative,import.meta.url);
  try{return await import(url.href);}catch(error){
    if(error.code==='ERR_MODULE_NOT_FOUND'&&error.url===url.href)return {};
    throw error;
  }
};
const contract=await ownImport('../../js/nq/contract.js');
const site=await ownImport('../../js/nq/site.js');
const kit=await ownImport('../../js/nq/kit.js');
const derive=await ownImport('../../tools/nq/dump_site.mjs');
const THREE=await import('three');
const {LM_POLY}=await import('../../js/landmark_polys.js');
const {BRAND_WATCH}=await import('../../js/brands.js');
const fixture=name=>JSON.parse(fs.readFileSync(new URL(`./fixtures/nq00/${name}.json`,import.meta.url),'utf8'));
const legacy=fixture('live_site'),demo=fixture('demo_cell');
// The owner correction changes the campus itself. Retain immutable world
// inputs, and exercise the production plan rather than the obsolete north plan.
const probe=await import('../../tools/qa/nqcampus/probe.mjs');
const built=await probe.buildTarget();
const pole=built.pend.colliders.find(([, ,r])=>Math.abs(r-.4)<1e-9);
const live={poly:LM_POLY.thptnq,layout:built.info.layout,
  rings:built.pend.solids.map(s=>({...s,proc:true})),
  flag:{x:pole[0],z:pole[1],r:pole[2],proc:true},
  colliders:[...legacy.colliders.filter(c=>!c.proc),
    ...built.pend.colliders.map(([x,z,r])=>({x,z,r,proc:true})),
    ...built.pend.plants.map(([,x,z])=>({x,z,r:.55,proc:true}))]};
const clone=()=>structuredClone(demo);
function edgeDistance(p,a,b){const dx=b[0]-a[0],dz=b[1]-a[1],t=Math.max(0,Math.min(1,((p.x-a[0])*dx+(p.z-a[1])*dz)/(dx*dx+dz*dz)));return Math.hypot(p.x-a[0]-t*dx,p.z-a[1]-t*dz);}
function ringDistance(p,poly){return Math.min(...poly.map((a,i)=>edgeDistance(p,a,poly[(i+1)%poly.length])));}
function pointIn(p,poly){let yes=false;for(let i=0,j=poly.length-1;i<poly.length;j=i++){const a=poly[i],b=poly[j];if((a[1]>p.z)!==(b[1]>p.z)&&p.x<(b[0]-a[0])*(p.z-a[1])/(b[1]-a[1])+a[0])yes=!yes;}return yes;}

test('NQ00 flagpole equals the live collider',()=>{
  const fp = site.SITE?.flagpole ?? {x:NaN,z:NaN};
  const d = Math.hypot(fp.x-live.flag.x, fp.z-live.flag.z);
  assert.ok(d < 0.05, 'NQ00 flagpole off live collider by ' + d + ' m');
});

const broken=[
  ['negative room',c=>{c.W=-1;}],
  ['duplicate id',c=>{c.seats[0].id=c.rects[0].id;}],
  ['outside rectangle',c=>{c.rects[0].x=c.W;}],
  ['bad cell link',c=>{c.pointsOut[1].o.to='other';}],
  ['bad exit',c=>{c.pointsOut[0].o.to='nq_demo';}],
  ['bad primitive',c=>{c.parts.desk[0].t='sphere';}]
];
for(const [name,change] of broken)test('NQ00 rejects '+name,()=>{const cell=clone();change(cell);assert.equal(contract.validateCell?.(cell)?.ok,false);});

test('NQ00 validates complete cells and diagnoses malformed data without throwing',()=>{
  assert.deepEqual(contract.validateCell?.(demo),{ok:true,errors:[]});
  for(const value of [null,[],{},'room',42]){const r=contract.validateCell(value);assert.equal(r.ok,false);assert.ok(r.errors.length);}
  for(const mutate of [c=>{c.H=NaN;},c=>{delete c.lights.night;},c=>{delete c.label.en;},c=>{c.parts.desk[0].m='unknown';},c=>{c.parts.desk[0].c='missing';},c=>{c.parts.desk[0].s[0]=0;},c=>{c.rects[1].o.rot=Infinity;},c=>{c.seats[0].z=-1;},c=>{c.pointsOut[0].yaw=NaN;},c=>{c.parts.plant[0].p[0]=100;},c=>{c.walls[0].to=100;}]){
    const c=clone();mutate(c);assert.equal(contract.validateCell(c).ok,false);assert.throws(()=>contract.assertCell(c),TypeError);
  }
  assert.equal(contract.assertCell(demo),demo);
  const named=clone();named.seats[0].id='A-01';named.pointsOut[0].id='toWorld';assert.equal(contract.validateCell(named).ok,true);
  for(const cls of kit.MATERIAL_CLASSES){const c=clone();c.parts.desk[0].m=cls;assert.equal(contract.validateCell(c).ok,true,cls);}
});

test('NQ00 localises in NFC with English-to-Vietnamese fallback',()=>{
  assert.equal(typeof contract.L,'function');
  assert.equal(contract.L({vi:'Pho\u0300ng',en:'Room'},'vi'),'Phòng');
  assert.equal(contract.L({vi:'Pho\u0300ng'},'en'),'Phòng');
  assert.equal(contract.L({vi:'Phòng',en:'Room'},'en'),'Room');
  assert.equal(contract.L({vi:'Phòng',en:''},'en'),'Phòng');
  for(const value of [null,'text',[],2])assert.throws(()=>contract.L(value,'vi'),TypeError);
});

test('NQ00 event names, cell ids and storage keys are frozen and the bus unsubscribes',()=>{
  assert.equal(contract.NQ_EVENT,'hp3d:nq');
  assert.ok(Object.isFrozen(contract.EVENT_TYPES));assert.ok(Object.isFrozen(contract.CELL_IDS));assert.ok(Object.isFrozen(contract.STORAGE_KEYS));
  assert.deepEqual(Object.values(contract.EVENT_TYPES),['gate_enter','flag_visit','exhibit_view','seat','board_post','flower_given','show_watched','ceremony_phase','photo_taken','badge_earned']);
  assert.deepEqual(Object.values(contract.CELL_IDS),['nq_hanh_lang','nq_truyen_thong','nq_lop_hoc','nq_hoi_truong']);
  assert.deepEqual(Object.values(contract.STORAGE_KEYS),['board','flowers','visit','role','wall'].map(k=>'hp3d.nq.'+k+'.v1'));
  const target=new EventTarget(),seen=[];const off=contract.onNq(detail=>seen.push(detail),target);
  const payload={cell:'nq_demo',seatId:'seat_a',type:'board_post'};
  assert.equal(contract.emit('seat',payload,target),true);assert.equal(seen.length,1);assert.equal(seen[0].type,'seat');assert.equal(seen[0].seatId,'seat_a');assert.equal(payload.type,'board_post');
  off();off();contract.emit('seat',{},target);assert.equal(seen.length,1);
  assert.throws(()=>contract.emit('unknown',{},target),TypeError);
});

test('NQ00 side transforms round-trip and use the raw landmark polygon',()=>{
  assert.deepEqual(site.POLY,LM_POLY.thptnq);
  for(const side of ['N','E','S','W'])for(const [u,v] of [[0,0],[12.5,4.25],[-3,18],[75,55]]){
    const p=site.toWorld(u,v,side),q=site.toSide(p.x,p.z,side);
    assert.ok(Math.abs(q.u-u)<1e-8&&Math.abs(q.v-v)<1e-8);
  }
  assert.throws(()=>site.toWorld(0,0,'bad'),TypeError);
});

test('NQ00 live rings, D1, yard and anchors have geometric clearance',()=>{
  assert.equal(live.rings.length,live.layout.solids);
  assert.equal(live.colliders.filter(c=>c.proc&&Math.abs(c.r-.4)<1e-9&&pointIn(c,live.poly)).length,1);
  assert.equal(typeof site.inSite,'function');assert.equal(typeof site.inYard,'function');
  const s=site.SITE;assert.ok(Object.isFrozen(s));
  assert.equal(s.flagpole.r,.4);assert.equal(s.flagpole.h,11);
  for(const p of [s.flagpole,s.d1]){assert.ok(pointIn(p,live.poly));assert.ok(ringDistance(p,live.poly)>=1);}
  for(const {ring} of live.rings)assert.ok(ringDistance(s.flagpole,ring)>=1);
  assert.equal(s.mainWing.side,'W');assert.equal(s.mainWing.h,9.4);
  const d1=site.toSide(s.d1.x,s.d1.z,'W'),main=live.layout.clock;
  assert.ok(Math.abs(d1.u-(main.u0+main.u1)/2)<.002);
  // TASK 3 specifies a doorway standing point 0.8 m beyond the yard face.
  assert.ok(Math.abs(d1.v-(main.v1+.8))<.002);
  // Documented exception: D1 alone may sit closer than 1 m to the main-wing ring (spec TASK 3 offset).
  assert.ok(Math.min(...live.rings.map(({ring})=>ringDistance(s.d1,ring)))>=.79,'the open central doorway clears the installed wall strips');
  const mainRingClearance=ringDistance(s.d1,s.mainWing.ring);
  assert.ok(mainRingClearance>=.79&&mainRingClearance<=.81,'D1 main-ring clearance must be within [0.79, 0.81] m');
  const yard=s.yard;assert.equal(yard.side,'N');
  for(const k of ['u0','u1','v0','v1'])assert.ok(Math.abs(yard[k]*4-Math.round(yard[k]*4))<1e-8);
  assert.equal(site.inYard(s.flagpole.x,s.flagpole.z),true);
  // Sample every quarter-metre: the derivation separately verifies continuous cell edges.
  for(let u=yard.u0;u<=yard.u1;u+=.25)for(let v=yard.v0;v<=yard.v1;v+=.25){
    const p=site.toWorld(u,v);assert.ok(pointIn(p,live.poly));assert.ok(ringDistance(p,live.poly)>=.999);
    for(const {ring} of live.rings){assert.equal(pointIn(p,ring),false);assert.ok(ringDistance(p,ring)>=.999);}
    for(const c of live.colliders)if(!c.proc)assert.ok(Math.hypot(p.x-c.x,p.z-c.z)>=c.r-.001);
  }
  const anchors=[s.photo,s.board,s.stage,...s.stalls,s.plant];
  for(const p of [s.gate,s.sideGate,...s.gateWalkways.flatMap(g=>[g,g.inner]),s.d1,...anchors])assert.ok(site.inSite(p.x,p.z));
  assert.equal(s.stage.w,6);assert.equal(s.stage.d,3);
  const segments=[...s.gateWalkways.flatMap(g=>[[g,s.flagpole],[g.inner,s.flagpole],[g,g.inner]]),[s.d1,s.flagpole]];
  for(const p of anchors){
    assert.equal(site.inYard(p.x,p.z,1),true);
    const radius=Math.hypot(p.w??0,p.d??0)/2;
    assert.ok(Math.hypot(p.x-s.flagpole.x,p.z-s.flagpole.z)>=radius+(p===s.stage?4:1.5));
    for(const [a,b] of segments)assert.ok(edgeDistance(p,[a.x,a.z],[b.x,b.z])>=1.5+radius-.002);
  }
  for(let i=0;i<anchors.length;i++)for(let j=i+1;j<anchors.length;j++)assert.ok(Math.hypot(anchors[i].x-anchors[j].x,anchors[i].z-anchors[j].z)>=Math.hypot(anchors[i].w??0,anchors[i].d??0)/2+Math.hypot(anchors[j].w??0,anchors[j].d??0)/2+.25);
});

test('NQ00 derivation is deterministic and matches the captured T3 data',()=>{
  assert.equal(typeof derive.deriveSite,'function');
  const first=derive.deriveSite(live);assert.deepEqual(derive.deriveSite(live),first);assert.deepEqual(first.site,site.SITE);
});

test('NQ00 inner gate corridors clear the live buildings and other colliders',()=>{
  const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
  function segmentDistance(a,b,c,d){
    const c1=cross(a,b,c),c2=cross(a,b,d),c3=cross(c,d,a),c4=cross(c,d,b);
    const overlap=Math.max(Math.min(a[0],b[0]),Math.min(c[0],d[0]))<=Math.min(Math.max(a[0],b[0]),Math.max(c[0],d[0]))+1e-9&&Math.max(Math.min(a[1],b[1]),Math.min(c[1],d[1]))<=Math.min(Math.max(a[1],b[1]),Math.max(c[1],d[1]))+1e-9;
    if(overlap&&c1*c2<=0&&c3*c4<=0)return 0;
    return Math.min(edgeDistance({x:a[0],z:a[1]},c,d),edgeDistance({x:b[0],z:b[1]},c,d),edgeDistance({x:c[0],z:c[1]},a,b),edgeDistance({x:d[0],z:d[1]},a,b));
  }
  const s=site.SITE,b=[s.flagpole.x,s.flagpole.z];
  for(const walkway of s.gateWalkways){const a=[walkway.inner.x,walkway.inner.z];
    for(const {ring}of live.rings){assert.equal(pointIn(walkway.inner,ring),false);for(let i=0;i<ring.length;i++)assert.ok(segmentDistance(a,b,ring[i],ring[(i+1)%ring.length])>=1.499,walkway.id+' corridor intersects a live building');}
    for(const c of live.colliders)if(!c.proc)assert.ok(edgeDistance(c,a,b)>=c.r+1.499);
  }
});

test('NQ00 demo measure is exact at every tier and resources dispose once',()=>{
  assert.equal(typeof kit.buildCellGroup,'function');
  for(let tier=0;tier<4;tier++){
    const cell=kit.buildCellGroup(demo,{tier}),counted=kit.measure(cell.group);
    const segments=[6,8,10,12][tier];
    assert.deepEqual(counted,{calls:9,triangles:216+8*segments});
    assert.deepEqual(cell.stats(),counted);
    assert.equal(cell.group.children.filter(o=>o.userData.nqCutaway).length,1);
    let disposed=0;const resources=new Set();cell.group.traverse(o=>{if(o.geometry)resources.add(o.geometry);for(const m of [].concat(o.material??[]))resources.add(m);});
    for(const r of resources)r.addEventListener('dispose',()=>disposed++);
    cell.dispose();cell.dispose();assert.equal(disposed,resources.size);assert.equal(cell.group.children.length,0);
  }
});

test('NQ00 merged classes, instancing, rotation and visible measure use actual geometry',()=>{
  assert.equal(typeof kit.mergeParts,'function');
  const tracker=kit.createTracker(),parts=demo.parts.desk,group=kit.mergeParts(parts,demo.palette,{tier:1,tracker});
  assert.equal(group.children.length,3);assert.equal(new Set(group.children.map(o=>o.userData.nqMaterialClass)).size,3);
  const records=[{x:0,z:0,w:2,d:1,o:{}},{x:6,z:5,w:2,d:1,o:{rot:90}}];
  const instances=kit.instanced(parts,demo.palette,{tier:1,tracker,transforms:records});
  assert.ok(instances.children.every(o=>o.isInstancedMesh&&o.count===2));
  const measured=kit.measure(instances);assert.deepEqual(measured,{calls:3,triangles:144});
  instances.visible=false;assert.deepEqual(kit.measure(instances),{calls:0,triangles:0});
  instances.visible=true;const matrix=new THREE.Matrix4();instances.children[0].getMatrixAt(1,matrix);
  const p=new THREE.Vector3(0,0,0).applyMatrix4(matrix);assert.ok(p.distanceTo(new THREE.Vector3(6.5,0,6.5))<1e-6);
  tracker.dispose();
});

test('NQ00 tracker, tier, canvas and font helpers own only their resources',async()=>{
  assert.equal(typeof kit.createTracker,'function');
  const tracker=kit.createTracker();let n=0;const r={dispose(){n++;}};assert.equal(tracker.own(r),r);tracker.own(r);
  tracker.dispose();tracker.dispose();assert.equal(n,1);assert.throws(()=>tracker.own(r),/disposed/);
  for(const t of [-1,4,1.5,NaN,'1'])assert.throws(()=>kit.checkTier(t),TypeError);
  for(let tier=0;tier<4;tier++){
    assert.equal(kit.checkTier(tier),tier);const tr=kit.createTracker();
    for(const cls of kit.MATERIAL_CLASSES){const m=kit.materialFor(cls,{tier,tracker:tr});assert.equal(m.isMaterial,true);assert.equal(m.envMap?.isCubeTexture??false,tier>=2);assert.equal(m.userData.nqEnvMap,tier>=2);}
    assert.throws(()=>kit.materialFor('unknown',{tier,tracker:tr}),TypeError);tr.dispose();
  }
  const tr=kit.createTracker(),canvas={width:0,height:0,getContext(){return {};}};let drew=0;
  const tex=kit.canvasTexture({width:128,height:64,draw:(ctx,c)=>{assert.equal(c,canvas);drew++;},tracker:tr,createCanvas:()=>canvas});
  assert.equal(tex.image,canvas);assert.equal(canvas.width,128);assert.equal(canvas.height,64);assert.equal(drew,1);assert.equal(tex.colorSpace,THREE.SRGBColorSpace);tr.dispose();
  await kit.fontReady();
  const oldFonts=globalThis.document.fonts;let release,ready=false;const requests=[];
  try{
    globalThis.document.fonts={load:name=>{requests.push(name);return Promise.resolve([]);},ready:new Promise(resolve=>{release=resolve;})};
    const waiting=kit.fontReady().then(()=>{ready=true;});await Promise.resolve();await Promise.resolve();
    assert.equal(requests.length,3);assert.equal(ready,false);release();await waiting;assert.equal(ready,true);
  }finally{if(oldFonts===undefined)delete globalThis.document.fonts;else globalThis.document.fonts=oldFonts;}
});

test('NQ00 runtime sources respect the isolated string and import boundaries',()=>{
  const dir=new URL('../../js/nq/',import.meta.url);assert.ok(fs.existsSync(dir));
  for(const name of fs.readdirSync(dir).filter(n=>n.endsWith('.js'))){
    const text=fs.readFileSync(new URL(name,dir),'utf8');
    assert.doesNotMatch(text,/[À-ỹ]/u,name);assert.doesNotMatch(text,/setInterval|Math\.random|Google|Street View|audit\//i,name);
    for(const brand of BRAND_WATCH)if(/^[\x00-\x7f]+$/.test(brand))assert.doesNotMatch(text,new RegExp('\\b'+brand.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'\\b','i'),name);
    if(name!=='kit.js')assert.doesNotMatch(text,/^\s*import\b/m,name);
    else for(const line of text.split('\n').filter(l=>/^import\b/.test(l)))assert.match(line,/from 'three';$/);
  }
  assert.ok(fs.existsSync(fileURLToPath(new URL('../../tools/nq/cell_view.html',import.meta.url))));
});
