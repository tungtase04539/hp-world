import fs from 'node:fs';
import {createRequire,registerHooks} from 'node:module';
import {fileURLToPath} from 'node:url';
import {loadShop4Tables} from '../shop4.js';
import {composeShopWorldTables} from '../../../../js/shared/v2/world/shop_catalog.js';
import {freezeData} from '../../../../js/shared/v2/econ.js';
import {SHOP_GEOMETRY_DATA,shopGeometryDataProblem} from '../../../../js/v2/shop_geometry_data.js';
import {createShopGeometry} from '../../../../js/v2/shop_geometry.js';
import {stallLotMap,stallSlots} from '../../../../js/interior/special/layout.js';
import {specialPlaceById} from '../../../../js/interior/special/places.js';
import {ROADS_DT,BRIDGE_WAYS,ELEVATED_RI,groundHeightNoDeck,groundHeight,isWater,BRIDGES,PARKS} from '../../../../js/terrain.js';
import {MEDIANS} from '../../../../js/mapdata.js';
import {ROAD_MARK_EVIDENCE,ROAD_MARK_LABELS,ROAD_MARK_DEFAULT,OSM_SIGNALS,OSM_CROSSINGS,ROAD_PAVE_EVIDENCE} from '../../../../js/roadmarks.js';
import {SIDEWALK_BY_ROAD,SIDEWALK_DEFAULT} from '../../../../js/sidewalks.js';
import {trimRoadEnds,deckRoads} from '../../../../js/roadgraph.js';
import {buildRoadNet} from '../../../../js/roadnet.js';

export const SHOP_WORLD_VERSION = 'shop-world/1';
const LAND_H = 2;
const BUILD_RADIUS = 1600;
const empty=Object.freeze([]);
// Empty exclusions would admit a cart if a caller ignored the sidewalk port.
const invalidDoors=freezeData([{minX:NaN,maxX:NaN,minZ:NaN,maxZ:NaN}]);
const fail=reason=>{throw TypeError('shop_world:'+reason);};
const readCatalog=()=>JSON.parse(fs.readFileSync(new URL('../../../../content/v2/shop_world.json',import.meta.url),'utf8'));

// bridges.js shares its pure deck index with the browser renderer. Resolve only
// that module's two import-map entries to the repository's shipped libraries.
// The Node 24 hook is synchronous, narrowly scoped and always removed; it does
// not load world/render code, replace a module, or require a package install.
const require=createRequire(import.meta.url);
function makeDeckIndex(ways){
  const bridge=new URL('../../../../js/bridges.js',import.meta.url);
  const utils=new URL('../../../../lib/jsm/utils/BufferGeometryUtils.js',import.meta.url);
  const three=new URL('../../../../lib/three.module.js',import.meta.url);
  const hook=registerHooks({resolve(specifier,context,next){
    if(context.parentURL===bridge.href||context.parentURL===utils.href){
      if(specifier==='three')return {url:three.href,shortCircuit:true};
      if(specifier==='three/addons/utils/BufferGeometryUtils.js')return {url:utils.href,shortCircuit:true};
    }
    return next(specifier,context);
  }});
  try{return require(fileURLToPath(bridge)).makeDeckIndex(ways);}
  finally{hook.deregister();}
}

// Keep these construction statements and every option aligned with world.js.
// Only the first geometry query reaches this function, including deck trimming.
function buildCoreRoadNet(){
  const DECKS = makeDeckIndex(BRIDGE_WAYS || []);
  const DECK_RI = new Set((BRIDGE_WAYS || []).filter((b) => b.kind === 'deck').flatMap((b) => b.ri));
  const _deckGap = new Map();
  for (const b of BRIDGE_WAYS || []) {
    if (b.kind !== 'deck') continue;
    const segs = [];
    for (let i = b.i0 ?? 0; i < (b.i1 ?? b.pts.length - 1); i++) segs.push([b.pts[i][0], b.pts[i][1], b.pts[i + 1][0], b.pts[i + 1][1]]);
    for (const ri of b.ri) _deckGap.set(ri, segs);
  }
  function deckGapAt(ri, x, z) {
    const S = _deckGap.get(ri); if (!S) return false;
    for (const [ax, az, bx, bz] of S) {
      const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz; if (!l2) continue;
      const t = ((x - ax) * dx + (z - az) * dz) / l2; if (t < 0 || t > 1) continue;
      if (Math.hypot(x - ax - dx * t, z - az - dz * t) < 4) return true;
    }
    return false;
  }
  const _lowDeck = (x, z) => { const t = DECKS.topAt(x, z, 0.6); if (!(t > -1e9)) return false; const g = groundHeight(x, z); return t > g + 0.5 && t - g < 5.5; };
  const _net = trimRoadEnds(ROADS_DT, _lowDeck, (ri) => ELEVATED_RI.has(ri));
  const ROADS_NET = _net.roads;
  let _trafficRoads = null;
  const trafficRoads = () => _trafficRoads || (_trafficRoads = deckRoads(ROADS_NET, BRIDGE_WAYS, { roadTop: 0.11 }));
  return buildRoadNet(ROADS_NET, {
    groundHeightNoDeck, groundHeight, isWater, LAND_H, R: BUILD_RADIUS, T: 450, MEDIANS, bridges: BRIDGES.slice(1), trafficRoads: trafficRoads(),
    skipWay: (ri) => ELEVATED_RI.has(ri) && !DECK_RI.has(ri), deckGapAt,
    swTypeOf: (ri) => SIDEWALK_BY_ROAD[ri] || SIDEWALK_DEFAULT, MARKS: ROAD_MARK_EVIDENCE,
    LABELS: ROAD_MARK_LABELS, OSM_SIGNALS, OSM_CROSSINGS, PAVE: ROAD_PAVE_EVIDENCE,
    MARK_DEFAULT: ROAD_MARK_DEFAULT,
    PARKS,
  });
}

