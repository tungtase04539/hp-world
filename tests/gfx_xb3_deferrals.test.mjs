import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { createHash } from 'node:crypto';
import { buildMaterials } from '../tools/gfx/build_materials.mjs';

const exec=promisify(execFile),fixture=fileURLToPath(new URL('./fixtures/gfx_xb3/',import.meta.url));
const uid='XD5/wall_plaster_white_a',reason='DEFERRED_RESIDENCY_BUDGET';
const options={design:path.join(fixture,'design'),xd6:path.join(fixture,'xd6'),kits:path.join(fixture,'kits')};
const record={reason,by:'owner',at:'2026-11-07'};
async function writeDeferrals(file,rows){await fs.writeFile(file,JSON.stringify({schema:'hp.gfx.catalog-deferrals/1',rows}));}

test('XB3 --deferrals excludes an accepted row, omits provenance and records its source',async()=>{
 const tmp=await fs.mkdtemp(path.join(os.tmpdir(),'xb3-deferrals-'));
 try{
  const base=await buildMaterials({...options,out:path.join(tmp,'base')});
  assert.ok(base.materials.some(r=>r.uid===uid));assert.ok(!base.sources.some(s=>s.file==='tools/gfx/catalog_deferrals.json'));
  const deferrals=path.join(tmp,'deferrals.json'),out=path.join(tmp,'out');await writeDeferrals(deferrals,{[uid]:record});
  await exec(process.execPath,[fileURLToPath(new URL('../tools/gfx/build_materials.mjs',import.meta.url)),'--design',options.design,'--xd6',options.xd6,'--kits',options.kits,'--out',out,'--deferrals',deferrals]);
  const c=JSON.parse(await fs.readFile(path.join(out,'materials.json'))),p=JSON.parse(await fs.readFile(path.join(out,'provenance.json')));
  assert.deepEqual(c.materials,base.materials.filter(r=>r.uid!==uid));assert.deepEqual(c.decals,base.decals);
  assert.ok(!p.rows.some(r=>r.uid===uid));
  const baseProvenance=JSON.parse(await fs.readFile(path.join(tmp,'base/provenance.json')));
  assert.deepEqual(p.rows,baseProvenance.rows.filter(r=>r.uid!==uid));
  assert.deepEqual(c.exclusions.filter(r=>r.reason===reason),[{pkg:'XD5',id:'wall_plaster_white_a',file:'img/mat.png',reason,refused:true}]);
  const source={file:'tools/gfx/catalog_deferrals.json',sha256:createHash('sha256').update(await fs.readFile(deferrals)).digest('hex')};
  for(const document of [c,p])assert.deepEqual(document.sources.filter(s=>s.file===source.file),[source]);
 }finally{await fs.rm(tmp,{recursive:true,force:true});}
});

test('XB3 deferrals reject unknown and visually refused UIDs as stale',async()=>{
 const tmp=await fs.mkdtemp(path.join(os.tmpdir(),'xb3-stale-'));
 try{
  const deferrals=path.join(tmp,'deferrals.json'),out=path.join(tmp,'out');
  await writeDeferrals(deferrals,{'XD5/unknown':record});
  await assert.rejects(buildMaterials({...options,out,deferrals}),{message:'STALE_DEFERRAL:XD5/unknown'});
  await assert.rejects(fs.access(path.join(out,'materials.json')),{code:'ENOENT'});
  const design=path.join(tmp,'design');await fs.cp(options.design,design,{recursive:true});
  const file=path.join(design,'XD5/index.json'),index=JSON.parse(await fs.readFile(file));delete index.items.wall_plaster_white_a.qc;await fs.writeFile(file,JSON.stringify(index));
  await writeDeferrals(deferrals,{[uid]:record});
  await assert.rejects(buildMaterials({...options,design,out,deferrals}),{message:'STALE_DEFERRAL:'+uid});
 }finally{await fs.rm(tmp,{recursive:true,force:true});}
});

test('XB3 deferrals allow only the residency budget reason',async()=>{
 const tmp=await fs.mkdtemp(path.join(os.tmpdir(),'xb3-deferral-reason-'));
 try{
  const deferrals=path.join(tmp,'deferrals.json');await writeDeferrals(deferrals,{[uid]:{...record,reason:'NO_VISUAL_CHECK'}});
  await assert.rejects(buildMaterials({...options,out:path.join(tmp,'out'),deferrals}),{message:'INVALID_DEFERRAL_REASON:'+uid});
 }finally{await fs.rm(tmp,{recursive:true,force:true});}
});
