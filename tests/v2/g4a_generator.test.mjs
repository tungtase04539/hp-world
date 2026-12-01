import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {loadTables} from './harness.mjs';
import {buildFoodRows,editJsonValues,assertUnchanged} from '../../tools/v2/gen_g4_food.mjs';
const tables=loadTables(undefined,['foods','recipes','economy','shops']);
const tuning=JSON.parse(readFileSync(new URL('../../content/v2/jobs_food.json',import.meta.url),'utf8'));
const input=()=>structuredClone({...tables,idMap:tuning.idMap,defaults:tuning.defaults,hotBySlot:Object.fromEntries(tuning.foods.map(f=>[f.slot,f.hot]))});

test('G4a generator accepts placeholder and canonical IDs and derives allowed fields from injected G0 tables',()=>{
 const a=input(),b=input();for(const r of a.foods.rows)r.id=tuning.idMap.rows[r.slot-1].legacyId;
 const generated=buildFoodRows(a),again=buildFoodRows(b);assert.deepEqual(generated,again);
 assert.equal(generated.remainingRows.length,22);assert.deepEqual(generated.foods.rows.slice(0,12),tables.foods.rows.slice(0,12));
 assert.deepEqual(a.foods.rows.slice(12).map(f=>f.id),tuning.idMap.rows.slice(12).map(f=>f.legacyId));
 const changed=input();changed.economy.living.meal=[17003,47003];changed.shops.ingredientsFraction=.41;
 const out=buildFoodRows(changed);assert.deepEqual(out.foods.rows[12].priceBand,[17003,47003]);
 assert.equal(out.remainingRows.at(-1).salePrice,17003);assert.equal(out.remainingRows.at(-1).ingredientCost,Math.floor(17003*.41));
 assert.equal(out.foods.rows[12].satiety.normal,45);assert.equal(out.foods.rows[12].satiety.highQuality,60);
 for(const f of out.foods.rows.slice(12)){assert.equal(f.priceSource,'economy.living.meal');assert.equal(f.sangKhoai,changed.hotBySlot[f.slot]);}
 const bad=input();bad.foods.rows[25].id='wrong_food';assert.throws(()=>buildFoodRows(bad),/food|identity|input/i);
 delete bad.hotBySlot[26];assert.throws(()=>buildFoodRows(bad));
});

test('G4a surgical JSON edits preserve every unselected byte and reject malformed/missing/overlapping paths',()=>{
 const source='{\n  "rows" : [ { "id" : "old", "name":"escaped \\\" quote", "x":1e2 } ],\n  "remainingRows": []\n}\n';
 const edits=[{path:['rows',0,'id'],value:'canonical'},{path:['remainingRows'],value:[{id:'recipe_canonical'}]}];
 const out=editJsonValues(source,edits);
 assert.equal(out,'{\n  "rows" : [ { "id" : "canonical", "name":"escaped \\\" quote", "x":1e2 } ],\n  "remainingRows": [\n    {\n      "id": "recipe_canonical"\n    }\n  ]\n}\n');
 assert.equal(assertUnchanged(source,out,edits.map(e=>e.path)),true);
 assert.throws(()=>assertUnchanged(source,out.replace('1e2','100'),edits.map(e=>e.path)),/drift|byte|unauthorized/i);
 assert.throws(()=>editJsonValues(source,[{path:['absent'],value:1}]),/path|missing/i);
 assert.throws(()=>editJsonValues('{"x":1,"x":2}',[{path:['x'],value:3}]),/duplicate/i);
 assert.throws(()=>editJsonValues(source,[{path:['rows'],value:[]},{path:['rows',0,'id'],value:'a'}]),/overlap/i);
 assert.throws(()=>editJsonValues(source,[{path:['rows',0,'id'],value:NaN}]),/finite|JSON|value/i);
});
