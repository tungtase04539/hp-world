import {SHOP_GEOMETRY_DATA_VERSION,SHOP_GEOMETRY_DATA,shopGeometryDataProblem} from './shop_geometry_data.js';
import {roadHW,sidewalkW,SIDEWALK_TOP,ROAD_W} from '../xsection.js';
import {ROADS_DT,WORLD_BOUNDS,ELEVATED_RI,groundHeightNoDeck,groundHeight,isWater,waterSD} from '../terrain.js';
import {rbData} from '../rbdata.js';
import {EDGE} from '../buildings_data.js';

export const SHOP_GEOMETRY_VERSION = 1;
// world.BUILD_RADIUS; the provider deliberately supports only the rendered core.
// The real-road fixture checks this against world's actual construction options.
const CORE_RADIUS=1600,CELL=32;
const freeze=value=>{if(value&&typeof value==='object'&&!Object.isFrozen(value)){for(const child of Object.values(value))freeze(child);Object.freeze(value);}return value;};
const badDoors=freeze([{minX:NaN,maxX:NaN,minZ:NaN,maxZ:NaN}]);
const empty=Object.freeze([]);
const finite=Number.isFinite;
const key=(x,z)=>Math.floor(x/CELL)+','+Math.floor(z/CELL);
const records=new WeakMap(),portsByGame=new WeakMap();
let roadGrid,authoredPorts;

// The existing I1 position port is explicit caller authority (also used by
// static phone fixtures without a world). Keep it, with the FULL validated D7
// exclusions, rather than borrowing missing/empty exclusions from that fixture.
export function shopGeometryPositionPorts(position){
  if(typeof position!=='function')throw TypeError('shop_geometry_position_required');
  if(!authoredPorts){
    let valid=false;try{valid=SHOP_GEOMETRY_DATA_VERSION===1&&!shopGeometryDataProblem(SHOP_GEOMETRY_DATA);}catch{}
    authoredPorts=Object.freeze({frontDoors:()=>valid?SHOP_GEOMETRY_DATA.fronts.flatMap(f=>f.doorRects):badDoors,
      hotspots:()=>valid?SHOP_GEOMETRY_DATA.hotspots:empty,valid});
    const doors=freeze(authoredPorts.frontDoors());authoredPorts=Object.freeze({...authoredPorts,frontDoors:()=>doors});
  }
  return Object.freeze({position:()=>authoredPorts.valid?position():null,frontDoors:authoredPorts.frontDoors,hotspots:authoredPorts.hotspots});
}

function currentRoadGrid(){
  if(roadGrid)return roadGrid;
  const grid=new Map();
  ROADS_DT.forEach((r,ri)=>{
    if(!r||!Object.hasOwn(ROAD_W,r.c)||!Array.isArray(r.pts))return;
    const hw=roadHW(r),sw=sidewalkW(r);
    if(![hw,sw].every(finite)||hw<=0||sw<0||r.w!==undefined&&!finite(r.w)||r.sw!==undefined&&!finite(r.sw))return;
    for(let i=1;i<r.pts.length;i++){
      const a=r.pts[i-1],b=r.pts[i];if(!a||!b||![...a,...b].every(finite))continue;
      const [ax,az]=a,[bx,bz]=b,dx=bx-ax,dz=bz-az,l2=dx*dx+dz*dz;if(!l2)continue;
      const outer=hw+sw;
      const x0=Math.max(-CORE_RADIUS,Math.min(ax,bx)-outer),x1=Math.min(CORE_RADIUS,Math.max(ax,bx)+outer);
      const z0=Math.max(-CORE_RADIUS,Math.min(az,bz)-outer),z1=Math.min(CORE_RADIUS,Math.max(az,bz)+outer);
      const segment={ri,segment:i-1,c:r.c,ax,az,dx,dz,l2,hw,sw,elevated:ELEVATED_RI.has(ri)};
      for(let x=Math.floor(x0/CELL);x<=Math.floor(x1/CELL);x++)for(let z=Math.floor(z0/CELL);z<=Math.floor(z1/CELL);z++){
        const k=x+','+z;let list=grid.get(k);if(!list)grid.set(k,list=[]);list.push(segment);
      }
    }
  });
  return roadGrid=grid;
}

