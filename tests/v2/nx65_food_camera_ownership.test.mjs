import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from 'three';
import { createFoodPresentation } from '../../js/jobs4/food/presentation.js';
import { stationCamera } from '../../js/jobs4/food/camera.js';
import { foodLayout } from '../../js/jobs4/food/hud.js';
import { foodEnvironment } from './fixtures/nx65/environment.mjs';

const look=JSON.parse(fs.readFileSync(new URL('../../content/v2/jobs_food_look.json',import.meta.url)));
const model=(overrides={})=>({jobId:'banh_da_cua',stationId:'noi_rieu',orderId:'o1',cueId:'c1',stageId:'noi_tang',quality:1.12,remainingMs:61000,
  gauges:[],controls:[{id:'work',kind:'work',label:'Giữ để vớt',enabled:true}],detail:{noi_rieu:{state:'cooking'}},
  accessibility:{leftHanded:false,tapToHold:false,reducedMotion:false},...overrides});
const snapshot=c=>({position:c.position.toArray(),quaternion:c.quaternion.toArray(),fov:c.fov,aspect:c.aspect,view:c.view?{...c.view}:null,up:c.up.toArray(),zoom:c.zoom});
const pose=c=>({position:c.position.toArray(),quaternion:c.quaternion.toArray()});
function setup(t,{width=390,height=844,reducedMotion=false,initialView,station=true,update=true}={}){
  const e=foodEnvironment(width,height);
  if(initialView!==undefined){e.camera.view=initialView?{...initialView}:null;e.camera.updateProjectionMatrix();}
  const before=snapshot(e.camera),p=createFoodPresentation({...e,look,profile:'T1'});
  assert.equal(p.ok,true);
  t.after(()=>{p.dispose();e.cleanup();assert.equal(e.counts.listeners,0);});
  p.setState(model({accessibility:{reducedMotion}}));
  if(station)assert.equal(p.setStation('noi_rieu',{x:2,y:0,z:4,yaw:0}).ok,true);
  if(update)p.update(1000);
  return {...e,p,before};
}
function methods(t,object,names){
  const counts=Object.fromEntries(names.map(n=>[n,0]));
  for(const name of names){const original=object[name];object[name]=function(...args){counts[name]++;return original.apply(this,args);};t.after(()=>{object[name]=original;});}
  return counts;
}
function writes(t,object,keys){
  const counter={count:0,reset(){this.count=0;}};
  for(const key of keys){const descriptor=Object.getOwnPropertyDescriptor(object,key);assert.ok(descriptor?.configurable&&'value' in descriptor,key);let value=object[key];
    Object.defineProperty(object,key,{configurable:true,enumerable:descriptor.enumerable,get:()=>value,set:v=>{counter.count++;value=v;}});
    t.after(()=>Object.defineProperty(object,key,{...descriptor,value}));
  }
  return counter;
}
const settle=e=>{e.setTime(1300);e.p.update(1300);};
function external(c){
  c.position.set(17,23,31);c.quaternion.setFromEuler(new THREE.Euler(.2,.4,-.3));c.fov=67;
  c.setViewOffset(1920,1080,73,41,901,607);c.aspect=1.73;c.updateProjectionMatrix();c.updateMatrixWorld();
}

test('NX65 regression: dispose preserves a newer camera owner including every view-offset field',t=>{
  const e=setup(t);settle(e);external(e.camera);const replacement=snapshot(e.camera);
  e.p.dispose();
  assert.deepEqual(snapshot(e.camera),replacement,'newer camera owner survives dispose exactly');
});

test('NX65 external pose, fov and view survive cooking updates, replans and dispose',t=>{
  const e=setup(t);external(e.camera);const replacement=snapshot(e.camera);
  e.p.update(1100);e.p.setState(model({accessibility:{leftHanded:true,reducedMotion:true}}));
  e.p.setStation('pha_phin',{x:3,z:5});e.p.update(2000);e.p.dispose();
  assert.deepEqual(snapshot(e.camera),replacement);
});

