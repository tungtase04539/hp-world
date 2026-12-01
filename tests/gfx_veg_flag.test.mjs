import test from 'node:test';import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import { gfx2On,gfx2Override,gfx2Profile,profileForTier } from '../js/gfx/veg/gfx2.js';
test('XB6 URL flags parse once, case sensitive and node safe',async()=>{
 for(const [s,want] of [['1',[true,true,true]],['all',[false,false,false]],['veg',[true,false,false]],['veg,water',[true,true,false]],['0',[false,false,false]],['',[false,false,false]],['VEG',[false,false,false]],['surfaces,unknown',[false,false,true]]]) {
  globalThis.location={search:'?gfx2='+s,hostname:'localhost'};const f=await import('../js/gfx/veg/gfx2.js?case='+encodeURIComponent(s));assert.deepEqual(['veg','water','surfaces'].map(f.gfx2On),want);location.search='?gfx2=0';assert.deepEqual(['veg','water','surfaces'].map(f.gfx2On),want);
 }
 delete globalThis.location;const f=await import('../js/gfx/veg/gfx2.js?node');assert.equal(f.gfx2On('veg'),false);
 globalThis.location={search:'',hostname:'localhost'};gfx2Override({veg:true});assert.equal(gfx2On('veg'),true);assert.equal(gfx2On('water'),false);gfx2Override(null);
});
test('XB6 profile uses tier and QA gate, never input device',()=>{
 assert.deepEqual([0,1,2,3].map(profileForTier),['T0','T1','T2','T3']);
 globalThis.location={search:'?qaProfile=T2M',hostname:'localhost'};assert.equal(gfx2Profile().profile,'T2M');
 globalThis.location={search:'?qaProfile=T3',hostname:'example.org'};assert.notEqual(gfx2Profile().source,'qaProfile');
 globalThis.location={search:'',hostname:'localhost'};
});

test('XB6 flags and CPU-only map imports work in plain Node without a DOM or loader',()=>{
 const flag=new URL('../js/gfx/veg/gfx2.js',import.meta.url).href;
 const land=new URL('../js/landuse.js',import.meta.url).href;
 const road=new URL('../js/roadtex.js',import.meta.url).href;
 const code=`const f=await import(${JSON.stringify(flag)});await import(${JSON.stringify(land)});await import(${JSON.stringify(road)});console.log(JSON.stringify([f.gfx2On('veg'),f.gfx2Profile()]));`;
 const result=JSON.parse(execFileSync(process.execPath,['--input-type=module','-e',code],{encoding:'utf8'}));
 assert.deepEqual(result,[false,{profile:'T0',source:'TIER'}]);
});
