await import('../net/register.mjs');
import test, {after} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const THREE = await import('three');
const {ROOM_BUDGETS} = await import('../../js/shared/interior.js');
const builderURL = new URL('../../js/interior/shop4_service.js', import.meta.url);
const dataURL = new URL('../../js/shared/shop4_service_data.js', import.meta.url);
let createShopKit;
try {
  ({createShopKit} = await import(builderURL.href));
} catch (error) {
  // Only the absent entry module permits the base geometry comparison.
  if (error.code !== 'ERR_MODULE_NOT_FOUND' || error.url !== builderURL.href) throw error;
  const {createShop4Scene} = await import('../../js/interior/shop4.js');
  createShopKit = options => createShop4Scene({shopType:options.shopType}, options.tier);
}
const oracle = JSON.parse(fs.readFileSync(new URL('./fixtures/nx51/d3_literals.json', import.meta.url)));
const hashes = JSON.parse(fs.readFileSync(new URL('./fixtures/nx51/source_hashes.json', import.meta.url)));
const families = [['sua_xe','sua_xe'], ['chup_anh','tiem_anh']];
const evidence = [];
const rad = n => n * Math.PI / 180;
const active = (o, level) => (o?.level ?? 1) <= level;
const close = (a,b,why,tolerance=2e-6) => assert.ok(Math.abs(a-b) <= tolerance, `${why}: ${a} != ${b}`);
const rootOf = kit => kit.root ?? kit.scene;
function frozen(value) {
  if (!value || typeof value !== 'object') return;
  assert.equal(Object.isFrozen(value), true);
  for (const child of Object.values(value)) frozen(child);
}
function expectedLayout(shopType, designType, level, source=oracle) {
  const s=source.layouts.shops[designType], rects=s.rects.filter(r=>active(r.o,level));
  const points=s.points.filter(p=>active(p.o,level)).map(p=>({...p,y:p.o.y??0}));
  const finishes=Object.fromEntries(source.furniture.items.map(r=>[r.id,r]));
  return {version:1,units:'m',yaw:'deg',shopType,designType,level,
    room:{W:s.W,D:s.D,H:s.H},bounds:{min:[-2,0,0],max:[s.W,s.H,s.D]},
    entry:points.find(p=>p.act==='enter'),points,seats:s.levels[level].seatList,
    rects,walls:s.walls.filter(w=>active(w[7],level)),
    solids:rects.filter(r=>r.o.kind!=='seats'&&r.o.kind!=='zone'&&r.prop!=='decor'&&
      source.props.parts[r.key]?.some(p=>p.m!=='decal')).map(r=>({id:r.id,x:r.x,z:r.z,w:r.w,d:r.d,yaw:r.o.rot??0})),
    finish:{wall:finishes[s.wallFinish],floor:{...finishes[s.floorFinish],recipe:s.floorFinish==='san_go'?'grain':'concrete'}},light:s.light};
}
// Compute world columns directly: local Euler/scale followed by a centre yaw.
// This does not call createKit or rectMatrix to derive the oracle.
function partMatrix(rect, part) {
  const [a,b,c]=part.s, scale=part.t==='c'?[b,c,b]:part.t==='p'?[a,b,1]:part.s;
  const local=new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rad(part.rx??0),rad(part.ry??0),rad(part.rz??0)));
  local.scale(new THREE.Vector3(...scale));
  local.setPosition(...part.p);
  const e=local.elements, co=Math.cos(rad(rect.o?.rot??0)), si=Math.sin(rad(rect.o?.rot??0));
  for(const i of [0,4,8]){const x=e[i],z=e[i+2];e[i]=co*x+si*z;e[i+2]=-si*x+co*z;}
  const dx=part.p[0]-rect.w/2,dz=part.p[2]-rect.d/2;
  e[12]=rect.x+rect.w/2+co*dx+si*dz;e[13]=part.p[1]+(rect.o?.y??0);
  e[14]=rect.z+rect.d/2-si*dx+co*dz;
  return [...e];
}
function instances(root) {
  const rows=[];root.updateMatrixWorld(true);
  root.traverse(o=>{if(!o.isInstancedMesh)return;for(let i=0;i<o.count;i++){
    const m=new THREE.Matrix4();o.getMatrixAt(i,m);m.premultiply(o.matrixWorld);
    const colour=new THREE.Color();if(o.instanceColor)o.getColorAt(i,colour);else colour.copy(o.material.color);
    rows.push({batch:o.name,index:i,matrix:[...m.elements],colour:'#'+colour.getHexString(),
      taper:o.geometry.getAttribute('g23Taper')?.getX(i),segments:o.geometry.parameters.radialSegments});
  }});return rows;
}
function takePart(rows, rect, part, tier) {
  const matrix=partMatrix(rect,part), batch=`d3:${part.t}:${part.m}`;
  const index=rows.findIndex(r=>r.batch===batch&&r.matrix.every((n,i)=>Math.abs(n-matrix[i])<2e-6));
  assert.notEqual(index,-1,`${rect.id} actual ${part.t}/${part.m} matrix ${JSON.stringify(matrix)} absent`);
  const [row]=rows.splice(index,1), token=part.m==='glass'&&tier<=1?'g.tint':part.c;
  assert.equal(row.colour,oracle.materials.colours[token].toLowerCase());
  if(part.t==='c'){close(row.taper,part.s[0]/part.s[1],`${rect.id} taper`);assert.equal(row.segments,[6,8,10,12][tier]);}
  return row;
}
function shellParts(s) {
  return [
    {t:'b',p:[s.W/2,s.H/2,-.12],s:[s.W,s.H,.24],m:'matte',c:'w.white'},
    {t:'b',p:[0,s.H-.15,s.D/2],s:[.3,.3,s.D],m:'metal',c:'m.steel'},
    {t:'b',p:[s.W+.12,.15,s.D/2],s:[.24,.3,s.D],m:'matte',c:'w.white'},
    {t:'b',p:[s.W/2,.15,s.D+.12],s:[s.W,.3,.24],m:'matte',c:'w.white'},
    {t:'b',p:[-1,-.08,s.D/2],s:[2,.16,s.D],m:'matte',c:'f.concrete'},
    {t:'b',p:[-2,.15,s.D/2],s:[.16,.3,s.D],m:'matte',c:'f.concrete'},
  ];
}
const identityRect={x:0,z:0,w:0,d:0,o:{}};
function traversalCounts(root) {
  let calls=0,triangles=0;root.traverse(o=>{
    if(!o.isMesh||!o.visible)return;
    calls++;const g=o.geometry;
    triangles+=(g.index?g.index.array.length:g.getAttribute('position').array.length/3)/3*(o.isInstancedMesh?o.count:1);
  });return {calls,triangles};
}
for(const [shopType,designType] of families) test(`NX51 authored ${shopType} station and physical fixture regression`,()=>{
  const kit=createShopKit({shopType,level:1,tier:1});
  try{
    const rows=instances(rootOf(kit)),s=oracle.layouts.shops[designType];
    for(const id of shopType==='sua_xe'?['b1','bench','wait']:['backdrop','wait1']){
      const r=s.rects.find(r=>r.id===id);
      for(const p of oracle.props.parts[r.key].filter(p=>p.m!=='decal')){
        const matrix=partMatrix(r,p);
        assert.ok(rows.some(row=>row.matrix.every((n,i)=>Math.abs(n-matrix[i])<2e-6)),
          `${id} authored physical matrix ${JSON.stringify(matrix)} absent, regardless of mesh name`);
        takePart(rows,r,p,1);
      }
    }
    const wanted=shopType==='sua_xe'?['m1','bench']:['camera','pose'];
    for(const id of wanted)assert.deepEqual(kit.layout.points.find(p=>p.id===id),expectedLayout(shopType,designType,1).points.find(p=>p.id===id));
    assert.deepEqual(kit.layout.seats,s.levels[1].seatList);
  }finally{kit.dispose();}
});

