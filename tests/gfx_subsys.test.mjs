import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { tagRoots, subsystemOf, beginSplit, hideSys } from '../js/gfx/subsys.js';
test('X0b root rules: explicit wins, known handles beat names, children inherit',()=>{
  const scene=new THREE.Scene(),trees=new THREE.Group(),mesh=new THREE.Mesh();trees.name='buildings';trees.add(mesh);scene.add(trees);
  const explicit=new THREE.Group();explicit.name='water';explicit.userData.gfxSys='landmarks';scene.add(explicit);
  tagRoots(scene,{world:{trees:{group:trees}}});assert.equal(trees.userData.gfxSys,'veg');assert.equal(mesh.userData.gfxSys,undefined);assert.equal(subsystemOf(mesh),'veg');assert.equal(explicit.userData.gfxSys,'landmarks');
});
test('X0b split uses actual draw counter deltas and restores callbacks exactly',()=>{
  const scene=new THREE.Scene();const a=new THREE.Mesh(),b=new THREE.Mesh();a.userData.gfxSys='buildings';b.userData.gfxSys='veg';scene.add(a,b);
  const renderer={info:{render:{calls:0,triangles:0}}};const before=a.onBeforeRender,after=a.onAfterRender,shadow=a.onBeforeShadow;
  const split=beginSplit(scene,renderer);
  for(const [o,n] of [[a,7],[b,4]]){o.onBeforeRender();renderer.info.render.calls++;renderer.info.render.triangles+=n;o.onAfterRender();o.onBeforeShadow();renderer.info.render.calls++;renderer.info.render.triangles+=n;o.onAfterShadow();}
  const s=split.finish();assert.equal(Object.values(s).reduce((v,x)=>v+x.callsMain+x.callsShadow,0),4);assert.equal(Object.values(s).reduce((v,x)=>v+x.trisMain+x.trisShadow,0),22);
  assert.equal(a.onBeforeRender,before);assert.equal(a.onAfterRender,after);assert.equal(a.onBeforeShadow,shadow);
});
test('X0b QA hiding restores both true and false visibility',()=>{
  const scene=new THREE.Scene();for(const visible of [true,false]){const o=new THREE.Group();o.userData.gfxSys='veg';o.visible=visible;scene.add(o);}
  hideSys(scene,'veg',true);hideSys(scene,'veg',true);assert.deepEqual(scene.children.map(o=>o.visible),[false,false]);hideSys(scene,'veg',false);assert.deepEqual(scene.children.map(o=>o.visible),[true,false]);
});
test('X0b anonymous roots get other once; their anonymous meshes inherit',()=>{
  const scene=new THREE.Scene(),root=new THREE.Group();for(let i=0;i<20;i++)root.add(new THREE.Mesh());scene.add(root);tagRoots(scene,{});assert.equal(root.userData.gfxSys,'other');assert.ok(root.children.every(o=>!Object.hasOwn(o.userData,'gfxSys')));
});
