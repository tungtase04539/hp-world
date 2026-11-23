// G8 proposals are grey-box simulation tuning; B1 owns balancing. No placement data.
import {freezeData,ruleFunction,ruleError,tillAccrual,counterShiftPay,clampQuality} from './econ.js';
import {passiveCap,placeDailyCost} from './own.js';
import {GAME_DAY_S} from './clock.js';

export const PROPOSALS = freezeData({
  owner:'G8 proposal (B1 tunes)', daytime:.75, night:.45,
  weather:{clear:1,cloudy:1,rain:.7,storm:.4,hot:.9}, priceElasticity:1,
  decorMax:2,reputationMax:2,decorPerItem:.05,reputationPerPoint:.001,
  reputationPerCustomer:1,counterReputationMultiplier:2,streetEventDemand:1.2,
});
// Metadata only: G0 owns the ten {id,name} rows. Quotes derive from G0 living bands.
export const SHOP_TYPE_META = freezeData({
  banh_da_cua:{jobId:'banh_da_cua',nightFriendly:false,price:'meal',template:'noodles'},
  nem_hai_san:{jobId:'nem_cua_be',nightFriendly:false,price:'meal',template:'rolls'},
  banh_mi:{jobId:'banh_mi_que',nightFriendly:true,price:'meal',template:'bread'},
  tra_da:{jobId:'tra_da',nightFriendly:true,price:'tea',template:'tea'},
  ca_phe:{jobId:'ca_phe',nightFriendly:true,price:'coffee',template:'coffee'},
  tap_hoa:{jobId:'ban_hang_cho',nightFriendly:false,price:'meal',template:'groceries'},
  sua_xe:{jobId:'sua_xe',nightFriendly:false,price:'repair',template:'repairs'},
  chup_anh:{jobId:'chup_anh',nightFriendly:false,price:'photo',template:'photos'},
  sap_cho:{jobId:'ban_hang_cho',nightFriendly:false,price:'meal',template:'market'},
  quan_ao:{jobId:'ban_hang_cho',nightFriendly:false,price:'meal',template:'clothing'},
});
const money=n=>Number.isSafeInteger(n)&&n>=0;
const finite=n=>Number.isFinite(n)&&n>=0;
const place=(tables,id)=>tables?.shops?.places?.find(p=>p.id===id);
export const basePrice = ruleFunction((tables,type)=>{
 const key=SHOP_TYPE_META[type]?.price;if(!key)return 0;
 if(key==='photo')return tables.economy.services.find(r=>r.id==='photo').buyerMin;
 const band=tables.economy.living[key];return Array.isArray(band)?(band[0]||band[1]):band;
});
export const priceInRange = ruleFunction((tables,base,price)=>money(base)&&base>0&&money(price)&&
 price>=Math.ceil(base*tables.shops.priceBand[0])&&price<=Math.floor(base*tables.shops.priceBand[1]));
export const usableLevel = ruleFunction((tables,level,kind)=>Number.isInteger(level)&&level>=1&&level<=tables.shops.passiveByLevel.length&&place(tables,kind)
 ?Math.min(level,place(tables,kind).maxLevel):0);
export const helperLimit = ruleFunction((tables,level)=>Number.isInteger(level)&&level>=1?tables?.shops?.helperLimits?.[level-1]??0:0);
export const ingredientCost = ruleFunction((tables,salePrice)=>money(salePrice)?Math.floor(salePrice*tables.shops.ingredientsFraction):0);
export const openDayCost = ruleFunction((tables,{placeKind,hold,helpers=0,level=1,open=false,temporaryClosed=false}={})=>
 temporaryClosed?0:placeDailyCost(tables.shops,placeKind,{hold,helpers,level:usableLevel(tables,level,placeKind),open}));
