// Canonical full-T3 planning decisions. No browser, renderer, clock or random globals.
import {prepareStreetInputSteps} from './input.js';
import {STREET_KIT, STREET_RULES, STREET_SIGN_SYSTEM} from './street_data.js';
import {rng,sideId,weighted as legacyWeighted,uniform} from './seed.js';
import {CLASSES,contacts,toWorld,addItem} from './poles.js';
import {trimDressingSteps} from './layout.js';
import {createCheckpoint,drain,stableSortSteps,copySteps,freezeSteps,mapSteps,filterSteps,arraySteps} from './slices.js';
import {curve,trimWires} from './wires.js';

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
 const normalized=input?.schema==='hp.street.input/1'?input:yield* prepareStreetInputSteps(input,{},cp);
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

// The independently pinned dispatch modules remain immutable. These resumable
// counterparts preserve their expressions, RNG draws and callback short circuits.
// Both placement APIs drain these iterators; regression tapes compare dispatch.
const W=STREET_KIT.wires,PI=Math.PI,lerp=(a,b,t)=>a+(b-a)*t;
export function* legacyPolesSteps(state,cp=createCheckpoint()){
 const input=state.input;
 const list=[];for(const rows of [input.poleI||[],input.poleLampI||[],input.trafoI||[]])for(const row of rows){list.push(row);yield* cp();}
 yield* stableSortSteps(list,(a,b)=>{const A=typeof a.S==='number'?input.sides[a.S]:a.S,B=typeof b.S==='number'?input.sides[b.S]:b.S;return A.ri-B.ri||A.si-B.si||A.side-B.side||a.x-b.x||a.z-b.z;},cp);
 const slots=new Map();
 for(const original of list){
  yield* cp();
  const S=typeof original.S==='number'?input.sides[original.S]:original.S,C=CLASSES[S.c];if(!C)continue;
  const sid=sideId(S),slot=slots.get(sid)||0;slots.set(sid,slot+1);const r=rng(sid,slot,1);
  let item=legacyWeighted(r,C.poles.types,'pole_twin_trafo'),downgrade=false;
  if(original.kind===2){
   const shafts=[-1.1,1.1].map(v=>[original.x+S.ux*v,original.z+S.uz*v]);
   let valid=true;for(const [x,z] of shafts){
    valid=input.clearDisc(x,z,.3);yield* cp();if(!valid)break;
    valid=!input.inBuilding(x,z);yield* cp();if(!valid)break;
    valid=!input.obstHit(x,z,.3,original);yield* cp();if(!valid)break;
   }
   item=valid?'pole_twin_trafo':'pole_round_10';downgrade=!valid;
   if(valid)state.colliders.push(...shafts.map(([x,z])=>({x,z,r:.22})));
   if(downgrade)state.stats.twinDowngrades++;
  }
  const rec={id:`${sid}/${slot}/1`,kind:'pole',item,x:original.x,y:original.y||0,z:original.z,yaw:original.heading+Math.PI/2,lod:0,side:sid,seq:state.seq++};
  state.items.push(rec);const anchor={...rec,S,C,original,slot,downgrade,top:Math.max(...contacts(item).map(p=>p[1])),contacts:contacts(item).map(p=>toWorld(rec,p))};
  state.anchors.push(anchor);state.byLegacy.set(original,anchor);
  const k=C.id+':'+item;state.stats.polesByTypeClass[k]=(state.stats.polesByTypeClass[k]||0)+1;
  if(original.kind===1)addItem(state,rec,legacyWeighted(r,C.poles.lamp),'lamp','lamp');
  if(['t','r'].includes(S.c)&&r()<1/3)addItem(state,rec,'telecom_box','splice');
 }
 yield* cp();
}

