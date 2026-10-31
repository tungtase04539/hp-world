import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
await import('./net/register.mjs');
const T=await import('three');
const {FISHING_SPOTS}=await import('../js/shared/fish_spots.js');
const {autoRegisterInstances,updateInstanceCull}=await import('../js/instcull.js');

test('F17 remote casts retain their cap and live matrices through the static world culler',async()=>{
 const scene=new T.Scene(),group=new T.Group();scene.add(group);
 const game={scene,tier:3,world:{},surfaceY:()=>2,player:{group,setHold(){},palmWorld:(side,out)=>out.set(0,2,0)}};
 // Exercise the same old remote renderer when run against the supplied J12a tree.
 const url=new URL('../js/hobby/fish_remote.js',import.meta.url);
 const remote=fs.existsSync(url)?(await import(url.href)).createFishRemote(game):(await import('../js/hobby/fish_mesh.js')).createFishMeshes(game);
 const clock=Object.getOwnPropertyDescriptor(globalThis,'performance');
 try{
  const rows=FISHING_SPOTS.filter(s=>s.zone==='core').slice(0,10).map(s=>({spot_id:s.id,bite_at:new Date(4000).toISOString(),expires_at:new Date(6800).toISOString()}));
  remote.setRemote(rows);const root=scene.getObjectByName('hobby_fish_remote'),rods=root.children[0],floats=root.children[1];
  assert.equal(rods.count,8);assert.equal(floats.count,8);const matrices=rods.instanceMatrix.array.slice();
  Object.defineProperty(globalThis,'performance',{configurable:true,value:{now:()=>10000}});
  autoRegisterInstances(scene);updateInstanceCull(100000,100000);
  assert.equal(rods.count,8,'static culling must not overwrite dynamic cast counts');assert.equal(floats.count,8);assert.deepEqual(rods.instanceMatrix.array,matrices);
  remote.setRemote(rows.slice(1));assert.equal(rods.count,8);assert.notDeepEqual(rods.instanceMatrix.array,matrices,'the next poll must update live positions');
 }finally{Object.defineProperty(globalThis,'performance',clock);remote.destroy();}
});
