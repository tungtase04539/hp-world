import test from 'node:test';
import assert from 'node:assert/strict';
import {assembleBuilding,primitiveFaces,pointInside} from '../js/gfx/kits/assemble.js';
import {buildBuildingChunks} from '../js/gfx/kits/lod0.js';
import {layout} from '../js/gfx/kits/grammar.js';
import {hash32} from '../js/gfx/kits/variant.js';
import {windowLit,nightProbability,nightColourHex} from '../js/gfx/kits/night.js';
import {KIT_RENDER} from '../js/gfx/kits/render_consts.js';
import {paintLinear} from '../js/gfx/materials/tokens.js';
import {openingLuminance} from '../tools/qa/gfx/xb2a_luminance.mjs';
import {fixture,catalog,profiles} from './fixtures/gfx_xb2a/inputs.mjs';

test('XB2aFUFU opening masks reject a black patch despite bright surroundings',()=>{
 const w=20,h=20,pixels=new Uint8Array(w*h*4).fill(255),mask=new Uint8Array(w*h*4);
 for(let y=4;y<16;y++)for(let x=4;x<16;x++){
  const i=(y*w+x)*4;mask[i]=255;pixels.fill(55,i,i+3);
 }
 let measured=openingLuminance(pixels,mask,w,h);
 assert.ok(measured.ok);assert.equal(measured.foregroundPixels,100);
 const i=(10*w+10)*4;pixels.fill(1,i,i+3);
 measured=openingLuminance(pixels,mask,w,h);
 assert.equal(measured.ok,false);assert.equal(measured.belowFloor,1);
 // Black background and occluded pixels outside the mask cannot fail a pane.
 pixels.fill(0,0,4);assert.equal(openingLuminance(pixels,mask,w,h).belowFloor,1);
});

test('XB2aFUFU balcony token planes reuse geometry and the neutral interior shader',()=>{
 for(const family of ['tube_old','tube_90s','tube_new','fr_shop','f11_estate']){
  const f=fixture(family);
  for(const profile of ['T1','T3']){
   const a=assembleBuilding({...f,profile}),b=buildBuildingChunks({...f,assembly:a},{profile,catalog});
   const art=buildBuildingChunks({...f,assembly:a},{profile,catalog,budget:{windowTokens:false}});
   assert.ok(b.emit.tris>0);assert.ok(b.tris<=art.tris,family+'/'+profile);
   // Interior previews introduce no new triangles and no paint/TV attenuation.
   assert.ok(b.emit.gfxTint.some((v,i)=>i%3===0&&v===0));
   assert.ok(b.emit.kitNight.some((v,i)=>i%4===1&&v===0),family+'/'+profile);
  }
 }
 const f=fixture('port_warehouse'),a=buildBuildingChunks(f,{profile:'T3',catalog});
 assert.ok(a.emit.tris>0,'warehouse preview uses the same neutral interior as balcony cards');
 const art=buildBuildingChunks(f,{profile:'T3',catalog,budget:{tokenFallbacks:false}});
 assert.ok(art.materialChoices.some(c=>c.uid==='XD2-f456/f6_tole_trapezoid'));
});

test('XB2aFUFU French signs keep red/teal face colour and clear the balcony',()=>{
 for(const profile of ['T1','T3']){
  const f=fixture('fr_shop'),a=assembleBuilding({...f,profile});
  const b=buildBuildingChunks({...f,assembly:a},{profile,catalog});
  for(const hex of ['#C8241B','#1B7A80']){
   const p=a.parts.find(p=>p.matRef==='sign'&&p.vars?.scheme===hex);assert.ok(p,hex);
   const depth=p.centre.reduce((s,v,i)=>s+(v-p.frame.origin[i])*p.frame.out[i],0);
   assert.ok(depth>.7,'sign must be in front of the authored .7 m balcony');
  }
  const teal=paintLinear('#1B7A80');let found=false;
  for(let i=0;i<b.emit.kitGlow.length;i+=4)if(b.emit.kitGlow[i+3]===2){
   const at=i/4*3;found||=teal.every((v,j)=>Math.abs(b.emit.gfxTint[at+j]-v)<1e-7);
  }assert.ok(found,'backlit teal keeps its daylight face in the shared emit stream');
 }
});

