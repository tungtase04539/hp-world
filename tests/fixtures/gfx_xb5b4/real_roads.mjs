// Real map/RB frontages, terrain and view evidence; no supplied geometry or density.
import {pathToFileURL} from 'node:url';
import {ROADS_DT} from '../../../js/mapdata.js';
import {prepareParkedInput,parkedPass,PARKED_ENVELOPE} from '../../../js/gfx/street/parked.js';
import {createDressingState,finishDressingPlan} from '../../../js/gfx/street/context.js';

export const ROAD_INDICES=Object.freeze([0,2,3,4,8,12]);
export const HOURS=Object.freeze([7,12,20]);

export function realRoadState(index,hour){
 const input=prepareParkedInput({ROADS_DT,roadIndices:[index],hour,panoSpots:[]});
 const state=createDressingState(input);parkedPass.run(state);return state;
}

export function measureRealRoads(){
 const rows=[];
 for(const index of ROAD_INDICES)for(const hour of HOURS){
  const state=realRoadState(index,hour),plan=finishDressingPlan(state,'T3'),s=state.stats.parked;
  const bands=new Map();
  for(const B of state.bays){
   const S=state.input.sides.find(s=>s.id===B.side),open=!!B.choice.shopType&&B.choice.hourFactor>0;
   const width=S.xs.fac-S.xs.curb,walk=S.walkWidth;
   const key=JSON.stringify([width,walk,open]);
   if(!bands.has(key))bands.set(key,{sidewalkWidth:width,walkWidth:walk,openShop:open,bays:0,
    spillAvailable:(open?width/2:width-.05)-(['p','s','t'].includes(S.c)?.7+walk:.05)});
   bands.get(key).bays++;
  }
  rows.push({index,name:ROADS_DT[index].name,class:ROADS_DT[index].c,hour,complete:state.input.completeness.complete,
   bays:state.bays.length,eligibleBays:state.bays.filter(b=>b.eligible).length,requested:s.requested,
   bikes:plan.bikes.length,rows:plan.bikeRows.length,placedBeforeTrim:s.placed,
   rejected:Object.fromEntries(Object.entries(s.rejected).sort(([a],[b])=>a.localeCompare(b))),
   evidenceCells:s.evidenceCells,fallbackCells:s.fallbackCells,knownZeroCells:s.knownZeroCells,
   peakDensity:Math.max(0,...s.densities.map(d=>d.density)),bands:[...bands.values()]});
 }
 return {schema:1,profile:'T3',hours:HOURS,roadIndices:ROAD_INDICES,envelope:PARKED_ENVELOPE,
  note:'Standalone pass 6; canonical real geometry/evidence, explicit empty panoSpots, no fabricated prior-producer obstacles. Rejections count attempted poses, not requested bikes.',rows};
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)console.log(JSON.stringify(measureRealRoads(),null,2));