export const eventShopDemand = ruleFunction((events,occurrences)=>{
 if(!Array.isArray(events?.rows)||!Array.isArray(occurrences))return ruleError('invalid_event_demand');
 let demand=1;
 for(const occurrence of occurrences){
  const row=typeof occurrence?.type==='string'&&events.rows.find(row=>row?.id===occurrence.type);
  if(!row)return ruleError('unknown_event_type');
  if(row.effects?.shopDemand===true)demand=Math.max(demand,PROPOSALS.streetEventDemand);
 }
 return demand;
});
export const customersPerGameHour = ruleFunction((tables,{placeKind,shopType,gameHour,weather='clear',demand=1,reputation=1,decor=1,priceFactor=1}={})=>{
 const capacity=place(tables,placeKind)?.customersPerGameHour,meta=SHOP_TYPE_META[shopType];
 if(!finite(demand)||demand<1||demand>PROPOSALS.streetEventDemand||!finite(capacity)||!meta||!finite(gameHour)||gameHour>=24||![reputation,decor,priceFactor].every(finite)||priceFactor<tables.shops.priceBand[0]||priceFactor>tables.shops.priceBand[1]||!Object.hasOwn(PROPOSALS.weather,weather))return 0;
 const night=gameHour>=18||gameHour<6;
 const hour=PROPOSALS.daytime*(night&&!meta.nightFriendly?PROPOSALS.night:1);
 return Math.max(0,Math.min(capacity,capacity*hour*PROPOSALS.weather[weather]*Math.min(reputation,PROPOSALS.reputationMax)*Math.min(decor,PROPOSALS.decorMax)/priceFactor**PROPOSALS.priceElasticity*demand));
});
export const customerTickets = ruleFunction((tables,args={})=>{
 if(!finite(args.minutes)||typeof args.random!=='function')return ruleError('invalid_simulation');
 const expected=customersPerGameHour(tables,args)*args.minutes*60/(GAME_DAY_S/24);
 if(!finite(expected)||expected>10000)return ruleError('invalid_simulation');
 const sample=args.random();if(!finite(sample)||sample>=1)return ruleError('invalid_random');
 return Math.floor(expected)+(sample<expected%1?1:0);
});
export const shopTrafficFactors = ruleFunction(lot=>freezeData({
 decor:Math.min(PROPOSALS.decorMax,1+(Array.isArray(lot?.decor)?lot.decor.length:0)*PROPOSALS.decorPerItem),
 reputation:Math.min(PROPOSALS.reputationMax,1+(finite(lot?.reputation)?lot.reputation:0)*PROPOSALS.reputationPerPoint),
}));
/** Each shop and the shared account budget are bounded through passiveCap. Collecting never resets earned. */
export const tillStep = ruleFunction((tables,{account,vnDay:day,placeKind,till,aggregateTill=till,earnedPassive=0,shopEarned=0,minutes,customers,...flow}={})=>{
 if(![till,aggregateTill,earnedPassive,shopEarned].every(money)||aggregateTill<till||!finite(minutes)||!finite(customers))return ruleError('invalid_till');
 const level=usableLevel(tables,account?.shopLevel,placeKind);
 const shopCap=passiveCap(tables,{shopLevel:level,shops:[{place:placeKind,open:true}],fleet:[]},day);
 const cap=passiveCap(tables,account,day);
 const room=Math.max(0,Math.min(cap-earnedPassive,cap-aggregateTill,shopCap-till,shopCap-shopEarned));
 const amount=tillAccrual(tables.shops,{...flow,cap:till+room,till,minutes,customers});
 if(!money(amount))return ruleError('invalid_till');
 return freezeData({ok:true,amount,till:till+amount,earnedPassive:earnedPassive+amount,shopEarned:shopEarned+amount,cap,shopCap});
});
/** Orders, task, elapsed and learning are authority facts. Customer flow affects reputation only. */
export const counterShift = Object.freeze((tables,adapter,args={})=>{
 if(!args||typeof args!=='object')return ruleError('invalid_log');
 const {orders=[],customers=orders.length,quality:ignored,...payArgs}=args;
 if(!Array.isArray(orders)||!Number.isSafeInteger(customers)||customers<0||!Number.isSafeInteger(customers*PROPOSALS.counterReputationMultiplier)||typeof adapter?.serveCustomer!=='function'||payArgs.task&&typeof adapter?.evaluateShift!=='function')return ruleError('counter_unavailable');
 let quality;
 try {
  const scored=payArgs.task&&adapter.evaluateShift?.({task:payArgs.task,events:payArgs.events,elapsedS:payArgs.elapsedS,afkMs:payArgs.afkMs});
  if(scored&&(scored.valid!==true||!Number.isFinite(scored.quality)))return ruleError('invalid_log');
  const qualities=orders.map(order=>adapter.serveCustomer(order));
  if(qualities.some(q=>!Number.isFinite(q)||q<tables.economy.quality.min||q>tables.economy.quality.max))return ruleError('invalid_log');
  // G4's shift score is authoritative when provided; empty flow keeps the same shift quality.
  quality=clampQuality(tables.economy,scored?.quality??(qualities.length?qualities.reduce((a,b)=>a+b,0)/qualities.length:1));
 } catch(error){return ruleError(['not_learned','not_served','invalid_log','unknown_order'].includes(error.code)?error.code:'invalid_log');}
 const pay=counterShiftPay(tables.economy,{...payArgs,quality,customers});
 return freezeData({ok:true,pay,quality,reputation:customers*PROPOSALS.reputationPerCustomer*PROPOSALS.counterReputationMultiplier,customers});
});
// player_quan CHECKs (151_player_quan.sql) and the legacy cook command.
const RAW_CAP=80,PREPARED_CAP=40,COOK_BATCH=5;
const legacyUnits=(value,cap)=>(typeof value==='number'||typeof value==='string'&&/^[0-9]+$/.test(value))&&money(Number(value))&&Number(value)<=cap;
export const legacyQuanToShop = ruleFunction(row=>{
 if(!row||!['cart','indoor','mall'].includes(row.mode??'cart')||!legacyUnits(row.stock,PREPARED_CAP)||!legacyUnits(row.ingredients,RAW_CAP)||typeof row.dish_id!=='string')return ruleError('invalid_legacy_quan');
 const mode=row.mode??'cart';if(mode==='cart'&&![row.x,row.z].every(Number.isFinite))return ruleError('invalid_legacy_quan');
 return freezeData({placeKind:'cart',legacyMode:mode,legacyFacade:mode==='cart'?null:row.facade??null,
  position:mode==='cart'?{x:row.x,z:row.z}:null,dishId:row.dish_id,stock:Number(row.stock),ingredients:Number(row.ingredients),
  food:structuredClone(row.food??[]),name:row.name??'',open:row.open===true});
});

