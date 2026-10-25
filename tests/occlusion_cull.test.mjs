import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../lib/three.module.js';
import {installOcclusionProbe} from '../js/occlusion_cull.js';

function fixture(){
  globalThis.location={search:'?d13occ=1'};
  const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(60,1,0.3,1000);
  camera.updateMatrixWorld(true);
  const g=new THREE.BoxGeometry(10,10,10);g.translate(0,0,-100);g.computeBoundingBox();
  const mesh=new THREE.Mesh(g,new THREE.MeshBasicMaterial());mesh.name='d13_cell_test';mesh.matrixAutoUpdate=false;scene.add(mesh);scene.updateMatrixWorld(true);
  const gl={ANY_SAMPLES_PASSED_CONSERVATIVE:1,QUERY_RESULT_AVAILABLE:2,QUERY_RESULT:3,
    createQuery:()=>({}),deleteQuery(){},getQueryParameter(q,k){return k===2;},beginQuery(){},endQuery(){}};
  const renderer={capabilities:{isWebGL2:true},getContext:()=>gl,domElement:{width:800,height:600,addEventListener(){},removeEventListener(){}},autoClear:true,shadowMap:{enabled:true},info:{autoReset:true},
    render(s,c){s.traverse(o=>{if(o.isMesh&&o.visible){o.onBeforeRender(renderer,s,c);o.onAfterRender(renderer,s,c);}});}};
  return {scene,camera,mesh,renderer};
}
test('two asynchronous zero results required; camera movement revokes visibility immediately',()=>{
  const {scene,camera,mesh,renderer}=fixture(),controller=installOcclusionProbe(scene,renderer);
  const tick=()=>{scene.onBeforeRender(renderer,scene,camera);scene.onAfterRender(renderer,scene,camera);};
  tick();tick();assert.equal(controller.stats().hidden,0);tick();assert.equal(controller.stats().hidden,1);
  const range={...mesh.geometry.drawRange};mesh.onBeforeRender(renderer,scene,camera);assert.equal(mesh.geometry.drawRange.count,0);
  mesh.onAfterRender(renderer,scene,camera);assert.deepEqual(mesh.geometry.drawRange,range);
  camera.position.x=1;camera.updateMatrixWorld(true);tick();assert.equal(controller.stats().hidden,0);
  assert.equal(renderer.autoClear,true);assert.equal(renderer.shadowMap.enabled,true);assert.equal(renderer.info.autoReset,true);controller.dispose();
});
test('high/orthographic camera and potentially moving occluders fail open',()=>{
  const {scene,camera,renderer}=fixture(),controller=installOcclusionProbe(scene,renderer);
  camera.position.y=100;camera.updateMatrixWorld(true);scene.onBeforeRender(renderer,scene,camera);assert.equal(controller.stats().enabled,false);
  camera.position.y=1;camera.updateMatrixWorld(true);const moving=new THREE.Group();moving.userData.dyn=true;scene.add(moving);
  scene.onBeforeRender(renderer,scene,camera);assert.equal(controller.stats().enabled,false);assert.equal(controller.stats().hidden,0);controller.dispose();
});
