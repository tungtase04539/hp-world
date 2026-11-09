import test from 'node:test';
import assert from 'node:assert/strict';
import {fixture,families,catalog,json} from './fixtures/gfx_xb2a/inputs.mjs';
import {assembleBuilding,edgeFrames} from '../js/gfx/kits/assemble.js';
import {buildLod1Chunks,simplifiedRoof} from '../js/gfx/kits/lod1.js';
import {buildLod2Chunks} from '../js/gfx/kits/lod2.js';
import {planCards} from '../tools/gfx/bake_kit_cards.mjs';
import {layout} from '../js/gfx/kits/grammar.js';
import {cardWindowCells} from '../js/gfx/kits/lod1.js';
import {variantOf} from '../js/gfx/kits/variant.js';
import {materialPlacement} from '../js/gfx/kits/lod0.js';
import {poolPlan} from '../js/gfx/materials/tokens.js';

// Binding whole-building ceilings from the XD2 family specifications. Only old tubes
// and F10 prescribe smaller numeric LOD1 ceilings; other rows also have topology checks.
const limits={tube_old:16,tube_90s:2600,tube_new:2600,fr_shop:1800*3,fr_villa:6000,collective_old:30000,highrise_new:40000,port_warehouse:12000,civic:18000,market:14000,temple:22000,f10_suburban:40,f11_estate:6000,f12_roadside:12000};
for(const family of families)test('XB2b family topology, ceiling, party and roof parity: '+family,async()=>{
 const input=fixture(family),cards=await planCards({inputs:[input],materials:catalog});
 for(const profile of ['T3','T2','T2M','T1']){
  const built=buildLod1Chunks(input,{profile,cards,catalog});
  const ceiling=Math.min(limits[family],input.kitRaw.lod?.LOD0_budget_tris?.[profile]??Infinity);
  assert.ok(built.tris<=ceiling,profile+'/'+built.tris+' > '+ceiling);
  for(const chunk of built.chunks.filter(c=>c.kind==='card')){
   assert.ok(chunk.cardSets.length<=4);
   assert.equal(chunk.tris,chunk.cardFaces.length*2);
   for(const face of chunk.cardFaces)for(const patch of face.patches){
    const set=cards.sets.find(s=>s.id===chunk.cardSets[patch.bank]);
    assert.equal(set.layers[patch.layer].key,patch.key);
   }
  }
  if(family==='collective_old'||family==='port_warehouse')assert.equal(built.walls.length,4);
  if(family==='highrise_new'){
   // The pinned chamfered tower has eight edges and a separate parapet band.
   assert.equal(built.walls.length,8*(Math.ceil(input.rec.floors/4)+1));
   assert.ok(built.features.some(f=>f.kind==='crown-card-envelope'));
  }
  if(family==='tube_90s')assert.equal(built.features.filter(f=>f.kind==='balcony-row').length,input.rec.floors-1);
  if(family==='fr_shop')assert.ok(built.features.some(f=>f.kind==='cornice-prism'));
  if(family==='civic')assert.equal(built.features.filter(f=>f.kind==='plinth-strip').length,14);
  const reference=assembleBuilding({...input,profile:family==='temple'?'T1':profile,catalog}).roof;
  const roof=simplifiedRoof(input,{profile,catalog,level:1}).roof;
  assert.equal(roof.form,reference.form);
  assert.deepEqual(roof.faces.filter(f=>f.surface).map(f=>f.vertices),reference.faces.filter(f=>f.surface).map(f=>f.vertices));
  const party=fixture(family);
  party.lay.edges[1].role='party';party.rec.edgeRoles[1]='party';party.lay.edges[1].bays=[];
  party.rec.partyEaves={1:party.lay.eave+(party.lay.storeys.parapet??0)};
  const hidden=buildLod1Chunks(party,{profile,cards,catalog});
  assert.ok(!hidden.walls.some(w=>w.edge===1));
  assert.ok(!hidden.chunks.flatMap(c=>c.cardFaces??[]).flatMap(f=>f.cells).some(c=>c.edge===1));
  if(family==='tube_old')assert.ok(buildLod2Chunks(input,{profile,catalog}).tris<=12);
 }
});

