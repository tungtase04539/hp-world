import { collectLamps, createLampIndex, lampActivity, cityActivity, POOL_MESH_NAMES } from './lamps.js';
import { collectShopSpill } from './spill.js';
import { createLightGrid } from './lightgrid.js';
import { createHeadlights } from './headlights.js';
/** XB4H owns flag parsing, material chaining, the loading barrier and pool hiding. */
export function installLightGrid({renderer,scene,world={},profile,propsLists={},registerWarm,classFor}={}){
 const id=typeof profile==='string'?profile:profile?.id;if(id==='T0')return null;
 // Current props lists omit y; the shipped builder uses a flat LAND_H+SIDEWALK_TOP.
 // PROVISIONAL (XB10/XH1): use caller world.groundHeight + .25m sidewalk when absent.
 const ground=world.groundHeight??(()=>0),lists={...propsLists};for(const key of ['cobraI','poleLampI','ornI'])lists[key]=(propsLists[key]||[]).map(p=>p.y==null?{...p,y:ground(p.x,p.z)+.25}:p);
 const lamps=collectLamps({propsLists:lists,weatherHeads:world.weatherLampHeads,nightParks:world.nightParks,extra:world.gfxLightExtra}),lampIndex=createLampIndex(lamps),spill=collectShopSpill(),grid=createLightGrid({renderer,profile}),active=lamps.map(l=>({...l}));
 for(const s of spill)s.y=ground(s.x,s.z);
 grid.setSources({lamps:active,spill});const remove=[];
 if(registerWarm)for(const [i,material]of grid.warmMaterials.entries())remove.push(registerWarm({id:`xb4c.splat.${i}`,material,targets:['scene'],profiles:[id]}));
 let realSeconds=0,eligible=null,edgeTime=0,first=true,disposed=false;
 const headlights=createHeadlights({profile,classFor});headlights.setScene(scene);
 function update(frame){
  if(disposed)return;realSeconds+=frame.timefreeze?0:Math.max(0,frame.realDt??frame.dt??0);const w=frame.weather??{},cloud=w.cloud??0,precipitation=w.precipitation??0;
  const on=(frame.sunEl<10&&cloud>=.95&&precipitation>=.8)||(frame.rising?frame.sunEl<=1:frame.sunEl<2); // XD6 §2.5.
  if(on!==eligible){edgeTime=realSeconds;eligible=on;if(first&&on&&frame.sunEl<-12)edgeTime-=165;} // PROVISIONAL (XB10/XH1): late-night join starts fully warmed.
  first=false;
  for(let i=0;i<lamps.length;i++){const a=lampActivity({sunEl:frame.sunEl,rising:frame.rising,cloud,precipitation,realSeconds:realSeconds-edgeTime,lamp:lamps[i]});active[i].on=a.on;active[i].intensity=a.intensity;active[i].color=a.color;}
  const shopsOpen=cityActivity(frame.hours).shopsOpen;for(const s of spill)s.on=s.seed/4294967295<shopsOpen;
  headlights.update({...frame,scene});
  grid.update({...frame,groundY:ground(frame.playerPos?.x??0,frame.playerPos?.z??0),headlights});
 }
 return {grid,lamps,lampIndex,spill,headlights,patches:[grid.patch],poolMeshNames:POOL_MESH_NAMES,update,info:()=>grid.info(),dispose(){if(disposed)return;disposed=true;for(const fn of remove)fn();headlights.dispose();grid.dispose();}};
}
