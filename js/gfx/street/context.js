// Canonical full-T3 planning decisions. No browser, renderer, clock or random globals.
import {prepareStreetInput} from './input.js';
import {STREET_RULES, STREET_SIGN_SYSTEM} from './street_data.js';
import {rng} from './seed.js';
import {trimDressingSteps} from './layout.js';
import {createCheckpoint,drain,stableSortSteps,copySteps,freezeSteps,mapSteps,filterSteps,arraySteps} from './slices.js';
import {trimWires} from './wires.js';

const PROFILES=['T3','T2','T2M','T1','T0'];
const COLLECTIONS=['items','wires','facades','signs','bikes','bikeRows','decals','seats','groups'];
const compare=(a,b)=>a<b?-1:a>b?1:0;
function frozen(value){
 if(value&&typeof value==='object'&&!Object.isFrozen(value)){for(const v of Object.values(value))frozen(v);Object.freeze(value);}return value;
}
function weighted(r,weights,allowed){
 const rows=Object.entries(weights||{}).filter(([id,w])=>w>0&&(!allowed||allowed.has(id)));
 if(!rows.length)return null;let x=r()*rows.reduce((s,[,w])=>s+w,0);
 for(const [id,w] of rows){x-=w;if(x<0)return id;}return rows.at(-1)[0];
}
const choose=(r,rows)=>rows.length?rows[Math.min(rows.length-1,Math.floor(r()*rows.length))]:null;
const range=(r,n,fallback)=>Array.isArray(n)?n[0]+r()*(n[1]-n[0]):Number.isFinite(n)?n:fallback;
const useAlias={home:'residential',gate:'gated'};
const wordSet=new Set([...STREET_SIGN_SYSTEM.words,...STREET_SIGN_SYSTEM.extra_words]);
const signKeys=['id','bayId','groupId','cell','shopType','frame','palette','substrate','age','words','blade','size','pose','lit'];

