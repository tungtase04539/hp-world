import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../lib/three.module.js';
await import('./net/register.mjs');
const {mergeHorizonSilhouettes}=await import('../js/horizon_silhouette.js');
test('bridge/port merge preserves transformed positions, unit normals and linear material colors',()=>{
  const a=new THREE.Mesh(new THREE.BoxGeometry(2,4,6),new THREE.MeshLambertMaterial({color:0x4587a1}));a.position.set(-1453,50,-1991);a.rotation.y=.7;a.scale.set(2,1,3);a.updateMatrixWorld(true);
  const b=new THREE.Mesh(new THREE.BoxGeometry(3,8,4),new THREE.MeshLambertMaterial({color:0xc4b389}));b.position.set(1163,12,-1050);b.updateMatrixWorld(true);
  const result=mergeHorizonSilhouettes([a,b]);assert.equal(result.count,2);assert.equal(result.remainder.length,0);
  const geo=result.mesh.geometry;assert.equal(geo.attributes.position.count,72);
  const source=new THREE.Vector3().fromBufferAttribute(a.geometry.attributes.position,a.geometry.index.getX(0)).applyMatrix4(a.matrixWorld);
  const actual=new THREE.Vector3().fromBufferAttribute(geo.attributes.position,0);assert.ok(source.distanceTo(actual)<.001);
  const color=geo.attributes.color;assert.ok(Math.abs(color.getX(0)-a.material.color.r)<1e-6);
  for(let i=0;i<geo.attributes.normal.count;i++)assert.ok(Math.abs(new THREE.Vector3().fromBufferAttribute(geo.attributes.normal,i).length()-1)<1e-5);
  assert.equal(a.geometry.attributes.position.count,24);
});
test('textured or transparent objects retain their original rendering path',()=>{
  const textured=new THREE.Mesh(new THREE.BoxGeometry(),new THREE.MeshLambertMaterial({map:new THREE.Texture()}));
  const result=mergeHorizonSilhouettes([textured]);assert.equal(result.mesh,null);assert.deepEqual(result.remainder,[textured]);
});
