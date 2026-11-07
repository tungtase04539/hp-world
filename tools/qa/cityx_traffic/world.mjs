// Node QA only: reconstruct the dispatch world's trimmed, deck-aware inputs.
import {roadDeps} from '../../gen_cityx.mjs';
import {buildRoadNet} from '../../../js/roadnet.js';
import {deckRoads} from '../../../js/roadgraph.js';
import {BRIDGE_WAYS} from '../../../js/mapdata.js';
import {groundHeight,groundHeightNoDeck} from '../../../js/terrain.js';
import {makeDeckIndex} from '../../../js/bridges.js';

export function coreWorld() {
  const {roads,deps}=roadDeps();
  const trafficRoads=deckRoads(roads,BRIDGE_WAYS,{roadTop:.11});
  const cloned=Object.fromEntries(Object.entries(deps).map(([k,v])=>[k,Array.isArray(v)?structuredClone(v):v]));
  const roadNet=buildRoadNet(roads,{...cloned,trafficRoads});
  const decks=makeDeckIndex(BRIDGE_WAYS);
  const footSurfaceY=(x,z,y)=>Math.max(groundHeight(x,z),decks.yAt(x,z,y),groundHeightNoDeck(x,z)+roadNet.surfaceAt(x,z));
  return {groundHeight,footSurfaceY,roadNet,trafficRoads:()=>trafficRoads,updaters:[],props:{parkedCars:[],stalls:[]}};
}