function descriptor(bay,choice,r){
 const shop=STREET_SIGN_SYSTEM.shop_types[choice.shopType],frame=choice.frame;
 if(!shop||!frame||!choice.allowSigns||!shop.words.length)return null;
 const F=STREET_SIGN_SYSTEM.frames[frame],family=STREET_RULES.families[bay.family]||{};
 const primary=choose(r,[...shop.words,...shop.alt]),secondary=r()<.5?choose(r,shop.sub):null;
 if(!wordSet.has(primary)||(secondary!==null&&!wordSet.has(secondary)))throw Error('Unauthored sign word');
 const substrateWeights={};for(let i=0;i<F.substrate.length;i+=2)substrateWeights[F.substrate[i]]=F.substrate[i+1]*(family.sign_substrate_bias?.[F.substrate[i]]??1);
 const substrate=weighted(r,substrateWeights),age=range(r,family.sign_age,.5);
 let w=range(r,F.w_m,Math.max(.1,bay.width-.1)),h=range(r,F.h_m,1);
 if(typeof F.w_m==='string')w=Math.max(.1,bay.width-range(r,frame==='band'?[.1,.5]:[.1,.4]));
 let y=bay.pose.y+range(r,F.y_center_m,3.2);
 if(F.y_bottom_m)y=bay.pose.y+range(r,F.y_bottom_m,2.8)+h/2;
 if(frame==='standee')y=bay.pose.y+h/2;
 if(frame==='cart'||frame==='kiosk')y=bay.pose.y+2;
 if(bay.family==='highrise')h*=1.3;
 if(bay.family==='french_shophouse'&&frame==='band'){
  if(!Number.isFinite(bay.archImpost))return null;
  const top=bay.pose.y+bay.archImpost-.1;y=Math.min(y,top-h/2);
  if(y-h/2<bay.pose.y+2.6)return null;
 }
 const sign={id:bay.id+'/sign',bayId:bay.id,groupId:bay.id+'/shop',cell:bay.cell,shopType:choice.shopType,frame,palette:choice.palette,substrate,age,
  words:{primary,secondary},blade:frame==='blade',size:[w,h],pose:{x:bay.pose.x,y,z:bay.pose.z,yaw:bay.pose.yaw},lit:choice.hour!==null&&(choice.hour>=18||choice.hour<6)&&['lightbox','cube','blade'].includes(frame)};
 if(Object.keys(sign).join()!==signKeys.join()||!Object.hasOwn(STREET_SIGN_SYSTEM.palettes,sign.palette)||!F.substrate.includes(sign.substrate)||!sign.size.every(v=>Number.isFinite(v)&&v>0)||!Object.values(sign.pose).every(Number.isFinite))throw Error('Invalid sign descriptor');
 return frozen(sign);
}
function* canonicalBaysSteps(input,cp){
 const sides=new Map(),fronts=new Map(),previous=new Map(),choices={},bays=[],diagnostics={};
 for(const S of input.sides){sides.set(S.id,S);yield* cp();}
 for(const F of input.frontages){fronts.set(F.id,F);yield* cp();}
 const note=key=>{diagnostics[key]=(diagnostics[key]||0)+1;};
 for(const B of input.bays){
  yield* cp();
  const S=sides.get(B.side),F=fronts.get(B.frontageId),family=STREET_RULES.families[B.family],r=rng(B.side,B.id+':choices',3);
  const overlays=yield* filterSteps([...new Set([...(Array.isArray(B.overlays)?B.overlays:[]),...(family?.overlay?[family.overlay]:[]),...(S.mk[B.streetSlot]>0?['MARKET']:[])])],k=>Object.hasOwn(STREET_RULES.overlays,k),cp);yield* stableSortSteps(overlays,undefined,cp);
  const declared=useAlias[B.groundUse]||B.groundUse;
  let use=Object.hasOwn(STREET_RULES.ground_uses,declared)?declared:null;
  const mix=STREET_RULES.use_mix.family_override[B.family]||STREET_RULES.use_mix.default_by_class[S.c.toUpperCase()];
  const shopMix=Object.fromEntries(Object.entries(mix||{}).filter(([k])=>STREET_RULES.ground_uses[k]?.shop_types?.length));
  if(B.groundUse==='shop')use=weighted(r,shopMix);
  else if(!use){if(B.groundUse!==null)note('unknown-ground-use');use=weighted(r,mix);}
  const hour=input.hour;
  if(overlays.includes('MARKET')&&hour!==null&&hour>=5&&hour<11&&r()<.5)use='market';
  let U=STREET_RULES.ground_uses[use];
  if(!U){note('unknown-ground-use');use='residential';U=STREET_RULES.ground_uses.residential;}
  const prior=previous.get(B.side),adjacent=prior&&Math.abs(B.along-prior.along)<=Math.max(3.2,(B.width+prior.width)/2+.3);
  const types=U.shop_types.filter(k=>Object.hasOwn(STREET_SIGN_SYSTEM.shop_types,k)),alternatives=types.filter(k=>!adjacent||k!==prior.shopType);
  let shopType=B.shopType;
  if(!types.includes(shopType)){
   if(shopType)note('incompatible-shop-type');shopType=choose(r,alternatives.length?alternatives:types);
  }else if(adjacent&&shopType===prior.shopType&&alternatives.length)shopType=choose(r,alternatives);
  if(types.length&&!alternatives.length&&adjacent)note('type-neighbour-fallback');
  const shop=STREET_SIGN_SYSTEM.shop_types[shopType];
  let frame=null,palette=null;
  if(shop){
   const weights=Object.fromEntries(Object.entries(shop.frames).map(([k,v])=>[k,v*(family?.frame_bias?.[k]??1)]));
   frame=Object.hasOwn(STREET_SIGN_SYSTEM.frames,B.signFrame)?B.signFrame:weighted(r,weights);
   const paletteKeys=Object.keys(shop.pal),palettes=paletteKeys.filter(k=>!adjacent||k!==prior.palette);
   if(paletteKeys.length&&!palettes.length&&adjacent)note('palette-neighbour-fallback');
   palette=paletteKeys.includes(B.palette)&&(!adjacent||B.palette!==prior.palette)?B.palette:weighted(r,shop.pal,new Set(palettes.length?palettes:paletteKeys));
  }
  const curve=shop?.hours||'residential',hourFactor=hour===null?null:STREET_RULES.hours[curve]?.[Math.floor(hour)]??null;
  const mult={...(family?.mult||{})};for(const key of overlays)for(const [name,value] of Object.entries(STREET_RULES.overlays[key].mult||{}))mult[name]=(mult[name]??1)*value;
  const gateOnly=['french_villa','warehouse','civic'].includes(B.family),gate=!!B.isGate||F.gate?.bayId===B.id;
  const allowSigns=!!B.eligible&&U.sign>0&&(mult.signs??1)>0&&!['WATERFRONT','PARK_EDGE'].some(k=>overlays.includes(k))&&B.family!=='pagoda'&&(!gateOnly||gate)&&!['residential','gated'].includes(use);
  const allowAwning=!!B.eligible&&U.awning>0&&(mult.awnings??1)>0&&!['WATERFRONT','PARK_EDGE'].some(k=>overlays.includes(k))&&!gateOnly&&B.family!=='pagoda'&&(B.family!=='french_shophouse'||Number.isFinite(B.archImpost));
  const choice={groundUse:use,shopType,frame,palette,hour,hourCurve:curve,hourFactor,overlays,multipliers:mult,allowSigns,allowAwning,allowUmbrellas:!['warehouse','french_villa'].includes(B.family),gateOnly,gate,
   seatingAllowed:hour!==null&&(B.family!=='civic'||(gate&&((hour>=7&&hour<8)||(hour>=11&&hour<12)))),
   scheduled:hour!==null,marketMorning:overlays.includes('MARKET')&&hour!==null&&hour>=5&&hour<11,
   trashHour:hour!==null&&hour>=18&&hour<21,
   offering:!!input.lunar&&[1,15].includes(input.lunar.day)&&hour!==null&&hour>=17&&hour<20,
   events:input.events,parkGate:S.parkGate??null};
  if(gateOnly&&!gate)note('gate-anchor-unavailable');
  if(B.family==='french_shophouse'&&!Number.isFinite(B.archImpost))note('arch-impost-unavailable');
  const sign=descriptor(B,choice,r);
  choices[B.id]=frozen(choice);bays.push(frozen({...B,choice:choices[B.id],sign}));
  previous.set(B.side,{along:B.along,width:B.width,shopType,palette});
 }
 return {bays:yield* freezeSteps(bays,cp),choices:yield* freezeSteps(choices,cp),diagnostics:yield* freezeSteps(diagnostics,cp)};
}

