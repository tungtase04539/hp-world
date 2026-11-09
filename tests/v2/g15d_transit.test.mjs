import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { startTransit, stopBoard, ferryBoard, createTransitLayers, TRANSIT_RIDING } from '../../js/v2/transit.js';
import { busStateAt, busesFor, nextArrivals, ferryStateAt, busPlan } from '../../js/shared/v2/world/schedule.js';
import { V2_CLOCK_EPOCH_MS as epoch, GAME_DAY_S } from '../../js/shared/v2/clock.js';
import { emit } from '../../js/gamehooks.js';
import * as transitUI from '../../js/v2/transit_ui.js';

const tables = Object.fromEntries(['transit', 'transit_geo', 'world_v2', 'objects'].map(k =>
  [k, JSON.parse(readFileSync(new URL('../../content/v2/' + k + '.json', import.meta.url)))]));
const stopId = 'stop.k4.ben_binh';
const arrival = nextArrivals(tables, stopId, epoch, 3).find(a => a.routeId === '01' && a.busIndex === 0);
const dwell = Math.ceil(arrival.arrivalMs) + 1000;
function fixture(tier = 1, start = dwell) {
  let time = start, host = {};
  const stop = tables.transit_geo.stops.find(s => s.id === stopId);
  const pos = { x: stop.x, z: stop.z }, prompts = new Map(), notices = [], effects = [];
  const canvas = globalThis.document.createElement('canvas');
  const doc = { createElement(tag) {
    if (tag === 'img') return { naturalWidth: 420, naturalHeight: 220, set src(value) {
      this.url = value; queueMicrotask(() => this.onload?.());
    } };
    return { width: 0, height: 0, getContext: () => canvas.getContext('2d') };
  } };
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera();
  camera.position.set(pos.x, 5, pos.z + 12);
  const ctx = { scene, camera, tier, solo: true, tables, document: doc, nowMs: () => time,
    player: { pos: () => pos, yaw: () => 0, setPose: (...args) => effects.push(['pose', args]), setRiding: mode => effects.push(['mode', mode]) },
    prompt: { show: (id, text, key, use) => prompts.set(id, { text, key, use }), hide: id => prompts.delete(id) },
    map: { layers: new Map(), registerLayer(id, layer) { this.layers.set(id, layer); return true; },
      unregisterLayer: id => ctx.map.layers.delete(id), setDestination: () => true },
    toast: text => notices.push(text), buy: async (...args) => { effects.push(['buy', args]); return { ok: true }; },
    uiState: () => host,
  };
  return { ctx, pos, prompts, effects, notices, at: ms => { time = ms; emit('frame', .016, 0, {}); },
    host: state => { host = state; emit('frame', .016, 0, {}); } };
}

test('G15d start shares its promise/disposer, has 17 canonical buses and 9 low-tier instances, then cleans all hooks/layers', async () => {
  const f = fixture(), hp = { sentinel: 71 };
  globalThis.window.__hp = hp;
  const pending = startTransit(f.ctx);
  assert.equal(startTransit(f.ctx), pending);
  const stop = await pending; await stop.ready;
  assert.equal(await startTransit(f.ctx), stop);
  const s = stop.inspect();
  assert.equal(s.buses.length, 17); assert.equal(s.buses.filter(b => b.rendered).length, 9);
  assert.deepEqual(s.buses.reduce((a, b) => ({ ...a, [b.routeId]: (a[b.routeId] || 0) + 1 }), {}), { '01': 5, '02': 6, '03': 6 });
  assert.deepEqual([...f.ctx.map.layers.keys()], ['v2bus', 'v2ferry']);
  assert.equal(s.markerQuota, 25); assert.equal(s.rendering.capacity.buses, 9);
  assert.equal(s.rendering.eyeFailure, null);
  assert.equal(globalThis.window.__hp, hp);
  assert.deepEqual(hp.v2transit.buses(), s.buses); assert.equal(hp.v2transit.ferry().length, 2);
  const old = s.buses;
  stop(); stop();
  assert.equal(f.ctx.scene.children.length, 0); assert.equal(f.ctx.map.layers.size, 0); assert.equal(f.prompts.size, 0);
  assert.equal(hp.v2transit, undefined); assert.equal(hp.sentinel, 71);
  f.at(dwell + 100000);
  assert.deepEqual(stop.inspect().buses, old, 'disposed frame hook does not update snapshots');
  const again = await startTransit(f.ctx); await again.ready; assert.notEqual(again, stop); again();
  delete globalThis.window.__hp;
});

