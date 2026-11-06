import test from 'node:test';
import assert from 'node:assert/strict';
import * as cloudAPI from '../js/gfx/sky/clouds.js';
import { skyColorJS } from '../js/gfx/sky/sky2.js';

test('XB4aFUFU horizon cloud footprint grows smoothly and density fades before the horizon',()=>{
  let previous={lod:0,densityFade:1};
  for(const sinEl of [1,.8,.4,.2,.1,.05,.025,0]){
    const view=cloudAPI.cloudViewAt(sinEl,1024);
    assert.ok(view.lod>=previous.lod&&view.lod<=10);
    assert.ok(view.densityFade<=previous.densityFade&&view.densityFade>=0);previous=view;
  }
  assert.equal(cloudAPI.cloudViewAt(1,1024).lod,0);
  assert.equal(cloudAPI.cloudViewAt(0,1024).densityFade,0);
  assert.ok(cloudAPI.cloudViewAt(.05,1024).lod>4);
});

test('XB4aFUFU sky mirror sends the grazing footprint to every cloud ray and veil sample',()=>{
  const c=cloudAPI.createClouds({profile:'T0',seed:19});
  try{
    const lods=[],clouds={...c,settings:{...c.settings,layers:2,steps:8},raw(_u,_v,_layer,lod){lods.push(lod);return .6;}};
    const direction=[0,.05,-Math.sqrt(1-.05**2)];
    skyColorJS(direction,{hours:12,clouds});
    assert.equal(lods.length,20);assert.ok(lods.every(lod=>lod>4&&lod<=8));
    const nearlyDown=[0,.001,-Math.sqrt(1-.001**2)],uniforms={uHaze:{value:0}};
    assert.deepEqual(skyColorJS(nearlyDown,{hours:12,uniforms,clouds}),skyColorJS(nearlyDown,{hours:12,uniforms}));
  }finally{c.dispose();}
});
