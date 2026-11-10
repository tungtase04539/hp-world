await import('../net/register.mjs');
import test, {after} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {fileURLToPath, pathToFileURL} from 'node:url';
import * as THREE from 'three';
import {ROOM_BUDGETS} from '../../js/shared/interior.js';
import {measure} from '../../js/interior/special/kit.js';

const fixture=name=>JSON.parse(fs.readFileSync(new URL(`./fixtures/nx50/${name}.json`,import.meta.url),'utf8'));
const SHOPS=fixture('food_layouts'),SOURCE=fixture('food_parts'),HASHES=fixture('source_hashes');
const TYPES=['banh_da_cua','nem_hai_san','banh_mi','tra_da','ca_phe'];
const builderURL=new URL('../../js/interior/shop4_food.js',import.meta.url);
const dataURL=new URL('../../js/shared/shop4_food_data.js',import.meta.url);
let createShopKit;
try{({createShopKit}=await import(builderURL.href));}
catch(error){
  if(error.code!=='ERR_MODULE_NOT_FOUND'||error.url!==builderURL.href)throw error;
  const {createShop4Scene}=await import('../../js/interior/shop4.js');
  createShopKit=({shopType,tier=1}={})=>createShop4Scene({shopType},tier);
}
const data=()=>import(dataURL.href);
const active=(o,level)=>(o?.level??1)<=level;
const rad=n=>n*Math.PI/180;
const xyz=(x,y,z)=>new THREE.Matrix4().makeTranslation(x,y,z);
const turn=yaw=>new THREE.Matrix4().makeRotationY(rad(yaw));
const furniture=id=>SOURCE.furniture.find(row=>row.id===id);
const finishes=id=>SOURCE.finishes.find(row=>row.id===id);
const clone=v=>structuredClone(v);
const evidence=[];
const deeplyFrozen=v=>v===null||typeof v!=='object'||(Object.isFrozen(v)&&Object.values(v).every(deeplyFrozen));

