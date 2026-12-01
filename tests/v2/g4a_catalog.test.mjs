import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {loadTables} from './harness.mjs';
import {createFoodCatalog,canonicalFoodId} from '../../js/shared/v2/jobs/food/catalog.js';

const read=p=>JSON.parse(readFileSync(new URL('../../'+p,import.meta.url),'utf8'));
const tables=loadTables(undefined,['foods','recipes','shops','economy','jobs']);
const details=read('content/v2/jobs_food.json'),soFood=read('content/v2/so/am_thuc.json');
const inputs=()=>structuredClone({...tables,details,soFood});
const hash=v=>createHash('sha256').update(JSON.stringify(v,null,2)).digest('hex');
const rowBytes=(name,count)=>readFileSync(new URL(`../../content/v2/${name}.json`,import.meta.url),'utf8').match(/^    \{[\s\S]*?^    \}(?=,?\n)/gm).slice(0,count).join('\n');
function frozen(v){if(v&&typeof v==='object'){assert.ok(Object.isFrozen(v));for(const c of Object.values(v))frozen(c);}}

test('G4a catalogue joins exactly 30 dishes, recipes and authored links without mutating inputs',()=>{
 const data=inputs(),before=structuredClone(data),c=createFoodCatalog(data);
 assert.equal(c.foods.length,30,JSON.stringify(c));assert.equal(c.recipes.length,30);
 assert.equal(new Set(c.foods.map(x=>x.id)).size,30);assert.equal(new Set(c.recipes.map(x=>x.id)).size,30);
 assert.deepEqual(data,before);assert.equal(Object.isFrozen(data.foods),false);frozen(c);
 for(const f of c.foods){const authored=soFood.entries[f.slot-1];
  assert.equal(f.soId,`so.am_thuc.${authored.id}`);assert.equal(f.seller,authored.seller);assert.equal(f.teacher,authored.teacher);
  assert.equal(f.recipe,c.byRecipe[`recipe_${f.id}`]);assert.equal(c.byFood[f.id],f);
  assert.equal(f.recipe.ingredients.length>0,true);assert.equal(f.recipe.steps.length>0,true);
  assert.equal(f.recipe.ingredientCost,Math.floor(f.priceBand[0]*tables.shops.ingredientsFraction));
 }
 assert.equal(c.byFood.banh_ran.slot,26);assert.equal(c.byFood.banh_ran.name.vi,'Bánh rán nhân đỗ');
 assert.equal(c.byFood.dish_slot_26,undefined);
});

test('G4a stable IDs preserve both alias directions and reject forged maps',()=>{
 for(const row of details.idMap.rows){
  assert.equal(canonicalFoodId(row.id,details.idMap),row.id);
  assert.equal(canonicalFoodId(row.legacyId,details.idMap),row.id);
  assert.equal(details.idMap.idToAlias[row.id],row.legacyId);
 }
 for(const id of ['',null,42,'constructor','__proto__','dish_slot_12','dish_slot_31','missing'])assert.equal(canonicalFoodId(id,details.idMap),null);
 for(const alter of [d=>{d.aliasToId.dish_slot_26='bun_rieu';},d=>{d.idToAlias.banh_ran='dish_slot_25';},d=>{d.aliasToId.banh_ran='bun_rieu';}]){
  const map=structuredClone(details.idMap);alter(map);assert.equal(canonicalFoodId('banh_ran',map),null);
 }
});