function* bodySafeSteps(state,pts,cp,min=2.65){
 for(let i=0;i<pts.length;i+=3){const low=pts[i+1]<state.input.groundY(pts[i],pts[i+2])+min;yield* cp();if(low)return false;}return true;
}
function addWire(state,id,kind,d,pts,meta={}){
 const mid=Math.floor(pts.length/6)*3,cell=`${Math.floor(pts[mid]/300)}:${Math.floor(pts[mid+2]/300)}`;
 state.wires.push({id,cell,kind,d,pts,far:false,seq:state.seq++,...meta});
}
function* strandSteps(state,id,a,b,kind,r,meta,cp){
 const L=Math.hypot(b[0]-a[0],b[2]-a[2]),loose=r()<W.bundle.loose_strand_prob,droop=r()<W.bundle.droop_strand_prob;
 let sag=L*uniform(r,W.sag.s_ratio[loose?'loose':kind==='power_lv'?'power_lv':'telecom'])+(droop?uniform(r,W.bundle.droop_extra_m):0);
 const spread=uniform(r,W.bundle.spread_m),phase=r()*2*PI,d=uniform(r,W.strand_diam_m[kind]);
 let pts;for(let j=0;j<10;j++){pts=curve(a,b,sag,16,spread,phase);if((yield* bodySafeSteps(state,pts,cp)))break;sag*=.5;}
 if(!(yield* bodySafeSteps(state,pts,cp))){state.stats.bodyRejected++;return;}
 addWire(state,id,kind,d,pts,{...meta,droop,loose,curve:{a,b,sag,spread,phase}});
}
function* legacyFacadeSteps(input,P,along,opposite,cp){
 const S=P.S,side=opposite?(typeof S.opp==='number'?input.sides[S.opp]:S.opp):S;if(!side)return null;
 const projection=(P.x-S.ax)*S.ux+(P.z-S.az)*S.uz+along;
 if(projection<0||projection>S.L)return null;
 const fac=input.crossSection(side).fac;yield* cp();
 const x=S.ax+S.ux*projection+side.nx*fac,z=S.az+S.uz*projection+side.nz*fac;
 const open=input.openReal(x,z);yield* cp();if(open)return null;
 const inside=input.inBuilding(x+side.nx*1.2,z+side.nz*1.2);yield* cp();if(!inside)return null;
 // A footprint may start slightly in front of the nominal facade; never go >0.3 m inside.
 const deep=input.inBuilding(x-side.nx*.31,z-side.nz*.31);yield* cp();if(deep)return null;
 return {x,z,side};
}
function* crossClearSteps(state,pts,cp){
 for(let i=0;i<pts.length;i+=3){const x=pts[i],z=pts[i+2],min=state.input.onCarriage(x,z)?6:5.5,low=pts[i+1]<state.input.groundY(x,z)+min-1e-6;yield* cp();if(low)return false;}return true;
}
function legacyLoop(state,P,r,tangle,index){
 const diameter=uniform(r,W.coils.size_m),turns=2+Math.floor(r()*2),length=tangle?uniform(r,W.coils.tangle_len_m):diameter,pts=[];
 for(let j=0;j<=turns*16;j++){const t=j/(turns*16),a=t*turns*2*PI;pts.push(P.x+P.S.ux*Math.cos(a)*diameter/2-P.S.nx*.18,P.y+5.4-Math.sin(a)*length/2,P.z+P.S.uz*Math.cos(a)*diameter/2-P.S.nz*.18+.025*t);}
 addWire(state,P.id+(tangle?'/tangle/':'/coil/')+index,tangle?'tangle':'coil',uniform(r,W.strand_diam_m.telecom),pts,{pole:P.id,tangle});
 state.stats[tangle?'tangles':'coils']++;
}

