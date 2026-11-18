// FBSALUTE — sending side, REAL js/net/net.js: pState.nqSalute rides the existing STATE packet as WALK + SFLAG.CARGO.
// One prompt STATE on each change, then only the existing 2 Hz standing cadence: no new packet type, no extra traffic.
// Every captured STATE goes through the real codec and the server's own flag validation and entity quantiser.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';
import { makeDocument, makeStorage } from './dom_stub.mjs';
import { t, tf, onLangChange } from '../../js/i18n.js';
import { MODE, SFLAG, STATE_HZ_IDLE } from '../../js/shared/constants.js';
import { C2S } from '../../js/shared/protocol.js';
import { Writer, encodeState, decodeC2S } from '../../js/shared/codec.js';
import { validatedN1Flags } from '../../js/shared/n1.js';
import { Entity } from '../../server/src/game/world.js';

class FakeWorker {
  static instances = [];
  constructor() { this.sent = []; this.onmessage = null; this.onerror = null; FakeWorker.instances.push(this); }
  postMessage(m) { this.sent.push(m); }
  terminate() { }
  deliver(data) { this.onmessage?.({ data }); }
}
globalThis.Worker = FakeWorker;
globalThis.document = makeDocument();
globalThis.window = { addEventListener() { }, removeEventListener() { }, innerWidth: 1280, innerHeight: 720 };
globalThis.location = { search: '', hostname: 'localhost', href: 'http://test.local/' };
try { register('./loader.mjs', import.meta.url); } catch { /* already registered through --import */ }
const { createNet } = await import('../../js/net/net.js');

// A controllable clock: net.js paces STATE with performance.now().
let clock = 100000;
const realNow = performance.now.bind(performance);
performance.now = () => clock;
test.after(() => { performance.now = realNow; });

// The name-tag atlas only needs a 2D context that accepts every call.
const ctx2d = new Proxy({}, { get: (target, key) => key in target ? target[key] : key === 'measureText' ? text => ({ width: String(text).length * 7 })
  : key === 'getImageData' ? () => ({ data: new Uint8ClampedArray(4) }) : /Gradient$/.test(String(key)) ? () => ({ addColorStop() { } }) : () => { }, set: (target, key, value) => { target[key] = value; return true; } });
function canvasDocument() {
  const doc = makeDocument(), create = doc.createElement.bind(doc);
  doc.createElement = tag => { const el = create(tag); if (String(tag).toLowerCase() === 'canvas') el.getContext = () => ctx2d; return el; };
  return doc;
}
const ORIGIN = 'http://test.local';
const account = { id: 'acc-1', kind: 'guest', nickname: 'be', discriminator: '0001', displayName: 'Tester', ageBand: '18+' };
const respond = (status, body) => ({ ok: status >= 200 && status < 300, status, json: async () => body, headers: { get: () => null } });
async function waitFor(fn, what) {
  for (let i = 0; i < 600; i++) { if (fn()) return; await new Promise(r => setTimeout(r, 5)); }
  assert.fail('timeout: ' + what);
}