function rectPose(r){
  // Independent statement of the D3 min-corner/centre-rotation convention.
  const c=Math.cos(rad(r.o?.rot??0)),s=Math.sin(rad(r.o?.rot??0));
  return new THREE.Matrix4().set(c,0,s,r.x+r.w/2-c*r.w/2-s*r.d/2,
    0,1,0,r.o?.y??0,-s,0,c,r.z+r.d/2+s*r.w/2-c*r.d/2,0,0,0,1);
}
function partRow(part,parent,tier){
  const scale=part.t==='c'?[part.s[1],part.s[2],part.s[1]]:part.t==='p'?[...part.s,1]:part.s;
  const local=new THREE.Matrix4().compose(new THREE.Vector3(...part.p),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(rad(part.rx??0),rad(part.ry??0),rad(part.rz??0))),new THREE.Vector3(...scale));
  const cls=part.m??'matte',token=cls==='glass'&&tier<=1?'g.tint':part.c??'paper';
  return {primitive:part.t,cls,matrix:parent.clone().multiply(local).elements,
    taper:part.t==='c'?part.s[0]/part.s[1]:1,colour:new THREE.Color(SOURCE.materials.colours[token]??token).toArray()};
}
function shellParts({W,D,H},wall){return [
  {t:'b',p:[W/2,H/2,0],s:[W,H,.18],m:'matte',c:wall},
  {t:'b',p:[0,H-.15,D/2],s:[.3,.3,D],m:'metal',c:'m.steel'},
  {t:'b',p:[W,.15,D/2],s:[.18,.3,D],m:'matte',c:wall},
  {t:'b',p:[W/2,.15,D],s:[W,.3,.18],m:'matte',c:wall},
  {t:'b',p:[-2,.075,D/2],s:[.12,.15,D],m:'matte',c:'f.concrete'},
];}
function tableParts(group){
  if(group==='tea4')return [{t:'b',p:[.5,.32,.5],s:[1,.05,.35],m:'wood',c:'wd.mid'}];
  const parts=clone(furniture(group==='round4'?'ban_nhua_vuong':'ban_thap_quan').parts);
  if(group==='round4')parts[0]={...parts[0],t:'c',s:[.45,.45,.04]};
  if(group==='cafe2')for(const p of parts){p.p[0]=.5+(p.p[0]-.5)*.75;p.s[0]*=.75;p.m='wood';p.c='wd.mid';}
  return parts;
}
function expectedRows(shopType,level,tier,s=SHOPS[shopType]){
  const rows=[],add=(p,m)=>{if(p.m!=='decal'&&!(tier<=1&&p.note?.includes('T>=2')))rows.push(partRow(p,m,tier));};
  for(const p of shellParts(s.room,finishes(s.wallFinish).flags.colour))add(p,new THREE.Matrix4());
  for(const r of s.rects.filter(r=>active(r.o,level))){
    if(r.prop==='decor'||r.o?.kind==='zone')continue;
    if(r.key){for(const p of SOURCE.parts[r.key])add(p,rectPose(r));continue;}
    assert.ok(r.o.group,'oracle rect emits known parts');
    const group=r.o.group,centre=rectPose(r).multiply(xyz(r.w/2-.5,0,r.d/2-.5));
    for(const p of tableParts(group))add(p,centre);
    const chair=furniture(group==='round4'?'ghe_nhua_tua_do':group==='cafe2'?'ghe_go_tua_sang':'ghe_dau_thap');
    const flag=chair.flags.seat[0],ys=group==='cafe2'?.32/.46:1;
    for(const seat of s.seats.filter(seat=>seat.id.startsWith(r.id+'.'))){
      const pose=xyz(seat.x,0,seat.z).multiply(turn(seat.yaw-flag.yaw))
        .multiply(new THREE.Matrix4().makeScale(1,ys,1)).multiply(xyz(-flag.x,0,-flag.z));
      for(const p of chair.parts)add(p,pose);
    }
  }
  return rows;
}
function actualRows(root){
  const rows=[],matrix=new THREE.Matrix4(),colour=new THREE.Color();root.updateMatrixWorld(true);
  root.traverse(o=>{
    if(!o.isInstancedMesh)return;
    const names=o.name.split(':'),primitive=names[0]==='d3'?names[1]:o.geometry.type,cls=names[2]??o.material.type;
    for(let i=0;i<o.count;i++){
      o.getMatrixAt(i,matrix);matrix.premultiply(o.matrixWorld);
      o.getColorAt(i,colour);
      rows.push({primitive,cls,matrix:[...matrix.elements],taper:o.geometry.getAttribute('g23Taper')?.getX(i)??1,colour:colour.toArray()});
    }
  });return rows;
}
const rounded=n=>{const v=Number(n.toFixed(4));return Object.is(v,-0)?0:v;};
const signatures=rows=>rows.map(r=>JSON.stringify([r.primitive,r.cls,r.matrix.map(rounded),rounded(r.taper),r.colour.map(rounded)])).sort();
function traversal(root){let calls=0,triangles=0;root.traverse(o=>{if(o.isMesh){calls++;triangles+=(o.geometry.getIndex()?.count??o.geometry.getAttribute('position').count)/3*(o.isInstancedMesh?o.count:1);}});return {calls,triangles};}
function expectedSolids(s,level){
  const sizes={low4:[.8,.6],round4:[.9,.9],cafe2:[.6,.6],tea4:[1,.35]};
  return s.rects.filter(r=>active(r.o,level)).flatMap(r=>{
    if(r.o.group){const [w,d]=sizes[r.o.group];return [{id:r.id+'.table',x:r.x+(r.w-w)/2,z:r.z+(r.d-d)/2,w,d,yaw:r.o.rot??0}];}
    return r.key&&r.prop!=='decor'&&!['seats','zone'].includes(r.o.kind)?[{id:r.id,x:r.x,z:r.z,w:r.w,d:r.d,yaw:r.o.rot??0}]:[];
  });
}