for(const component of ['position','quaternion'])test(`NX65 changing only ${component} suspends the coherent pose`,t=>{
  const e=setup(t);
  if(component==='position')e.camera.position.x+=3;else e.camera.quaternion.setFromEuler(new THREE.Euler(.1,.2,.3));
  const replacement=pose(e.camera),positionWrites=writes(t,e.camera.position,['x','y','z']),rotationWrites=writes(t,e.camera.quaternion,['_x','_y','_z','_w']);
  e.p.update(1150);e.p.update(1400);e.p.dispose();
  assert.deepEqual(pose(e.camera),replacement);assert.equal(positionWrites.count+rotationWrites.count,0);
  assert.equal(e.camera.view,e.before.view);assert.equal(e.camera.fov,e.before.fov);
});

for(const field of ['enabled','fullWidth','fullHeight','offsetX','offsetY','width','height'])test(`NX65 in-place view takeover by ${field} suspends the whole view`,t=>{
  const e=setup(t);settle(e);e.camera.view[field]=field==='enabled'?false:e.camera.view[field]+7;
  const replacement={...e.camera.view},aspect=e.camera.aspect;e.p.update(1400);e.p.dispose();
  assert.deepEqual(e.camera.view,replacement);assert.equal(e.camera.aspect,aspect);assert.equal(e.camera.fov,e.before.fov);assert.deepEqual(pose(e.camera),{position:e.before.position,quaternion:e.before.quaternion});
});

test('NX65 partial or null external views stay intact through update and disposal',t=>{
  for(const replacement of [{enabled:true,offsetX:91},null]){
    const e=setup(t);e.camera.view=replacement;const projection=methods(t,e.camera,['setViewOffset','updateProjectionMatrix']);
    e.p.update(1400);assert.equal(e.camera.view,replacement);assert.equal(projection.setViewOffset,0);
    e.p.dispose();assert.equal(e.camera.view,replacement);
  }
});

test('NX65 fov ownership is independent of view and pose',t=>{
  const e=setup(t);e.camera.fov=71;e.p.update(1150);settle(e);e.p.dispose();
  assert.equal(e.camera.fov,71);assert.equal(e.camera.view,null);assert.equal(e.camera.aspect,e.before.aspect);
  assert.deepEqual(pose(e.camera),{position:e.before.position,quaternion:e.before.quaternion});
});

for(const initialView of [null,{enabled:false,fullWidth:1200,fullHeight:800,offsetX:13,offsetY:17,width:700,height:500},
  {enabled:true,fullWidth:1200,fullHeight:800,offsetX:13,offsetY:17,width:700,height:500}])test(`NX65 tray save/restore resumes view ownership and restores ${initialView===null?'null':initialView.enabled?'enabled':'disabled'} original`,t=>{
  const e=setup(t,{initialView});settle(e);const saved={...e.camera.view};
  e.camera.setViewOffset(390,844,0,-260,390,844);const tray={...e.camera.view};
  e.p.update(1400);assert.deepEqual(e.camera.view,tray);
  e.camera.setViewOffset(saved.fullWidth,saved.fullHeight,saved.offsetX,saved.offsetY,saved.width,saved.height);
  e.p.update(1500);e.p.dispose();assert.deepEqual(e.camera.view,initialView);assert.equal(e.camera.aspect,e.before.aspect);
});

test('NX65 pose and fov resume by current value after a temporary mismatch',t=>{
  const e=setup(t),saved=pose(e.camera),fov=e.camera.fov;
  e.camera.position.x+=10;e.camera.fov=73;e.p.update(1050);
  e.camera.position.fromArray(saved.position);e.camera.quaternion.fromArray(saved.quaternion);e.camera.fov=fov;
  e.p.update(1150);assert.notDeepEqual(pose(e.camera),saved);settle(e);e.p.dispose();assert.deepEqual(snapshot(e.camera),e.before);
});