export function* legacyWiresSteps(state,cp=createCheckpoint()){
 const input=state.input,runLengths=new Map(),restoreSpans=[];
 for(const [a,b]of input.spans||[]){
  yield* cp();
  const A=state.byLegacy.get(a),B=state.byLegacy.get(b);if(!A||!B)continue;
  const r=rng(A.side,A.slot+':'+B.id,2),id=A.id+'~'+B.id,L=Math.hypot(B.x-A.x,B.z-A.z);
  runLengths.set(A.id,(runLengths.get(A.id)||0)+L);
  for(let k=0;k<3;k++){
   yield* cp();
   const start=A.contacts[k],end=B.contacts[k],sag=L*uniform(r,W.sag.s_ratio.power_lv);
   addWire(state,id+'/mv/'+k,'power_lv',uniform(r,W.strand_diam_m.power_lv),curve(start,end,sag,16),{span:id,mv:true,curve:{a:start,b:end,sag,spread:0,phase:0}});
  }
  const range=A.C.wires.strands,tangle=Math.max(a.tangle||0,b.tangle||0),lo=tangle===2?lerp(...range,.85):tangle===1?lerp(...range,.25):range[0],hi=tangle===1?lerp(...range,.75):range[1];
  const landmark=!!input.featured((A.x+B.x)/2,(A.z+B.z)/2),n=Math.max(1,Math.round((Math.floor(uniform(r,[lo,hi+1])))*(landmark?STREET_RULES.overlays.LANDMARK.mult.wires:1)));
  state.stats.spans.push({id,class:A.C.id,n,range,landmark,tangle});
  restoreSpans.push({A,B,id,stat:state.stats.spans.at(-1)});
  let maxSpread=0;
  for(let k=0;k<n;k++){
   yield* cp();
   const u=r(),kind=u<.35?'power_lv':u<.7?'telecom':u<.85?'coax':'fibre_drop';
   const height=P=>kind==='power_lv'?P.top-uniform(r,W.attach.power_y_from_top):uniform(r,W.attach.telecom_y);
   yield* strandSteps(state,id+'/strand/'+k,[A.x,A.y+height(A),A.z],[B.x,B.y+height(B),B.z],kind,r,{span:id,strand:k},cp);
   maxSpread=Math.max(maxSpread,state.wires.at(-1).curve?.spread||0);
  }
  // Several separated cores preserve the silhouette of dense legacy tangles at distance.
  // They share the cell mesh/material; no extra draw calls or random-stream changes.
  const cores=tangle===2?3:tangle===1?2:1;
  for(let k=0;k<cores;k++){
   yield* cp();
   const offset=(k-(cores-1)/2)*.38;
   const fa=[A.x,A.y+6+offset,A.z],fb=[B.x,B.y+6+offset,B.z],sag=L*(.035+k*.006);
   addWire(state,id+'/far'+(k?'/'+k:''),'bundle',Math.max(.18,maxSpread*1.4),curve(fa,fb,sag,6),{span:id,far:true,curve:{a:fa,b:fb,sag,spread:0,phase:0}});
  }
 }
 for(const P of state.anchors){
  yield* cp();
  const r=rng(P.side,P.slot,2),S=P.S,C=P.C;let drops=0;
  for(let bay=-4;bay<=4;bay++){
   yield* cp();
   if(drops>=8||r()>C.wires.drop_to_facade)continue;
   const f=(yield* legacyFacadeSteps(input,P,bay*4.5,false,cp));if(!f)continue;
   const a=[P.x,P.y+uniform(r,W.attach.telecom_y),P.z],b=[f.x,input.groundY(f.x,f.z)+uniform(r,W.attach.drop_attach_y),f.z];
   let sag=Math.hypot(b[0]-a[0],b[2]-a[2])*.035,pts;
   for(let j=0;j<10;j++){pts=curve(a,b,sag,16);if((yield* bodySafeSteps(state,pts,cp)))break;sag*=.5;}
   if(!(yield* bodySafeSteps(state,pts,cp)))continue;
   addWire(state,P.id+'/drop/'+bay,'fibre_drop',uniform(r,W.strand_diam_m.fibre_drop),pts,{pole:P.id,drop:true,facade:f.side===S?P.side:'opposite',curve:{a,b,sag,spread:0,phase:0}});drops++;
  }
  state.stats.drops+=drops;
  // Exponential event spacing gives seeded Poisson-like counts per run length.
  const length=runLengths.get(P.id)||0,rate=C.wires.cross_per_100m/100;
  for(let at=-Math.log(Math.max(1e-9,1-r()))/rate,idx=0;at<length;at+=-Math.log(Math.max(1e-9,1-r()))/rate,idx++){
   yield* cp();
   const f=(yield* legacyFacadeSteps(input,P,uniform(r,[-10,10]),true,cp));
   if(!f||input.wideAt((P.x+(f?.x||0))/2,(P.z+(f?.z||0))/2,S.ri,5)){state.stats.crossDropped++;continue;}
   const a=[P.x,P.y+6.8,P.z],b=[f.x,input.groundY(f.x,f.z)+6.0,f.z];let sag=Math.hypot(b[0]-a[0],b[2]-a[2])*.035,pts;
   for(let j=0;j<12;j++){pts=curve(a,b,sag,64);if((yield* crossClearSteps(state,pts,cp)))break;if(j<6)sag*=.5;else b[1]=input.groundY(f.x,f.z)+6.8;}
   if(!(yield* crossClearSteps(state,pts,cp))){state.stats.crossDropped++;continue;}
   addWire(state,P.id+'/cross/'+idx,'telecom',uniform(r,W.strand_diam_m.telecom),curve(a,b,sag,16),{cross:true,pole:P.id,curve:{a,b,sag,spread:0,phase:0}});state.stats.crossPlaced++;
  }
  if(r()<C.wires.coil_prob)legacyLoop(state,P,r,false,0);
  if(['t','r'].includes(S.c)&&(P.original.tangle===2||r()<.3))legacyLoop(state,P,r,true,0);
  if(P.downgrade||r()<(['t','r','h'].includes(S.c)?.5:.25)){
   const item=drops<=2?'meter_cluster_2x1':drops<=5?'meter_cluster_3x2':'meter_cluster_4x3';
   const meter=addItem(state,P,item,'meters','meter');meter.y+=.065;state.stats.meters++;
  }
 }
 // Finish the original streams, including meters, before adding any mass.
 // Every old ID, point, sequence number and random draw stays unchanged.
 const restored=state.stats.restored={strands:0,crossSpans:0,crossByClass:{}};
 for(const {A,B,id,stat}of restoreSpans){
  yield* cp();
  if(!stat.tangle)continue;
  const scale=stat.landmark?STREET_RULES.overlays.LANDMARK.mult.wires:1;
  // Both tangle levels reach the authored upper range; weak-profile trimming
  // excludes these additions without touching the original strands.
  const target=Math.max(stat.n,Math.round(stat.range[1]*scale));
  const before=stat.n;
  for(let k=before;k<target;k++){
   yield* cp();
   const r=rng(A.side,A.slot+':'+B.id+':restore:'+k,2),u=r(),kind=u<.35?'power_lv':u<.7?'telecom':u<.85?'coax':'fibre_drop';
   const height=P=>kind==='power_lv'?P.top-uniform(r,W.attach.power_y_from_top):uniform(r,W.attach.telecom_y);
   const count=state.wires.length;
   yield* strandSteps(state,id+'/strand/'+k,[A.x,A.y+height(A),A.z],[B.x,B.y+height(B),B.z],kind,r,{span:id,strand:k,restored:true},cp);
   if(state.wires.length>count){stat.n++;restored.strands++;}
  }
 }
 // Fill only a measured class deficit, using the real connected run length.
 // Unknown building families are left unknown: the legacy input has no family
 // facts, so no estate multiplier or replacement facade is inferred here.
 const groups=new Map(),crossCounts=new Map();
 for(const w of state.wires){if(w.cross)crossCounts.set(w.pole,(crossCounts.get(w.pole)||0)+1);yield* cp();}
 for(const P of state.anchors){
  yield* cp();
  const length=runLengths.get(P.id)||0;if(!length)continue;
  const key=P.C.id;if(!groups.has(key))groups.set(key,{anchors:[],expected:0,placed:0});
  const g=groups.get(key),scale=input.featured(P.x,P.z)?STREET_RULES.overlays.LANDMARK.mult.wires:1;
  g.anchors.push(P);g.expected+=length*P.C.wires.cross_per_100m/100*scale;
 }
 for(const P of state.anchors){const g=groups.get(P.C.id);if(g)g.placed+=crossCounts.get(P.id)||0;yield* cp();}
 for(const [key,g]of groups){
  yield* cp();
  const target=Math.round(g.expected),row=restored.crossByClass[key]={expected:g.expected,target,before:g.placed,added:0,missing:0};
  // Separate streams distribute retries over eligible real opposite facades.
  const candidates=yield* mapSteps(g.anchors,P=>({P,r:rng(P.side,P.slot+':cross-restore',2)}),cp);
  for(let attempt=0;attempt<8&&g.placed<target;attempt++)for(const {P,r}of candidates){
   yield* cp();
   if(g.placed>=target)break;
   const f=(yield* legacyFacadeSteps(input,P,uniform(r,[-10,10]),true,cp)),S=P.S;
   if(!f||input.wideAt((P.x+f.x)/2,(P.z+f.z)/2,S.ri,5)||input.featured((P.x+f.x)/2,(P.z+f.z)/2))continue;
   const a=[P.x,P.y+6.8,P.z],b=[f.x,input.groundY(f.x,f.z)+6.0,f.z];
   let sag=Math.hypot(b[0]-a[0],b[2]-a[2])*.035,pts;
   for(let j=0;j<12;j++){pts=curve(a,b,sag,64);if((yield* crossClearSteps(state,pts,cp)))break;if(j<6)sag*=.5;else b[1]=input.groundY(f.x,f.z)+6.8;}
   if(!(yield* crossClearSteps(state,pts,cp)))continue;
   addWire(state,P.id+'/cross/restore/'+attempt,'telecom',uniform(r,W.strand_diam_m.telecom),curve(a,b,sag,16),{cross:true,pole:P.id,restored:true,curve:{a,b,sag,spread:0,phase:0}});
   state.stats.crossPlaced++;restored.crossSpans++;row.added++;g.placed++;
  }
  row.missing=Math.max(0,target-g.placed);
 }
 yield* cp();
}
