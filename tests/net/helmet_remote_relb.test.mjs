import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {shippedActor,shippedActorSpec} from './helmet_relb_fixture.mjs';
import {envSkip,gitHas} from '../helpers/env_gate.mjs';
import {configureN1Assets} from '../../js/n1_assets.js';
import {createRemoteAvatars} from '../../js/net/remote_avatars.js';
import {MODE} from '../../js/shared/constants.js';
import {SEAT_POS} from '../../js/vehseats.js';

test('local motorcycle passenger root is seat minus .86 and N1 uses the ride hip offset',{skip:envSkip('RELB shipped actor',{missing:gitHas(shippedActorSpec)?[]:[shippedActorSpec],owner:'RELB',hint:'restore the pinned assets-storage object for the shipped actor'})},async t=>{
  const original=GLTFLoader.prototype.loadAsync;
  GLTFLoader.prototype.loadAsync=async()=>({scene:(await shippedActor()).actor,animations:[]});t.after(()=>GLTFLoader.prototype.loadAsync=original);
  configureN1Assets({male:'relb-remote',female:'relb-remote-f'},s=>s,s=>s);
  const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(60,1,.1,500);camera.position.set(0,4,8);camera.lookAt(0,2,0);camera.updateMatrixWorld();
  const remote=createRemoteAvatars({scene,camera,tier:2});t.after(()=>remote.dispose());
  remote.setLocalCarrier({kind:'motorbike',x:0,y:2,z:0,yaw:0});
  remote.enter(1,{x:0,y:2,z:0,yaw:0,spd:0,state:MODE.PILLION},null,1000);
  remote.frame(1/60,1120,camera.position);await new Promise(r=>setTimeout(r,80));
  for(let i=0;i<8;i++)remote.frame(1/60,1140+i*17,camera.position);
  const body=scene.getObjectByName('humanoid'),rig=body?.parent;assert.ok(rig);
  assert.ok(Math.abs(rig.position.y-(2+SEAT_POS.motorbike.seats[0][1]-.86))<1e-6,`root ${rig.position.y}`);
  rig.updateMatrixWorld(true);const hip=rig.getObjectByName('N1_male').getObjectByName('Hips').getWorldPosition(new THREE.Vector3());
  assert.ok(Math.abs(rig.worldToLocal(hip).y-.86)<1e-6,'ride hip local .86, rather than sit .37');
});
