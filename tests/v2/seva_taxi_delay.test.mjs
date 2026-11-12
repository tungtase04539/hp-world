import test from 'node:test';
import assert from 'node:assert/strict';
import {loadTables} from './harness.mjs';
import {fixture, tables as fixtureTables, fleetTables, recording} from './helpers/g5g_fixture.mjs';
import {createSoloTransportJobs4} from '../../js/v2/solo/transport.js';
import {createLocalSoloStore} from '../../js/v2/solo/store.js';
import {createSoloWallet} from '../../js/v2/solo/wallet.js';
import {GAME_DAY_S, V2_CLOCK_EPOCH_MS} from '../../js/shared/v2/clock.js';
import {streetEventsAt} from '../../js/shared/v2/world/street.js';
import {zoneOf} from '../../js/shared/v2/world/objects.js';
import {passengerTransport} from '../../js/shared/v2/jobs/transport/xe_om.js';
import {createTransportPlugins} from '../../js/shared/v2/jobs/transport/index.js';
import {mountTaxi} from '../../js/jobs4/transport/taxi.js';

const congestionURL = new URL('../../js/shared/v2/jobs/transport/congestion.js', import.meta.url);
const congestion = await import(congestionURL.href).catch(error => {
  if (error.code === 'ERR_MODULE_NOT_FOUND' && error.url === congestionURL.href) return {};
  throw error;
});
const tables = {...fixtureTables, ...loadTables(undefined, ['events', 'world_v2', 'transit_geo'])};
const at = h => Math.ceil(V2_CLOCK_EPOCH_MS + h * GAME_DAY_S * 1000 / 24);
const k2 = {x: -123, z: -351}, k1 = {x: 0, z: 0};
const k5 = {x: tables.transit_geo.zones.find(z => z.id === 'K5').seeds[0][0],
  z: tables.transit_geo.zones.find(z => z.id === 'K5').seeds[0][1]};
const terms = {eventId: 'k2.0.0', typeId: 'ket_xe', zone: 'K2', overspeedKmh: 25,
  label: tables.events.rows.find(r => r.id === 'ket_xe').title};
function setup(position = k2, hour = 10, supplied = tables) {
  let now = at(hour);
  const f = fixture(), store = createLocalSoloStore({storage: null});
  const wallet = createSoloWallet({store, tables: supplied, now: () => now});
  wallet.credit('fixture', 100000, 'fixture');
  const api = createSoloTransportJobs4({store, wallet, tables: supplied, fleetTables, transportTable: f.table,
    ...f.ports, now: () => now, rng: () => 42 / 2 ** 32});
  const ctx = {...f.ctx, position: {...position}, canPlay: true, age: '18+',
    accountCreatedAt: at(0) - 96 * 3600000, playedMinutesToday: 0};
  return {f, api, store, wallet, ctx, setNow: value => now = value,
    offer: id => api.offers('solo', ctx).find(o => o.jobId === id)};
}

test('SEVa taxi offer in an active ket_xe zone carries congestion', () => {
  const {offer} = setup(), o = offer('taxi');
  assert.equal(o.task.congestion?.typeId, 'ket_xe', 'SEVa congestion ' + JSON.stringify(o.task.congestion));
  assert.equal(o.available, true);
  assert.equal(o.task.congestion.overspeedKmh, 25);
  assert.equal(o.task.congestion.etaMul, 1.6);
  assert.equal(o.task.congestion.zone, 'K2');
  assert.deepEqual(o.task.congestion.label, terms.label);
});

test('SEVa same seed scales ETA by 1.6, keeps route, minimum duration and fixed accepted terms', () => {
  const hot = setup(), calm = setup(k1), a = hot.offer('taxi'), b = calm.offer('taxi');
  assert.ok(Math.abs(a.task.etaS / b.task.etaS - 1.6) <= 1e-9);
  assert.deepEqual(a.task.route, b.task.route);
  assert.equal(a.minDurationS, b.minDurationS);
  assert.deepEqual(a.modifiers, b.modifiers);
  assert.deepEqual(a.task.shiftSeconds, b.task.shiftSeconds);
  const balance = hot.wallet.balance();
  hot.api.accept('solo', {taskId: a.taskId, reqId: 1}, hot.ctx);
  hot.ctx.position = k1; hot.setNow(at(11));
  const stored = hot.api.state('solo', hot.ctx).tasks.find(t => t.taskId === a.taskId);
  assert.deepEqual(stored.task.congestion, a.task.congestion);
  assert.equal(hot.wallet.balance(), balance - 30000);
});

