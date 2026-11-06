import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {readFileSync} from 'node:fs';
import { claimCircle } from '../js/claims.js';
import { createLawnSampler, createGrass } from '../js/gfx/veg/grass.js';

test('XB6F independent C7 plaza oracle rejects explicit paved points', async () => {
  // world.js: qt_lechan = circle centred on LM.lechan (-234,166), radius 55.
  // These fixed points are inside that authored plaza; the old LU raster says
  // GRASS. The oracle uses neither sample.inspect nor any sampler predicates.
  claimCircle(-234,166,55,'plaza','qt_lechan');
  const fixture=JSON.parse(readFileSync(new URL('./fixtures/xb6f_paving.json',import.meta.url)));
  const scene=new THREE.Scene(),geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(fixture.triangles.flat(2),3));geometry.computeVertexNormals();
  const paving=new THREE.Mesh(geometry,new THREE.MeshLambertMaterial());paving.name='garden_paths';scene.add(paving);
  const sample=await createLawnSampler({scene});
  // Independent downward rays from the unmodified XB6 world hit garden_paths
  // first at these coordinates (y=2.15), above the y=2.12 grass slab.
  for(const [x,z] of fixture.points)assert.equal(sample(x,z),false,`real paving at ${x},${z}`);
  for(const [x,z] of [[-280,150],[-280,166],[-278,180],[-272,184]])
    assert.equal(sample(x,z),false,`C7 paving at ${x},${z}`);
  assert.equal(sample(-180,140),true,'nearby lawn outside the plaza and paths remains usable');
  const grass=createGrass({profile:'T3',sample,groundHeight:()=>2});grass.update(-260,166);
  const m=grass.mesh.instanceMatrix.array;
  for(let k=0;k<grass.mesh.count;k++)assert.ok(Math.hypot(m[k*16+12]+234,m[k*16+14]-166)>55,'emitted tuft outside authored plaza');
  grass.dispose();geometry.dispose();paving.material.dispose();
});

test('XB6F raised paving and rotated tree pits override static grass', async () => {
  const scene=new THREE.Scene(),g=new THREE.PlaneGeometry(4,4);g.rotateX(-Math.PI/2);
  const mesh=new THREE.Mesh(g,new THREE.MeshLambertMaterial());mesh.name='garden_paths';mesh.position.set(-120,2.15,140);scene.add(mesh);
  const sample=await createLawnSampler({scene,recs:[{x:-100,z:136,pit:1,yaw:Math.PI/4}]});
  for(const p of [[-120,140],[-119,141],[-121,139],[-100,136],[-99.4,136]])assert.equal(sample(...p),false,String(p));
  assert.equal(sample(-180,140),true,'unrelated grass remains');
  g.dispose();mesh.material.dispose();
});
