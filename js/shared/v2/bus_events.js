import { freezeData, ruleError, ruleFunction } from './econ.js';
import { validId } from './ids.js';
import { KITE_FEAT_IDS, RARE_ITEM_IDS } from './collectibles/ids.js';

const samples={account:'account-a',id:'receipt-1',job:'giao_hang',npc:'npc.n01_linh',so:'so.landmarks.passport_opera',lot:'lot.k1.a',zone:'K1',amount:1000,integer:1,game_day:0,quality:1,boolean:true,day:'2026-11-05',level:'quen',state:'confirmed',board:'job_skill',cup:'job',buff:'sang_khoai'};
const row=(fields,push=null,source=null,sample={})=>({fields,sample:{...Object.fromEntries(Object.entries(fields).map(([k,type])=>[k,k==='endHour'?2:samples[type]])),...sample},push,source});
/** Exact payload keys; opaque game IDs and numeric facts only. Legacy hooks run after commit, once per receipt. */
export const BUS_EVENTS = freezeData({
  'v2.legacy.life.drink':row({accountId:'account',pointId:'id',itemId:'id',amount:'amount',requestId:'id'},null,'server/src/game/life.js: command drink'),
  'v2.legacy.life2.checkin':row({accountId:'account',pointId:'id',requestId:'id'},null,'server/src/game/life2.js: command stamp'),
  'v2.legacy.quan.sale':row({accountId:'account',buyerId:'account',dishId:'id',quantity:'integer',amount:'amount',requestId:'id'},null,'server/src/game/quan.js: command buy'),
  'v2.legacy.interiors.enter':row({accountId:'account',locationId:'id'},null,'server/src/game/interiors.js: join'),
  'v2.legacy.jobs3.shift_paid':row({accountId:'account',offerId:'id',jobId:'id',amount:'amount',xp:'integer'},null,'server/src/game/jobs3.js: finish'),
  'v2.legacy.economy.purchase':row({accountId:'account',itemId:'id',amount:'amount',requestId:'id'},null,'server/src/game/economy.js: transact buy'),
  'v2.shift.done':row({accountId:'account',shiftId:'id',jobId:'job',quality:'quality',valid:'boolean',amount:'amount'},'account'),
  'v2.shop.sale':row({accountId:'account',shopId:'id',receiptId:'id',quality:'quality',amount:'amount'},'account'),
  'v2.till.filled':row({accountId:'account',shopId:'id',amount:'amount'},'account'),
  'v2.lot.changed':row({area:'zone',lotId:'lot',occupied:'boolean'},'area'),
  'v2.queue.offer':row({accountId:'account',lotId:'lot',expiresAt:'integer'},'account'),
  'v2.so.seen':row({accountId:'account',entryId:'so'},'account'),
  'v2.so.confirmed':row({accountId:'account',entryId:'so'},'account'),
  'v2.relationship.gain':row({accountId:'account',npcId:'npc',gained:'integer',points:'integer',level:'level'},'account'),
  'v2.street.start':row({area:'zone',eventId:'id',typeId:'id',gameDay:'game_day',startHour:'integer',endHour:'integer'},'area'),
  'v2.street.end':row({area:'zone',eventId:'id'},'area'),
  'v2.rep.updated':row({accountId:'account',board:'board',revision:'integer'},'account'),
  'v2.cup.updated':row({accountId:'account',kind:'cup',weekKey:'day',revision:'integer'},'account'),
  'v2.needs.buff':row({accountId:'account',buff:'buff',expiresAt:'integer'},'account'),
  'v2.service.done':row({accountId:'account',receiptId:'id',counted:'boolean'},'account'),
  'v2.fleet.changed':row({accountId:'account',vehicleId:'id',revision:'integer'},'account'),
  'v2.home.changed':row({accountId:'account',homeId:'id',revision:'integer'},'account'),
  'v2.story.progress':row({accountId:'account',chapterId:'id',stepId:'id'},'account'),
  'v2.kite.feat':row({accountId:'account',entryId:'so',flightId:'id'},null,'KF1b: server/src/game/kite_feats.js after commit',{entryId:'so.dieu.dt01'}),
  'v2.rare.found':row({accountId:'account',entryId:'so',sourceId:'id',receiptId:'id'},null,'KF1c: server/src/game/rare_items.js after commit',{entryId:'so.rare.r01_thu_cu_that_lac'}),
  'v2.rep.changed':row({accountId:'account',zone:'id',total:'integer'},'account'),
});
const opaque=v=>typeof v==='string'&&/^[a-zA-Z0-9][a-zA-Z0-9_.:-]{0,159}$/.test(v);
function field(type,v){
  if(type==='id'||type==='account')return opaque(v);
  if(['job','npc','so','lot'].includes(type))return validId(type,v);
  if(type==='zone')return typeof v==='string'&&/^K[1-8]$/.test(v);
  if(type==='amount'||type==='integer')return Number.isSafeInteger(v)&&v>=0;
  if(type==='game_day')return Number.isSafeInteger(v);
  if(type==='quality')return Number.isFinite(v)&&v>=.8&&v<=1.25;
  if(type==='boolean')return typeof v==='boolean';
  if(type==='day')return typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&new Date(`${v}T00:00:00Z`).toISOString().slice(0,10)===v;
  return ({level:['la','biet_mat','quen','than','tri_ky'],state:['seen_unconfirmed','confirmed'],board:['job_skill','busy_shop','nice_home','collector','strongest_club'],cup:['job','fishing','chess','delivery_relay'],buff:['sang_khoai']}[type]||[]).includes(v);
}
const collectiblePayload=payload=>{
  if(![Object.prototype,null].includes(Object.getPrototypeOf(payload))||Reflect.ownKeys(payload).length!==Object.keys(payload).length)return false;
  for(const key in payload)if(!Object.hasOwn(payload,key))return false;
  return Object.values(Object.getOwnPropertyDescriptors(payload)).every(d=>Object.hasOwn(d,'value'));
};
export const validateBusEvent = ruleFunction((kind,payload) => {
 try{
  if(typeof kind!=='string'||!/^[a-z0-9]+(\.[a-z0-9_]+)+$/.test(kind)||!Object.hasOwn(BUS_EVENTS,kind))return ruleError('unknown_bus_event');
  const fields=BUS_EVENTS[kind].fields;
  if(!payload||typeof payload!=='object'||Array.isArray(payload)||Object.keys(payload).length!==Object.keys(fields).length||Object.keys(payload).some(k=>!Object.hasOwn(fields,k))||Object.entries(fields).some(([key,type])=>!Object.hasOwn(payload,key)||!field(type,payload[key])))return ruleError('invalid_bus_payload');
  if(kind==='v2.kite.feat'&&(!collectiblePayload(payload)||!KITE_FEAT_IDS.includes(payload.entryId)))return ruleError('invalid_bus_payload');
  if(kind==='v2.rare.found'&&(!collectiblePayload(payload)||!RARE_ITEM_IDS.includes(payload.entryId)))return ruleError('invalid_bus_payload');
  if(kind==='v2.street.start'&&(payload.startHour>=24||payload.endHour>24||payload.endHour<=payload.startHour||payload.endHour-payload.startHour>3))return ruleError('invalid_event_hours');
  return true;
 }catch(error){
  if(kind==='v2.kite.feat'||kind==='v2.rare.found')return ruleError('invalid_bus_payload');
  throw error;
 }
});
