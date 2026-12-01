import {on} from './gamehooks.js';
import {cityxEnabled,CITYX_TILE,CITYX_CORE} from './cityx_policy.js';
import {groundHeightNoDeck} from './terrain.js';

// The authored 15 m grid is first in the ground buffer. Sampling its two
// triangles directly avoids a runtime triangle index or a per-frame raycast.
export function cityxGroundAt(scene,x,z){
  if(Math.hypot(x,z)<CITYX_CORE)return null;
  const tx=Math.floor(x/CITYX_TILE),tz=Math.floor(z/CITYX_TILE);
  const group=scene.children.find(g=>g.name===`cityx_${tx},${tz}`);
  const geometry=group?.children.find(g=>g.name==='cityx_ground')?.geometry;
  if(!geometry||geometry.attributes.aFp?.getW(0)!==1)return null;
  const fx=(x-tx*CITYX_TILE)/15,fz=(z-tz*CITYX_TILE)/15,ix=Math.floor(fx),iz=Math.floor(fz);
  const u=fx-ix,v=fz-iz,i=(ix*30+iz)*4,p=geometry.attributes.position;
  const a=p.getY(i),b=p.getY(i+1),c=p.getY(i+2),d=p.getY(i+3);
  return v>=u?a*(1-v)+b*(v-u)+c*u:a*(1-u)+c*v+d*(u-v);
}

const groundAdapters=new WeakMap();
const settledProps=new WeakSet();
export function settleCityxProps(group){
  if(settledProps.has(group))return;
  const ground=group.children.find(g=>g.name==='cityx_ground');
  if(ground?.geometry.attributes.aFp?.getW(0)!==1)return;
  const meshes={};
  for(const mesh of group.children){
    const kind=mesh.name.replace(/^cityx_/,'');
    if(['ground','roads','roadsBand','sidewalk','sidewalkBand'].includes(kind))meshes[kind]={...mesh.geometry.attributes,index:mesh.geometry.index};
  }
  // Lamps already sample these surfaces while building. The remaining props
  // settle once, before their first visible frame, retaining their transforms.
  const points=[],indices=new Map(),props=[];
  for(const mesh of group.children){
    if(!/^cityx_props_[013]$/.test(mesh.name))continue;
    const matrices=mesh.instanceMatrix.array,queries=[];
    for(let i=0;i<mesh.count;i++){
      const x=matrices[i*16+12],z=matrices[i*16+14],key=`${x},${z}`;
      if(!indices.has(key)){indices.set(key,points.length);points.push([x,z]);}
      queries.push(indices.get(key));
    }
    props.push({mesh,matrices,queries});
  }
  const job=cityxWalkingLevels(meshes,points);let result;do{result=job.next();}while(!result.done);
  for(const {mesh,matrices,queries}of props){
    for(let i=0;i<mesh.count;i++)matrices[i*16+13]=result.value.levels[queries[i]];
    mesh.instanceMatrix.needsUpdate=true;mesh.computeBoundingSphere();
  }
  settledProps.add(group);
}
export function attachCityxGround(world,scene){
  if(!world.decks?.yAt||groundAdapters.has(world))return;
  const original=world.decks.yAt;
  const sample=(x,z,yRef)=>{
    const deck=original.call(world.decks,x,z,yRef),ground=cityxGroundAt(scene,x,z);
    return ground===null?deck:Math.max(deck,ground);
  };
  world.decks.yAt=sample;groundAdapters.set(world,{original,sample});
}
export function detachCityxGround(world){
  const state=groundAdapters.get(world);if(!state)return;
  if(world.decks.yAt===state.sample)world.decks.yAt=state.original;
  groundAdapters.delete(world);
}
// CITYX is imported on demand. The existing frame extension point supplies
// the live scene/world without importing or modifying the core world module.
if(cityxEnabled(globalThis.location?.search||''))on('frame',(_dt,_time,ctx)=>{
  if(!ctx.world.cityx){detachCityxGround(ctx.world);return;}
  attachCityxGround(ctx.world,ctx.scene);
  for(const group of ctx.scene.children)if(/^cityx_-?\d+,-?\d+$/.test(group.name))settleCityxProps(group);
  if(ctx.pState.mounted||ctx.pState.sit||ctx.home?.active)return;
  const p=ctx.pState.pos,ground=cityxGroundAt(ctx.scene,p.x,p.z);
  if(ground!==null&&ground>groundHeightNoDeck(p.x,p.z)+.02){
    // Core footSurfaceLevel deliberately ignores deck rises below 0.3 m;
    // the continuous relief surface must also keep soles on those low rises.
    ctx.player.group.position.y=Math.max(ctx.player.group.position.y,p.y,ground);
  }
});

// Sample the decoded walking meshes once while a tile builds. Bucket only the
// query points, not the triangles: temporary memory scales with lamp count.
// Yield between triangle batches so this remains inside the loader's pump.
export function* cityxWalkingLevels(meshes,points,fallback=2){
  const levels=new Float32Array(points.length).fill(-Infinity),buckets=new Map(),cell=24;
  if(!points.length)return {levels,matched:0};
  for(let i=0;i<points.length;i++){
    const [x,z]=points[i],key=`${Math.floor(x/cell)},${Math.floor(z/cell)}`;
    if(!buckets.has(key))buckets.set(key,[]);buckets.get(key).push(i);
  }
  let triangles=0;
  for(const kind of ['ground','roads','roadsBand','sidewalk','sidewalkBand']){
    const mesh=meshes[kind];if(!mesh)continue;
    const p=mesh.position.array,index=mesh.index?.array,count=index?index.length:p.length/3;
    for(let i=0;i+2<count;i+=3){
      if(++triangles%512===0)yield;
      const a=(index?index[i]:i)*3,b=(index?index[i+1]:i+1)*3,c=(index?index[i+2]:i+2)*3;
      const ax=p[a],az=p[a+2],bx=p[b],bz=p[b+2],cx=p[c],cz=p[c+2];
      const det=(bz-cz)*(ax-cx)+(cx-bx)*(az-cz);
      if(Math.abs(det)<1e-8)continue; // vertical kerb faces have no walkable area
      const x0=Math.floor(Math.min(ax,bx,cx)/cell),x1=Math.floor(Math.max(ax,bx,cx)/cell);
      const z0=Math.floor(Math.min(az,bz,cz)/cell),z1=Math.floor(Math.max(az,bz,cz)/cell);
      for(let x=x0;x<=x1;x++)for(let z=z0;z<=z1;z++){
        for(const q of buckets.get(`${x},${z}`)||[]){
          const [px,pz]=points[q],u=((bz-cz)*(px-cx)+(cx-bx)*(pz-cz))/det;
          const v=((cz-az)*(px-cx)+(ax-cx)*(pz-cz))/det,w=1-u-v;
          if(u>=-1e-5&&v>=-1e-5&&w>=-1e-5)levels[q]=Math.max(levels[q],u*p[a+1]+v*p[b+1]+w*p[c+1]);
        }
      }
    }
  }
  let matched=0;
  for(let i=0;i<levels.length;i++){if(Number.isFinite(levels[i]))matched++;else levels[i]=fallback;}
  return {levels,matched};
}
