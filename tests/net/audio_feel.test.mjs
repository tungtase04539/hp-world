// tests/net/audio_feel.test.mjs — D1-23: âm thanh phản hồi xe (feel null = hành vi cũ; rpm/slip/bump theo VL-A).
// Chạy: node --import ./tests/net/register.mjs --test tests/net/audio_feel.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';

class Param {
  constructor(v = 0) { this.value = v; }
  setValueAtTime() {}
  linearRampToValueAtTime() {}
  exponentialRampToValueAtTime() {}
  setTargetAtTime() {}
  cancelScheduledValues() {}
}
class Node {
  constructor() {
    this.gain = new Param(1); this.frequency = new Param(440); this.Q = new Param(1);
    this.type = 'sine'; this.buffer = null; this.loop = false;
  }
  connect() {} start() {} stop() {}
}
class FakeAC {
  constructor() { this.currentTime = 0; this.sampleRate = 48000; this.destination = new Node(); }
  createGain() { return new Node(); }
  createOscillator() { return new Node(); }
  createBiquadFilter() { return new Node(); }
  createBufferSource() { return new Node(); }
  createBuffer(ch, len) { const d = new Float32Array(len); return { getChannelData: () => d }; }
}
globalThis.AudioContext = FakeAC;
const A = await import('../../js/audio.js');

const DT = 1 / 60;
const ENV = (engine) => ({ seaFactor: 0, night: 0, traffic: 0, honk: 0, engine, green: 0 });

test('initAudio nạp được trong node với AudioContext giả; stats() có đủ 3 số', () => {
  A.initAudio();
  assert.equal(typeof A.setVehicleFeel, 'function');
  assert.deepEqual(A.stats(), { engHz: 0, squeal: 0, thuds: 0 });
});

test('setVehicleFeel(null): cao độ máy y HỆT công thức cũ (34 + 78·engine, làm mượt dt·4)', () => {
  A.setVehicleFeel(null);
  let f = 40; // engOsc.frequency.value lúc initAudio
  for (const eng of [0.2, 0.6, 0.9, 0.35]) {
    A.updateAudio(DT, ENV(eng));
    f += ((34 + 78 * eng) - f) * Math.min(1, DT * 4);
    assert.ok(Math.abs(A.stats().engHz - f) < 1e-9, `engine ${eng}: ${A.stats().engHz} ≉ ${f}`);
  }
});

test('feel theo rpm: sang số làm cao độ máy tụt ≥ 15 %', () => {
  A.setVehicleFeel({ rpm: 0.95, gear: 4, shift: false, slip: 0, bump: 0 });
  for (let i = 0; i < 40; i++) A.updateAudio(DT, ENV(0.95));
  const hi = A.stats().engHz;
  assert.ok(Math.abs(hi - (34 + 78 * 0.95)) < 0.05, `bám rpm cao (${hi})`);
  A.setVehicleFeel({ rpm: 0.18, gear: 3, shift: true, slip: 0, bump: 0 });
  A.updateAudio(DT, ENV(0.95));
  const lo = A.stats().engHz;
  assert.ok(lo < hi * 0.85, `sau sang số tụt ≥ 15 % (${hi} → ${lo})`);
});

test('slip → rít lốp > 0', () => {
  A.setVehicleFeel({ rpm: 0.5, gear: 2, shift: false, slip: 1, bump: 0 });
  for (let i = 0; i < 30; i++) A.updateAudio(DT, ENV(0.5));
  assert.ok(A.stats().squeal > 0.1, `squeal ${A.stats().squeal}`);
  A.setVehicleFeel(null);
  assert.equal(A.stats().squeal, 0);
});

test('bump 0,5 → +1 tiếng "cộc"; chưa đủ 0,125 s thì không thêm', () => {
  const b = A.stats().thuds;
  A.setVehicleFeel({ rpm: 0.5, gear: 2, shift: false, slip: 0, bump: 0.5 });
  A.updateAudio(DT, ENV(0.5));
  assert.equal(A.stats().thuds, b + 1);
  A.updateAudio(DT, ENV(0.5));
  assert.equal(A.stats().thuds, b + 1);
});

test('vehfx + potholes nạp được trong node và có init/early/probe', async () => {
  const vf = await import('../../js/vehfx.js');
  const ph = await import('../../js/potholes.js');
  assert.equal(typeof vf.init, 'function');
  assert.equal(typeof vf.early, 'function');
  assert.equal(typeof ph.init, 'function');
  assert.equal(typeof ph.probe, 'function');
});

test('vehfx: đưa feel vào audio, rung khi bump (≤4/s), FOV nới +8° rồi về gốc', async () => {
  const { emit } = await import('../../js/gamehooks.js');
  const vf = await import('../../js/vehfx.js');
  const buzz = [];
  Object.defineProperty(globalThis, 'navigator', {
    value: { userAgent: 'node', maxTouchPoints: 0, vibrate: (n) => buzz.push(n) }, configurable: true,
  });
  const feel = { rpm: 0.9, gear: 4, shift: false, slip: 0, bump: 0.5 };
  const bike = { type: 'motorbike', vel: 16, feel };
  const ctx = { pState: { mounted: bike }, net: null, isTouch: () => true };
  vf.init(ctx);
  emit('frame', DT, 0, ctx);
  assert.equal(buzz.length, 1, 'một lần rung');
  assert.ok(buzz[0] >= 15 && buzz[0] <= 35, `rung ${buzz[0]} ms`);
  emit('frame', DT, 0, ctx);
  assert.equal(buzz.length, 1, 'tối đa 4 lần/s');
  for (let i = 0; i < 40; i++) A.updateAudio(DT, ENV(0.9));   // feel của xe đã vào audio
  assert.ok(Math.abs(A.stats().engHz - (34 + 78 * 0.9)) < 0.1, `engHz ${A.stats().engHz}`);
  const cam = { fov: 60, updateProjectionMatrix() {} };
  for (let i = 0; i < 60; i++) emit('camera', cam, bike, DT);
  assert.ok(cam.fov > 64, `FOV khi chạy nhanh ${cam.fov}`);
  for (let i = 0; i < 90; i++) emit('camera', cam, null, DT);
  assert.ok(Math.abs(cam.fov - 60) < 0.5, `FOV về gốc ${cam.fov}`);
});
