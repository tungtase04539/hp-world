import test from 'node:test';
import assert from 'node:assert/strict';
import {loadTables} from './harness.mjs';
import {brandHits} from '../../tools/ci_brand_grep.mjs';
import {FISH} from '../../js/shared/life2.js';
import {validateStreetEvent} from '../../js/shared/v2/events.js';
const names=['foods','recipes','fish','places','npc_index','events','so_index','transit','objects'];
const t={...loadTables(),...loadTables(undefined,names)};
function walk(v,fn){fn(v);if(v&&typeof v==='object')for(const child of Object.values(v))walk(child,fn);}
test('all nine S2 envelopes, localized text, finite numbers, no brands or emoji',()=>{
 for(const name of names){const table=t[name];assert.equal(table.version,1);assert.equal(table.owner,'G0');assert.ok(Object.keys(table.rowOwners).length);
  for(const [k,type]of Object.entries(table.schema)){assert.ok(Object.hasOwn(table,k));assert.equal(type==='array'?Array.isArray(table[k]):type==='number >= 0'?Number.isFinite(table[k])&&table[k]>=0:typeof table[k]===type,true,`${name}.${k}`);}
  for(const k of Object.keys(table))if(!['version','owner','schema','rowOwners'].includes(k))assert.ok(table.schema[k],`${name}.${k}`);
  assert.deepEqual(brandHits(JSON.stringify(table)),[],name);assert.doesNotMatch(JSON.stringify(table),/\p{Extended_Pictographic}/u);
  walk(table,v=>{if(typeof v==='number')assert.ok(Number.isFinite(v));if(v&&typeof v==='object'&&('vi'in v||'en'in v)){assert.equal(typeof v.vi,'string');assert.ok(v.vi.trim());assert.equal(typeof v.en,'string');assert.ok(v.en.trim());}});
  walk({...table,schema:null},v=>{if(v&&typeof v==='object')for(const [key,ref]of Object.entries(v))if(key.endsWith('Ref')&&typeof ref==='string'){let value=t;for(const p of ref.split('.'))value=value?.[p];assert.notEqual(value,undefined,`${name}.${key}: ${ref}`);}});
 }
});
test('foods, recipe reference costs, fish slots, ownership and empty placements',()=>{
 assert.equal(t.foods.rows.length,30);assert.equal(new Set(t.foods.rows.map(f=>f.id)).size,30);
 for(const f of t.foods.rows){assert.ok(t.jobs.rows.some(j=>j.id===f.jobId));assert.ok(t.so_index.rows.some(r=>r.id===f.soId));if(f.priceBand){assert.ok(f.priceBand.every(p=>Number.isSafeInteger(p)&&p>=0));assert.ok(f.priceBand[0]<=f.priceBand[1]);assert.ok(f.satiety.highQuality>=f.satiety.normal);}}
 assert.equal(t.foods.rows.find(f=>f.id==='tra_da').priceBand[0],3000);assert.deepEqual(t.foods.rows.find(f=>f.id==='ca_phe').priceBand,[15000,20000]);
 for(const r of t.recipes.rows){assert.equal(r.ingredientCost,Math.floor(r.salePrice*t.shops.ingredientsFraction));assert.equal(r.ingredientFractionRef,'shops.ingredientsFraction');assert.deepEqual(r.ingredients,[]);assert.deepEqual(r.steps,[]);}
 for(const job of t.jobs.rows.filter(j=>j.group==='food'))assert.ok(t.recipes.rows.some(r=>r.jobId===job.id),job.id);
 assert.equal(t.fish.rows.length,16);assert.equal(t.fish.rows.filter(r=>r.rare).length,4);assert.deepEqual(t.fish.rows.filter(r=>r.legacy).map(r=>r.legacy).sort(),FISH.map(r=>r.id).sort());assert.deepEqual(t.fish.seaRows,[]);
 for(const row of t.fish.rows){assert.ok(t.fish.waterKinds.includes(row.water),row.water);assert.ok(t.so_index.rows.some(r=>r.id===row.soId));if(row.legacy)assert.equal(row.price,FISH.find(r=>r.id===row.legacy).price);else assert.equal(row.catchRules,null);}
 assert.deepEqual(t.places.zones.map(z=>z.id),['K1','K2','K3','K4','K5','K6','K7','K8']);assert.equal(t.places.special[0].stallTarget,150);assert.equal(t.places.cartHotspotTarget,40);
 for(const row of [...t.places.zones,...t.places.special])assert.equal(row.pos,null);
 assert.deepEqual(t.places.cartHotspots,[]);assert.deepEqual(t.places.interiors,[]);assert.deepEqual(t.objects.positions,[]);assert.deepEqual(t.events.positions,[]);assert.deepEqual(t.events.variants,[]);
 assert.equal(t.events.rows.length,12);for(const r of t.events.rows)assert.equal(validateStreetEvent(r),true);
 assert.deepEqual(t.transit.routes.map(r=>r.id),['01','02','03']);for(const route of t.transit.routes){assert.equal(route.fare,7000);assert.equal(route.loop,true);assert.deepEqual(route.stops,[]);}assert.equal(t.transit.stopTarget,24);assert.equal(t.transit.ferry.fare,5000);assert.equal(t.transit.ferry.ownerReview,true);assert.deepEqual(t.transit.ferry.route,[]);
 const kinds=Object.fromEntries(t.objects.rows.map(r=>[r.id,r]));assert.equal(kinds.bench.targetCount,60);assert.equal(kinds.tea_stall.targetCount,30);assert.equal(kinds.vending.targetCount,20);assert.equal(kinds.fuel.targetCount,4);assert.equal(kinds.public_tap.targetCount,10);assert.equal(kinds.ward_board.targetCount,8);assert.equal(kinds.chess_table.additionalCount,2);assert.equal(kinds.court.additionalCount,1);
 for(const r of t.objects.rows)for(const ref of r.effects){let value=t;for(const p of ref.split('.'))value=value[p];assert.notEqual(value,undefined,ref);}
});
