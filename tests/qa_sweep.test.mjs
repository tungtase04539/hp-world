import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../lib/three.module.js';
import {makePlan} from '../tools/qa/sweep/plan.mjs';
import {scanGeometry} from '../tools/qa/sweep/geometry.js';

test('sweep preserves every dry 150m grid location and important feature classes',()=>{
 const plan=makePlan();assert.equal(plan.filter(p=>p.kind==='grid').length,316);
 assert.equal(new Set(plan.map(p=>p.id)).size,plan.length);
 for(const kind of ['landmark','junction','water'])assert.ok(plan.some(p=>p.kind===kind));
 assert.ok(plan.every(p=>Number.isFinite(p.x+p.z)&&Math.hypot(p.x,p.z)<=1580.01));
});
test('preupload scan catches NaN attributes and collapsed pavement UVs with provenance',()=>{
 const scene=new THREE.Scene(),g=new THREE.BufferGeometry();
 g.setAttribute('position',new THREE.Float32BufferAttribute([0,0,0,2,0,0,0,0,2],3));
 g.setAttribute('uv',new THREE.Float32BufferAttribute([0,0,0,0,0,0],2));
 const m=new THREE.Mesh(g,new THREE.MeshBasicMaterial());m.name='lake_paving';m.userData.placementSource='js/world.js:123';scene.add(m);
 assert.equal(scanGeometry(scene)[0].detail.collapsed,1);
 assert.equal(scanGeometry(scene)[0].source,'js/world.js:123');
 g.attributes.position.array[0]=NaN;
 assert.ok(scanGeometry(scene).some(r=>r.type==='NaN-attribute'));
});
test('preupload scan accepts uniform world-space paving UVs',()=>{
 const scene=new THREE.Scene(),g=new THREE.PlaneGeometry(10,10);g.rotateX(-Math.PI/2);
 const m=new THREE.Mesh(g,new THREE.MeshBasicMaterial());m.name='paving';scene.add(m);
 assert.deepEqual(scanGeometry(scene),[]);
});
