import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import shipped from '../js/gfx/kits/cards_data.js';
import {catalogModule,planCards} from '../tools/gfx/bake_kit_cards.mjs';
import {expandCardCatalog,loadCardCatalog} from '../js/gfx/kits/cards.js';
import {fixture,families,catalog} from './fixtures/gfx_xb2a/inputs.mjs';

const expand=source=>expandCardCatalog(JSON.parse(source.match(/expandCardCatalog\((.*)\);/)[1]));

test('XB2b compact generation is byte-exact and preserves every runtime layer and allocation',async()=>{
 const full=await planCards({inputs:families.map(f=>fixture(f)),materials:catalog});
 const a=catalogModule(full),b=catalogModule(full),compact=await expand(a);
 assert.equal(a,b);
 assert.deepEqual(Object.keys(compact),Object.keys(full));
 assert.deepEqual(compact.profiles,full.profiles);
 assert.deepEqual(compact.coverage,full.coverage);
 for(const profile of Object.keys(full.profiles)){
  const before=loadCardCatalog({catalog:full,profile}),after=loadCardCatalog({catalog:compact,profile});
  await Promise.all([before.arrays,after.arrays]);
  assert.deepEqual(after.stats(),before.stats());
  for(const set of full.sets)for(const layer of set.layers){
   const address=after.layerOf(layer.key),original=before.layerOf(layer.key);
   assert.equal(address.set,original.set);
   assert.equal(address.layer,original.layer);
   for(const key of Object.keys(address.meta))assert.deepEqual(address.meta[key],original.meta[key],layer.key+'/'+key);
  }
 }
});

test('XB2b shipped catalogue fits 256 KiB and resolves all planned keys without tools',async()=>{
 const bytes=(await fs.stat(new URL('../js/gfx/kits/cards_data.js',import.meta.url))).size;
 assert.ok(bytes<=256*1024,String(bytes));
 assert.equal(shipped.published,false);
 const runtime=loadCardCatalog({catalog:shipped,profile:'T3'});
 await runtime.arrays;
 const full=await planCards();
 assert.equal(shipped.sets.length,full.sets.length);
 for(const set of full.sets)for(const layer of set.layers)assert.ok(runtime.layerOf(layer.key),layer.key);
 assert.deepEqual(shipped.profiles,full.profiles);
});
