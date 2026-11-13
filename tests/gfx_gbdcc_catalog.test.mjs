await import('./net/register.mjs');
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const read=file=>fs.readFile(new URL(file,import.meta.url),'utf8');
const json=async file=>JSON.parse(await read(file));
const catalog=await json('../content/gfx/materials.json');
const {STREET_RULES}=await import('../js/gfx/street/street_data.js');
const {createTokens,poolPlan}=await import('../js/gfx/materials/tokens.js');
const {allocateCapacities,selectRows,RESIDENCY_OPTIONS}=await import('../tools/gfx/material_budget.mjs');
const {producerState,producerPlan,rendererDouble,libraryDouble}=await import('./fixtures/gfx_xb5b6/scene.mjs');
const {buildStreetDecals}=await import('../js/gfx/street/decal_render.js');
async function ownedModule(file){
 const url=new URL(file,import.meta.url);
 try{return await import(url.href);}catch(error){if(error.code==='ERR_MODULE_NOT_FOUND'&&error.url===url.href)return {};throw error;}
}
const builder=await ownedModule('../tools/gfx/build_materials.mjs');
const render=await ownedModule('../js/gfx/street/render.js');
const decalRows=[...new Set(Object.values(STREET_RULES.ground_uses).flatMap(v=>Object.keys(v.decals??{})).concat(['xd3_d_pole_base','xd3_d_quan_spill','xd3_d_wet_wash','xd3_d_market_litter','xd3_d_oil_drips']))].sort();
const sourceFile='content/gfx/proc_decals.json';
const source=bytes=>({file:sourceFile,sha256:createHash('sha256').update(bytes).digest('hex')});
const encode=value=>builder.serial(value);
const proc=()=>json('../'+sourceFile);

test('GBDCc catalogue resolves every street decal row',()=>{
 for(const id of decalRows)assert.ok(catalog.decals.some(r=>r.id===id&&r.uid==='XD3D/'+id&&r.kind==='rgba'&&r.renderClass==='decal'&&r.use==='ground'),'GBDCc missing catalogue row '+id);
});

test('GBDCc procedural metadata matches the six-row shared contract',async()=>{
 const overlay=await proc(),provenance=await json('../content/gfx/provenance.json'),tokens=createTokens(catalog);
 assert.equal(overlay.schema,'hp.gfx.proc-decals/1');assert.equal(overlay.decision,'owner 2026-11-13: procedural Gate B decals');
 assert.equal(decalRows.length,6);assert.deepEqual(overlay.rows.map(r=>r.material.uid),decalRows.map(id=>'XD3D/'+id));
 const reference=catalog.decals.find(r=>r.uid==='XD5/dec_ground_oil1');
 for(const {material,provenance:p}of overlay.rows){
  const id=material.id;
  assert.deepEqual(material,{...reference,id,uid:'XD3D/'+id,pkg:'XD3D',worldSizeM:[1,1],roughOffset:/oil|algae|moss|damp/.test(id)?-.3:.1});
  assert.deepEqual(tokens.resolve(id),material);assert.deepEqual(tokens.resolve(material.uid),material);
  assert.deepEqual(p,{uid:material.uid,sourceKind:'procedural',generator:'tools/gfx/decal_gen.mjs',promptRef:'tools/gfx/decal_gen.mjs#'+id,ledgerTag:'proc:'+id,date:'2026-11-13',processing:'X0e texproc + KTX2 (84f610271238bf570c9c6b1914073439f872d878b7f09fcbed1bfd1e1ca49a18)',visualTextCheck:{by:'GBDC no-glyph generator (static scan)',at:'2026-11-13',result:'pass'}});
  assert.deepEqual(provenance.rows.find(r=>r.uid===p.uid),p);
 }
 assert.equal(catalog.decals.filter(r=>r.pkg==='XD3D').length,6);
});

test('GBDCc one compatible pool gains six resident rows with unchanged rounded capacity policy',async()=>{
 const residency=await json('../content/gfx/material_residency.json');
 assert.equal(residency.residencyOption,'reduced');assert.equal(residency.selection,'used');assert.equal(residency.pass,true);
 const rows=decalRows.map(id=>createTokens(catalog).resolve(id));
 const baseBytes={T0:{desktop:5943424,phone:3328640},T1:{desktop:16859200,phone:13181600},T2M:{desktop:44577920,phone:35658496},T2:{desktop:110279296,phone:91565312},T3:{desktop:178091136,phone:142424832}};
 for(const profile of ['T3','T2','T2M','T1','T0']){
  const skip=RESIDENCY_OPTIONS.reduced[profile],key=poolPlan(catalog.decals.find(r=>r.uid==='XD5/dec_ground_oil1'),profile,catalog,skip).key;
  assert.deepEqual([...new Set(rows.map(r=>poolPlan(r,profile,catalog,skip).key))],[key]);
  const selected=selectRows(catalog,catalog.families,profile).filter(r=>r.pkg==='XD3D');assert.equal(selected.length,profile==='T0'?0:6);
  for(const [caps,entry]of Object.entries(residency.profiles[profile])){
   assert.equal(entry.fits,true,profile+'/'+caps);
   const pool=entry.pools.find(p=>p.key===key);
   if(profile==='T0'){assert.equal(pool,undefined);assert.equal(entry.allocatedBytes,baseBytes[profile][caps]);continue;}
   // Pinned base 079a7d6: 47 rows, 60 slots. Six rows use the same pool;
   // 25% headroom and round4 require 68 slots, without changing the allocator.
   assert.ok(pool,key);assert.equal(pool.layers,47+6);assert.equal(pool.capacity,68);
   const before=allocateCapacities(entry.pools.map(p=>({...p,layers:p.key===key?p.layers-6:p.layers})),entry.limit,catalog.render.tableRows);
   assert.equal(before.fits,true);assert.equal(before.pools.find(p=>p.key===key).capacity,60);
   assert.equal(before.allocatedBytes,baseBytes[profile][caps]);assert.ok(entry.allocatedBytes>before.allocatedBytes);
  }
 }
});

