import test from 'node:test';
import assert from 'node:assert/strict';
import { register } from '../src/social/bench.js';
import { activeBenches, setBenchesV2, benchSeatWorld, BENCHES } from '../../js/shared/benches.js';
import { ACTION,ACTION_RESULT,CHANNEL } from '../../js/shared/protocol.js';

function fixture(enabled) {
  const actions=new Map(),channels=new Map(),states=[],leaves=[],provided=new Map();
  const app={config:{v2:{enabled}},bus:{on:()=>()=>{}},provide:(key,value)=>provided.set(key,value),has:()=>false};
  const social={onAction:(key,fn)=>actions.set(key,fn),onChannel:(key,fn)=>channels.set(key,fn),onState:fn=>states.push(fn),onLeave:fn=>leaves.push(fn),onCaps(){},capsOn:()=>true,send(){}};
  register(app,social);
  return {actions,channels,states,leaves,service:provided.get('benches')};
}
test('G15b bench flag: strict true sets82 and off resets16, extended occupancy/channel/chat stays existing', t=>{
  t.after(()=>setBenchesV2(false));
  const env=process.env.V2_ENABLED;t.after(()=>env===undefined?delete process.env.V2_ENABLED:process.env.V2_ENABLED=env);
  process.env.V2_ENABLED='1';
  for(const value of [false,'true',1]) {fixture(value);assert.equal(activeBenches().length,16);}
  fixture(undefined);assert.equal(activeBenches().length,82);
  const f=fixture(true),index=81,p=benchSeatWorld(index,0),a={accountId:'a',state:'active',channel:1,entity:{...p,mode:0}},b={accountId:'b',state:'active',channel:1,entity:{...p,mode:0}},c={accountId:'c',state:'active',channel:2,entity:{...p,mode:0}};
  const sit=(s)=>f.actions.get(ACTION.SIT)(s,{target:index+1,arg:0});
  assert.equal(sit(a),ACTION_RESULT.OK);assert.equal(sit(b),ACTION_RESULT.BUSY);assert.equal(sit(c),ACTION_RESULT.OK);
  assert.equal(f.service.seatOf(a).i,index);assert.equal(a.bench.i,index);
  assert.equal(f.channels.get(CHANNEL.BENCH).route(a,{isPreset:true}).ok,false,'existing trust gate retained');
  a.entity.x+=20;f.states.forEach(fn=>fn(a));assert.equal(a.bench,null);
  assert.equal(sit(b),ACTION_RESULT.OK);f.leaves.forEach(fn=>fn(b));assert.equal(b.bench,null);
  fixture(false);assert.equal(activeBenches(),BENCHES);assert.equal(activeBenches().length,16);
});
