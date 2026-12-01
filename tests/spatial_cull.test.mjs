import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../lib/three.module.js';
import {partitionGeometry,installSpatialCells,withBuildRandom} from '../js/spatial_cull.js';

test('negative cells, crossing triangles and custom attributes preserve exact geometry',()=>{
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute([-260,0,0, 10,0,0, -250,5,0, 300,0,0, 301,0,0, 300,5,0],3));
  g.setAttribute('aFac',new THREE.Float32BufferAttribute([2,2,2,7,7,7],1));g.setIndex([0,1,2,3,4,5]);
  const cells=partitionGeometry(g,128); assert.equal(cells.length,2);
  assert.deepEqual(cells.flatMap(c=>Array.from(c.geometry.index.array)),[0,1,2,3,4,5]);
  for(const c of cells){assert.equal(c.geometry.attributes.aFac,g.attributes.aFac);for(const i of c.geometry.index.array){const p=new THREE.Vector3().fromBufferAttribute(g.attributes.position,i);assert.ok(c.geometry.boundingSphere.containsPoint(p));}}
  assert.ok(cells[0].geometry.boundingBox.max.x===10); // triangle is not clipped at cell boundary
});
test('drawRange is honored, unsupported groups stay unchanged',()=>{
  const g=new THREE.BoxGeometry(1000,10,1000);g.setDrawRange(0,6);
  const cells=partitionGeometry(g,128);assert.deepEqual(cells,[]); // BoxGeometry uses material groups
  assert.throws(()=>partitionGeometry(g,0),RangeError);
});
test('disabled experiment does not mutate scene',()=>{
  const scene=new THREE.Scene(),m=new THREE.Mesh(new THREE.BoxGeometry(),new THREE.MeshLambertMaterial());scene.add(m);
  assert.equal(installSpatialCells(scene,1,false).stats().enabled,false);assert.equal(scene.children[0],m);
});
test('carrier preserves bounds for legacy distance culling away from the origin',()=>{
  const scene=new THREE.Scene(),g=new THREE.PlaneGeometry(1000,1000,128,128);g.translate(1000,0,0);g.computeBoundingSphere();
  const before=g.boundingSphere.clone(),m=new THREE.Mesh(g,new THREE.MeshLambertMaterial());m.name='mrg10_1,0';m.matrixAutoUpdate=false;scene.add(m);scene.updateMatrixWorld(true);
  const controller=installSpatialCells(scene,1,true);assert.equal(controller.stats().sources,1);
  assert.equal(m.geometry.attributes.position.count,0);assert.deepEqual(m.geometry.boundingSphere,before);
  assert.ok(m.children.length>1);assert.equal(m.children.reduce((n,c)=>n+c.geometry.index.count,0),g.index.count);
});
test('optional constructors preserve the gameplay random stream, including failure',()=>{
  const previous=Math.random;let calls=0;const worldRandom=()=>{calls++;return 0.123;};Math.random=worldRandom;
  try{withBuildRandom(()=>{new THREE.BufferGeometry();new THREE.Mesh();});assert.equal(calls,0);assert.equal(Math.random,worldRandom);
    assert.throws(()=>withBuildRandom(()=>{throw Error('build');}),/build/);assert.equal(Math.random,worldRandom);
  }finally{Math.random=previous;}
});