test('SEVa schedule controls use shared zones and exclusive ket_xe boundaries', () => {
  assert.equal(typeof congestion.taxiCongestionAt, 'function');
  const resolve = congestion.taxiCongestionAt;
  for (const [position, hour, active] of [[k2,9,true], [k2,10,true], [k2,11,false], [k2,8.99,false],
    [k5,31,true], [k1,10,false], [{x: 1e8,z: 0},10,false]]) {
    const value = resolve(tables, position, at(hour));
    assert.equal(value !== null, active, JSON.stringify({position, hour, value}));
    if (active) {
      assert.equal(value.zone, zoneOf(tables, position.x, position.z));
      const occurrence = streetEventsAt(tables, value.zone, at(hour)).find(e => e.id === value.eventId);
      assert.equal(occurrence.type, value.typeId);
      assert.ok(Object.isFrozen(value)); assert.ok(Object.isFrozen(value.label));
      assert.deepEqual(resolve(tables, position, at(hour)), value);
    }
    assert.equal(Object.hasOwn(setup(position,hour).offer('taxi').task, 'congestion'), active);
  }
});

test('SEVa missing tables, malformed position and schedule errors fail closed without freezing inputs', () => {
  assert.equal(typeof congestion.taxiCongestionAt, 'function');
  const resolve = congestion.taxiCongestionAt, copy = structuredClone(tables), before = structuredClone(copy);
  resolve(copy, k2, at(10)); assert.deepEqual(copy, before);
  assert.equal(Object.isFrozen(copy.events.rows.find(r => r.id === 'ket_xe').title), false);
  for (const name of ['events', 'world_v2', 'transit_geo']) {
    const missing = {...tables}; delete missing[name];
    assert.equal(resolve(missing, k2, at(10)), null);
    assert.deepEqual(setup(k2,10,missing).offer('taxi').task, setup(k1).offer('taxi').task);
  }
  for (const position of [null, {}, {x: NaN,z: 0}, {x: 0,z: Infinity}]) assert.equal(resolve(tables,position,at(10)),null);
  for (const bad of [{...tables,world_v2: {streetSeed: 'bad'}}, {...tables,events: {rows: []}},
    {...tables,transit_geo: {playRadiusM: 1000,zones: [{id: 'bad',seeds: [[0,0]]}]}}]) assert.equal(resolve(bad,k2,at(10)),null);
  for (const time of [NaN, Infinity, -1, at(10) + .5]) assert.equal(resolve(tables,k2,time),null);
  const disabled = structuredClone(tables); disabled.events.rows.find(r => r.id === 'ket_xe').effects.taxiDelay = false;
  assert.equal(resolve(disabled,k2,at(10)),null);
});

test('SEVa congestion exact shape, bounds and memoised shallow table preserve source identities', () => {
  assert.equal(typeof congestion.congestionValid, 'function');
  const {congestionValid: valid, congestionTable: apply, TAXI_CONGESTION: config} = congestion;
  assert.deepEqual(config,{overspeedKmh: 25}); assert.ok(Object.isFrozen(config));
  assert.equal(valid(terms),true); assert.equal(valid({...terms,etaMul: 1.6}),true);
  const invalid = [null, [], {}, {...terms,extra: 1}, {...terms,zone: 'K9'}, {...terms,eventId: ''},
    {...terms,typeId: 1}, {...terms,overspeedKmh: 0}, {...terms,overspeedKmh: 200}, {...terms,overspeedKmh: NaN},
    {...terms,label: {vi: ' ',en: 'x'}}, {...terms,label: {vi: 'x',en: 'x',extra: 'x'}},
    {...terms,label: {vi: 'x'.repeat(81),en: 'x'}}, {...terms,etaMul: .99}, {...terms,etaMul: 4.01},
    {...terms,etaMul: Infinity}, {...terms,[Symbol('extra')]: true}];
  for (const value of invalid) assert.equal(valid(value),false,JSON.stringify(value));
  for (const value of [1,4]) assert.equal(valid({...terms,etaMul: value}),true);
  const table = fixture().table, before = structuredClone(table), task = {congestion: {...terms,etaMul: 1.6}};
  const changed = apply(table,task);
  assert.notEqual(changed,table); assert.notEqual(changed.defaults,table.defaults);
  assert.equal(changed.defaults.taxiOverspeedKmh,25);
  for (const key of Object.keys(table).filter(k => k !== 'defaults')) assert.equal(changed[key],table[key]);
  assert.equal(changed.defaults.telemetry,table.defaults.telemetry);
  assert.equal(apply(table,task),changed);
  assert.equal(apply(table,{congestion: structuredClone(task.congestion)}),changed);
  assert.equal(apply(table,{}),table); assert.equal(apply(table,{congestion: {}}),table);
  assert.deepEqual(table,before); assert.equal(Object.isFrozen(table.defaults),false);
});