test('D3 red oracle: banh_da_cua L1 has its authored room, stations, four seats and pot geometry',()=>{
  const v=createShopKit({shopType:'banh_da_cua',level:1,tier:1});
  try{
    assert.deepEqual(v.layout?.room,{W:12,D:7,H:3.6});
    assert.deepEqual(v.layout.points.filter(p=>['pot','serve','prep'].includes(p.id)).map(p=>[p.id,p.o.station]),
      [['pot','noi_rieu'],['serve','chan_bat'],['prep','gia_cua']]);
    assert.deepEqual(v.layout.seats,[
      {id:'t1.s1',x:4.38,z:3.98,yaw:0,y:.28},{id:'t1.s2',x:4.82,z:3.98,yaw:0,y:.28},
      {id:'t1.s3',x:4.38,z:5.22,yaw:180,y:.28},{id:'t1.s4',x:4.82,z:5.22,yaw:180,y:.28},
    ]);
    assert.deepEqual(signatures(actualRows(v.root??v.scene)),signatures(expectedRows('banh_da_cua',1,1)));
  }finally{v.dispose();}
});
test('D3 red oracle: banh_mi L3 has six seats and q3/q4 on the open apron',()=>{
  const v=createShopKit({shopType:'banh_mi',level:3,tier:3});
  try{
    assert.equal(v.layout?.seats.length,6);
    assert.deepEqual(v.layout.points.filter(p=>['q3','q4'].includes(p.id)).map(p=>[p.id,p.x,p.z,p.yaw]),[['q3',-.6,1.2,90],['q4',-.6,2.4,90]]);
    assert.deepEqual(signatures(actualRows(v.root??v.scene)),signatures(expectedRows('banh_mi',3,3)));
  }finally{v.dispose();}
});
test('D3 red geometry oracle: the real L1 pot, furniture and open shell matrices match the source',()=>{
  const v=createShopKit({shopType:'banh_da_cua',level:1,tier:1});
  try{assert.deepEqual(signatures(actualRows(v.root??v.scene)),signatures(expectedRows('banh_da_cua',1,1)));}
  finally{v.dispose();}
});
test('real DTO exports are frozen, import without DOM, and retain source parts and hashes',async()=>{
  const m=await data();
  assert.deepEqual(m.SHOP_KIT_DTO,{version:1,units:'m',yaw:'deg',ownership:'kit'});
  assert.deepEqual(m.SHOP_KIT_TYPES,TYPES);assert.ok(deeplyFrozen(m.SHOP_KIT_TYPES));
  assert.ok(deeplyFrozen(m.KIT_DATA));assert.equal(typeof m.getShopKitLayout,'function');assert.equal(typeof createShopKit,'function');
  assert.deepEqual(Object.keys(m.KIT_DATA).sort(),['materials','props','budgets','lights','camera','sourceHashes'].sort());
  assert.deepEqual(m.KIT_DATA.sourceHashes,HASHES);assert.deepEqual(m.KIT_DATA.materials,SOURCE.materials);
  for(const [key,parts] of Object.entries(SOURCE.parts))assert.deepEqual(m.KIT_DATA.props.parts[key],parts,key);
  for(const row of SOURCE.furniture)assert.deepEqual(m.KIT_DATA.props.parts[row.id],row.parts,row.id);
  const child=spawnSync(process.execPath,['--input-type=module','-e',`delete globalThis.document;const m=await import(${JSON.stringify(dataURL.href)});if(m.getShopKitLayout('tra_da',1).room.W!==8)throw Error('bad layout');console.log('DOM_FREE_DTO_OK');`],{encoding:'utf8',timeout:30000});
  assert.equal(child.status,0,child.stderr);assert.match(child.stdout,/DOM_FREE_DTO_OK/);
});

