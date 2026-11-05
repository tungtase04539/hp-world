import { ruleFunction, shiftPay, freezeData, ruleError } from './econ.js';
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
