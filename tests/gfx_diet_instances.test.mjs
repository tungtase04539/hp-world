import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { applyDiet, dietTick } from '../js/gfx/diet/index.js';
beforeEach(()=>{globalThis.location={hostname:'localhost',search:'?gfx2=diet&dietOnly=A'};});
// B is deliberately inert for existing owners: instcull, trees and props already
// hide their empty batches. There is no safely-owned production candidate yet.
for(const [name,noCull,visible] of [['ordinary',false,true],['trees_sau',true,true],['props_bikes',true,false],['life_chess',true,false]]) {
  test(`existing instance owner ${name}: visibility, matrices and colours stay exact`,()=>{
    const s=new THREE.Scene(),m=new THREE.InstancedMesh(new THREE.BoxGeometry(),new THREE.MeshStandardMaterial(),2);
    m.name=name;m.userData.noCull=noCull;m.visible=visible;m.setMatrixAt(0,new THREE.Matrix4().makeTranslation(3,4,5));m.setMatrixAt(1,new THREE.Matrix4().makeTranslation(6,7,8));m.setColorAt(0,new THREE.Color(.2,.3,.4));m.setColorAt(1,new THREE.Color(.6,.7,.8));m.count=0;s.add(m);
    const matrices=m.instanceMatrix.array.slice(),colours=m.instanceColor.array.slice();
    applyDiet({scene:s,THREE,mergeGeometries,T:220,LITE:true,TIER:1,farHideList:[],shadowOn:false});dietTick(0,0,1000);
    assert.equal(m.visible,visible);m.count=2;dietTick(100,100,2000);assert.equal(m.visible,visible);
    assert.deepEqual(m.instanceMatrix.array,matrices);assert.deepEqual(m.instanceColor.array,colours);assert.equal(m.userData.noCull,noCull);
    m.visible=false;dietTick(0,0,3000);assert.equal(m.visible,false);
  });
}