test('SEVa invalid taxi context is rejected; xe om ignores congestion and remains identical', () => {
  const f = fixture(), taxi = f.plugins.find(p => p.id === 'taxi'), moto = f.plugins.find(p => p.id === 'xe_om');
  const ctx = {...f.ctx,vehicle: {kind: 'car',owned: true}};
  for (const value of [{}, {...terms,extra: 1}, {...terms,overspeedKmh: 40}, {...terms,overspeedKmh: 45},
    {...terms,overspeedKmh: 5}, {...terms,etaMul: 5}]) {
    assert.equal(taxi.makeTask(42,'hoc_viec',{...ctx,congestion: value}).code,'invalid_congestion');
  }
  assert.deepEqual(taxi.makeTask(42,'hoc_viec',ctx),taxi.makeTask(42,'hoc_viec',{...ctx,congestion: null}));
  const motorCtx = {...f.ctx,vehicle: {kind: 'motorbike',owned: true}};
  assert.deepEqual(moto.makeTask(42,'hoc_viec',motorCtx),moto.makeTask(42,'hoc_viec',{...motorCtx,congestion: {bad: true}}));
  assert.deepEqual(setup(k2).offer('xe_om').task,setup(k1).offer('xe_om').task);
  const task = setup().offer('taxi').task;
  assert.equal(passengerTransport.taskShape(task,'taxi'),true);
  for (const value of [null, {}, terms, {...terms,etaMul: 5}]) assert.equal(passengerTransport.taskShape({...task,congestion: value},'taxi'),false);
  assert.equal(passengerTransport.taskShape({...setup(k1).offer('xe_om').task,congestion: {...terms,etaMul: 1.6}},'xe_om'),false);
});

test('SEVa booking ETA scales before shift filtering and explicit booking time stays fixed', () => {
  const f = fixture();
  const build = setup().api.plugins.find(p => p.id === 'taxi');
  const ctx = {...f.ctx,initialObservation: {...f.ctx.initialObservation,z: 100},vehicle: {kind: 'car',owned: true}};
  const base = build.makeTask(42,'tho_ca',ctx), delayed = build.makeTask(42,'tho_ca',{...ctx,congestion: terms});
  assert.ok(base.booking.atMs > 0);
  assert.ok(Math.abs(delayed.etaS / base.etaS - 1.6) < 1e-9);
  assert.ok(Math.abs(delayed.booking.atMs / base.booking.atMs - 1.6) < 1e-9);
  assert.equal(build.makeTask(42,'tho_ca',{...ctx,congestion: terms,bookingAtMs: 12345}).booking.atMs,12345);
  const short = {...ctx,initialObservation: {...ctx.initialObservation,z: 0}};
  const limited = createTransportPlugins(f.table,{...f.ports,jobs: {rows: [{id: 'taxi',shiftMinutes: [6,8]}]}}).find(p => p.id === 'taxi');
  assert.equal(limited.makeTask(42,'hoc_viec',short).code,'no_route_in_shift');
  assert.ok(limited.makeTask(42,'hoc_viec',{...short,congestion: terms}).etaS >= 360);
});

test('SEVa 36 km/h incurs a traffic episode and lower quality only in congestion', () => {
  const f = setup(), hot = f.offer('taxi').task, calm = setup(k1).offer('taxi').task;
  const plugin = f.api.plugins.find(p => p.id === 'taxi'), events = recording(hot);
  const a = plugin.score(events,hot), b = plugin.score(events,calm);
  assert.equal(a.valid,true,JSON.stringify(a)); assert.equal(b.valid,true,JSON.stringify(b));
  assert.equal(a.components.violations,1); assert.equal(b.components.violations,1.25);
  assert.ok(a.quality < b.quality);
});

test('SEVa compliant 21.6 km/h retains the full time grade with fixed congestion ETA', () => {
  const f = setup(), hot = f.offer('taxi').task, calm = setup(k1).offer('taxi').task;
  const plugin = f.api.plugins.find(p => p.id === 'taxi');
  // Stretch the fixture recording uniformly: 10 m/s becomes 6 m/s, preserving observed geometry and handovers.
  const events = recording(hot).map(e => ({...e,atMs: e.atMs / .6,reactionMs: e.reactionMs / .6,
    payload: e.kind === 'tel' ? {...e.payload,v: e.payload.v * .6} : e.payload}));
  const a = plugin.score(events,hot), b = plugin.score(events,calm);
  assert.equal(a.valid,true,JSON.stringify(a)); assert.equal(b.valid,true,JSON.stringify(b));
  assert.equal(a.components.time,1.25); assert.equal(b.components.time,1);
  assert.equal(a.components.violations,1.25); assert.equal(b.components.violations,1.25);
});

