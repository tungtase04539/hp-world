import { vnDay, isDayPlayed } from './clock.js';
import { ruleFunction, freezeData, ruleError } from './econ.js';
const DAY_MS = 86400000;
const integer = n => Number.isSafeInteger(n) && n >= 0;
const idOk = s => typeof s === 'string' && /^[a-zA-Z0-9_-]+$/.test(s);
const lotOk = s => typeof s === 'string' && /^lot\.(k[1-8]|hq|ring_[ab])\.[a-z0-9_]+$/.test(s);
const hq = lot => lot?.id?.startsWith('lot.hq.');
const dayIndex = s => {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return null;
  const ms = Date.parse(s + 'T00:00:00Z');
  return Number.isFinite(ms) && new Date(ms).toISOString().slice(0,10) === s ? ms / DAY_MS : null;
};
const clone = v => structuredClone(v);
const validState = s => s && s.rules?.shops && s.rules?.fleet && s.rules?.economy && s.lots && s.accounts && s.queues && s.offers && Array.isArray(s.ledger);
const result = (state, extra = {}) => freezeData({ ok: true, state, ...extra });
const ownLots = (s, account, kind) => Object.values(s.lots).filter(l => !hq(l) && l.holder === account && (!kind || l.kind === kind));
const queueKind = (s, zone) => zone === s.rules.shops.queue.stallZone ? 'stall' : /^k[1-8]$/.test(zone) ? 'front' : null;
const removeQueues = (s, account, kind) => {
  for (const [zone, queue] of Object.entries(s.queues)) if (queueKind(s,zone) === kind) s.queues[zone] = queue.filter(e => e.accountId !== account);
  for (const [id, offer] of Object.entries(s.offers)) if (offer.accountId === account && s.lots[id]?.kind === kind) delete s.offers[id];
};
export const createOwnershipState = ruleFunction((tables, { solo = false, lots = [], accounts = {}, N3_requireOpenDay = tables?.shops?.inactivity?.N3_requireOpenDay } = {}) => {
  if (!tables?.shops || !tables?.fleet || !tables?.economy || !Array.isArray(lots) || typeof solo !== 'boolean' || typeof N3_requireOpenDay !== 'boolean' ||
      lots.some(l => !lotOk(l?.id) || !['front','stall','cart','hq'].includes(l.kind)) || new Set(lots.map(l=>l.id)).size !== lots.length) return ruleError('invalid_state');
  const state = { solo, N3_requireOpenDay, rules: clone({ shops: tables.shops, fleet: tables.fleet, economy: tables.economy }),
    lots: Object.fromEntries(lots.map(l=>[l.id,{ ...clone(l),holder:null,hold:null,purchasePrice:0,open:false,till:0,decor:[],stock:[] }])),
    accounts: clone(accounts), queues: {}, offers: {}, ledger: [], mail: [], lastInactivity: {} };
  for (const account of Object.values(state.accounts)) { account.wallet ??= 0; account.storage ??= []; }
  return freezeData(state);
});
export const housePrice = ruleFunction((table, id, hold = 'buy') => {
  const r = table?.rows?.find(r=>r.id===id), n = hold==='buy' ? r?.buy : hold==='rent' ? r?.rentPerPlayedDay : null;
  return integer(n) ? n : ruleError('invalid_house');
});
export const houseDailyCost = ruleFunction((table, id, { hold = 'rent', playedDays = 0, minutes = 0, legacyApartment = false } = {}) => {
  const r = table?.rows?.find(r=>r.id===id);
  if (!r || !integer(playedDays) || !Number.isFinite(minutes) || minutes < 0 || !['buy','rent'].includes(hold)) return 0;
  if (!isDayPlayed(minutes) || playedDays < r.freePlayedDays) return 0;
  return (hold === 'buy' || id==='apartment' && legacyApartment) ? r.utilities : r.rentPerPlayedDay || 0;
});
export const placePrice = ruleFunction((table, id, hold = 'buy') => {
  const r = table?.places?.find(r=>r.id===id), n = hold==='buy' ? r?.buy : hold==='rent' ? r?.rentPerOpenDay : null;
  return integer(n) ? n : ruleError('invalid_place');
});
export const placeDailyCost = ruleFunction((table, id, { hold = 'buy', open = false, helpers = 0, level = 1 } = {}) => {
  const r = table?.places?.find(r=>r.id===id);
  if (!r || !integer(helpers) || !Number.isInteger(level) || level<1 || level>4 || helpers>table.helperLimits[level-1] || !['buy','rent'].includes(hold)) return 0;
  return open ? (hold==='buy' ? r.boughtFeePerOpenDay || 0 : r.rentPerOpenDay || 0) + helpers*table.helperWage : 0;
});
export const upgradePrice = ruleFunction((table, level) => table?.upgrades?.find(r=>r.level===level)?.price || 0);
export const fleetPrice = ruleFunction((table, id) => table?.rows?.find(r=>r.id===id)?.price || 0);
export const claimLot = ruleFunction((state, lotId, accountId, hold, price, now) => {
  if (!validState(state) || !lotOk(lotId) || !idOk(accountId) || !['buy','rent'].includes(hold) || !integer(price) || !Number.isFinite(now) || typeof vnDay(now)!=='string') return ruleError('invalid_claim');
  const lot=state.lots[lotId], account=state.accounts[accountId];
  if (!lot || !account || hq(lot) || lot.kind==='hq') return ruleError('outside_model');
  if (lot.holder) return ruleError('lot_held');
  if (ownLots(state,accountId,lot.kind).length >= state.rules.shops.limits[lot.kind]) return ruleError('holding_limit');
  const expected=placePrice(state.rules.shops,lot.kind,hold);
  if (!integer(expected) || price !== (hold==='buy' ? expected : 0)) return ruleError('invalid_price');
  const offer=state.offers[lotId];
  if (!state.solo && offer && (offer.accountId!==accountId || now>=offer.expiresAt)) return ruleError('offer_reserved');
  const zone=lot.kind==='stall' ? state.rules.shops.queue.stallZone : lot.zone;
  if (!state.solo && (state.queues[zone]?.length || 0)>0 && !offer && lot.kind!=='cart') return ruleError('queue_required');
  if (!integer(account.wallet) || account.wallet < price) return ruleError('insufficient_funds');
  const s=clone(state), l=s.lots[lotId], a=s.accounts[accountId];
  l.holder=accountId; l.hold=hold; l.purchasePrice=price; l.acquiredDay=vnDay(now); l.lastOpenDay=vnDay(now); l.open=true; l.mailMarkers=[];
  l.claimSerial=(l.claimSerial||0)+1; l.purchaseKey=`purchase:${lotId}:${l.claimSerial}`;
  a.wallet-=price;
  if(price) s.ledger.push({key:l.purchaseKey,accountId,lotId,kind:lot.kind==='front'?'front_buy':'cart_buy',amount:-price});
  delete s.offers[lotId]; removeQueues(s,accountId,lot.kind);
  delete s.lastInactivity[accountId];
  return result(s,{lotId});
});
const settleLot = (s, lot, day, reason) => {
  const account=s.accounts[lot.holder], owner=lot.holder;
  const debit=s.ledger.find(e=>e.key===lot.purchaseKey && e.accountId===owner && e.lotId===lot.id && e.amount===-lot.purchasePrice);
  const refund=lot.hold==='buy' && debit ? lot.purchasePrice : 0;
  const till=integer(lot.till) ? lot.till : 0;
  const room=Math.max(0,s.rules.economy.walletCap-account.wallet);
  const paid=Math.min(room,refund+till);
  account.wallet+=paid;
  // Retain an explicit payable if the wallet ceiling prevents settlement; no lost money.
  account.pendingCredit=(account.pendingCredit||0)+refund+till-paid;
  account.storage.push(...lot.decor,...lot.stock);
  if(refund) s.ledger.push({key:`refund:${lot.purchaseKey}`,accountId:owner,lotId:lot.id,kind:'front_refund',amount:refund,purchaseKey:lot.purchaseKey});
  if(till) s.ledger.push({key:`till:${lot.purchaseKey}`,accountId:owner,lotId:lot.id,kind:'till_collect',amount:till});
  lot.holder=null; lot.hold=null; lot.purchasePrice=0; lot.open=false; lot.till=0; lot.decor=[]; lot.stock=[]; lot.releasedDay=day;
  delete s.offers[lot.id];
  return {lotId:lot.id,reason,refund,till};
};
export const releaseLot = ruleFunction((state, lotId, accountId, now) => {
  if(!validState(state)||!Number.isFinite(now)||typeof vnDay(now)!=='string') return ruleError('invalid_release');
  const lot=state.lots[lotId];
  if(!lot||hq(lot)||lot.kind==='hq'||lot.kind==='cart'||lot.holder!==accountId) return ruleError('not_releasable');
  const s=clone(state), effect=settleLot(s,s.lots[lotId],vnDay(now),'release');
  return result(s,{effects:[effect]});
});
export const queueJoin = ruleFunction((state, accountId, zone, now) => {
  if(!validState(state)||!idOk(accountId)||!Number.isFinite(now)) return ruleError('invalid_queue');
  if(state.solo) return ruleError('solo_no_queue');
  const kind=queueKind(state,zone), a=state.accounts[accountId];
  if(!kind||!a||!idOk(a.deviceId)) return ruleError('invalid_queue');
  if(ownLots(state,accountId,'front').length || ownLots(state,accountId,kind).length) return ruleError('already_holds');
  if(kind==='front' && (!['tho_ca','chu'].includes(a.rank) || !ownLots(state,accountId).some(l=>['cart','stall'].includes(l.kind)&&l.open))) return ruleError('ineligible');
  const q=state.queues[zone]||[];
  if(q.some(e=>e.accountId===accountId)) return ruleError('already_queued');
  if(q.some(e=>e.deviceId===a.deviceId)) return ruleError('device_queued');
  if(kind==='front' && Object.entries(state.queues).filter(([z,q])=>queueKind(state,z)==='front'&&q.some(e=>e.accountId===accountId)).length>=state.rules.shops.queue.maxZones) return ruleError('zone_limit');
  const s=clone(state); (s.queues[zone]??=[]).push({accountId,deviceId:a.deviceId,joinedAt:now});
  return result(s);
});
export const queuePosition = ruleFunction((state, accountId, zone) => validState(state) && !state.solo ? (state.queues[zone]||[]).findIndex(e=>e.accountId===accountId)+1 : 0);
const decline = (s, offer) => {
  const q=s.queues[offer.zone]||[], i=q.findIndex(e=>e.accountId===offer.accountId);
  if(i>=0) q.push(...q.splice(i,1));
  delete s.offers[offer.lotId];
};
export const queueOffer = ruleFunction((state, lotId, now) => {
  if(!validState(state)||!Number.isFinite(now)) return ruleError('invalid_offer');
  if(state.solo) return ruleError('solo_no_queue');
  const lot=state.lots[lotId];
  if(!lot||hq(lot)||!['front','stall'].includes(lot.kind)||lot.holder) return ruleError('unavailable');
  const existing=state.offers[lotId];
  if(existing && now<existing.expiresAt) return result(state,{offer:existing,expired:null});
  const s=clone(state), expired=existing ? clone(existing) : null;
  if(existing) decline(s,existing);
  const zone=lot.kind==='stall'?s.rules.shops.queue.stallZone:lot.zone;
  const head=(s.queues[zone]||[]).find(e=>!ownLots(s,e.accountId,lot.kind).length && !Object.values(s.offers).some(o=>o.accountId===e.accountId));
  if(!head) return result(s,{offer:null,expired});
  const offer={lotId,zone,accountId:head.accountId,offeredAt:now,expiresAt:now+s.rules.shops.queue.offerDays*DAY_MS};
  s.offers[lotId]=offer;
  return result(s,{offer,expired});
});
export const queueRespond = ruleFunction((state, accountId, lotId, { accept, hold = 'rent', price = 0, now } = {}) => {
  if(!validState(state)||typeof accept!=='boolean'||!Number.isFinite(now)) return ruleError('invalid_response');
  if(state.solo) return ruleError('solo_no_queue');
  const offer=state.offers[lotId];
  if(!offer||offer.accountId!==accountId) return ruleError('no_offer');
  if(!accept || now>=offer.expiresAt) { const s=clone(state); decline(s,offer); return result(s,{accepted:false,expired:now>=offer.expiresAt}); }
  const claimed=claimLot(state,lotId,accountId,hold,price,now);
  return claimed.ok ? freezeData({...claimed,accepted:true}) : claimed;
});
export const recordActivity = ruleFunction((state, accountId, day, { minutes = 0, soldLotIds = [] } = {}) => {
  if(!validState(state)||!state.accounts[accountId]||dayIndex(day)===null||!Number.isFinite(minutes)||minutes<0||!Array.isArray(soldLotIds)||soldLotIds.some(id=>state.lots[id]?.holder!==accountId)) return ruleError('invalid_activity');
  const s=clone(state);
  if(isDayPlayed(minutes)) s.accounts[accountId].lastPlayedDay=day;
  for(const id of soldLotIds) {s.lots[id].lastOpenDay=day;s.lots[id].open=true;}
  delete s.lastInactivity[accountId];
  return result(s);
});
export const inactivityStep = ruleFunction((state, accountId, day) => {
  if(!validState(state)||!state.accounts[accountId]||dayIndex(day)===null) return ruleError('invalid_inactivity');
  if(state.solo||state.lastInactivity[accountId]===day) return result(state,{effects:[]});
  const s=clone(state), a=s.accounts[accountId], effects=[], rules=s.rules.shops.inactivity;
  for(const lot of ownLots(s,accountId)) {
    if(!['front','stall'].includes(lot.kind)) continue;
    const age=dayIndex(day)-dayIndex(a.lastPlayedDay||lot.acquiredDay);
    const openAge=lot.kind==='front'&&s.N3_requireOpenDay ? dayIndex(day)-dayIndex(lot.lastOpenDay||lot.acquiredDay) : 0;
    if(age<0||openAge<0) continue;
    const counter=Math.max(age,openAge);
    for(const marker of rules.mailDays) {
      const key=`${lot.claimSerial}:${openAge>=age ? 'open:'+lot.lastOpenDay : 'played:'+(a.lastPlayedDay||lot.acquiredDay)}:${marker}`;
      if(counter>=marker && !lot.mailMarkers.includes(key)) { lot.mailMarkers.push(key); s.mail.push({accountId,lotId:lot.id,day,marker,key}); effects.push({lotId:lot.id,mail:marker}); }
    }
    if(counter>=rules.reclaimDays) effects.push(settleLot(s,lot,day,openAge>=rules.reclaimDays?'no_open_day':'absent'));
    else if(age>=rules.closeDays && lot.open) {lot.open=false;effects.push({lotId:lot.id,temporaryClose:true});}
  }
  s.lastInactivity[accountId]=day;
  return result(s,{effects});
});
export const cartPlacementOk = ruleFunction((carts, pos, frontDoors, hotspots) => {
  if(!Array.isArray(carts)||!Array.isArray(frontDoors)||!Array.isArray(hotspots)||!pos||pos.sidewalk!==true||![pos.x,pos.z].every(Number.isFinite)) return false;
  const live=carts.filter(c=>c?.live===true&&(!pos.id||c.id!==pos.id));
  if(live.some(c=>![c.x,c.z].every(Number.isFinite)||Math.hypot(c.x-pos.x,c.z-pos.z)<15)) return false;
  // Design supplies blocked door rectangles; G0 invents no door-clearance distance.
  if(frontDoors.some(d=>![d.minX,d.maxX,d.minZ,d.maxZ].every(Number.isFinite)||pos.x>=d.minX&&pos.x<=d.maxX&&pos.z>=d.minZ&&pos.z<=d.maxZ)) return false;
  for(const h of hotspots) {
    if(![h.x,h.z,h.radius].every(Number.isFinite)||h.radius<0) return false;
    if(Math.hypot(h.x-pos.x,h.z-pos.z)<=h.radius && live.filter(c=>Math.hypot(h.x-c.x,h.z-c.z)<=h.radius).length>=3) return false;
  }
  return true;
});
export const passiveCap = ruleFunction((table, account, day) => {
  if(!Array.isArray(table?.shops?.places)||!Array.isArray(table?.shops?.passiveByLevel)||!integer(table?.shops?.passiveTotal)||!Array.isArray(table?.fleet?.rows)||dayIndex(day)===null||!account||!Array.isArray(account.shops)||!Array.isArray(account.fleet)) return 0;
  let cap=0;
  for(const shop of account.shops) {
    const place=table.shops.places.find(p=>p.id===shop.place);
    if(place && shop.open===true && integer(account.shopLevel) && account.shopLevel>=1) cap+=table.shops.passiveByLevel[Math.min(4,place.maxLevel,account.shopLevel)-1];
  }
  for(const vehicle of account.fleet) if(vehicle.npcDriver===true && vehicle.active!==false) cap+=table.fleet.rows.find(r=>r.id===vehicle.kind)?.passivePerDay||0;
  return integer(cap) ? Math.min(table.shops.passiveTotal,cap) : 0;
});

