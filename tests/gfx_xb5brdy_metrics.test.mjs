import './net/register.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {setTimeout as sleep} from 'node:timers/promises';
import * as THREE from 'three';
import {buildStreetDressing} from '../js/gfx/street/index.js';
import {buildStreetSigns} from '../js/gfx/street/sign_render.js';
import {input} from './fixtures/gfx_xb5b8/integration.mjs';
import {recording,deferred} from './fixtures/gfx_xb5b7/recording.mjs';

// Real lettering owners and their atlas/upload promises, without a WebGL renderer.
function runtime(t,{fontGate,uploadGate,invalid}={}){
 const records=[],owners=[];
 const factory=plan=>{
  const record=recording({fontGate,upload:()=>uploadGate?.promise});
  record.measurements=0;
  const createCanvas=record.options.createCanvas;
  const owner=buildStreetSigns(plan,{...record.options,autoSchedule:true,createCanvas(spec){
   const canvas=createCanvas(spec),g=canvas.getContext('2d'),measure=g.measureText;
   g.measureText=function(text){
    record.measurements++;
    const metrics=measure.call(this,text),px=Number(this.font.match(/([\d.]+)px/)[1]);
    if(invalid)return {...metrics,...invalid};
    if(text===' ')return {...metrics,actualBoundingBoxLeft:0,actualBoundingBoxRight:0,actualBoundingBoxAscent:0,actualBoundingBoxDescent:0};
    if(text===',')return {...metrics,actualBoundingBoxAscent:-.05*px,actualBoundingBoxDescent:.18*px};
    return {...metrics,actualBoundingBoxDescent:-.05*px};
   };
   return canvas;
  }});
  let published=false;
  const ready=owner.ready.then(value=>{published=true;return value;});ready.catch(()=>{});
  records.push(record);owners.push(owner);
  // Adapt the lettering-only API to the aggregate visual-owner ABI. Its ready
  // flag is derived from the real font, bake and upload promise above.
  return {meshes:owner.meshes,ready,update:(...args)=>owner.update(...args),dispose:()=>owner.dispose(),
   frameStats(){const stats=owner.frameStats();return {...stats,ready:published&&!stats.lost&&!stats.disposed};}};
 };
 const api=buildStreetDressing(input(),{scene:new THREE.Scene(),renderer:{domElement:new EventTarget()},
  streetProfile:'T3',streetVisualsFactory:factory});
 t.after(()=>{api.dispose();fontGate?.resolve();uploadGate?.resolve();});
 api.update(new THREE.PerspectiveCamera());
 return {api,records,owners};
}

test('signed fake-canvas metrics reach street whenSettled only after fonts, paint and upload',{timeout:10000},async t=>{
 const fontGate=deferred(),uploadGate=deferred(),{api,records,owners}=runtime(t,{fontGate,uploadGate});
 let settled=false;const wait=api.whenSettled({timeoutMs:8000}).then(value=>{settled=true;return value;});
 await sleep(20);
 assert.equal(settled,false);assert.equal(api.frameStats().firstReadyAtMs,null);
 assert.equal(records.reduce((n,r)=>n+r.measurements,0),0,'no glyph measurements before the font gate');
 assert.equal(records.flatMap(r=>r.draws).length,0,'no paint before the font gate');
 fontGate.resolve();
 const deadline=Date.now()+4000;
 while(!records.some(r=>r.draws.length)&&Date.now()<deadline)await sleep(5);
 assert.ok(records.some(r=>r.draws.length),'real atlas paint must run with the signed metrics');
 assert.equal(settled,false,'pending texture upload is part of street readiness');
 assert.equal(api.frameStats().ready,false);
 const layout=owners[0].atlas.inspectGlyphs('A,-B');
 assert.ok(layout.glyphs.find(g=>g.text===',').ascent<0);
 assert.ok(layout.glyphs.find(g=>g.text==='-').descent<0);
 for(const glyph of layout.glyphs)assert.ok(glyph.ascent+glyph.descent>=0);
 uploadGate.resolve();assert.equal((await wait).ready,true);await api.ready;
 assert.equal(api.frameStats().ready,true);assert.equal(api.frameStats().failure,null);
 assert.ok(api.frameStats().firstReadyAtMs>=api.frameStats().planStartedAtMs);
 assert.ok(owners.every(owner=>owner.frameStats().entries===owner.frameStats().records));
 assert.ok(owners.some(owner=>owner.coverage().length>0));
 api.dispose();
 for(const record of records){
  assert.equal(record.fontSet.owned.size,0);assert.equal(record.warm.size,0);
  assert.ok(record.textures.every(texture=>texture.disposed===1));
 }
});

for(const [label,invalid] of [
 ['nonfinite ascent',{actualBoundingBoxAscent:NaN}],
 ['negative ink height',{actualBoundingBoxAscent:-3,actualBoundingBoxDescent:1}],
])test('invalid fake-canvas metrics reject street readiness: '+label,{timeout:10000},async t=>{
 const {api}=runtime(t,{invalid});
 await assert.rejects(api.whenSettled({timeoutMs:8000}),/Actual glyph bounds are required/);
 await assert.rejects(api.ready,/Actual glyph bounds are required/);
 assert.equal(api.frameStats().ready,false);assert.equal(api.frameStats().firstReadyAtMs,null);
 assert.equal(api.frameStats().failure.phase,'activation');
});
