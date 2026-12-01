import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';
const read=p=>JSON.parse(fs.readFileSync(new URL(p,import.meta.url)));
const catalog=read('../content/gfx/materials.json'),candidates=read('./fixtures/gfx_xb9/candidates.json');
test('XB9 mapping uses only committed XB9 XD5 tint rows and enum decisions',()=>{
 const m=read('../content/gfx/lm_materials.json');assert.equal(m.schema,'hp.gfx.lm_materials/1');
 assert.deepEqual(Object.keys(m).sort(),['excluded','modules','rows','schema']);
 assert.equal(Object.keys(candidates.rows).length,126);
 for(const [name,mod] of Object.entries(m.modules)){
  assert.equal(mod.age.provisional,true,name);assert.equal(mod.age.value,.5,name);
 }
 for(const [key,r] of [...Object.entries(m.rows),...Object.values(m.modules).flatMap(mod=>Object.entries(mod.rows??{}))]){
  assert.equal(r.mode,2,key);assert.ok(['class-match','closest-dE','tint-row'].includes(r.why),key);
  assert.equal(!!r.row+!!r.family,1,key);
  const rows=catalog.materials.filter(x=>r.row?x.uid===r.row:x.family===r.family);
  assert.ok(rows.length,key);for(const row of rows){assert.ok(candidates.rows[row.id],key);assert.equal(row.tint,true,key);}
 }
 const enums=['flat-untextured','night-glass','cutout-atlas','bronze-token','slate-token','sign','atlas','portrait','banner','hedge','paving','instanced','double-sided','raw-uv','uv-authored','tint-unsupported','budget'];
 for(const [key,r] of Object.entries(m.excluded)){assert.ok(enums.includes(r),key);assert.ok(!m.rows[key],key);}
});
test('XB9 mapping covers real builders on both tiers and excludes stretched authored UV',()=>{
 const m=read('../content/gfx/lm_materials.json');
 for(const tier of [3,1]){
  const run=spawnSync(process.execPath,['tools/qa/gfx/xb9_audit.mjs','--census','--tier',String(tier)],{encoding:'utf8',timeout:40000,maxBuffer:4*1024*1024});
  assert.equal(run.status,0,run.stderr);const data=JSON.parse(run.stdout.split('XB9_JSON ')[1]);
  for(const [name,mod] of Object.entries(data.modules)){
   assert.ok(m.modules[name]);
   for(const b of mod.buckets){const selected=m.modules[name].rows?.[b.key]??m.rows[b.key];assert.ok(selected||m.excluded[b.key],name+':'+b.key);
    if(selected){assert.equal(b.eligible,true,name+':'+b.key);assert.ok(b.uv.badAreaShare<=.05,name+':'+b.key);}}
  }
 }
});
