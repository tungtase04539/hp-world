import './net/register.mjs';
import {test} from 'node:test';
import assert from 'node:assert/strict';
const {kiteMaterial,kiteGeometry}=await import('../js/hobby/kite_mesh.js');

test('J12bI: the lantern core grows 1.6 times within the existing sail draw on every tier',()=>{
  for(const tier of [0,1,2,3]){
    const m=kiteMaterial(null,tier),g=kiteGeometry('life2_kite_phuong',tier).geometry;
    assert.equal(m.material.defines.KITE_CORE_SCALE,1.6);
    assert.equal(g.groups.length,0);assert.ok(g.index.count/3<150);
    const cores=Array.from(g.attributes.kiteGlow.array).filter(v=>v>1.5).length;assert.equal(cores,tier===0?0:4);
    m.material.dispose();g.dispose();
  }
});
