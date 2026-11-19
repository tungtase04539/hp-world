// Opt-in G15d presentation. Timetables, fares and eligibility belong to the shared G15a rules.
import { busStateAt, busesFor, nextArrivals, ferryStateAt, ferryDockedAt } from '../shared/v2/world/schedule.js';
import { purchaseEligibility, quote } from '../shared/v2/world/objects.js';
import { insideBox } from '../shared/v2/world/geo.js';
import { V2_CLOCK_EPOCH_MS, GAME_DAY_S, gameTime, gameHourFloat } from '../shared/v2/clock.js';
import { on } from '../gamehooks.js';
import { qaAllowed } from '../qagate.js';
import { lang } from '../i18n.js';
import transitCopy from '../../content/v2/transit.json' with { type: 'json' };
import { contentTable, contentText, drawUiText, uiJoin, uiPlain } from '../shared/ui_text.js';
import { recoverFaces } from '../shared/font_guard.js';

const T = contentTable(transitCopy, 'content/v2/transit.json');
import { createTransitMeshes } from './transit_meshes.js';
import { createTransitUI, transitText, boardingPrompt } from './transit_ui.js';

// The 120 s real Validator/vehicleAllowed probe failed before boarding implementation.
// Neither a local pose hook nor a paid receipt creates session.ride.driver.
// No ctx option may bypass this gate. I1 needs an authorized movement integration and a new real probe.
export const TRANSIT_RIDING = Object.freeze({
  ok: false, code: 'riding_unavailable',
  reason: 'Existing PILLION requires a server-assigned driver session and seat; scheduled transit has neither.',
});
const starts = new WeakMap();
const checked = value => {
  if (value?.ok === false) throw new Error('G15a transit contract: ' + value.code);
  return value;
};
const clock = ms => {
  const t = gameTime(Math.floor(ms));
  return String(t.hour).padStart(2, '0') + ':' + String(t.minute).padStart(2, '0');
};
const local = (value, language) => value?.[language === 'en' ? 'en' : 'vi'] || '';
const keyOf = bus => bus.routeId + ':' + bus.busIndex;
function waitText(tables, language, ms) {
  return ms < 60000 ? transitText(tables, language, 'stopCard', 'seconds', { seconds: Math.ceil(Math.max(0, ms) / 1000) })
    : transitText(tables, language, 'stopCard', 'nextBus', { minutes: Math.ceil(ms / 60000) });
}

/** One row per served route. The selected buses keep their canonical indices and phase.
 * The low-tier 01 rows consequently expose the honest 60/60/30 game-minute gaps.
 */
export function stopBoard(tables, stopId, nowMs, tier = 3, language = 'vi') {
  const stop = tables.transit.positions.find(p => p.id === stopId && p.kind === 'bus_stop');
  if (!stop) throw new RangeError('Unknown transit stop');
  const selected = checked(busesFor(tables, tier)), upcoming = checked(nextArrivals(tables, stopId, nowMs, tier));
  const recent = checked(nextArrivals(tables, stopId, Math.max(0, nowMs - tables.world_v2.bus.dwellS * 1000), tier));
  const rows = [];
  for (const route of tables.transit.routes.filter(r => r.stops.includes(stopId))) {
    const here = selected.filter(b => b.routeId === route.id).map(b => checked(busStateAt(tables, b.routeId, b.busIndex, nowMs)))
      .find(b => b.phase === 'dwell' && b.stopId === stopId);
    const arrival = here ? recent.find(a => a.routeId === route.id && a.busIndex === here.busIndex && a.departureMs > nowMs)
      : upcoming.find(a => a.routeId === route.id);
    if (!arrival) throw new Error('G15a arrival occurrence missing');
    const geo = tables.transit_geo.routes.find(r => r.id === route.id), waitMs = Math.max(0, arrival.arrivalMs - nowMs);
    rows.push(Object.freeze({
      routeId: route.id, busIndex: arrival.busIndex, name: local(geo?.name || route.name, language), colour: geo?.colourHex,
      arrivalMs: arrival.arrivalMs, departureMs: arrival.departureMs, waitMs,
      gameClock: clock(arrival.arrivalMs), waitText: here
        ? transitText(tables, language, 'stopCard', 'arrive', { route: route.id }) : waitText(tables, language, waitMs),
      dwelling: !!here, occurrence: keyOf(arrival) + ':' + arrival.arrivalMs,
    }));
  }
  const fare = checked(quote(tables, 'bus', { objectId: stopId }));
  return Object.freeze({ kind: 'bus', stopId, title: local(stop.name, language), rows: Object.freeze(rows),
    price: fare.price, blocked: true, canBuy: false });
}