async function harness() {
  FakeWorker.instances.length = 0;
  globalThis.document = canvasDocument();
  globalThis.localStorage = makeStorage(new Map([['hp3d.mp.v1', JSON.stringify({ [ORIGIN]: { refreshToken: 'rt0', account } })]]));
  globalThis.fetch = async url => respond(200, String(url).includes('/v1/auth/refresh')
    ? { accessToken: 'at1', accessExpiresIn: 900, refreshToken: 'rt1', account } : { ticket: 'ticket-test', spawnHint: null });
  const modal = { open: false };
  const net = createNet({
    cfg: { label: 'test.local', http: ORIGIN, origin: ORIGIN, ws: 'ws://test.local/play', untrusted: false },
    ui: { toast() { }, notice() { }, registerModal() { }, isAnyModalOpen: () => modal.open }, tier: 1, i18n: { t, tf, onLangChange },
    input: { input: { isTouch: false, run: false, forward: 0, right: 0 }, releaseKeys() { }, onChatKey() { } }, audioGesture() { },
  });
  assert.ok(net, 'createNet builds');
  const doc = globalThis.document, title = doc.getElementById('titleScreen'), button = doc.getElementById('startBtn');
  for (const fn of title._listeners.get('click') || []) fn({ target: button, currentTarget: button, stopPropagation() { }, preventDefault() { } });
  await waitFor(() => FakeWorker.instances[0]?.sent.some(m => m.t === 'connect'), 'worker connect');
  const worker = FakeWorker.instances[0];
  const pState = { pos: { x: 0, y: 2, z: 0 }, mounted: null, vy: 0, yaw: 0, onGround: true };
  net.attach({ scene: { add() { }, remove() { } }, world: null, camera: { position: { x: 0, y: 0, z: 0 } }, pState, player: { group: { position: {}, rotation: {} } },
    vehicles: [], dayNight: null, surfaceY: () => 2, place: (x, z, yaw) => { pState.pos.x = x; pState.pos.z = z; pState.yaw = yaw; }, dismountNow() { } });
  net.onStart();
  worker.deliver({ t: 'welcome', netId: 42, serverTime: Date.now(), tickHz: 20, snapHz: 10, dayEpoch: 0, dayLength: 1440, resumed: false, spawn: { x: -220, z: 280, yaw: 0 } });
  assert.equal(net.conn, 'live');
  const states = (mark = 0) => worker.sent.slice(mark).filter(m => m.t === 'state').map(m => m.s);
  // 60 fps frames on the fake clock; returns the STATEs sent during them.
  const frames = (n, each, indoors) => { const mark = worker.sent.length; for (let i = 0; i < n; i++) { clock += 1000 / 60; each?.(i); indoors === undefined ? net.preFrame(1 / 60) : net.preFrame(1 / 60, indoors); } return states(mark); };
  frames(120); // settle: the first STATE and the idle cadence
  return { net, worker, pState, states, frames, modal, messages: mark => worker.sent.slice(mark) };
}
// What other players are told: real codec, the server's flag validation, the entity quantiser.
function replicated(state) {
  const m = decodeC2S(encodeState(new Writer(2048), state));
  assert.equal(m.op, C2S.STATE);
  const entity = new Entity(1), before = entity.moved;
  entity.setPose(m.x, m.z, m.y, m.yaw, 0, m.mode, validatedN1Flags(m.mode, m.flags));
  return { mode: entity.state & 7, flags: entity.state >> 3, state: entity.state, yaw: m.yaw, changed: entity.moved !== before, entity };
}
const SALUTE = MODE.WALK | SFLAG.CARGO << 3;

test('FBSALUTE send: one prompt STATE when the salute starts and one when it ends; in between only the 2 Hz standing cadence', async () => {
  const h = await harness();
  const idleSecond = h.frames(60).length;
  assert.ok(idleSecond >= STATE_HZ_IDLE - 1 && idleSecond <= STATE_HZ_IDLE, 'baseline: standing sends ' + STATE_HZ_IDLE + ' STATE/s');
  assert.ok(h.states().every(s => (s.state >> 3 & SFLAG.CARGO) === 0), 'no walker ever carried the bit before');
  h.frames(8); // somewhere inside the 500 ms idle gap
  const mark = h.worker.sent.length;
  h.pState.yaw = 1.234; h.pState.nqSalute = true;
  const first = h.frames(7);
  assert.equal(first.length, 1, 'the change is sent within ~100 ms, exactly once (not after the 500 ms idle gap)');
  assert.equal(first[0].state, SALUTE);
  const seen = replicated(first[0]);
  assert.deepEqual([seen.mode, seen.flags, seen.changed], [MODE.WALK, SFLAG.CARGO, true], 'the server keeps the bit and replicates the change');
  assert.ok(Math.abs(seen.yaw - 1.234) < .03, 'facing the flagpole travels in the same STATE');
  assert.equal(h.frames(20).length, 0, 'nothing more until the normal cadence');
  // Held for ten seconds: exactly the standing cadence, every STATE carries the bit, no other message type appears.
  const held = h.frames(600);
  assert.ok(held.length >= 10 * STATE_HZ_IDLE - 1 && held.length <= 10 * STATE_HZ_IDLE, `holding sends the idle cadence only: ${held.length} in 10 s`);
  assert.ok(held.every(s => s.state === SALUTE));
  assert.deepEqual([...new Set(h.messages(mark).map(m => m.t))].filter(t => t !== 'state' && t !== 'ping'), [], 'no new message type');
  // The server-side entity does not change while held: snapshots stay delta-silent.
  const entity = replicated(held[0]).entity, moved = entity.moved;
  for (const s of held) { const m = decodeC2S(encodeState(new Writer(2048), s)); entity.setPose(m.x, m.z, m.y, m.yaw, 0, m.mode, validatedN1Flags(m.mode, m.flags)); }
  assert.equal(entity.moved, moved, 'a held salute produces no entity change on the server');
  h.frames(7);
  h.pState.nqSalute = false;
  const last = h.frames(7);
  assert.equal(last.length, 1, 'the release is sent within ~100 ms, exactly once'); assert.equal(last[0].state, MODE.WALK);
  assert.equal(replicated(last[0]).flags, 0);
  assert.equal(h.frames(20).length, 0);
  const after = h.frames(60).length;
  assert.ok(after >= STATE_HZ_IDLE - 1 && after <= STATE_HZ_IDLE, 'back to the baseline cadence');
});