for(const shopType of TYPES)for(const level of [1,2,3,4])for(const tier of [0,1,2,3]){
  test(`${shopType} L${level} T${tier}: independent D3 metadata, actual matrices, seats, finishes and headroom`,async()=>{
    const s=SHOPS[shopType],before=JSON.stringify(s),v=createShopKit({shopType,level,tier});
    try{
      assert.ok(v.root?.isGroup);assert.equal(v.root.parent,null);
      assert.equal(v.version,1);assert.equal(v.shopType,shopType);assert.equal(v.designType,shopType);assert.equal(v.level,level);assert.equal(v.tier,tier);
      const l=v.layout;assert.ok(deeplyFrozen(l));assert.deepEqual(l.room,s.room);
      assert.equal(l.version,1);assert.equal(l.units,'m');assert.equal(l.yaw,'deg');assert.equal(l.shopType,shopType);assert.equal(l.designType,shopType);assert.equal(l.level,level);
      assert.deepEqual(l.bounds,{min:[-2,0,0],max:[s.room.W,s.room.H,s.room.D]});
      assert.deepEqual(l.rects,s.rects.filter(r=>active(r.o,level)));
      assert.deepEqual(l.points,s.points.filter(p=>active(p.o,level)).map(p=>({...p,y:p.o.y??0})));
      assert.deepEqual(l.walls,s.walls.filter(w=>active(w[7],level)));
      assert.deepEqual(l.entry,l.points.find(p=>p.act==='enter'));assert.equal(l.points.filter(p=>p.act==='enter').length,1);
      assert.deepEqual(l.seats,s.seats.slice(0,s.seatCounts[level-1]));
      assert.equal(l.points.filter(p=>p.act==='helper').length,s.helpers[level-1]);
      assert.deepEqual(l.solids,expectedSolids(s,level));assert.equal(l.light,s.light);
      const floorRecipe=s.floorFinish.startsWith('san_gach_bong')?'cement_tile':'plain';
      assert.deepEqual(l.finish.wall,finishes(s.wallFinish));assert.deepEqual(l.finish.floor,{...finishes(s.floorFinish),recipe:floorRecipe});
      if(level<4){const next=(await data()).getShopKitLayout(shopType,level+1);for(const field of ['rects','points','seats','solids'])assert.ok(l[field].every(r=>next[field].some(n=>r.id===n.id)),field);}
      assert.deepEqual(signatures(actualRows(v.root)),signatures(expectedRows(shopType,level,tier)));
      const counts=traversal(v.root);assert.deepEqual(v.counts,counts);assert.deepEqual(measure(v.root),counts);
      assert.ok(counts.calls<=.75*ROOM_BUDGETS[tier].calls);assert.ok(counts.triangles<=.75*ROOM_BUDGETS[tier].triangles);
      const floors=[];v.root.traverse(o=>{
        assert.ok(!o.isScene&&!o.isLight&&!o.isCamera);assert.ok(!o.userData?.text);assert.ok(!/label|sign|decal/i.test(o.name));
        if(o.isInstancedMesh&&o.name.startsWith('d3:c:'))assert.equal(o.geometry.parameters.radialSegments,[6,8,10,12][tier]);
        if(o.name.includes(':glass')){assert.equal(o.material.transparent,tier>1);if(tier<=1)assert.equal(o.material.opacity,1);}
        if(o.isMesh&&!o.isInstancedMesh)floors.push(o);
      });
      assert.equal(floors.length,2);
      const floor=floors.find(o=>o.geometry.parameters.width===s.room.W),apron=floors.find(o=>o.geometry.parameters.width===2);
      assert.ok(floor&&apron);assert.equal(floor.geometry.parameters.height,s.room.D);assert.equal(apron.position.x,-1);
      assert.equal(floor.position.x,s.room.W/2);assert.equal(floor.position.z,s.room.D/2);assert.equal(floor.rotation.x,-Math.PI/2);
      assert.ok(floor.material.map?.isCanvasTexture);assert.equal(floor.material.color.getHexString(),new THREE.Color(SOURCE.materials.colours[l.finish.floor.flags.colour]).getHexString());
      const uv=floor.geometry.getAttribute('uv'),tile=floorRecipe==='cement_tile'?.8:1;
      assert.ok(Math.abs(Math.max(...Array.from(uv.array).filter((_,i)=>i%2===0))-s.room.W/tile)<1e-5);
      // Furniture flags identify the actual seat, including the 0.05 m chair offset and yaw.
      const rows=actualRows(v.root);
      for(const seat of l.seats){
        const rect=l.rects.find(r=>seat.id.startsWith(r.id+'.'));
        if(!rect.o.group){assert.ok(rows.some(r=>r.primitive==='c'&&Math.abs(r.matrix[12]-seat.x)<1e-5&&Math.abs(r.matrix[14]-seat.z)<1e-5&&Math.abs(r.matrix[13]+r.matrix[5]/2-seat.y)<.03));continue;}
        const chair=furniture(rect.o.group==='round4'?'ghe_nhua_tua_do':rect.o.group==='cafe2'?'ghe_go_tua_sang':'ghe_dau_thap');
        const flag=chair.flags.seat[0],ys=rect.o.group==='cafe2'?.32/.46:1;
        const pose=xyz(seat.x,0,seat.z).multiply(turn(seat.yaw-flag.yaw)).multiply(new THREE.Matrix4().makeScale(1,ys,1)).multiply(xyz(-flag.x,0,-flag.z));
        const anchor=new THREE.Vector3(flag.x,flag.y,flag.z).applyMatrix4(pose),direction=new THREE.Vector3(Math.sin(rad(flag.yaw)),0,Math.cos(rad(flag.yaw))).transformDirection(pose);
        assert.ok(Math.abs(anchor.x-seat.x)<1e-6&&Math.abs(anchor.z-seat.z)<1e-6&&Math.abs(anchor.y-seat.y)<.03);
        assert.ok(Math.abs(direction.x-Math.sin(rad(seat.yaw)))<1e-6&&Math.abs(direction.z-Math.cos(rad(seat.yaw)))<1e-6);
        for(const part of chair.parts)assert.ok(signatures(rows).includes(signatures([partRow(part,pose,tier)])[0]),seat.id+' actual chair part');
      }
      assert.equal(JSON.stringify(s),before);evidence.push({shopType,level,tier,...counts,matrices:actualRows(v.root)});
    }finally{v.dispose();v.dispose();}
    assert.equal(v.root.children.length,0);assert.equal(v.root.parent,null);
  });
}

