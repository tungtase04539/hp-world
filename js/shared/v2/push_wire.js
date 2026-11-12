import { CAPS, EVENT } from '../protocol.js';
import { BUS_EVENTS, validateBusEvent } from './bus_events.js';
import { freezeData } from './econ.js';

export const V2_PUSH_EVENT = 'v2push';
const levels = ['la', 'biet_mat', 'quen', 'than', 'tri_ky'];
const boards = ['job_skill', 'busy_shop', 'nice_home', 'collector', 'strongest_club'];
const cups = ['job', 'fishing', 'chess', 'delivery_relay'];
const area = p => Number(p.area.slice(1));
const quality = p => Math.round(p.quality * 1000);
// Unsigned safe integer milliseconds, low signed word then high signed word.
const deadline = n => [n | 0, Math.floor(n / 0x100000000)];
const rows = {
  'v2.shift.done': [EVENT.V2_SHIFT_DONE, p => [quality(p), Number(p.valid), p.amount]],
  'v2.shop.sale': [EVENT.V2_SHOP_SALE, p => [quality(p), p.amount]],
  'v2.till.filled': [EVENT.V2_TILL_FILLED, p => [p.amount]],
  'v2.lot.changed': [EVENT.V2_LOT_CHANGED, p => [area(p), Number(p.occupied)]],
  'v2.queue.offer': [EVENT.V2_QUEUE_OFFER, p => deadline(p.expiresAt)],
  'v2.so.seen': [EVENT.V2_SO_SEEN, () => []],
  'v2.so.confirmed': [EVENT.V2_SO_CONFIRMED, () => []],
  'v2.relationship.gain': [EVENT.V2_RELATIONSHIP_GAIN, p => [p.gained, p.points, levels.indexOf(p.level)]],
  'v2.street.start': [EVENT.V2_STREET_START, p => [area(p), p.gameDay, p.startHour, p.endHour]],
  'v2.street.end': [EVENT.V2_STREET_END, p => [area(p)]],
  'v2.rep.updated': [EVENT.V2_REP_UPDATED, p => [boards.indexOf(p.board) + 1, p.revision]],
  'v2.cup.updated': [EVENT.V2_CUP_UPDATED, p => [cups.indexOf(p.kind) + 1, Number(p.weekKey.replaceAll('-', '')), p.revision]],
  'v2.needs.buff': [EVENT.V2_NEEDS_BUFF, p => [1, ...deadline(p.expiresAt)]],
  'v2.service.done': [EVENT.V2_SERVICE_DONE, p => [Number(p.counted)]],
  'v2.fleet.changed': [EVENT.V2_FLEET_CHANGED, p => [p.revision]],
  'v2.home.changed': [EVENT.V2_HOME_CHANGED, p => [p.revision]],
  'v2.story.progress': [EVENT.V2_STORY_PROGRESS, () => []],
  'v2.rep.changed': [EVENT.V2_REP_CHANGED, p => [/^[Kk][1-8]$/.test(p.zone) ? Number(p.zone.slice(1)) : 0, Math.min(p.total, 0x7fffffff)]],
};
export const V2_PUSH_CODES = freezeData(Object.fromEntries(Object.entries(rows).map(([kind, [code]]) => [kind, code])));

/** Full IDs stay on the internal bus. Wire frames invalidate the corresponding
 * resource; consumers reload authoritative state rather than applying deltas. */
export const toV2Push = Object.freeze((kind, payload) => {
  if (validateBusEvent(kind, payload) !== true || !Object.hasOwn(rows, kind)) return null;
  const [type, pack] = rows[kind], args = pack(payload);
  if (args.length > 8 || args.some(n => !Number.isInteger(n) || n < -0x80000000 || n > 0x7fffffff)) return null;
  const target = BUS_EVENTS[kind].push === 'area' ? { area: payload.area } : { accountId: payload.accountId };
  return freezeData({ target, type, args, caps: CAPS.V2 });
});