/** A cheap owned facade. The existing geometry engine captures its road net,
 * so construct both exactly once, together, over one immutable game/world. */
export function createShopWorldGeometry({tables=loadShop4Tables(),catalog=readCatalog(),data=SHOP_GEOMETRY_DATA}={}){
  if(shopGeometryDataProblem(data))fail('geometry_data');
  const composed=composeShopWorldTables(tables,catalog,{data});
  // Caller-owned custom data cannot change a validated door after publication.
  data=data===SHOP_GEOMETRY_DATA?data:freezeData(structuredClone(data));
  const fronts=new Map(data.fronts.map(f=>[f.id,freezeData({...f.door,yaw:f.yaw})]));
  const mapping=stallLotMap(composed.shops),slots=new Map(stallSlots().map(s=>[s.slotId,s]));
  const hall=specialPlaceById('cho_sat_hall');
  if(!hall?.door||![hall.door.x,hall.door.z,hall.door.yaw].every(Number.isFinite))fail('hall_door');
  const stallDoors=new Map();
  for(const row of catalog.stallDoorMap){
    const slot=slots.get(mapping.byLot.get(row.lotId));
    const door=freezeData({...hall.door,lotId:row.lotId,doorRef:row.doorRef,slotId:slot.slotId,cell:slot.cell});
    stallDoors.set(row.lotId,door);stallDoors.set(row.doorRef,door);
  }
  let delegate,game,disposed=false,attempted=false,problem=null,netBuilds=0,delegateBuilds=0;
  const no=reason=>Object.freeze({ok:false,reason});
  function ensure(){
    if(disposed||problem)return null;
    if(!attempted){
      attempted=true;
      try{
        netBuilds++;
        const roadNet=buildCoreRoadNet();
        game=Object.freeze({world:Object.freeze({roadNet})});
        delegateBuilds++;
        delegate=createShopGeometry(game,{data});
        if(delegate.diagnostics.validData!==true)throw Error('invalid_delegate_data');
      }catch{
        delegate?.dispose();delegate=undefined;game=undefined;problem='construction_failed';
      }
    }
    return delegate??null;
  }
  function inspect(x,z){
    if(disposed)return no('disposed');
    if(![x,z].every(Number.isFinite))return no('nonfinite');
    if(Math.hypot(x,z)>BUILD_RADIUS)return no('outside_rendered_core');
    return ensure()?.inspect(x,z)??no(problem??'geometry_unavailable');
  }
  return Object.freeze({version:SHOP_WORLD_VERSION,
    get diagnostics(){return Object.freeze({version:SHOP_WORLD_VERSION,disposed,netBuilds,delegateBuilds,problem,delegate:delegate?.diagnostics??null});},
    lotDoor(id){return !disposed&&typeof id==='string'?(fronts.get(id)??stallDoors.get(id)??null):null;},
    sidewalk(x,z){return inspect(x,z).ok===true;},inspect,
    frontDoors(){return ensure()?.frontDoors()??invalidDoors;},
    hotspots(){return ensure()?.hotspots()??empty;},
    dispose(){if(disposed)return;disposed=true;delegate?.dispose();delegate=undefined;game=undefined;},
  });
}

/** Missing or malformed inputs throw before any feature provides/readiness. */
export function loadLiveShopWorld({tables=loadShop4Tables(),catalog=readCatalog(),data=SHOP_GEOMETRY_DATA}={}){
  const composed=freezeData(structuredClone(composeShopWorldTables(tables,catalog,{data})));
  return Object.freeze({tables:composed,geometry:createShopWorldGeometry({tables:composed,catalog,data})});
}
