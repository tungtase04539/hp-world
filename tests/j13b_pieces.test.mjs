import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import * as THREE from 'three';
import data from '../js/act3d/chess-set-data.js';
import {createPieceSet,geometriesForTier,decimateProfile} from '../js/act3d/chess-pieces.js';
const types=['p','n','b','r','q','k'],counts=[16,4,4,4,2,2];
test('exact transcription of the attached design (portable committed fallback)',()=>{
  const attached='/work/attach/activities3d/pieces/chess-set.json';
  assert.deepEqual(data,JSON.parse(readFileSync(existsSync(attached)?attached:new URL('./fixtures/j13b_chess-set.json',import.meta.url),'utf8')));
});
for(let tier=0;tier<=3;tier++)test('geometry, silhouettes and start budget at TIER '+tier,()=>{
  const geometries=geometriesForTier(tier);let total=0;
  for(let i=0;i<6;i++){
    const g=geometries[i],k=types[i],spec=data.pieces[k];
    for(const a of Object.values(g.attributes))for(const v of a.array)assert.ok(Number.isFinite(v),k);
    assert.equal(g.groups.length,0);assert.equal(g.attributes.position.count,g.attributes.color.count);
    const expected=k==='b'?.087:k==='q'?.101:spec.h;
    assert.ok(Math.abs(g.boundingBox.max.y-g.boundingBox.min.y-expected)<.001,k+' height');assert.ok(Math.abs(g.boundingBox.min.y)<1e-7);
    let baseRadius=0;const pos=g.attributes.position;for(let v=0;v<pos.count;v++)if(pos.getY(v)<.001)baseRadius=Math.max(baseRadius,Math.hypot(pos.getX(v),pos.getZ(v)));
    assert.ok(Math.abs(baseRadius-Math.max(...spec.profile.map(p=>p[0])))<.00001,k+' radius');
    if(tier<=1)assert.ok(g.userData.profilePoints<=(tier?16:12));
    total+=pos.count/3*counts[i];
  }
  assert.ok(total<=(tier===0?11000:tier===3?70000:70000));
  const set=createPieceSet({tier});let slot=0;
  for(let t=0;t<6;t++)for(let n=0;n<counts[t];n++){set.setKind(slot,types[t],n%2?'dark':'light');set.setPose(slot++,0,0,0,0,0,0,1,true);}
  set.commit();assert.equal(set.apiVersion,1);assert.equal(set.style,'standing');assert.equal(set.object3d.children.length,tier>0?12:6);
  for(let i=0;i<6;i++){const mesh=set.object3d.children[i];assert.ok(mesh.isInstancedMesh);assert.equal(mesh.count,counts[i]);assert.equal(mesh.instanceMatrix.count,20);assert.equal(mesh.castShadow,false);assert.equal(mesh.material,set.object3d.children[0].material);assert.equal(mesh.material.roughness,.52);assert.equal(mesh.material.metalness,0);assert.ok(mesh.material.map.anisotropy>=4);}
  assert.equal(set.heightOf('k'),Math.fround(.115));assert.equal(set.radiusOf('k'),Math.fround(.022));
  console.log(JSON.stringify({tier,calls:6,triangles:total}));set.dispose();
});
test('profile simplification retains base, top, collars and decimates by geometric error',()=>{
  for(const s of Object.values(data.pieces)){for(const limit of [12,16]){const d=decimateProfile(s.profile,limit);assert.ok(d.length<=limit);assert.equal(d[0][1],0);assert.deepEqual(d.at(-1),s.profile.at(-1));assert.equal(Math.max(...d.map(p=>p[0])),Math.max(...s.profile.map(p=>p[0])));const join=s.profile.findIndex((p,i)=>i>0&&i<s.profile.length-1&&p[0]===0);if(join>0){assert.ok(d.some(p=>p[0]===0&&p[1]===s.profile[join][1]),'preserve finial join');assert.ok(d.some(p=>p[0]>0&&p[1]>s.profile[join][1]),'finial has volume, not a zero-radius line');}}}
});
test('promotion reuses its slot, keeps pose and frees its old instance; commit dirties only touched meshes',()=>{
  const set=createPieceSet({tier:0});set.setKind(3,'p','light');set.setPose(3,.1,.02,-.1,0,.2,0,1,true);set.commit();
  const meshes=set.object3d.children,old=Array.from(meshes[0].instanceMatrix.array.slice(0,16)),versions=meshes.map(m=>m.instanceMatrix.version);
  set.setKind(3,'q','light');set.commit();assert.equal(meshes[0].count,0);assert.equal(meshes[4].count,1);assert.deepEqual(Array.from(meshes[4].instanceMatrix.array.slice(0,16)),old);
  for(let i=0;i<6;i++)assert.equal(meshes[i].instanceMatrix.version,versions[i]+(i===0||i===4?1:0));
  set.setKind(4,'p','dark');set.setPose(4,0,0,0,0,0,0,1,false);assert.equal(meshes[0].count,1);assert.equal(meshes[0].instanceMatrix.array[0],0);
  assert.equal(set.setKind(-1,'p','light'),false);set.dispose();
});
test('knight muzzle points into the opposing ranks for either side, without double flip',()=>{
  const set=createPieceSet();for(const side of ['light','dark']){const muzzle=new THREE.Vector3(-1,0,0).applyAxisAngle(new THREE.Vector3(0,1,0),set.baseYaw('n',side));assert.ok(Math.abs(muzzle.x)<1e-8);assert.equal(Math.sign(muzzle.z),side==='light'?-1:1);}
  assert.equal(set.baseYaw('k','dark'),0);set.dispose();
});
test('geometry and grain are cached across sits; set disposal does not dispose shared assets',()=>{
  const a=createPieceSet({tier:1}),b=createPieceSet({tier:1}),meshA=a.object3d.children[0],meshB=b.object3d.children[0];let disposed=0;
  assert.equal(meshA.geometry,meshB.geometry);assert.equal(meshA.material.map,meshB.material.map);
  meshA.geometry.addEventListener('dispose',()=>disposed++);meshA.material.map.addEventListener('dispose',()=>disposed++);
  a.setNight(1);assert.equal(meshA.material.emissiveIntensity,.15);assert.equal(meshB.material.emissiveIntensity,0);a.dispose();a.dispose();assert.equal(disposed,0);b.dispose();
});

test('host raycasts still find a relocated piece and its promoted mesh without rebuilding bounds',()=>{
  const set=createPieceSet({tier:0});set.setKind(0,'p','light');set.setPose(0,0,0,0,0,0,0,1,true);set.commit();set.object3d.updateMatrixWorld(true);
  const ray=new THREE.Raycaster(new THREE.Vector3(0,.3,0),new THREE.Vector3(0,-1,0));assert.ok(ray.intersectObject(set.object3d,true).length);
  const sphere=set.object3d.children[0].boundingSphere;set.setPose(0,.4,0,.05,0,0,0,1,true);set.commit();assert.equal(set.object3d.children[0].boundingSphere,sphere);
  ray.ray.origin.set(.4,.3,.05);assert.ok(ray.intersectObject(set.object3d,true).length);set.setKind(0,'q','light');set.commit();assert.ok(ray.intersectObject(set.object3d,true).length);set.dispose();
});
