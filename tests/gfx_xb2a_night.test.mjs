import test from 'node:test';
import assert from 'node:assert/strict';
import {windowLit,nightSample,nightProbability,windowKey,shaderNightSample} from '../js/gfx/kits/night.js';
import {KIT_RENDER,KIT_DITHER_GLSL,kitDitherKeep} from '../js/gfx/kits/render_consts.js';
import {json} from './fixtures/gfx_xb2a/inputs.mjs';
test('XB2a night occupancy, refresh rate and integer shader parity: 10000 windows x 24h',()=>{
 const N=10000,rules={family:'tube_old',coolShare:.55};
 for(let h=0;h<24;h++){let lit=0,refresh=0;for(let i=0;i<N;i++){
  const id='night:'+i,a=windowLit(id,2,3,h,rules),s=nightSample(windowKey(id),2,3,h),g=shaderNightSample(windowKey(id),2,3,h);assert.deepEqual(s,g);assert.equal(a.lit,s.draw<nightProbability(h,rules));assert.ok(a.curtain>=.4&&a.curtain<=1);lit+=a.lit;refresh+=s.rerolled;
 }assert.ok(Math.abs(lit/N-nightProbability(h,rules))<.015,'occupancy '+h);assert.ok(Math.abs(refresh/N-KIT_RENDER.nightChurn)<.015,'refresh '+h);let changed=0;for(let i=0;i<N;i++){const key=windowKey('night:'+i);changed+=nightSample(key,2,3,h).draw!==nightSample(key,2,3,(h+23)%24).draw;}assert.ok(Math.abs(changed/N-KIT_RENDER.nightChurn)<.015,'cyclic refresh '+h);}
});
test('XB2a F4/F5 occupancy bands and F5 hotel/F11 colour mixes follow authored data',()=>{
 const flat=json('content/gfx/kits/collective_old.json').night,tower=json('content/gfx/kits/highrise_new.json').night,estate=json('content/gfx/kits/f11_estate.json').night,N=10000;
 for(const [rules,bands]of [[{family:'collective_old'},flat.occupancy],[{family:'highrise_new',subtype:'apartment'},tower.apartment.occupancy],[{family:'highrise_new',subtype:'hotel'},tower.hotel.occupancy]])for(const [band,p]of Object.entries(bands)){
  const start=Number(band.split('-')[0]),hour=(start+.25)%24;let lit=0;for(let i=0;i<N;i++)lit+=windowLit('source:'+i,2,3,hour,rules).lit;assert.ok(Math.abs(lit/N-p)<.015,JSON.stringify(rules)+' '+band);
 }
 for(const [rules,cool,tv]of [[{family:'highrise_new',subtype:'hotel'},0,tower.hotel.colour.tv],[{family:'f11_estate'},estate.colours['l.led_cool']+estate.colours['l.cfl'],0]]){const counts={warm:0,cool:0,tv:0};for(let i=0;i<N;i++)counts[windowLit('colour:'+i,2,3,20,rules).colour]++;assert.ok(Math.abs(counts.cool/N-cool)<.015);assert.ok(Math.abs(counts.tv/N-tv)<.015);}
 assert.equal(windowLit('shell',1,1,20,{family:'f11_estate',archetype:'SHELL_unfinished'}).lit,false);
});
test('XB2a ordered LOD dither complements all R8 values and reserves fade index zero',()=>{
 assert.match(KIT_DITHER_GLSL,/textureSize/);assert.match(KIT_DITHER_GLSL,/clamp/);
 for(let q=0;q<=170;q++){const L=q/85;for(let y=0;y<4;y++)for(let x=0;x<4;x++){
  assert.equal([0,1,2].filter(k=>kitDitherKeep(k,L,x,y)).length,1,'L='+L);
  for(const encoded of [0,1,2,3.999])assert.equal(kitDitherKeep(0,L,x,y,encoded),true);
 }}for(let k=0;k<3;k++)for(let y=0;y<4;y++)for(let x=0;x<4;x++){assert.equal(kitDitherKeep(k,k,x,y),true);assert.equal(kitDitherKeep(k,3,x,y),false);}
});
