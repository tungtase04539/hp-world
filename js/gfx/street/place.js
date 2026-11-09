import {STREET_RULES} from './street_data.js';
import {poles} from './poles.js';
import {wires,trimWires} from './wires.js';
import {facadePass} from './facade.js';
import {kerbPass} from './kerb.js';
import {seatingPass} from './seating.js';
import {parkedPass} from './parked.js';
import {clutterPass} from './clutter.js';
import {decalsPass,finishStreetDecalPlan} from './decals.js';
import {createDressingState,finishDressingPlan} from './context.js';
import {prepareParkedInput} from './parked.js';
import {prepareStreetInput} from './input.js';

export const PASSES=Object.freeze([poles,wires,facadePass,kerbPass,seatingPass,parkedPass,clutterPass,decalsPass]);
export const STREET_PASS_IDS=Object.freeze([1,2,3,4,5,6,7,8]);
if(PASSES.length!==STREET_PASS_IDS.length||PASSES.some((pass,i)=>pass.id!==STREET_PASS_IDS[i]))throw Error('Invalid street pass registry');
const freeze=x=>{if(x&&typeof x==='object'&&!Object.isFrozen(x)){Object.values(x).forEach(freeze);Object.freeze(x);}return x;};
// The adapter can supply the old callbacks independently of the surface used by
// ground dressing. This private association is never part of the serialized ABI.
const legacyInputs=new WeakMap();
export function retainLegacyStreetInput(prepared,legacy){legacyInputs.set(prepared,legacy);return prepared;}

function cellOf(x,z){return Math.floor(x/300)+':'+Math.floor(z/300);}
function nearbyCells(cells){
 const out=new Set();
 for(const cell of cells){const [x,z]=cell.split(':').map(Number);for(let dx=-1;dx<=1;dx++)for(let dz=-1;dz<=1;dz++)out.add((x+dx)+':'+(z+dz));}
 return out;
}
/** Keep one canonical neighbour ring while releasing the rest of the city. */
function subsetInput(input,cells){
 if(cells===null)return input;
 const selected=new Set(cells),ring=nearbyCells(selected);
 const inRing=(x,z)=>ring.has(cellOf(x,z));
 const sides=(input.sides??[]).filter(S=>{
  for(let k=0;k<S.n;k++){
   const t=S.off+(k+.5)*3,lat=S.xs?.fac??12;
   if(inRing(S.ax+S.ux*t+S.nx*lat,S.az+S.uz*t+S.nz*lat))return true;
  }
  return false;
 });
 const sideIds=new Set(sides.map(S=>S.id));
 // Retain complete sides, including earlier neighbours that determine sign
 // choices and 40m cart spacing. Cells select ownership, not these facts.
 const bays=(input.bays??[]).filter(B=>sideIds.has(B.side));
 const bayIds=new Set(bays.map(B=>B.id)),frontages=(input.frontages??[]).map(F=>({...F,bays:(F.bays??[]).filter(B=>bayIds.has(B.id)),doors:(F.doors??[]).filter(D=>inRing(D.x,D.z))})).filter(F=>F.bays.length);
 const doors=(input.doors??[]).filter(D=>sideIds.has(D.side)&&inRing(D.x,D.z));
 const local={...input,sides,bays,frontages,doors,
  poleI:(input.poleI??[]).filter(p=>inRing(p.x,p.z)),poleLampI:(input.poleLampI??[]).filter(p=>inRing(p.x,p.z)),trafoI:(input.trafoI??[]).filter(p=>inRing(p.x,p.z)),
  spans:(input.spans??[]).filter(span=>span.some(p=>p&&inRing(p.x,p.z))),treeAnchors:(input.treeAnchors??[]).filter(p=>inRing(p.x,p.z))};
 return Object.freeze(local);
}

/** Cells select work, not canonical neighbours. The full input/choices remain
 * available to every producer, including the sign and corner spacing rules. */
export function createStreetState(input,{cells=null}={}){
 const original=prepareStreetInput(input),normalized={...original,bays:[...original.bays].sort((a,b)=>a.side<b.side?-1:a.side>b.side?1:a.along-b.along||(a.id<b.id?-1:a.id>b.id?1:0))};
 const scoped=subsetInput(normalized,cells),state=createDressingState(prepareParkedInput(scoped)),prepared=state.input;
 const source=legacyInputs.get(input)??input;
 state.input={inBuilding:()=>false,onCarriage:()=>false,nearPano:()=>false,clearDisc:()=>true,openReal:()=>false,obstHit:()=>false,groundY:()=>0,featured:()=>false,wideAt:()=>false,crossSection:S=>({fac:S.w/2+S.sw}),...source};
 for(const pass of PASSES.slice(0,2))pass.run(state);
 const legacy={items:[...state.items],wires:[...state.wires]};
 state.input=prepared;
 if(cells!==null){
  const selected=nearbyCells(cells);
  if(!selected.size||[...selected].some(cell=>! /^-?\d+:-?\d+$/.test(cell)))throw Error('Invalid street cells');
  state.bays=state.bays.filter(b=>selected.has(b.cell));state.visitCells=[...selected].sort();
 }
 for(const pass of PASSES.slice(2))pass.run(state);
 return {state,legacy,cells};
}

export function finishStreetState({state,legacy,cells=null},profile='T3'){
 if(!STREET_RULES.caps.instances[profile])throw Error('Unknown profile '+profile);
 // Session 1 has per-span wire limits. Do not reinterpret those as a cell cap
 // or resequence the dispatch stream in the session-2 finalizer.
 const finalizer=state.decals.length?finishStreetDecalPlan:finishDressingPlan;
 const finished=finalizer({...state,wires:[]},profile),oldIds=new Set(legacy.items.map(row=>row.id));
 const items=[...legacy.items,...finished.items.filter(row=>!oldIds.has(row.id))],selectedWires=trimWires(legacy.wires,profile);
 const result={...finished,items,wires:selectedWires,passIds:STREET_PASS_IDS,
  passCounts:{...finished.passCounts,1:legacy.items.length,2:selectedWires.length},
  stats:{...finished.stats,items:items.length,wires:selectedWires.length,
   collections:{...finished.stats.collections,items:items.length,wires:selectedWires.length}}};
 if(cells!==null){
  const selected=new Set(cells),keys=['items','wires','facades','signs','seats','bikes','bikeRows','decals'];
  for(const key of keys)result[key]=result[key].filter(r=>selected.has(r.cell??cellOf(r.pose?.x??r.x,r.pose?.z??r.z)));
  const ids=new Set(keys.flatMap(k=>result[k].map(r=>r.id)));
  result.groups=result.groups.filter(g=>g.members.every(id=>ids.has(id)));
  result.ownership=result.ownership.filter(r=>ids.has(r.id));
  result.bikeLods=Object.fromEntries(Object.entries(result.bikeLods).map(([k,v])=>[k,v.filter(id=>ids.has(id))]));
  result.passCounts=Object.fromEntries(STREET_PASS_IDS.map(p=>[p,0]));
  for(const key of keys.filter(k=>k!=='signs'))for(const r of result[key])result.passCounts[r.pass??(key==='wires'?2:1)]++;
 }
 return freeze(result);
}

export function placeStreet(input,{profile='T3',cells=null}={}){
 return finishStreetState(createStreetState(input,{cells}),profile);
}
