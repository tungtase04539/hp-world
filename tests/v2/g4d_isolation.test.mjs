import test from 'node:test';
import {assertI1FoodIsolation} from './i1f_isolation.test.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
const root=new URL('../../',import.meta.url);
const own=['js/shared/v2/jobs/food/banh_da_cua.js','js/shared/v2/jobs/food/banh_mi_que.js','js/jobs4/food/banh_da_cua.js','js/jobs4/food/banh_mi_que.js'];
test('G4d flag off: no external game/server/phone entry imports pair modules',()=>{
 for(const f of own)assert.ok(fs.existsSync(new URL(f,root)),f);
 assertI1FoodIsolation();
});
test('G4d pure shared modules, frozen exports, inert mount imports',async()=>{
 for(const f of own){const s=fs.readFileSync(new URL(f,root),'utf8');assert.doesNotMatch(s,/\b(?:fetch|localStorage|setInterval|setTimeout|requestAnimationFrame)\s*\(/,f);
  if(f.includes('/shared/'))assert.doesNotMatch(s,/\b(?:document|window|fetch|localStorage)\b|node:|Date\.now|Math\.random/,f);
  const mod=await import(new URL(f,root));for(const [k,v]of Object.entries(mod))if(v&&['object','function'].includes(typeof v))assert.ok(Object.isFrozen(v),f+':'+k);
 }
});
test('G4d immutable G0 contracts remain byte-identical to dispatch',()=>{
 const pins=JSON.parse(fs.readFileSync(new URL('./fixtures/g4d_pins.json',import.meta.url)));
 assert.ok(own.every(f=>fs.existsSync(new URL(f,root))));
 for(const [f,hash]of Object.entries(pins))assert.equal(createHash('sha256').update(fs.readFileSync(new URL(f,root))).digest('hex'),hash,f);
});

test('G4d no entrypoint imports any jobs4/food/ module',()=>{
 assertI1FoodIsolation();
});