test('G15d tiers select 0/2/4 without rephasing; every canonical snapshot equals G15a across departures and midnight', async () => {
  for (const tier of [0, 1, 2, 3]) {
    const f = fixture(tier), stop = await startTransit(f.ctx); await stop.ready;
    for (const now of [epoch - 1, epoch, dwell, dwell + .9, Math.ceil(arrival.departureMs) - 1, Math.ceil(arrival.departureMs),
      epoch + GAME_DAY_S * 1000 - 1, epoch + GAME_DAY_S * 1000, epoch + GAME_DAY_S * 2000 + 123]) {
      f.at(now);
      for (const { rendered, ...state } of stop.inspect().buses) {
        assert.deepEqual(state, busStateAt(tables, state.routeId, state.busIndex, Math.floor(now)));
        assert.equal(rendered, tier > 1 || [0, 2, 4].includes(state.busIndex));
      }
      assert.deepEqual(stop.inspect().ferry, [0, 1].map(i => ferryStateAt(tables, i, Math.floor(now))));
    }
    assert.equal(stop.inspect().rendering.capacity.buses, tier <= 1 ? 9 : 17); stop();
  }
});

test('G15d stop arrivals use patched 23-stop data and route03 Sân Lạch Tray; low-tier route01 really has 60/60/30 gaps', () => {
  assert.equal(tables.transit.positions.filter(s => s.kind === 'bus_stop').length, 23);
  assert.equal(tables.transit.routes[2].stops.length, 7);
  const board = stopBoard(tables, 'stop.k8.san_lach_tray', epoch, 1);
  assert.match(board.rows[0].name, /Sân Lạch Tray/); assert.doesNotMatch(board.rows[0].name, /Việt Tiệp/);
  assert.equal(board.price, 7000);
  const plan = busPlan(tables, '01');
  assert.equal(plan.dwellS, 20); assert.equal(plan.rampS, 4);
  const rows = nextArrivals(tables, stopId, epoch, 1).filter(a => a.routeId === '01').sort((a, b) => a.arrivalMs - b.arrivalMs);
  const sortedGaps = [rows[1].arrivalMs - rows[0].arrivalMs, rows[2].arrivalMs - rows[1].arrivalMs,
    rows[0].arrivalMs + plan.cycleS * 1000 - rows[2].arrivalMs].map(ms => Math.round(ms / (GAME_DAY_S * 1000) * 1440)).sort((a, b) => a - b);
  assert.deepEqual(sortedGaps, [30, 60, 60]);
  const wait = stopBoard(tables, stopId, epoch, 1).rows[0];
  assert.equal(wait.waitMs, wait.arrivalMs - epoch); assert.match(wait.gameClock, /^[0-9]{2}:[0-9]{2}$/);
  assert.equal(stopBoard(tables, stopId, dwell, 1).rows[0].dwelling, true);
  assert.equal(stopBoard(tables, stopId, Math.ceil(arrival.departureMs), 1).rows[0].dwelling, false);
});

test('G15d ferry uses A, dock and closing/day boundaries, source pier names and the one purchase object', () => {
  const open = Math.ceil(epoch + GAME_DAY_S * 1000 * 5 / 24);
  for (const pier of ['south', 'north']) {
    assert.equal(ferryBoard(tables, pier, open - 1).closed, true);
    assert.equal(ferryBoard(tables, pier, open).dwelling, false);
    const card = ferryBoard(tables, pier, open + 87000);
    assert.equal(card.dwelling, true); assert.equal(card.price, 5000);
    assert.equal(card.objectId, 'ferry.ben_binh.south');
    assert.match(card.title, pier === 'north' ? /Thủy Nguyên/ : /Bến Bính/);
    assert.equal(ferryBoard(tables, pier, Math.ceil(epoch + GAME_DAY_S * 1000 * 22 / 24)).closed, true);
  }
  const p0 = ferryStateAt(tables, 0, open), p1 = ferryStateAt(tables, 1, open);
  assert.ok(Math.hypot(p0.x + 262, p0.z + 973.5) < .01);
  assert.ok(Math.hypot(p1.x + 262, p1.z + 1199.5) < .01);
  for (const i of [0, 1]) {
    const before = ferryStateAt(tables, i, epoch + GAME_DAY_S * 1000 - 1), after = ferryStateAt(tables, i, epoch + GAME_DAY_S * 1000);
    assert.equal(before.phase, 'moored'); assert.equal(after.phase, 'moored');
    assert.equal(before.pier, after.pier); assert.equal(before.x, after.x); assert.equal(before.z, after.z);
  }
});