test('bad type, level, tier and borrowed material-port inputs are rejected',async()=>{
  const m=await data();
  for(const shopType of ['tiem_anh','chup_anh','tap_hoa','unknown','constructor','__proto__',null,undefined,{},1]){
    assert.throws(()=>m.getShopKitLayout(shopType,1),{name:'TypeError',message:'invalid_shop_kit'});
    assert.throws(()=>createShopKit({shopType,level:1}),{name:'TypeError',message:'invalid_shop_kit'});
  }
  for(const level of [0,5,-1,1.5,'1',null,undefined,NaN,Infinity]){
    assert.throws(()=>m.getShopKitLayout('banh_mi',level),{name:'TypeError',message:'invalid_shop_kit'});
    assert.throws(()=>createShopKit({shopType:'banh_mi',level}),{name:'TypeError',message:'invalid_shop_kit'});
  }
  assert.throws(()=>createShopKit(),{name:'TypeError',message:'invalid_shop_kit'});
  for(const tier of [-1,4,.5,'1',null,NaN,Infinity])assert.throws(()=>createShopKit({shopType:'banh_mi',level:1,tier}),{name:'TypeError',message:'invalid_tier'});
  for(const [materialPort,cellId] of [[{},'x'],[{version:2,bind(){}},'x'],[{version:1,bind(){},then(){}},'x'],[{version:1,bind(){}},undefined],[{version:1,bind(){}},''],[{version:1,bind(){}},3]]){
    assert.throws(()=>createShopKit({shopType:'banh_mi',level:1,materialPort,cellId}),{name:'TypeError',message:'invalid_special_material_port'});
  }
  const v=createShopKit({shopType:'banh_mi',level:1});try{assert.equal(v.tier,1);}finally{v.dispose();}
});

