import * as THREE from 'three';
import {primitiveFaces,triangulate} from '/js/gfx/kits/assemble.js';
import {openingLuminance} from './xb2a_luminance.mjs';

export function openingParts(assembly){
 const keys=new Set(assembly.emit.map(p=>p.openingKey).filter(Boolean));
 const parts=assembly.emit.filter(p=>p.openingKey).map(p=>({...p,centre:p.tokenCentre||p.centre}));
 for(const p of assembly.parts){
  if(keys.has(p.key))continue;
  if(p.key==='roadside:front'||/balcony|balconette|loggia/.test(p.module||'')||
   p.matRef==='f6.trim.doors'||p.module==='WALL_BAY'&&p.matRef==='$cladMat')parts.push(p);
 }
 return parts.filter(p=>p.role==='front');
}

function geometry(parts){
 const positions=[];
 for(const part of parts)for(const f of primitiveFaces(part)){
  const axis=f.normal.map(Math.abs).indexOf(Math.max(...f.normal.map(Math.abs)));
  const axes=[0,1,2].filter(i=>i!==axis);
  for(const tri of triangulate(f.vertices.map(v=>axes.map(i=>v[i])))){
   for(const i of tri)positions.push(...f.vertices[i]);
  }
 }
 const g=new THREE.BufferGeometry();
 g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
 return g;
}

// Draw the actual scene's depth first, then the authored part surfaces in white.
// This reads colour from the normal render, never from a detached material swatch.
export function measureOpeningRegions(renderer,scene,camera,target,pixels,assembly){
 const parts=openingParts(assembly),groups=new Map(),rows=[];
 for(const p of parts){
  const kind=p.openingKey?'window':p.module==='WALL_BAY'?'warehouse-panel':
   p.matRef==='f6.trim.doors'?'warehouse-bay':
   p.shape==='box'?'balcony-slab':'balcony-railing';
  if(!groups.has(kind))groups.set(kind,[]);
  groups.get(kind).push(p);
 }
 const black=new THREE.MeshBasicMaterial({color:0,side:THREE.DoubleSide,toneMapped:false});
 const white=new THREE.MeshBasicMaterial({color:0xffffff,side:THREE.DoubleSide,
  toneMapped:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
 const trim=new THREE.MeshBasicMaterial({color:0,side:THREE.DoubleSide,
  toneMapped:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2});
 const openingKeys=new Set(parts.map(p=>p.openingKey||p.key));
 const trimGeometry=geometry(assembly.parts.filter(p=>!openingKeys.has(p.key)));
 const trimScene=new THREE.Scene();trimScene.add(new THREE.Mesh(trimGeometry,trim));
 const oldOverride=scene.overrideMaterial,oldBackground=scene.background,oldClear=renderer.autoClear;
 try{
  for(const [kind,items]of groups){
   scene.overrideMaterial=black;scene.background=new THREE.Color(0);
   renderer.setRenderTarget(target);renderer.autoClear=true;renderer.render(scene,camera);
   const g=geometry(items),maskScene=new THREE.Scene();maskScene.add(new THREE.Mesh(g,white));
   renderer.autoClear=false;renderer.render(maskScene,camera);
   // T1 flattens mullions onto the pane. They are foreground trim, so subtract
   // their exact geometry from the aperture mask, including depth ties.
   renderer.render(trimScene,camera);
   const mask=new Uint8Array(target.width*target.height*4);
   renderer.readRenderTargetPixels(target,0,0,target.width,target.height,mask);
   rows.push({kind,parts:items.map(p=>p.openingKey||p.key),
    ...openingLuminance(pixels,mask,target.width,target.height)});
   g.dispose();
  }
 }finally{
  scene.overrideMaterial=oldOverride;scene.background=oldBackground;
  renderer.autoClear=oldClear;renderer.setRenderTarget(null);black.dispose();white.dispose();
  trimGeometry.dispose();trim.dispose();
 }
 return {regions:rows,foregroundPixels:rows.reduce((s,r)=>s+r.foregroundPixels,0),
  belowFloor:rows.reduce((s,r)=>s+r.belowFloor,0),
  ok:rows.every(r=>r.ok)&&(!parts.length||rows.some(r=>r.foregroundPixels>0))};
}

export function measureSignRegions(camera,pixels,width,height,assembly){
 const rows=[];
 for(const p of assembly.parts.filter(p=>p.matRef==='sign'&&p.shape==='plane'&&p.plugin&&
  p.colourRef==='$scheme'&&p.mod?.startsWith('sign_'))){
  const f=primitiveFaces(p)[0];if(Math.abs(f.normal[2])<.9)continue;
  const centre=new THREE.Vector3(...p.centre).project(camera);
  const x=Math.round((centre.x*.5+.5)*width),y=Math.round((centre.y*.5+.5)*height);
  if(x<0||x>=width||y<0||y>=height)continue;
  const i=(y*width+x)*4,rgb=Array.from(pixels.slice(i,i+3));
  const scheme=p.vars.scheme,hex=/^#[a-f\d]{6}$/i.test(scheme)?scheme:null;
  if(!hex)continue;
  const expected=[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16));
  const dominant=expected.indexOf(Math.max(...expected));
  // Compare hue order in the actual sheet, so a black/grey or occluded sign
  // fails even if scheme metadata and tint attributes are perfectly correct.
  const spread=Math.max(...rgb)-Math.min(...rgb);
  rows.push({key:p.key,scheme,pixel:[x,y],rgb,dominant,spread,
   ok:spread>=8&&Math.max(...rgb)>=20&&rgb[dominant]>Math.min(...rgb)+2});
 }
 return {regions:rows,ok:rows.length>0&&rows.every(r=>r.ok)};
}
