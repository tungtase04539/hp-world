import test from 'node:test';
import assert from 'node:assert/strict';
import { waitForIdle, freezePose, gameIdleState, initCaptureClock, waitForVisibleSigns } from '../tools/qa/gfx/x0dfu_state.mjs';
import { PerspectiveCamera, Vector3, Group } from 'three';
import { runInNewContext } from 'node:vm';

test('capture clock keeps the provider clock monotonic while freezing wall/game time', () => {
  let at=123;const native=()=>at;
  const context={performance:{now:native},Date:{now:()=>-1},Math:{imul:Math.imul},localStorage:{setItem(){}}};
  runInNewContext(`(${initCaptureClock.toString()})()`,context);
  assert.equal(context.performance.now,native);
  assert.equal(context.__x0dVisual.nativeNow(),123);at=456;
  assert.equal(context.performance.now(),456);assert.equal(context.__x0dVisual.nativeNow(),456);
  assert.equal(context.Date.now(),1791169200000);
  const first=context.Math.random();assert.ok(first>=0&&first<1);assert.notEqual(context.Math.random(),first);
});

test('game idle samples real API shapes: atlas.stats object, horizon.stats function and landmark fades', async () => {
  const h={timing:{warm:true},scene:new Group(),world:{lmProc:{pending:0,built:{opera:{}}},shopSignAtlas:{stats:{pending:0}}},
    renderer:{info:{programs:[],memory:{textures:0,geometries:0}}},horizonCity:{stats:()=>({pending:0})},assetFetchLog:()=>[]};
  assert.equal((await gameIdleState(h,()=>false)).ready,true);
  h.world.lmProc.pending=1;assert.equal((await gameIdleState(h,()=>false)).ready,false);h.world.lmProc.pending=0;
  h.scene.userData.lmOriginalMaterial={};assert.equal((await gameIdleState(h,()=>false)).ready,false);delete h.scene.userData.lmOriginalMaterial;
  assert.equal((await gameIdleState(h,()=>true)).ready,false);
  h.world.shopSignAtlas.stats.pending=1;assert.equal((await gameIdleState(h,()=>false)).ready,false);
  Object.assign(h.world.shopSignAtlas.stats,{pending:0,required:10,resident:4});assert.equal((await gameIdleState(h,()=>false)).ready,false,'no in-flight job does not mean all boards are resident');
  Object.assign(h.world.shopSignAtlas.stats,{pending:1,resident:10});assert.equal((await gameIdleState(h,()=>false)).ready,true,'only clipped prefetch remains');
});

test('post pairs await all visible sign uploads and the fade, even between empty job batches', async () => {
  let at=0;const stats={pending:0,required:10,resident:4};
  const state=await waitForVisibleSigns({world:{shopSignAtlas:{stats}}},{now:()=>at,pause:async ms=>{at+=ms;if(at>=1000)stats.resident=10;},timeoutMs:5000});
  assert.equal(state.resident,10);assert.ok(at>=2400,'three stable samples plus the 400ms fade wait');
});

test('idle requires warm/provider readiness plus stable samples and has a bounded failure', async () => {
  let at=0,i=0;
  const samples=[{ready:false,pending:2},{ready:false,pending:1},{ready:true,programs:1},{ready:true,programs:2}];
  const read=async()=>samples[Math.min(i++,samples.length-1)],pause=async ms=>{at+=ms;};
  const s=await waitForIdle(read,{now:()=>at,pause,intervalMs:10,timeoutMs:100});
  assert.deepEqual(s,{ready:true,programs:2});assert.equal(at,50);
  await assert.rejects(waitForIdle(async()=>({ready:false,pending:1}),{now:()=>at,pause,intervalMs:10,timeoutMs:30}),/Asset-idle deadline.*pending/);
});
test('a frozen capture restores camera and player on every frame, with a disposer', () => {
  const camera=new PerspectiveCamera();camera.position.set(1,2,3);camera.lookAt(8,2,3);
  const q=camera.quaternion.clone(),pos=new Vector3(4,5,6),group=new Group();let callback,disposed=false;
  const h={camera,pState:{pos,vy:0},player:{group},hooks:{on:(_name,fn)=>{callback=fn;return ()=>{disposed=true;};}}};
  const release=freezePose(h);
  camera.position.set(99,99,99);camera.quaternion.identity();pos.set(0,0,0);h.pState.vy=-4;callback();
  assert.deepEqual(camera.position.toArray(),[1,2,3]);assert.deepEqual(camera.quaternion.toArray(),q.toArray());
  assert.deepEqual(pos.toArray(),[4,5,6]);assert.deepEqual(group.position,pos);assert.equal(h.pState.vy,0);
  release();assert.equal(disposed,true);
});