test('GBDCc overlay is pure, ordered, idempotent and reconstructs committed bytes',async()=>{
 assert.equal(typeof builder.applyProcDecals,'function');
 const [bytes,pRaw,cRaw]=await Promise.all([read('../'+sourceFile),read('../content/gfx/provenance.json'),read('../content/gfx/materials.json')]);
 const p=JSON.parse(pRaw),overlay=JSON.parse(bytes),c=structuredClone(catalog);
 for(const o of [c,p])o.sources=o.sources.filter(s=>s.file!==sourceFile);
 c.decals=c.decals.filter(r=>r.pkg!=='XD3D');p.rows=p.rows.filter(r=>!r.uid.startsWith('XD3D/'));
 const inputs=JSON.stringify([c,p,overlay]);
 const updated=builder.applyProcDecals(c,p,overlay,source(bytes));
 assert.equal(JSON.stringify([c,p,overlay]),inputs);
 assert.equal(encode(updated.catalog),cRaw);assert.equal(encode(updated.provenance),pRaw);
 const twice=builder.applyProcDecals(updated.catalog,updated.provenance,overlay,source(bytes));
 assert.deepEqual(twice,updated);
 for(const values of [updated.catalog.decals,updated.provenance.rows])assert.deepEqual(values.map(r=>r.uid),values.map(r=>r.uid).sort((a,b)=>a.localeCompare(b)));
 for(const o of Object.values(updated)){assert.deepEqual(o.sources.filter(s=>s.file===sourceFile),[source(bytes)]);assert.deepEqual(o.sources.map(s=>s.file),o.sources.map(s=>s.file).sort((a,b)=>a.localeCompare(b)));}
});

test('GBDCc overlay rejects malformed documents and corrupted row contracts',async()=>{
 assert.equal(typeof builder.applyProcDecals,'function');
 const p=await json('../content/gfx/provenance.json'),overlay=await proc();
 for(const bad of [null,{},[],{...overlay,schema:'wrong'},{...overlay,rows:null}])assert.throws(()=>builder.applyProcDecals(catalog,p,bad),/^Error: INVALID_PROC_DECALS$/);
 const corruptions=[
  row=>{row.material.pkg='XD5';},row=>{row.material.uid='XD3D/wrong';},
  row=>{row.material.id='unknown';row.material.uid='XD3D/unknown';row.provenance.uid=row.material.uid;},
  row=>{row.material.tok='unknown';},row=>{row.material.kind='mat';},row=>{row.material.renderClass='wall';},row=>{row.material.use='facade.vertical';},
  row=>{row.provenance.uid='XD3D/wrong';},row=>{row.provenance.sourceKind='ai';},row=>{row.provenance.visualTextCheck.result='fail';},
  row=>{delete row.provenance.visualTextCheck.by;},row=>{delete row.provenance.visualTextCheck.at;},row=>{delete row.provenance.promptRef;},row=>{delete row.provenance.ledgerTag;},
 ];
 for(const corrupt of corruptions){const bad=structuredClone(overlay);corrupt(bad.rows[0]);assert.throws(()=>builder.applyProcDecals(catalog,p,bad),/^Error: INVALID_PROC_DECAL_ROW$/);}
 for(const row of [null,{}, {material:null,provenance:null}])assert.throws(()=>builder.applyProcDecals(catalog,p,{...overlay,rows:[row]}),/^Error: INVALID_PROC_DECAL_ROW$/);
 assert.throws(()=>builder.applyProcDecals(catalog,p,{...overlay,rows:[overlay.rows[0],overlay.rows[0]]}),/^Error: INVALID_PROC_DECAL_ROW$/);
});