test('G4a preserves seed data, resolves every ingredient/station/icon/plating and pins tuning composition',()=>{
 assert.equal(hash(tables.foods.rows.slice(0,12)),'f6f2dbb288def37b83994ec3563b06364733e4a9966e16b61e302c286e0fc3e4');
 assert.equal(hash(tables.recipes.rows),'79a75cf6267c2c64933ff9187bd93132ed630dd4bfd5be032a995b9c11ce53ec');
 // Raw row spans, including authored whitespace, are pinned separately from semantic hashes.
 assert.equal(createHash('sha256').update(rowBytes('foods',12)).digest('hex'),'95314f1dfc74750280386d0dcfcb0e8ec42af816978bc0552fda6c617fed41b2');
 assert.equal(createHash('sha256').update(rowBytes('recipes',8)).digest('hex'),'4f3b661cd78536459f9f51038c6a078eb44b9c9b2c81c5972685621c1cd1f234');
 assert.equal(tables.recipes.remainingRows.length,22);assert.equal(Object.keys(details.recipeDetails).length,30);
 const ingredients=new Set(details.ingredients.map(x=>x.id));assert.equal(ingredients.size,details.ingredients.length);
 for(const i of details.ingredients){assert.ok(i.name.vi);assert.ok(i.name.en);}
 for(const f of details.foods){const job=details.jobs[f.jobId],r=details.recipeDetails[f.recipeId];
  assert.equal(f.icon,job.icons[f.iconId].symbol);assert.match(f.icon,/^d2-dish-/);
  assert.equal(f.plating.key,f.id);assert.ok(f.plating.vessel.startsWith('vs.'));
  assert.ok(f.stationIds.length);for(const s of f.stationIds)assert.ok(job.stations[s]);
  for(const id of r.ingredients)assert.ok(ingredients.has(id),id);
  for(const s of r.steps){assert.ok(f.stationIds.includes(s.stationId));assert.ok(s.text.vi);assert.ok(s.text.en);}
  for(const p of f.plating.parts)for(const id of p.ingredientIds)assert.ok(r.ingredients.includes(id));
 }
 assert.deepEqual(Object.keys(details.jobs).sort(),tables.jobs.rows.filter(j=>j.group==='food').map(j=>j.id).sort());
 for(const job of Object.values(details.jobs)){
  assert.ok(job.beats.length);assert.ok(job.ranks.hoc_viec);assert.ok(job.controls.touch);assert.ok(job.layout);
  assert.ok(job.provenance.sources['D5/data/minigames.json']);assert.equal(job.cueLeadMs,details.defaults.cueLeadMs);
 }
 assert.equal(details.jobs.phu_bep.beats.find(b=>b.id==='cut').tol.perfect,70);
 assert.equal(details.jobs.banh_da_cua.beats.find(b=>b.id==='pound').tol.good,160);
 assert.deepEqual(details.jobs.banh_mi_que.ranks.tho.sticks,[6,6]);
 assert.deepEqual(details.jobs.ca_phe.ranks.tho.phins,[2,4]);
 assert.deepEqual(details.jobs.nem_cua_be.roles,['tron','cuon_a','cuon_b','ran']);
 assert.equal(details.jobs.banh_da_cua.ranks.tho.rieuWindowMs,6000);
 assert.equal(details.jobs.banh_da_cua.ranks.tho_ca.rieuWindowMs,4000);
 assert.deepEqual(details.jobs.banh_da_cua.parameters.poundStrokes,[8,16]);
 assert.equal(details.jobs.nem_cua_be.parameters.restMs,20000);
 assert.deepEqual(details.jobs.nem_cua_be.parameters.foldDirections,['up','right','left','up','up']);
 assert.deepEqual(details.jobs.ca_phe.parameters.dripIntervalMs,[1000,2000]);
 assert.equal(details.jobs.tra_da.parameters.spillAbove,.98);
 assert.deepEqual(details.jobs.phu_bep.parameters.foods.pho_bo.durationWindowMs,[6000,10000]);
 assert.deepEqual(details.jobs.phu_bep.parameters.foods.bun_ca_cay.durationWindowMs,[5000,8000]);
 assert.deepEqual(details.jobs.phu_bep.parameters.foods.banh_da_tron.durationWindowMs,[10000,15000]);
 assert.equal(details.jobs.phu_bep.parameters.foods.mien_ga.targetState,'soft');
 assert.equal(details.jobs.phu_bep.parameters.foods.mien_ga.durationWindowMs,undefined);
 const factory={tables,catalog:createFoodCatalog(inputs()),tuning:details};
 assert.equal(factory.tuning.jobs.tra_da.id,'tra_da');assert.ok(factory.catalog.byFood.tra_da);
});

test('G4a derives recipe quotes from changed valid prices/fraction, without stale seed cost constants',()=>{
 const data=inputs();data.foods.rows[0].priceBand=[19001,49001];data.shops.ingredientsFraction=.42;
 const c=createFoodCatalog(data);assert.equal(c.recipes.length,30,JSON.stringify(c));
 assert.equal(c.byRecipe.recipe_banh_da_cua.salePrice,19001);
 assert.equal(c.byRecipe.recipe_banh_da_cua.ingredientCost,Math.floor(19001*.42));
 assert.equal(c.byRecipe.recipe_mien_ga.ingredientCost,Math.floor(data.foods.rows[29].priceBand[0]*.42));
});

test('G4a catalogue fails closed on missing, duplicate, cross-linked and malformed references',()=>{
 const cases=[
  d=>d.foods.rows.pop(),d=>d.foods.rows.push(d.foods.rows[0]),d=>{d.foods.rows[29].id='dish_slot_30';},
  d=>d.recipes.remainingRows.pop(),d=>d.recipes.remainingRows.push(d.recipes.rows[0]),
  d=>{d.recipes.rows[0].learnEntry='so.am_thuc.mon02';},d=>{d.recipes.rows[0].jobId='phu_bep';},
  d=>{delete d.details.recipeDetails.recipe_mien_ga;},d=>{d.details.recipeDetails.recipe_mien_ga.ingredients.push('absent');},
  d=>{d.details.recipeDetails.recipe_mien_ga.steps[0].stationId='absent';},
  d=>{d.details.foods[0].iconId='absent';},d=>{d.details.foods[0].recipeId='recipe_mien_ga';},
  d=>{d.details.foods[0].plating.vessel='';},d=>{d.details.ingredients.push(d.details.ingredients[0]);},
  d=>{d.details.foods[0].plating.parts[0].ingredientIds=['absent'];},d=>{d.soFood.entries[0].jobLink='ca_phe';},
  d=>{d.details.jobs.phu_bep.icon='d2-job-absent';},d=>{d.details.jobs.nem_cua_be.parameters.mixComponentIds[0]='absent';},
  d=>{delete d.details.jobs.phu_bep.parameters.foods.mien_ga;},
  d=>{d.foods.rows[0].extra={invalid:NaN};},d=>{d.details.foods[0].plating.vessel='vs.absent';},
  d=>{const steps=d.details.recipeDetails.recipe_mien_ga.steps;steps[0].id=d.details.recipeDetails.recipe_banh_da_cua.steps[0].id;d.details.foods[29].steps[0]=steps[0].id;},
  d=>{d.soFood.entries[0].teacher=null;},d=>d.soFood.entries.pop(),
  d=>{d.shops.ingredientsFraction=Infinity;},d=>{d.shops.ingredientsFraction=-1;},d=>{d.foods.rows[0].priceBand=[NaN,45000];}
 ];
 for(const alter of cases){const data=inputs();alter(data);const r=createFoodCatalog(data);assert.equal(r.ok,false,alter.toString());frozen(r);}
 assert.equal(createFoodCatalog(null).ok,false);
});
