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
const legacyInputs=new WeakMap(),legacyStreams=new WeakMap(),sequenceTables=new WeakMap(),wireProfiles=new WeakMap();
export function retainLegacyStreetInput(prepared,legacy){legacyInputs.set(prepared,legacy);return prepared;}

function cellOf(x,z){return Math.floor(x/300)+':'+Math.floor(z/300);}
function nearbyCells(cells){
 const out=new Set();
 for(const cell of cells){const [x,z]=cell.split(':').map(Number);for(let dx=-1;dx<=1;dx++)for(let dz=-1;dz<=1;dz++)out.add((x+dx)+':'+(z+dz));}
 return out;
}
function nearOwnedCell(cells,x,z,margin=16){
 return cells.some(cell=>{const [a,b]=cell.split(':').map(Number);return x>=a*300-margin&&x<=(a+1)*300+margin&&z>=b*300-margin&&z<=(b+1)*300+margin;});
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
 // The original two-pass API supplies callbacks only for its pole/span queries.
 // Do not expand that callback domain while normalizing new frontage facts.
 const legacyOnly=input.schema!=='hp.street.input/1'&&!input.SL&&input.hour===undefined&&input.poleI!==undefined;
 const data=legacyOnly?Object.fromEntries(Object.entries(input).filter(([,value])=>typeof value!=='function')):input;
 const original=prepareStreetInput(data),normalized={...original,bays:[...original.bays].sort((a,b)=>a.side<b.side?-1:a.side>b.side?1:a.along-b.along||(a.id<b.id?-1:a.id>b.id?1:0))};
 const scoped=subsetInput(normalized,cells),state=createDressingState(prepareParkedInput(scoped)),prepared=state.input;
 const source=legacyInputs.get(input)??input;
 let stream=legacyStreams.get(source);
 if(!stream){
  state.input={inBuilding:()=>false,onCarriage:()=>false,nearPano:()=>false,clearDisc:()=>true,openReal:()=>false,obstHit:()=>false,groundY:()=>0,featured:()=>false,wideAt:()=>false,crossSection:S=>({fac:S.w/2+S.sw}),...source};
  for(const pass of PASSES.slice(0,2))pass.run(state);
  stream={items:[...state.items],wires:[...state.wires],anchors:[...state.anchors],colliders:[...state.colliders],stats:structuredClone(state.stats),seq:state.seq};
  // Only immutable normalized input (or an explicitly retained dispatch port)
  // may reuse the original stream; raw mutable callers keep their old semantics.
  if(source.schema==='hp.street.input/1'||legacyInputs.has(input))legacyStreams.set(source,stream);
 }
 const legacy={items:stream.items,wires:stream.wires};
 const local=row=>cells===null||nearOwnedCell(cells,row.x,row.z,300);
 state.items=stream.items.filter(local);state.wires=[];state.anchors=stream.anchors.filter(local);
 state.colliders=[...stream.colliders];state.stats=structuredClone(stream.stats);state.seq=stream.seq;
 state.input=prepared;
 if(cells!==null){
  const selected=nearbyCells(cells);
  if(!selected.size||[...selected].some(cell=>! /^-?\d+:-?\d+$/.test(cell)))throw Error('Invalid street cells');
  // Canonical choices still see whole sides. Only reservations need the local
  // clearance halo (the widest authored group is less than 16 metres).
  state.bays=state.bays.filter(b=>nearOwnedCell(cells,b.pose.x,b.pose.z));state.visitCells=[...selected].sort();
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
 let cached=wireProfiles.get(legacy.wires);if(!cached){cached=new Map();wireProfiles.set(legacy.wires,cached);}
 let selectedWires=cached.get(profile);if(!selectedWires){selectedWires=trimWires(legacy.wires,profile);cached.set(profile,selectedWires);}
 const selected=cells===null?null:new Set(cells),owned=r=>!selected||selected.has(r.cell??cellOf(r.pose?.x??r.x,r.pose?.z??r.z));
 const items=[...legacy.items.filter(owned),...finished.items.filter(row=>!oldIds.has(row.id))];selectedWires=selectedWires.filter(owned);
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

export function streetSequence(plan){
 if(plan.profile!=='T3')throw Error('Canonical sequence requires the full T3 plan');
 return freeze(Object.fromEntries(['items','wires','facades','seats','bikes','bikeRows','decals'].flatMap(k=>(plan[k]??[]).map(r=>[r.id,r.seq]))));
}
export function placeStreet(input,{profile='T3',cells=null,sequence=null}={}){
 let canonical=sequence;
 if(cells!==null&&!canonical){
  canonical=sequenceTables.get(input);
  if(!canonical){canonical=streetSequence(finishStreetState(createStreetState(input),'T3'));sequenceTables.set(input,canonical);}
 }
 const plan=finishStreetState(createStreetState(input,{cells}),profile);
 if(!canonical)return plan;
 const out={...plan};
 for(const key of ['items','wires','facades','seats','bikes','bikeRows','decals'])out[key]=plan[key].map(row=>{
  if(!Number.isSafeInteger(canonical[row.id]))throw Error('Missing canonical sequence '+row.id);
  return {...row,seq:canonical[row.id]};
 });
 return freeze(out);
}