function fakePort({failAt=Infinity,releaseThrows=false}={}){
  const log=[],records=[],owned=new Map();let attempts=0,portDisposals=0;
  const port={version:1,dispose(){portDisposals++;},bind(mesh,descriptor){
    const original=mesh.material,resources=[mesh,mesh.geometry,original,...Object.values(original).filter(v=>v?.isTexture)];
    const record={mesh,descriptor,resources,releases:0};records.push(record);
    for(const resource of new Set(resources))if(typeof resource.dispose==='function'&&!owned.has(resource)){
      owned.set(resource,0);resource.addEventListener('dispose',()=>{owned.set(resource,owned.get(resource)+1);log.push(['resource',resource]);});
    }
    attempts++;if(attempts===failAt)throw Error('nth_bind_failure');
    const material=new THREE.MeshBasicMaterial();material.userData.gfx={};
    for(const [name,size] of [['gfxLayer',1],['gfxTint',3],['gfxAux',4]])mesh.geometry.setAttribute(name,mesh.isInstancedMesh?new THREE.InstancedBufferAttribute(new Float32Array(mesh.count*size),size):new THREE.Float32BufferAttribute(new Float32Array(mesh.geometry.attributes.position.count*size),size));
    return {material,route:'converted',release(){record.releases++;log.push(['release',record]);material.dispose();if(releaseThrows)throw Error('release_failure');}};
  }};
  return {port,log,records,owned,get portDisposals(){return portDisposals;}};
}
test('two concurrent kits dispose independently, detach, clear and retain their borrowed port',()=>{
  for(const first of [0,1]){
    const f=fakePort(),parent=new THREE.Group();
    const views=[createShopKit({shopType:'ca_phe',level:4,tier:3,materialPort:f.port,cellId:'food:a'}),createShopKit({shopType:'banh_da_cua',level:4,tier:2,materialPort:f.port,cellId:'food:b'})];
    const records=views.map((v,i)=>f.records.filter(r=>r.descriptor.cellId===['food:a','food:b'][i]));
    for(const v of views)parent.add(v.root);
    assert.ok(records.every(a=>a.length>2));assert.ok(f.records.every(r=>r.descriptor.tier===('food:a'===r.descriptor.cellId?3:2)));
    views[first].dispose();views[first].dispose();assert.equal(parent.children.length,1);assert.equal(views[first].root.children.length,0);
    assert.ok(records[first].every(r=>r.releases===1));assert.ok(records[1-first].every(r=>r.releases===0));
    assert.deepEqual(traversal(views[1-first].root),views[1-first].counts);
    views[1-first].dispose();views[1-first].dispose();assert.equal(parent.children.length,0);assert.ok(f.records.every(r=>r.releases===1));
    assert.equal(f.portDisposals,0);assert.ok([...f.owned.values()].every(n=>n===1),'all reachable owned resources disposed once');
    for(const set of records){const relevant=f.log.filter(([,r])=>set.some(record=>record===r||record.resources.includes(r)));assert.ok(relevant.findIndex(([kind])=>kind==='resource')>=set.length,'all bindings released before any owned resource');}
  }
});
test('Nth-bind construction failure releases prior bindings before resources and clears the failed root',()=>{
  const probe=fakePort(),v=createShopKit({shopType:'ca_phe',level:4,tier:3,materialPort:probe.port,cellId:'probe'}),binds=probe.records.length;v.dispose();
  for(const failAt of [1,2,4,binds]){
    const f=fakePort({failAt}),cleared=[],clear=THREE.Group.prototype.clear;
    THREE.Group.prototype.clear=function(){const result=clear.call(this);cleared.push(this);return result;};
    try{assert.throws(()=>createShopKit({shopType:'ca_phe',level:4,tier:3,materialPort:f.port,cellId:'failure'}),/nth_bind_failure/);}
    finally{THREE.Group.prototype.clear=clear;}
    assert.equal(f.records.length,failAt);assert.ok(f.records.slice(0,-1).every(r=>r.releases===1));assert.equal(f.records.at(-1).releases,0);
    assert.ok(cleared.length>0);assert.ok(cleared.every(root=>root.children.length===0&&root.parent===null));
    const firstResource=f.log.findIndex(([kind])=>kind==='resource');assert.ok(firstResource>=failAt-1);
    assert.ok(f.log.slice(0,firstResource).every(([kind])=>kind==='release'));assert.equal(f.portDisposals,0);
    assert.ok([...f.owned.values()].every(n=>n===1),'partial owned resources disposed once');
  }
});
test('root.clear still runs if binding release throws, and later disposal is idempotent',()=>{
  const f=fakePort({releaseThrows:true}),v=createShopKit({shopType:'banh_mi',level:4,tier:3,materialPort:f.port,cellId:'release'}),parent=new THREE.Group();parent.add(v.root);
  assert.throws(()=>v.dispose(),/release_failure/);assert.equal(v.root.children.length,0);assert.equal(v.root.parent,null);assert.equal(parent.children.length,0);
  assert.doesNotThrow(()=>v.dispose());assert.ok(f.records.every(r=>r.releases===1));assert.equal(f.portDisposals,0);
});
test('no-port disposal also releases the unused atlas and never mutates frozen kit inputs',async()=>{
  const m=await data(),before=JSON.stringify([m.KIT_DATA,m.getShopKitLayout('ca_phe',4)]),textures=new Set(),old=THREE.Texture.prototype.dispose;
  const v=createShopKit(Object.freeze({shopType:'ca_phe',level:4,tier:3})),reachable=new Set();
  v.root.traverse(o=>{if(o.material)for(const x of Object.values(o.material))if(x?.isTexture)reachable.add(x);});
  THREE.Texture.prototype.dispose=function(){assert.ok(!textures.has(this),'each texture disposed once');textures.add(this);return old.call(this);};
  try{v.dispose();v.dispose();}finally{THREE.Texture.prototype.dispose=old;}
  assert.equal(textures.size,reachable.size+1,'the unused shared label atlas is also owned');
  assert.equal(JSON.stringify([m.KIT_DATA,m.getShopKitLayout('ca_phe',4)]),before);
});
test('invalid or asynchronous port bindings fail cleanly without disposing the port',async()=>{
  for(const asyncBinding of [false,true]){
    let releases=0,disposals=0;
    const binding={material:{},route:'converted',release(){releases++;}};
    const materialPort={version:1,bind(){return asyncBinding?Promise.resolve(binding):binding;},dispose(){disposals++;}};
    assert.throws(()=>createShopKit({shopType:'banh_mi',level:1,materialPort,cellId:'invalid'}),{name:'TypeError',message:asyncBinding?'special_material_bind_must_be_synchronous':'invalid_special_material_binding'});
    await new Promise(resolve=>setImmediate(resolve));assert.equal(releases,1);assert.equal(disposals,0);
  }
});

