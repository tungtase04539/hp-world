import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../lib/three.module.js';
import {cityxDisposer} from '../js/cityx_resources.js';
test('cell disposal releases InstancedMesh instance buffers exactly once',()=>{
  const group=new THREE.Group(),geo=new THREE.BoxGeometry(),mat=new THREE.MeshBasicMaterial(),mesh=new THREE.InstancedMesh(geo,mat,2);group.add(mesh);
  let event=0;mesh.addEventListener('dispose',()=>event++);let g=0,m=0;const gd={dispose(){g++;}},md={dispose(){m++;}};
  const dispose=cityxDisposer(group,[gd],[md]);dispose();dispose();
  assert.equal(event,1);assert.equal(g,1);assert.equal(m,1);assert.equal(group.children.length,0);geo.dispose();mat.dispose();
});
