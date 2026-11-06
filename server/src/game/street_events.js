import { streetEventsAt, streetScheduleForDay } from '../../../js/shared/v2/world/street.js';
import { zoneOf } from '../../../js/shared/v2/world/objects.js';
import { GAME_DAY_S, V2_CLOCK_EPOCH_MS, gameTime } from '../../../js/shared/v2/clock.js';
import { validateBusEvent } from '../../../js/shared/v2/bus_events.js';
import { acceptedActor } from './transit.js';

const areas = Object.freeze(Array.from({ length: 8 }, (_, i) => `K${i + 1}`));
const boundary = (day, hour) => V2_CLOCK_EPOCH_MS + (day * 24 + hour) * GAME_DAY_S * 1000 / 24;
const occurrence = row => ({ id: row.occurrence_key, type: row.type, zone: row.area,
  gameDay: Number(row.game_day), startHour: row.start_hour, endHour: row.end_hour,
  durationGameHours: row.end_hour - row.start_hour });
const rowsOrThrow = rows => {
  if (!Array.isArray(rows)) throw new Error(rows?.code || 'invalid_street_schedule');
  return rows;
};

/** start/stop belong to the flag-on API. No import-time or constructor effects.
 * SQL is restricted to these coarse ticks/HTTP reads, never movement callbacks.
 */
export function createStreetScheduler({ app, tables, db }) {
  let running = false, cancel = null, tail = Promise.resolve(), current = new Map();
  const owned = new Map(), off = [];
  const now = () => Math.floor(app.nowMs());

  function clearOwned(session) {
    if (owned.has(session) && session.area === owned.get(session)) delete session.area;
    owned.delete(session);
  }
  function refreshAreas() {
    const at = now(), live = new Set(app.get('sessions').byAccount.values());
    for (const session of owned.keys()) if (!live.has(session)) clearOwned(session);
    for (const session of live) {
      const actor = acceptedActor(session, at), area = actor && zoneOf(tables, actor.x, actor.z);
      if (typeof area === 'string' && /^K[1-8]$/.test(area)) {
        session.area = area; owned.set(session, area);
      } else {
        delete session.area; owned.delete(session);
      }
    }
  }
  function emit(kind, payload) {
    if (!running) return;
    if (validateBusEvent(kind, payload) !== true) throw new Error('invalid_street_payload');
    // Re-read accepted entities AFTER the awaited commit and immediately before
    // each area push. Gateway performs its existing CAPS + area filtering.
    refreshAreas();
    app.get('v2bus').emit(kind, payload);
  }
  async function reconcile() {
    if (!running) return null;
    const at = now(), day = gameTime(at).day;
    const schedule = areas.flatMap(area => rowsOrThrow(streetScheduleForDay(tables, area, day)));
    const active = new Map(areas.flatMap(area => rowsOrThrow(streetEventsAt(tables, area, at))).map(e => [e.id, e]));
    const transitions = await db.tx(async q => {
      const changes = [];
      // End rows from DB as well as RAM: restart can have an empty current map.
      const open = (await q.query('SELECT * FROM v2_street_events WHERE ended_at IS NULL')).rows;
      for (const row of open) {
        const ended = boundary(Number(row.game_day), row.end_hour);
        if (ended > at) continue;
        const changed = await q.one(`UPDATE v2_street_events SET ended_at=$2
          WHERE occurrence_key=$1 AND ended_at IS NULL RETURNING area,occurrence_key,started_at`,
        [row.occurrence_key, new Date(ended)]);
        if (changed?.started_at) changes.push(['v2.street.end', { area: changed.area, eventId: changed.occurrence_key }]);
      }
      for (const e of schedule) {
        const isActive = active.has(e.id), ended = boundary(e.gameDay, e.endHour);
        if (!isActive && ended > at) continue; // future schedule is returned, not started early
        if (isActive && current.has(e.id)) continue;
        const inserted = await q.one(`INSERT INTO v2_street_events
          (occurrence_key,area,type,game_day,start_hour,end_hour,started_at,ended_at)
          VALUES($1,$2,$3,$4,$5,$6,$7,$8) ON CONFLICT DO NOTHING RETURNING occurrence_key`,
        [e.id, e.zone, e.type, e.gameDay, e.startHour, e.endHour,
          isActive ? new Date(at) : null, isActive ? null : new Date(ended)]);
        // Wholly missed events are history, never a new toast or an end toast.
        if (inserted && isActive) changes.push(['v2.street.start', { area: e.zone, eventId: e.id,
          typeId: e.type, gameDay: e.gameDay, startHour: e.startHour, endHour: e.endHour }]);
      }
      return changes;
    });
    current = active;
    for (const [kind, payload] of transitions) emit(kind, payload);
    const persisted = (await db.query('SELECT * FROM v2_street_events WHERE game_day=$1 ORDER BY area,start_hour,occurrence_key', [day])).rows;
    const events = new Map(schedule.map(e => [e.id, e]));
    for (const row of persisted) events.set(row.occurrence_key, occurrence(row));
    refreshAreas();
    return { events: [...events.values()].sort((a, b) => a.zone.localeCompare(b.zone) || a.startHour - b.startHour || a.id.localeCompare(b.id)),
      epochMs: V2_CLOCK_EPOCH_MS, version: tables.world_v2.version };
  }
  function tick() {
    if (!running) return Promise.resolve(null);
    const work = tail.then(reconcile);
    tail = work.catch(() => {}); // one failure cannot poison later ticks
    return work;
  }
  async function stop() {
    running = false; cancel?.(); cancel = null;
    for (const dispose of off.splice(0)) dispose();
    await tail;
    for (const session of owned.keys()) clearOwned(session);
    current.clear();
  }
  return Object.freeze({
    tick, state: tick, refreshAreas,
    async start() {
      if (running) return;
      running = true;
      for (const event of ['player:join', 'player:leave', 'social:caps', 'conn:close']) {
        off.push(app.bus.on(event, refreshAreas));
      }
      cancel = app.timers.every(10000, 'v2_street_events', tick);
      try { await tick(); } catch (error) { await stop(); throw error; }
    },
    stop,
  });
}
