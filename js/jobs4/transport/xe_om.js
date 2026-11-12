import { createTransportFrame } from './frame.js';
import { makeXeOmPlugin, passengerTransport } from '../../shared/v2/jobs/transport/xe_om.js';
import { makeTaxiPlugin } from '../../shared/v2/jobs/transport/taxi.js';
import { telemetryMetrics, validateTransportEvents } from '../../shared/v2/jobs/transport/common.js';
import { scoreLog } from '../../shared/v2/jobs_api.js';
import { freezeData } from '../../shared/v2/econ.js';

const finite = Number.isFinite, styles = new WeakMap();
const bytes = value => new TextEncoder().encode(JSON.stringify(value)).byteLength;
const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const timeWord = seconds => { const n = Math.max(0, Math.ceil(seconds)); return `${Math.floor(n / 60)}:${String(n % 60).padStart(2, '0')}`; };

// Styles belong to the mounted lifetime. Existing host links are borrowed.
function styleLease(doc, id) {
  if (!doc.head) return () => {};
  let registry = styles.get(doc); if (!registry) styles.set(doc, registry = new Map());
  const releases = [];
  for (const url of [new URL('../../../css/v2/transport.css', import.meta.url).href,
    new URL(`../../../css/v2/transport/${id}.css`, import.meta.url).href]) {
    let entry = registry.get(url);
    if (!entry) {
      let element = [...doc.querySelectorAll('link[rel="stylesheet"]')].find(link => link.href === url), owned = false;
      if (!element) { element = doc.createElement('link'); element.rel = 'stylesheet'; element.href = url; doc.head.appendChild(element); owned = true; }
      entry = { element, owned, count: 0 }; registry.set(url, entry);
    }
    entry.count++;
    releases.push(() => { if (--entry.count === 0) { if (entry.owned) entry.element.remove(); registry.delete(url); } });
  }
  return () => { for (const release of releases.splice(0)) release(); };
}

const labels = {
  vi: { 'helmet.give': 'Đưa mũ', 'poncho.give': 'Áo mưa', 'passenger.board': 'Mời lên', 'passenger.alight': 'Trả khách', 'meter.on': 'Bật đồng hồ', 'meter.off': 'Tắt đồng hồ' },
  en: { 'helmet.give': 'Helmet', 'poncho.give': 'Poncho', 'passenger.board': 'Board', 'passenger.alight': 'Alight', 'meter.on': 'Start', 'meter.off': 'Stop' },
};

