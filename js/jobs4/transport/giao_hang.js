import { createTransportFrame } from './frame.js';
import { createRouteSheet, createRackPuzzle } from './route_sheet.js';
import { makeGiaoHangPlugin, deliveryRules } from '../../shared/v2/jobs/transport/giao_hang.js';
import { telemetryMetrics, validateTransportEvents } from '../../shared/v2/jobs/transport/common.js';
import { scoreLog } from '../../shared/v2/jobs_api.js';
import { freezeData } from '../../shared/v2/econ.js';

const finite = Number.isFinite, bytes = data => new TextEncoder().encode(JSON.stringify(data)).length, styles = new WeakMap();
const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
function cssLease(doc, id) {
  if (!doc.head) return () => {};
  let map = styles.get(doc); if (!map) styles.set(doc, map = new Map());
  const releases = [];
  for (const url of [new URL('../../../css/v2/transport.css', import.meta.url).href, new URL(`../../../css/v2/transport/${id}.css`, import.meta.url).href]) {
    let entry = map.get(url);
    if (!entry) { const existing = [...doc.querySelectorAll('link[rel="stylesheet"]')].find(x => x.href === url), el = existing ?? doc.createElement('link'); if (!existing) { el.rel = 'stylesheet'; el.href = url; doc.head.appendChild(el); } entry = { el, owned: !existing, count: 0 }; map.set(url, entry); }
    entry.count++; releases.push(() => { if (--entry.count === 0) { if (entry.owned) entry.el.remove(); map.delete(url); } });
  }
  return () => releases.splice(0).forEach(f => f());
}
// Shared capture boundary, not an alternate event schema/validator. A failed
// bounded log remains invalid and is never truncated or resampled for upload.
export function createTransportCapture(ports, task, plugin) {
  const cfg = ports.table.defaults.telemetry, events = [], request = log => ports.requestForEvents?.(log) ?? { events: log };
  const capacity = Math.floor((cfg.maxRequestBytes - bytes(request([]))) / (cfg.maxEventBytes + 1)) - (task.stops?.length ?? 0) - 32;
  const cadenceMs = Math.max(cfg.minIntervalMs, Math.ceil(task.shiftSeconds[1] * 1000 / capacity));
  if (capacity <= 0) throw Error('transport_request_envelope');
  let error = null, completed = false, finalScore, observedMs = task.initialObservation.atMs, previous = { ...task.initialObservation }, pose = { ...previous };
  const fail = code => { error = code; return false; };
  function read() {
    const atMs = ports.clock.now(), value = ports.vehicle.observe();
    if (!finite(atMs) || atMs < observedMs) { fail('clock_order'); return null; }
    observedMs = atMs;
    if (!value || !['x', 'z', 'v', 'h'].every(k => finite(value[k])) || value.a !== undefined && !finite(value.a)) { fail('observation_invalid'); return null; }
    pose = { x: value.x, z: value.z, v: value.v, h: value.h, ...(value.a === undefined ? {} : { a: value.a }) }; return { atMs, pose };
  }
  function append(event) {
    if (error || completed || event.atMs <= (events.at(-1)?.atMs ?? task.initialObservation.atMs)) return false;
    if (events.length >= cfg.maxEvents) return fail('event_limit');
    if (bytes(event) > cfg.maxEventBytes) return fail('event_bytes');
    if (bytes(request([...events, event])) > cfg.maxRequestBytes) return fail('request_bytes');
    const frozen = freezeData(structuredClone(event));
    try { const result = ports.emit(frozen); if (result === false || result?.then) { result?.catch?.(() => {}); return fail('emit_failed'); } } catch { return fail('emit_failed'); }
    events.push(frozen); return true;
  }
  function observe() {
    const r = read(); if (!r || error || completed) return r;
    if (r.atMs - previous.atMs >= cadenceMs) {
      const e = { atMs: r.atMs, reactionMs: r.atMs - previous.atMs, kind: 'tel', payload: { ...pose } };
      if (append(e)) { const result = telemetryMetrics(events, task, ports.table); if (!result.ok) fail(result.code); previous = { atMs: r.atMs, ...pose }; }
    }
    return r;
  }
  function beat(kind, payload, stimulusAtMs) {
    const r = read(); if (!r || !finite(stimulusAtMs) || r.atMs - stimulusAtMs < cfg.minBeatReactionMs || r.atMs <= (events.at(-1)?.atMs ?? 0)) return false;
    return append({ atMs: r.atMs, reactionMs: r.atMs - stimulusAtMs, kind, payload });
  }
  function finish() {
    if (error || completed || !ports.jobs?.validation) return false;
    if (ports.trustedFinishContext) { const context = ports.trustedFinishContext(); const proof = validateTransportEvents(events, task, { ...context, table: ports.table, finishRequest: request(events) }); if (!proof.ok) return fail(proof.code); }
    const result = scoreLog(ports.jobs, plugin, events, task); if (!result.valid) return false;
    finalScore = result; completed = true; ports.onComplete?.(freezeData(structuredClone(request(events)))); return true;
  }
  return Object.freeze({ read, observe, beat, finish, fail, request, get events() { return freezeData([...events]); },
    get pose() { return { ...pose }; }, get score() { return finalScore; }, get state() { return { error, completed, cadenceMs }; },
    stopped(atMs) { const elapsed = (atMs - previous.atMs) / 1000; return Math.max(Math.abs(pose.v), elapsed > 0 ? distance(pose, previous) / elapsed : 0) <= cfg.parkSpeedMps; } });
}
export const transportMountTools = Object.freeze({ cssLease, distance, capture: createTransportCapture });

