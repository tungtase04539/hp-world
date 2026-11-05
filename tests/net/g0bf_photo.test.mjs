import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../../lib/three.module.js';
import {makeDocument,El} from './dom_stub.mjs';
import {emit} from '../../js/gamehooks.js';
Object.defineProperty(El.prototype,'parentElement',{get(){return this.parentNode;},configurable:true});
Object.defineProperty(El.prototype,'nextElementSibling',{get(){return this.parentNode?.children[this.parentNode.children.indexOf(this)+1];},configurable:true});
El.prototype.prepend=function(...nodes){for(const node of nodes.reverse())this.insertBefore(node,this.firstChild);};

for(const enabled of [false,true])test(`G0b photo notification: enabled=${enabled}, saved PNG only, capture pose and cancelled callbacks`,async()=>{
 const document=makeDocument(),callbacks=[],shots=[],png=new Blob(['png-fixture'],{type:'image/png'});
 document.head=new El('head');document.documentElement.dataset.theme='day';
 document.body.style={setProperty(){},removeProperty(){}};
 const create=document.createElement;
 document.createElement=tag=>{
  const node=create(tag);node.ownerDocument=document;
  if(tag==='canvas'){
   node.getContext=()=>new Proxy({},{get:(_t,key)=>key==='measureText'?()=>({width:1}):()=>{},set:()=>true});
   node.toDataURL=()=>'';node.toBlob=callback=>callbacks.push(callback);
  }
  return node;
 };
 globalThis.document=document;globalThis.window=new EventTarget();
 globalThis.getComputedStyle=()=>({getPropertyValue:()=>''});
 globalThis.Image=class{decode(){return Promise.resolve();}};
 window.addEventListener('hp-photo-shot',event=>shots.push(event.detail));
 const {createPhotoMode}=await import('../../js/ui/photo4.js');
 const ctx={camera:new THREE.PerspectiveCamera(),renderer:{domElement:{width:64,height:36}},pState:{pos:{x:7,y:2,z:9}},surfaceY:()=>2,quest3Content:{},v2:{getEnabled:()=>enabled}};
 const mode=createPhotoMode({ctx,entitlements:()=>[],lang:()=> 'vi'});
 const click=async()=>{const shutter=document.body.descendants().find(n=>n.classList?.contains('a4-shutter'));assert.ok(shutter);await shutter.onclick();emit('rendered');};
 try {
  mode.show({tags:['tour'],landmarkId:'opera'});await click();
  ctx.pState.pos.x=100;
  await callbacks.shift()(png);
  assert.equal(shots.length,enabled?1:0);
  if(enabled){assert.equal(shots[0].blob,png);assert.equal(shots[0].blob.type,'image/png');assert.deepEqual([shots[0].x,shots[0].z],[7,9]);assert.deepEqual(shots[0].tags,['tour']);assert.equal(shots[0].landmarkId,'opera');assert.ok(Object.isFrozen(shots[0]));assert.ok(Object.isFrozen(shots[0].tags));assert.match(shots[0].shotId,/^[0-9a-f-]{36}$/);assert.ok(Number.isSafeInteger(shots[0].atMs));}
  await click();await callbacks.shift()(null);assert.equal(shots.length,enabled?1:0);
  await click();mode.hide();await callbacks.shift()(png);assert.equal(shots.length,enabled?1:0);
 }finally{mode.destroy();}
});