// G2 accepts and stores the task before mounting. Scene/camera/vehicle/controls
// are injected leases; this module never constructs a vehicle or pays a fare.
export function mountPassengerTransport(host, ports, id) {
  if (!ports?.table || !ports.task || ports.task.jobId !== id || typeof ports.clock?.now !== 'function' ||
      typeof ports.vehicle?.observe !== 'function' || typeof ports.emit !== 'function' || typeof ports.scene?.acquire !== 'function') throw Error('passenger_ports_required');
  const table = freezeData(structuredClone(ports.table)), task = freezeData(structuredClone(ports.task));
  const plugin = (id === 'taxi' ? makeTaxiPlugin : makeXeOmPlugin)(table);
  if (!plugin.id) throw Error('passenger_table_required');
  const doc = host.ownerDocument, lang = ports.lang === 'en' ? 'en' : 'vi', en = lang === 'en';
  const row = table.transportDetails[id], cfg = table.defaults.telemetry, events = [], cleanups = [];
  const expected = passengerTransport.actions(task), roadIndex = passengerTransport.indexRoads(table);
  const request = log => ports.requestForEvents ? ports.requestForEvents(log) : { events: log };
  // Reserve the maximum bytes per mandatory beat and the actual host envelope.
  // Observe only on real updates; there are no fabricated catch-up samples.
  const eventWithSeparator = cfg.maxEventBytes + 1;
  const capacity = Math.floor((cfg.maxRequestBytes - bytes(request([])) - expected.length * eventWithSeparator) / eventWithSeparator);
  if (capacity <= 0) throw Error('passenger_request_envelope');
  const cadenceMs = Math.max(cfg.minIntervalMs, Math.ceil(task.shiftSeconds[1] * 1000 / capacity));
  let settings = { ...ports.settings }, disposed = false, scene, frame, error = null, rejectedEvent = null;
  let previous = { ...task.initialObservation }, pose = { ...previous }, stimulus = null, visibleAction = null;
  let routeVisible = false, completed = false, finalScore = null, metrics = null, comfort = 1.25;
  let trafficCount = 0, wasWrong = false, wasFast = false, meterDistanceM = 0, meterOn = false;
  let feedback = '', feedbackUntilMs = 0, visualTilt = 0, observedAt = previous.atMs;
  const make = (tag, cls, text = '') => { const e = doc.createElement(tag); e.className = cls; e.textContent = text; return e; };
  const gauge = make('div', `g5c-gauge g5c-${id}`), glass = make('div', 'g5c-glass');
  const water = make('div', 'g5c-water'), surface = make('div', 'g5c-surface'), drops = make('span', 'g5c-drops', '⋅ ⋅');
  glass.append(water, surface, drops); glass.setAttribute('role', 'img');
  const words = make('div', 'g5c-words'), comfortWord = make('strong', 'g5c-comfort'), eventWord = make('span', 'g5c-event');
  words.append(comfortWord, eventWord);
  const meter = make('div', 'g5c-meter'), money = make('strong', 'g5c-fare'), kilometres = make('span', 'g5c-km');
  meter.append(money, kilometres); meter.setAttribute('aria-label', en ? 'Service quote' : 'Cước tham khảo');
  if (id === 'taxi') gauge.append(meter);
  if (id === 'xe_om' || task.want === 'smooth') gauge.append(glass);
  if (id === 'xe_om') gauge.append(words);

  function fail(code, event) { error = code; if (event) rejectedEvent = structuredClone(event); }
  function readPose() {
    const value = ports.vehicle.observe();
    if (!value || !['x', 'z', 'v', 'h'].every(k => finite(value[k])) || value.a !== undefined && !finite(value.a)) { fail('observation_invalid'); return null; }
    return { x: value.x, z: value.z, v: value.v, h: value.h, ...(value.a === undefined ? {} : { a: value.a }) };
  }
  function append(event) {
    if (disposed || error || completed) return false;
    if (events.length >= cfg.maxEvents) { fail('event_limit', event); return false; }
    if (event.atMs <= (events.at(-1)?.atMs ?? task.initialObservation.atMs)) return false;
    if (bytes(event) > cfg.maxEventBytes) { fail('event_bytes', event); return false; }
    if (bytes(request([...events, event])) > cfg.maxRequestBytes) { fail('request_bytes', event); return false; }
    const stored = freezeData(structuredClone(event));
    try { const result = ports.emit(stored); if (result === false || result?.then) { result?.catch?.(() => {}); throw Error('async_or_rejected_emit'); } }
    catch { fail('emit_failed', event); return false; }
    events.push(stored); return true;
  }
  function contextual(atMs) {
    const next = passengerTransport.nextAction(events, task);
    const target = next && task[next.where];
    const elapsed = (atMs - previous.atMs) / 1000;
    const speed = Math.max(Math.abs(pose.v), elapsed > 0 ? distance(pose, previous) / elapsed : 0);
    const available = next && distance(pose, target) <= table.transportDetails.xe_om.tolerances.pickupRadiusM && speed <= cfg.parkSpeedMps;
    const key = available ? next.key : null;
    if (key !== visibleAction) { visibleAction = key; stimulus = key ? atMs : null; }
    return available ? next : null;
  }
  function primary() {
    if (disposed || error || completed || settings.chatOpen || settings.modalOpen || settings.focused === false || ports.isInputBlocked?.()) return false;
    const atMs = ports.clock.now(), observed = readPose();
    if (!finite(atMs) || atMs < observedAt) { fail('clock_order'); return false; }
    if (!observed) return false;
    pose = observed;
    const next = contextual(atMs);
    if (!next || stimulus === null || atMs - stimulus < cfg.minBeatReactionMs) return false;
    if (!append({ atMs, reactionMs: atMs - stimulus, kind: next.kind, payload: next.payload })) return false;
    if (next.kind === 'meter') meterOn = next.payload.on;
    // A new contextual action is a new, visible stimulus at this real time.
    visibleAction = null; stimulus = null; contextual(atMs);
    const sound = row.sounds.find(s => s.existing && (next.key === 'helmet.give' ? s.id === 'sfx-helmet-handover' : next.key === 'meter.on' ? s.id === 'sfx-meter-start' : false));
    if (sound) ports.audio?.play?.(sound.id);
    display(atMs); return true;
  }
  function secondary() { if (id === 'xe_om') { routeVisible = !routeVisible; display(ports.clock.now()); } }
  function finish() {
    if (completed || error || passengerTransport.nextAction(events, task)) return;
    const lastBeat = events.findLast(e => e.kind === 'hand');
    if (!lastBeat || previous.atMs <= lastBeat.atMs) return;
    if (!ports.jobs?.validation) { fail('jobs_port_required'); return; }
    // A trusted position is optional only for the local preview. The real G2
    // finish handler must revalidate with its own trusted context (G5g).
    if (ports.trustedFinishContext) {
      let context;
      try { context = ports.trustedFinishContext(); } catch { fail('finish_context'); return; }
      const trusted = validateTransportEvents(events, task, { ...context, table, finishRequest: request(events) });
      if (!trusted.ok) { fail(trusted.code); return; }
    }
    finalScore = scoreLog(ports.jobs, plugin, events, task);
    if (!finalScore.valid) { fail(finalScore.flags?.join(',') || finalScore.code || 'invalid_finish'); return; }
    completed = true;
    try { ports.onComplete?.(freezeData(structuredClone(request(events)))); }
    catch { fail('complete_failed'); }
  }
  function observe(atMs) {
    if (atMs - previous.atMs < cadenceMs) return;
    const e = { atMs, reactionMs: atMs - previous.atMs, kind: 'tel', payload: { ...pose } };
    if (!append(e)) return;
    const result = telemetryMetrics(events, task, table);
    if (!result.ok) { fail(result.code); return; }
    const before = metrics; metrics = result.metrics;
    comfort = passengerTransport.grade(metrics.hardBrakes + metrics.hardCorners + metrics.potholeHits.length + metrics.bumpCount, table);
    const incident = metrics.hardBrakes > (before?.hardBrakes || 0) ? en ? 'Hard brake' : 'Phanh gấp' :
      metrics.hardCorners > (before?.hardCorners || 0) ? en ? 'Sharp turn' : 'Cua gắt' :
      metrics.potholeHits.length > (before?.potholeHits.length || 0) ? en ? 'Pothole' : 'Ổ gà' : '';
    if (incident) { feedback = incident; feedbackUntilMs = atMs + 3000; } // D5 taxi violation cue: 3 real seconds
    const yawRate = Math.atan2(Math.sin(pose.h - previous.h), Math.cos(pose.h - previous.h)) / ((atMs - previous.atMs) / 1000);
    visualTilt = Math.atan(pose.v * yawRate / cfg.gravityMps2) * 180 / Math.PI;
    if (id === 'taxi') {
      const traffic = passengerTransport.trafficInterval(previous, e, task, table, roadIndex);
      if (!traffic.ok) { fail(traffic.code); return; }
      const wrong = traffic.metrics.wrongWayS > 0, fast = traffic.metrics.overspeedS > 0;
      if (wrong && !wasWrong) trafficCount++; if (fast && !wasFast) trafficCount++;
      if (wrong && !wasWrong || fast && !wasFast) { feedback = wrong ? en ? 'Wrong way' : 'Ngược chiều' : en ? 'Over speed' : 'Quá tốc độ'; feedbackUntilMs = atMs + 3000; }
      wasWrong = wrong; wasFast = fast;
      if (meterOn) meterDistanceM += distance(previous, pose);
    }
    previous = { atMs, ...pose }; finish();
  }
  function display(atMs) {
    if (!frame || disposed) return;
    const next = contextual(atMs), beats = events.filter(e => e.kind === 'hand' || e.kind === 'meter');
    const has = (item, action) => beats.some(e => e.kind === 'hand' && e.payload.item === item && e.payload.action === action);
    const boarded = has('passenger', 'board') && !has('passenger', 'alight');
    const remainingM = distance(pose, boarded ? task.destination : task.pickup);
    const band = comfort === 1.25 ? 0 : comfort === 1 ? 1 : 2;
    const word = (en ? ['Smooth', 'Bumpy', 'Rough'] : ['Êm', 'Hơi xóc', 'Xóc'])[band];
    const eventText = atMs <= feedbackUntilMs ? feedback : '';
    comfortWord.textContent = word; eventWord.textContent = eventText;
    glass.dataset.band = String(band); glass.setAttribute('aria-label', `${en ? 'Comfort' : 'Độ êm'}: ${word}`);
    const level = (comfort - .8) / .45;
    water.style.height = `${20 + level * 65}%`;
    surface.style.bottom = `${20 + level * 65}%`;
    const tilt = settings.reducedMotion ? 0 : Math.max(-28, Math.min(28, visualTilt));
    surface.style.transform = `rotate(${tilt}deg)`;
    drops.hidden = band < 2 || !!settings.reducedMotion;
    const d = table.defaults, cap = 40000; // task / APPROACH quote cap; never pay
    const quote = Math.min(cap, Math.ceil((d.rideFareBase + d.rideFarePerKm * meterDistanceM / 1000) / d.rideFareRoundTo) * d.rideFareRoundTo);
    money.textContent = `${quote.toLocaleString(lang === 'en' ? 'en-US' : 'vi-VN')} đ`;
    kilometres.textContent = `${(meterDistanceM / 1000).toFixed(1)} km`; meter.dataset.running = String(meterOn);
    let hint;
    if (id === 'taxi') {
      const mood = Math.min(comfort, passengerTransport.grade(trafficCount, table));
      hint = `${en ? 'Wants' : 'Ý khách'}: ${task.want === 'fast' ? en ? 'Fast' : 'Nhanh' : en ? 'Smooth' : 'Êm'} · ${
        (en ? ['Happy', 'Neutral', 'Unhappy'] : ['Vui', 'Bình thường', 'Khó chịu'])[mood === 1.25 ? 0 : mood === 1 ? 1 : 2]}${eventText ? ' · ' + eventText : ''}`;
      try { if (ports.signals?.read?.(freezeData({ ...pose }))?.red) hint += en ? ' · Red signal' : ' · Đèn đỏ'; } catch { /* Optional visual information never interrupts capture. */ }
      if (task.congestion) hint = ((limit, label) => (label.length + limit.length + hint.length <= 64 ? label : '') + limit + hint)(`≤${task.congestion.overspeedKmh} km/h · `, `${task.congestion.label[lang] || task.congestion.label.vi} · `);
    } else hint = task.convoy?.size > 1 ? `${(en ? { tai_xe: 'Driver', truong_doan: 'Leader', thanh_vien: 'Member' } :
      { tai_xe: 'Tài xế', truong_doan: 'Trưởng đoàn', thanh_vien: 'Thành viên' })[task.role]} · ${task.convoy.size} ${en ? 'vehicles' : 'xe'} · ${task.convoy.gapM.join('–')} m` :
      task.regularCustomer ? en ? 'Returning customer' : 'Khách quen' : task.rental ? en ? 'Rental vehicle' : 'Xe thuê' : '';
    if (error) hint = en ? 'Ride could not be verified. Leave and try again.' : 'Chuyến chưa hợp lệ. Hãy bỏ ca và nhận lại.';
    if (completed) hint = en ? 'Ride complete' : 'Đã trả khách';
    const label = next ? labels[lang][next.key] : en ? 'Drive' : 'Lái xe';
    frame.update({ rank: task.rank, remainingS: task.shiftSeconds[1] - atMs / 1000, quality: finalScore?.quality ?? comfort,
      step: completed ? en ? 'Complete' : 'Hoàn tất' : task.booking && !boarded ?
        `${en ? 'Pickup' : 'Đón hẹn'} ${timeWord((task.booking.atMs - atMs) / 1000)} · ±${task.booking.toleranceS}s` :
        `${timeWord(task.etaS - atMs / 1000)} · ${(remainingM / 1000).toFixed(1)} km`, hint,
      chatOpen: !!settings.chatOpen, modalOpen: !!settings.modalOpen, focused: settings.focused !== false,
      actions: { C1: { label, enabled: !!next && !error && !completed }, C2: { enabled: id === 'xe_om' || task.rank !== 'hoc_viec' } } });
    scene?.update(freezeData({ pose: { ...pose }, atMs, phase: error ? 'invalid' : completed ? 'complete' : next?.key || 'drive',
      helmet: has('helmet', 'give'), poncho: has('poncho', 'give'), boarded, meterOn, quote, routeVisible,
      potholes: task.potholes.filter(h => distance(h, pose) <= 30 &&
        (h.x - pose.x) * Math.sin(pose.h) + (h.z - pose.z) * Math.cos(pose.h) >= 0), route: routeVisible ? task.route : null,
      rain: task.weather.rain, night: !!settings.night, reducedMotion: !!settings.reducedMotion,
      effects: ports.needs?.effects ? structuredClone(ports.needs.effects) : null }));
  }
  function update(patch = {}) {
    if (disposed) return;
    const atMs = ports.clock.now();
    if (!finite(atMs) || atMs < observedAt) { fail('clock_order'); return; }
    observedAt = atMs;
    if (patch.settings) { settings = { ...settings, ...patch.settings }; try { frame.update({ settings }); } catch (e) { if (e.message !== 'transport_layout_no_space') throw e; } }
    for (const name of ['chatOpen', 'modalOpen', 'focused']) if (name in patch) settings[name] = patch[name];
    const value = readPose(); if (value) pose = value;
    if (!error && !completed) observe(atMs);
    display(atMs);
  }
  function dispose() {
    if (disposed) return; disposed = true;
    for (const release of cleanups.splice(0).reverse()) { try { release(); } catch { /* Release every independent lease. */ } }
  }
  try {
    cleanups.push(styleLease(doc, id));
    frame = createTransportFrame(host, { ...ports, table, task, jobId: id, actions: { C1: primary, C2: secondary },
      onLeave: () => { try { ports.onLeave?.(); } finally { dispose(); } } });
    cleanups.push(() => frame.dispose());
    frame.mount({ rank: task.rank }); frame.slot('gaugeSide', gauge);
    scene = ports.scene.acquire(id, freezeData({ task, props: row.props, budget: row.budget }));
    if (typeof scene?.dispose === 'function') cleanups.push(() => scene.dispose());
    if (typeof scene?.update !== 'function' || typeof scene?.dispose !== 'function') throw Error('passenger_scene_lease_required');
    contextual(ports.clock.now()); update();
  } catch (failure) { dispose(); throw failure; }
  return Object.freeze({ update, resize: size => frame.resize(size), dispose, primary, frame,
    get events() { return freezeData([...events]); }, get score() { return finalScore; },
    get state() { return freezeData({ error, rejectedEvent, completed, routeVisible, meterOn, cadenceMs, next: visibleAction, stimulusAtMs: stimulus }); } });
}

export const mountXeOm = Object.freeze((host, ports) => mountPassengerTransport(host, ports, 'xe_om'));