test('XB2aFUFU parcel boundaries and yards require land context and avoid the house',()=>{
 for(const profile of profiles){
  const v=fixture('fr_villa');v.rec.parcelFootprint=[[-6,-6],[18,-6],[18,16],[-6,16]];
  const a=assembleBuilding({...v,profile}),b=buildBuildingChunks({...v,assembly:a},{profile,catalog});
  assert.equal(a.parts.some(p=>p.module==='boundary_wall'),['T2','T3'].includes(profile));
  assert.equal(a.parts.some(p=>p.module==='gate'),['T2','T3'].includes(profile));
  assert.equal(a.parts.length,new Set(a.parts.map(p=>p.key)).size,'unique parcel segment keys');
  assert.ok(b.capTris<=b.cap);
  const bare=fixture('fr_villa'),plain=assembleBuilding({...bare,profile});
  assert.equal(a.cap,plain.cap,'dressing must spend the original cap');
  const f=fixture('port_warehouse');f.rec.yardFootprint=[[-20,-20],[40,-20],[40,40],[-20,40]];
  const yard=assembleBuilding({...f,profile});assert.ok(yard.parts.some(p=>p.module==='yard-container'));
  for(const p of yard.parts.filter(p=>p.module==='yard-container')){
   assert.ok(p.size[0]===6.06||p.size[0]===12.19);
   for(const face of primitiveFaces(p))for(const v of face.vertices){
    assert.ok(pointInside([v[0],v[2]],f.rec.yardFootprint));
    assert.ok(!pointInside([v[0],v[2]],f.rec.footprint));
   }
  }
  const built=buildBuildingChunks({...f,assembly:yard},{profile,catalog});assert.ok(built.capTris<=built.cap);
 }
 for(const family of ['fr_villa','port_warehouse']){
  const a=assembleBuilding(fixture(family));
  assert.ok(a.decisions.some(d=>/unavailable/.test(d)));
  assert.ok(!a.parts.some(p=>['boundary_wall','yard-container'].includes(p.module)));
 }
 // Every house vertex fits, but the concave parcel notch crosses two walls.
 // Vertex-only containment would incorrectly accept this boundary.
 const v=fixture('fr_villa');
 v.rec.parcelFootprint=[[-6,-6],[18,-6],[18,16],[7,16],[7,-2],[5,-2],[5,16],[-6,16]];
 const rejected=assembleBuilding(v);
 assert.ok(rejected.decisions.some(d=>/parcel rejected/.test(d)));
 assert.ok(!rejected.parts.some(p=>p.module==='boundary_wall'));
 const upper=fixture('fr_villa');upper.rec._floorOffset=1;
 upper.rec.parcelFootprint=[[-6,-6],[18,-6],[18,16],[-6,16]];
 assert.ok(!assembleBuilding(upper).parts.some(p=>p.key.startsWith('dressing:')));
 const f=fixture('port_warehouse');
 f.rec.yardFootprint=[[-20,-20],[40,-20],[40,40],[-20,40]];
 const first=assembleBuilding(f).parts.find(p=>p.module==='yard-container');assert.ok(first);
 const x=first.centre[0],bottom=first.centre[2]-first.size[2]*2;
 f.rec.yardFootprint=[[-20,-20],[40,-20],[40,40],[x+.1,40],
  [x+.1,bottom],[x-.1,bottom],[x-.1,40],[-20,40]];
 for(const p of assembleBuilding(f).parts.filter(p=>p.module==='yard-container')){
  assert.ok(p.centre[0]+p.size[0]/2<=x-.1||p.centre[0]-p.size[0]/2>=x+.1||
   p.centre[2]+p.size[2]/2<=bottom,'container must not bridge the parcel notch');
 }
});

