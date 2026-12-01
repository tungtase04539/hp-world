import test from 'node:test';
import assert from 'node:assert/strict';
import * as post from '../js/post.js';
import { Scene, PerspectiveCamera } from 'three';
import { createOffPair } from '../tools/qa/gfx/x0dfu_pair.mjs';

test('off pair constructs and disposes against the real post exports and composer API', t => {
  const width=Object.getOwnPropertyDescriptor(globalThis,'innerWidth'),height=Object.getOwnPropertyDescriptor(globalThis,'innerHeight');
  Object.defineProperty(globalThis,'innerWidth',{value:640,writable:true,configurable:true});
  Object.defineProperty(globalThis,'innerHeight',{value:360,writable:true,configurable:true});
  t.after(()=>{for(const [k,d] of [['innerWidth',width],['innerHeight',height]])if(d)Object.defineProperty(globalThis,k,d);else delete globalThis[k];});
  const renderer={getContext:()=>({}),getPixelRatio:()=>1,getSize:v=>v.set(640,360)};
  const h={renderer,scene:new Scene(),camera:new PerspectiveCamera(),gfx:{},post:{AO:post.AO,scenePass:{sceneRT:{samples:0}}}};
  const pair=createOffPair(h,post,{TIER:3,GFX:{ao:true,aoSamples:12}});
  assert.equal(typeof pair.capture,'function');pair.dispose();
  assert.throws(()=>createOffPair({...h,gfx:{profile:{id:'T3'}}},post,{TIER:3}),/flag-off/);
});