// Shared command policy: adapters authenticate and persist the complete result atomically.
import {claimLot,queueJoin,queueOffer,queueRespond,queuePosition,releaseLot,cartPlacementOk,upgradePrice} from './own.js';
import {vnDay} from './clock.js';
import {validId} from './ids.js';
import {pairAllowed,servicePay} from './services.js';
export const JOB_DAILY_CAP_SOURCES = freezeData(['job_wage','job4_wage','shop4_counter','svc_wage','talent_role_wage']);
export const JOB_DAILY_CAP_QUEST_KEY = 'quest:<accountId>:v2vp.%';
export const jobEarnedToday = ruleFunction((rows,accountId,now)=>{
 if(!Array.isArray(rows)||typeof vnDay(now)!=='string')return 0;
 return rows.filter(r=>r.account_id===accountId&&money(r.amount)&&r.amount>0&&vnDay(Number(new Date(r.created_at)))===vnDay(now)&&
  (JOB_DAILY_CAP_SOURCES.includes(r.source)||r.source==='quest'&&typeof r.idempotency_key==='string'&&r.idempotency_key.startsWith(`quest:${accountId}:v2vp.`))).reduce((sum,r)=>sum+r.amount,0);
});
export const counterPositionOk = ruleFunction((position,lot,now)=>{
 if(!position||!Number.isFinite(position.at)||!Number.isSafeInteger(now)||now-position.at<0||now-position.at>2500)return false;
 if(lot?.kind!=='cart')return position.room===`shop4:${lot?.id}`;
 return !!lot.position&&!position.room&&Math.hypot(position.x-lot.position.x,position.z-lot.position.z)<=6;
});
export const shopFingerprint = Object.freeze(value=>{
 const stable=v=>Array.isArray(v)?v.map(stable):v&&typeof v==='object'?Object.fromEntries(Object.keys(v).sort().map(k=>[k,stable(v[k])])):v;
 return JSON.stringify(stable(value));
});
const commands=freezeData({
 buy_cart:[],place_cart:['lotId'],open:['lotId'],close:['lotId'],claim:['lotId','hold'],release:['lotId'],
 menu:['lotId','shopType','price'],hours:['lotId','start','end'],decor:['lotId','item'],helpers:['lotId','count'],
 helper_npcs:['lotId','npcIds'],
 upgrade:[],collect:['lotId'],queue_join:['zone'],queue_leave:['zone'],offer_accept:['lotId','hold'],offer_decline:['lotId'],
 counter_start:['lotId'],counter_submit:['shiftId','events'],counter_heartbeat:['shiftId'],restock:['lotId','quantity'],cook:['lotId','quantity'],
});
export const validateShopIntent = ruleFunction(body=>{
 if(!body||typeof body!=='object'||Array.isArray(body)||!Object.hasOwn(commands,body.kind)||
  typeof body.requestId!=='string'||body.requestId.length<8||body.requestId.length>64||/[^a-z0-9_-]/.test(body.requestId))return ruleError('bad_request');
 if(Object.keys(body).sort().join()!==['requestId','kind',...commands[body.kind]].sort().join())return ruleError('bad_request');
 if(commands[body.kind].includes('lotId')&&(!validId('lot',body.lotId)||body.lotId.startsWith('lot.hq.')||body.lotId.length>96))return ruleError('bad_request');
 if(commands[body.kind].includes('hold')&&!['buy','rent'].includes(body.hold))return ruleError('bad_request');
 if(commands[body.kind].includes('zone')&&!/^(k[1-8]|cho_sat)$/.test(body.zone))return ruleError('bad_request');
 if(body.kind==='cook'&&(!Number.isInteger(body.quantity)||body.quantity<1||body.quantity>COOK_BATCH))return ruleError('bad_request');
 if(commands[body.kind].includes('shiftId')&&(typeof body.shiftId!=='string'||!/^[a-z0-9_:-]{1,100}$/.test(body.shiftId)))return ruleError('bad_request');
 if(body.kind==='counter_submit'&&(!Array.isArray(body.events)||body.events.length>2000||JSON.stringify(body.events).length>240000))return ruleError('bad_request');
 if(body.kind==='helper_npcs'&&(!Array.isArray(body.npcIds)||new Set(body.npcIds).size!==body.npcIds.length||
  [...body.npcIds].some(id=>!validId('npc',id)||id.trim()!==id)))return ruleError('bad_request');
 return freezeData(structuredClone(body));
});
export const shopAccount = ruleFunction((state,id)=>({shopLevel:state.accounts[id]?.shopLevel??1,
 shops:Object.values(state.lots).filter(l=>l.holder===id).map(l=>({place:l.kind,open:l.open===true})),fleet:state.accounts[id]?.fleet??[]}));

