import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { generate } from '../tools/gfx/xb4d_data.mjs';
import { WEATHER_DATA } from '../js/gfx/weather/weather_data.js';
import { createWetState } from '../js/gfx/weather/wetness.js';
import { WEATHER_WET_U, WEATHER_SURFACE_U } from '../js/weather.js';

const close=(a,b,e=1e-9)=>assert.ok(Math.abs(a-b)<=e,`${a} != ${b}`);
test('XB4d generated numeric data matches a fresh XD6 generator run and is deeply frozen',()=>{
 const input=JSON.parse(fs.readFileSync(new URL('./fixtures/gfx_xb4d/xd6.json',import.meta.url)));
 assert.equal(fs.readFileSync(new URL('../js/gfx/weather/weather_data.js',import.meta.url),'utf8'),generate(input));
 function check(v){if(v&&typeof v==='object'){assert.ok(Object.isFrozen(v));Object.values(v).forEach(check);}else assert.equal(typeof v,'number');}check(WEATHER_DATA);
});
test('XB4d puddles fill in eight minutes, drizzle caps at .35 in 25 minutes, drain in 25 minutes',()=>{
 const w=createWetState();w.setSample({state:'showers',wetness:0,precipitation:.85});
 for(let i=0;i<480;i++)w.update(1);close(w.puddleFill,1);close(w.rain,.85);
 w.setSample({state:'clear',wetness:.3,precipitation:0});w.update(750);close(w.puddleFill,.5);w.update(750);close(w.puddleFill,0);
 w.setSample({state:'drizzle',wetness:.85,precipitation:.28});w.update(1500);close(w.puddleFill,.35);w.update(1500);close(w.puddleFill,.35);
 w.setSample({state:'showers',wetness:1,precipitation:.85});w.update(480);close(w.puddleFill,1);
 w.setSample({state:'drizzle',wetness:.85,precipitation:.28});w.update(1500);close(w.puddleFill,.35);
});
test('XB4d wet boot rule, humid sheen, stored samples and XB6 update(real seconds) call shape',()=>{
 const w=createWetState();w.update(0,{state:'showers',wetness:.5,precipitation:.85});close(w.puddleFill,.5);close(w.wetness,.5);
 w.update(60);close(w.puddleFill,.625);close(w.rain,.85);assert.equal(w.state().puddleFill,w.puddleFill);
 w.update(-10);close(w.puddleFill,.625);w.setSample({state:'humid',wetness:.15,precipitation:0});w.update(0);close(w.sheen,.15);
 const oldW=WEATHER_WET_U.value,oldR=WEATHER_SURFACE_U.rain.value;
 try{WEATHER_WET_U.value=.4;WEATHER_SURFACE_U.rain.value=.85;const seam=createWetState();seam.update(0);close(seam.wetness,.4);close(seam.rain,.85);const f=seam.puddleFill;seam.update(48);close(seam.puddleFill,f+.1);WEATHER_WET_U.value=.2;WEATHER_SURFACE_U.rain.value=0;seam.update(1);close(seam.wetness,.2);close(seam.rain,0);}finally{WEATHER_WET_U.value=oldW;WEATHER_SURFACE_U.rain.value=oldR;}
});
test('XB4d wet state is deterministic and does not smooth the supplied weather wetness a second time',()=>{
 const a=createWetState(),b=createWetState();for(const [dt,s]of [[0,{state:'drizzle',wetness:.8,precipitation:.28}],[125,null],[350,{state:'showers',wetness:1,precipitation:.85}],[100,{state:'clear',wetness:.2,precipitation:0}]]){a.update(dt,s??undefined);b.update(dt,s??undefined);assert.deepEqual(a.state(),b.state());if(s)close(a.wetness,s.wetness);}
});
