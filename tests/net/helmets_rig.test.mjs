import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../../lib/three.module.js';
import {makeHumanoid} from '../../js/character.js';
import {attachHelmet,helmetGeometry} from '../../js/helmet.js';
import {kitMaterial, PAL} from '../../js/models_kit.js';
import {HELMET_COLORS} from '../../js/shared/helmets.js';
import {TIER} from '../../js/device.js';
test('palette matches kit; geometry/material/program shared, one mesh includes high-tier detail', () => {
  assert.deepEqual([...HELMET_COLORS], PAL.helm);
  assert.equal(helmetGeometry(0),helmetGeometry(1)); assert.equal(helmetGeometry(2),helmetGeometry(3));
  assert.ok(helmetGeometry(2).attributes.position.count > helmetGeometry(1).attributes.position.count);
  const a=makeHumanoid(), b=makeHumanoid();a.ride(true,{type:'bike'});b.ride(true,{type:'motorbike'});
  const ah=a.group.getObjectByName('traffic-helmet'),bh=b.group.getObjectByName('traffic-helmet');
  assert.equal(ah.geometry,bh.geometry);assert.equal(ah.material,bh.material);
  assert.equal(ah.material,kitMaterial({name:'veh',shirts:true,std:TIER>=2}));assert.equal(ah.count,1);
  a.disposeHelmet();b.disposeHelmet();
});
test('riding, passenger, wardrobe changes, dismount and excluded vehicles restore the procedural head', () => {
  const rig=makeHumanoid({hat:'cap',longHair:true});
  for(const passenger of [false,true]) {
    rig.ride(true,{type:'scooter',passenger});assert.equal(rig.helmetStatus().on,true);
    assert.equal(rig.group.getObjectByName('traffic-helmet-socket').visible,true);
    assert.equal(rig.group.getObjectsByProperty('name','traffic-helmet').length,1);
    rig.ride(false);assert.equal(rig.helmetStatus().on,false);assert.equal(rig.group.getObjectByName('traffic-helmet'),undefined);
  }
  for(const type of ['cyclo','car','boat']){rig.ride(true,{type});assert.equal(rig.helmetStatus().on,false);}
});
test('hair compression never mutates shared source geometry; disposal restores and releases only owned cover', () => {
  const rig=makeHumanoid({longHair:true}),original=rig.mesh.geometry,before=original.attributes.position.array.slice();
  const a=attachHelmet(rig.group,rig.head,{tier:2});assert.ok(a);
  a.set({mounted:true,type:'bike'});const compressed=rig.mesh.geometry;
  assert.notEqual(compressed,original);assert.deepEqual(original.attributes.position.array,before);
  assert.ok(a.status().compressed>0);a.set({mounted:false,type:'bike'});assert.equal(rig.mesh.geometry,original);
  a.set({mounted:true,type:'bike'});let disposed=0;compressed.addEventListener('dispose',()=>disposed++);
  a.dispose();a.dispose();assert.equal(rig.mesh.geometry,original);assert.equal(disposed,1);
});

test('covered head stays inside the actual faceted low-tier shell triangles', () => {
  const rig=makeHumanoid({longHair:true}),cover=attachHelmet(rig.group,rig.head,{tier:1});
  cover.set({mounted:true,type:'bike'});cover.mesh.scale.setScalar(1);rig.group.updateMatrixWorld(true);
  const shell=new THREE.Mesh(helmetGeometry(1),new THREE.MeshBasicMaterial({side:THREE.DoubleSide}));
  shell.updateMatrixWorld(true);
  const ray=new THREE.Raycaster(),origin=new THREE.Vector3(0,.001,0),p=new THREE.Vector3();let checked=0;
  for(let i=0;i<rig.mesh.geometry.attributes.position.count;i++){
    p.fromBufferAttribute(rig.mesh.geometry.attributes.position,i);rig.mesh.applyBoneTransform(i,p);rig.mesh.localToWorld(p);cover.socket.worldToLocal(p);
    if(p.y<.08)continue;
    const distance=p.distanceTo(origin);ray.set(origin,p.clone().sub(origin).normalize());const hits=ray.intersectObject(shell);
    assert.ok(hits.length&&distance<hits[0].distance,`upper head vertex ${i} penetrated the faceted shell`);checked++;
  }
  assert.ok(checked>20);cover.dispose();shell.material.dispose();
});
