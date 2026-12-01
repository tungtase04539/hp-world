import * as THREE from 'three';
import fs from 'node:fs';
import {createTokens,poolPlan} from '../../../js/gfx/materials/tokens.js';
import {STREET_KIT,STREET_SIGN_SYSTEM} from '../../../js/gfx/street/street_data.js';
import {world} from '../gfx_xb5b3/pavement.mjs';
import {normalized,rawInput} from '../gfx_xb5b4/input.mjs';
import {createDressingState} from '../../../js/gfx/street/context.js';
import {facadePass} from '../../../js/gfx/street/facade.js';
import {kerbPass} from '../../../js/gfx/street/kerb.js';
import {seatingPass} from '../../../js/gfx/street/seating.js';
import {parkedPass,prepareParkedInput} from '../../../js/gfx/street/parked.js';
import {clutterPass} from '../../../js/gfx/street/clutter.js';
import {decalsPass,finishStreetDecalPlan} from '../../../js/gfx/street/decals.js';
import {poles} from '../../../js/gfx/street/poles.js';
import {wires} from '../../../js/gfx/street/wires.js';

export const catalog=JSON.parse(fs.readFileSync(new URL('../../../content/gfx/materials.json',import.meta.url)));
export const manifest=JSON.parse(fs.readFileSync(new URL('../../../content/gfx/textures.json',import.meta.url)));
export const freeze=x=>{if(x&&typeof x==='object'&&!Object.isFrozen(x)){Object.values(x).forEach(freeze);Object.freeze(x);}return x;};
export function empty(profile='T3'){
 return {profile,input:{sides:[],bays:[]},items:[],wires:[],facades:[],signs:[],seats:[],bikes:[],bikeRows:[],decals:[],bikeLods:{near:[],mid:[]}};
}
export function item(id,index=0,more={}){
 const source=STREET_KIT.items.find(i=>i.id===id);
 return {id:'item/'+id+'/'+index,item:id,pass:source.cat==='facade'||source.cat==='awning'||source.cat==='sign'?3:source.cat==='quan'?5:source.cat==='clutter'?7:4,
  kind:source.cat==='facade'?'facade_clutter':source.cat==='quan'?'quan':source.cat==='cart'?'clutter':source.cat,
  cell:'0:0',pose:{x:20+index*2,y:2,z:24,yaw:.31},scale:[1,1,1],...more};
}
export function sign(frame='band',x=24,y=5,z=24){
 const shop=STREET_SIGN_SYSTEM.shop_types.pho,F=STREET_SIGN_SYSTEM.frames[frame];
 return freeze({id:'sign/'+frame,bayId:'sign-bay/'+frame,groupId:'sign-group/'+frame,cell:'0:0',shopType:'pho',frame,
  palette:Object.keys(shop.pal)[0],substrate:F.substrate[0],age:.4,words:{primary:shop.words[0],secondary:shop.sub[0]??null},
  blade:frame==='blade',size:[3,.8],pose:{x,y,z,yaw:.31},lit:['lightbox','blade','cube'].includes(frame)});
}
export function decal(id='decal/0',parent='parent',x=26,z=24){
 return {id,pass:8,kind:'decal',bucket:'decals',cell:'0:0',parentId:parent,parentGroupId:parent,groupId:id,source:'test-published',
  materialRow:'XD5/dec_ground_oil1',hostId:'ground.paver_concrete',normal:[0,1,0],pose:{x,y:2,z,yaw:0},
  quad:[[x-.25,2,z-.2],[x+.25,2,z-.2],[x+.25,2,z+.2],[x-.25,2,z+.2]],bounds:[x-.25,2,z-.2,x+.25,2,z+.2]};
}
export function mixed(profile='T3'){
 const p=empty(profile),umbrella=STREET_KIT.items.find(i=>i.id==='umb_round_24');
 p.items=[item('bin_240',0,{id:'parent',pass:4}),item('water_jugs',2,{pass:7})];
 p.facades=[item('awn_canvas_fixed',4),item('ac_unit',5)];
 p.seats=[item('table_low_blue',7),item('stool_low_red',8)];
 p.signs=[sign('lightbox'),sign('blade',32)];
 p.decals=profile==='T0'?[]:[decal()];
 p.bikes=Array.from({length:3},(_,i)=>({id:'bike/'+i,pass:6,kind:'bike',renderRole:'bike',bucket:'bikes_mid',cell:'0:0',
  groupId:'parking',rowId:'row',side:'side',bayId:'bay',count:1,type:['scooter','manual_sport','ebike'][i],
  paintToken:3,seed:7,extras:{helmetMirror:false,helmetSeat:i===1,raincoat:false,cover:false},lean:.1,
  pose:{x:26+i,y:2,z:27,yaw:.2},scale:[1,1,1]}));
 p.bikeRows=[{id:'row',pass:6,kind:'bikeRow',renderRole:'bike_row',cell:'0:0',side:'side',count:0,members:p.bikes.map(b=>b.id)}];
 p.input.sides=[{id:'side',nx:0,nz:1}];
 p.bikeLods={near:profile==='T0'?[]:p.bikes.map(b=>b.id),mid:p.bikes.map(b=>b.id)};
 if(profile==='T0'){p.items=[];p.seats=[];p.facades=p.facades.filter(r=>r.kind==='awning');}
 void umbrella;return freeze(p);
}

