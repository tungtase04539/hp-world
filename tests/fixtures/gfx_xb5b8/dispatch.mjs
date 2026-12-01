// Exact dispatch placeStreet body (303a1719...), with imports relocated only.
import {STREET_RULES} from '../../../js/gfx/street/street_data.js';
import {poles} from '../../../js/gfx/street/poles.js';
import {wires,trimWires} from '../../../js/gfx/street/wires.js';
export function dispatchPlace(input,{profile='T3'}={}){
 if(!STREET_RULES.caps.instances[profile])throw new Error('Unknown profile '+profile);
 const normalized={inBuilding:()=>false,onCarriage:()=>false,nearPano:()=>false,clearDisc:()=>true,openReal:()=>false,obstHit:()=>false,groundY:()=>0,featured:()=>false,wideAt:()=>false,crossSection:S=>({fac:S.w/2+S.sw}),...input};
 const state={input:normalized,items:[],wires:[],anchors:[],byLegacy:new Map(),colliders:[],seq:0,stats:{twinDowngrades:0,polesByTypeClass:{},spans:[],crossPlaced:0,crossDropped:0,drops:0,coils:0,tangles:0,meters:0,bodyRejected:0}};
 for(const pass of [poles,wires])pass.run(state);
 const result={version:1,profile,items:state.items,wires:trimWires(state.wires,profile),colliders:state.colliders,stats:state.stats};
 result.stats.items=result.items.length;result.stats.wires=result.wires.length;return result;
}
