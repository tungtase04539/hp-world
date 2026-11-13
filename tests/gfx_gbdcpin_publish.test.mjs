await import('./net/register.mjs');
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';

const read=file=>fs.readFileSync(new URL('../'+file,import.meta.url),'utf8');
const catalog=JSON.parse(read('content/gfx/materials.json'));
const manifest=JSON.parse(read('content/gfx/textures.json'));
const rows=catalog.decals.filter(row=>row.pkg==='XD3D');
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
const files=manifest.files.filter(file=>/^assets(?:_lite)?\/gfx\/tex\/xd3d\//.test(file.path));
const {producerState,producerPlan,rendererDouble,libraryDouble}=await import('./fixtures/gfx_xb5b6/scene.mjs');
const {buildStreetDecals}=await import('../js/gfx/street/decal_render.js');

test('GBDCpin manifest publishes every street decal row',()=>{
 assert.equal(rows.length,6);
 const paths=new Set(manifest.files.map(file=>file.path));
 for(const row of rows){
  const published=manifest.rows.find(entry=>entry.uid===row.uid);
  const ok=published?.kind==='decal'&&['full','lite'].every(variant=>paths.has(published.maps?.albedo?.[variant]));
  assert.ok(ok,'GBDCpin unpublished '+row.uid);
 }
});

test('GBDCpin twelve pinned KTX2 blobs match manifest bytes, SHA-256 and magic',()=>{
 const pin=read('js/assets.js').match(/export const ASSETS_SHA = '([a-f0-9]{40})'/)?.[1];
 assert.equal(pin,'29f55cf8c9503df4a52d5a077bcf6a0fbc598787');assert.equal(files.length,12);
 const magic=Buffer.from([0xab,0x4b,0x54,0x58,0x20,0x32,0x30,0xbb,0x0d,0x0a,0x1a,0x0a]);
 for(const file of files){
  const blob=execFileSync('git',['cat-file','blob',pin+':'+file.path],{cwd:new URL('../',import.meta.url),timeout:10000,maxBuffer:2*1024*1024});
  assert.equal(blob.length,file.bytes,file.path);assert.equal(hash(blob),file.sha256,file.path);assert.deepEqual(blob.subarray(0,12),magic,file.path);
 }
});

test('GBDCpin removing only XD3D additions recovers the pinned base manifest bytes',()=>{
 const stripped=structuredClone(manifest);
 stripped.rows=stripped.rows.filter(row=>!row.uid.startsWith('XD3D/'));
 stripped.files=stripped.files.filter(file=>!/^assets(?:_lite)?\/gfx\/tex\/xd3d\//.test(file.path));
 assert.equal(manifest.rows.length-stripped.rows.length,6);assert.equal(manifest.files.length-stripped.files.length,12);
 assert.equal(hash(JSON.stringify(stripped,null,2)+'\n'),'92f3092f542647d5b9f150ab5ce4884ab3c99ca055bad6c489f2b3e3bf3d54ed');
});

for(const profile of ['T2M','T1'])test('GBDCpin real manifest producer publication at '+profile,async()=>{
 const plan=producerPlan(producerState(),profile),env=libraryDouble(profile);
 const api=buildStreetDecals(plan,{...env,renderer:rendererDouble(),texManifest:manifest});
 try{
  await api.ready;const stats=api.frameStats();assert.ok(stats.planned>0);
  for(const key of ['missingArt','invalid','orphaned','capDisabled','poolSplits'])assert.equal(stats[key],0,key);
  if(profile==='T2M'){assert.ok(stats.rendered>0);assert.equal(stats.rendered,stats.retained);assert.equal(stats.policyDisabled,0);}
  else{assert.equal(stats.rendered,0);assert.equal(stats.policyDisabled,stats.planned-stats.orphaned);assert.equal(env.refs.acquire,0);}
 }finally{api.dispose();for(const material of env.materials.values())material.dispose();}
 assert.equal(env.leases.size,0);
});
