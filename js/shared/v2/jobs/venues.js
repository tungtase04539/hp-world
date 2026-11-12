import { SHOP_TYPE_META } from '../shop_sim.js';
import { validId } from '../ids.js';

export const VENUE_RESOLVER_VERSION = 'venues/1';
export const UNOWNABLE_VENUE_KINDS = Object.freeze([
  'boat', 'contractor', 'crane_team', 'none', 'pilot_station', 'tour_team',
]);

const empty = Object.freeze([]);
const record = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const lotKinds = new Set(['front', 'stall', 'cart']);
const shopKinds = new Set(['shop', 'cart', 'stall', 'workshop', 'photo_shop']);

/** Ownership observations only: closed lots count; reading never settles them. */
export function venuesFor(tables, ownership) {
  try {
    const jobs = tables?.jobs?.rows, shopJobs = tables?.jobs_food?.shopJobs ?? {};
    if (!Array.isArray(jobs) || !record(shopJobs) ||
        tables?.jobs_food !== undefined && (!record(tables.jobs_food) || !record(tables.jobs_food.shopJobs)) ||
        jobs.some(job => !record(job) || !validId('job', job.id) || typeof job.venueKind !== 'string') ||
        new Set(jobs.map(job => job.id)).size !== jobs.length ||
        Object.values(shopJobs).some(ids => !Array.isArray(ids) || ids.some(id => !validId('job', id))) ||
        !record(ownership) || !Array.isArray(ownership.lots) || !record(ownership.fleet) ||
        typeof ownership.fleet.licensed !== 'boolean' || !Number.isSafeInteger(ownership.fleet.vehicles) || ownership.fleet.vehicles < 0 ||
        ownership.lots.some(lot => !record(lot) || !lotKinds.has(lot.kind) || lot.shopType != null && typeof lot.shopType !== 'string')) return empty;

    const served = new Set();
    for (const { shopType } of ownership.lots) {
      if (typeof shopType !== 'string') continue;
      if (Object.hasOwn(SHOP_TYPE_META, shopType)) served.add(SHOP_TYPE_META[shopType].jobId);
      if (Object.hasOwn(shopJobs, shopType)) for (const id of shopJobs[shopType]) served.add(id);
    }
    return Object.freeze(jobs.filter(job => job.id !== 'tho_han' && (job.venueKind === 'fleet'
      ? ownership.fleet.licensed && ownership.fleet.vehicles >= 1
      : shopKinds.has(job.venueKind) && served.has(job.id)))
      .map(job => job.id).sort());
  } catch { return empty; }
}