for(const [shopType,designType] of families)for(let level=1;level<=4;level++)for(let tier=0;tier<=3;tier++){
  test(`NX51 ${shopType} L${level} T${tier}: exact DTO, matrices, seats, shell and budget`,()=>{
    const before=JSON.stringify(oracle),options=Object.freeze({shopType,level,tier}),kit=createShopKit(options);
    try{
      const root=rootOf(kit), expected=expectedLayout(shopType,designType,level);
      assert.deepEqual(kit.layout,expected);frozen(kit.layout);
      assert.equal(root.isGroup,true);assert.equal(root.parent,null);
      assert.equal(kit.version,1);assert.equal(kit.shopType,shopType);assert.equal(kit.designType,designType);assert.equal(kit.level,level);assert.equal(kit.tier,tier);
      assert.equal(kit.layout.entry,kit.layout.points.find(p=>p.act==='enter'));
      const rows=instances(root), all=structuredClone(rows);
      for(const r of expected.rects){for(const p of oracle.props.parts[r.key]??[]){
        if(p.m==='decal'||(tier<=1&&p.note?.includes('T>=2')))continue;
        takePart(rows,r,p,tier);
      }}
      for(const p of shellParts(expected.room))takePart(rows,identityRect,p,tier);
      assert.deepEqual(rows,[],'no filler meshes for empty decor, photo or wall slots');
      const meshes=[];root.traverse(o=>{assert.ok(!o.isLight&&!o.isCamera&&!o.isScene);if(o.isMesh)meshes.push(o);});
      const floors=meshes.filter(o=>!o.isInstancedMesh);assert.equal(floors.length,1);
      const floor=floors[0];assert.equal(floor.geometry.parameters.width,10);assert.equal(floor.geometry.parameters.height,6);
      close(floor.position.x,5,'floor x');close(floor.position.z,3,'floor z');close(floor.rotation.x,-Math.PI/2,'floor rotation');
      assert.equal('#'+floor.material.color.getHexString(),oracle.materials.colours[expected.finish.floor.flags.colour].toLowerCase());
      assert.equal(floor.material.map.image.width,expected.finish.floor.recipe==='grain'&&tier>1?256:128);
      assert.ok(!JSON.stringify(root.userData).includes('label'));
      for(const mesh of meshes.filter(o=>o.name==='d3:b:glass'))assert.equal(mesh.material.transparent,tier>=2);
      // The complete batch comparison above excludes a closing left wall.
      assert.ok(!all.some(r=>Math.abs(r.matrix[12])<.25&&r.matrix[13]<expected.room.H-.5&&r.matrix[5]>1.5&&r.matrix[10]>2));
      for(const r of expected.rects.filter(r=>r.o.seats)){
        r.o.seats.forEach(([dx,dz,yaw,y],i)=>{
          const m=partMatrix(r,{t:'b',p:[r.w/2+dx,y,r.d/2+dz],s:[1,1,1]});
          const seat=expected.seats.find(s=>s.id===`${r.id}.s${i+1}`);
          close(m[12],seat.x,'seat flag x',.006);close(m[14],seat.z,'seat flag z',.006);close(m[13],seat.y,'seat flag height',.03);
          assert.equal(((r.o.rot??0)+yaw)%360,seat.yaw);
          const plank=oracle.props.parts[r.key][0],top=partMatrix(r,plank)[13]+plank.s[1]/2;
          close(top,seat.y,'physical bench surface',.03);
        });
      }
      assert.deepEqual(kit.counts,traversalCounts(root));
      assert.ok(kit.counts.calls<=ROOM_BUDGETS[tier].calls*.75);assert.ok(kit.counts.triangles<=ROOM_BUDGETS[tier].triangles*.75);
      if(level<4){const next=expectedLayout(shopType,designType,level+1);for(const key of ['points','rects','seats','solids']){
        const ids=new Set(next[key].map(r=>r.id));for(const r of kit.layout[key])assert.ok(ids.has(r.id),`${key}:${r.id} monotonic`);
      }}
      evidence.push({shopType,designType,level,tier,counts:kit.counts,budget:ROOM_BUDGETS[tier],instances:all});
      assert.equal(JSON.stringify(oracle),before);
    }finally{kit.dispose();kit.dispose();}
  });
}