test('XB2aFUFU central civic pavilions and market stalls keep caps and tier nesting',()=>{
 const civic=fixture('civic');Object.assign(civic.params,{style:'fr',winKind:'fr_arch',
  pavilion:true,'pavilion.bays':3,'pavilion.proj':1,'pavilion.extraH':1.2,'pavilion.top':'pediment'});
 civic.lay=layout(civic.rec,civic.kitRaw,civic.params);
 for(const f of [civic,fixture('market')]){
  let previous=[];
  for(const profile of profiles){
   const a=assembleBuilding({...f,profile}),b=buildBuildingChunks({...f,assembly:a},{profile,catalog});
   assert.ok(b.capTris<=b.cap,f.kitRaw.family+'/'+profile);
   for(const key of previous)assert.ok(a.parts.some(p=>p.key===key));previous=a.parts.map(p=>p.key);
   if(f===civic){
    const central=a.components.find(c=>c.key==='pavilion:central');
    assert.ok(central.assembly.faces.some(f=>f.key==='pavilion:pediment'));
    assert.ok(a.parts.some(p=>p.key==='massing:pavilion:central'&&p.massing));
    const windows=a.emit.filter(p=>p.key.startsWith('massing:pavilion:central:')&&p.tokenCentre);
    assert.ok(windows.length,'recessed flanks retain the central pavilion openings');
    assert.ok(windows.every(p=>p.tokenCentre[2]>=-.05),'pavilion stays inside RB');
   }else{
    assert.ok(a.parts.some(p=>p.module==='stall_platform'));
    assert.ok(a.parts.some(p=>p.module==='stall_counter_wet'));
   }
  }
 }
});

test('XB2aFUFU altar red and ground lighting retain 1.5 pp occupancy in every band',()=>{
 const rules=[{family:'collective_old'},{family:'tube_old',unit:'groundOpen'},
  {family:'tube_old',unit:'groundLeak'},{family:'tube_90s',unit:'doorBulb'}];
 for(const r of rules)for(let h=0;h<24;h++){
  let lit=0,altar=0;
  for(let i=0;i<10000;i++){
   const w=windowLit('polish:'+i,2,3,h,r);lit+=w.lit;altar+=w.colour==='altar';
  }
  assert.ok(Math.abs(lit/10000-nightProbability(h,r))<=.015,JSON.stringify(r)+'@'+h);
  if(r.family==='collective_old')assert.ok(Math.abs(altar/10000-.04)<=.015);
 }
 for(let h=0;h<24;h++){
  assert.equal(nightColourHex(h,{family:'highrise_new',subtype:'office'},'cool'),'#FFF1DB');
  assert.equal(nightColourHex(h,{family:'civic',programme:'hospital'},'cool'),'#F3F5FF');
  assert.equal(nightColourHex(h,{family:'collective_old'},'altar'),'#FF3020');
 }
 const r={family:'tube_old',colourBands:[[18,22,{warm:'#FFCC99'}]]};
 assert.equal(nightColourHex(20,r,'warm'),'#FFCC99');
 assert.equal(nightColourHex(23,r,'warm'),KIT_RENDER.nightColours.warm);
});

test('XB2aFUFU leakage and optional door bulbs use bounded geometry and stable identities',()=>{
 const f=fixture('tube_old'),a=assembleBuilding(f);
 assert.ok(a.emit.some(p=>p.window.animation==='leak'));
 let seen=false;
 for(let seed=1;seed<=24;seed++){
  const f=fixture('tube_90s',seed),expected=hash32(f.rec.id+':ground:doorBulb')/4294967296<.25;
  const a=assembleBuilding(f),bulb=a.parts.find(p=>p.key==='light:doorBulb:0');
  if(bulb){assert.ok(expected);assert.equal(bulb.shape,'plane');seen=true;}
 }assert.ok(seen);
});