class El {
  constructor(doc) { this.ownerDocument = doc; this.children = []; this.style = {setProperty(k,v) { this[k] = v; }}; this.dataset = {}; this.attrs = {}; this.listeners = new Map(); this.className = ''; this.textContent = ''; }
  appendChild(el) { el.remove(); this.children.push(el); el.parentNode = this; return el; }
  append(...els) { els.forEach(el => this.appendChild(el)); }
  remove() { if (this.parentNode) this.parentNode.children.splice(this.parentNode.children.indexOf(this),1); this.parentNode = null; }
  replaceChildren(...els) { [...this.children].forEach(el => el.remove()); this.append(...els); }
  setAttribute(k,v) { this.attrs[k] = String(v); }
  getAttribute(k) { return this.attrs[k] ?? null; }
  addEventListener(k,fn) { if (!this.listeners.has(k)) this.listeners.set(k,new Set()); this.listeners.get(k).add(fn); }
  removeEventListener(k,fn) { this.listeners.get(k)?.delete(fn); }
  contains(el) { return this === el || this.children.some(c => c.contains(el)); }
  getBoundingClientRect() { return {x: 0,y: 0,width: 390,height: 844}; }
  get classList() { return {add: (...v) => this.className += ' ' + v.join(' '),remove: () => {}}; }
}
function mounted(lang = 'vi', delayed = true, wrongWay = false) {
  const f = setup(delayed ? k2 : k1), task = structuredClone(f.offer('taxi').task), table = f.f.table;
  if (wrongWay) table.roads.segments[0].oneway = -1;
  const doc = {createElement: () => new El(doc)}, root = new El(doc), host = new El(doc);
  doc.activeElement = host; doc.addEventListener = root.addEventListener.bind(root); doc.removeEventListener = root.removeEventListener.bind(root);
  let time = 0, pose = {...task.initialObservation}, red = false;
  const render = props => { const el = new El(doc); if (props.bodyElement) el.append(props.headerElement,props.bodyElement,props.footerElement); return el; };
  const api = mountTaxi(host,{table,task,lang,settings: {touch: false,reducedMotion: true},
    kit: {render: Object.fromEntries(['MiniGameFrame','QualityMeter','ShiftTimer'].map(k => [k,render])),
      update: (el,props) => el.props = {...el.props,...props},ensureCss() {},glyph: () => new El(doc)},
    clock: {now: () => time},vehicle: {observe: () => ({x: pose.x,z: pose.z,v: pose.v,h: pose.h})},emit() {},
    scene: {acquire: () => ({update() {},dispose() {}})},signals: {read: () => ({red})},
    camera: {acquire: () => ({apply() {},release() {}})},
    controls: {claimContextActions: () => () => {},getDriveBounds: () => ({}),onBoundsChange: () => () => {}}});
  return {api,task,step(dt,speed) { time += dt; pose = {...pose,z: pose.z + (pose.v + speed) / 2 * dt / 1000,v: speed}; api.update(); },
    red() { red = true; api.update(); },hint: () => api.frame.slot('hint').textContent};
}

test('SEVa calm mounted hint displays the event title and speed limit; 9 m/s triggers the shared cue', () => {
  const hot = mounted(), calm = mounted('vi',false);
  try {
    assert.ok(hot.hint().includes(terms.label.vi + ' · ≤25 km/h'));
    for (const s of [hot,calm]) { s.step(1003,9); assert.equal(s.api.state.error,null); }
    assert.match(hot.hint(),/Quá tốc độ/); assert.doesNotMatch(calm.hint(),/Quá tốc độ/);
  } finally { hot.api.dispose(); calm.api.dispose(); }
});

test('SEVa worst-case bilingual taxi hints keep the limit and fit 64 characters', () => {
  for (const lang of ['vi','en']) {
    const s = mounted(lang,true,true);
    try {
      for (const speed of [9,0,0,9,0,0,9]) s.step(1003,speed);
      s.red(); assert.equal(s.api.state.error,null);
      assert.ok(s.hint().length <= 64,s.hint()); assert.ok(s.hint().includes('≤25 km/h'));
      assert.match(s.hint(),lang === 'en' ? /Unhappy.*Wrong way.*Red signal/ : /Khó chịu.*Ngược chiều.*Đèn đỏ/);
    } finally { s.api.dispose(); }
  }
});