test('XB2b skew rear steps retain upper facade planes and canonical opening identities',async()=>{
 const input=fixture('tube_old',1,[[0,0],[4.2,0],[4.8,18],[0,18]]);
 input.rec.area=81;input.rec.width=4.2;
 input.lay=layout(input.rec,input.kitRaw,input.params);
 const assembly=assembleBuilding({...input,catalog,profile:'T3'});
 assert.ok(assembly.massing);
 const cards=await planCards({inputs:[input],materials:catalog}),built=buildLod1Chunks(input,{profile:'T3',cards,catalog});
 const canonical=cardWindowCells(input,{profile:'T3',catalog,assembly}),mapped=built.chunks.flatMap(c=>c.cardFaces??[]).flatMap(f=>f.cells);
 assert.deepEqual([...new Set(mapped.map(c=>c.key))].sort(),canonical.map(c=>c.key).sort());
 for(const point of assembly.massing.upperFootprint){
  assert.ok(built.chunks.some(c=>Array.from({length:c.positions.length/3},(_,i)=>[c.positions[i*3],c.positions[i*3+2]]).some(p=>Math.hypot(p[0]-point[0],p[1]-point[1])<1e-4)));
 }
});

test('XB2b authored parcel boundaries and container rows survive without inventing land',async()=>{
 for(const family of ['fr_villa','port_warehouse']){
  const input=fixture(family),cards=await planCards({inputs:[input],materials:catalog});
  const empty=buildLod1Chunks(input,{profile:'T3',cards,catalog});
  assert.ok(!empty.features.some(f=>/boundary|container-row/.test(f.kind)));
  input.rec.parcelFootprint=[[-12,-12],[45,-12],[45,30],[-12,30]];
  input.rec.yardFootprint=input.rec.parcelFootprint;
  const source=assembleBuilding({...input,catalog,profile:'T3'}),built=buildLod1Chunks(input,{profile:'T3',cards,catalog});
  if(family==='fr_villa'){
   assert.ok(built.features.some(f=>f.kind==='boundary-wall-card'));
   assert.ok(built.features.some(f=>f.kind==='boundary-gate-card'));
  }else{
   const containers=source.parts.filter(p=>p.module==='yard-container'),rows=new Set(containers.map(p=>p.key.split(':')[2]));
   assert.ok(containers.length>rows.size);
   const merged=built.features.filter(f=>f.kind==='container-row-box');
   assert.equal(merged.length,rows.size);
   assert.equal(merged.reduce((n,f)=>n+f.sourceBoxes,0),containers.length);
   assert.ok(merged.every(f=>f.tris===12));
  }
  assert.ok(built.tris<=limits[family]);
 }
});

test('XB2b roadside petrol and site use their authored masses, within all tier caps',async()=>{
 for(const subkit of ['petrol','site']){
  const found=fixture('f12_roadside');
  found.params=variantOf(json('content/gfx/kits/variant/f12_roadside.json'),found.rec.variantSeed,0,{...found.rec.ctx,subkit});
  found.lay=layout(found.rec,found.kitRaw,found.params);
  const cards=await planCards({inputs:[found],materials:catalog});
  for(const profile of ['T3','T2','T2M','T1']){
   const built=buildLod1Chunks(found,{profile,cards,catalog});
   assert.ok(built.features.some(f=>f.kind==='roadside-'+subkit));
   assert.equal(built.walls.length,0);
   assert.ok(built.tris<=found.kitRaw.subkits[subkit].lod.LOD0_budget_tris[profile]);
  }
 }
});

test('XB2b cleared construction parcel has hoarding and no invented roof',async()=>{
 const input=fixture('f12_roadside');
 input.params=variantOf(json('content/gfx/kits/variant/f12_roadside.json'),input.rec.variantSeed,0,{...input.rec.ctx,subkit:'site',stages:'cleared_plot'});
 input.lay=layout(input.rec,input.kitRaw,input.params);
 const cards=await planCards({inputs:[input],materials:catalog});
 const built=buildLod1Chunks(input,{profile:'T3',cards,catalog});
 assert.equal(built.roofForm,'flat');
 assert.ok(built.tris>0);
 assert.ok(!built.chunks.some(c=>c.kitSurface==='roof'));
 assert.ok(built.chunks.every(c=>c.kitBld.every(v=>v===4*(input.rec.index+1)+1)));
});

