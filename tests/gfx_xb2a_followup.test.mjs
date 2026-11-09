import test from 'node:test';
import assert from 'node:assert/strict';
import {assembleBuilding,roofGeometry,edgeFrames,triangulate,primitiveFaces} from '../js/gfx/kits/assemble.js';
import {buildBuildingChunks,disjointFaces} from '../js/gfx/kits/lod0.js';
import {KIT_RENDER} from '../js/gfx/kits/render_consts.js';
import {nightProbability,windowLit,windowSpec,NIGHT_RULES,shopSignAnimation} from '../js/gfx/kits/night.js';
import {shopLightGrid,shopfrontSlots,shopfrontData} from '../js/gfx/kits/shopfront.js';
import {layout} from '../js/gfx/kits/grammar.js';
import {variantOf} from '../js/gfx/kits/variant.js';
import {paintLinear} from '../js/gfx/materials/tokens.js';
import {elevationLuminance} from '../tools/qa/gfx/xb2a_luminance.mjs';
import {fixture,families,profiles,catalog,json} from './fixtures/gfx_xb2a/inputs.mjs';

test('XB2aFU f123 caps count modules independently of the mandatory shell',()=>{
 for(const family of ['tube_old','tube_90s','tube_new','fr_shop','fr_villa'])for(const profile of profiles){
  const f=fixture(family),a=assembleBuilding({...f,profile}),b=assembleBuilding({...f,params:{...f.params,wallThickness:.35},profile});
  assert.equal(a.capScope,'modules');assert.equal(a.tris,a.shellTris+a.moduleTris);assert.equal(a.capTris,a.moduleTris);assert.equal(a.cap,b.cap,'shell thickness must not buy or consume module capacity');
  const ceiling=f.kitRaw.budget.lod0Tris*(f.kitRaw.budget.perBay?Math.ceil(f.rec.frontage/(f.params.bayW||KIT_RENDER.capBayWidth)):1),frontAllowance=a.slots.length*shopfrontData.budgets.trisPerFront.ambient[profile];assert.ok(a.cap<=ceiling+frontAllowance);
 }
});

test('XB2aFU full-core count path equals actual uploaded triangles, including clipping and emit',()=>{
 for(const family of families)for(const profile of ['T1','T3']){
  const f=fixture(family),a=buildBuildingChunks(f,{profile,catalog}),b=buildBuildingChunks(f,{profile,catalog,budget:{countOnly:true}});
  for(const key of ['tris','shellTris','moduleTris','capTris','cap','capScope'])assert.equal(a[key],b[key],family+'/'+profile+'/'+key);
  assert.equal(a.tris,a.chunks.reduce((s,c)=>s+c.tris,0)+a.emit.tris);assert.equal(a.tris,a.shellTris+a.moduleTris);
 }
});

test('XB2aFU clipping removes redundant edge points and resolves folded miter faces',()=>{
 assert.equal(triangulate([[0,0],[1,0],[2,0],[2,1],[0,1]]).length,2);
 const P=[[-311.26077080667136,956.8959612632974],[-311.3999938964844,957],[-311.3999938964844,956.9000244140625],[-311.24999389648445,956.9609561690091],[-311.222749484471,956.9329549228655]],clean=disjointFaces([{key:'folded-miter',vertices:P.map(([x,z])=>[x,0,z])}]);assert.ok(clean.split>0);assert.ok(clean.faces.length);
 for(const f of clean.faces)assert.doesNotThrow(()=>triangulate(f.vertices.map(p=>[p[0],p[2]])));
 const a=assembleBuilding(fixture('tube_90s',2)),backs=a.parts.filter(p=>p.omitBack);assert.ok(backs.length);for(const p of backs)assert.equal(primitiveFaces(p).length,5,'buried trim back is omitted');
});

test('XB2aFU T1 reveals flatten except French party-lot depth retained by XB2aART',()=>{
 for(const family of families){const f=fixture(family);f.params.groundUse='shop';f.rec.rb.useName='shop';f.lay=layout(f.rec,f.kitRaw,f.params);const a=assembleBuilding({...f,profile:'T1'});
  if(family==='fr_shop'){
   // Flattening these holes removes 30% of RB939's side coverage when its
   // party walls are covered. X12 keeps the authored opening depth at T1.
   assert.equal(a.faces.filter(f=>f.reveal).length,21);
   for(const w of a.walls)for(const o of w.openings)
    assert.equal(o.inset,o.module==='D3-K'?.3:.4,family+'/'+o.module);
  }else{
   assert.ok(a.faces.every(f=>!f.reveal),family);
   for(const w of a.walls)assert.ok(w.openings.every(o=>o.inset===0),family);
  }
 }
 const tone=paintLinear(KIT_RENDER.interiorDark),lum=.2126*tone[0]+.7152*tone[1]+.0722*tone[2];assert.ok(lum>=.15&&lum<=.25);
 const f=fixture('tube_old'),a=assembleBuilding(f),b=buildBuildingChunks({...f,assembly:a},{profile:'T3',catalog});assert.ok(b.emit.tris>0);
 // The visible token is the existing window face, so it cannot add triangles.
 const art=buildBuildingChunks({...f,assembly:a},{profile:'T3',catalog,budget:{windowTokens:false}});assert.ok(b.tris<=art.tris);
 assert.ok(b.emit.gfxTint.every(x=>x===0),'uncoloured window emit must retain the authored warm/cool/TV mix');
});

