import {STREET_RULES} from './street_data.js';
import {poles} from './poles.js';
import {wires,trimWires} from './wires.js';
export const PASSES=Object.freeze([poles,wires]);
// Pass API: run(state), stable id, no profile decisions during generation.
// state.items/wires contain the full T3 order; trimming happens only after all passes.
export function placeStreet(input,{profile='T3'}={}){
 if(!STREET_RULES.caps.instances[profile])throw new Error('Unknown profile '+profile);
 const normalized={inBuilding:()=>false,onCarriage:()=>false,nearPano:()=>false,clearDisc:()=>true,openReal:()=>false,obstHit:()=>false,groundY:()=>0,featured:()=>false,wideAt:()=>false,crossSection:S=>({fac:S.w/2+S.sw}),...input};
 const state={input:normalized,items:[],wires:[],anchors:[],byLegacy:new Map(),colliders:[],seq:0,stats:{twinDowngrades:0,polesByTypeClass:{},spans:[],crossPlaced:0,crossDropped:0,drops:0,coils:0,tangles:0,meters:0,bodyRejected:0}};
 for(const pass of PASSES)pass.run(state);
 const result={version:1,profile,items:state.items,wires:trimWires(state.wires,profile),colliders:state.colliders,stats:state.stats};
 result.stats.items=result.items.length;result.stats.wires=result.wires.length;return result;
}
