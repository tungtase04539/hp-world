import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {STREET_KIT,STREET_RULES} from '../js/gfx/street/street_data.js';
import {validate,HEADER} from '../tools/gfx/street_rules.mjs';
import {resolveNx20Inputs} from './helpers/nx20_inputs.mjs';
const pins={
 "street_kit": {
  "sha256": "1979ee48daba85e54f7f211618e1f15ec2a0be2b4960cc2174994572d4a4302f",
  "semantic": "6419290d125956c6233a55f135fa4088f16b1681cf692ee659b8a5a1fb92e077"
 },
 "street_rules": {
  "sha256": "b6677af83283c7bd8976662f2aebd9f7f2e1c9f5b180b5d2d28a9414a56895f8",
  "semantic": "8776a4fc963be83e0a32f32d85b9c605785a3e32046ec7336e7c8b5ffa04a337"
 },
 "sign_system": {
  "sha256": "4d39a43d40e2def2f2aed18f7e54e86484ab5c394fc303612a6dff639026edd1",
  "semantic": "e0f3f99e3b4d2a43bdd8559a444f4b6bae0dbbd04c9a5bbf178dcab8ed75594e"
 }
};
const sha=s=>createHash('sha256').update(s).digest('hex');
test('XD3 pinned source values and counts, with checked original source comparison',t=>{
 const input=resolveNx20Inputs('xd3',{override:process.env.XD3_INPUT});t.after(input.dispose);
 const values=[];
 for(const [name,pin]of Object.entries(pins)){
  const d=JSON.parse(fs.readFileSync(new URL('../content/gfx/'+name+'.json',import.meta.url)));
  assert.equal(d.source.sha256[name+'.json'],pin.sha256);assert.equal(d.source.package,'XD3');assert.equal(d.source.generated,'2026-11-05');delete d.source;
  assert.equal(sha(JSON.stringify(d)),pin.semantic);values.push(d);
  const original=fs.readFileSync(input.dir+'/'+name+'.json');
  assert.equal(sha(original),pin.sha256);assert.deepEqual(d,JSON.parse(original));
 }
 assert.equal(values[0].items.length,67);assert.equal(Object.keys(values[0].material_classes).length,17);
 assert.equal(Object.keys(values[1].classes).length,6);assert.equal(Object.keys(values[1].caps.instances).length,5);
 assert.deepEqual(STREET_KIT,values[0]);assert.deepEqual(STREET_RULES,values[1]);validate(...values);
});
test('generated content is byte-stable and runtime has header and size bound',()=>{
 execFileSync(process.execPath,['tools/gfx/street_rules.mjs','--in','content/gfx','--check'],{timeout:30000});
 const b=fs.readFileSync(new URL('../js/gfx/street/street_data.js',import.meta.url));assert.ok(b.length<=120*1024);assert.ok(b.toString().startsWith(HEADER+'\n'));
});
test('validation rejects unresolved references and non-increasing radii',()=>{
 const signs=JSON.parse(fs.readFileSync(new URL('../content/gfx/sign_system.json',import.meta.url)));
 for(const [key,value]of [['t','invalid'],['m','invalid'],['c','invalid']]){const k=structuredClone(STREET_KIT);k.items[0].parts[0][key]=value;assert.throws(()=>validate(k,STREET_RULES,signs));}
 const r=structuredClone(STREET_RULES);r.caps.lod_radius_m.T3=[60,50,300];assert.throws(()=>validate(STREET_KIT,r,signs));
});