export function ferryBoard(tables, pier, nowMs, language = 'vi') {
  if (!['south', 'north'].includes(pier)) throw new RangeError('Unknown pier');
  const docked = checked(ferryDockedAt(tables, pier, nowMs));
  const states = [0, 1].map(i => checked(ferryStateAt(tables, i, nowMs)));
  const crossing = states.find(s => s.phase === 'crossing' && s.nextPier === pier);
  const config = tables.world_v2.ferryService, hour = gameHourFloat(nowMs);
  const closed = hour < config.openGameHour || hour >= config.closeGameHour || states.every(s => s.phase === 'moored');
  const arrivalMs = docked ? nowMs : crossing ? crossing.departureMs + config.crossingS * 1000 : null;
  const destination = tables.transit_geo.ferry.pierNames[pier === 'south' ? 'north' : 'south'];
  // Both piers use the single objects-row ferry ID, not a fabricated north purchase object.
  const objectId = tables.objects.positions.find(o => o.kind === 'ferry')?.id;
  const fare = checked(quote(tables, 'ferry', { objectId }));
  const rows = arrivalMs === null ? [] : [Object.freeze({
    name: transitText(tables, language, 'ferry', 'destination', { pier_b: local(destination, language) }),
    arrivalMs, departureMs: docked?.departureMs ?? null, waitMs: Math.max(0, arrivalMs - nowMs),
    gameClock: clock(arrivalMs), waitText: docked ? transitText(tables, language, 'ferry', 'arrive')
      : waitText(tables, language, arrivalMs - nowMs),
  })];
  return Object.freeze({ kind: 'ferry', pier, objectId, title: local(tables.transit_geo.ferry.pierNames[pier], language),
    rows: Object.freeze(rows), closed, dwelling: !!docked, boatIndex: docked?.boatIndex ?? null,
    price: fare.price, blocked: true, canBuy: false });
}

/** Canvas-only map extension. The 25 transit markers reserve their CONTRACT quota;
 * c has 60 - transit.positions.length slots for events/objects. Polylines add no markers.
 */
export function createTransitLayers(tables, language = () => 'vi') {
  const positions = tables.transit.positions, stats = { unknownNames: 0 };
  if (!Array.isArray(positions) || positions.length > 60) throw new RangeError('Invalid shared map marker quota');
  const patterns = [[], [8, 4], [2, 4]];
  const visible = (p, width, height) => p.every(Number.isFinite) && p[0] >= -12 && p[0] <= width + 12 && p[1] >= -12 && p[1] <= height + 12;
  const line = (c, path, project, colour, dash, large) => {
    c.beginPath();
    path.forEach(([x, z], i) => { const p = project(x, z); i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]); });
    c.strokeStyle = colour; c.lineWidth = large ? 4 : 2; c.setLineDash(dash); c.stroke(); c.setLineDash([]);
  };
  const marker = (c, x, y, colour, large) => {
    const size = large ? 24 : 18;
    c.fillStyle = colour; c.fillRect(x - size / 2, y - size / 2, size, size);
    c.strokeStyle = '#fff8ee'; c.lineWidth = 1; c.strokeRect(x - size / 2, y - size / 2, size, size);
    return size;
  };
  const square = (c, x, y, label, colour, large) => {
    const size = marker(c, x, y, colour, large);
    c.fillStyle = '#fff'; c.font = '700 ' + (uiPlain(label).length > 2 ? 8 : 12) + 'px "Saira Condensed",sans-serif';
    c.textAlign = 'center'; c.textBaseline = 'middle'; drawUiText(c, label, x, y, size - 2);
  };
  const name = (c, x, y, label, width) => {
    c.font = '600 11px "Be Vietnam Pro",sans-serif'; c.textAlign = 'left'; c.textBaseline = 'middle';
    const textWidth = Math.min(c.measureText(uiPlain(label)).width, Math.max(0, width - x - 21));
    if (textWidth < 10) return;
    c.fillStyle = 'rgba(255,248,238,.94)'; c.fillRect(x + 15, y - 9, textWidth + 6, 18);
    c.fillStyle = '#2a1b17'; drawUiText(c, label, x + 18, y, textWidth);
  };
  const bus = {
    label: transitText(tables, language(), 'layers', 'bus') + ' 01, 02, 03 · ' + tables.transit.routes[0].fare.toLocaleString('vi-VN') + ' đ',
    enabled: true,
    draw({ ctx: c, width, height, project, large }) {
      c.save();
      try {
        tables.transit_geo.routes.forEach((route, i) => line(c, route.drivePath, project, route.colourHex, patterns[i % patterns.length], large));
        for (const stop of positions.filter(p => p.kind === 'bus_stop')) {
          const [x, y] = project(stop.x, stop.z); if (!visible([x, y], width, height)) continue;
          const routes = tables.transit.routes.filter(r => r.stops.includes(stop.id)).map(r => r.id);
          const colour = tables.transit_geo.routes.find(r => r.id === routes[0])?.colourHex || '#1b7a80';
          const ids = routes.map(id => contentText(T, ['routes', T.routes.findIndex(r => r.id === id), 'id']));
          square(c, x, y, uiJoin(ids, '/'), colour, large);
          if (large) {
            const i = T.positions.findIndex(p => p.id === stop.id);
            if (i < 0) stats.unknownNames++;
            else name(c, x, y, contentText(T, ['positions', i, 'name'], language()), width);
          }
        }
      } finally { c.restore(); }
    },
  };
  const ferry = {
    label: transitText(tables, language(), 'layers', 'ferry') + ' · ' + tables.transit.ferry.fare.toLocaleString('vi-VN') + ' đ',
    enabled: true,
    draw({ ctx: c, width, height, project, large }) {
      c.save();
      try {
        line(c, tables.transit.ferry.route, project, '#1b7a80', [6, 4], large);
        for (const pier of positions.filter(p => p.kind === 'ferry_pier')) {
          const [x, y] = project(pier.x, pier.z); if (!visible([x, y], width, height)) continue;
          const size = marker(c, x, y, '#1b7a80', large);
          c.fillStyle = '#fff'; c.font = '700 12px "Saira Condensed",sans-serif';
          c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('↔', x, y, size - 2);
          if (large) {
            const i = T.positions.findIndex(p => p.id === pier.id);
            if (i < 0) stats.unknownNames++;
            else name(c, x, y, contentText(T, ['positions', i, 'name'], language()), width);
          }
        }
      } finally { c.restore(); }
    },
  };
  return Object.freeze({ bus: Object.freeze(bus), ferry: Object.freeze(ferry), markerQuota: positions.length, otherLiteQuota: 60 - positions.length, stats });
}

