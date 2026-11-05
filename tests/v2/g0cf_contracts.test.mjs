import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import * as serverBus from '../../server/src/game/v2/bus.js';
import {register} from '../../server/src/game/v2/registry.js';
import * as push from '../../server/src/game/v2/push.js';
import * as client from '../../js/v2/registry.js';
import {BUS_EVENTS} from '../../js/shared/v2/bus_events.js';
import {CAPS,EVENT} from '../../js/shared/protocol.js';

const sample=BUS_EVENTS['v2.till.filled'].sample;
test('G0c singleton stays inert while disabled and is the exact provided bus while enabled',async()=>{
  const bus=serverBus.v2bus;
  assert.ok(bus,'module-level binding required');
  assert.equal(bus.enabled,false);
  assert.equal(bus.emit('v2.till.filled',sample),false);
  const off=bus.on('v2.till.filled',()=>assert.fail('disabled subscriber'));
  assert.equal(bus.size(),0);off();off();
  let provided,stop;
  const app={config:{v2:{enabled:false}},provide:(name,value)=>{assert.equal(name,'v2bus');provided=value;},onStop:fn=>{stop=fn;}};
  await register(app);assert.equal(provided,undefined);assert.equal(bus.enabled,false);
  await register(app,{enabled:true,send:()=>{}});
  try {
    assert.equal(provided,bus);assert.equal(bus.enabled,true);
    const seen=[];bus.on('v2.till.filled',p=>seen.push(p));
    assert.equal(bus.emit('v2.till.filled',sample),true);assert.deepEqual(seen,[sample]);
  } finally {stop();stop();}
  assert.equal(bus.enabled,false);assert.equal(bus.size(),0);assert.equal(bus.emit('v2.till.filled',sample),false);
  const oldStop=stop;
  await register(app,{enabled:true,send:()=>{}});oldStop();assert.equal(bus.enabled,true);stop();assert.equal(bus.size(),0);
  await assert.rejects(register({...app,provide:()=>{throw Error('provide failed');}},{enabled:true,send:()=>{}}),/provide failed/);
  assert.equal(bus.enabled,false);assert.equal(bus.size(),0);
  const isolated=serverBus.createV2Bus();assert.equal(isolated.emit('v2.till.filled',sample),true);
});

test('G0c default push bridge uses v2push and reserved EVENT codes with only int32 arguments',async()=>{
  assert.equal(CAPS.V2,32);assert.equal(push.V2_PUSH_EVENT,'v2push');
  const sent=[];let bus,stop;
  await register({config:{v2:{enabled:true}},provide:(_k,v)=>{bus=v;},onStop:fn=>{stop=fn;},bus:{emit:(...args)=>sent.push(args)}});
  try {
    const codes=new Set();
    for (const kind of push.PUSH_KINDS) {
      const payload=BUS_EVENTS[kind].sample;
      assert.equal(bus.emit(kind,payload),true);
      const [name,packet]=sent.at(-1);
      assert.equal(name,'v2push');assert.equal(packet.kind,undefined);
      assert.deepEqual(packet.target,BUS_EVENTS[kind].push==='area'?{area:payload.area}:{accountId:payload.accountId});
      assert.ok(Object.getOwnPropertyNames(EVENT).some(k=>EVENT[k]===packet.type&&k.startsWith('V2_')));
      assert.ok(!codes.has(packet.type));codes.add(packet.type);
      assert.ok(packet.args.length<=8);assert.ok(packet.args.every(n=>Number.isInteger(n)&&n>=-2147483648&&n<=2147483647));
    }
    const before=sent.length;bus.emit('v2.legacy.life.drink',BUS_EVENTS['v2.legacy.life.drink'].sample);assert.equal(sent.length,before);
    bus.emit('v2.till.filled',{...sample,amount:-1});assert.equal(sent.length,before);
  } finally {stop();}
});

test('G0c push mapping retains safe integer precision and defines refresh hints for string-only kinds',()=>{
  assert.equal(typeof push.encodeV2Push,'function');
  for (const amount of [0,2147483648,4294967295,Number.MAX_SAFE_INTEGER]) {
    const event=push.encodeV2Push('v2.till.filled',{...sample,amount});
    assert.equal(event.type,EVENT.V2_TILL_FILLED);
    assert.equal((event.args[0]>>>0)+event.args[1]*4294967296,amount);
  }
  const expiresAt=Date.UTC(2100,0,1),event=push.encodeV2Push('v2.queue.offer',{...BUS_EVENTS['v2.queue.offer'].sample,expiresAt});
  assert.equal((event.args[0]>>>0)+event.args[1]*4294967296,expiresAt);
  assert.deepEqual(push.encodeV2Push('v2.so.seen',BUS_EVENTS['v2.so.seen'].sample),{type:EVENT.V2_SO_SEEN,args:[]});
  assert.equal(push.encodeV2Push('v2.legacy.life.drink',BUS_EVENTS['v2.legacy.life.drink'].sample),null);
  assert.equal(push.encodeV2Push('v2.till.filled',{...sample,amount:Infinity}),null);
});

test('G0c client init resolves opt-in without ambient globals and exposes the resolved value',()=>{
  assert.equal(typeof client.init,'function');assert.equal(typeof client.getV2Enabled,'function');
  assert.equal(client.getV2Enabled(),false);
  const registry=client.init({search:'?v2=1'});assert.equal(client.getV2Enabled(),true);assert.equal(registry.getEnabled(),true);
  client.init({search:'?v2=0'});assert.equal(client.getV2Enabled(),false);
  client.init({buildFlag:true});assert.equal(client.getV2Enabled(),true);
  client.init();assert.equal(client.getV2Enabled(),false);
  const isolated=client.createV2Registry();isolated.init({search:'?v2=1'});assert.equal(isolated.getEnabled(),true);assert.equal(client.getV2Enabled(),false);
  const script=`for(const key of ['window','document','location','localStorage','fetch','setTimeout','setInterval'])Object.defineProperty(globalThis,key,{get(){throw Error(key)}});const m=await import(${JSON.stringify(new URL('../../js/v2/registry.js',import.meta.url).href)});m.init({search:'?v2=1'});if(!m.getV2Enabled())throw Error('not enabled');`;
  assert.doesNotThrow(()=>execFileSync(process.execPath,['--input-type=module','-e',script],{stdio:'pipe'}));
});
