import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {FEATURES} from '../src/main.js';
import {register as registry} from '../src/game/v2/registry.js';
import {i1Server,whenI1Ready} from '../src/game/v2/integration/server.js';
import {bootTestServer,testConfig} from './helpers/client.mjs';

const dir=new URL('../src/game/v2/features/',import.meta.url);
const rows=await Promise.all(fs.readdirSync(dir).filter(n=>/^[a-z][a-z0-9_]*\.js$/.test(n)).sort()
 .map(async n=>[n.slice(0,-3),await import(new URL(n,dir))]));
const shuffled=[...rows];let seed=94;
for(let i=shuffled.length-1;i>0;i--){seed=(Math.imul(seed,1664525)+1013904223)>>>0;const j=seed%(i+1);[shuffled[i],shuffled[j]]=[shuffled[j],shuffled[i]];}
// Exercise the actual svc adapter before BOTH of its deferred dependencies.
const before=shuffled.filter(([n])=>n==='svc_photo').concat(shuffled.filter(([n])=>n!=='svc_photo'));
const unavailableDuringRegistration=new Set(['tourPhoto','jobs4Service','so','fleet','needs','sessions']);
for(const [name,order]of [['sorted',rows],['reversed',[...rows].reverse()],['shuffled_svc_before_service_tour',before]]){
 test('NX94 actual directory adapters '+name+' link provider before listen with lazy dependencies',async()=>{
  let app,beforeListen;const registrations=[];
  const inspect={register(a){
   app=a;const provide=a.provide,get=a.get;
   a.provide=(name,service)=>{
    if(name==='v2services'){
     const real=service;service={...real,registerProvider(kind,p){registrations.push(kind);return real.registerProvider(kind,p);}};
    }
    return provide(name,service);
   };
   // A registration can ask for I1 jobs and v2services. Other host services must
   // remain lazy even when they already happen to exist in this boot order.
   const wrapped=order.map(([n,mod])=>n==='svc_photo'?[n,{...mod,register:async(a,ctx)=>{
    const normal=a.get;a.get=key=>{assert.equal(unavailableDuringRegistration.has(key),false,'eager '+key);return get(key);};
    try{return await mod.register(a,ctx);}finally{a.get=normal;}
   }}]:[n,mod]);
   a.nx94Order=wrapped;
  }};
  const features=[['nx94_inspect',inspect],...FEATURES.map(([n,m])=>n==='game/v2'?[n,{register:async a=>{
   await registry(a,{features:a.nx94Order});
   beforeListen={linked:i1Server(a).linked,providers:registrations.slice().sort()};
  }}]:[n,m])];
  const run=await bootTestServer({}, {config:{...testConfig({TRANSPORT:'ws'}),v2:{enabled:true}},features});
  try{
   assert.equal(rows.some(([n])=>n==='svc_photo'),true);
   if(name.startsWith('shuffled')){
    assert.equal(order[0][0],'svc_photo');
    assert.ok(order.findIndex(([n])=>n==='service_tour')>0);assert.ok(order.findIndex(([n])=>n==='services')>0);
   }
   const expected=['eat','ride','fleet_rental',...rows.filter(([n])=>n.startsWith('svc_')).map(([,m])=>m.SERVICE_KIND)].sort();
   assert.deepEqual(beforeListen,{linked:true,providers:expected});assert.equal(registrations.filter(k=>k==='photo').length,1);
   await whenI1Ready(app);await i1Server(app).ready('jobs4');assert.equal(registrations.length,expected.length);
   assert.equal((await fetch(run.game+'/v1/services/photo/work',{method:'POST',headers:{'content-type':'application/json'},body:'{}'})).status,401);
  }finally{await app.stop('nx94-boot');}
  assert.equal(app.timers.count,0);
 });
}

test('NX94 disabled feature and disabled registry make zero host/provider/route/timer/DB calls',async()=>{
 const photo=rows.find(([n])=>n==='svc_photo');assert.ok(photo,'actual shipped feature must be discovered');
 const app=new Proxy({}, {get(_o,key){assert.fail('disabled host access '+String(key));}});
 await photo[1].register(app,{enabled:false});await registry(app,{enabled:false});
});

test('NX94 V2-disabled normal boot has no commission route or provider and drains timers',async()=>{
 const run=await bootTestServer({TRANSPORT:'ws'});
 try{
  assert.equal(run.app.has('v2services'),false);
  assert.equal((await fetch(run.game+'/v1/services/photo/work',{method:'POST',headers:{'content-type':'application/json'},body:'{}'})).status,404);
 }finally{await run.app.stop('nx94-disabled');}
 assert.equal(run.app.timers.count,0);
});
