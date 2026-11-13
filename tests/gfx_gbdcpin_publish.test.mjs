await import('./net/register.mjs');
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';

const root=fileURLToPath(new URL('../',import.meta.url));
const read=file=>fs.readFileSync(new URL('../'+file,import.meta.url));
const manifest=JSON.parse(read('content/gfx/textures.json'));
const catalog=JSON.parse(read('content/gfx/materials.json'));
const rows=catalog.decals.filter(row=>row.pkg==='XD3D');
const base='b4597dd7a10ca7b16e7b9091bb93e578a94bf5aa';
const blob=spec=>execFileSync('git',['cat-file','blob',spec],{cwd:root,maxBuffer:4*1024*1024});
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
const ids=['food_grease','market_litter','oil_drips','pole_base','quan_spill','wet_wash'].map(id=>'xd3_d_'+id);
const paths=['assets','assets_lite'].flatMap(dir=>ids.map(id=>dir+'/gfx/tex/xd3d/'+id+'.albedo.ktx2')).sort();
const {producerState,producerPlan,rendererDouble,libraryDouble}=await import('./fixtures/gfx_xb5b6/scene.mjs');
const {buildStreetDecals}=await import('../js/gfx/street/decal_render.js');

test('GBDCpin manifest publishes every street decal row',()=>{
 assert.equal(rows.length,6);
 const files=new Set(manifest.files.map(file=>file.path));
 for(const row of rows){
  // The publication boundary in decal_render.js requires a decal row and both files.
  const source=manifest.rows.find(source=>source.uid===row.uid);
  const ok=!!source&&source.kind==='decal'&&['full','lite'].every(key=>source.maps?.albedo?.[key]&&files.has(source.maps.albedo[key]));
  assert.ok(ok,'GBDCpin unpublished '+row.uid);
 }
});

test('GBDCpin twelve published KTX2 blobs match the current asset pin',()=>{
 const pin=read('js/assets.js').toString().match(/ASSETS_SHA = '([0-9a-f]{40})'/)?.[1];
 assert.ok(pin,'missing ASSETS_SHA');
 const files=manifest.files.filter(file=>file.path.includes('/gfx/tex/xd3d/'));
 assert.deepEqual(files.map(file=>file.path).sort(),paths);
 assert.equal(manifest.rows.length,173);assert.equal(manifest.files.length,490);
 const magic=Buffer.from([0xab,0x4b,0x54,0x58,0x20,0x32,0x30,0xbb,0x0d,0x0a,0x1a,0x0a]);
 for(const file of files){
  const bytes=blob(pin+':'+file.path);
  assert.equal(bytes.length,file.bytes,file.path+' bytes');
  assert.equal(sha(bytes),file.sha256,file.path+' SHA-256');
  assert.deepEqual(bytes.subarray(0,12),magic,file.path+' KTX2 magic');
 }
 for(const row of manifest.rows.filter(row=>row.uid.startsWith('XD3D/'))){
  assert.ok(ids.includes(row.uid.slice(5)));
  assert.equal(row.maps.albedo.full,'assets/gfx/tex/xd3d/'+row.uid.slice(5)+'.albedo.ktx2');
  assert.equal(row.maps.albedo.lite,'assets_lite/gfx/tex/xd3d/'+row.uid.slice(5)+'.albedo.ktx2');
 }
});

test('GBDCpin removes only the six XD3D rows and twelve files to recover BASE bytes',()=>{
 const stripped=structuredClone(manifest);
 stripped.rows=stripped.rows.filter(row=>!row.uid.startsWith('XD3D/'));
 stripped.files=stripped.files.filter(file=>!file.path.includes('/gfx/tex/xd3d/'));
 assert.equal(manifest.rows.length-stripped.rows.length,6);
 assert.equal(manifest.files.length-stripped.files.length,12);
 assert.equal(JSON.stringify(stripped,null,2)+'\n',blob(base+':content/gfx/textures.json').toString());
 for(const [values,key]of [[manifest.rows,'uid'],[manifest.files,'path']]){
  assert.deepEqual(values.map(row=>row[key]),values.map(row=>row[key]).sort((a,b)=>a.localeCompare(b)));
 }
});

for(const profile of ['T2M','T1'])test('GBDCpin '+profile+' producer uses the real publication manifest',async()=>{
 const plan=producerPlan(producerState(),profile),before=JSON.stringify(plan);
 assert.ok(plan.decals.length>0);
 const parents=new Set(['items','wires','facades','bikes','bikeRows','seats'].flatMap(key=>plan[key]??[]).concat(plan.input?.bays??[]).map(row=>row.id));
 const nonOrphans=plan.decals.filter(row=>parents.has(row.parentId)).length;
 assert.equal(nonOrphans,plan.decals.length);
 const environment=libraryDouble(profile);
 const api=buildStreetDecals(plan,{...environment,renderer:rendererDouble(),texManifest:manifest});
 try{
  await api.ready;
  const stats=api.frameStats();
  for(const key of ['missingArt','invalid','orphaned','capDisabled','poolSplits'])assert.equal(stats[key],0,profile+' '+key);
  if(profile==='T2M'){
   assert.ok(stats.retained>0);assert.equal(stats.retained,nonOrphans);
   assert.equal(stats.policyDisabled,0);assert.equal(stats.rendered,stats.retained);
  }else{
   assert.equal(stats.rendered,0);assert.equal(stats.policyDisabled,nonOrphans);
  }
  assert.deepEqual(stats.diagnostics,[]);
 }finally{
  api.dispose();for(const material of environment.materials.values())material.dispose();
 }
 assert.equal(environment.leases.size,0);
 assert.equal(JSON.stringify(plan),before);
});
