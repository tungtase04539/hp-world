import {STREET_RULES,STREET_SIGN_SYSTEM} from './street_data.js';
import {poles} from './poles.js';
import {wires,trimWires} from './wires.js';
import {createDressingStateSteps} from './context.js';
import {createCheckpoint,drain,mapSteps,filterSteps,arraySteps} from './slices.js';
import {quanGroupsSteps,reserveGroupSteps,refreshAccountingSteps} from './stalls.js';
import {prepareStreetInput} from './input.js';
import {prepareParkedInput,parkedPass} from './parked.js';
import {facadePass} from './facade.js';
import {kerbPass} from './kerb.js';
import {seatingPass} from './seating.js';
import {clutterPass} from './clutter.js';
import {decalsPass,finishStreetDecalPlanSteps} from './decals.js';
import {reservePlacementSteps} from './layout.js';

export const PASSES=Object.freeze([poles,wires,facadePass,kerbPass,seatingPass,parkedPass,clutterPass,decalsPass]);
export const STREET_PASS_IDS = Object.freeze([1,2,3,4,5,6,7,8]);
if(PASSES.length!==STREET_PASS_IDS.length||PASSES.some((pass,i)=>pass.id!==STREET_PASS_IDS[i]||typeof pass.run!=='function'))throw Error('Street pass registry mismatch');
// A finished low-profile plan omits canonical T3 facade blockers. Keep the
// original proposals with the in-process plan handle for scheduled replans.
// Weak ownership releases them when that plan is no longer retained.
const staticByPlan=new WeakMap();
const canonicalByInput=new WeakMap();
const scheduledFacade=row=>row.item==='flag_holder'||['cart','kiosk'].includes(row.sign?.frame);
function* facadeSteps(state,cp){return yield* facadePass.steps(state,cp);}
function* seatingSteps(state,cp){
 for(const group of yield* quanGroupsSteps(state,cp))yield* reserveGroupSteps(state,group,5,cp);
 yield* refreshAccountingSteps(state,cp);
}
// Pass API: run(state), stable id, no profile decisions during generation.
// state.items/wires contain the full T3 order; trimming happens only after all passes.
export function placeStreet(input,options={}){
 return drain(streetPlanSteps(input,options));
}
// Identical generator and finalizer in both paths. The browser gives input,
// rendering and readiness callbacks a turn between every planning pass.
export async function placeStreetAsync(input,options={}){
 const pause=options.yieldTask??(()=>new Promise(resolve=>setTimeout(resolve,0)));
 const steps=streetPlanSteps(input,options);let step;
 const now=options.now??(()=>performance.now()),limit=options.maxSliceMs??300;
 if(!(limit>0))throw Error('Positive street planning slice limit required');
 try{
 do{
  await pause();const start=now();step=steps.next();const ms=now()-start;
  options.onSlice?.({ms,done:step.done});
  if(ms>limit){steps.return();throw Error('Street planning slice '+ms.toFixed(2)+'ms exceeds '+limit+'ms');}
 }while(!step.done);return step.value;
 }finally{if(!step?.done)steps.return();}
}
function* streetPlanSteps(input,{profile='T3',staticPlan=null,cells=null,stateOnly=false,legacyOnly=false,legacyState=null,onPass=null,sliceNow=()=>performance.now()}={}){
 const cp=createCheckpoint({now:sliceNow});
 if(!STREET_RULES.caps.instances[profile])throw new Error('Unknown profile '+profile);
 // Unadapted legacy callbacks may be a finite replay tape. They belong only
 // to passes 1/2. New producers need their own RB/terrain queries; live callers
 // supply the explicit preparedStreetInput boundary through adaptInput.
 const raw=input.schema||input.preparedStreetInput||!input.spans?input:
  Object.fromEntries(Object.entries(input).filter(([,value])=>typeof value!=='function'));
 const normalized=input.preparedStreetInput??prepareParkedInput(prepareStreetInput(raw));
 const cacheable=Object.isFrozen(normalized)&&Object.isFrozen(normalized.bays);
 let template=cacheable&&canonicalByInput.get(normalized);
 const freshTemplate=!template;
 if(!template)template=yield* createDressingStateSteps(normalized,cp);
 const complete=()=>{if(freshTemplate&&cacheable)canonicalByInput.set(normalized,template);};
 const state={...template,items:[],wires:[],anchors:[],byLegacy:new Map(),colliders:[],seq:0,
  stats:structuredClone(template.stats),facades:[],signs:[],bikes:[],bikeRows:[],decals:[],seats:[],groups:[],ownership:[],privateOccupancy:new Map(),occupancy:[],
  rejections:[],rejectionCounts:{},passIds:[...template.passIds],passCounts:{...template.passCounts}};
 // Cell jobs keep the full canonical input (choices, adjacent palettes, cart
 // spacing and callback indices). Only ownership is restricted to the window.
 // Callers evaluating a core cell must include its neighbouring cells here.
 if(cells){const owned=new Set(cells);state.bays=yield* filterSteps(state.bays,B=>owned.has(B.cell),cp);state.visitCells=[...owned];}
 // The legacy adapter and its callback defaults are a separate, exact boundary.
 // New ground objects use surfaceY; existing wires retain the dispatch callbacks.
 state.input=input.legacyInput??(input.schema==='hp.street.input/1'?input:{inBuilding:()=>false,onCarriage:()=>false,nearPano:()=>false,clearDisc:()=>true,openReal:()=>false,obstHit:()=>false,groundY:()=>0,featured:()=>false,wideAt:()=>false,crossSection:S=>({fac:S.w/2+S.sw}),...input});
 const run=function*(pass){
  const start=performance.now(),value=pass.id===5?yield* seatingSteps(state,cp):pass.steps?yield* pass.steps(state,cp):pass.run(state);
  onPass?.({id:pass.id,ms:performance.now()-start});return value;
 };
 if(legacyState){
  for(const key of ['items','wires','anchors','colliders'])state[key]=yield* arraySteps(legacyState[key],cp);
  state.byLegacy=new Map(legacyState.byLegacy);state.stats=structuredClone(legacyState.stats);state.seq=legacyState.seq;
 }else{yield* cp.pause();yield* run(poles);yield* cp.pause();yield* run(wires);yield* cp.pause();}
 if(legacyOnly){complete();return state;}
 const legacyItems=yield* arraySteps(state.items,cp),fullLegacyWires=state.wires,legacyWires=[],legacyIds=new Set();
 for(const row of state.wires){legacyWires.push(...trimWires([row],profile));yield* cp();}
 for(const row of legacyItems){legacyIds.add(row.id);yield* cp();}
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
  const source=saved?.rows??[...staticPlan.facades,...yield* filterSteps(staticPlan.items,row=>row.pass===3,cp)],fixed=[];
  for(const row of source){
   if(!scheduledFacade(row)){
    const sign=row.sign?{...row.sign,lit:normalized.hour!==null&&(normalized.hour>=18||normalized.hour<6)&&['lightbox','cube','blade'].includes(row.sign.frame)&&STREET_SIGN_SYSTEM.shop_types[row.sign.shopType]?.night!=='none'}:null;
    fixed.push(sign?{...row,sign}:row);
   }yield* cp();
  }
  // Facade choices can change with a MARKET hour. Freeze the source bays for
  // permanent shop descriptors and refresh only their explicit schedule facts.
  const templates=saved?.bays;
  const facadeBays=templates?yield* mapSteps(state.bays,B=>{
    const old=templates.get(B.id);if(!old)return B;
    const C=old.choice,hour=normalized.hour,curve=STREET_RULES.hours[C.hourCurve],choice=Object.freeze({...C,hour,
     hourFactor:hour===null?null:curve?.[Math.floor(hour)]??null,scheduled:hour!==null,events:normalized.events,
     marketMorning:C.overlays.includes('MARKET')&&hour!==null&&hour>=5&&hour<11,
     trashHour:hour!==null&&hour>=18&&hour<21,
     offering:!!normalized.lunar&&[1,15].includes(normalized.lunar.day)&&hour!==null&&hour>=17&&hour<20});
    return Object.freeze({...B,choice,sign:old.sign});
   },cp):state.bays;
  const probe=yield* createDressingStateSteps(normalized,cp);probe.bays=facadeBays;
  probe.choices=Object.freeze({...state.choices,...Object.fromEntries(yield* mapSteps(facadeBays,B=>[B.id,B.choice],cp))});
  probe.signDescriptors=yield* filterSteps(yield* mapSteps(facadeBays,B=>B.sign,cp),Boolean,cp);
  const fresh=yield* facadeSteps(probe,cp),scheduled=yield* filterSteps(fresh,scheduledFacade,cp),rows=[...fixed,...scheduled];
  state.stats.facade=probe.stats.facade;
  state.signDescriptors=yield* filterSteps(yield* mapSteps(rows,row=>row.sign,cp),Boolean,cp);
  for(const row of rows)yield* reservePlacementSteps(state,row,cp);
  const fixedIds=new Set(yield* mapSteps(fixed,row=>row.id,cp)),timedIds=new Set(yield* mapSteps(scheduled,row=>row.id,cp));
  for(const row of saved?.ownership??staticPlan.ownership){if(fixedIds.has(row.id))state.ownership.push({...row,ready:false});yield* cp();}
  for(const row of probe.ownership){if(timedIds.has(row.id))state.ownership.push({...row,ready:false});yield* cp();}
  staticRows={rows,ownership:yield* arraySteps(state.ownership,cp),bays:templates??new Map(yield* mapSteps(state.bays,B=>[B.id,B],cp))};
 }else{
  const bays=new Map(yield* mapSteps(state.bays,B=>[B.id,B],cp));
  staticRows={rows:yield* facadeSteps(state,cp),ownership:yield* arraySteps(state.ownership,cp),bays};
 }
 onPass?.({id:3,ms:performance.now()-facadeStart});yield* cp.pause();
 // Kerb/seating enumerate every side, including sides without a bay owner.
 // Restrict that enumeration to sides which can reach the requested cells.
 // Indexed lookup, .some (corner neighbours), .map, callbacks and all bays
 // still see the entire canonical input. Restore the actual array before any
 // other producer or the serializable finalizer can observe the projection.
 if(cells){
  const windows=cells.map(id=>id.split(':').map(Number));
  const visits=yield* filterSteps(normalized.sides,S=>windows.some(([i,j])=>{
   const x=S.ax+S.ux*S.L,z=S.az+S.uz*S.L,pad=S.xs.fac+20;
   return Math.max(S.ax,x)+pad>=i*300&&Math.min(S.ax,x)-pad<=(i+1)*300&&Math.max(S.az,z)+pad>=j*300&&Math.min(S.az,z)-pad<=(j+1)*300;
  }),cp);
  const sides=new Proxy(normalized.sides,{get(target,key,receiver){return key===Symbol.iterator?visits[Symbol.iterator].bind(visits):Reflect.get(target,key,receiver);}});
  state.input={...normalized,sides};
  try{yield* run(kerbPass);yield* cp.pause();yield* run(seatingPass);yield* cp.pause();}finally{state.input=normalized;}
 }else{yield* run(kerbPass);yield* cp.pause();yield* run(seatingPass);yield* cp.pause();}
 for(const pass of [parkedPass,clutterPass]){yield* run(pass);yield* cp.pause();}
 state.wires=fullLegacyWires;yield* run(decalsPass);yield* cp.pause();
 if(stateOnly){complete();return state;}
 const result=yield* finishStreetDecalPlanSteps(state,profile,cp);
 // finishDressingPlan owns new sequences and profile trimming. It sorts all
 // collections, so restore the original pass1/2 order AND sequence numbers.
 const items=[...legacyItems,...yield* filterSteps(result.items,row=>!legacyIds.has(row.id),cp)];
 const plan=Object.freeze({...result,items:Object.freeze(items),wires:Object.freeze(legacyWires),
  passIds:STREET_PASS_IDS,passCounts:Object.freeze({...result.passCounts,1:legacyItems.length,2:legacyWires.length}),
  stats:Object.freeze({...result.stats,items:items.length,wires:legacyWires.length,
   collections:Object.freeze({...result.stats.collections,items:items.length,wires:legacyWires.length})})});
 complete();staticByPlan.set(plan,staticRows);return plan;
}