function menuDish(tables,lot){
 if(lot.kind!=='cart'||!lot.dishId||!lot.shopType)return null;
 const catalog=tables.shopJobs??tables.jobs_food?.shopJobs;
 const matches=recipe=>{
  if(recipe.foodId!==lot.dishId||!recipe.jobId)return false;
  if(catalog)return catalog[lot.shopType]?.includes(recipe.jobId)===true;
  // Standalone G8 has each counter's primary job. These two menus also serve the kitchen worker's recipes.
  return recipe.jobId===SHOP_TYPE_META[lot.shopType]?.jobId||
   recipe.jobId==='phu_bep'&&['banh_da_cua','nem_hai_san'].includes(lot.shopType);
 };
 return tables.recipes?.rows?.some(matches)||tables.recipes?.remainingRows?.some(matches)?lot.dishId:null;
}
const units=rows=>rows.reduce((sum,row)=>sum+row.quantity,0);
// Paid stock is keyed by shop type. Preserved/cooked portions keep their dish ID.
const saleRows=(lot,dishId)=>(lot.stock??[]).filter(row=>
 lot.kind==='cart'&&lot.dishId&&row.id===lot.dishId?row.id===dishId:row.id===lot.shopType);
export const stockForSale = ruleFunction((tables,lot)=>units(saleRows(lot,menuDish(tables,lot))));

