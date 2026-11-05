import { ruleFunction, shiftPay, freezeData, ruleError } from './econ.js';
import { vnDay } from './clock.js';
import { passiveCap } from './own.js';
export const SERVICE_PAIR_CAPS = freezeData({ eat: 2, ride: 3, repair: 3, photo: 2, tour: 2, fleet_rental: 1 });
const validDay = day => typeof day === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(day) && Number.isFinite(Date.parse(day+'T00:00:00Z'));
export const serviceTable = ruleFunction(table => Array.isArray(table?.services) ? freezeData(table.services.map(r => ({ ...r }))) : ruleError('invalid_table'));
export const pairAllowed = ruleFunction((log, buyer, seller, kind, day, sameDevice) => {
  if (!Array.isArray(log) || typeof buyer !== 'string' || !buyer || typeof seller !== 'string' || !seller || buyer === seller ||
      sameDevice !== false || !validDay(day) || !Object.hasOwn(SERVICE_PAIR_CAPS, kind)) return false;
  return log.filter(e => e && e.buyer === buyer && e.seller === seller && e.kind === kind && e.vnDay === day && e.counted === true).length < SERVICE_PAIR_CAPS[kind];
});
export const servicePay = ruleFunction((table, kind, args = {}) => {
  const row = table?.services?.find(r => r.id === kind);
  const { sellerRank, seconds, quality = 1, quotedPrice, priceFactor = 1, realCustomer = false, allowed = false,
    sameDevice = true, routeVerified = false, remainingPassive = 0, tillRoom = 0, ...payArgs } = args;
  if (!row || ![seconds, quality, priceFactor, remainingPassive, tillRoom].every(Number.isFinite) || seconds < 0 || priceFactor < .8 || priceFactor > 1.2 || remainingPassive < 0 || tillRoom < 0 ||
      !Number.isFinite(quotedPrice) || quotedPrice < 0) return ruleError('invalid_service');
  const buyerPays = kind === 'tour' ? 0 : kind === 'fleet_rental' ? row.buyerMin : Math.floor(Math.max(row.buyerMin, Math.min(row.buyerMax, quotedPrice)) * (kind === 'eat' ? priceFactor : 1));
  const counted = allowed === true && realCustomer === true && sameDevice === false && (kind !== 'ride' || routeVerified === true);
  // The real-customer premium consumes the quality allowance, never adds uncapped money.
  const effectiveQuality = quality * (1 + (counted ? row.realBonus : 0));
  const work = shiftPay(table, { ...payArgs, rank: sellerRank, seconds, quality: effectiveQuality });
  let sellerGets = counted ? (kind === 'fleet_rental' ? row.tillPayment : work) : 0;
  if (row.intoTill) sellerGets = Math.floor(Math.min(sellerGets, remainingPassive, tillRoom));
  return freezeData({ buyerPays, sellerGets, intoTill: row.intoTill ? sellerGets : 0, buyerEffect: true, counted });
});

// Additive S1 completion. The host persists this entire transition in one transaction.
// Existing servicePay semantics are deliberately preserved; see the contract conflict.
const money = n => Number.isSafeInteger(n) && n >= 0;
const accountKey = s => typeof s === 'string' && /^[a-zA-Z0-9_-]{1,128}$/.test(s) && !['__proto__','constructor','prototype'].includes(s);
export const rentalAvailable = ruleFunction((rentals, buyer, now) => {
  if (!Array.isArray(rentals) || !accountKey(buyer) || !Number.isSafeInteger(now) || now<0 || typeof vnDay(now) !== 'string' ||
    rentals.some(r => !r || !accountKey(r.buyer) || !Number.isFinite(r.from) || !Number.isFinite(r.until) || r.until <= r.from)) return false;
  return !rentals.some(r => r.buyer === buyer && r.from <= now && now < r.until);
});
/**
 * State: {accounts:{id:{wallet,till,earnedPassive:{vnDay:integer},...passiveCapAccount}},
 * log:[], rentals:[], receipts:{requestId:{fingerprint,payment}}}.
 * All request fields, including sameDevice, verified duration/route and prices, are authority inputs.
 * The host must deliver buyerEffect and persist the receipt with the returned state atomically.
 */
export const settleService = ruleFunction((tables, state, request) => {
  const {requestId, buyer, seller, kind, now, sameDevice, ...args} = request || {};
  const day = vnDay(now);
  if (!accountKey(requestId) || !accountKey(buyer) || !accountKey(seller) || buyer === seller ||
    typeof day !== 'string' || !Number.isSafeInteger(now) || now<0 || typeof sameDevice !== 'boolean' || !state?.accounts ||
    !Array.isArray(state.log) || !Array.isArray(state.rentals) || !state.receipts ||
    !Object.hasOwn(state.accounts,buyer) || !Object.hasOwn(state.accounts,seller)) return ruleError('invalid_service_state');
  const a = state.accounts[buyer], b = state.accounts[seller];
  if (![a.wallet,b.wallet,b.till,tables?.economy?.walletCap].every(money) || a.wallet>tables.economy.walletCap || b.wallet>tables.economy.walletCap || !b.earnedPassive ||
    Object.values(b.earnedPassive).some(n=>!money(n))) return ruleError('invalid_service_state');
  // Fixed order makes replay independent of property insertion order.
  const fingerprint = JSON.stringify(Object.keys(request).filter(k=>k!=='now').sort().map(k=>[k,request[k]]));
  if (Object.hasOwn(state.receipts,requestId)) {
    const old = state.receipts[requestId];
    return old.fingerprint === fingerprint ? freezeData({ok:true,state:structuredClone(state),payment:structuredClone(old.payment),replayed:true}) : ruleError('idempotency_conflict');
  }
  if (kind === 'fleet_rental' && !rentalAvailable(state.rentals,buyer,now)) return ruleError('rental_active');
  const cap = passiveCap(tables,b,day), earned = b.earnedPassive[day] || 0;
  const payment = servicePay(tables.economy,kind,{...args,sameDevice,
    realCustomer:true,allowed:pairAllowed(state.log,buyer,seller,kind,day,sameDevice),
    remainingPassive:Math.max(0,cap-earned),tillRoom:Math.max(0,cap-b.till)});
  if (payment.ok === false) return payment;
  if (![payment.buyerPays,payment.sellerGets,payment.intoTill,b.till+payment.intoTill,earned+payment.intoTill].every(money)) return ruleError('invalid_service_payment');
  if (a.wallet < payment.buyerPays) return ruleError('insufficient_funds');
  const activePay = payment.sellerGets-payment.intoTill;
  if (!money(activePay) || !money(b.wallet+activePay) || b.wallet+activePay > tables.economy.walletCap) return ruleError('wallet_full');
  const next = structuredClone(state);
  next.accounts[buyer].wallet -= payment.buyerPays;
  next.accounts[seller].wallet += activePay;
  next.accounts[seller].till += payment.intoTill;
  next.accounts[seller].earnedPassive[day] = earned+payment.intoTill;
  next.log.push({buyer,seller,kind,vnDay:day,counted:payment.counted,requestId});
  if (kind === 'fleet_rental') {
    const hours = tables.economy.services.find(r=>r.id===kind).rentalHours;
    if (!Number.isFinite(hours) || hours <= 0 || !Number.isSafeInteger(now+hours*3600000)) return ruleError('invalid_rental');
    next.rentals.push({buyer,seller,from:now,until:now+hours*3600000,requestId});
  }
  next.receipts[requestId] = {fingerprint,payment};
  return freezeData({ok:true,state:next,payment,replayed:false});
});