test('FBSALUTE send: rapid toggling stays below the existing moving cadence; an unchanged flag adds nothing', async () => {
  const h = await harness();
  const sent = h.frames(60, i => { h.pState.nqSalute = i % 2 === 0; }); // flips every frame for one second
  assert.ok(sent.length <= 10, `at most 10 STATE/s (100 ms gap, below STATE_HZ_MOVING and the server bucket): ${sent.length}`);
  h.pState.nqSalute = false; h.frames(60);
  const idle = h.frames(300, () => { h.pState.nqSalute = false; }).length;
  assert.ok(idle <= 5 * STATE_HZ_IDLE, 'writing the same value every frame sends nothing extra');
  h.pState.nqSalute = 'yes'; // only the boolean true counts
  assert.ok(h.frames(60).every(s => s.state === MODE.WALK));
});

test('FBSALUTE send: the bit is only ever sent for a standing walker — never mounted, in the air, seated or as a passenger', async () => {
  const h = await harness();
  h.pState.nqSalute = true;
  assert.ok(h.frames(40).some(s => s.state === SALUTE));
  h.pState.onGround = false; // jump
  let sent = h.frames(40); assert.ok(sent.length && sent.every(s => s.state === MODE.AIR), 'AIR without the bit');
  h.pState.onGround = true; h.frames(40);
  h.pState.sit = { x: 0, z: 0 };
  sent = h.frames(40); assert.ok(sent.length && sent.every(s => s.state === MODE.SIT), 'SIT without the bit');
  h.pState.sit = null; h.frames(40);
  // Mounted: CARGO keeps its vehicle meaning only (car/bicycle), a motorbike never gets it from a stale salute flag.
  for (const [type, flags] of [['motorbike', 0], ['car', SFLAG.CARGO], ['bike', SFLAG.CARGO]]) {
    h.pState.mounted = { type, pos: { x: h.pState.pos.x, y: 2, z: h.pState.pos.z }, heading: 0 };
    sent = h.frames(40); assert.ok(sent.length, type);
    for (const s of sent) { assert.notEqual(s.state & 7, MODE.WALK, type); assert.equal(s.state >> 3 & SFLAG.CARGO, flags, type + ' keeps its own CARGO meaning'); }
    h.pState.mounted = null; h.frames(40);
  }
  h.pState.ride = { seat: 1 };
  sent = h.frames(40); assert.ok(sent.length && sent.every(s => s.state === MODE.PILLION), 'PILLION without the bit');
  h.pState.ride = null;
  assert.ok(h.frames(60).some(s => s.state === SALUTE), 'standing again: the salute is still on and is sent again');
  // A phone/modal while saluting keeps both meanings apart.
  h.modal.open = true;
  sent = h.frames(60); assert.ok(sent.some(s => s.state === (MODE.WALK | (SFLAG.CARGO | SFLAG.BUSY) << 3)));
  assert.equal(validatedN1Flags(MODE.WALK, SFLAG.CARGO | SFLAG.BUSY), SFLAG.CARGO | SFLAG.BUSY);
});