function cartCooking(tables,lot,quantity=1){
 const dishId=menuDish(tables,lot),raw=lot.ingredients??0;
 const prepared=units(lot.stock??[]);
 let reason=null;
 if(!dishId)reason='recipe_unmapped';
 else if(!money(raw)||raw>RAW_CAP||!money(prepared))reason='invalid_stock';
 else if(quantity>raw)reason='no_ingredients';
 else if(quantity+prepared>PREPARED_CAP)reason='stock_full';
 return {prepared,reason,maxQuantity:reason?0:Math.min(COOK_BATCH,raw,PREPARED_CAP-prepared)};
}
export const shopPlaceView = ruleFunction((tables,lot)=>{
 const ingredients=lot.ingredients??0;
 const hasStock=lot.dishId||ingredients>0||lot.stock?.length>0;
 return freezeData({...lot,ingredients,...(lot.kind==='cart'&&hasStock?{cooking:cartCooking(tables,lot)}:{})});
});
export const shopView = ruleFunction((tables,state,id,now)=>freezeData({ok:true,solo:state.solo,level:state.accounts[id]?.shopLevel??1,
 wallet:state.accounts[id]?.wallet??0,storage:state.accounts[id]?.storage??[],places:Object.values(state.lots).filter(l=>l.holder===id).map(l=>shopPlaceView(tables,l)),
 available:Object.values(state.lots).filter(l=>!l.holder&&l.kind!=='cart'&&!l.id.startsWith('lot.hq.')).map(({id,kind,zone})=>({id,kind,zone})),
 queues:Object.fromEntries([...Object.keys(tables.shops.counts.frontsByZone),tables.shops.queue.stallZone].map(zone=>[zone,queuePosition(state,id,zone)])),
 offers:Object.values(state.offers).filter(o=>o.accountId===id),notices:state.mail.filter(m=>m.accountId===id),
 cap:passiveCap(tables,shopAccount(state,id),vnDay(now)),catalog:tables.shops,serverNow:now}));
