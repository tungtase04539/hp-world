import fs from 'node:fs';
import assert from 'node:assert/strict';
import { fromInterim } from '../../../../js/shared/v2/npc80/convert.js';
import { npcStateAt } from '../../../../js/shared/v2/npc_schedule.js';
import { streetEventsAt } from '../../../../js/shared/v2/world/street.js';
import { V2_CLOCK_EPOCH_MS, GAME_DAY_S, gameTime, gameHourFloat } from '../../../../js/shared/v2/clock.js';
import { createI1Solo } from '../../../../js/v2/integration/solo.js';
import * as defaultRegistry from '../../../../js/v2/registry.js';
import { createDocument } from './dom.mjs';

const read = file => JSON.parse(fs.readFileSync(new URL('../../../../' + file, import.meta.url), 'utf8'));
export const tables = Object.fromEntries(['transit', 'transit_geo', 'world_v2', 'objects', 'events', 'economy', 'needs', 'world_copy', 'jobs', 'ranks', 'shops', 'fleet', 'passive', 'home'].map(name => [name, fs.existsSync(new URL('../../../../content/v2/' + name + '.json', import.meta.url)) ? read('content/v2/' + name + '.json') : {}]));
const index = read('content/v2/npc_index.json');
export const records = ['npc.n18_chu_tam', 'npc.n45_anh_dat'].map(id => { const row = index.rows.find(r => r.id === id); return fromInterim(read(row.interimFile), row); });
export const data = { policy: read('content/v2/street_help.json'), tables, records,
  anchors: read('content/v2/npc80/anchors.json'), paths: read('content/v2/npc80/paths.json') };
export const instant = (day, hour) => Math.ceil(V2_CLOCK_EPOCH_MS + (day * 24 + hour) * GAME_DAY_S * 1000 / 24);
export const stateAt = (at, record = records[0], raining = false) => npcStateAt(record, data.anchors, data.paths, { ...gameTime(at), hourFloat: gameHourFloat(at) }, { raining });
export const occurrenceAt = (at, zone = 'K2') => streetEventsAt(tables, zone, at).find(e => e.type === 'xe_chet_may');
export function disk() {
  const values = new Map();
  return { values, writes: [], reads: [], fail: false,
    getItem(key) { this.reads.push(key); return values.get(key) ?? null; },
    setItem(key, value) { if (this.fail) throw new DOMException('full', 'QuotaExceededError'); this.writes.push(key); values.set(key, value); } };
}
export function hooks() {
  const frames = new Set(), providers = new Set();
  return { frames, providers, on(name, fn) { assert.equal(name, 'frame'); frames.add(fn); return () => frames.delete(fn); },
    addInteraction(fn) { providers.add(fn); return () => providers.delete(fn); },
    frame() { for (const fn of [...frames]) fn(); }, interactions() { return [...providers].flatMap(fn => fn()); } };
}
export async function session({ accountId = 'A', storage = disk(), singleton = false } = {}) {
  let account = accountId, at = instant(2, 8) + 1000, refreshes = 0;
  const doc = createDocument(), h = hooks(), modals = new Set(), fetches = [];
  const game = { scene: {}, camera: {}, renderer: {}, tier: 1, pState: { pos: { ...stateAt(at) } }, surfaceY: () => 0,
    v2: { search: '?v2=1' }, net: { online: false, hudIdentity: () => ({ playerId: account }) },
    weather: { current: { precipitation: 0, state: 'clear' } },
    ui: { toast: text => messages.push(text), registerModal: value => { modals.add(value); return () => modals.delete(value); },
      isAnyModalOpen: () => [...modals].some(m => m.isOpen()) }, releaseKeys() {} };
  const messages = [];
  const snapshot = () => ({ status: 'ready', records, states: records.map(r => stateAt(at, r)) });
  game.npc80 = { snapshot, subscribe: () => () => {}, refresh: () => { refreshes++; } };
  const registry = singleton ? defaultRegistry.init(game) : defaultRegistry.createV2Registry().init(game);
  const integrated = await createI1Solo({ game, registry, tables, now: () => at, storage, eventTarget: new EventTarget() });
  assert.equal(await createI1Solo({ game, registry, tables, storage }), integrated, 'cached account uses the same I1 session');
  game.worldV2Ports = { uiState: () => ({ minigame: game.ui.isAnyModalOpen(), dialogue: false, currentJob: null }) };
  const ready = { enabled: true, solo: integrated, ports: { current: () => integrated.current() }, current: () => integrated.current() };
  return { game, registry, integrated, store: integrated.store, storage, doc, h, modals, messages, fetches, ready,
    now: () => at, get refreshes() { return refreshes; },
    setTime(value, move = true) { at = value; if (move) Object.assign(game.pState.pos, stateAt(at)); h.frame(); },
    setAccount(value) { account = value; },
    uiOptions: { document: doc, registry, whenV2Ready: async () => ready,
      fetch: async (url, options) => { assert.ok(options?.signal); fetches.push(new URL(url).pathname); return new Response(fs.readFileSync(new URL(url))); } },
    bootOptions: { loadTables: async () => tables, loadIcons: async () => ({ icons: [] }), styles: () => () => {}, clock: () => () => at,
      loadModules: async () => [{ startWorldObjects: () => ({ dispose() {} }) }, { startStreetEvents: () => ({ dispose() {} }) },
        { startWorldMeshes: () => ({ update() {}, dispose() {} }) }, {}, h, { registerLayer() {}, unregisterLayer() {} }, {}],
      loadTransit: async () => ({ startTransit: () => ({ dispose() {} }) }) },
    dispose() { integrated.dispose(); if (singleton) defaultRegistry.init({ v2: { search: '?v2=0' } }); } };
}
export async function settle(predicate) {
  for (let i = 0; i < 200; i++) { if (predicate()) return; await new Promise(resolve => setImmediate(resolve)); }
  assert.fail('help action did not settle');
}
export function driveMechanic({ task, root, at, mode = 'keyboard' }) {
  const control = name => { const node = root.querySelector('[data-service-action="' + name + '"]'); assert.ok(node, name); return node; };
  const key = (type, code) => root.dispatchEvent({ type, code, repeat: false });
  for (const step of task.steps) {
    at(Math.ceil(step.targetAtMs));
    if (step.action === 'torque') {
      if (mode === 'keyboard') key('keydown', 'KeyT'); else control('torque').dispatchEvent({ type: 'pointerdown', pointerId: 1 });
      at(Math.ceil(step.targetAtMs + (step.arcCenterDeg - task.torque.startDeg) / task.torque.rotationDeg * task.torque.rotationMs));
      if (mode === 'keyboard') key('keyup', 'KeyT'); else control('torque').dispatchEvent({ type: 'pointerup', pointerId: 1 });
    } else {
      control('part').value = step.partId;
      if (mode === 'keyboard') key('keydown', step.action === 'test_engine' ? 'Space' : 'Enter');
      else control(step.action === 'test_engine' ? 'engine' : 'repair').click();
    }
  }
}
