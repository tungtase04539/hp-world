await import('./net/register.mjs');
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {execFileSync} from 'node:child_process';
const {pickPublishedVariant:pickVariant}=await import('../js/gfx/textures.js');
const {BUDGET}=await import('../js/gfx/budget.js');
const {poolPlan}=await import('../js/gfx/materials/tokens.js');
const gen=await import('../tools/gfx/decal_gen.mjs');
const root=new URL('../',import.meta.url);
const read=file=>JSON.parse(fs.readFileSync(new URL(file,root)));
const manifest=read('content/gfx/textures.json'),catalog=read('content/gfx/materials.json');
const budget={profiles:BUDGET,rules:catalog.render.texturePolicy};
const pin='29f55cf8c9503df4a52d5a077bcf6a0fbc598787';
const rows=manifest.rows.filter(r=>r.uid.startsWith('XD3D/'));
const blob=file=>execFileSync('git',['cat-file','blob',pin+':'+file],{cwd:root,timeout:10000,maxBuffer:2*1024*1024});
const size=b=>({w:b.readUInt32LE(20),h:b.readUInt32LE(24),levels:b.readUInt32LE(40)});

test('GBDCpinRF all six real publications select exact header mips for every profile',()=>{
 assert.equal(rows.length,6);
 for(const row of rows){
  const map=row.maps.albedo,headers=Object.fromEntries(['full','lite'].map(v=>[v,size(blob(map[v]))]));
  assert.deepEqual(map.variants,headers,row.uid+' generated variant dimensions');
  for(const profile of ['T3','T2','T2M','T1','T0']){
   const v=pickVariant(profile,row,budget),header=headers[v.file];
   assert.equal(Math.max(1,header.w>>v.skipLevels),v.w,row.uid+'/'+profile);
   assert.equal(Math.max(1,header.h>>v.skipLevels),v.h,row.uid+'/'+profile);
   assert.equal(header.levels-v.skipLevels,v.levels,row.uid+'/'+profile);
   if(profile==='T2M'){
    assert.equal(v.file,'full');assert.equal(v.w,512);assert.equal(v.levels,10);
    const plan=poolPlan(catalog.decals.find(r=>r.uid===row.uid),profile,catalog);
    assert.deepEqual([v.w,v.h,v.levels],[plan.w,plan.h,plan.levels]);
   }else if(profile==='T1'||profile==='T0'){assert.equal(v.file,'lite');assert.equal(v.skipLevels,0);}
  }
 }
});

test('GBDCpinRF explicit source sizes preserve profile caps and legacy selection',()=>{
 const row={uid:'fixture',kind:'decal',lite:256,maps:{albedo:{w:1024,h:1024}}};
 assert.deepEqual(pickVariant('T2M',row,budget),{file:'lite',topSize:512,skipLevels:0,w:512,h:512,levels:10});
 row.maps.albedo.variants={full:{w:1024,h:1024,levels:11},lite:{w:256,h:256,levels:9}};
 assert.deepEqual(pickVariant('T2M',row,budget),{file:'full',topSize:512,skipLevels:1,w:512,h:512,levels:10});
 row.maps.albedo.variants.lite={w:512,h:512,levels:10};
 assert.equal(pickVariant('T2M',row,budget).file,'lite');
 row.maps.albedo.variants.lite={w:256,h:256,levels:8};
 assert.throws(()=>pickVariant('T2M',row,budget),/variant dimensions/i);
});

test('GBDCpinRF generator derives only six row contracts from immutable publication bytes',t=>{
 assert.equal(typeof gen.syncPublishedContract,'function');
 const directory=fs.mkdtempSync(new URL('./.gbdcpinrf-',import.meta.url));
 t.after(()=>fs.rmSync(directory,{recursive:true,force:true}));
 const file=directory+'/textures.json';fs.writeFileSync(file,JSON.stringify(manifest,null,2)+'\n');
 const before=fs.readFileSync(file,'utf8');
 const result=gen.syncPublishedContract(file,pin);
 assert.deepEqual(result,{changed:false,rows:6,files:12});assert.equal(fs.readFileSync(file,'utf8'),before);
 const stale=structuredClone(manifest);for(const row of stale.rows.filter(r=>r.uid.startsWith('XD3D/')))delete row.maps.albedo.variants;
 fs.writeFileSync(file,JSON.stringify(stale,null,2)+'\n');
 assert.deepEqual(gen.syncPublishedContract(file,pin),{changed:true,rows:6,files:12});
 assert.deepEqual(JSON.parse(fs.readFileSync(file)),manifest);
 const bad=structuredClone(stale);bad.files.find(f=>f.path.includes('/tex/xd3d/')).sha256='0'.repeat(64);
 fs.writeFileSync(file,JSON.stringify(bad));const damaged=fs.readFileSync(file,'utf8');
 assert.throws(()=>gen.syncPublishedContract(file,pin),/SHA256 mismatch/);assert.equal(fs.readFileSync(file,'utf8'),damaged);
});

test('GBDCpinRF live decal factory starts in the acquired pool without reserving an unrelated catalog pool',async t=>{
 const {createMaterialLibrary}=await import('../js/gfx/materials/library.js');
 const lib=createMaterialLibrary({profile:'T2M',catalog,residency:read('content/gfx/material_residency.json'),renderer:{initTexture(){}},textures:{ready:Promise.resolve(),info:()=>({caps:{etc2:true,astc:true}})}});
 let lease;t.after(()=>{if(lease)lib.release(lease);lib.dispose();});await lib.ready;
 const first=catalog.decals.find(r=>r.kind==='rgba'),row=catalog.decals.find(r=>r.uid==='XD3D/xd3_d_food_grease');
 const unused=lib.place(first.uid).poolKey;
 assert.equal(lib.info().pools.find(p=>p.key===unused).allocated,false);
 lease=await lib.acquire([row.uid]);
 const mesh=lib.decalBatch('rgba',2);
 assert.equal(mesh.material.userData.gfx.poolKey,lib.place(row.uid).poolKey);
 assert.equal(lib.info().pools.find(p=>p.key===unused).allocated,false);
});
