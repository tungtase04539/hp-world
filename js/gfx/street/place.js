import {STREET_RULES,STREET_SIGN_SYSTEM} from './street_data.js';
import {poles} from './poles.js';
import {wires,trimWires} from './wires.js';
import {createDressingState} from './context.js';
import {prepareStreetInput} from './input.js';
import {prepareParkedInput,parkedPass} from './parked.js';
import {facadePass} from './facade.js';
import {kerbPass} from './kerb.js';
import {seatingPass} from './seating.js';
import {clutterPass} from './clutter.js';
import {decalsPass,finishStreetDecalPlan} from './decals.js';
import {reservePlacement} from './layout.js';

export const PASSES=Object.freeze([poles,wires,facadePass,kerbPass,seatingPass,parkedPass,clutterPass,decalsPass]);
export const STREET_PASS_IDS = Object.freeze([1,2,3,4,5,6,7,8]);
if(PASSES.length!==STREET_PASS_IDS.length||PASSES.some((pass,i)=>pass.id!==STREET_PASS_IDS[i]||typeof pass.run!=='function'))throw Error('Street pass registry mismatch');
// A finished low-profile plan omits canonical T3 facade blockers. Keep the
// original proposals with the in-process plan handle for scheduled replans.
// Weak ownership releases them when that plan is no longer retained.
const staticByPlan=new WeakMap();
const canonicalByInput=new WeakMap();
const scheduledFacade=row=>row.item==='flag_holder'||['cart','kiosk'].includes(row.sign?.frame);
function* facadeSteps(state){
 const bays=state.bays,ordered=[...bays].sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0);let rows=[];
 try{
  // signCandidates still sees the complete canonical input and descriptors on
  // its first call. Only the producer's visited bay loop is sliced.
  for(let i=0;i<ordered.length||i===0;i+=16){state.bays=ordered.slice(i,i+16);rows=facadePass.run(state);yield;}
 }finally{state.bays=bays;}
 return rows;
}
// Pass API: run(state), stable id, no profile decisions during generation.
// state.items/wires contain the full T3 order; trimming happens only after all passes.
export function placeStreet(input,options={}){
 const steps=streetPlanSteps(input,options);let step;
 do{step=steps.next();}while(!step.done);return step.value;
}
// Identical generator and finalizer in both paths. The browser gives input,
// rendering and readiness callbacks a turn between every planning pass.
export async function placeStreetAsync(input,options={}){
 const pause=options.yieldTask??(()=>new Promise(resolve=>setTimeout(resolve,0)));
 const steps=streetPlanSteps(input,options);let step;
 const now=options.now??(()=>performance.now()),limit=options.maxSliceMs??300;
 if(!(limit>0))throw Error('Positive street planning slice limit required');
 do{
  await pause();const start=now();step=steps.next();const ms=now()-start;
  options.onSlice?.({ms,done:step.done});
  if(ms>limit){steps.return();throw Error('Street planning slice '+ms.toFixed(2)+'ms exceeds '+limit+'ms');}
 }while(!step.done);return step.value;
}
function* streetPlanSteps(input,{profile='T3',staticPlan=null,cells=null,stateOnly=false,legacyOnly=false,legacyState=null,onPass=null}={}){
 if(!STREET_RULES.caps.instances[profile])throw new Error('Unknown profile '+profile);
 // Unadapted legacy callbacks may be a finite replay tape. They belong only
 // to passes 1/2. New producers need their own RB/terrain queries; live callers
 // supply the explicit preparedStreetInput boundary through adaptInput.
 const raw=input.schema||input.preparedStreetInput||!input.spans?input:
  Object.fromEntries(Object.entries(input).filter(([,value])=>typeof value!=='function'));
 const normalized=input.preparedStreetInput??prepareParkedInput(prepareStreetInput(raw));
 const cacheable=Object.isFrozen(normalized)&&Object.isFrozen(normalized.bays);
 let template=cacheable&&canonicalByInput.get(normalized);
 if(!template){template=createDressingState(normalized);if(cacheable)canonicalByInput.set(normalized,template);}
 const state={...template,items:[],wires:[],anchors:[],byLegacy:new Map(),colliders:[],seq:0,
  stats:structuredClone(template.stats),facades:[],signs:[],bikes:[],bikeRows:[],decals:[],seats:[],groups:[],ownership:[],privateOccupancy:new Map(),occupancy:[],
  rejections:[],rejectionCounts:{},passIds:[...template.passIds],passCounts:{...template.passCounts}};
 // Cell jobs keep the full canonical input (choices, adjacent palettes, cart
 // spacing and callback indices). Only ownership is restricted to the window.
 // Callers evaluating a core cell must include its neighbouring cells here.
 if(cells){const owned=new Set(cells);state.bays=state.bays.filter(B=>owned.has(B.cell));state.visitCells=[...owned];}
 // The legacy adapter and its callback defaults are a separate, exact boundary.
 // New ground objects use surfaceY; existing wires retain the dispatch callbacks.
 state.input=input.legacyInput??(input.schema==='hp.street.input/1'?input:{inBuilding:()=>false,onCarriage:()=>false,nearPano:()=>false,clearDisc:()=>true,openReal:()=>false,obstHit:()=>false,groundY:()=>0,featured:()=>false,wideAt:()=>false,crossSection:S=>({fac:S.w/2+S.sw}),...input});
 const run=pass=>{const start=performance.now(),value=pass.run(state);onPass?.({id:pass.id,ms:performance.now()-start});return value;};
 if(legacyState){
  for(const key of ['items','wires','anchors','colliders'])state[key]=[...legacyState[key]];
  state.byLegacy=new Map(legacyState.byLegacy);state.stats=structuredClone(legacyState.stats);state.seq=legacyState.seq;
 }else{yield;run(poles);yield;run(wires);yield;}
 if(legacyOnly)return state;
 const legacyItems=[...state.items],fullLegacyWires=state.wires,legacyWires=trimWires(state.wires,profile),legacyIds=new Set(legacyItems.map(row=>row.id));
 // Passes 3–7 do not read wires. Keep this immutable legacy stream outside
 // their reservation publisher, which otherwise copies every cable on each
 // reservation. Restore before decals/finalization; bytes and seq are intact.
 state.wires=[];
 state.input=normalized;
 let staticRows;const facadeStart=performance.now();
 if(staticPlan){
  // Keep permanent proposals (including low-profile blockers), but ask the
  // actual producer to reevaluate mobile faces and explicit holiday flags.
  // They may have been absent at boot before the real clock/facts existed.
  const saved=staticByPlan.get(staticPlan);
  const fixed=(saved?.rows??[...staticPlan.facades,...staticPlan.items.filter(row=>row.pass===3)])
   .filter(row=>!scheduledFacade(row)).map(row=>{
    const sign=row.sign?{...row.sign,lit:normalized.hour!==null&&(normalized.hour>=18||normalized.hour<6)&&['lightbox','cube','blade'].includes(row.sign.frame)&&STREET_SIGN_SYSTEM.shop_types[row.sign.shopType]?.night!=='none'}:null;
    return sign?{...row,sign}:row;
   });
  // Facade choices can change with a MARKET hour. Freeze the source bays for
  // permanent shop descriptors and refresh only their explicit schedule facts.
  const templates=saved?.bays;
  const facadeBays=templates?state.bays.map(B=>{
    const old=templates.get(B.id);if(!old)return B;
    const C=old.choice,hour=normalized.hour,curve=STREET_RULES.hours[C.hourCurve],choice=Object.freeze({...C,hour,
     hourFactor:hour===null?null:curve?.[Math.floor(hour)]??null,scheduled:hour!==null,events:normalized.events,
     marketMorning:C.overlays.includes('MARKET')&&hour!==null&&hour>=5&&hour<11,
     trashHour:hour!==null&&hour>=18&&hour<21,
     offering:!!normalized.lunar&&[1,15].includes(normalized.lunar.day)&&hour!==null&&hour>=17&&hour<20});
    return Object.freeze({...B,choice,sign:old.sign});
   }):state.bays;
  const probe=createDressingState(normalized);probe.bays=facadeBays;
  probe.choices=Object.freeze({...state.choices,...Object.fromEntries(facadeBays.map(B=>[B.id,B.choice]))});
  probe.signDescriptors=facadeBays.map(B=>B.sign).filter(Boolean);
  const fresh=yield* facadeSteps(probe),rows=[...fixed,...fresh.filter(scheduledFacade)];
  state.stats.facade=probe.stats.facade;
  state.signDescriptors=rows.map(row=>row.sign).filter(Boolean);
  for(const [index,row] of rows.entries()){reservePlacement(state,row);if(index%16===15)yield;}
  const fixedIds=new Set(fixed.map(row=>row.id)),timedIds=new Set(fresh.filter(scheduledFacade).map(row=>row.id));
  state.ownership.push(...(saved?.ownership??staticPlan.ownership).filter(row=>fixedIds.has(row.id)).map(row=>({...row,ready:false})),
   ...probe.ownership.filter(row=>timedIds.has(row.id)).map(row=>({...row,ready:false})));
  staticRows={rows,ownership:[...state.ownership],bays:templates??new Map(state.bays.map(B=>[B.id,B]))};
 }else{
  const bays=new Map(state.bays.map(B=>[B.id,B]));
  staticRows={rows:yield* facadeSteps(state),ownership:[...state.ownership],bays};
 }
 onPass?.({id:3,ms:performance.now()-facadeStart});yield;
 // Kerb/seating enumerate every side, including sides without a bay owner.
 // Restrict that enumeration to sides which can reach the requested cells.
 // Indexed lookup, .some (corner neighbours), .map, callbacks and all bays
 // still see the entire canonical input. Restore the actual array before any
 // other producer or the serializable finalizer can observe the projection.
 if(cells){
  const windows=cells.map(id=>id.split(':').map(Number));
  const visits=normalized.sides.filter(S=>windows.some(([i,j])=>{
   const x=S.ax+S.ux*S.L,z=S.az+S.uz*S.L,pad=S.xs.fac+20;
   return Math.max(S.ax,x)+pad>=i*300&&Math.min(S.ax,x)-pad<=(i+1)*300&&Math.max(S.az,z)+pad>=j*300&&Math.min(S.az,z)-pad<=(j+1)*300;
  }));
  const sides=new Proxy(normalized.sides,{get(target,key,receiver){return key===Symbol.iterator?visits[Symbol.iterator].bind(visits):Reflect.get(target,key,receiver);}});
  state.input={...normalized,sides};
  try{run(kerbPass);yield;run(seatingPass);yield;}finally{state.input=normalized;}
 }else{run(kerbPass);yield;run(seatingPass);yield;}
 for(const pass of [parkedPass,clutterPass]){run(pass);yield;}
 state.wires=fullLegacyWires;run(decalsPass);yield;
 if(stateOnly)return state;
 const result=finishStreetDecalPlan(state,profile);
 // finishDressingPlan owns new sequences and profile trimming. It sorts all
 // collections, so restore the original pass1/2 order AND sequence numbers.
 const items=[...legacyItems,...result.items.filter(row=>!legacyIds.has(row.id))];
 const plan=Object.freeze({...result,items:Object.freeze(items),wires:Object.freeze(legacyWires),
  passIds:STREET_PASS_IDS,passCounts:Object.freeze({...result.passCounts,1:legacyItems.length,2:legacyWires.length}),
  stats:Object.freeze({...result.stats,items:items.length,wires:legacyWires.length,
   collections:Object.freeze({...result.stats.collections,items:items.length,wires:legacyWires.length})})});
 staticByPlan.set(plan,staticRows);return plan;
}