/** Additive preflight for authority/solo adapters; does not change S1 reducers. */
export const validateOwnershipState = ruleFunction(state => {
  if (!validState(state) || typeof state.solo !== 'boolean' || typeof state.N3_requireOpenDay !== 'boolean' ||
    !Array.isArray(state.mail) || !state.lastInactivity) return ruleError('invalid_state');
  for (const [id,a] of Object.entries(state.accounts)) {
    if (!idOk(id) || !a || !integer(a.wallet) || a.wallet>state.rules.economy.walletCap ||
      !Array.isArray(a.storage) || a.pendingCredit!==undefined&&!integer(a.pendingCredit) ||
      a.lastPlayedDay!==undefined&&dayIndex(a.lastPlayedDay)===null) return ruleError('invalid_account');
  }
  for (const [id,l] of Object.entries(state.lots)) {
    if (!l || id!==l.id || !lotOk(id) || !['front','stall','cart','hq'].includes(l.kind) ||
      !integer(l.till) || !integer(l.purchasePrice) || !Array.isArray(l.stock) || !Array.isArray(l.decor) ||
      typeof l.open!=='boolean' || l.holder!==null&&!Object.hasOwn(state.accounts,l.holder) ||
      l.holder!==null&&!['buy','rent'].includes(l.hold)) return ruleError('invalid_lot');
  }
  for (const [zone,q] of Object.entries(state.queues)) {
    if (!queueKind(state,zone) || !Array.isArray(q) || new Set(q.map(e=>e?.accountId)).size!==q.length ||
      q.some(e=>!e || !Object.hasOwn(state.accounts,e.accountId) || !idOk(e.deviceId) || !Number.isFinite(e.joinedAt))) return ruleError('invalid_queue');
  }
  for (const [id,o] of Object.entries(state.offers)) {
    if (!o || id!==o.lotId || !Object.hasOwn(state.lots,id) || !Object.hasOwn(state.accounts,o.accountId) ||
      !Number.isFinite(o.offeredAt) || !Number.isFinite(o.expiresAt) || o.expiresAt<=o.offeredAt ||
      !state.queues[o.zone]?.some(e=>e.accountId===o.accountId)) return ruleError('invalid_offer');
  }
  if (state.ledger.some(e=>!e || typeof e.key!=='string' || !Number.isSafeInteger(e.amount) ||
    !Object.hasOwn(state.accounts,e.accountId))) return ruleError('invalid_ledger');
  return true;
});

