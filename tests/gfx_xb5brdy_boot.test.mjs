import './net/register.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {registerHooks} from 'node:module';
import {setTimeout as sleep} from 'node:timers/promises';
import * as THREE from 'three';
import {frontageInput} from './fixtures/gfx_xb5b2/frontages.mjs';

const imported="import {placeStreet,placeStreetAsync,STREET_PASS_IDS} from './place.js';";
const target=new URL('../js/gfx/street/index.js?xb5brdy-boot-observation',import.meta.url).href;
const retryTarget=new URL('../js/gfx/street/index.js?xb5brdy-later-retry',import.meta.url).href;
const hook=registerHooks({load(url,ctx,next){
 if(url!==target&&url!==retryTarget)return next(url,ctx);
 const source=fs.readFileSync(new URL(url),'utf8');assert.equal(source.split(imported).length,2);
 if(url===retryTarget)return {format:'module',shortCircuit:true,source:source.replace(imported,
  "import {placeStreet,STREET_PASS_IDS} from './place.js';\nlet attempts=0;export const planningAttempts=()=>attempts;const placeStreetAsync=async(input,options)=>{if(++attempts===2)throw Error('injected later planning failure');return placeStreet(input,options);};")};
 return {format:'module',shortCircuit:true,source:source.replace(imported,
  "import {placeStreet,STREET_PASS_IDS} from './place.js';\nexport const starts=[];const placeStreetAsync=async input=>{starts.push(input.preparedStreetInput);return new Promise(()=>{});};")};
}});
const {buildStreetDressing,starts}=await import(target),retry=await import(retryTarget);hook.deregister();
const source={...frontageInput({count:257}).input,date:null,weather:null};

test('second update after the real boot fallback still reports the actual fact components',{timeout:10000},async t=>{
 const facts={hour:7,date:null,weather:null},api=buildStreetDressing(source,{scene:new THREE.Scene(),streetProfile:'T1',streetFacts:()=>facts});
 t.after(()=>api.dispose());const camera=new THREE.PerspectiveCamera(),before=starts.length;
 api.update(camera);assert.equal(starts.length,before,'the initial update must wait');
 await sleep(3100);assert.equal(starts.length,before+1);assert.equal(api.frameStats().planning,true);
 facts.date={year:2026,month:11,day:12};facts.weather={state:'clear',wet:0};api.update(camera);
 assert.deepEqual(api.frameStats().bootFactChanges,['date','weather']);
 assert.equal(api.frameStats().replans,1,'the late second update coalesces behind the active plan');
});

test('the active plan snapshots mutable date, events and lunar facts at its start',async t=>{
 const facts={hour:7,date:{year:2026,month:11,day:12},weather:{state:'clear',wet:0},events:['first'],lunar:{day:1}},
  api=buildStreetDressing(source,{scene:new THREE.Scene(),streetProfile:'T1',streetFacts:()=>facts});
 t.after(()=>api.dispose());const camera=new THREE.PerspectiveCamera(),before=starts.length;
 api.update(camera);api.update(camera);const initial=starts[before];assert.ok(initial);
 facts.date.day=13;facts.events.push('later');facts.lunar.day=15;api.update(camera);
 assert.equal(initial.date.day,12);assert.deepEqual(initial.events,['first']);assert.equal(initial.lunar.day,1);
 assert.equal(api.frameStats().replans,1);assert.equal(api.frameStats().cancelledPlans,0);
});

test('restore immediately retries a failed later plan rather than settling the old visible facts',{timeout:10000},async t=>{
 const facts={hour:7,date:{year:2026,month:11,day:12},weather:{state:'clear',wet:0}},factory=()=>({
  meshes:[],ready:Promise.resolve(),update(){},frameStats:()=>({ready:true}),dispose(){}});
 const api=retry.buildStreetDressing(source,{scene:new THREE.Scene(),renderer:{domElement:new EventTarget()},streetProfile:'T1',streetFacts:()=>facts,streetVisualsFactory:factory});
 t.after(()=>api.dispose());const camera=new THREE.PerspectiveCamera();api.update(camera);api.update(camera);
 await api.whenSettled({timeoutMs:2000});assert.equal(api.plan.input.hour,7);const owner=api.visualOwner;
 facts.hour=8;api.update(camera);await assert.rejects(api.whenSettled({timeoutMs:2000}),/injected later planning failure/);
 assert.equal(retry.planningAttempts(),2);assert.equal(api.visualOwner,owner);assert.equal(api.plan.input.hour,7);
 api.restore().catch(()=>{});
 assert.equal(retry.planningAttempts(),3,'restore must retry the failed latest facts immediately');
 assert.equal(api.frameStats().planning,true);await api.whenSettled({timeoutMs:2000});
 assert.equal(api.plan.input.hour,8);assert.equal(api.frameStats().cancelledPlans,0);
});