function matchFronts(data,D){
  if(!D?.vStart||!D?.edge||!D?.x||!D?.z)return data.fronts.map(f=>({id:f.id,hintIndex:f.building.hintIndex,matched:false,reason:'building_data_unavailable'}));
  const grid=new Map();
  for(let b=0;b<D.nB;b++)for(let i=D.vStart[b];i<D.vStart[b+1];i++){
    if(D.edge[i]!==EDGE.FRONT)continue;
    const j=i+1<D.vStart[b+1]?i+1:D.vStart[b],dx=D.x[j]-D.x[i],dz=D.z[j]-D.z[i],length=Math.hypot(dx,dz);
    if(!finite(length)||!length)continue;
    const x=(D.x[i]+D.x[j])/2,z=(D.z[i]+D.z[j])/2,k=key(x,z);
    let list=grid.get(k);if(!list)grid.set(k,list=[]);list.push({building:b,edge:i,x,z,ux:dx/length,uz:dz/length});
  }
  return data.fronts.map(f=>{
    const ix=Math.floor(f.door.x/CELL),iz=Math.floor(f.door.z/CELL);let best=null,near=false;
    for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++)for(const edge of grid.get((ix+a)+','+(iz+b))??[]){
      const distance=Math.hypot(edge.x-f.door.x,edge.z-f.door.z);if(distance>1.5)continue;near=true;
      const dot=(edge.ux*f.u[0]+edge.uz*f.u[1])/Math.hypot(...f.u);
      const angle=Math.acos(Math.max(-1,Math.min(1,dot)))*180/Math.PI;if(angle>10)continue;
      if(!best||distance<best.distance||distance===best.distance&&edge.building<best.building)best={building:edge.building,edge:edge.edge,distance,angle};
    }
    return {id:f.id,hintIndex:f.building.hintIndex,matched:!!best,...(best??{reason:near?'direction_over_10deg':'no_front_midpoint_within_1.5m'})};
  });
}

/** x/z are world metres (+x east, +z south). surfaceAt returns an OFFSET,
 * not world Y. Call it on the roadNet receiver; asphalt/junction/gap win over
 * analytic sidewalk bands. No hotspot/plaza, collision or clearance inference. */
export function createShopGeometry(game,options={}){
  let disposed=false,problem,data;
  try{
    const source=Object.hasOwn(options,'data')?options.data:SHOP_GEOMETRY_DATA;
    problem=SHOP_GEOMETRY_DATA_VERSION===1?shopGeometryDataProblem(source):'data_module_version';
    if(!problem)data=source===SHOP_GEOMETRY_DATA?source:freeze(structuredClone(source));
  }catch{problem='malformed_data';}
  const net=game?.world?.roadNet,grid=problem?null:currentRoadGrid();
  const doors=data?freeze(data.fronts.flatMap(f=>f.doorRects.map(r=>({...r})))):badDoors;
  const hotspots=data?freeze(data.hotspots.map(h=>({...h}))):empty;
  function inspect(x,z){
    const no=reason=>({ok:false,reason});
    if(disposed)return no('disposed');if(problem)return no('invalid_data:'+problem);
    if(![x,z].every(finite))return no('nonfinite');
    if(x<WORLD_BOUNDS.minX||x>WORLD_BOUNDS.maxX||z<WORLD_BOUNDS.minZ||z>WORLD_BOUNDS.maxZ||Math.hypot(x,z)>CORE_RADIUS)return no('outside_rendered_core');
    if(!net||game?.world?.roadNet!==net||typeof net.surfaceAt!=='function')return no('road_net_unavailable');
    let offset,noDeck,ground,wet,sd;
    try{offset=net.surfaceAt(x,z);noDeck=groundHeightNoDeck(x,z);ground=groundHeight(x,z);wet=isWater(x,z);sd=waterSD(x,z);}catch{return no('surface_query_failed');}
    const evidence={offset,noDeck,ground};
    if(![offset,noDeck,ground,sd].every(finite)||typeof wet!=='boolean')return {...no('nonfinite_surface'),...evidence};
    if(wet||sd<=0||Math.abs(ground-noDeck)>1e-6)return {...no('water_or_deck'),...evidence};
    if(offset!==SIDEWALK_TOP)return {...no('not_sidewalk_surface'),...evidence};
    let proof;
    for(const s of grid.get(key(x,z))??[]){
      const t=Math.max(0,Math.min(1,((x-s.ax)*s.dx+(z-s.az)*s.dz)/s.l2));
      const distance=Math.hypot(x-s.ax-t*s.dx,z-s.az-t*s.dz);
      if(distance>s.hw+s.sw)continue;
      if(s.elevated)return {...no('elevated_way_ambiguous'),...evidence,ri:s.ri};
      if(s.sw>0&&distance>s.hw&&(!proof||distance<proof.distance))proof={ri:s.ri,segment:s.segment,c:s.c,hw:s.hw,sw:s.sw,distance};
    }
    return proof?{ok:true,reason:'current_sidewalk',...evidence,...proof}:{...no('no_ground_way_sidewalk'),...evidence};
  }
  let matches=empty;
  if(data)try{matches=matchFronts(data,options.buildings??rbData());}catch{matches=data.fronts.map(f=>({id:f.id,matched:false,reason:'building_data_unavailable'}));}
  // Fixed D7 cardinalities bound diagnostics; queries never append logs or decode
  // buildings again. Mismatches are observations, never geometry corrections.
  const diagnostics=freeze({version:1,validData:!problem,problem:problem??null,coreRadius:CORE_RADIUS,
    counts:{fronts:data?.fronts.length??0,doors:problem?0:doors.length,hotspots:hotspots.length},matches,
    fronts:data?data.fronts.map(f=>({id:f.id,x:f.door.x+f.n[0],z:f.door.z+f.n[1],...inspect(f.door.x+f.n[0],f.door.z+f.n[1])})):empty,
    hotspots:hotspots.map(h=>({id:h.id,x:h.x,z:h.z,designSurface:h.surface,...inspect(h.x,h.z)}))});
  return Object.freeze({version:SHOP_GEOMETRY_VERSION,diagnostics,
    sidewalk(x,z){return inspect(x,z).ok===true;},frontDoors(){return doors;},hotspots(){return hotspots;},
    inspect:(x,z)=>freeze(inspect(x,z)),dispose(){disposed=true;}});
}

