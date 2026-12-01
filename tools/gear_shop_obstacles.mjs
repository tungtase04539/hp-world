// Node-only survey of the actual legacy prop placement, stopped before meshes.
// Keep the production algorithms intact; reserve the full-detail superset.
import fs from 'node:fs';
import {registerHooks} from 'node:module';
const root=new URL('../',import.meta.url),captured=new URL('js/props.js?gear-shop-survey',root).href;
const hooks=registerHooks({resolve(spec,context,next){
 if(spec==='three')return {url:new URL('lib/three.module.js',root).href,shortCircuit:true};
 if(spec.startsWith('three/addons/'))return {url:new URL('lib/jsm/'+spec.slice(13),root).href,shortCircuit:true};
 const resolved=next(spec,context);
 if(resolved.url.endsWith('/js/device.js'))return {url:'data:text/javascript,export const TIER=3,LITE=false,HAS_TOUCH=false,IS_MOBILE=false,IS_IOS=false,GPU_NAME="node-survey",GFX={},GRAPHICS={data:false};',shortCircuit:true};
 return resolved;
},load(url,context,next){
 if(url!==captured)return next(url,context);
 let source=fs.readFileSync(new URL(url),'utf8');
 const factory='  const GS = STREET_ON ? buildStreetDressing({ SL: { ...SL, obst: SL.obst.snapshot() }, poleI, poleLampI, trafoI, spans, glassI }, ctx) : null;';
 const stop='  const tPeds = performance.now();';
 if(source.split(factory).length!==2||source.split(stop).length!==2)throw Error('Gear prop survey boundary changed');
 source=source.replace(factory,'  const GS = null;').replace(stop,'  return { bikes: [...bikeI.flat(), ...bikeCov], cars: [...carI.flat(), ...coachI, ...coveredI], props: [...poleI, ...poleLampI, ...trafoI, ...cobraI, ...ornI, ...cabI, ...kioskI, ...stoolI, ...paraI, ...cartI, ...aframeI, ...binI, ...hydI, ...LIFE.groundI, ...LIFE.overI, ...LIFE.spillI] };\n'+stop);
 return {format:'module',shortCircuit:true,source};
}});
try{
 const [{buildProps},terrain,{ROADS_DT,TREES},{initClearance},{rbData,rbGrid}]=await Promise.all([import(captured),import('../js/terrain.js'),import('../js/mapdata.js'),import('../js/clearance.js'),import('../js/rbdata.js')]);
 initClearance({ROADS_DT,groundHeight:terrain.groundHeightNoDeck,LAND_H:2,isWater:terrain.isWater});
 const colliders=[],result=buildProps({...terrain,ROADS_DT,LAND_H:2,scene:{add(){}},footprints:{D:rbData(),grid:rbGrid()},colliders,addCollider(x,z,r){colliders.push({x,z,r});}});
 const rectangle=(row,w,d)=>{const c=Math.cos(row.heading||0),s=Math.sin(row.heading||0);return [[-w/2,-d/2],[w/2,-d/2],[w/2,d/2],[-w/2,d/2]].map(([x,z])=>[row.x+x*c+z*s,row.z-x*s+z*c]);};
 const obstacles=[...result.bikes.map(row=>({kind:'bike',poly:rectangle(row,1,2.4)})),...result.cars.map(row=>({kind:'car',poly:rectangle(row,(row.hw??1.4)*2,row.len??6)})),...result.props.map(row=>({kind:'prop',poly:rectangle(row,4.4,4.4)})),...TREES.map(([x,z])=>({kind:'tree',poly:rectangle({x,z},.8,.8)})),...colliders.map(row=>({kind:'collider',poly:rectangle(row,row.r*2,row.r*2)}))];
 process.stdout.write(JSON.stringify(obstacles)+'\n');
}finally{hooks.deregister();}