export const applyShopIntent = ruleFunction((tables,input,id,body,facts={})=>{
 const intent=validateShopIntent(body);if(intent.ok===false)return intent;
 if(!input?.accounts?.[id]||!Number.isSafeInteger(facts.now)||facts.now<0)return ruleError('invalid_state');
 let s=structuredClone(input);const time=facts.now,account=s.accounts[id],kind=body.kind,day=vnDay(time),moves=[];
 let lot=s.lots[body.lotId];
 const take=r=>{if(r?.ok!==true)return r;s=structuredClone(r.state);return null;};
 const debit=(key,source,amount)=>{
  if(!money(amount)||s.accounts[id].wallet<amount)return ruleError('insufficient_funds');
  if(amount){s.accounts[id].wallet-=amount;moves.push({key,accountId:id,source,amount:-amount,flow:'expense'});}return null;
 };
 if(['counter_start','counter_submit','counter_heartbeat'].includes(kind))return ruleError('authority_required');
 if(kind==='buy_cart'){
  const serial=(account.cartSerial??0)+1;
  // k1 is an ID namespace for an UNPLACED portable cart, not a street coordinate.
  const lotId=`lot.k1.cart_${id.replace(/-/g,'').toLowerCase()}_${serial}`;
  if(!validId('lot',lotId)||lotId.length>96)return ruleError('invalid_cart_id');
  s.accounts[id].cartSerial=serial;s.lots[lotId]={id:lotId,kind:'cart',zone:'k1',holder:null,hold:null,purchasePrice:0,claimSerial:0,open:false,till:0,decor:[],stock:[]};
  const claimed=claimLot(s,lotId,id,'buy',place(tables,'cart').buy,time);if(claimed.ok!==true)return claimed;
  s=structuredClone(claimed.state);s.lots[lotId].open=false;lot=s.lots[lotId];
 }else if(['claim','offer_accept'].includes(kind)){
  if(!lot||lot.kind==='cart')return ruleError('unavailable');
  const price=body.hold==='buy'?place(tables,lot.kind)?.buy:0;
  const result=kind==='claim'?claimLot(s,lot.id,id,body.hold,price,time):queueRespond(s,id,lot.id,{accept:true,hold:body.hold,price,now:time});
  const error=take(result);if(error)return error;lot=s.lots[lot.id];
  if(kind==='offer_accept'&&result.accepted!==true)return ruleError('offer_expired');
  lot.open=false;
 }else if(kind==='queue_join'){
  const error=take(queueJoin(s,id,body.zone,time));if(error)return error;
 }else if(kind==='queue_leave'){
  if(s.solo)return ruleError('solo_no_queue');
  s.queues[body.zone]=(s.queues[body.zone]??[]).filter(e=>e.accountId!==id);
  for(const [key,o]of Object.entries(s.offers))if(o.accountId===id&&o.zone===body.zone)delete s.offers[key];
 }else if(kind==='offer_decline'){
  const error=take(queueRespond(s,id,body.lotId,{accept:false,now:time}));if(error)return error;
 }else if(kind==='upgrade'){
  const target=account.shopLevel+1,cost=upgradePrice(tables.shops,target);if(!cost)return ruleError('max_level');
  const error=debit(`shop4_upgrade:${id}:${target}`,'shop_upgrade',cost);if(error)return error;s.accounts[id].shopLevel=target;
 }else{
  if(!lot||lot.holder!==id)return ruleError('not_owned');
  const level=usableLevel(tables,account.shopLevel,lot.kind);
  if(kind==='release'){
   const error=take(releaseLot(s,lot.id,id,time));if(error)return error;
  }else if(kind==='place_cart'||kind==='open'){
   if(lot.kind==='cart'){
    const p=facts.position;
    if(!p||!Number.isFinite(p.at)||time-p.at<0||time-p.at>2500||!cartPlacementOk(Object.values(s.lots).filter(l=>l.kind==='cart'&&l.holder&&l.position).map(l=>({id:l.id,...l.position,live:l.open})),{...p,id:lot.id},facts.frontDoors??[],facts.hotspots??[]))return ruleError('place_invalid');
    lot.position={x:p.x,z:p.z,sidewalk:true};
   }
   // Reopening after an absence requires a fresh, qualifying authority play day.
   if(lot.temporaryClosed&&s.accounts[id].lastPlayedDay!==day)return ruleError('play_day_required');
   lot.open=true;lot.temporaryClosed=false;lot.accruedAt=time;
  }else if(kind==='close'){lot.open=false;lot.accruedAt=time;
  }else if(kind==='menu'){
   if(!Object.hasOwn(SHOP_TYPE_META,body.shopType)||!priceInRange(tables,basePrice(tables,body.shopType),body.price))return ruleError('price_out_of_band');
   lot.shopType=body.shopType;lot.price=body.price;lot.priceFactor=body.price/basePrice(tables,body.shopType);
  }else if(kind==='hours'){
   if(![body.start,body.end].every(n=>Number.isInteger(n)&&n>=0&&n<24)||body.start===body.end)return ruleError('invalid_hours');
   lot.hours={start:body.start,end:body.end};
  }else if(kind==='helpers'){
   if(!money(body.count)||body.count>helperLimit(tables,level))return ruleError('helper_limit');lot.helpers=body.count;
   if(lot.helperNpcIds)lot.helperNpcIds.sort().splice(body.count);
  }else if(kind==='helper_npcs'){
   if(body.npcIds.length>(lot.helpers??0))return ruleError('helper_limit');
   if(body.npcIds.some(npcId=>!Array.isArray(facts.triKyNpcIds)||!facts.triKyNpcIds.includes(npcId)))return ruleError('helper_not_tri_ky');
   lot.helperNpcIds=[...body.npcIds].sort();
  }else if(kind==='decor'){
   // G8 places only an existing stored item, never mints or invents furniture prices.
   const index=(account.storage??[]).findIndex(item=>item?.id===body.item&&item?.kind==='decor');
   if(typeof body.item!=='string'||index<0)return ruleError('decor_not_owned');
   (lot.decor??=[]).push(account.storage.splice(index,1)[0]);
  }else if(kind==='cook'){
   const {reason}=cartCooking(tables,lot,body.quantity);
   if(reason)return ruleError(reason);
   lot.ingredients-=body.quantity;
   const portion=(lot.stock??=[]).find(row=>row.id===lot.dishId);
   if(portion)portion.quantity+=body.quantity;
   else lot.stock.push({id:lot.dishId,quantity:body.quantity});
  }else if(kind==='restock'){
   if(!money(body.quantity)||body.quantity<1||body.quantity>100||!lot.shopType)return ruleError('bad_request');
   const cost=ingredientCost(tables,lot.price)*body.quantity;
   const error=debit(`shop4_stock:${id}:${body.requestId}`,'shop4_ingredient',cost);if(error)return error;
   (lot.stock??=[]).push({id:lot.shopType,quantity:body.quantity});
  }else if(kind==='collect'){
   if(account.wallet+lot.till>tables.economy.walletCap)return ruleError('wallet_full');
   if(lot.till)moves.push({key:`shop4_collect:${id}:${body.requestId}`,accountId:id,source:'till_collect',amount:lot.till,flow:'income'});
   account.wallet+=lot.till;lot.till=0;
  }
 }
 if(lot&&['buy_cart','claim','offer_accept'].includes(kind))Object.assign(lot,{shopType:null,price:0,priceFactor:1,helpers:0,helperNpcIds:[],hours:{start:6,end:18},decor:[],stock:[],ingredients:0,feeDays:{},accruedAt:time,temporaryClosed:false});
 for(const entry of s.ledger.slice(input.ledger.length))moves.push({key:entry.key,accountId:entry.accountId,source:entry.kind,amount:entry.amount,flow:entry.kind==='front_refund'?'refund':entry.amount<0?'expense':'income',...(entry.kind==='front_refund'?{reference:{lotId:entry.lotId,purchaseKey:entry.purchaseKey}}:{})});
 return freezeData({ok:true,state:s,moves,lotId:lot?.id??body.lotId??null});
});
/** The fee receipt belongs to the first verified sale of an OPEN VN day. */
export const recordShopSale = ruleFunction((tables,input,id,lotId,now)=>{
 const s=structuredClone(input),lot=s.lots[lotId],a=s.accounts[id],day=vnDay(now);
 if(!lot||lot.holder!==id||!lot.open||lot.temporaryClosed||typeof day!=='string')return ruleError('not_open');
 const cost=openDayCost(tables,{placeKind:lot.kind,hold:lot.hold,helpers:lot.helpers??0,level:a.shopLevel,open:true});
 const moves=[];lot.feeDays??={};
 const already=lot.feeDays[day]??0;
 if(cost>already){
  if(a.wallet<cost-already)return ruleError('insufficient_funds');
  a.wallet-=cost-already;lot.feeDays[day]=cost;
  moves.push({accountId:id,key:`shop4_day:${lot.purchaseKey}:${day}:${cost}`,source:'shop4_open_day',amount:already-cost,flow:'expense'});
 }
 lot.lastOpenDay=day;
 return freezeData({ok:true,state:s,moves,cost});
});
export const playerMeal = ruleFunction((tables,{log,buyer,seller,sameDevice,day,account,till,earnedPassive,aggregateTill=till,shopEarned=0,placeKind,price,quality,seconds,dailyCap,...pay})=>{
 const cap=passiveCap(tables,account,day),shopCap=passiveCap(tables,{shopLevel:account.shopLevel,shops:[{place:placeKind,open:true}],fleet:[]},day),allowed=pairAllowed(log,buyer,seller,'eat',day,sameDevice);
 return servicePay(tables.economy,'eat',{...pay,quotedPrice:price,sellerRank:'chu',quality,seconds,dailyCap,
  realCustomer:true,allowed,sameDevice,remainingPassive:Math.max(0,Math.min(cap-earnedPassive,shopCap-shopEarned)),tillRoom:Math.max(0,Math.min(cap-aggregateTill,shopCap-till))});
});

