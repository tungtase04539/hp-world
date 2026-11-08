// Read-only census of real RB frontages, terrain and view evidence; no synthetic
// widening, density overrides or disabled clearance callbacks.
import {ROADS_DT} from '../../../js/mapdata.js';
import {prepareParkedInput,parkedPass} from '../../../js/gfx/street/parked.js';
import {createDressingState,finishDressingPlan} from '../../../js/gfx/street/context.js';

export const ROAD_INDICES=Object.freeze([0,2,3,4,5,12,22,25]);
export const HOURS=Object.freeze([7,12,20]);

export function realRoadState(index,hour){
 const input=prepareParkedInput({ROADS_DT,roadIndices:[index],hour});
 const state=createDressingState(input);parkedPass.run(state);return state;
}

export function measureRealRoads(){
 return ROAD_INDICES.flatMap(index=>HOURS.map(hour=>{
  const state=realRoadState(index,hour),plan=finishDressingPlan(state,'T3'),stats=state.stats.parked;
  const widths=[...new Set(state.input.sides.map(S=>S.xs.fac-S.xs.curb))];
  const openBands=state.input.sides.map(S=>({side:S.id,
   min:['p','s','t'].includes(S.c)?.7+S.walkWidth:.05,
   max:(S.xs.fac-S.xs.curb)/2}));
  return {index,roadClass:ROADS_DT[index].c,hour,widths,bays:state.bays.length,
   complete:state.input.completeness.complete,requested:stats.requested,
   placed:stats.placed,rows:stats.rows,bikes:plan.bikes.length,validRows:plan.bikeRows.length,
   rejected:stats.rejected,reservationRejected:state.rejectionCounts,
   peakDensity:Math.max(0,...stats.densities.map(d=>d.density)),
   openShopBikes:plan.bikes.filter(b=>b.openShop).length,openBands,
   evidenceCells:stats.evidenceCells,fallbackCells:stats.fallbackCells};
 }));
}

if(typeof process!=='undefined'&&process.argv[1]?.replaceAll('\\','/').endsWith('/gfx_xb5b4/real_roads.mjs')){
 console.log(JSON.stringify({roadIndices:ROAD_INDICES,hours:HOURS,
  note:'Canonical pano spots, RB fronts, terrain and density; no world-budget claim',
  measurements:measureRealRoads()},null,2));
}
