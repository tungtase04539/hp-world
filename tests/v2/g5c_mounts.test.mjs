import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { loadTables } from './harness.mjs';

class El {
  constructor(doc, tag = 'div') { this.ownerDocument = doc; this.tagName = tag.toUpperCase(); this.children = []; this.parentNode = null; this.style = { setProperty(k, v) { this[k] = v; } }; this.dataset = {}; this.attrs = {}; this.listeners = new Map(); this.hidden = false; this.className = ''; this.textContent = ''; }
  appendChild(el) { el.remove(); this.children.push(el); el.parentNode = this; return el; }
  append(...els) { for (const el of els) this.appendChild(el); }
  remove() { if (this.parentNode) this.parentNode.children.splice(this.parentNode.children.indexOf(this), 1); this.parentNode = null; }
  replaceChildren(...els) { for (const el of [...this.children]) el.remove(); this.append(...els); }
  setAttribute(k, v) { this.attrs[k] = String(v); }
  getAttribute(k) { return this.attrs[k] ?? null; }
  addEventListener(k, fn) { if (!this.listeners.has(k)) this.listeners.set(k, new Set()); this.listeners.get(k).add(fn); }
  removeEventListener(k, fn) { this.listeners.get(k)?.delete(fn); }
  dispatchEvent(e) { for (const fn of this.listeners.get(e.type) || []) fn(e); }
  contains(el) { return this === el || this.children.some(c => c.contains(el)); }
  focus() { this.ownerDocument.activeElement = this; }
  getBoundingClientRect() { return { x: 0, y: 0, width: 390, height: 844 }; }
  get classList() { return { add: (...v) => { this.className += ' ' + v.join(' '); }, remove: (...v) => { this.className = this.className.split(' ').filter(c => !v.includes(c)).join(' '); } }; }
}
function setup(id) {
  const doc = { createElement: tag => new El(doc, tag), activeElement: null };
  const root = new El(doc); doc.addEventListener = root.addEventListener.bind(root); doc.removeEventListener = root.removeEventListener.bind(root); doc.dispatchEvent = root.dispatchEvent.bind(root);
  const host = new El(doc); doc.activeElement = host;
  const ownership = { controls: 0, camera: 0, scene: 0, bounds: 0 }, emitted = [], sceneModels = [], poses = [], calls = [], completed = [];
  const render = name => props => { calls.push(name); const e = new El(doc); e.props = props; if (name === 'MiniGameFrame') e.append(props.headerElement, props.bodyElement, props.footerElement); return e; };
  let actions, at = 0, pose = { x: 0, z: 0, v: 0, h: 0 };
  const table = loadTables(undefined, ['jobs_transport']).jobs_transport;
  const task = { jobId: id, rank: 'hoc_viec', role: 'tai_xe', vehicleKind: id === 'taxi' ? 'car' : 'motorbike', rental: true, regularCustomer: false,
    passengerId: 'p1', initialObservation: { atMs: 0, ...pose }, weather: { rain: true },
    route: { points: [[0, 0], [0, 2000]], roadIds: [], distanceM: 2000 }, rideRoute: { points: [[0, 0], [0, 2000]], roadIds: [], distanceM: 2000 },
    pickup: { id: 'p', x: 0, z: 0 }, destination: { id: 'd', x: 0, z: 2000 }, potholes: [{ id: 'hole', x: 0, z: 70, radiusM: .6 }],
    etaS: 350, shiftSeconds: [240, 480], want: 'smooth', convoy: { size: 1, gapM: [6, 20] } };
  const ports = { table, task, settings: { touch: true, tier: 1, reducedMotion: true, night: true },
    kit: { render: Object.fromEntries(['MiniGameFrame', 'QualityMeter', 'ShiftTimer'].map(n => [n, render(n)])), update: (e, props) => { e.props = { ...e.props, ...props }; }, ensureCss() {}, glyph: () => new El(doc) },
    clock: { now: () => at }, vehicle: { observe: () => ({ ...pose }) }, emit: e => emitted.push(structuredClone(e)), onComplete: request => completed.push(request),
    scene: { acquire: (jobId, spec) => { ownership.scene++; assert.equal(jobId, id); assert.ok(spec.props); return { update: model => sceneModels.push(model), dispose: () => ownership.scene-- }; } },
    camera: { acquire: () => { ownership.camera++; return { apply: (desc, options) => poses.push({ desc, options }), release: () => ownership.camera-- }; } },
    controls: { claimContextActions: value => { actions = value; ownership.controls++; return () => { actions = null; ownership.controls--; }; },
      getDriveBounds: ({ width, height, leftHand }) => { const w = width === 390 ? 164 : 212, y = height - 202;
        return { steering: { x: leftHand ? width - w - 20 : 20, y, width: w, height: 180 }, throttle: { x: leftHand ? 20 : width - w - 20, y: y - 5, width: w, height: 180 } }; },
      onBoundsChange: () => { ownership.bounds++; return () => ownership.bounds--; } },
  };
  return { host, doc, root, ownership, emitted, sceneModels, poses, calls, ports, completed,
    clock: n => { at = n; }, move: p => { pose = { ...pose, ...p }; }, action: () => actions.C1(), secondary: () => actions.C2() };
}
async function mount(s, id) {
  const m = await import(`../../js/jobs4/transport/${id}.js`);
  return (id === 'taxi' ? m.mountTaxi : m.mountXeOm)(s.host, s.ports);
}
for (const id of ['xe_om', 'taxi']) {
  test(`G5c ${id} mount regression: imports inert; ten mount/cancel cycles restore camera, controls, scene and DOM`, async () => {
    const s = setup(id), m = await import(`../../js/jobs4/transport/${id}.js`);
    assert.equal(typeof (id === 'taxi' ? m.mountTaxi : m.mountXeOm), 'function');
    assert.deepEqual(s.ownership, { controls: 0, camera: 0, scene: 0, bounds: 0 }); assert.equal(s.host.children.length, 0);
    for (let i = 0; i < 10; i++) {
      const api = await mount(s, id); assert.ok(Object.isFrozen(api));
      assert.deepEqual(s.ownership, { controls: 1, camera: 1, scene: 1, bounds: 1 });
      for (const [width, height, touch, leftHand] of [[1280, 720, false, false], [390, 844, true, false], [844, 390, true, true]]) {
        api.update({ settings: { touch, leftHand, reducedMotion: true, night: true } });
        const l = api.resize({ width, height }); assert.ok(l.actions.C1.height >= 48 && l.actions.C2.height >= 44);
      }
      assert.equal(s.poses.at(-1).options.blendMs, 0);
      if (id === 'xe_om') { assert.equal(s.poses[0].desc.heightM, '+0.3'); assert.equal(s.poses[0].desc.distM, '+0.5'); }
      api.dispose(); api.dispose(); api.update();
      assert.deepEqual(s.ownership, { controls: 0, camera: 0, scene: 0, bounds: 0 }); assert.equal(s.host.children.length, 0);
      assert.equal([...s.root.listeners.values()].reduce((n, v) => n + v.size, 0), 0);
      assert.equal(s.host.style.pointerEvents, '');
    }
    const source = fs.readFileSync(new URL(`../../js/jobs4/transport/${id}.js`, import.meta.url), 'utf8');
    assert.doesNotMatch(source, /Math\.random|Date\s*\.|setInterval|localStorage/);
  });
  test(`G5c ${id} mounted controls use actual frame intervals and visible stimulus times, fail closed on limits`, async () => {
    const s = setup(id), api = await mount(s, id);
    api.update(); s.clock(503); api.update(); s.clock(1009); api.update();
    const sample = s.emitted.filter(e => e.kind === 'tel'); assert.deepEqual(sample.map(e => e.reactionMs), [503, 506]);
    s.clock(1203); s.action();
    const beat = s.emitted.find(e => e.kind === 'hand'); assert.ok(beat); assert.equal(beat.reactionMs, 1203);
    assert.equal(beat.payload.item, id === 'xe_om' ? 'helmet' : 'passenger');
    const length = s.emitted.length; s.action(); assert.equal(s.emitted.length, length, 'no repeated same-time handover');
    s.clock(1907); api.update(); s.action();
    assert.equal(s.emitted.filter(e => e.kind !== 'tel').length, 1, 'same observation/action timestamp is rejected, never incremented');
    s.clock(2101); s.action();
    const key = k => s.doc.dispatchEvent({ type: 'keydown', key: k, preventDefault() {}, stopPropagation() {} });
    const count = s.emitted.length; key('T'); assert.equal(s.emitted.length, count, 'chat T remains owned by input');
    api.update({ chatOpen: true }); s.clock(2603); api.update(); key('E'); assert.equal(s.emitted.filter(e => e.kind !== 'tel').length, 2);
    api.dispose();
    const broken = setup(id); broken.ports.scene.acquire = () => { throw Error('scene_busy'); };
    await assert.rejects(mount(broken, id), /scene_busy/);
    assert.deepEqual(broken.ownership, { controls: 0, camera: 0, scene: 0, bounds: 0 });
  });
}