export const mountGiaoHang = Object.freeze((host, ports) => {
  if (ports?.task?.jobId !== 'giao_hang' || !ports.table || typeof ports.clock?.now !== 'function' || typeof ports.vehicle?.observe !== 'function' || typeof ports.emit !== 'function' || typeof ports.scene?.acquire !== 'function') throw Error('delivery_ports_required');
  const task = freezeData(structuredClone(ports.task)), table = freezeData(structuredClone(ports.table)), plugin = makeGiaoHangPlugin(table), capture = createTransportCapture({ ...ports, table }, task, plugin);
  const doc = host.ownerDocument, en = ports.lang === 'en', cleanups = [], gauge = doc.createElement('div'); gauge.className = 'g5d-parcels';
  let disposed = false, frame, scene, sheet, puzzle, order = task.stops.map(s => s.id), committed = false, count = 0, stimulus, visibleId = null, sheetOpen = false, tied = !task.bulky, settings = { ...ports.settings };
  const closeSheet = () => { sheet?.dispose(); sheet = null; puzzle?.dispose(); puzzle = null; sheetOpen = false; if (frame) frame.element.dataset.g5dSheet = 'false'; };
  function load(strapId) {
    const atMs = ports.clock.now(); if (capture.beat('tie', { strapId, action: 'tighten', order: [...order] }, stimulus ?? atMs)) { tied = true; committed = true; closeSheet(); stimulus = null; display(atMs); return true; } return false;
  }
  function showRack() { closeSheet(); sheetOpen = true; frame.element.dataset.g5dSheet = 'true'; stimulus = ports.clock.now(); puzzle = createRackPuzzle(host, { task, lang: ports.lang, validate: deliveryRules.validateRack, onLoad: load, onClose: closeSheet }); }
  function route() {
    if (sheetOpen) { closeSheet(); return; }
    sheetOpen = true; frame.element.dataset.g5dSheet = 'true'; sheet = createRouteSheet(host, { task, table, lang: ports.lang, onChange: next => { order = next; },
      onStart: next => { order = next; closeSheet(); if (!tied) showRack(); }, onClose: closeSheet }); if (committed) sheet.lock();
  }
  function next(atMs) {
    const stop = task.stops.find(s => s.id === order[count]), pose = capture.pose;
    const available = tied && !sheetOpen && stop && distance(pose, stop.door) <= table.defaults.doorRadiusM && capture.stopped(atMs);
    const id = available ? stop.id : null; if (id !== visibleId) { visibleId = id; stimulus = id ? atMs : null; }
    return available ? stop : null;
  }
  function primary() {
    if (disposed || capture.state.error || capture.state.completed || settings.chatOpen || settings.modalOpen || settings.focused === false || ports.isInputBlocked?.() || sheetOpen) return false;
    const r = capture.read(); if (!r) return false; const stop = next(r.atMs); if (!stop) return false;
    const payload = { stopId: stop.id, frontId: stop.frontId, ...(!committed ? { order: [...order] } : {}) };
    if (!capture.beat('drop', payload, stimulus)) return false;
    committed = true; count++; visibleId = null; stimulus = null;
    ports.onReceipt?.(freezeData({ stopId: stop.id, number: stop.address.number, atMs: r.atMs }));
    frame.setCamera('cam.door'); display(r.atMs); return true;
  }
  function display(atMs) {
    if (!frame || disposed) return; const stop = next(atMs), proof = capture.events.length ? telemetryMetrics(capture.events, task, table) : null;
    gauge.replaceChildren();
    for (const s of task.stops) {
      const chip = doc.createElement('span'); chip.className = 'g5d-parcel-chip';
      const crack = proof?.ok && s.parcel.kind === 'fragile' ? deliveryRules.cracks(proof.metrics, table) : 0;
      const word = s.parcel.kind === 'hot' ? deliveryRules.hotWord(atMs / 1000 - s.pickupS, table) : s.parcel.kind === 'fragile' ? `${en ? 'Cracks' : 'Nứt'} ${crack}/3` : en ? 'Heavy' : 'Nặng';
      chip.textContent = `${s.address.number} · ${word}`; gauge.appendChild(chip);
    }
    const complete = capture.state.completed;
    frame.update({ rank: task.rank, remainingS: task.shiftSeconds[1] - atMs / 1000, quality: capture.score?.quality ?? 1,
      step: complete ? en ? 'Receipt complete' : 'Đã giao đủ' : `${en ? 'Parcels' : 'Kiện'} ${count}/${task.stops.length}`,
      hint: capture.state.error ? en ? 'Recording invalid' : 'Log chưa hợp lệ' : complete ? en ? 'Receipt confirmed' : 'Biên nhận đã xác nhận' : stop ? `${en ? 'Door' : 'Cửa'} ${stop.address.number}` : `${en ? 'Relay ring' : 'Vòng chuyển hàng'} ${task.relay.radiusM} m`,
      modalOpen: sheetOpen || !!settings.modalOpen, chatOpen: !!settings.chatOpen, focused: settings.focused !== false,
      actions: { C1: { label: en ? 'Deliver' : 'Giao', enabled: !!stop && !capture.state.error && !complete }, C2: { label: en ? 'Route' : 'Lộ trình' } } });
    scene?.update(freezeData({ atMs, pose: capture.pose, route: task.route, houses: task.stops.map(s => ({ frontId: s.frontId, number: s.address.number, door: s.door })),
      nextDoor: stop?.door ?? null, relayRadiusM: task.relay.radiusM, receipts: count, effects: structuredClone(ports.needs?.effects ?? null), complete }));
  }
  function update(patch = {}) { if (disposed) return; if (patch.settings) { settings = { ...settings, ...patch.settings }; frame.update({ settings }); } for (const k of ['chatOpen', 'modalOpen', 'focused']) if (k in patch) settings[k] = patch[k]; const r = capture.observe(); if (!r) return; if (count === task.stops.length) capture.finish(); display(r.atMs); }
  function dispose() { if (disposed) return; disposed = true; closeSheet(); for (const f of cleanups.splice(0).reverse()) { try { f(); } catch { /* Release independent leases. */ } } }
  try {
    cleanups.push(cssLease(doc, 'giao_hang'));
    frame = createTransportFrame(host, { ...ports, table, jobId: 'giao_hang', actions: { C1: primary, C2: route }, onLeave: () => { try { ports.onLeave?.(); } finally { dispose(); } } }); cleanups.push(() => frame.dispose()); frame.mount({ rank: task.rank }); frame.slot('gaugeSide', gauge);
    scene = ports.scene.acquire('giao_hang', { task, table }); if (typeof scene?.dispose === 'function') cleanups.push(() => scene.dispose()); if (typeof scene?.update !== 'function' || typeof scene?.dispose !== 'function') throw Error('delivery_scene_contract');
    update();
  } catch (e) { dispose(); throw e; }
  return Object.freeze({ update, primary, route, load, dispose, frame, resize: size => frame.resize(size), get events() { return capture.events; }, get score() { return capture.score; },
    get state() { return freezeData({ ...capture.state, count, committed, order: [...order], sheetOpen, tied }); } });
});