test('GBDCc buildMaterials and CLI opt in after repairs while default output stays identical',async()=>{
 assert.equal(typeof builder.applyProcDecals,'function');
 const root=fileURLToPath(new URL('../',import.meta.url)),fixture=fileURLToPath(new URL('./fixtures/gfx_xb3/',import.meta.url));
 const tmp=await fs.mkdtemp(path.join(root,'.gbdcc-build-'));
 try{
  const options={design:fixture+'design',xd6:fixture+'xd6',kits:fixture+'kits'};
  const base=await builder.buildMaterials({...options,out:path.join(tmp,'base')});
  const implicit=await builder.buildMaterials({...options,out:path.join(tmp,'implicit'),procDecals:undefined});assert.deepEqual(implicit,base);
  for(const name of ['materials.json','provenance.json'])assert.equal(await fs.readFile(path.join(tmp,'base',name),'utf8'),await fs.readFile(path.join(tmp,'implicit',name),'utf8'));
  const material=structuredClone(base.materials[0]);
  const baseProvenance=JSON.parse(await fs.readFile(path.join(tmp,'base/provenance.json')));
  const repair={schema:'hp.gfx.material-repairs/1',rows:[{material,provenance:baseProvenance.rows.find(p=>p.uid===material.uid)}]};
  const repairs=path.join(tmp,'repairs.json');await fs.writeFile(repairs,JSON.stringify(repair));
  await promisify(execFile)(process.execPath,['tools/gfx/build_materials.mjs','--design',options.design,'--xd6',options.xd6,'--kits',options.kits,'--repairs',repairs,'--proc-decals',sourceFile,'--out',path.join(tmp,'cli')],{cwd:root,timeout:120000});
  const actual=JSON.parse(await fs.readFile(path.join(tmp,'cli/materials.json'))),p=JSON.parse(await fs.readFile(path.join(tmp,'cli/provenance.json')));
  assert.equal(actual.decals.filter(r=>r.pkg==='XD3D').length,6);assert.equal(p.rows.filter(r=>r.sourceKind==='procedural').length,6);
  assert.ok(actual.sources.some(s=>s.file==='content/gfx/material_repairs.json'));assert.ok(actual.sources.some(s=>s.file===sourceFile));
 }finally{await fs.rm(tmp,{recursive:true,force:true});}
});

test('GBDCc streetTexManifest respects explicit object/null, injected library and live inputs',async()=>{
 assert.equal(typeof render.streetTexManifest,'function');
 const manifest={rows:[],files:[]},live={rows:[{uid:'live'}]},shared={loadMaterialInputs:async()=>{throw Error('unexpected input load');}};
 assert.equal(await render.streetTexManifest({texManifest:manifest,library:{}},shared),manifest);
 assert.equal(await render.streetTexManifest({texManifest:null,library:{}},shared),null);
 assert.equal(await render.streetTexManifest({library:{}},shared),undefined);
 let loads=0;assert.equal(await render.streetTexManifest({}, {loadMaterialInputs:async()=>{loads++;return {texManifest:live};}}),live);assert.equal(loads,1);
 assert.equal(await render.streetTexManifest({}, {loadMaterialInputs:async()=>({})}),null);
});

test('GBDCc T2M producer renders synthetic publication and refuses isolated unpublished art',async()=>{
 const plan=producerPlan(producerState(),'T2M'),before=JSON.stringify(plan);
 assert.ok(plan.decals.length>0);assert.ok(plan.decals.every(d=>decalRows.includes(d.materialRow)));
 const rows=decalRows.map(id=>({uid:'XD3D/'+id,kind:'decal',maps:{albedo:{full:'assets/gfx/tex/xd3d/'+id+'.albedo.ktx2',lite:'assets_lite/gfx/tex/xd3d/'+id+'.albedo.ktx2'}}}));
 const published={rows,files:rows.flatMap(r=>Object.values(r.maps.albedo).map(path=>({path})))};
 const unpublished=await json('../content/gfx/textures.json');
 unpublished.rows=unpublished.rows.filter(row=>!row.uid.startsWith('XD3D/'));
 unpublished.files=unpublished.files.filter(file=>!/^assets(?:_lite)?\/gfx\/tex\/xd3d\//.test(file.path));
 for(const [name,texManifest]of [['synthetic',published],['unpublished',unpublished]]){
  const env=libraryDouble('T2M'),api=buildStreetDecals(plan,{...env,renderer:rendererDouble(),texManifest});
  try{
   await api.ready;const stats=api.frameStats();assert.ok(stats.retained>0);
   assert.equal(stats.invalid,0);assert.equal(stats.orphaned,0);assert.equal(stats.capDisabled,0);assert.equal(stats.poolSplits,0);
   if(name==='synthetic'){assert.equal(stats.missingArt,0);assert.equal(stats.rendered,stats.retained);assert.deepEqual(stats.diagnostics,[]);assert.ok(stats.cells.every(c=>c.pools.length===1));}
   else{assert.equal(stats.missingArt,stats.retained);assert.equal(stats.rendered,0);assert.equal(stats.diagnostics.length,stats.retained);assert.ok(stats.diagnostics.every(d=>d.reason==='unpublished-art'),JSON.stringify(stats.diagnostics));}
  }finally{api.dispose();for(const m of env.materials.values())m.dispose();}
  assert.equal(env.leases.size,0);
 }
 assert.equal(JSON.stringify(plan),before);
});
