import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {brandHits} from '../tools/ci_brand_grep.mjs';
import {assemble,makeSlotVars,selfCheck,chooseFront,dropProps,shopfrontSlots} from '../js/gfx/kits/shopfront.js';
import {json,fixture} from './fixtures/gfx_xb2a/inputs.mjs';
test('XB2a D3-K committed source byte identity and brand gate',()=>{
 for(const row of json('content/gfx/shopfront/index.json').files){const b=fs.readFileSync(new URL('../content/gfx/shopfront/'+row.path,import.meta.url));assert.equal(b.length,row.bytes);assert.equal(createHash('sha256').update(b).digest('hex'),row.sha256);assert.equal(brandHits(b.toString()).length,0);}
});
test('XB2a D3-K reproduces full self-check matrix and triangle maxima',()=>{
 const got=selfCheck(),expected=json('tests/fixtures/gfx_xb2a/d3k_selfcheck.json');assert.deepEqual(got.errors,[]);assert.equal(got.combos,expected.combos);assert.deepEqual(got.maxTris,expected.maxTris);assert.deepEqual(got.signatures,expected.signatures);
});
test('XB2a D3-K drip, closure input, repetition and narrow-sidewalk props',()=>{
 const v=makeSlotVars(3.5,3.4,'tube_g1',{sideW:2.4});
 for(const state of ['open','closed']){const a=assemble(v,'banh_mi',{profile:'T3',state,pick:{closure:'shutter_alu',awning:'canvas',sign:'band'}});assert.ok(a.vars.ay-a.vars.aN*.22-.25>=2-1e-6);assert.equal(a.parts.some(p=>p.state==='closed'),state==='closed');}
 const props=[{id:'low',level:1,u:-1.1,n:.4,size:[.4,.5,.5]},{id:'high',level:4,u:1.2,n:1.2,size:[.6,1,.7]},{id:'door',level:2,u:0,n:.4,size:[.5,.5,.5]}];assert.deepEqual(dropProps(props,v).kept.map(p=>p.id),['low']);
 const chosen=[];for(let bay=0;bay<100;bay++){const c=chooseFront('repetition',bay,'tube_g1',chosen);assert.notEqual(c.signature,chosen.at(-1)?.signature);assert.ok(chosen.slice(-4).filter(p=>p.plugin===c.plugin).length<2);chosen.push(c);}
});
test('XB2a D3-K slot frames preserve XB1 centre and outward anchors',async()=>{
 const {layout}=await import('../js/gfx/kits/grammar.js');const f=fixture('tube_old');f.rec.rb.useName='shop';f.params.groundUse='shop';const lay=layout(f.rec,f.kitRaw,f.params),slots=shopfrontSlots(f.rec,lay);assert.ok(slots.length);for(const s of slots){assert.deepEqual(s.frame.origin,lay.shopfront.bays[0].frame.origin);for(const name of ['opening','shutterBox','awningHinge','signBand','bladeL','bladeR','plate','lampPair','sidewalkBand','spill'])assert.ok(s.anchors[name],name);}
});
test('XB2a D3-K blank sign panels preserve scheme colours and interior texture identities',async()=>{
 const {buildBuildingChunks}=await import('../js/gfx/kits/lod0.js'),{assembleBuilding}=await import('../js/gfx/kits/assemble.js'),{catalog}=await import('./fixtures/gfx_xb2a/inputs.mjs'),{createTokens}=await import('../js/gfx/materials/tokens.js');
 for(const scheme of ['red_yellow','blue_white']){const front=assemble(makeSlotVars(4,3.9,'tube_g1'),'banh_mi',{profile:'T3',pick:{sign:'band',scheme}});assert.equal(front.vars.scheme,json('content/gfx/shopfront/shopfront_plugins.json').signSchemes[scheme][0]);assert.ok(front.parts.some(p=>p.mod==='interior'&&p.texRef===front.pick.card));assert.ok(front.parts.filter(p=>p.m==='sign').every(p=>p.vars.scheme===front.vars.scheme));}
 const input=fixture('fr_shop'),assembly=assembleBuilding(input),built=buildBuildingChunks({...input,assembly},{profile:'T3',catalog}),tokens=createTokens(catalog);assert.ok(assembly.slots.every(s=>s.plugin&&s.pick.scheme&&s.signature));
 for(const part of assembly.parts.filter(p=>p.plugin&&p.matRef==='sign'&&p.colourRef==='$scheme')){const expected=tokens.tintFor(part.vars.scheme,part.material.row);const main=built.chunks.some(c=>c.paramGroups.some(g=>g.uid===part.material.uid&&g.paintHex===part.vars.scheme)),emit=built.emit.paramGroups.some(g=>g.paintHex===part.vars.scheme);assert.ok(main||emit,'sign scheme survives main or illuminated skin');assert.ok(expected.some(x=>x>0),'blank sign must carry its authored colour');}
});