test('XB2aFU roadside fallback colours distinguish painted container, hoarding and shutter',()=>{
 for(const matRef of ['f12.container','f12.hoarding','f12.shutter','x.matte']){
  const f=fixture('f12_roadside'),part={key:matRef,shape:'box',centre:[0,1,0],size:[2,2,.2],rot:[0,0,0],matRef,role:'front'},assembly={id:f.rec.id,params:f.params,faces:[],parts:[part],emit:[],cap:1000,partsByTier:{},decisions:[]};
  const b=buildBuildingChunks({...f,assembly},{profile:'T3',catalog}),fallback=KIT_RENDER.materialTokenFallbacks[matRef],c=b.chunks[0];assert.ok(c.uids.includes(fallback.uid));assert.ok(b.materialChoices[0].reason.includes('token preview'));
  const row=catalog.materials.find(r=>r.uid===fallback.uid),tok=catalog.tokens.find(t=>t.id===row.tok);assert.equal(tok.metalness,0);assert.ok(tok.albedo_lum_linear.typ>.15);
  for(let i=0;i<c.normals.length;i+=3)assert.ok(Math.abs(Math.hypot(...c.normals.slice(i,i+3))-1)<1e-6);
 }
 const background=[110,120,130,255],black=[10,10,10,255],mid=[65,75,80,255];assert.equal(elevationLuminance(new Uint8Array([...background,...Array(100).fill(black).flat()])).ok,false);assert.equal(elevationLuminance(new Uint8Array([...background,...Array(50).fill(black).flat(),...Array(50).fill(mid).flat()])).ok,true);
});

test('XB2aFU convex odd hip roofs use exact edge planes and preserve the covered area',()=>{
 const polygons=[[[0,0],[8,0],[8,10],[0,10]],[[0,0],[4,0],[8,0],[8,10],[0,10]],[[0,0],[9,0],[7,10],[1,10]],[[0,0],[8,0],[10,5],[6,10],[0,8]]],area=P=>Math.abs(P.reduce((s,p,i)=>s+p[0]*P[(i+1)%P.length][1]-p[1]*P[(i+1)%P.length][0],0)/2);
 for(const P of polygons)for(const footprint of [P,[...P].reverse()]){
  const f=fixture('fr_villa',1,footprint);f.lay=layout(f.rec,f.kitRaw,f.params);f.lay.roof={form:'hip_tile',pitch:27};const roof=roofGeometry(f.rec,f.lay,edgeFrames(f.rec,f.lay)[0],f.params,'T3');assert.equal(roof.method,'straight-skeleton-convex');
  assert.ok(Math.abs(roof.surfaces.reduce((s,f)=>s+area(f.vertices.map(p=>[p[0],p[2]])),0)-area(P))<1e-6);
  // Every triangle lies on one original edge's exact offset plane.
  for(const face of roof.surfaces)assert.ok(footprint.some((a,i)=>{const b=footprint[(i+1)%footprint.length],L=Math.hypot(b[0]-a[0],b[1]-a[1]);return face.vertices.every(p=>Math.abs(p[1]-f.lay.eave-KIT_RENDER.roofThickness-Math.abs((b[0]-a[0])*(p[2]-a[1])-(b[1]-a[1])*(p[0]-a[0]))/L*Math.tan(27*Math.PI/180))<1e-6);}));
 }
});