export function createDressingState(input){return drain(createDressingStateSteps(input));}
export function* createDressingStateSteps(input,cp=createCheckpoint()){
 const normalized=input?.schema==='hp.street.input/1'?input:prepareStreetInput(input);
 const canonical=yield* canonicalBaysSteps(normalized,cp);
 // Exact dispatch pass-1/2 defaults. Existing passes can run against this state unchanged.
 return {input:normalized,items:[],wires:[],anchors:[],byLegacy:new Map(),colliders:[],seq:0,
  stats:{twinDowngrades:0,polesByTypeClass:{},spans:[],crossPlaced:0,crossDropped:0,drops:0,coils:0,tangles:0,meters:0,bodyRejected:0},
  fullProfile:'T3',hour:normalized.hour,date:normalized.date,weather:normalized.weather,events:normalized.events,lunar:normalized.lunar,
  bays:canonical.bays,choices:canonical.choices,signDescriptors:yield* freezeSteps(yield* filterSteps(yield* mapSteps(canonical.bays,B=>B.sign,cp),Boolean,cp),cp),
  facades:[],signs:[],bikes:[],bikeRows:[],decals:[],seats:[],groups:[],ownership:[],privateOccupancy:new Map(),occupancy:[],
  rejections:[],rejectionCounts:{},decisionDiagnostics:canonical.diagnostics,passIds:[1,2,3,4,5,6,7,8],passCounts:{1:0,2:0,3:0,4:0,5:0,6:0,7:0,8:0}};
}

/** Register the canonical sign selected for a bay; producers may call this before reserving geometry. */
export function addSignDescriptor(state,bay){
 const sign=bay?.sign || state.signDescriptors?.find(s=>s.bayId===bay?.id);
 if(!sign)return null;
 if(!state.signs.some(s=>s.id===sign.id))state.signs.push(sign);
 return sign;
}