/** GDD 6.4: choose an affordable rental, then close a shop whose daily fee cannot be paid.
 * A quote only: the host records it once per qualifying VN day; inventory is never removed.
 */
export const livingFallback = ruleFunction((houses,{wallet,houseId,hold='rent',playedDays=0,minutes=0,shopCost=0}={}) => {
  if (!integer(wallet) || !integer(shopCost) || !integer(playedDays) || !Number.isFinite(minutes) || minutes<0 ||
    !Array.isArray(houses?.rows) || !houses.rows.some(r=>r.id===houseId) || !['buy','rent'].includes(hold)) return ruleError('invalid_living');
  let id=houseId, cost=houseDailyCost(houses,id,{hold,playedDays,minutes});
  if (!integer(cost)) return ruleError('invalid_living');
  if (cost>wallet && hold==='rent') {
    const candidates=houses.rows.filter(r=>integer(r.rentPerPlayedDay)&&r.rentPerPlayedDay<cost)
      .map(r=>({id:r.id,cost:houseDailyCost(houses,r.id,{hold:'rent',playedDays,minutes})}))
      .filter(r=>integer(r.cost)&&r.cost<=wallet).sort((a,b)=>b.cost-a.cost);
    if (!candidates.length) return ruleError('missing_safety_net');
    ({id,cost}=candidates[0]);
  }
  // Purchased housing is retained; an unpaid utility charge creates no debt.
  const housePaid=Math.min(wallet,cost), left=wallet-housePaid;
  const shopOpen=left>=shopCost, shopPaid=shopOpen?shopCost:0;
  return freezeData({wallet:left-shopPaid,houseId:id,hold,housePaid,shopPaid,shopOpen,downgraded:id!==houseId});
});