function suppliedData(provider){
  try{
    if(provider?.version!==SHOP_GEOMETRY_VERSION||!['sidewalk','frontDoors','hotspots'].every(k=>typeof provider[k]==='function'))return null;
    const doors=provider.frontDoors(),hotspots=provider.hotspots(),expected=SHOP_GEOMETRY_DATA.fronts.flatMap(f=>f.doorRects);
    if(!Array.isArray(doors)||doors.length!==expected.length||!Array.isArray(hotspots)||hotspots.length!==40)return null;
    const rectKey=r=>r&&['minX','maxX','minZ','maxZ'].every(k=>finite(r[k]))&&['minX','maxX','minZ','maxZ'].map(k=>r[k]).join(',');
    const rects=new Map();for(const r of expected){const key=rectKey(r);rects.set(key,(rects.get(key)??0)+1);}
    for(const r of doors){const key=rectKey(r),count=rects.get(key);if(!count)return null;if(count===1)rects.delete(key);else rects.set(key,count-1);}
    const byId=new Map(hotspots.map(h=>[h?.id,h]));
    if(byId.size!==40||SHOP_GEOMETRY_DATA.hotspots.some(h=>!byId.has(h.id)||['x','z','radius','limit'].some(k=>byId.get(h.id)[k]!==h[k])))return null;
    return {doors:freeze(structuredClone(doors)),hotspots:freeze(structuredClone(hotspots))};
  }catch{return null;}
}

function retained(game){
  const record=records.get(game);if(!record)return null;
  for(const lease of [...record.leases])if(!lease.current())lease.release();
  try{return record.leases.size&&game.shop4Geometry===record.provider?record:null;}catch{return null;}
}
function active(game){
  const record=retained(game);
  try{return record?.valid&&record.provider?.version===1&&['sidewalk','frontDoors','hotspots'].every(k=>typeof record.provider[k]==='function')?record:null;}catch{return null;}
}

/** Adapters retain these ports, not a phone's lease. Thus phone-first and
 * I1-first share both geometry and the registered shop adapter across closes. */
export function shopGeometryPorts(game){
  if(portsByGame.has(game))return portsByGame.get(game);
  const ports=Object.freeze({
    inUse(){return !!retained(game);},
    position(read){try{return active(game)?read():null;}catch{return null;}},
    prove(query){try{return !!active(game)&&query()===true;}catch{return false;}},
    sidewalk(x,z){return ports.prove(()=>game.shop4Geometry.sidewalk(x,z));},
    frontDoors(){return active(game)?.doors??badDoors;},hotspots(){return active(game)?.hotspots??empty;},
  });portsByGame.set(game,ports);return ports;
}

/** Caller must gate the dynamic import/acquisition on v2. Each session/view
 * owns one lease. Borrowed providers are never disposed; a produced provider
 * is disposed at the last release and its prior own descriptor is restored
 * only while our installed value still owns that property. */
export function acquireShopGeometry(game,options={}){
  if(options.enabled!==true)return Object.freeze({provider:null,ports:null,release(){}});
  if(!game||typeof game!=='object')throw TypeError('shop_geometry_game_required');
  let record=records.get(game);
  if(!record||game.shop4Geometry!==record.provider){
    const prior=Object.getOwnPropertyDescriptor(game,'shop4Geometry'),supplied=game.shop4Geometry;
    const owned=supplied==null,provider=owned?createShopGeometry(game,options):supplied;
    const values=suppliedData(provider);
    record={provider,owned,prior,valid:!!values,...values,leases:new Set()};
    if(owned)try{Object.defineProperty(game,'shop4Geometry',{value:provider,writable:true,enumerable:true,configurable:true});}
    catch(error){provider.dispose();throw error;}
    records.set(game,record);
  }
  let released=false;
  const current=()=>{try{return !released&&!options.signal?.aborted&&(options.current?.()??true)===true;}catch{return false;}};
  function release(){
    if(released)return;released=true;options.signal?.removeEventListener('abort',release);record.leases.delete(lease);
    if(record.leases.size)return;
    if(records.get(game)===record)records.delete(game);
    if(record.owned){
      record.provider.dispose();
      if(game.shop4Geometry===record.provider){if(record.prior)Object.defineProperty(game,'shop4Geometry',record.prior);else delete game.shop4Geometry;}
    }
  }
  const lease=Object.freeze({provider:record.provider,ports:shopGeometryPorts(game),current,release});
  record.leases.add(lease);options.signal?.addEventListener('abort',release,{once:true});
  if(!current())release();return lease;
}
