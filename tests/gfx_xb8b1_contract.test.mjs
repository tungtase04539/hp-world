import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {classify,rules,legacyRS} from '../js/gfx/kits/types.js';
import {loadKits} from '../tools/gfx/xb1_lib/data.mjs';
import {CITYX_TILE,CITYX_BOUNDS,CITYX_CORE} from '../js/cityx_policy.js';
const rows=JSON.parse(fs.readFileSync(new URL('./fixtures/gfx_xb8b1/records.json',import.meta.url)));
const builder=()=>import('../tools/gfx/cityx_build.mjs');
test('XB8b1 frozen CITYX_TYPES is exactly XB1 legacy family projection',async()=>{
  const gen=await import('../tools/gen_cityx.mjs');
  assert.ok(gen.CITYX_TYPES,'CITYX_TYPES projection is exported');
  assert.ok(Object.isFrozen(gen.CITYX_TYPES));
  assert.deepEqual(gen.CITYX_TYPES,Object.fromEntries(Object.entries(rules.legacyByFamily).map(([family,v])=>[family,{...v}])));
  for(const r of rows){const t=classify(r);assert.equal(t.legacy.cityxCode,gen.CITYX_TYPES[t.family].cityxCode);if(r.rb)assert.equal(t.legacy.rsName,legacyRS(r));}
});
test('XB8b1 direct builder uses imported region defaults and a complete 60 m neighbourhood',async()=>{
  const {CITYX_REGION,planCityx}=await builder();
  assert.equal(CITYX_REGION.tile,CITYX_TILE);assert.equal(CITYX_REGION.coreRadius,CITYX_CORE);assert.deepEqual(CITYX_REGION.bounds,CITYX_BOUNDS);
  const kits=loadKits(),a=await planCityx({rows,kits}),b=await planCityx({region:CITYX_REGION,rows:rows.slice().reverse(),kits});
  assert.deepEqual(a.plan,b.plan);assert.equal(a.haloMeters,60);
  assert.ok(a.plan.every(p=>p.source==='band'||p.fadeIndex>a.coreCount));
  assert.equal(new Set(a.plan.map(p=>p.id)).size,a.plan.length);
  for(const p of a.plan){const r=rows.find(r=>r.id===p.id);assert.deepEqual(p.footprint,r.footprint);assert.equal(p.height,r.height);assert.equal(p.floors,r.floors);}
});
test('XB8b1 GFX2 schema rejects malformed roots, buffers and references',async()=>{
  const {validateCityxGfx}=await import('../tools/gfx/cityx_schema.mjs');
  for(const v of [null,{},[],{schema:'hp.gfx.cityx/1',tiles:[{key:'0,0',x:0,z:0,file:'../escape',sha256:'bad'}]}])assert.equal(validateCityxGfx(v).ok,false);
});

test('XB8b1 preserves the exact XB2 failure fixture and builds all required LODs',async()=>{
  const fixture=JSON.parse(fs.readFileSync(new URL('./fixtures/gfx_xb8b1/xb2_failure.json',import.meta.url)));
  const {prepare}=await import('../tools/gfx/xb1_lib/data.mjs');
  const {layout}=await import('../js/gfx/kits/grammar.js');
  const {buildLod1Chunks}=await import('../js/gfx/kits/lod1.js');
  const {buildLod2Chunks}=await import('../js/gfx/kits/lod2.js');
  const {planCards}=await import('../tools/gfx/bake_kit_cards.mjs');
  const materials=JSON.parse(fs.readFileSync(new URL('../content/gfx/materials.json',import.meta.url)));
  const kits=loadKits(),rec=prepare([fixture.rec],kits)[0],kitRaw=kits.raw[fixture.kitFamily],params=fixture.params;
  const lay=layout(rec,kitRaw,params),ground=lay.storeys.ground;
  lay.eave=rec.height;lay.storeys.upper=Array.from({length:rec.floors-1},()=>(rec.height-ground)/(rec.floors-1));
  const input={rec,kitRaw,params,lay,paints:kits.paints,catalog:materials},cards=await planCards({inputs:[input],materials});
  assert.equal(cards.gate.pass,true,'card planner accepts the non-core record');
  assert.deepEqual(rec.footprint,fixture.rec.footprint);
  assert.equal(rec.sourceId,fixture.source.uuid);
  for(const [fn,profile]of [[buildLod1Chunks,'T3'],[buildLod1Chunks,'T1'],[buildLod2Chunks,'T1']]){
    const built=fn(input,{profile,cards,catalog:materials});
    assert.ok(built.tris>0);
    for(const c of built.chunks){assert.ok(c.positions.every(Number.isFinite));assert.ok(c.index.every(i=>i>=0&&i<c.positions.length/3));}
    assert.deepEqual(rec.footprint,fixture.rec.footprint);assert.equal(rec.height,fixture.rec.height);assert.equal(rec.floors,fixture.rec.floors);
  }
});