test('NX51 real exports are pure, deeply frozen and reject non-family inputs',async()=>{
  const data=await import(dataURL.href);
  assert.deepEqual(data.SHOP_KIT_DTO,{version:1,units:'m',yaw:'deg',ownership:'kit'});
  assert.deepEqual(data.SHOP_KIT_TYPES,['sua_xe','chup_anh']);
  frozen(data.SHOP_KIT_DTO);frozen(data.SHOP_KIT_TYPES);frozen(data.KIT_DATA);
  assert.equal(typeof data.getShopKitLayout,'function');assert.equal(typeof createShopKit,'function');
  assert.deepEqual(data.KIT_DATA.sourceHashes,hashes);
  for(const [type,design]of families)for(let level=1;level<=4;level++)assert.deepEqual(data.getShopKitLayout(type,level),expectedLayout(type,design,level));
  for(const type of [undefined,null,'tiem_anh','banh_mi','constructor','toString',{},0]){
    assert.throws(()=>data.getShopKitLayout(type,1),{name:'TypeError',message:'invalid_shop_kit'});
    assert.throws(()=>createShopKit({shopType:type,level:1}),{name:'TypeError',message:'invalid_shop_kit'});
  }
  for(const level of [undefined,null,0,5,1.1,'1',NaN,Infinity])assert.throws(()=>createShopKit({shopType:'sua_xe',level}),{name:'TypeError',message:'invalid_shop_kit'});
  for(const tier of [null,-1,4,1.1,'1',NaN,Infinity])assert.throws(()=>createShopKit({shopType:'sua_xe',level:1,tier}),{name:'TypeError',message:'invalid_tier'});
  const kit=createShopKit({shopType:'sua_xe',level:1});try{assert.equal(kit.tier,1);}finally{kit.dispose();}
  const src=fs.readFileSync(dataURL,'utf8');assert.doesNotMatch(src,/\bimport\s*(?:[('"{*]|[\w$]+\s+from)/);
  assert.doesNotMatch(src,/assets\/|\.svg|[A-Z]:[\\/]|\/Users\//);
  const pure=execFileSync(process.execPath,['--input-type=module','-e',`delete globalThis.document;delete globalThis.window;const m=await import(${JSON.stringify(dataURL.href)});console.log(m.getShopKitLayout('chup_anh',4).designType)`],{timeout:10000,encoding:'utf8'});
  assert.equal(pure.trim(),'tiem_anh');
});

function portHarness({throwAt=Infinity,throwRelease=false}={}) {
  const records=[],events=[],owned=new Map();let binds=0,disposals=0,failedRoot;
  const watch=r=>{if(typeof r?.dispose!=='function'||owned.has(r))return;owned.set(r,0);r.addEventListener('dispose',()=>{owned.set(r,owned.get(r)+1);events.push('resource');});};
  const port={version:1,dispose(){disposals++;},bind(mesh,descriptor){
    binds++;for(const r of [mesh,mesh.geometry,mesh.material,descriptor.map,descriptor.normal])watch(r);
    if(binds===throwAt){failedRoot=records.find(r=>r.mesh.parent)?.mesh.parent;throw Error('nx51_nth_bind');}
    const source=mesh.material,converted=source.isMeshStandardMaterial;
    const material=converted?new THREE.MeshLambertMaterial({vertexColors:true}):source;
    if(converted){material.userData.gfx=true;for(const [key,size]of [['gfxLayer',1],['gfxTint',3],['gfxAux',4]])mesh.geometry.setAttribute(key,new THREE.InstancedBufferAttribute(new Float32Array((mesh.count??1)*size),size));}
    const record={mesh,descriptor,material,source,releases:0};records.push(record);
    return {material,route:converted?'converted':'local',release(){record.releases++;events.push('release');if(converted)material.dispose();if(throwRelease)throw Error('nx51_release');}};
  }};
  return {port,records,events,owned,get disposals(){return disposals;},get failedRoot(){return failedRoot;}};
}
function releasedResources(h) {
  assert.deepEqual([...h.owned].filter(([,n])=>n!==1).map(([r,n])=>({type:r.type??r.constructor.name,n})),[],'each owned resource disposed exactly once');
}
test('NX51 two concurrent kits isolate bindings/resources and detach/clear idempotently',()=>{
  const h=portHarness(),parent=new THREE.Group();
  const a=createShopKit({shopType:'sua_xe',level:4,tier:3,materialPort:h.port,cellId:'service-a'});
  const n=h.records.length,b=createShopKit({shopType:'chup_anh',level:4,tier:3,materialPort:h.port,cellId:'service-b'});
  parent.add(a.root,b.root);const expected=instances(b.root);
  try{
    assert.ok(n>1&&h.records.length>n);assert.ok(h.records.slice(0,n).every(r=>r.descriptor.cellId==='service-a'));assert.ok(h.records.slice(n).every(r=>r.descriptor.cellId==='service-b'));
    assert.ok(h.records.every(r=>Object.isFrozen(r.descriptor)&&Object.isFrozen(r.descriptor.paint)));
    a.dispose();a.dispose();assert.equal(a.root.parent,null);assert.equal(a.root.children.length,0);
    assert.ok(h.records.slice(0,n).every(r=>r.releases===1));assert.ok(h.records.slice(n).every(r=>r.releases===0));
    assert.deepEqual(instances(b.root),expected);assert.deepEqual(traversalCounts(b.root),b.counts);assert.equal(b.root.parent,parent);
    assert.equal(h.disposals,0);
  }finally{a.dispose();b.dispose();b.dispose();}
  assert.equal(parent.children.length,0);assert.equal(b.root.children.length,0);
  releasedResources(h);assert.ok(h.records.every(r=>r.releases===1));assert.equal(h.disposals,0);
  const firstResource=h.events.indexOf('resource');assert.ok(h.events.slice(0,firstResource).filter(x=>x==='release').length>=n);
});
test('NX51 clear runs even when a binding release throws',()=>{
  const h=portHarness({throwRelease:true}),kit=createShopKit({shopType:'chup_anh',level:4,tier:3,materialPort:h.port,cellId:'throw-release'}),parent=new THREE.Group();parent.add(kit.root);
  assert.throws(()=>kit.dispose(),/nx51_release/);assert.equal(kit.root.parent,null);assert.equal(kit.root.children.length,0);kit.dispose();
  releasedResources(h);assert.ok(h.records.every(r=>r.releases===1));assert.equal(h.disposals,0);
});
test('NX51 failure on each later bind releases bindings before resources and clears partial root',()=>{
  for(const shopType of ['sua_xe','chup_anh']){
    const reference=portHarness(),kit=createShopKit({shopType,level:4,tier:3,materialPort:reference.port,cellId:'reference'});const count=reference.records.length;kit.dispose();
    for(let throwAt=1;throwAt<=count;throwAt++){
      const h=portHarness({throwAt,throwRelease:true});
      assert.throws(()=>createShopKit({shopType,level:4,tier:3,materialPort:h.port,cellId:'partial'}),/nx51_nth_bind/);
      assert.ok(h.records.every(r=>r.releases===1));releasedResources(h);assert.equal(h.disposals,0);
      if(h.failedRoot){assert.equal(h.failedRoot.children.length,0);assert.equal(h.failedRoot.parent,null);}
      const firstResource=h.events.indexOf('resource');assert.equal(h.events.slice(0,firstResource).filter(x=>x==='release').length,h.records.length);
    }
  }
});
test('NX51 invalid ports/bindings follow shared kit rejection and release rules',async()=>{
  for(const materialPort of [{}, {version:2,bind(){}}, {version:1,bind:0}, {version:1,bind(){},then(){}}])
    assert.throws(()=>createShopKit({shopType:'sua_xe',level:1,materialPort,cellId:'invalid'}),/invalid_special_material_port/);
  const h=portHarness();for(const cellId of [undefined,null,'',1])assert.throws(()=>createShopKit({shopType:'sua_xe',level:1,materialPort:h.port,cellId}),/invalid_special_material_port/);
  assert.equal(h.records.length,0);
  let releases=0;
  for(const result of [()=>({material:{},route:'local',release(){releases++;}}),()=>Promise.resolve({release(){releases++;}}),mesh=>({material:mesh.material,route:'local',release(){releases++;}})]){
    assert.throws(()=>createShopKit({shopType:'chup_anh',level:1,materialPort:{version:1,bind:result},cellId:'bad-bind'}),/invalid_special_material_binding|synchronous|standard_material_requires_conversion/);
  }
  await new Promise(resolve=>setImmediate(resolve));assert.equal(releases,3);
});

test('NX51 frozen caller ports retain method identity and work with the real CPU material adapter',async()=>{
  const h=portHarness(),bound=h.port.bind;
  h.port.bind=function(...args){assert.equal(this,h.port);return bound.apply(this,args);};Object.freeze(h.port);
  const plain=createShopKit({shopType:'sua_xe',level:1,materialPort:h.port,cellId:'frozen'});
  plain.dispose();releasedResources(h);assert.equal(h.disposals,0);
  const {realPort,used}=await import('./fixtures/nx04/helpers.mjs');
  for(const tier of [0,1,2,3]){
    const {port,library,log}=await realPort({tier});
    let a,b;
    try{
      assert.equal(Object.isFrozen(port),true);
      a=createShopKit({shopType:'sua_xe',level:4,tier,materialPort:port,cellId:'real-a'});
      b=createShopKit({shopType:'chup_anh',level:4,tier,materialPort:port,cellId:'real-b'});
      const live=port.stats().bindings;assert.ok(live>1);
      b.dispose();b.dispose();assert.ok(port.stats().bindings>0&&port.stats().bindings<live);
      assert.deepEqual(traversalCounts(a.root),a.counts);assert.equal(log.releases,0);assert.equal(log.disposals,0);
      a.dispose();a.dispose();assert.equal(port.stats().bindings,0);assert.equal(log.releases,0);assert.ok(used(library)>0);
    }finally{a?.dispose();b?.dispose();port.dispose();library.dispose();}
    assert.equal(log.releases,1);
  }
});

test('NX51 a non-port build failure disposes in-progress batches and clears the detached root',()=>{
  const h=portHarness(),original=THREE.InstancedMesh.prototype.setMatrixAt;let n=0,partialRoot;
  const watched=new Map();
  THREE.InstancedMesh.prototype.setMatrixAt=function(...args){
    // InstancedMesh also initialises matrices inside its constructor. Inject
    // in build's population phase, after the shared kit has taken ownership.
    if(this.name.startsWith('d3:')&&++n===3){
      partialRoot=h.records[0]?.mesh.parent;
      for(const r of [this,this.geometry,this.material]){watched.set(r,0);r.addEventListener('dispose',()=>watched.set(r,watched.get(r)+1));}
      throw Error('nx51_matrix_failure');
    }
    return original.apply(this,args);
  };
  try{assert.throws(()=>createShopKit({shopType:'sua_xe',level:4,tier:3,materialPort:h.port,cellId:'matrix-fail'}),/nx51_matrix_failure/);}
  finally{THREE.InstancedMesh.prototype.setMatrixAt=original;}
  assert.ok(partialRoot);assert.equal(partialRoot.children.length,0);assert.equal(partialRoot.parent,null);
  assert.deepEqual([...watched].filter(([,n])=>n!==1).map(([r,n])=>({type:r.type??r.constructor.name,n})),[]);
  releasedResources(h);assert.ok(h.records.every(r=>r.releases===1));assert.equal(h.disposals,0);
});

const generator=fileURLToPath(new URL('../../tools/v2/gen_shop_service.mjs',import.meta.url));
function temporarySource(run) {
  const temp=fs.mkdtempSync(path.join(process.env.NX51_EVIDENCE_DIR??os.tmpdir(),'nx51-source-'));
  try{const dir=path.join(temp,'D3');fs.mkdirSync(path.join(dir,'data'),{recursive:true});
    for(const name of ['layouts','props','materials','furniture'])fs.writeFileSync(path.join(dir,'data',name+'.json'),JSON.stringify(oracle[name])+'\n');
    return run({temp,dir,out:path.join(temp,'generated.js')});
  }finally{fs.rmSync(temp,{recursive:true,force:true});}
}
function generate(dir,out){return execFileSync(process.execPath,[generator,'--source-dir',dir,'--out',out],{timeout:10000,encoding:'utf8',stdio:['ignore','pipe','pipe']});}
test('NX51 generator is deterministic, self-contained and reads only selected records',async()=>{
  const saved=temporarySource(({dir,out})=>{generate(dir,out);const first=fs.readFileSync(out,'utf8');generate(dir,out);assert.equal(fs.readFileSync(out,'utf8'),first);
    const lpath=path.join(dir,'data/layouts.json'),layouts=JSON.parse(fs.readFileSync(lpath));layouts.shops.unrelated={malformed:true};fs.writeFileSync(lpath,JSON.stringify(layouts));
    generate(dir,out);const extra=fs.readFileSync(out,'utf8');
    // The full-source hash changes, the selected DTO and recipes do not.
    return [first,extra];});
  const [a,b]=await Promise.all(saved.map(s=>import('data:text/javascript;base64,'+Buffer.from(s).toString('base64'))));
  for(const [type,design]of families)for(let l=1;l<=4;l++)assert.deepEqual(a.getShopKitLayout(type,l),expectedLayout(type,design,l));
  assert.deepEqual(a.KIT_DATA.props,b.KIT_DATA.props);assert.deepEqual(a.getShopKitLayout('sua_xe',4),b.getShopKitLayout('sua_xe',4));
});
test('NX51 generator validates missing/malformed recipes, colours, types and levels before any write',()=>{
  const mutations=[
    ['props',j=>{delete j.parts['workbench@2.2x0.7'];}],
    ['props',j=>{j.parts['workbench@2.2x0.7'][0].p=[1,2];}],
    ['props',j=>{j.parts['workbench@2.2x0.7'][0].s[0]=-1;}],
    ['props',j=>{j.parts['workbench@2.2x0.7'][0].m='missing';}],
    ['materials',j=>{delete j.colours['wd.dark'];}],
    ['materials',j=>{j.colours['wd.dark']='bad-colour';}],
    ['layouts',j=>{delete j.shops.tiem_anh;}],
    ['layouts',j=>{j.shops.sua_xe.type='other';}],
    ['layouts',j=>{delete j.shops.sua_xe.levels[3];}],
    ['layouts',j=>{j.shops.sua_xe.rects[0].o.level=0;}],
    ['layouts',j=>{j.shops.sua_xe.points[0].o.level=1.5;}],
    ['layouts',j=>{j.shops.sua_xe.points.push({...j.shops.sua_xe.points.at(-1),id:'second-entry'});}],
    ['furniture',j=>{j.items.find(r=>r.id==='san_go').flags.colour='missing';}],
  ];
  for(const [name,mutate]of mutations)temporarySource(({dir,out})=>{
    const file=path.join(dir,'data',name+'.json'),j=JSON.parse(fs.readFileSync(file));mutate(j);fs.writeFileSync(file,JSON.stringify(j));
    assert.throws(()=>generate(dir,out));assert.equal(fs.existsSync(out),false,'no partial output');
    fs.writeFileSync(out,'keep-existing\n');assert.throws(()=>generate(dir,out));assert.equal(fs.readFileSync(out,'utf8'),'keep-existing\n');
  });
});

test('NX51 generated source variants prove centre rotation, height, metadata bays and T>=2 omission',async()=>{
  const alternate=temporarySource(({dir,out})=>{
    const file=path.join(dir,'data/layouts.json'),l=JSON.parse(fs.readFileSync(file));
    l.shops.sua_xe.rects.find(r=>r.id==='bench').o={station:'thao_lap',rot:90,y:.2};
    delete l.shops.sua_xe.rects.find(r=>r.id==='b1').key;
    fs.writeFileSync(file,JSON.stringify(l));
    const pfile=path.join(dir,'data/props.json'),p=JSON.parse(fs.readFileSync(pfile));
    p.parts['workbench@2.2x0.7'][7].note='T>=2 parts tray';fs.writeFileSync(pfile,JSON.stringify(p));
    generate(dir,out);return {module:fs.readFileSync(out,'utf8'),layouts:l,props:p};
  });
  const generatedURL='data:text/javascript;base64,'+Buffer.from(alternate.module).toString('base64');
  // Link the unchanged builder to a controlled generated DTO, without touching
  // its production module or the frozen approved input.
  const source=fs.readFileSync(builderURL,'utf8').replace(/from '([^']+)'/g,(match,spec)=>{
    if(spec==='three')return match;
    return `from '${spec==='../shared/shop4_service_data.js'?generatedURL:new URL(spec,builderURL).href}'`;
  });
  const {createShopKit:build}=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
  for(const tier of [0,1,2,3]){
    const kit=build({shopType:'sua_xe',level:1,tier});try{
      const rows=instances(kit.root),r=alternate.layouts.shops.sua_xe.rects.find(r=>r.id==='bench');
      const parts=alternate.props.parts[r.key];for(const p of parts.filter(p=>tier>=2||!p.note?.includes('T>=2')))takePart(rows,r,p,tier);
      const trayMatrix=partMatrix(r,parts[7]);assert.ok(!rows.some(r=>r.matrix.every((n,i)=>Math.abs(n-trayMatrix[i])<2e-6)));
      assert.ok(!kit.layout.solids.some(s=>s.id==='b1'));assert.ok(!instances(kit.root).some(r=>Math.abs(r.matrix[12]-2.2)<1e-6&&Math.abs(r.matrix[13]-.08)<1e-6));
      assert.deepEqual(kit.layout.solids.find(s=>s.id==='bench'),{id:'bench',x:4.2,z:.1,w:2.2,d:.7,yaw:90});
    }finally{kit.dispose();}
  }
});

after(()=>{
  if(process.env.NX51_EVIDENCE_DIR){const out=path.join(process.env.NX51_EVIDENCE_DIR,(process.env.NX51_EVIDENCE_PREFIX??'final')+'_matrices_counts.json');fs.writeFileSync(out,JSON.stringify(evidence,null,2)+'\n');}
});
