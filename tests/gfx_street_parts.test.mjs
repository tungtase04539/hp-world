import './net/register.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
const THREE = await import('three');
import {STREET_KIT} from '../js/gfx/street/street_data.js';
const {buildItemGeometry,triangleCount,kitYaw,poleContacts,MATERIAL_CLASSES,colour} = await import('../js/gfx/street/parts.js');
// Literal part grammar takes precedence over approximate design estimates.
// No invisible triangle padding: planes = 2; open canopy = one radial fan;
// quarter cylinder = open strip; blob = the specified 20-face icosahedron.
const exceptions={sign_blade:26,sign_standee:4,sign_cube:14,awn_dome_french:18,umb_round_24:80,umb_round_30:80,umb_round_20_tilt:80,umb_square_25:60,stall_table_umb:104,kiosk_steel:38,trash_bags:80,helmet_rack:136};
const irreducible=new Set(['stools_stack','flower_buckets','balcony_plants','sign_standee']);
test('all 67 items have finite attributed geometry and pinned triangle costs',()=>{
 assert.equal(STREET_KIT.items.length,67);
 for(const item of STREET_KIT.items){
  const geos=[0,1,...(item.cat==='pole'?[2]:[])].map(l=>buildItemGeometry(item,l));
  try{
   const [n0,n1,n2]=geos.map(triangleCount);assert.ok(n0>0&&n1>0,item.id+' nonempty');
   if(item.id in exceptions)assert.equal(n0,exceptions[item.id],item.id);else assert.ok(Math.abs(n0/item.tris_lod0-1)<=.15,item.id+' LOD0');
   assert.ok(n1<=.4*n0||irreducible.has(item.id),item.id+' LOD1 '+n1+'/'+n0);
   if(n2!==undefined)assert.ok(n2<=24,item.id+' LOD2');
   for(const g of geos){for(const name of ['position','normal','color','uv','aMat']){const a=g.attributes[name];assert.ok(a,item.id+name);assert.ok(a.array.every(Number.isFinite),item.id+name);}
    for(const i of g.attributes.aMat.array)assert.ok(i>=0&&i<MATERIAL_CLASSES.length);
   }
  } finally{geos.forEach(g=>g.dispose());}
 }
});
test('canopy surfaces clear the body band; supporting posts still meet ground',()=>{
 for(const item of STREET_KIT.items.filter(i=>['awning','umbrella'].includes(i.cat)||i.id==='stall_table_umb')){
  for(const lod of [0,1]){
   const g=buildItemGeometry(item,lod),a=g.attributes.position,m=g.attributes.aMat;
   const mats=['fabric','tarp','umbrella','translucent',...(item.cat==='awning'?['metal_rust']:[])].map(k=>MATERIAL_CLASSES.indexOf(k));
   for(let i=0;i<a.count;i++)if(mats.includes(m.getX(i)))assert.ok(a.getY(i)>=2.6-1e-5,item.id+': '+a.getY(i));g.dispose();
  }
 }
});
test('kit street face and crossarm insulators match legacy headX orientation',()=>{
 for(const [nx,nz]of [[1,0],[0,1],[.6,.8],[-.8,.6]]){
  const heading=Math.atan2(nz,-nx),yaw=kitYaw(heading);
  const carriage=new THREE.Vector3(0,0,1).applyAxisAngle(new THREE.Vector3(0,1,0),yaw);
  assert.ok(carriage.distanceTo(new THREE.Vector3(-nx,0,-nz))<1e-12);
  const pts=poleContacts('pole_round_10').map(p=>new THREE.Vector3(...p).applyAxisAngle(new THREE.Vector3(0,1,0),yaw));
  const spread=pts[2].clone().sub(pts[0]).normalize();assert.ok(spread.dot(carriage)>.999999);
 }
});
test('linear colour, material class order, metre UV and legacy lamp mounting',()=>{
 assert.deepEqual(MATERIAL_CLASSES,Object.keys(STREET_KIT.material_classes));
 const c=colour('s.concrete');assert.ok(Math.abs(c.r-((158/255+.055)/1.055)**2.4)<1e-6);assert.ok(c.r<158/255);
 const g=buildItemGeometry('pole_round_10',0),v=g.attributes.uv;
 assert.ok(Math.max(...v.array)>9.9);g.dispose();
 const lamp=buildItemGeometry('lamp_arm_led',0,{legacyLamp:true,materialKey:'emit'});
 assert.ok(Math.abs(lamp.boundingBox.getCenter(new THREE.Vector3()).z-1.78)<.001);
 assert.ok(Math.abs(lamp.boundingBox.getCenter(new THREE.Vector3()).y-7.77)<.001);lamp.dispose();
});

test('variant selection is present in colour, depth and distance shader paths',async()=>{
 const {streetMaterials}=await import('../js/gfx/street/materials.js');
 const {buildKitMeshes}=await import('../js/gfx/street/meshes.js');
 const mats=streetMaterials();assert.equal(mats,streetMaterials());
 for(const m of [mats.opaque,mats.emit,mats.depth,mats.distance]){
  const shader={vertexShader:'#include <common>\n#include <begin_vertex>',fragmentShader:'#include <emissivemap_fragment>'};m.onBeforeCompile(shader);
  assert.match(shader.vertexShader,/abs\(aVar-aVariant\)>0.5/);assert.match(shader.vertexShader,/transformed=vec3\(0.0\)/);
 }
 const {batches}=buildKitMeshes({items:[{item:'pole_round_10'},{item:'pole_square_85'},{item:'lamp_arm_led'}]});
 for(const b of batches){assert.equal(b.mesh.customDepthMaterial,mats.depth);assert.equal(b.mesh.customDistanceMaterial,mats.distance);assert.ok(b.mesh.geometry.attributes.aVar);assert.ok(b.mesh.geometry.attributes.aVariant);b.mesh.geometry.dispose();}
});

test('pole LOD1 retains insulators at wire contacts and crossarms within its budget',()=>{
 for(const item of STREET_KIT.items.filter(i=>i.id.startsWith('pole_'))){
  const g=buildItemGeometry(item,1),pos=g.attributes.position,mat=g.attributes.aMat;
  const ins=[];for(let i=0;i<pos.count;i++)if(mat.getX(i)===MATERIAL_CLASSES.indexOf('plastic'))ins.push(new THREE.Vector3().fromBufferAttribute(pos,i));
  assert.ok(ins.length>=24,item.id+' insulators');
  for(const contact of poleContacts(item).filter((_,i)=>item.id!=='pole_h_75'||i!==1))assert.ok(ins.some(v=>v.distanceTo(new THREE.Vector3(...contact))<.3),item.id+' contact');
  assert.ok(Array.from(mat.array).includes(MATERIAL_CLASSES.indexOf('metal_paint')),item.id+' crossarm');g.dispose();
 }
});