test('XB8b1 triangulation fallback is a no-op on three previously working records',async()=>{
  const {buildCityxGfx}=await builder();
  const expected=['d74129668aa8ff229d3ac23b6a9302c8d2fcd482acb8cb3a702da1837f0dcea4','d97983582ad72ed45fc5bb88f2ff0e97c13d70ec87939220187668bb3f6a8f0e','e157ff2dc29166dadb8749981ac599697edeae1477bae65b1ff6a0b84642f1fd'];
  for(let i=0;i<3;i++){
    const a=await buildCityxGfx({rows:[rows[i]],buildGeometry:true});
    assert.equal(createHash('sha256').update(JSON.stringify(a.geometry)).digest('hex'),expected[i]);
  }
});

test('XB8b1 region callbacks supply synthetic land use, water and emitted roads',async()=>{
  const {CITYX_REGION,planCityx}=await builder();let land=0,wet=0,emit=0;
  const road={id:1,c:'r',pts:[[3500,0],[3600,0]]};
  const region={...CITYX_REGION,landuseAt(){land++;return 'industrial';},waterAt(){wet++;return false;},roadEmission(){emit++;return {roads:[road],alleys:[],areas:[]};}};
  const result=await planCityx({region,rows:[rows[0]]});
  assert.equal(emit,1);assert.equal(land,1);assert.equal(wet,1);assert.deepEqual(result.roads,[road]);assert.equal(result.rows[0].landuse,'industrial');
});

test('XB8b1 duplicate-boundary workaround retains source footprint and produces finite LODs',async()=>{
  const {buildCityxGfx}=await builder(),r=structuredClone(rows[0]);
  r.id='duplicate-boundary-regression';r.footprint.push([...r.footprint[0]]);r.frontEdge=r.footprint.length-1;
  const before=structuredClone(r.footprint),a=await buildCityxGfx({rows:[r],buildGeometry:true});
  assert.deepEqual(r.footprint,before);assert.deepEqual(a.plan[0].footprint,before);
  for(const kind of ['lod1T3','lod1T1','lod2'])for(const c of a.geometry[0][kind].chunks){assert.ok(c.positions.every(Number.isFinite));assert.ok(c.index.every(i=>i<c.positions.length/3));}
});

test('XB8b1 synthetic region emits its supplied road mesh through the file writer',async()=>{
  const {buildCityxGfx,CITYX_REGION}=await builder(),{gunzipSync}=await import('node:zlib'),{decodeCityxDocument,validateCityxGfx}=await import('../tools/gfx/cityx_schema.mjs'),os=await import('node:os'),path=await import('node:path');
  const r=structuredClone(rows[0]),x=Math.floor(r.cx/450),z=Math.floor(r.cz/450),key=`${x},${z}`,dir=fs.mkdtempSync(path.join(os.tmpdir(),'gfx2-region-'));
  r.cells=[key];const typed=(values,type,size)=>({type,size,data:Buffer.from(new globalThis[type](values).buffer).toString('base64')}),mesh={position:typed([x*450,2,z*450,x*450+5,2,z*450,x*450,2,z*450+5],'Float32Array',3),index:typed([0,1,2],'Uint32Array',1)};
  const cell={key,x,z,buildings:[[r.footprint,r.height,0,0xffffff,0x888888,2]],props:[],junctions:[],fronts:[[0,0,0,-1,-1]],alleys:[],nav:[],meshes:{roads:mesh,ground:mesh}};
  let emits=0;const region={...CITYX_REGION,owns:()=>true,ownership:()=> 'cityx',roadEmission(){emits++;return {roads:[],alleys:[],areas:[],cells:[cell]};},landuseAt:()=> 'green',waterAt:()=>false};
  try{const result=await buildCityxGfx({region,rows:[r],outDir:dir});assert.equal(emits,1);assert.equal(result.tiles.length,1);const c=decodeCityxDocument(JSON.parse(gunzipSync(fs.readFileSync(path.join(dir,result.tiles[0].file)))));assert.deepEqual(c.meshes.roads,mesh);assert.deepEqual(c.buildings[0][0],r.footprint);assert.equal(validateCityxGfx(result,{dir}).ok,true);}
  finally{fs.rmSync(dir,{recursive:true,force:true});}
});

test('XB8b1 validator measures real region callback results',async()=>{
  const {measureRegionCallbacks}=await import('../tools/qa/gfx/cityx_validate.mjs');
  const result=await measureRegionCallbacks();
  assert.equal(result.ok,true);assert.deepEqual(result.calls,{landuse:1,water:1,roads:1});
  assert.equal(result.landuse,'industrial');assert.equal(result.water,true);assert.equal(result.roadCount,1);
});

test('XB8b1 accepted source ownership survives clipping across the seam and bounds',async()=>{
  const {CITYX_REGION,planCityx}=await builder();
  for(const [cx,cz,key]of [[-198.194,3151.73,'-1,6'],[-1043.3125,1404.5625,'-3,3']]){
    const r={...structuredClone(rows[0]),sourceExact:true,sourceId:rows[0].id,cx,cz,cells:[key]};
    assert.equal(CITYX_REGION.owns([cx,cz],r),true);
    assert.equal(CITYX_REGION.ownership(r),'cityx');
    const result=await planCityx({rows:[r]});assert.equal(result.plan.length,1);assert.deepEqual(result.plan[0].footprint,r.footprint);
    assert.equal(result.plan[0].ownership,'cityx');
  }
});
