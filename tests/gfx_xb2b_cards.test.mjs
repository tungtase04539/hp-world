import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {DataArrayTexture} from 'three';
import {textureBytes} from '../js/gfx/stats.js';
import {fixture,families,catalog} from './fixtures/gfx_xb2a/inputs.mjs';
const createArray=(data,w,h,d)=>new DataArrayTexture(data,w,h,d);
test('XB2b card planning deterministic and every synthetic wall resolves',async()=>{
 const {planCards}=await import('../tools/gfx/bake_kit_cards.mjs');const {cardSurfaces,cardAddress}=await import('../js/gfx/kits/cards.js');
 const inputs=families.map(f=>fixture(f)),a=await planCards({inputs,materials:catalog}),b=await planCards({inputs,materials:catalog});assert.equal(JSON.stringify(a),JSON.stringify(b));assert.equal(a.published,false);assert.equal(a.coverage.exactShare,1);assert.deepEqual(a.coverage.nearest,[]);
 for(const input of inputs)for(const s of cardSurfaces(input,{catalog})){assert.ok(cardAddress(a,s.key),s.key);}
 for(const profile of Object.values(a.profiles))for(const caps of Object.values(profile.caps)){assert.equal(caps.fits,caps.bytes<=profile.limitBytes);assert.ok(caps.bytes>0);}
});
test('XB2b fallback is allocated RGBA8 with X0b byte parity; failures replace both maps',async()=>{
 const {planCards}=await import('../tools/gfx/bake_kit_cards.mjs');const {loadCardCatalog}=await import('../js/gfx/kits/cards.js');const c=await planCards({inputs:[fixture('tube_old'),fixture('fr_shop')],materials:catalog});
 for(const profile of ['T3','T2','T2M','T1','T0']){const x=loadCardCatalog({catalog:c,profile,textures:{createDataArrayTexture:createArray}}),arrays=await x.arrays;assert.equal(x.fallback,true);assert.equal(x.stats().bytes,Object.values(arrays).reduce((n,s)=>n+Object.values(s).reduce((n,t)=>n+textureBytes(t),0),0));assert.ok(x.stats().bytes<=c.profiles[profile].limitBytes);for(const set of c.sets)for(const l of set.layers){const address=x.layerOf(l.key);assert.ok(address);assert.equal(arrays[address.set].albedoA.colorSpace,'srgb');assert.equal(arrays[address.set].nrao.colorSpace,'');const pixels=arrays[address.set].albedoA.image.data;assert.deepEqual([...pixels.slice(0,3)],l.albedo.map(v=>Math.round(v*255)),l.key+' token wall colour');}}
 c.published=true;const x=loadCardCatalog({catalog:c,profile:'T3',textures:{createDataArrayTexture:createArray,load:async()=>{throw Error('missing');}}});await x.arrays;assert.equal(x.fallback,true);assert.ok(x.stats().reason);
});
test('XB2b full core plan coverage, exact dimensions and budget gate agree',async()=>{
 const {planCards}=await import('../tools/gfx/bake_kit_cards.mjs');const c=await planCards();assert.ok(c.coverage.buildings>=44032);assert.ok(c.coverage.exactShare>=.99);assert.ok(c.coverage.wallAreaM2>0);assert.equal(c.gate.pass,Object.values(c.profiles).every(p=>Object.values(p.caps).every(c=>c.fits&&c.densityPass)));assert.ok(c.sources.plan);assert.ok(c.sources.kits);assert.ok(c.sources.materials);assert.ok(c.sources.bake);
});
test('XB2b planner CLI refuses an over-budget publication instead of lowering density',async()=>{
 const tmp=await fs.mkdtemp(path.join(os.tmpdir(),'xb2b-gate-'));
 try{const tool=new URL('../tools/gfx/bake_kit_cards.mjs',import.meta.url).pathname,out=path.join(tmp,'plan.json'),run=spawnSync(process.execPath,[tool,'--plan','--out',out],{timeout:60000,maxBuffer:4*1024*1024}),c=JSON.parse(await fs.readFile(out,'utf8'));assert.equal(run.error,undefined);assert.equal(c.gate.pass,false);assert.equal(run.status,2);assert.equal(c.profiles.T3.density,64);assert.equal(c.profiles.T1.density,16);assert.ok(c.profiles.T3.caps.desktop.whatFits.requiresOwner);const publish=spawnSync(process.execPath,[tool,'--plan','--published','--out',path.join(tmp,'published.js')],{timeout:60000,maxBuffer:4*1024*1024});assert.notEqual(publish.status,0);assert.match(publish.stderr.toString(),/DESIGN\/publish gate/);assert.equal(await fs.stat(path.join(tmp,'published.js')).then(()=>true,()=>false),false);
 }finally{await fs.rm(tmp,{recursive:true,force:true});}
});

test('XB2b every profile top mip is block-aligned and exact allocated bytes use X0e chains',async()=>{
 const {planCards}=await import('../tools/gfx/bake_kit_cards.mjs'),{predictFormat,chainBytes}=await import('../js/gfx/tex_formats.js');const c=await planCards({inputs:families.map(f=>fixture(f)),materials:catalog});
 for(const p of Object.values(c.profiles)){for(const s of p.sets){assert.equal(s.w%4,0);assert.equal(s.h%4,0);}for(const [name,caps]of Object.entries({desktop:{bptc:true,s3tc:true},phone:{astc:true,etc2:true}})){const bytes=p.sets.reduce((n,s,i)=>n+['albedoA','nrao'].reduce((n,m)=>n+chainBytes(s.w,s.h,s.levels,predictFormat(m,caps),c.sets[i].layers.length),0),0);assert.equal(bytes,p.caps[name].bytes);}}
});

test('XB2b data alpha is checked independently of the X0e RGB gate',async()=>{
 const {verifyCardCodes}=await import('../tools/qa/gfx/xb2b_probe.mjs'),{encodeKtx2}=await import('../tools/gfx/ktx2_pack.mjs'),{readRules}=await import('../tools/gfx/texproc.mjs');const w=128,h=64,data=new Uint8Array(w*h*4);for(let y=0;y<h;y++)for(let x=0;x<w;x++)data.set([180,160,140,128+16*Math.floor(x/16)],(y*w+x)*4);const reference={w,h,data,hasAlpha:true},bytes=await encodeKtx2([reference],'albedoA',await readRules(),{array:true}),good=await verifyCardCodes(bytes,[reference]);assert.equal(good.pass,true);assert.ok(good.rows.every(r=>r.interior>0&&r.mismatch===0));const bad={...reference,data:data.slice()};for(let i=3;i<bad.data.length;i+=4)bad.data[i]=128;assert.equal((await verifyCardCodes(bytes,[bad])).pass,false);
});