test('NX65 suspended view fits the newest layout when its saved value returns',t=>{
  const e=setup(t),saved={...e.camera.view};e.camera.setViewOffset(390,844,0,-200,390,844);const tray={...e.camera.view};
  e.root.getBoundingClientRect=()=>({left:0,top:0,width:844,height:390,right:844,bottom:390});e.win.dispatchEvent(new Event('resize'));
  e.p.update(1100);assert.deepEqual(e.camera.view,tray);
  e.camera.setViewOffset(saved.fullWidth,saved.fullHeight,saved.offsetX,saved.offsetY,saved.width,saved.height);e.p.update(1150);
  assert.equal(e.camera.view.fullWidth,e.p.layout.work.w);assert.equal(e.camera.view.width,844);e.p.dispose();assert.equal(e.camera.view,null);
});

test('NX65 per-update external pose writer gets zero food pose writes or restore',t=>{
  const e=setup(t),positionWrites=writes(t,e.camera.position,['x','y','z']),rotationWrites=writes(t,e.camera.quaternion,['_x','_y','_z','_w']);
  let last;
  for(let i=1;i<=10;i++){
    e.camera.position.set(20+i,30+i,40+i);e.camera.lookAt(0,1,0);last=pose(e.camera);positionWrites.reset();rotationWrites.reset();
    e.setTime(1000+i*1000);e.p.setState(model());e.p.update(e.clock.now());
    assert.deepEqual(pose(e.camera),last);assert.equal(positionWrites.count+rotationWrites.count,0,`update ${i} never fights host pose`);
  }
  positionWrites.reset();rotationWrites.reset();e.p.dispose();assert.equal(positionWrites.count+rotationWrites.count,0);assert.deepEqual(pose(e.camera),last);
  assert.equal(e.camera.fov,e.before.fov);assert.equal(e.camera.view,e.before.view);assert.equal(e.camera.aspect,e.before.aspect);
});

test('NX65 originals are captured at each first write, with zero writes before a station update',t=>{
  const e=setup(t,{station:false,update:false}),world=methods(t,e.camera,['updateMatrixWorld','updateProjectionMatrix','setViewOffset']);
  const a=writes(t,e.camera.position,['x','y','z']),b=writes(t,e.camera.quaternion,['_x','_y','_z','_w']),c=writes(t,e.camera,['fov','aspect','view','zoom']),d=writes(t,e.camera.up,['x','y','z']);
  e.p.update(1000);e.p.dispose();e.p.dispose();assert.equal(a.count+b.count+c.count+d.count,0);assert.deepEqual(Object.values(world),[0,0,0]);
  const lazy=setup(t,{update:false});external(lazy.camera);const original=snapshot(lazy.camera);lazy.p.update(1000);lazy.p.update(1300);lazy.p.dispose();assert.deepEqual(snapshot(lazy.camera),original);
});

test('NX65 planning a station without updating leaves every camera unit untouched on dispose',t=>{
  const e=setup(t,{update:false}),position=writes(t,e.camera.position,['x','y','z']),rotation=writes(t,e.camera.quaternion,['_x','_y','_z','_w']),projection=writes(t,e.camera,['fov','view','aspect','zoom']);
  const calls=methods(t,e.camera,['updateMatrixWorld','updateProjectionMatrix']);e.p.dispose();assert.equal(position.count+rotation.count+projection.count,0);assert.deepEqual(calls,{updateMatrixWorld:0,updateProjectionMatrix:0});
});

test('NX65 up and zoom are never written, even when changed by the host',t=>{
  const e=setup(t,{update:false});e.camera.up.set(0,0,1);e.camera.zoom=1.7;
  const up=writes(t,e.camera.up,['x','y','z']),zoom=writes(t,e.camera,['zoom']);
  e.p.update(1000);e.p.update(1300);e.p.dispose();assert.equal(up.count+zoom.count,0);assert.deepEqual(e.camera.up.toArray(),[0,0,1]);assert.equal(e.camera.zoom,1.7);
});