test('G15d failed real riding gate refuses BEFORE fare/pose/mode/camera ports, suppresses prompts in host modals and outside pontoons', async () => {
  assert.equal(TRANSIT_RIDING.ok, false);
  const f = fixture(), stop = await startTransit(f.ctx); await stop.ready;
  assert.equal(f.prompts.size, 0, 'closed gate registers no E key, fare or boarding action');
  assert.equal(stop.inspect().card.blocked, true);
  const cameraState = () => ({ position: f.ctx.camera.position.toArray(), rotation: f.ctx.camera.quaternion.toArray(),
    fov: f.ctx.camera.fov, near: f.ctx.camera.near, far: f.ctx.camera.far });
  const cameraBefore = cameraState();
  assert.deepEqual(f.effects, []); assert.deepEqual(cameraState(), cameraBefore);
  f.host({ mounted: true }); assert.equal(f.prompts.size, 0);
  f.host({ modal: true }); assert.equal(stop.inspect().card, null);
  f.host({});
  const open = Math.ceil(epoch + GAME_DAY_S * 1000 * 5 / 24);
  Object.assign(f.pos, { x: -262, z: -973.5 }); f.at(open + 90000);
  assert.equal(stop.inspect().card.kind, 'ferry'); assert.equal(f.prompts.size, 0);
  assert.doesNotMatch(stop.inspect().card.rows[0].waitText, /Lên đò|5.000|Board/);
  assert.deepEqual(f.effects, []);
  Object.assign(f.pos, { x: -262, z: -980 }); f.at(open + 90001);
  assert.equal(f.prompts.size, 0); assert.equal(stop.inspect().card, null);
  stop();
});

test('G15d boarding copy and action agree in both gate states for bus/ferry and VI/EN; UI fixture cannot unlock runtime', () => {
  for (const kind of ['bus', 'ferry']) for (const language of ['vi', 'en']) {
    const calls = [], card = { kind, price: kind === 'bus' ? 7000 : 5000, blocked: false, canBuy: true };
    const onBoard = () => { calls.push(kind); return 'board:' + kind; };
    const input = { tables, language, card, eligible: true, onBoard };
    assert.equal(transitUI.boardingPrompt({ ...input, riding: TRANSIT_RIDING }), null);
    assert.deepEqual(calls, []);
    const riding = { ok: true }; // Presentation fixture only; startTransit has no gate override.
    const prompt = transitUI.boardingPrompt({ ...input, riding });
    assert.equal(prompt.key, 'E');
    assert.equal(prompt.text, transitUI.transitText(tables, language, kind === 'bus' ? 'stopCard' : 'ferry', 'board', {
      price: card.price.toLocaleString(language === 'en' ? 'en-GB' : 'vi-VN'),
    }));
    assert.equal(prompt.use(), 'board:' + kind); assert.deepEqual(calls, [kind]);
    assert.equal(transitUI.boardingPrompt({ ...input, riding, onBoard: undefined }), null);
    assert.equal(transitUI.boardingPrompt({ ...input, riding, eligible: false }), null);
    assert.equal(transitUI.boardingPrompt({ ...input, riding, card: { ...card, closed: true } }), null);
    assert.equal(transitUI.boardingPrompt({ ...input, riding, card: { ...card, blocked: true } }), null);
    assert.equal(TRANSIT_RIDING.ok, false);
  }
});

test('G15d map layers draw numbered square stops, different line patterns and source pier names within the 25+35 LITE quota', () => {
  const layers = createTransitLayers(tables), rectangles = [], labels = [], dashes = [];
  const c = new Proxy({ fillRect: (...args) => rectangles.push(args), fillText: text => labels.push(text),
    measureText: text => ({ width: text.length * 4 }), setLineDash: a => dashes.push(a) }, {
    get: (o, key) => key in o ? o[key] : () => {}, set: (o, key, value) => { o[key] = value; return true; },
  });
  const options = { ctx: c, width: 640, height: 360, project: (x, z) => [320 + x * .05, 180 + z * .05], metres: 2000, center: { x: 0, z: 0 }, large: true };
  layers.bus.draw(options); layers.ferry.draw(options);
  assert.equal(rectangles.filter(r => r[2] === 24 && r[3] === 24).length, 25);
  assert.ok(labels.includes('01')); assert.ok(labels.includes('02/03')); assert.ok(labels.some(s => s.includes('Thủy Nguyên')));
  assert.ok(dashes.some(a => a.join() === '8,4')); assert.ok(dashes.some(a => a.join() === '2,4'));
  assert.equal(layers.bus.enabled, true); assert.equal(layers.ferry.enabled, true);
  assert.equal(layers.markerQuota, 25); assert.equal(layers.otherLiteQuota, 35);
});

test('G15d validates ctx, never creates __hp, and rolls back partial layer registration', async () => {
  await assert.rejects(startTransit({}), /ctx contract/);
  delete globalThis.window.__hp;
  const f = fixture(), stop = await startTransit(f.ctx); await stop.ready;
  assert.equal(globalThis.window.__hp, undefined); stop();
  const broken = fixture();
  broken.ctx.map.registerLayer = (id, layer) => id === 'v2ferry' ? false : (broken.ctx.map.layers.set(id, layer), true);
  await assert.rejects(startTransit(broken.ctx), /registration refused/);
  assert.equal(broken.ctx.map.layers.size, 0); assert.equal(broken.ctx.scene.children.length, 0);
});
