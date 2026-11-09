// Inactive pass 4: no renderer or legacy integration.
import {STREET_KIT, STREET_RULES, STREET_SIGN_SYSTEM} from './street_data.js';
import {rng} from './seed.js';
import {singleGroup as one,cartGroup as stall,at,yawOf,pick,classOf,compare,nearestBay,choiceOf,owns,permitted,piece,shape,reserveGroup,quanGroups,cornerFacts,gateFacts,markMissingGate,marketRecord,refreshAccounting} from './stalls.js';

const UMBRELLAS=STREET_KIT.items.filter(i=>i.cat==='umbrella').map(i=>i.id);
const CARTS=new Set(STREET_KIT.items.filter(i=>i.cat==='cart').map(i=>i.id));
function freeIntervals(S){return S.ok.flatMap((ok,k)=>ok&&!S.occ[k]?[[Math.max(0,S.off+k*3),Math.min(S.L,S.off+(k+1)*3)]]:[]);}
function market(state,S){
 const bays=state.input.bays.filter(B=>B.side===S.id&&state.choices[B.id].overlays.includes('MARKET'));
 if(!bays.length)return;
 const intervals=freeIntervals(S),morning=state.hour!==null&&state.hour>=5&&state.hour<11;
 const record=morning?marketRecord(state,S,intervals.reduce((n,[a,b])=>n+b-a,0)):null;
 if(state.hour===null)return;
 const factor=STREET_RULES.hours.morning_market[Math.floor(state.hour)],slots=[];
 for(let t=1.8,k=0;t<S.L-1.8;k++){
  const r=rng(S.id,'market:'+k,4),pitch=2.5+r();slots.push({t,k,pitch});t+=pitch;
 }
 for(let i=0;i<slots.length;i++){
  const {t,k}=slots[i],B=nearestBay(state,S,t),C=choiceOf(state,B);
  if(!owns(state,B)||!permitted(B,C,state.hour)||!C.overlays.includes('MARKET'))continue;
  // Morning's mandated free-kerb coverage overrides only the occupancy threshold,
  // never geometry. Outside that window the source hour curve controls presence.
  if(!morning&&rng(S.id,'market:'+k+':open',4)()>=factor*(C.multipliers.stalls??1))continue;
  const gap=Math.min(i?slots[i].t-slots[i-1].t:Infinity,i+1<slots.length?slots[i+1].t-slots[i].t:Infinity);
  const r=rng(S.id,'market:'+k+':item',4),item=C.allowUmbrellas&&gap>=2.61&&r()<.5?'stall_table_umb':'stall_table';
  const eligible=UMBRELLAS.filter(id=>{const b=shape(id).canopy;return b.max[0]-b.min[0]<gap-.01;});
  const probability=classOf(S).umbrellas*(C.multipliers.umbrellas??1);
  const umbrella=item!=='stall_table_umb'&&C.allowUmbrellas&&eligible.length&&r()<probability?pick(r,eligible):null;
  const id=S.id+'/market/'+k,g=stall(state,S,B,id,item,t,umbrella);
  if(record)record.attempts.push({id,intervals:intervals.map(([a,b])=>[Math.max(a,t-.9),Math.min(b,t+.9)]).filter(([a,b])=>b>a)});
  reserveGroup(state,g,4);
 }
}
function carts(state,S){
 const candidates=[],gates=gateFacts(S),corners=cornerFacts(state.input,S);
 const bays=state.input.bays.filter(B=>B.side===S.id);
 if((S.overlays||[]).includes('PARK_EDGE')||bays.some(B=>state.choices[B.id].overlays.includes('PARK_EDGE'))){
  if(!gates.length)markMissingGate(state,S);
  for(const G of gates){
   const B=nearestBay(state,S,G.along),C=choiceOf(state,B);if(!permitted(B,C,state.hour)||state.hour===null)continue;
   const r=rng(S.id,G.id+':cart',4),draw=r(),items=STREET_RULES.overlays.PARK_EDGE.items;
   const item=draw<items.cart_sugarcane?'cart_sugarcane':draw<items.cart_sugarcane+items.cart_fruit?'cart_fruit':null;
   if(item&&r()<(C.hourFactor??0))candidates.push({B,id:G.id+'/cart',item,along:G.along,anchorKind:'park-gate'});
  }
 }
 for(const B of bays){
  const C=choiceOf(state,B);if(!permitted(B,C,state.hour)||state.hour===null||C.overlays.includes('PARK_EDGE')||C.overlays.includes('MARKET'))continue;
  const shop=STREET_SIGN_SYSTEM.shop_types[C.shopType],r=rng(S.id,B.id+':cart',4);
  const lobby=B.family==='highrise'&&C.groundUse==='office';
  const list=(shop?.spill||[]).filter(id=>CARTS.has(id)&&(!id.includes('_umb')||C.allowUmbrellas));
  let item=list.length?pick(r,list):null;
  if(lobby)item=r()<.2?'kiosk_steel':null;
  if(B.family==='kiosk_temp')item=r()<(STREET_RULES.families.kiosk_temp.items.kiosk_steel??0)?'kiosk_steel':item;
  if(item&&r()<(C.hourFactor??0))candidates.push({B,id:B.id+'/cart',item,along:B.along,anchorKind:lobby?'lobby':'shop'});
 }
 for(const G of corners){
  const B=nearestBay(state,S,G.along),C=choiceOf(state,B);if(!permitted(B,C,state.hour)||state.hour===null||C.overlays.includes('PARK_EDGE')||C.overlays.includes('MARKET'))continue;
  const r=rng(S.id,G.id+':cart',4),list=C.overlays.includes('PORT')?['ganh','seafood_basins']:['cart_glass','cart_fruit','cart_sugarcane','ganh'];
  if(r()<(C.hourFactor??0))candidates.push({B,id:G.id+'/cart',item:pick(r,list),along:G.along,anchorKind:'corner'});
 }
 // Select spacing from canonical facts before touching occupancy. Every worker
 // makes this same selection even if it owns only some of the canonical bays.
 candidates.sort((a,b)=>a.along-b.along||compare(a.id,b.id));let end=-Infinity;
 for(const C of candidates){
  if(C.along-end<40)continue;end=C.along;if(!owns(state,C.B))continue;
  const lateral=C.anchorKind==='park-gate'?S.xs.curb+shape(C.item).body.max[2]+.02:S.xs.fac-1.2;
  const g=C.item==='stall_table_umb'?stall(state,S,C.B,C.id,C.item,C.along):one(state,S,C.B,C.id,C.item,C.along,lateral,{kind:'cart',bucket:'clutter',anchorKind:C.anchorKind});
  reserveGroup(state,g,4);
 }
}
export const kerbPass={id:4,name:'kerb',run(state){
 for(const S of state.input.sides){
  if(['p','s','t'].includes(S.c))for(let t=30,k=0;t<S.L;k++){
   const B=nearestBay(state,S,t),id=S.id+'/bin/'+k;
   if(owns(state,B))reserveGroup(state,one(state,S,B,id,'bin_120',t,S.xs.curb+.35,{bucket:'clutter',rotation:Math.PI/2}),4);
   t+=60+30*rng(S.id,'bin:'+k,4)();
  }
  market(state,S);carts(state,S);
 }
 for(const B of [...state.bays].sort((a,b)=>compare(a.id,b.id))){
  const S=state.input.sides.find(s=>s.id===B.side),C=choiceOf(state,B);if(!B.eligible)continue;
  if(C.groundUse==='office'&&(!C.gateOnly||C.gate)&&B.family!=='french_villa'&&B.family!=='pagoda'){
   for(let offset=-B.width/2+.75,k=0;offset<B.width/2;offset+=1.5,k++){
    const id=B.id+'/bollard/'+k;reserveGroup(state,one(state,S,B,id,'bollard',B.along+offset,S.xs.curb+.35,{bucket:'clutter',pitch:1.5}),4);
   }
  }
  const shop=STREET_SIGN_SYSTEM.shop_types[C.shopType];
  if(!permitted(B,C,state.hour)||!C.allowUmbrellas||shop?.quan||C.overlays.includes('MARKET')||C.overlays.includes('PARK_EDGE')||C.groundUse==='office'||state.hour===null)continue;
  const r=rng(S.id,B.id+':umbrella',4);
  if(r()>=classOf(S).umbrellas*(C.multipliers.umbrellas??1)*(C.hourFactor??0))continue;
  const item=pick(r,UMBRELLAS),depth=-shape(item).canopy.min[2]+.02,id=B.id+'/umbrella';
  reserveGroup(state,one(state,S,B,id,item,B.along,S.xs.fac-depth,{kind:'umbrella',bucket:'umbrellas'}),4);
 }
 // Own even the optional umbrellas in seating sets, using exactly their group ID
 // and complete body envelope. Pass 5 publishes the associated seating pieces.
 for(const group of quanGroups(state))reserveGroup(state,group,4);
 refreshAccounting(state);
}};