test('NX65 identical external values remain owned and disposal is idempotent',t=>{
  const e=setup(t);settle(e);const saved=snapshot(e.camera);
  e.camera.position.fromArray(saved.position);e.camera.quaternion.fromArray(saved.quaternion);e.camera.fov=saved.fov;e.camera.view={...saved.view};
  const projection=methods(t,e.camera,['updateProjectionMatrix','updateMatrixWorld']);e.p.dispose();assert.deepEqual(snapshot(e.camera),e.before);
  assert.deepEqual(projection,{updateProjectionMatrix:1,updateMatrixWorld:1});e.p.dispose();e.p.update(5000);assert.deepEqual(projection,{updateProjectionMatrix:1,updateMatrixWorld:1});
});

test('NX65 fully suspended dispose performs no projection or world update',t=>{
  const e=setup(t);external(e.camera);const calls=methods(t,e.camera,['updateProjectionMatrix','updateMatrixWorld']);e.p.dispose();assert.deepEqual(calls,{updateProjectionMatrix:0,updateMatrixWorld:0});
});

test('NX65 settling leaves ten stable updates with zero fit, projection, world or lookAt calls',t=>{
  const e=setup(t);settle(e);const calls=methods(t,e.camera,['setViewOffset','updateProjectionMatrix','updateMatrixWorld']),rotation=methods(t,THREE.Matrix4.prototype,['lookAt']);
  const vectors=methods(t,THREE.Vector3.prototype,['fromArray']),quaternions=methods(t,THREE.Quaternion.prototype,['setFromRotationMatrix']),position=methods(t,e.camera.position,['clone']),quaternion=methods(t,e.camera.quaternion,['clone']);
  for(let i=0;i<10;i++){e.p.setState(model());e.p.update(1400+i*10);}
  assert.deepEqual(calls,{setViewOffset:0,updateProjectionMatrix:0,updateMatrixWorld:0});assert.equal(rotation.lookAt,0);
  assert.deepEqual(vectors,{fromArray:0});assert.deepEqual(quaternions,{setFromRotationMatrix:0});assert.equal(position.clone+quaternion.clone,0);
});

test('NX65 aspect-only resize refits once and remembers the latest external aspect',t=>{
  const e=setup(t);settle(e);const calls=methods(t,e.camera,['setViewOffset','updateProjectionMatrix','updateMatrixWorld']);
  e.camera.aspect=1.8;e.p.update(1400);for(let i=0;i<10;i++)e.p.update(1401+i);
  assert.deepEqual(calls,{setViewOffset:1,updateProjectionMatrix:1,updateMatrixWorld:0});
  e.camera.aspect=1.9;e.p.update(1500);assert.equal(calls.setViewOffset,2);e.p.dispose();assert.equal(e.camera.aspect,1.9);assert.equal(e.camera.view,null);
});

test('NX65 aspect-only write immediately before dispose survives',t=>{
  const e=setup(t);settle(e);e.camera.aspect=2.25;e.p.dispose();assert.equal(e.camera.aspect,2.25);assert.equal(e.camera.view,null);
});

test('NX65 aspect refit changes only owned projection units',t=>{
  const e=setup(t);settle(e);e.camera.fov=69;e.camera.position.x+=6;const last=pose(e.camera);e.camera.aspect=1.6;e.p.update(1400);
  assert.equal(e.camera.fov,69);assert.deepEqual(pose(e.camera),last);assert.equal(e.camera.aspect,e.p.layout.work.w/e.p.layout.work.h);e.p.dispose();assert.equal(e.camera.aspect,1.6);assert.equal(e.camera.fov,69);
});

