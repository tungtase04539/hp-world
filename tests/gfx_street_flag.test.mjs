import './net/register.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const { streetEnabled } = await import('../js/gfx/street/flag.js');
const { resolveProfile,streetProfile } = await import('../js/gfx/street/profile.js');
import { hash32,rng } from '../js/gfx/street/seed.js';
test('street flag is explicitly opt in',()=>{
 for(const q of ['?gfx2=1','?gfx2=street','?gfx2=kits,street,veg'])assert.equal(streetEnabled(q),true,q);
 for(const q of ['', '?gfx2=0','?gfx2=kits','?gfx2=garbage','?gfx2=Street','?gfx2=streets'])assert.equal(streetEnabled(q),false,q);
});
test('quality follows tier; profile override requires local QA',()=>{
 for(const [tier,id]of [[0,'T0'],[1,'T1'],[2,'T2'],[3,'T3']]){
  assert.equal(resolveProfile(tier),id);assert.equal(resolveProfile(tier,'?qaProfile=T2M',false),id);
  for(const p of ['T3','T2','T2M','T1','T0'])assert.equal(resolveProfile(tier,'?qaProfile='+p,true),p);
  assert.equal(resolveProfile(tier,'?qaProfile=invalid',true),id);
 }
 const before=globalThis.location;
 try{globalThis.location={hostname:'127.0.0.1',search:'?qaProfile=T2M'};assert.equal(streetProfile(),'T2M');globalThis.location.hostname='public.example';assert.notEqual(streetProfile(),'T2M');}finally{globalThis.location=before;}
});
test('QA boolean and nowires switches cannot enable on public hosts',async()=>{
 const loc=globalThis.location,ov=window.__hpGfx2Street;
 try{
  window.__hpGfx2Street=true;globalThis.location={hostname:'public.example',search:'?gfx2street=nowires'};
  let m=await import('../js/gfx/street/flag.js?public');assert.equal(m.STREET_ON,false);assert.equal(m.STREET_WIRES,true);
  globalThis.location={hostname:'localhost',search:'?gfx2street=nowires'};
  m=await import('../js/gfx/street/flag.js?local');assert.equal(m.STREET_ON,true);assert.equal(m.STREET_WIRES,false);
 }finally{globalThis.location=loc;if(ov===undefined)delete window.__hpGfx2Street;else window.__hpGfx2Street=ov;}
});
test('seed streams are reproducible, separated, and UTF-8',()=>{
 assert.equal(hash32('hello'),0x4f9f2cab);assert.notEqual(hash32('phố'),hash32('pho'));
 const a=rng('0:1:-1',3,2),b=rng('0:1:-1',3,2),c=rng('0:1:-1',3,1);
 const x=Array.from({length:30},a);assert.deepEqual(x,Array.from({length:30},b));assert.notDeepEqual(x,Array.from({length:30},c));assert.ok(x.every(v=>v>=0&&v<1));
});
test('street runtime has no network, random source, storage writes, or prohibited references',()=>{
 const root=new URL('../js/gfx/street/',import.meta.url);
 for(const file of fs.readdirSync(root))if(file.endsWith('.js')){
  const s=fs.readFileSync(new URL(file,root),'utf8');
  for(const re of [/Math\.random/,/fetch\s*\(/,/XMLHttpRequest/,/localStorage\.(setItem|removeItem|clear)/,/Google|Street View|audit\//])assert.doesNotMatch(s,re,file);
 }
});