/** Real producers, without registry activation. Source inputs deliberately
 * contain an eligible tea street and market plus an independent parked bay. */
export function producerState(){
 const tea=world({count:1,length:90,baysPerSide:12,hour:7,use:'tea',shop:'tra',poleLateral:4.35});
 const market=world({count:1,length:90,baysPerSide:12,hour:7,use:'market',shop:'sap_cho',overlays:['MARKET'],salt:25});
 // Move the market to the same 300m cell, preserving every supplied wall pose.
 const marketRaw=world({count:1,length:90,baysPerSide:12,hour:7,use:'market',shop:'sap_cho',overlays:['MARKET'],salt:25,angle:Math.PI/2});
 const bike=normalized(rawInput({cells:1,length:30,use:'moto',density:.5,hour:7}));
 const base={...tea,sides:[...tea.sides,...marketRaw.sides,...bike.sides],frontages:[...tea.frontages,...marketRaw.frontages,...bike.frontages],
  bays:[...tea.bays,...marketRaw.bays,...bike.bays],poleI:tea.poleI,poleLampI:[],trafoI:[],treeAnchors:[],hour:7,
  panoSpots:[],groundY:()=>2,onCarriage:()=>false,inBuilding:()=>false,obstHit:()=>false,nearPano:()=>false,clearDisc:()=>true,
  openReal:()=>false,featured:()=>false,spans:[]};
 const state=createDressingState(prepareParkedInput(base,{densityAt:()=>.5}));
 for(const pass of [poles,wires,facadePass,kerbPass,seatingPass,parkedPass,clutterPass,decalsPass])pass.run(state);
 void market;return state;
}
export const producerPlan=(state,profile='T3')=>finishStreetDecalPlan(state,profile);

// A renderer recorder counts what Three actually submits (drawRange × count).
// No raster, timing or GPU certificate is inferred from this deterministic double.
export function rendererDouble(){
 const events=new EventTarget();let target=null,viewport=new THREE.Vector4(0,0,320,180),scissor=viewport.clone(),test=false,color=new THREE.Color(0x123456),alpha=.5;
 const log=[],programs=new Set(),info={render:{calls:0,triangles:0},programs:[]};
 const renderer={info,log,domElement:events,capabilities:{getMaxAnisotropy:()=>1,maxTextureSize:4096},autoClear:true,toneMapping:0,outputColorSpace:'srgb',
  initTexture(){},getRenderTarget:()=>target,setRenderTarget(t){target=t;},getViewport:v=>v.copy(viewport),setViewport(...a){viewport=a.length===1?a[0].clone():new THREE.Vector4(...a);},
  getScissor:v=>v.copy(scissor),setScissor(...a){scissor=a.length===1?a[0].clone():new THREE.Vector4(...a);},getScissorTest:()=>test,setScissorTest(v){test=v;},
  getClearColor:c=>c.copy(color),getClearAlpha:()=>alpha,setClearColor(c,a){color=c?.isColor?c.clone():new THREE.Color(c);if(a!==undefined)alpha=a;},clear(){},
  async compileAsync(scene){scene.traverse(m=>{if(m.isMesh){const key=m.material.customProgramCacheKey()+'|'+!!m.isInstancedMesh;programs.add(key);}});info.programs=[...programs].map(cacheKey=>({cacheKey}));},
  render(scene){
   const sample={calls:0,triangles:0,shadowCalls:0,shadowTriangles:0};
   scene.traverseVisible(m=>{if(!m.isMesh)return;const g=m.geometry,count=Math.min((g.index?.count??g.attributes.position.count)-g.drawRange.start,g.drawRange.count),n=m.isInstancedMesh?m.count:1;
    if(count<=0||n<=0)return;sample.calls++;sample.triangles+=count/3*n;if(m.castShadow){sample.shadowCalls++;sample.shadowTriangles+=count/3*n;}});
   info.render={calls:sample.calls,triangles:sample.triangles};log.push({...sample,bake:!!target});return sample;
  },event(kind){events.dispatchEvent(new Event(kind,{cancelable:true}));},snapshot(){return {target,viewport:viewport.toArray(),scissor:scissor.toArray(),test,color:color.getHex(),alpha,autoClear:renderer.autoClear,toneMapping:renderer.toneMapping,outputColorSpace:renderer.outputColorSpace};}};
 return renderer;
}

export function libraryDouble(profile='T3',pending=null){
 const tokens=createTokens(catalog),leases=new Set(),materials=new Map(),refs={acquire:0,release:0,disposed:0};
 const library={catalog,profile,ready:pending??Promise.resolve(),stats:()=>({allocated:0,cpuRetainedBytes:0}),info:()=>({fallbackPools:[]}),
  place(id){return {poolKey:poolPlan(tokens.resolve(id),profile,catalog).key,kind:'decal',layer:0};},
  async acquire(ids){await library.ready;refs.acquire++;const lease={slots:ids.map(uid=>({uid,layer:0}))};leases.add(lease);return lease;},
  release(lease){if(!leases.delete(lease))throw Error('Double release');refs.release++;},
  material(key){if(!materials.has(key))materials.set(key,new THREE.MeshBasicMaterial({transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1}));return materials.get(key);},
  prepare(){},setInstance(){},tick:()=>0,dispose(){refs.disposed++;}};
 return {library,tokens,leases,materials,refs};
}