function generatorSource(){
  return {layouts:{shops:Object.fromEntries(TYPES.map(id=>{const s=SHOPS[id];return [id,{type:id,...s.room,wallFinish:s.wallFinish,floorFinish:s.floorFinish,light:s.light,rects:clone(s.rects),points:clone(s.points),walls:clone(s.walls),levels:Object.fromEntries([1,2,3,4].map(l=>[l,{seats:s.seatCounts[l-1],helpers:s.helpers[l-1],seatList:clone(s.seats.slice(0,s.seatCounts[l-1]))}]))}];})),camera:{fixed:'D3 fixture camera'},budgets:{cyl:{T0:6,T1:8,T2:10,T3:12}},lights:{day:{hemi:['#FFF1CF','#698486',.9]},rigs:Object.fromEntries(TYPES.map(id=>[SHOPS[id].light,'D3 fixture rig']))}},
    props:{parts:clone(SOURCE.parts),seatGroups:clone(SOURCE.seatGroups)},materials:clone(SOURCE.materials),furniture:{version:1,items:[...clone(SOURCE.furniture),...clone(SOURCE.finishes)]}};
}
test('generator validates projection before writing, is deterministic, and ignores unrelated families',async()=>{
  const temp=fs.mkdtempSync(path.join(os.tmpdir(),'nx50-food-'));
  try{
    const src=path.join(temp,'D3'),out=path.join(temp,'data.mjs');fs.mkdirSync(path.join(src,'data'),{recursive:true});
    const write=input=>{for(const [name,value] of Object.entries(input))fs.writeFileSync(path.join(src,'data',name+'.json'),JSON.stringify(value));};
    const run=()=>spawnSync(process.execPath,[fileURLToPath(new URL('../../tools/v2/gen_shop_food.mjs',import.meta.url)),'--source-dir',src,'--out',out],{encoding:'utf8',timeout:30000});
    const input=generatorSource();write(input);let r=run();assert.equal(r.status,0,r.stderr);const baseline=fs.readFileSync(out,'utf8');
    r=run();assert.equal(r.status,0,r.stderr);assert.equal(fs.readFileSync(out,'utf8'),baseline);
    const m=await import(pathToFileURL(out).href);assert.equal(m.getShopKitLayout('banh_mi',3).seats.length,6);assert.ok(deeplyFrozen(m.KIT_DATA));
    assert.doesNotMatch(baseline,/\bimport\s*(?:\(|['"{*])|\.svg|\/Users\/|[A-Z]:\\/);
    const unrelated=clone(input);unrelated.layouts.shops.sua_xe={broken:true};unrelated.props.parts.unrelated=[{bad:true}];unrelated.furniture.items.push({id:'unrelated',parts:'bad'});write(unrelated);
    r=run();assert.equal(r.status,0,r.stderr);
    // Hashes change when source bytes change; this family's decoded values must not.
    const extra=await import(pathToFileURL(out).href+'?extra');assert.deepEqual(extra.getShopKitLayout('ca_phe',4),m.getShopKitLayout('ca_phe',4));
    assert.deepEqual(extra.KIT_DATA.props,m.KIT_DATA.props);
    const builderText=fs.readFileSync(builderURL,'utf8');
    for(const yaw of [90,180,270]){
      const rotated=clone(input);rotated.layouts.shops.banh_da_cua.rects[0].o={station:'noi_rieu',rot:yaw,y:.15};write(rotated);
      r=run();assert.equal(r.status,0,r.stderr);
      const generated=path.join(temp,`rotated_data_${yaw}.mjs`);fs.copyFileSync(out,generated);
      const moduleFile=path.join(temp,`rotated_builder_${yaw}.mjs`);
      fs.writeFileSync(moduleFile,builderText.replace(/from\s+(['"])(\.[^'"]+)\1/g,(_match,_quote,spec)=>`from '${spec.endsWith('/shop4_food_data.js')?pathToFileURL(generated).href:new URL(spec,builderURL).href}'`));
      const factory=await import(pathToFileURL(moduleFile).href),v=factory.createShopKit({shopType:'banh_da_cua',level:1,tier:3});
      const oracle=clone(SHOPS.banh_da_cua);oracle.rects[0].o={station:'noi_rieu',rot:yaw,y:.15};
      try{assert.deepEqual(signatures(actualRows(v.root)),signatures(expectedRows('banh_da_cua',1,3,oracle)));assert.equal(v.layout.solids[0].yaw,yaw);}
      finally{v.dispose();}
    }
    const mutations=[
      o=>delete o.props.parts['pot_station@1.6x1.6'],
      o=>o.props.parts['pot_station@1.6x1.6'][0].p=[0,NaN,0],
      o=>o.props.parts['pot_station@1.6x1.6'][0].s=[1,0,1],
      o=>o.props.parts['pot_station@1.6x1.6'][0].t='unknown',
      o=>o.props.parts['pot_station@1.6x1.6'][0].m='unknown',
      o=>o.props.parts['pot_station@1.6x1.6'][0].c='unknown',
      o=>o.materials.colours['w.ochre']='not-a-colour',
      o=>o.materials.colours['w.ochre']=['#E8C887'],
      o=>delete o.furniture.items.find(r=>r.id==='ghe_go_tua_sang').parts,
      o=>o.furniture.items.find(r=>r.id==='ghe_go_tua_sang').flags.seat[0].x='bad',
      o=>o.layouts.shops.banh_mi.type='tiem_anh',
      o=>delete o.layouts.shops.ca_phe,
      o=>delete o.layouts.shops.banh_mi.levels[3],
      o=>o.layouts.shops.banh_mi.rects[0].o.level=0,
      o=>o.layouts.shops.banh_mi.points[0].o.level=5,
      o=>o.layouts.shops.banh_mi.walls[0][7].level=1.5,
      o=>o.layouts.shops.banh_mi.levels[1].seatList[0].yaw='bad',
      o=>o.layouts.shops.banh_mi.points.push(clone(o.layouts.shops.banh_mi.points.at(-1))),
      o=>o.layouts.shops.banh_mi.rects[0].x='bad',
    ];
    for(const mutate of mutations){const broken=clone(input);mutate(broken);write(broken);fs.writeFileSync(out,'sentinel');r=run();assert.notEqual(r.status,0,'invalid source must fail');assert.equal(fs.readFileSync(out,'utf8'),'sentinel','no partial output');}
  }finally{fs.rmSync(temp,{recursive:true,force:true});}
});
after(()=>{
  if(process.env.NX50_EVIDENCE_DIR){fs.mkdirSync(process.env.NX50_EVIDENCE_DIR,{recursive:true});fs.writeFileSync(path.join(process.env.NX50_EVIDENCE_DIR,'matrix_counts.json'),JSON.stringify(evidence,null,2)+'\n');}
  console.log('NX50_COUNTS '+JSON.stringify(evidence.map(({matrices,...row})=>row)));
});
