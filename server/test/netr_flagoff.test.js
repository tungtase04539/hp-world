await import('../../tests/net/register.mjs');
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createHash } from 'node:crypto';
const current = await import('../../js/shared/move.js');
const base = await import('./fixtures/netr/move_base.mjs');
const { MODE, MODE_VMAX } = await import('../../js/shared/constants.js');
const BASE_SHA = 'fa0ec520c2b5f940c933cb8e6b8d39dd8ef4e887';
const BASE_MOVE_SHA256 = '501be87264418753d0fd59121559ae7a501124a6b7acfc2b84f018646e147b27';
const hash = value => createHash('sha256').update(value).digest('hex');
function random(seed) {
  let state = seed >>> 0;
  return () => ((state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296);
}
function tuple(mc, code) {
  return [code, mc.hard, mc.lastDist, mc.lastLimit, mc.lastWin, mc.lastSpan, mc.lastDt, mc.accepted, mc.lastX, mc.lastZ, mc.lastMode];
}
test('NETRa flag off oracle is byte-exact pinned BASE with only three import rewrites', t => {
  const fixture = fs.readFileSync(new URL('./fixtures/netr/move_base.mjs', import.meta.url), 'utf8');
  let restored = fixture;
  for (const [from, to] of [
    ["'../../../../js/terrain.js'", "'../terrain.js'"],
    ["'../../../../js/xsection.js'", "'../xsection.js'"],
    ["'../../../../js/shared/constants.js'", "'./constants.js'"],
  ]) {
    assert.equal(restored.split(from).length - 1, 1);
    restored = restored.replace(from, to);
  }
  const before = fixture.split('\n'), after = restored.split('\n');
  const differing = before.flatMap((line, i) => line === after[i] ? [] : [i]);
  assert.equal(differing.length, 3);
  for (const i of differing) { assert.match(before[i], /^import /); assert.match(after[i], /^import /); }
  assert.equal(hash(restored), BASE_MOVE_SHA256);
  assert.deepEqual(Object.keys(current).sort(), Object.keys(base).sort());
  for (const key of ['MOVE', 'MV', 'MCF']) assert.deepEqual(current[key], base[key]);
  assert.equal(new current.MoveCheck().area, null);
  assert.equal(new current.MoveCheck(undefined).area, null);
  t.diagnostic(`BASE=${BASE_SHA} move_sha256=${BASE_MOVE_SHA256} import_lines_only=3`);
});
test('NETRa flag off corpus: 200000 samples in 400 seeded sessions match both constructors', t => {
  const rnd = random(0x4e455452), digest = createHash('sha256');
  const modes = new Set(), flagsSeen = new Set(), codes = new Set();
  const counts = { samples: 0, sessions: 400, wraps: 0, longGaps: 0, resets: 0, correctTo: 0, mountToggles: 0, walkOut3km: 0 };
  for (let session = 0; session < 400; session++) {
    const checkers = [new base.MoveCheck(), new current.MoveCheck(), new current.MoveCheck(undefined)];
    const kind = session % 12, angle = rnd() * Math.PI * 2;
    let x = kind === 1 ? 0 : Math.cos(angle) * rnd() * 1500;
    let z = kind === 1 ? 0 : Math.sin(angle) * rnd() * 1500;
    let server = 1000000, client = 65000, previous16 = client & 0xffff;
    for (const mc of checkers) mc.reset(x, z, session & 15, server, session % 3 !== 0);
    counts.resets++;
    for (let i = 0; i < 500; i++) {
      let dt = kind === 1 ? 1000 : [33, 66, 100, 500, 1000][Math.floor(rnd() * 5)];
      if (kind === 8 && i % 75 === 0) { dt = 35001 + Math.floor(rnd() * 60000); counts.longGaps++; }
      server += dt;
      const rate = kind === 4 ? 2 : kind === 5 ? .5 : kind === 6 && i < 250 ? 0 : kind === 6 && i === 250 ? 200 : 1;
      client += dt * rate;
      const c16 = Math.floor(client) & 0xffff;
      if (c16 < previous16) counts.wraps++;
      previous16 = c16;
      let mode = (session + Math.floor(i / 64)) & 15;
      if (kind === 1) mode = MODE.WALK;
      if (kind === 7) { mode = i & 1 ? MODE.WALK : MODE.MOTO; counts.mountToggles++; }
      const flags = (session + i) & 7;
      modes.add(mode); flagsSeen.add(flags);
      const speed = MODE_VMAX[mode] * (kind === 2 ? 1.5 + (session % 4) : 1);
      const direction = angle + .05 * Math.sin(i / 10);
      if (kind === 1) { x = (i + 1) * 6; z = 0; if (x === 3000) counts.walkOut3km++; }
      else if (kind !== 4 && kind !== 5 && kind !== 6) {
        x += Math.cos(direction) * speed * dt / 1000;
        z += Math.sin(direction) * speed * dt / 1000;
      }
      if (kind === 3 && i % 75 === 0) x += 200;
      if (kind === 10 && i > 0 && i % 100 === 0) {
        x = (rnd() - .5) * 3000; z = (rnd() - .5) * 3000;
        for (const mc of checkers) mc.reset(x, z, mode, server, false);
        counts.resets++;
      }
      const results = checkers.map(mc => tuple(mc, mc.check(c16, x, z, mode, server, flags)));
      assert.deepEqual(results[1], results[0], `new MoveCheck(): session=${session} sample=${i}`);
      assert.deepEqual(results[2], results[0], `new MoveCheck(undefined): session=${session} sample=${i}`);
      codes.add(results[0][0]); counts.samples++;
      digest.update(JSON.stringify(results[0]) + '\n');
      if (kind === 9 && results[0][0] !== base.MV.OK) {
        const mc = checkers[0];
        for (const checker of checkers) checker.correctTo(mc.lastX, mc.lastZ, mc.lastMode, server);
        counts.correctTo++;
      }
    }
  }
  assert.equal(counts.samples, 200000);
  assert.equal(modes.size, 16); assert.equal(flagsSeen.size, 8);
  assert.deepEqual([...codes].sort(), Object.values(base.MV).sort());
  for (const key of ['wraps', 'longGaps', 'resets', 'correctTo', 'mountToggles', 'walkOut3km']) assert.ok(counts[key] > 0, key);
  t.diagnostic(JSON.stringify({ ...counts, modes: [...modes].sort((a, b) => a - b), flags: [...flagsSeen].sort(), codes: [...codes].sort(), tupleSha256: digest.digest('hex') }));
});
test('NETRa flag off surfaces: 100000 points including beyond ±2048 match BASE', t => {
  const rnd = random(0x17f00d), digest = createHash('sha256');
  let outsideIndex = 0;
  const special = [-2048.01, -2048, -2047.99, 2047.99, 2048, 2048.01];
  for (let i = 0; i < 100000; i++) {
    const x = i < special.length ? special[i] : -6900 + rnd() * 54900;
    const z = i < special.length ? 0 : -6800 + rnd() * 31600;
    if (Math.abs(x) >= 2048 || Math.abs(z) >= 2048) outsideIndex++;
    const y = i % 19 === 0 ? NaN : i % 23 === 0 ? Infinity : rnd() * 100 - 10;
    const mode = i & 15, tolerance = [-5, 0, 2, 50][i & 3];
    const sample = lib => [lib.onBridge(x, z), lib.landOk(x, z), lib.waterOk(x, z), lib.surfaceKind(x, z), lib.inPlayDisc(x, z, tolerance), lib.clampY(x, z, y, mode)];
    const expected = sample(base), actual = sample(current);
    assert.deepEqual(actual, expected, `surface ${i} at ${x},${z}`);
    digest.update(JSON.stringify(expected) + '\n');
  }
  assert.ok(outsideIndex > 90000);
  t.diagnostic(JSON.stringify({ points: 100000, outsideIndex, surfaceSha256: digest.digest('hex') }));
});
