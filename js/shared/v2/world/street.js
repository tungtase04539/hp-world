import { ruleError, ruleFunction } from '../econ.js';
import { activeEvents, zoneEventsForDay, eventModifiers } from '../events.js';
import { validNow } from './geo.js';

const seedOk = tables => tables?.world_v2?.streetSeed === 'v2-street-events';
export const streetEventsAt = ruleFunction((tables, zone, nowMs) => {
  if (!validNow(nowMs)) return ruleError('invalid_event_time');
  if (!seedOk(tables)) return ruleError('invalid_street_seed');
  return activeEvents(tables.events, zone, nowMs, tables.world_v2.streetSeed);
});
export const streetScheduleForDay = ruleFunction((tables, zone, day) => seedOk(tables)
  ? zoneEventsForDay(tables.events, zone, day, tables.world_v2.streetSeed) : ruleError('invalid_street_seed'));
export const streetModifiers = ruleFunction((tables, occurrences, jobId) => eventModifiers(tables?.events, occurrences, jobId));