// Review round: the yard's own driver (the school's 'frame' hook) does not run at home or inside a non-school interior, and
// not at all in a hidden tab, so pState.nqSalute alone can stay true long after the flag phase. The sender gates it.
test('FBSALUTE send: at home / in an interior the bit is dropped at once and for the whole visit, although pState.nqSalute stays set', async () => {
  const h = await harness();
  h.pState.nqSalute = true;
  assert.ok(h.frames(40).some(s => s.state === SALUTE));
  h.frames(8);
  const first = h.frames(7, null, true); // main.js indoor branch: net.preFrame(dt, true)
  assert.equal(first.length, 1, 'the release goes out within ~100 ms, once'); assert.equal(first[0].state, MODE.WALK);
  const visit = h.frames(600, null, true);
  assert.equal(h.pState.nqSalute, true, 'nothing cleared the yard flag (its driver does not run indoors)');
  assert.ok(visit.length >= 10 * STATE_HZ_IDLE - 1 && visit.length <= 10 * STATE_HZ_IDLE, 'idle cadence only');
  assert.ok(visit.every(s => s.state === MODE.WALK), 'no STATE of the visit says attention');
  // Back outside with the salute still held: it returns, once.
  const back = h.frames(8);
  assert.equal(back.length, 1); assert.equal(back[0].state, SALUTE);
});

test('FBSALUTE send: back outside after the flag phase ended — the yard clears its flag in the same frame, so no attention blip is sent', async () => {
  const h = await harness();
  h.pState.nqSalute = true; h.frames(40); h.frames(120, null, true);
  // First outdoor frame: preFrame runs BEFORE the school's frame hook, which then stops the salute (phase is over).
  const sent = h.frames(60, i => { if (i === 1) h.pState.nqSalute = false; });
  assert.ok(sent.length >= 1 && sent.every(s => s.state === MODE.WALK), 'never a WALK+CARGO STATE after coming back');
});

test('FBSALUTE send: the real main.js indoor branch is the one that passes the indoor gate', async () => {
  const { readFileSync } = await import('node:fs');
  const lines = readFileSync(new URL('../../js/main.js', import.meta.url), 'utf8').split(/\r?\n/);
  const at = lines.findIndex(l => l.trim() === 'if (gameCtx.interior?.active || gameCtx.home?.active) {');
  assert.ok(at > 0); assert.equal(lines[at + 1].trim(), 'net?.preFrame(dt, true);');
  assert.equal(lines.filter(l => /\bpreFrame\(/.test(l)).length, 2, 'exactly the indoor call and the outdoor call');
  assert.ok(lines.some(l => l.trim() === 'net.preFrame(dt);'), 'outdoors unchanged');
  assert.equal(lines.length - (lines.at(-1) === '' ? 1 : 0), 1798);
});

test('FBSALUTE send: an open phone and the salute never share a STATE; closing the phone brings the bit back only if the yard still holds it', async () => {
  const h = await harness();
  h.pState.nqSalute = true; h.frames(40);
  h.pState.phoneOpen = true;
  const open = h.frames(60);
  assert.ok(open.length && open.every(s => s.state === (MODE.WALK | (SFLAG.BUSY | SFLAG.HORN) << 3)), 'phone state without CARGO');
  h.pState.nqSalute = false; h.pState.phoneOpen = false; // the yard stops the salute when the phone opens
  assert.ok(h.frames(60).every(s => s.state === MODE.WALK));
});

test('FBSALUTE send: hiding the tab sends exactly one release STATE (no frames run while hidden); showing it resumes a held salute', async () => {
  const h = await harness();
  h.pState.nqSalute = true; h.frames(40); h.frames(8);
  const mark = h.worker.sent.length;
  globalThis.document.hidden = true; globalThis.document.dispatchEvent(new Event('visibilitychange'));
  let sent = h.states(mark);
  assert.equal(sent.length, 1, 'one STATE straight from the visibility event'); assert.equal(sent[0].state, MODE.WALK);
  assert.equal(replicated(sent[0]).flags, 0);
  globalThis.document.dispatchEvent(new Event('visibilitychange')); // repeated event: nothing more
  assert.equal(h.states(mark).length, 1);
  globalThis.document.hidden = false; globalThis.document.dispatchEvent(new Event('visibilitychange'));
  assert.equal(h.states(mark).length, 1, 'becoming visible sends nothing by itself');
  sent = h.frames(8);
  assert.equal(sent.length, 1); assert.equal(sent[0].state, SALUTE, 'frames run again: the held salute is replicated again');
  // A tab that was not saluting sends nothing on hide.
  h.pState.nqSalute = false; h.frames(40);
  const quiet = h.worker.sent.length;
  globalThis.document.hidden = true; globalThis.document.dispatchEvent(new Event('visibilitychange'));
  assert.equal(h.states(quiet).length, 0);
  globalThis.document.hidden = false;
});