test('NX65 numeric layout key detects replacements between updates and skips equal replacements',t=>{
  const e=setup(t,{width:1280,height:720});settle(e);const calls=methods(t,e.camera,['setViewOffset']);const first=e.p.layout;
  e.p.setState(model());assert.notEqual(e.p.layout,first);e.p.update(1400);assert.equal(calls.setViewOffset,0);
  e.root.getBoundingClientRect=()=>({left:0,top:0,width:844,height:390,right:844,bottom:390});e.win.dispatchEvent(new Event('resize'));
  const changed=e.p.layout;assert.equal(changed.work.w,544);e.setTime(1500);e.p.update(1500);e.p.update(1800);
  assert.equal(calls.setViewOffset,1);assert.equal(e.camera.view.fullWidth,changed.work.w);assert.equal(e.camera.view.height,390);
  const expected=stationCamera({station:look.stations.noi_rieu,anchor:{x:2,y:0,z:4,yaw:0},aspect:changed.work.w/changed.work.h});
  assert.deepEqual(e.camera.position.toArray(),expected.position);
  // A job switch with the same numeric work rectangle also skips refitting.
  e.p.setState(model({jobId:'banh_mi_que'}));e.setTime(1900);e.p.update(1900);assert.equal(calls.setViewOffset,1);
});

test('NX65 height-only host resize updates the work rectangle and refits the camera without window.resize',t=>{
  const e=setup(t,{width:1280,height:720});settle(e);const calls=methods(t,e.camera,['setViewOffset']),work={...e.p.layout.work};
  // NXPc requires height-only changes to update the HUD as well as the frustum.
  e.root.getBoundingClientRect=()=>({left:0,top:0,width:1280,height:740,right:1280,bottom:740});e.setTime(1400);e.p.update(1400);
  const expected=foodLayout({width:1280,height:740,jobId:'banh_da_cua',look});
  assert.deepEqual(e.p.layout,expected);assert.notDeepEqual(e.p.layout.work,work);assert.equal(calls.setViewOffset,1);
  assert.deepEqual(e.camera.view,{enabled:true,fullWidth:expected.work.w,fullHeight:expected.work.h,
    offsetX:-expected.work.x,offsetY:-expected.work.y,width:1280,height:740});
  e.setTime(1700);e.p.update(1700);
  const plan=stationCamera({station:look.stations.noi_rieu,anchor:{x:2,y:0,z:4,yaw:0},aspect:expected.work.w/expected.work.h});
  assert.deepEqual(e.camera.position.toArray(),plan.position);assert.equal(e.camera.fov,plan.fit.fovV);assert.equal(calls.setViewOffset,1);
});

test('NX65 root bounds changes refit even if sub-tolerance resizing keeps the same work rectangle',t=>{
  const e=setup(t,{width:1280,height:720});settle(e);const calls=methods(t,e.camera,['setViewOffset']),layout=e.p.layout,work={...layout.work};
  // Within NXPc's existing 0.1 px HUD tolerance, only the render bounds change.
  e.root.getBoundingClientRect=()=>({left:0,top:0,width:1280,height:720.0625,right:1280,bottom:720.0625});e.p.update(1400);
  assert.strictEqual(e.p.layout,layout);assert.deepEqual(e.p.layout.work,work);assert.equal(calls.setViewOffset,1);
  assert.equal(e.camera.view.height,720.0625);assert.equal(e.camera.view.fullHeight,work.h);
  for(let i=0;i<10;i++)e.p.update(1401+i);
  assert.equal(calls.setViewOffset,1);
});