test('XB2aFU authored ornaments and compound fixtures retain deterministic tier rules',()=>{
 const f=fixture('fr_shop'),full=assembleBuilding(f),low=assembleBuilding({...f,profile:'T1'});assert.ok(full.parts.some(p=>p.module==='balcony_bay'));assert.ok(full.parts.some(p=>p.module==='console'));assert.ok(low.parts.every(p=>p.module!=='console'));
 const temple=assembleBuilding(fixture('temple'));for(const module of ['incense_burner','stone_lantern','ridge-ornament'])assert.ok(temple.parts.some(p=>p.module===module),module);
 const tower=fixture('highrise_new');tower.lay.eave=50;tower.lay.storeys.upper=Array(14).fill(3.3);tower.rec.floors=15;
 for(const profile of ['T3','T1']){const a=assembleBuilding({...tower,profile}),b=buildBuildingChunks({...tower,assembly:a},{profile,catalog});assert.ok(a.parts.some(p=>p.module==='crown'));assert.ok(a.emit.some(p=>p.key.includes('obstacle')));assert.equal(b.emit.kitFX.some((v,i)=>i%4===0&&v===2),profile==='T3');
  const frames=edgeFrames(tower.rec,tower.lay);for(const p of a.emit.filter(p=>p.key.startsWith('light:crown:'))){const edge=Number(p.key.split(':').at(-1)),n=primitiveFaces(p)[0].normal;assert.ok(n.reduce((s,v,i)=>s+v*frames[edge].out[i],0)>.999999,'crown strip must face its own facade');}
 }
 const petrol=fixture('f12_roadside',2,[[0,0],[20,0],[20,20],[0,20]]);petrol.params=variantOf(json('content/gfx/kits/variant/f12_roadside.json'),1,0,{subkit:'petrol'});
 const a=assembleBuilding(petrol),b=buildBuildingChunks({...petrol,assembly:a},{profile:'T3',catalog});assert.ok(primitiveFaces(a.emit[0])[0].normal[1]<-.999999,'soffit faces the forecourt');assert.ok(b.emit.kitGlow.every((v,i)=>i%4!==0||v===-1),'soffit fixtures have no window curtains');
});

test('XB2aFU family night hour bands stay within 1.5 pp and villa offices close at 19h',()=>{
 const cases=[{family:'fr_villa',use:'office'},{family:'fr_villa',use:'residence'},{family:'fr_villa',unit:'gate',use:'office'},{family:'highrise_new',unit:'crown'},{family:'temple',unit:'hall'},{family:'temple',unit:'hall',festival:true},{family:'temple',unit:'lantern'},{family:'temple',unit:'lantern',gameDay:15},{family:'temple',unit:'flood',style:'chua'},{family:'civic',unit:'flood',style:'fr'}];
 for(const rules of cases)for(let hour=0;hour<24;hour++){let lit=0;for(let i=0;i<10000;i++)lit+=windowLit('family-band:'+i,2,3,hour,rules).lit;assert.ok(Math.abs(lit/10000-nightProbability(hour,rules))<=.015,JSON.stringify(rules)+'@'+hour);}
 for(const hour of [19,20,23,0,5])assert.equal(windowLit('villa',1,1,hour,{family:'fr_villa',use:'office'}).lit,false);
 assert.equal(nightProbability(23,{family:'temple',unit:'lantern',gameDay:15}),1);assert.equal(nightProbability(23,{family:'temple',unit:'lantern',gameDay:16}),0);
 for(const [rules,gain]of [[{family:'temple',unit:'hall'},.35],[{family:'temple',unit:'hall',festival:true},.6]])assert.equal(windowSpec('temple',0,0,rules).gain,gain);
});

test('XB2aFU shop chase and light-grid splats follow profile, hours and closure',()=>{
 const f=fixture('fr_shop'),slot=shopfrontSlots(f.rec,f.lay)[0];assert.ok(slot);const plugin=shopfrontData.plugins.karaoke,opts={profile:'T3',state:'open',hour:20,pick:{sign:'lightbox',scheme:plugin.schemes[0]}};
 const splats=shopLightGrid(slot,'karaoke',opts);assert.equal(splats.length,2);assert.equal(splats[0].intensity,plugin.lux*.6);assert.equal(splats[1].intensity,.5);assert.ok(splats.length<=3);
 for(const profile of ['T0','T1'])assert.deepEqual(shopLightGrid(slot,'karaoke',{...opts,profile}),[]);assert.deepEqual(shopLightGrid(slot,'karaoke',{...opts,state:'closed'}),[]);assert.equal(shopLightGrid(slot,'karaoke',{...opts,state:'closed',signNight:true}).length,1);
 assert.deepEqual(shopLightGrid(slot,'karaoke',{...opts,hour:12}),[]);
 assert.equal(shopSignAnimation('T1',0,1),1);assert.equal(shopSignAnimation('T3',.13,0),shopSignAnimation('T3',.73,1));assert.notEqual(shopSignAnimation('T3',.1,0),shopSignAnimation('T3',.1,.5));
});