import {gameHourFloat,realMsUntilGameHour} from './clock.js';
import {inactivityStep} from './own.js';
export const shopIntervalEnd = ruleFunction((from,until)=>{
 if(!Number.isSafeInteger(from)||!Number.isSafeInteger(until)||from<0||until<from)return from;
 const midnight=Date.parse(vnDay(from)+'T00:00:00+07:00')+86400000;
 return Math.min(until,midnight,from+Math.max(1,Math.ceil(realMsUntilGameHour(from,(Math.floor(gameHourFloat(from))+1)%24))));
});
/** One hour/day-bounded interval; both hosts persist stock, costs, till and earned together. */
export const shopIncomeStep = ruleFunction((tables,input,id,lotId,{from,until,weather='clear',demand=1,aggregateTill,earnedPassive,shopEarned,fleet=[],counterActive=false}={})=>{
 if(!finite(demand)||demand<1||demand>PROPOSALS.streetEventDemand)return ruleError('invalid_demand');
 if(typeof counterActive!=='boolean'||!Number.isSafeInteger(from)||!Number.isSafeInteger(until)||from<0||until<from||until>shopIntervalEnd(from,until))return ruleError('invalid_interval');
 let s=structuredClone(input),lot=s.lots[lotId];
 if(!lot||lot.holder!==id)return ruleError('not_owned');
 lot.accruedAt=until;
 if(!lot.open||!lot.shopType)return freezeData({ok:true,state:s,moves:[],amount:0,sold:0});
 const preview=inactivityStep(structuredClone(s),id,vnDay(from));
 if(!preview.ok)return preview;
 if(preview.effects.some(e=>e.lotId===lotId&&(e.temporaryClose||e.reason))){lot.open=false;lot.temporaryClosed=true;return freezeData({ok:true,state:s,moves:[],amount:0,sold:0});}
 // Counter customers belong to the job shift; NPC sales resume after it ends.
 if(counterActive)return freezeData({ok:true,state:s,moves:[],amount:0,sold:0});
 const hour=gameHourFloat(from),hours=lot.hours;
 const active=hours.start<hours.end?hour>=hours.start&&hour<hours.end:hour>=hours.start||hour<hours.end;
 const factors=shopTrafficFactors(lot);
 const customers=active?customersPerGameHour(tables,{placeKind:lot.kind,shopType:lot.shopType,gameHour:hour,weather,demand,priceFactor:lot.priceFactor,...factors}):0;
 const expected=customers*(until-from)/(GAME_DAY_S*1000/24)+(lot.customerRemainder??0);
 const dishId=menuDish(tables,lot),stocked=units(saleRows(lot,dishId));
 const sold=Math.min(Math.floor(expected),stocked);
 lot.customerRemainder=expected-Math.floor(expected);
 if(sold<=0)return freezeData({ok:true,state:s,moves:[],amount:0,sold:0});
 const sale=recordShopSale(tables,s,id,lotId,from);
 if(!sale.ok){lot.open=false;return freezeData({ok:true,state:s,moves:[],amount:0,sold:0,closed:true});}
 s=structuredClone(sale.state);lot=s.lots[lotId];
 let remaining=sold;
 for(const row of saleRows(lot,dishId)){const take=Math.min(row.quantity,remaining);row.quantity-=take;remaining-=take;}
 lot.stock=lot.stock.filter(r=>r.quantity>0);lot.reputation=(lot.reputation??0)+sold*PROPOSALS.reputationPerCustomer;
 const result=tillStep(tables,{account:{...shopAccount(s,id),fleet},vnDay:vnDay(from),placeKind:lot.kind,till:lot.till,aggregateTill,earnedPassive,shopEarned,
  minutes:(until-from)/60000,customers,priceFactor:lot.priceFactor,...factors});
 if(result.ok!==true)return result;lot.till=result.till;
 return freezeData({ok:true,state:s,moves:sale.moves,amount:result.amount,sold,earnedPassive:result.earnedPassive,shopEarned:result.shopEarned});
});
