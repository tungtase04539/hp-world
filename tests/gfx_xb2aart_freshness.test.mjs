import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {pathToFileURL,fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {spawnSync} from 'node:child_process';
const root=process.env.XB2AART_ROOT??fileURLToPath(new URL('../',import.meta.url));
const imp=p=>import(pathToFileURL(path.join(root,p)).href),sha=x=>createHash('sha256').update(x).digest('hex');

test('XB2aART geometry closure hashes every static dependency and authored kit/front file',async()=>{
 const api=await imp('tools/gfx/kit_plan.mjs');assert.equal(typeof api.kitGeometry,'function');
 const original=api.kitGeometry(root),temp=fs.mkdtempSync(path.join(os.tmpdir(),'kit-geometry-'));
 try{
  assert.ok(original.files.includes('js/gfx/kits/assemble.js'));
  assert.ok(original.files.includes('js/gfx/kits/skeleton.js'));
  assert.ok(original.files.includes('content/gfx/shopfront/shopfront_slot.json'));
  assert.ok(!original.files.includes('js/gfx/kits/variant.js'));
  assert.ok(!original.files.includes('content/gfx/material_residency.json'),
   'pool-address policy pins cards and must stay outside the static geometry hash');
  const xb1=Object.keys((await imp('js/gfx/kits/plan_core_data.js')).default.sources.xb1Files);
  for(const file of [...original.files,...xb1]){const dest=path.join(temp,file);fs.mkdirSync(path.dirname(dest),{recursive:true});fs.copyFileSync(path.join(root,file),dest);}
  assert.equal(api.kitGeometry(temp).sha256,original.sha256);
  for(const file of original.files){const dest=path.join(temp,file),bytes=fs.readFileSync(dest);fs.appendFileSync(dest,'\n');assert.notEqual(api.kitGeometry(temp).sha256,original.sha256,file);fs.writeFileSync(dest,bytes);}
  const module='js/gfx/kits/xb2aart_test_dependency.js',lod=path.join(temp,'js/gfx/kits/lod0.js');
  fs.writeFileSync(path.join(temp,module),'export const value=1;\n');fs.appendFileSync(lod,"\nimport './xb2aart_test_dependency.js';\n");
  assert.ok(api.kitGeometry(temp).files.includes(module),'closure follows new static imports without a hand list');
 }finally{fs.rmSync(temp,{recursive:true,force:true});}
});

test('XB2aART committed plan and catalogue close the geometry SHA chain',async()=>{
 const {kitGeometry}=await imp('tools/gfx/kit_plan.mjs'),plan=(await imp('js/gfx/kits/plan_core_data.js')).default,cards=(await imp('js/gfx/kits/cards_data.js')).default;
 assert.equal(typeof kitGeometry,'function');
 assert.equal(plan.sources.kitGeometry,kitGeometry(root).sha256,'LOD0 changed: regenerate plan and catalogue');
 assert.deepEqual(cards.sources.kitFiles,plan.sources);
 assert.equal(cards.sources.plan,sha(fs.readFileSync(path.join(root,'js/gfx/kits/plan_core_data.js'))));
});

test('XB2aART stale plan sources select both token maps before loading published files',async()=>{
 const {loadCardCatalog}=await imp('js/gfx/kits/cards.js'),catalog=structuredClone((await imp('js/gfx/kits/cards_data.js')).default);
 catalog.published=true;let loads=0;
 const stale=loadCardCatalog({catalog,planSources:{...catalog.sources.kitFiles,kitGeometry:'stale'},textures:{load(){loads++;throw Error('must not fetch stale cards');}}});
 await stale.arrays;assert.equal(stale.fallback,true);assert.equal(stale.stats().reason,'stale');assert.equal(loads,0);assert.ok(stale.stats().bytes>0);
 const reordered=Object.fromEntries(Object.entries(catalog.sources.kitFiles).reverse()),same=loadCardCatalog({catalog:{...catalog,published:false},planSources:reordered});
 await same.arrays;assert.equal(same.stats().reason,'unpublished','dictionary key order is immaterial');
});

test('XB2aART planner and CLI refuse a bake with stale recorded plan sources',async()=>{
 const {planCards}=await imp('tools/gfx/bake_kit_cards.mjs');
 const stale={sources:{kitFiles:{kitGeometry:'old'},plan:'old'},sets:[],bake:{sample:true,encode:[]}};
 await assert.rejects(planCards({inputs:[],baked:stale}),/stale.*bake|bake.*stale/i);
 const temp=fs.mkdtempSync(path.join(os.tmpdir(),'kit-bake-'));
 try{
  const file=path.join(temp,'stale.json');fs.writeFileSync(file,JSON.stringify(stale));
  const r=spawnSync(process.execPath,['tools/gfx/bake_kit_cards.mjs','--plan','--from-bake',file,'--out',path.join(temp,'refused.js')],{cwd:root,encoding:'utf8',timeout:20000});
  assert.notEqual(r.status,0);assert.match(r.stderr,/stale.*bake|bake.*stale/i);assert.equal(fs.existsSync(path.join(temp,'refused.js')),false);
 }finally{fs.rmSync(temp,{recursive:true,force:true});}
});

test('XB2aART runtime passes plan sources and cache signatures include the plan SHA',async()=>{
 const runtime=fs.readFileSync(path.join(root,'js/gfx/kits/runtime.js'),'utf8');
 assert.match(runtime,/loadCardCatalog\(\{[^\n]*planSources:s\.table\.sources/);
 const {kitCacheKey}=await imp('js/gfx/kits/cache.js');
 const signature={plan:'before',kits:'kit',materials:'mat',cards:'cards',code:'same',profile:'T1',lod:0,cell:'0,0'};
 assert.notEqual(kitCacheKey(signature),kitCacheKey({...signature,plan:'after'}));
 assert.match(runtime,/signature:\{plan:planSource\.sha/);
});
