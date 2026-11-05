import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {shippedActor,shippedActorSpec} from './helmet_relb_fixture.mjs';
import {envSkip,gitHas} from '../helpers/env_gate.mjs';
import {makeHumanoid} from '../../js/character.js';
import {makeN1Player} from '../../js/n1_character.js';
import {configureN1Assets} from '../../js/n1_assets.js';

test('procedural ride reuses one helmet state and only dispatches semantic changes',()=>{
  const rig=makeHumanoid(),set=rig.setHelmetState,states=[];
  rig.setHelmetState=function(state,...rest){states.push(state);return set.call(this,state,...rest);};
  for(let i=0;i<20;i++)rig.ride(true,{type:'bike',steer:i/100});
  assert.equal(states.length,1);
  const state=states[0];rig.ride(true,{type:'bike',passenger:true});rig.ride(true,{type:'bike',passenger:true,indoors:true});rig.ride(false);
  assert.equal(states.length,4);assert.ok(states.every(s=>s===state));rig.disposeHelmet();
});

test('N1 stable ride/tick does not resubmit helmet state; profile and fallback still update',{skip:envSkip('RELB shipped actor',{missing:gitHas(shippedActorSpec)?[]:[shippedActorSpec],owner:'RELB',hint:'restore the pinned assets-storage object for the shipped actor'})},async t=>{
  const original=GLTFLoader.prototype.loadAsync;
  GLTFLoader.prototype.loadAsync=async()=>({scene:(await shippedActor()).actor,animations:[]});
  t.after(()=>GLTFLoader.prototype.loadAsync=original);
  configureN1Assets({male:'relb-male',female:'relb-female'},s=>s,s=>s);
  let reads=0;const profile={get equipped(){reads++;return {helmet:'mu-co-ban'};}};
  const rig=makeN1Player();t.after(()=>rig.disposeN1());await rig.ready;
  rig.setHelmetProfile(profile);rig.ride(true,{type:'bike'});const before=reads;
  for(let i=0;i<60;i++){rig.ride(true,{type:'bike',steer:i/100});rig.tickN1(1/60);}
  assert.equal(reads,before,'unchanged N1 state does no helmet work');
  rig.ride(true,{type:'bike',indoors:true});assert.equal(rig.helmetStatus().on,false);
  rig.ride(true,{type:'bike'});rig.useN1Fallback();rig.tickN1(1/60);assert.equal(rig.helmetStatus().on,true);
});

test('pending N1 uses oldRide hip height .86 and keeps the same helmet state between ticks',async t=>{
  const original=GLTFLoader.prototype.loadAsync;
  GLTFLoader.prototype.loadAsync=()=>new Promise(()=>{});t.after(()=>GLTFLoader.prototype.loadAsync=original);
  configureN1Assets({male:'relb-pending',female:'relb-pending-f'},s=>s,s=>s);
  const rig=makeN1Player();t.after(()=>rig.disposeN1());
  rig.ride(true,{type:'motorbike',passenger:true});rig.tickN1(1/60);
  assert.equal(rig.n1Ready,false);
  assert.ok(Math.abs(rig.hips.position.y-.86)<1e-9);
  assert.equal(rig.helmetStatus().on,true);
  rig.ride(false);rig.tickN1(1/60);assert.equal(rig.helmetStatus().on,false);
});