test('XB2b T0 roadside retains T1 minimum site and petrol geometry',async()=>{
 for(const stages of ['cleared_plot','foundation','frame_rising','frame_brick','facade_finish','petrol']){
  const input=fixture('f12_roadside'),subkit=stages==='petrol'?'petrol':'site';
  input.params=variantOf(json('content/gfx/kits/variant/f12_roadside.json'),input.rec.variantSeed,0,{...input.rec.ctx,subkit,stages});
  input.lay=layout(input.rec,input.kitRaw,input.params);
  const cards=await planCards({inputs:[input],materials:catalog});
  const t0=buildLod1Chunks(input,{profile:'T0',cards,catalog}),t1=buildLod1Chunks(input,{profile:'T1',cards,catalog});
  assert.ok(t0.tris>0,stages);
  assert.equal(t0.walls.length,0,stages);
  assert.equal(t0.tris,t1.tris,stages);
  for(const key of ['positions','normals','index'])assert.deepEqual(t0.chunks.map(c=>c[key]),t1.chunks.map(c=>c[key]),stages+'/'+key);
  assert.ok(t0.chunks.every(c=>c.kitBld.every(v=>v===4*(input.rec.index+1)+1)),stages);
  if(stages==='cleared_plot'||stages==='foundation')assert.ok(!t0.chunks.some(c=>c.kitSurface==='roof'),stages);
 }
});

test('XB2b pinned roof vertices survive in the emitted LOD1 buffers',async()=>{
 for(const family of ['tube_old','fr_villa','temple'])for(const form of ['flat','gable','hip']){
  const input=fixture(family);input.rec.type.pins.roof=form;
  const cards=await planCards({inputs:[input],materials:catalog});
  for(const profile of ['T3','T1']){
   const source=assembleBuilding({...input,profile:family==='temple'?'T1':profile,catalog}).roof;
   const built=buildLod1Chunks(input,{profile,cards,catalog}),chunks=built.chunks.filter(c=>c.kitSurface==='roof');
   const vertices=chunks.flatMap(c=>Array.from({length:c.positions.length/3},(_,i)=>Array.from(c.positions.slice(i*3,i*3+3))));
   for(const vertex of source.faces.filter(f=>f.surface||family==='fr_villa').flatMap(f=>f.vertices))assert.ok(vertices.some(v=>Math.hypot(...v.map((x,i)=>x-vertex[i]))<1e-4),family+'/'+form+'/'+profile+'/'+vertex);
  }
 }
});

test('XB2b LOD1 flat awnings use the caller residency and pool capacity',async()=>{
 const input=fixture('tube_90s');
 input.rec.id='rb:42563:-74:2048';
 const preview={...catalog,materials:catalog.materials.map(r=>({...r,srcW:4,srcH:4,lite:4,hero:false})),decals:catalog.decals.map(r=>({...r,srcW:4,srcH:4,lite:4,hero:false}))};
 const profile='T3',capacities=Object.fromEntries([...preview.materials,...preview.decals].map(row=>[poolPlan(row,profile,preview).key,128]));
 const assembly=assembleBuilding({...input,profile,catalog:preview}),frame=edgeFrames(input.rec,input.lay)[input.rec.frontEdge??0];
 // Isolate the same thin metal box used by the real D3-K awning, independent of shop picks.
 assembly.parts.push({key:'qa:awn_ton',module:'D3-K',mod:'awn_ton',shape:'box',size:[3,.03,1.6],rot:[7,0,0],centre:[frame.origin[0]+frame.u[0]*2+frame.out[0]*.8,frame.origin[1]+3.3,frame.origin[2]+frame.u[2]*2+frame.out[2]*.8],frame,role:'front',mode:0,matRef:'metal',material:{uid:'flat:metal',row:{uid:'flat:metal',renderClass:'metal',tok:'metal.stainless',noTex:true,tint:true}}});
 input.assembly=assembly;
 const cards=await planCards({inputs:[input],materials:preview});
 const original=buildLod1Chunks(input,{profile,catalog:preview,cards});
 assert.deepEqual(buildLod1Chunks({...input,budget:undefined},{profile,catalog:preview,cards}),original);
 const built=buildLod1Chunks({...input,budget:{capacities}},{profile,catalog:preview,cards});
 let flat=0;
 for(const chunk of built.chunks.filter(c=>c.kind==='opaque'||c.kind==='cut'))for(const uid of chunk.uids){
  const expected=materialPlacement(uid,{profile,catalog:preview,capacities});
  assert.equal(chunk.poolKey,expected.poolKey,uid);
  assert.equal(chunk.kind,expected.kind,uid);
  if(uid==='flat:metal')flat++;
 }
 assert.ok(flat>0,'the source fixture exercises the metal awning');
});