export function finishDressingPlan(state,profile='T3'){return drain(finishDressingPlanSteps(state,profile));}
export function* finishDressingPlanSteps(state,profile='T3',cp=createCheckpoint()){
 if(!PROFILES.includes(profile))throw Error('Unknown profile '+profile);
 const selected=yield* trimDressingSteps(state,profile,cp),allIds=new Set();
 const placementRows=[];
 for(const key of COLLECTIONS)if(key!=='signs'&&key!=='groups')for(const row of selected[key]||[]){
  if(typeof row.id!=='string'||allIds.has(row.id))throw Error('Duplicate/missing plan ID '+row.id);
  allIds.add(row.id);placementRows.push(row);yield* cp();
 }
 // Global stable IDs give one sequence independent of profile and visiting/worker order.
 const ids=new Set();
 for(const k of COLLECTIONS)if(k!=='signs'&&k!=='groups')for(const r of state[k]||[]){ids.add(r.id);yield* cp();}
 const fullIds=yield* arraySteps(ids,cp);yield* stableSortSteps(fullIds,compare,cp);
 const seq=new Map();for(let i=0;i<fullIds.length;i++){seq.set(fullIds[i],i);yield* cp();}
 const input={};for(const [key,value] of Object.entries(state.input)){if(typeof value!=='function'&&key!=='SL')input[key]=value;yield* cp();}
 const out={version:1,profile,input:yield* copySteps(input,cp),choices:yield* copySteps(state.choices,cp),items:[],wires:[],colliders:yield* copySteps(state.colliders,cp),stats:yield* copySteps(state.stats,cp),facades:[],signs:[],bikes:[],bikeRows:[],decals:[],seats:[],groups:[],ownership:[],
  passIds:[],passCounts:{1:0,2:0,3:0,4:0,5:0,6:0,7:0,8:0},rejections:yield* copySteps(selected.rejections,cp),rejectionCounts:yield* copySteps(selected.rejectionCounts,cp),capReasons:yield* copySteps(selected.capReasons,cp),
  completeness:yield* copySteps(state.input.completeness,cp),decisionDiagnostics:yield* copySteps(state.decisionDiagnostics,cp),bikeLods:yield* copySteps(selected.bikeLods,cp),profilePolicy:yield* copySteps(STREET_RULES.caps.instances[profile],cp)};
 for(const key of COLLECTIONS){
  const rows=yield* arraySteps(selected[key]||[],cp);yield* stableSortSteps(rows,(a,b)=>compare(a.id,b.id),cp);
  out[key]=[];
  for(const row of rows){const rec=yield* copySteps(row,cp);if(key!=='signs'&&key!=='groups')rec.seq=seq.get(row.id);out[key].push(rec);yield* cp();}
 }
 const wires=[];for(const row of out.wires){wires.push(...trimWires([row],profile));yield* cp();}out.wires=wires;
 const passes=new Set(state.passIds||[]);
 for(const key of COLLECTIONS)if(key!=='signs'&&key!=='groups')for(const row of out[key]){
  const pass=row.pass??(key==='wires'?2:['pole','attachment','lamp','meter'].includes(row.kind)?1:null);
  if(Number.isInteger(pass)){passes.add(pass);out.passCounts[pass]=(out.passCounts[pass]||0)+1;}yield* cp();
 }
 out.passIds=yield* arraySteps(passes,cp);yield* stableSortSteps(out.passIds,(a,b)=>a-b,cp);
 const visible=new Set();for(const r of placementRows){visible.add(r.id);yield* cp();}
 out.ownership=yield* copySteps(yield* filterSteps(state.ownership,r=>!r.id||visible.has(r.id),cp),cp);
 out.stats.items=out.items.length;out.stats.wires=out.wires.length;
 out.stats.collections=Object.fromEntries(COLLECTIONS.map(k=>[k,out[k].length]));
 // No callbacks, Maps, caller references or nonfinite numbers cross the final ABI.
 return yield* freezeSteps(yield* copySteps(out,cp),cp);
}