test('NX65 D5 fit and asymmetric T-WORK projection survive station and accessibility changes',t=>{
  for(const [width,height] of [[390,844],[844,390],[1280,720]]){
    const e=setup(t,{width,height,reducedMotion:true});
    for(const [id,jobId] of [['noi_rieu','banh_da_cua'],['pha_phin','ca_phe'],['rot_tra','tra_da']])for(const leftHanded of [false,true]){
      e.p.setState(model({jobId,stationId:id,accessibility:{leftHanded,reducedMotion:true}}));const anchor={x:7,y:2,z:-3,yaw:Math.PI/2};
      e.p.setStation(id,anchor);e.p.update(1500);const work=e.p.layout.work,plan=stationCamera({station:look.stations[id],anchor,aspect:work.w/work.h,reducedMotion:true});
      assert.deepEqual(e.camera.position.toArray(),plan.position);assert.equal(e.camera.fov,plan.fit.fovV);
      for(const x of [-1,1])for(const z of [-1,1]){
        const point=new THREE.Vector3(x*look.stations[id].workRect[0]/2,look.stations[id].surfaceH,z*look.stations[id].workRect[1]/2).applyAxisAngle(new THREE.Vector3(0,1,0),anchor.yaw).add(new THREE.Vector3(anchor.x,anchor.y,anchor.z)).project(e.camera);
        const px=(point.x+1)*width/2,py=(1-point.y)*height/2;assert.ok(px>=work.x&&px<=work.x+work.w&&py>=work.y&&py<=work.y+work.h,`${id} work fit`);
      }
    }
  }
});

test('NX65 normal transition preserves bezier inversion and zero-duration replanning',t=>{
  const e=setup(t);const start=new THREE.Vector3().fromArray(e.before.position),end=stationCamera({station:look.stations.noi_rieu,anchor:{x:2,z:4},aspect:e.p.layout.work.w/e.p.layout.work.h}).position;
  assert.deepEqual(e.camera.position.toArray(),e.before.position);e.p.update(1150);
  // Independently solve the specified bezier x with Newton iteration.
  let u=.5;for(let i=0;i<20;i++){const x=1.35*u-2.1*u*u+1.75*u*u*u,dx=1.35-4.2*u+5.25*u*u;u-=(x-.5)/dx;}
  const eased=3*u*u-2*u*u*u,expected=start.lerp(new THREE.Vector3().fromArray(end),eased);assert.ok(e.camera.position.distanceTo(expected)<.003);
  settle(e);assert.deepEqual(e.camera.position.toArray(),end);
  e.setTime(1400);e.p.setState(model({accessibility:{leftHanded:true,reducedMotion:true}}));e.p.setStation('pha_phin');e.p.update(1400);
  const instant=stationCamera({station:look.stations.pha_phin,aspect:e.p.layout.work.w/e.p.layout.work.h,reducedMotion:true});assert.deepEqual(e.camera.position.toArray(),instant.position);
});

test('NX65 invalid and non-monotone update times do not touch camera or settle early',t=>{
  const e=setup(t),first=snapshot(e.camera),calls=methods(t,e.camera,['setViewOffset','updateProjectionMatrix','updateMatrixWorld']);
  for(const time of [NaN,Infinity,-Infinity,999])e.p.update(time);assert.deepEqual(snapshot(e.camera),first);assert.deepEqual(calls,{setViewOffset:0,updateProjectionMatrix:0,updateMatrixWorld:0});
  e.p.update(1150);assert.notDeepEqual(pose(e.camera),{position:first.position,quaternion:first.quaternion});settle(e);
});

test('NX65 owned food resources and listeners dispose exactly once',t=>{
  const e=setup(t),seen=new Set();let disposals=0;
  e.p.addServing('banh_da_cua','on');e.p.object.traverse(o=>{for(const resource of [o.geometry,o.material])if(resource&&!seen.has(resource)){seen.add(resource);resource.addEventListener('dispose',()=>disposals++);}});
  assert.ok(seen.size>0);e.p.dispose();assert.equal(disposals,seen.size);e.p.dispose();assert.equal(disposals,seen.size);assert.equal(e.scene.children.length,0);assert.equal(e.counts.listeners,1);
});