async function boot(ctx, record) {
  const { tables } = ctx, language = () => typeof ctx.language === 'function' ? ctx.language() : lang;
  const doc = ctx.document || globalThis.document;
  const selected = checked(busesFor(tables, ctx.tier)), canonical = checked(busesFor(tables, 3));
  let disposed = false, models = [], ferries = [], card = null, promptSignature = '', lastArrival = null;
  const cleanups = [], layers = createTransitLayers(tables, language);
  let meshes = null, ui = null;
  const hidePrompt = () => { if (promptSignature) { ctx.prompt.hide('v2transit'); promptSignature = ''; } };
  const now = () => {
    const value = Math.floor(ctx.nowMs());
    if (!Number.isSafeInteger(value) || value < 0 || value >= 8e15) throw new TypeError('Invalid G15d nowMs');
    return value;
  };
  const showPrompt = action => {
    if (!action) { hidePrompt(); return; }
    if (promptSignature === action.text) return;
    hidePrompt(); ctx.prompt.show('v2transit', action.text, action.key, action.use); promptSignature = action.text;
  };
  const snapshots = () => models.map(s => Object.freeze({ ...s, rendered: selected.some(b => keyOf(b) === keyOf(s)) }));
  const debug = Object.freeze({
    buses: () => Object.freeze(snapshots()), ferry: () => Object.freeze(ferries.map(s => Object.freeze({ ...s }))),
  });
  function dispose() {
    if (disposed) return;
    disposed = true;
    for (const cleanup of cleanups.reverse()) cleanup();
    hidePrompt(); ui?.dispose(); meshes?.dispose();
    if (globalThis.window?.__hp?.v2transit === debug) delete globalThis.window.__hp.v2transit;
    if (starts.get(ctx) === record) starts.delete(ctx);
  }
  try {
    const unregister = ctx.map.unregisterLayer || (await import('../map2/index.js')).unregisterLayer;
    if (typeof unregister !== 'function') throw new TypeError('Existing unregisterLayer required');
    // FONT2 19/11: a failed face must not disable buses/ferries (NQVERIFY4 H1); canvas text falls back.
    if (doc?.fonts?.load) await Promise.all([
      doc.fonts.load('700 48px "Saira Condensed"', '03'),
      doc.fonts.load('600 28px "Be Vietnam Pro"', 'Sân Lạch Tray'),
    ]).catch(error => recoverFaces({ set: doc.fonts, tag: 'transit', failed: error, faces: [['Saira Condensed', 700], ['Be Vietnam Pro', 600]] }));
    // NQV5FIX: the map layer redraws its labels every map frame, so the reloaded faces show without a repaint hook.
    meshes = createTransitMeshes({ scene: ctx.scene, camera: ctx.camera, tier: ctx.tier,
      profile: ctx.profile, buses: selected, tables, doc,
      onError: error => { ctx.notify?.({ kind: 'transit_asset_error', code: error.code || 'bow_eye_load' }); },
    });
    ui = createTransitUI({ tables, doc, language });
    for (const [id, layer] of [['v2bus', layers.bus], ['v2ferry', layers.ferry]]) {
      if (ctx.map.registerLayer(id, layer) !== true) throw new Error('G15d map registration refused: ' + id);
      cleanups.push(() => unregister(id));
    }
    function update() {
      if (disposed) return;
      const time = now();
      models = canonical.map(b => checked(busStateAt(tables, b.routeId, b.busIndex, time)));
      ferries = [0, 1].map(i => checked(ferryStateAt(tables, i, time)));
      meshes.update(models.filter(s => selected.some(b => keyOf(b) === keyOf(s))), ferries);
      const host = ctx.uiState?.() || {};
      if (host.modal || host.dialogue || host.minigame || host.phoneOpen || host.mounted || host.sitting || host.riding) {
        card = null; hidePrompt(); ui.render(null); return;
      }
      const p = ctx.player.pos();
      if (!p || !Number.isFinite(p.x) || !Number.isFinite(p.z)) { card = null; hidePrompt(); ui.render(null); return; }
      const stop = tables.transit_geo.stops.find(s => insideBox(s.stopZone, p.x, p.z));
      const pier = ['south', 'north'].find(side => insideBox(tables.transit_geo.ferry[side].pontoon, p.x, p.z));
      card = stop ? stopBoard(tables, stop.id, time, ctx.tier, language()) : pier ? ferryBoard(tables, pier, time, language()) : null;
      if (!card) { hidePrompt(); ui.render(null); lastArrival = null; return; }
      const row = card.kind === 'bus' ? card.rows.find(r => r.dwelling) : card.dwelling ? card : null;
      // Shared eligibility is the sole geometry/time boundary even though actual purchases are blocked.
      const request = card.kind === 'bus' && row
        ? { kind: 'bus', objectId: stop.id, routeId: row.routeId, busIndex: row.busIndex, reqId: 'g15d_prompt' }
        : card.kind === 'ferry' && row ? { kind: 'ferry', objectId: card.objectId, pier, reqId: 'g15d_prompt' } : null;
      const eligible = request ? purchaseEligibility(tables, request, { x: p.x, z: p.z }, time).ok === true : false;
      // No boarding action exists until I1 supplies authorized passenger movement.
      // In particular, a paid label/E interaction must never point at an unavailable toast.
      showPrompt(boardingPrompt({ tables, language: language(), card, riding: TRANSIT_RIDING, eligible }));
      if (card.kind === 'bus' && row?.occurrence && lastArrival !== row.occurrence) {
        lastArrival = row.occurrence;
        ctx.toast(transitText(tables, language(), 'stopCard', 'arrive', { route: row.routeId }));
      }
      ui.render(card);
    }
    update();
    cleanups.push(on('frame', () => {
      try { update(); } catch { hidePrompt(); ui.render(null); }
    }));
    if (globalThis.window?.__hp && qaAllowed() && !Object.hasOwn(globalThis.window.__hp, 'v2transit')) {
      globalThis.window.__hp.v2transit = debug;
    }
    Object.assign(dispose, {
      inspect: () => Object.freeze({ buses: Object.freeze(snapshots()), ferry: debug.ferry(), card,
        rendering: meshes.stats(), riding: TRANSIT_RIDING, markerQuota: layers.markerQuota,
        clock: Object.freeze({ epochMs: V2_CLOCK_EPOCH_MS, gameDayS: GAME_DAY_S }), disposed }),
      ready: meshes.ready,
    });
    return Object.freeze(dispose);
  } catch (error) { dispose(); throw error; }
}

/** CONTRACT entry: repeat starts share one lifecycle; its returned function is the idempotent disposer. */
export function startTransit(ctx) {
  if (!ctx || typeof ctx !== 'object') return Promise.reject(new TypeError('G15d ctx required'));
  if (starts.has(ctx)) return starts.get(ctx).promise;
  const required = [ctx.nowMs, ctx.player?.pos, ctx.player?.yaw, ctx.player?.setPose, ctx.player?.setRiding,
    ctx.prompt?.show, ctx.prompt?.hide, ctx.toast, ctx.map?.registerLayer, ctx.map?.setDestination, ctx.buy];
  if (!ctx.scene || !ctx.camera || !ctx.tables || required.some(fn => typeof fn !== 'function')) {
    return Promise.reject(new TypeError('G15d requires the frozen client ctx contract'));
  }
  const record = { promise: null };
  starts.set(ctx, record);
  record.promise = boot(ctx, record).catch(error => { if (starts.get(ctx) === record) starts.delete(ctx); throw error; });
  return record.promise;
}