test('G5c CSS/stage/shooter regression: scoped D5 words, Saira meter, real transport frame and box-owned browser', async () => {
  await import('../../js/jobs4/transport/xe_om.js'); await import('../../js/jobs4/transport/taxi.js');
  const root = new URL('../../', import.meta.url);
  const xe = fs.readFileSync(new URL('css/v2/transport/xe_om.css', root), 'utf8');
  const taxi = fs.readFileSync(new URL('css/v2/transport/taxi.css', root), 'utf8');
  assert.match(xe, /40px/); assert.match(xe, /64px/); assert.match(xe, /reduced/); assert.match(taxi, /font-data/);
  assert.match(taxi, /^@import "\.\/xe_om\.css";/, 'both mounts load the same glass rules');
  assert.doesNotMatch(taxi, /\.g5c-(?:glass|water|surface|drops)[^{]*\{/, 'taxi must not fork the shared glass rules');
  assert.doesNotMatch(xe + taxi, /@font-face|https?:|url\(/);
  const frame = fs.readFileSync(new URL('js/jobs4/transport/xe_om.js', root), 'utf8'); assert.match(frame, /createTransportFrame/);
  const shooter = fs.readFileSync(new URL('tools/qa/g5c_shots.mjs', root), 'utf8');
  assert.match(shooter, /\/opt\/box\/game-shot\.mjs/); assert.doesNotMatch(shooter, /chromium\.launch/);
  const stage = fs.readFileSync(new URL('tools/qa/g5c_stage.html', root), 'utf8'); assert.match(stage, /mountXeOm/); assert.match(stage, /mountTaxi/);
});

test('G5cF QA pause: a retained requestAnimationFrame reference survives world resume and repeated cleanup', () => {
  const source = fs.readFileSync(new URL('../../tools/qa/g5c_shots.mjs', import.meta.url), 'utf8');
  // Execute the exact self-contained browser callbacks used by the shooter.
  const pause = source.match(/function pauseWorldRAF\(\) \{[\s\S]*?\n\}/)?.[0];
  const resume = source.match(/function resumeWorldRAF\(\) \{[\s\S]*?\n\}/)?.[0];
  assert.ok(pause && resume, 'reusable pause/resume callbacks required');
  const callbacks = [], window = { requestAnimationFrame(fn) { assert.equal(this, window); callbacks.push(fn); return callbacks.length; } };
  const original = window.requestAnimationFrame;
  const api = new Function('window', pause + '\n' + resume + '\nreturn {pauseWorldRAF, resumeWorldRAF};')(window);
  api.pauseWorldRAF(); const retained = window.requestAnimationFrame;
  const second = () => {}, first = () => retained(second);
  assert.equal(retained(first), 0); assert.equal(callbacks.length, 0);
  api.resumeWorldRAF();
  assert.equal(window.requestAnimationFrame, original); assert.equal(window.__g5cPausedRAF, undefined);
  assert.deepEqual(callbacks, [first]);
  assert.doesNotThrow(() => callbacks[0]()); assert.deepEqual(callbacks, [first, second]);
  api.resumeWorldRAF(); assert.equal(callbacks.length, 2, 'cleanup does not schedule a callback twice');
});

 test('G5c capture regression: 2000-event bound and emitter failure stop completion without silently trimming evidence', async () => {
  for (const id of ['xe_om', 'taxi']) {
    const s = setup(id); s.ports.emit = () => { throw Error('host_emit_failed'); };
    const api = await mount(s, id); s.clock(501); api.update();
    assert.equal(api.state.error, 'emit_failed'); assert.equal(s.completed.length, 0);
    api.dispose(); assert.deepEqual(s.ownership, { controls: 0, camera: 0, scene: 0, bounds: 0 });
  }
  const s = setup('xe_om'), api = await mount(s, 'xe_om');
  const limit = s.ports.table.defaults.telemetry.maxEvents;
  for (let i = 1; i <= limit + 1; i++) { s.clock(i * 503); api.update(); }
  assert.equal(api.events.length, limit); assert.equal(api.state.error, 'event_limit'); assert.equal(s.completed.length, 0);
  api.dispose();
});

test('G5c scene port regression: needs animation data stays caller-owned; potholes only ahead within thirty metres', async () => {
  const s = setup('xe_om'), effects = { heavyAnimation: .7 }; s.ports.needs = { effects };
  const api = await mount(s, 'xe_om');
  assert.equal(Object.isFrozen(effects), false); effects.heavyAnimation = .5;
  s.move({ z: 41 }); api.update();
  assert.equal(s.sceneModels.at(-1).potholes.length, 1);
  assert.equal(s.sceneModels.at(-1).effects.heavyAnimation, .5);
  s.move({ h: Math.PI }); api.update(); assert.equal(s.sceneModels.at(-1).potholes.length, 0);
  s.move({ z: 39, h: 0 }); api.update(); assert.equal(s.sceneModels.at(-1).potholes.length, 0);
  api.dispose();
});

test('G5c host-envelope regression: actual UTF-8 request overhead fails closed before emit, without trimming', async () => {
  const s = setup('taxi'); let overhead = '';
  s.ports.requestForEvents = events => ({ events, hostEnvelope: overhead });
  const api = await mount(s, 'taxi'); overhead = 'ắ'.repeat(100000);
  s.clock(503); api.update();
  assert.equal(api.state.error, 'request_bytes'); assert.equal(s.emitted.length, 0);
  assert.equal(api.events.length, 0); assert.equal(api.state.rejectedEvent.kind, 'tel');
  assert.equal(s.completed.length, 0); api.dispose();
});

test('G5c focus regression: inactive or host-blocked controls cannot hand over a helmet', async () => {
  const s = setup('xe_om'), api = await mount(s, 'xe_om');
  const key = () => s.doc.dispatchEvent({ type: 'keydown', key: 'E', preventDefault() {}, stopPropagation() {} });
  s.clock(503); api.update({ focused: false }); s.clock(903); key();
  assert.equal(s.emitted.filter(e => e.kind === 'hand').length, 0); assert.equal(api.primary(), false);
  s.clock(1109); api.update({ focused: true }); s.clock(1301); key();
  assert.equal(s.emitted.filter(e => e.kind === 'hand').length, 1);
  api.dispose();
  const blocked = setup('xe_om'); blocked.ports.isInputBlocked = () => true;
  const second = await mount(blocked, 'xe_om'); blocked.clock(1301); assert.equal(second.primary(), false);
  assert.equal(blocked.emitted.length, 0); second.dispose();
});

test('G5c secondary control regression: route view is a scene-only toggle and apprentice taxi cannot cycle cockpit', async () => {
  const s = setup('xe_om'), api = await mount(s, 'xe_om');
  s.secondary(); assert.equal(api.state.routeVisible, true); assert.ok(s.sceneModels.at(-1).route);
  s.secondary(); assert.equal(api.state.routeVisible, false); assert.equal(s.sceneModels.at(-1).route, null);
  assert.equal(s.emitted.length, 0); api.dispose();
  const taxi = setup('taxi'), meter = await mount(taxi, 'taxi'), poses = taxi.poses.length;
  taxi.secondary(); assert.equal(taxi.poses.length, poses); assert.equal(taxi.emitted.length, 0); meter.dispose();
});

test('G5c booking HUD regression: pre-booked taxi keeps customer want and mood while showing the pickup appointment', async () => {
  for (const lang of ['vi', 'en']) {
    const s = setup('taxi'); s.ports.lang = lang;
    let red = false; s.ports.signals = { read: () => ({ red }) };
    s.ports.task.rank = 'tho_ca'; s.ports.task.booking = { atMs: 60000, toleranceS: 60 };
    s.ports.task.want = lang === 'vi' ? 'smooth' : 'fast';
    const api = await mount(s, 'taxi');
    try {
      const want = lang === 'vi' ? /Ý khách: Êm.*Vui/ : /Wants: Fast.*Happy/;
      const appointment = lang === 'vi' ? /Đón hẹn.*1:00.*±60s/ : /Pickup.*1:00.*±60s/;
      assert.match(api.frame.slot('hint').textContent, want);
      assert.match(api.frame.slot('step').textContent, appointment);
      s.clock(503); api.update(); s.clock(1301); s.action();
      assert.match(api.frame.slot('hint').textContent, want);
      assert.doesNotMatch(api.frame.slot('step').textContent, /Đón hẹn|Pickup/);
      red = true; s.clock(1509); api.update();
      assert.match(api.frame.slot('hint').textContent, want);
      assert.match(api.frame.slot('hint').textContent, lang === 'vi' ? /Đèn đỏ/ : /Red signal/);
    } finally { api.dispose(); }
    assert.deepEqual(s.ownership, { controls: 0, camera: 0, scene: 0, bounds: 0 });
  }
});

test('G5cF taxi labels: full Vietnamese meter actions survive boarding and arrival on the phone frame', async () => {
  const s = setup('taxi'), api = await mount(s, 'taxi');
  const label = () => api.frame.element.children.flatMap(function walk(e) { return [e, ...e.children.flatMap(walk)]; }).find(e => e.dataset.action === 'C1').textContent;
  try {
    s.clock(503); api.update(); s.clock(1203); s.action();
    assert.equal(label(), 'Bật đồng hồ');
    s.clock(2101); s.action();
    // Realistic test observations along the stored 2 km route, ending stopped.
    for (let i = 1; i <= 400; i++) { s.clock(2101 + i * 1003); s.move({ z: i * 5, v: i === 400 ? 0 : 5 / 1.003 }); api.update(); }
    s.clock(405001); api.update();
    assert.equal(label(), 'Tắt đồng hồ');
    const l = api.resize({ width: 390, height: 844 });
    assert.ok(l.actions.C1.width >= 48 && l.actions.C1.height >= 48);
    assert.equal(api.state.error, null);
  } finally { api.dispose(); }
});

test('G5c finish-context regression: mount forwards explicit trusted context to the real three-argument validator', async () => {
  for (const mismatch of [false, true]) {
    const s = setup('xe_om'); s.ports.jobs = loadTables(undefined, ['jobs']).jobs;
    let contexts = 0;
    s.ports.trustedFinishContext = () => { contexts++; return { position: { x: mismatch ? 31 : 0, z: 2000 } }; };
    const api = await mount(s, 'xe_om');
    for (const [at, action] of [[503,false],[1009,false],[1203,true],[1907,false],[2101,true],[2603,false],[2801,true],[3307,false]]) {
      s.clock(at); if(action)api.primary();else api.update();
    }
    const speed=9,ramp=speed/2,duration=2000/speed+ramp,end=5000+duration*1000;
    let at=5000,n=0;
    while(at<end){const candidate=at+[503,509,527][n++%3];at=end-candidate<473?end:candidate;
      const elapsed=(at-5000)/1000,z=elapsed<ramp?elapsed**2:elapsed>duration-ramp?2000-(duration-elapsed)**2:speed*(elapsed-ramp/2);
      const v=Math.max(0,Math.min(elapsed*2,speed,(duration-elapsed)*2)),x=Math.max(0,Math.min(1,z/4,(2000-z)/4));
      s.move({x,z,v,h:0});s.clock(at);api.update();
    }
    s.clock(at+701);api.primary();s.clock(at+1507);api.update();
    assert.equal(contexts,1);assert.equal(s.completed.length,mismatch?0:1);
    if(mismatch)assert.equal(api.state.error,'pos_mismatch');else {assert.equal(api.score.valid,true);assert.equal(api.state.completed,true);}
    api.dispose();
  }
});
