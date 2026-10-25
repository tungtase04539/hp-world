import './register.mjs';
import {register} from 'node:module';
register('./stubs/npc4_assets_loader.mjs',import.meta.url);
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../../lib/three.module.js';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {createRoomScene} from '../../js/interior/scene.js';
test('loaded room clones release bone textures once across mall cells and repeated visits',async()=>{
 const original=GLTFLoader.prototype.loadAsync;
 const source=new THREE.Group(),bone=new THREE.Bone(),mesh=new THREE.SkinnedMesh(new THREE.BoxGeometry(1,2,1),new THREE.MeshBasicMaterial());
 const count=mesh.geometry.attributes.position.count;mesh.geometry.setAttribute("skinIndex",new THREE.Uint16BufferAttribute(new Uint16Array(count*4),4));const weights=new Float32Array(count*4);for(let i=0;i<count;i++)weights[i*4]=1;mesh.geometry.setAttribute("skinWeight",new THREE.Float32BufferAttribute(weights,4));
 mesh.add(bone);mesh.bind(new THREE.Skeleton([bone]));source.add(mesh);
 GLTFLoader.prototype.loadAsync=async()=>({scene:source,animations:[new THREE.AnimationClip("idle",1,[])]});
 try{
  for(let visit=0;visit<3;visit++){
   const room=createRoomScene({kind:'mall',label:'Mall'},1);
   for(let cell=0;cell<6;cell++)room.update({cell});
   await new Promise(r=>setTimeout(r,30));
   const skeletons=new Set();room.scene.traverse(o=>{if(o.skeleton)skeletons.add(o.skeleton);});
   assert.equal(skeletons.size,36); // 18 fallback rigs and 18 loaded clones.
   let released=0;for(const s of skeletons){s.computeBoneTexture();s.boneTexture.addEventListener('dispose',()=>released++);}
   room.dispose();room.dispose();assert.equal(released,skeletons.size);
  }
  const pending=[];GLTFLoader.prototype.loadAsync=()=>new Promise(r=>{pending.push(r);});
  const room=createRoomScene({kind:'shop',label:'Shop'},1);await new Promise(r=>setTimeout(r,10));room.dispose();
  for(const resolve of pending)resolve({scene:source,animations:[]});await new Promise(r=>setTimeout(r,10));assert.equal(room.scene.children.length,0);
 }finally{GLTFLoader.prototype.loadAsync=original;}
});

