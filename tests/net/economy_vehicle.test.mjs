import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {createVehicles,setVehicleEnv} from '../../js/vehicles.js';
import {SPEED} from '../../js/shared/constants.js';
test('all cosmetic tiers preserve XE2 acceleration, braking, steering and maximum speed',()=>{
  setVehicleEnv({wet:0,probe:{at:()=>({kind:'road',top:0,cls:'r',d:0}),pothole:()=>0,potholesNear:()=>0}});
  for(const type of ['motorbike','car']){
    const world=createVehicles(new THREE.Scene(),()=>2,()=>-2,[],null);
    const v=world.spawn(type,0,0);
    const physics=()=>[v.speed,v.accel,v.brake,v.rev,v.wb,v.steer,v.yawCap,v.r];
    const before=physics();
    for(let tier=0;tier<4;tier++){
      world.cosmetic(v,tier);assert.deepEqual(physics(),before);
      v.vel=0;
      for(let i=0;i<1200;i++)world.update(v,1/60,1,0,i/60);
      assert.ok(v.vel>before[0]*.99 && v.vel<=SPEED[type==='motorbike'?'moto':type]+1e-9);
    }
    v.mounted=true;assert.equal(world.remove(v),false);
    v.mounted=false;assert.equal(world.remove(v),true);assert.ok(!world.vehicles.includes(v));
    if(type==='car')for(let i=0;i<30;i++){const next=world.spawn(type,0,0);assert.ok(next.carSlot>=0);world.remove(next);}
  }
});

test('procedural scooter tier paint is isolated, repeatable and retains the kit material',()=>{
  const world=createVehicles(new THREE.Scene(),()=>2,()=>-2,[],null);
  const a=world.spawn('motorbike',0,0), b=world.spawn('motorbike',5,0);
  const mesh=v=>v.mesh.getObjectByName('player_motorbike');
  const baseline=Array.from(mesh(b).geometry.getAttribute('color').array);
  const material=mesh(a).material;
  world.cosmetic(a,3);
  const painted=Array.from(mesh(a).geometry.getAttribute('color').array);
  assert.notDeepEqual(painted,baseline);
  assert.deepEqual(Array.from(mesh(b).geometry.getAttribute('color').array),baseline);
  world.cosmetic(a,0);world.cosmetic(a,3);
  assert.deepEqual(Array.from(mesh(a).geometry.getAttribute('color').array),painted);
  assert.equal(mesh(a).material,material);
  let disposed=false;mesh(a).geometry.addEventListener('dispose',()=>{disposed=true;});
  world.remove(a);assert.equal(disposed,true);world.remove(b);
});
