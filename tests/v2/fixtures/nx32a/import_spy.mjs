import '../../../net/register.mjs';
import assert from 'node:assert/strict';
const THREE=await import('three');

let activity=0;
const hit=()=>{activity++;throw Error('unexpected import activity');};
const originals=new Map();
for(const key of ['document','window','localStorage','sessionStorage','navigator','location','game','__hp']){
  originals.set(key,Object.getOwnPropertyDescriptor(globalThis,key));
  Object.defineProperty(globalThis,key,{configurable:true,get:hit});
}
const functions=new Map();
for(const key of ['fetch','addEventListener','removeEventListener','requestAnimationFrame','setTimeout','setInterval']){
  functions.set(key,Object.getOwnPropertyDescriptor(globalThis,key));
  Object.defineProperty(globalThis,key,{configurable:true,writable:true,value:hit});
}
const add=THREE.Object3D.prototype.add,random=Math.random,listen=EventTarget.prototype.addEventListener;
THREE.Object3D.prototype.add=hit;Math.random=hit;EventTarget.prototype.addEventListener=hit;
try{
  const api=await import('../../../../js/v2/shop_cart_meshes.js');
  assert.equal(typeof api.createShopCart,'function');assert.equal(api.SHOP_CART_VIEW_VERSION,1);assert.equal(activity,0);
}finally{
  THREE.Object3D.prototype.add=add;Math.random=random;EventTarget.prototype.addEventListener=listen;
  for(const [key,descriptor]of [...originals,...functions]){
    if(descriptor)Object.defineProperty(globalThis,key,descriptor);else delete globalThis[key];
  }
}
console.log(`NX32A_IMPORT_ACTIVITY=${activity}`);
