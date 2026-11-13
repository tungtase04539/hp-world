await import('../net/register.mjs');
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync, execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const FILE = fileURLToPath(import.meta.url);
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const heights = [4.6, 4.2, 3.9, 3.6, 3.4, 3.2, 3.1, 3, 3];
function inside(x, z, p) {
  let yes = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    const a = p[j], b = p[i];
    if ((a[1] > z) !== (b[1] > z) && x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0]) yes = !yes;
  }
  return yes;
}
function distance(x, z, poly) {
  if (inside(x, z, poly)) return 0;
  return Math.min(...poly.map((a, i) => {
    const b = poly[(i + 1) % poly.length], dx = b[0] - a[0], dz = b[1] - a[1];
    const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1)));
    return Math.hypot(x - a[0] - t * dx, z - a[1] - t * dz);
  }));
}
function findSheet(x) {
  if (x?.id === 'ds_lm_tuonglong') return x;
  if (x && typeof x === 'object') for (const v of Object.values(x)) { const hit = findSheet(v); if (hit) return hit; }
}
async function probe() {
  const mod = await import('../../js/lm/ds_tuonglong.js');
  const { makeCtx } = await import('../../js/lm/index.js');
  const { initKit } = await import('../../js/lm/kit.js');
  const { groundHeightNoDeck } = await import('../../js/terrain.js');
  const build = ground => {
    const world = { lmMasses: [], facadeMats: [], roadNet: null }; initKit(world);
    const { k, pend } = makeCtx(mod.DS_LM.name, { key: mod.DS_LM.key, title: 'Tower', site: mod.DS_LM.site },
      { world, groundHeightNoDeck: ground }, null);
    let groundCalls = 0; const liveGround = k.ground;
    k.ground = (...args) => { groundCalls++; return liveGround(...args); };
    const info = mod.default.build(k);
    return { k, pend, info, groundCalls };
  };
  const one = build(groundHeightNoDeck), two = build(groundHeightNoDeck);
  // Hash the renderer's Float32 precision, rather than architecture-specific
  // last bits of transcendental doubles on the CPU.
  const hash = o => {
    const h = createHash('sha256');
    for (const B of o.pend.builders) for (const [name, b] of B.bufs) {
      h.update(name);
      for (const key of ['p', 'n', 'c', 'u', 'e']) h.update(Buffer.from(new Float32Array(b[key] || []).buffer));
      h.update(Buffer.from(new Uint32Array(b.i).buffer));
    }
    return h.digest('hex');
  };
  assert.deepEqual(one.info, two.info);
  let nan = 0, badNormals = 0, vertices = 0, maxOutside = 0, top = -Infinity, degenerate = 0;
  const counts = [], points = [], lamps = new Set(); let lampVertices = 0;
  for (const B of one.pend.builders) for (const [name, b] of B.bufs) {
    if (!b.i.length) continue;
    counts.push({ name, vertices: b.p.length / 3, tris: b.i.length / 3 });
    for (const arr of [b.p, b.n, b.c, b.u, b.e, b.i]) for (const v of arr || []) if (!Number.isFinite(v)) nan++;
    assert.equal(b.p.length, b.n.length); assert.equal(b.u.length, b.p.length / 3 * 2);
    assert.ok(b.i.every(i => Number.isInteger(i) && i >= 0 && i < b.p.length / 3));
    for (let j = 0; j < b.p.length; j += 3) {
      vertices++; const [x, y, z] = b.p.slice(j, j + 3), [lx, lz] = one.k.toLocal(x, z);
      points.push([lx, y - one.info.yTop, lz]); top = Math.max(top, y);
      if (Math.abs(Math.hypot(...b.n.slice(j, j + 3)) - 1) > .02) badNormals++;
      maxOutside = Math.max(maxOutside, distance(x, z, mod.DS_LM.site));
      if (b.e?.[j / 3 * 2] > 0) { lampVertices++; lamps.add((lx > 0 ? '+' : '-') + (lz > 0 ? '+' : '-')); }
    }
    for (let j = 0; j < b.i.length; j += 3) {
      const [a, c, d] = b.i.slice(j, j + 3).map(i => b.p.slice(i * 3, i * 3 + 3));
      const u = c.map((v, i) => v - a[i]), v = d.map((v, i) => v - a[i]);
      if (Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]) < 1e-8) degenerate++;
    }
  }
  // Check the actual mesh at every storey corner, not just returned dimensions.
  let y = 0;
  const storeyGeometry = heights.map((h, i) => {
    const half = (10 - .45 * i) / 2;
    const found = [-1, 1].every(sx => [-1, 1].every(sz => points.some(p =>
      Math.abs(p[0] - sx * half) < .005 && Math.abs(p[2] - sz * half) < .005 && Math.abs(p[1] - y) < .005)));
    y += h; return found;
  });
  const cornerGeometry = (w, d, z, y) => [-1, 1].every(sx => [-1, 1].every(sz => points.some(p => Math.abs(p[0] - sx * w / 2) < .005 && Math.abs(p[2] - z - sz * d / 2) < .005 && Math.abs(p[1] - y) < .005)));
  const platformGeometry = cornerGeometry(18, 18, 0, 0), hallGeometry = cornerGeometry(12, 8, one.info.hall.z, one.info.hall.y - one.info.yTop);
  const solids = one.pend.solids.map(s => ({ h: s.h, local: s.ring.map(p => one.k.toLocal(...p)) }));
  const platform = points.filter(p => Math.abs(p[0]) <= 9.001 && Math.abs(p[2]) <= 9.001);
  const shifted = build((x, z) => groundHeightNoDeck(x, z) + 8);
  const firstHash = hash(one), secondHash = hash(two), meshes = [];
  for (const B of one.pend.builders) B.flush({ add: mesh => meshes.push(mesh) }, 'm2l3');
  const facadeWash = meshes.some(m => m.geometry.attributes.lmNight?.array.some((v, i) => i % 3 === 1 && v > 0));
  assert.ok(meshes.every(m => m.geometry.attributes.lmNight?.count === m.geometry.attributes.position.count));
  return { tier: +process.env.HP_TIER, hash: firstHash, secondHash, counts, flushCalls: meshes.length, facadeWash, groundCalls: one.groundCalls,
    tris: counts.reduce((a, b) => a + b.tris, 0), calls: counts.length, nan, badNormals, vertices, degenerate,
    maxOutside, lampVertices, platformGeometry, hallGeometry, tipAboveTop: top - one.info.yTop, info: one.info, solids, storeyGeometry, lamps: [...lamps].sort(),
    skirt: Math.min(...platform.map(p => p[1])) + one.info.yTop,
    shift: shifted.info.yTop - one.info.yTop,
    footGround: groundHeightNoDeck(...one.k.toWorld(0, one.info.stair.footZ)),
    footMesh: points.filter(p => Math.abs(p[2] - one.info.stair.footZ) < .002).map(p => p[1] + one.info.yTop),
    nicheBacks: [0, 1, 2, 3].map(face => {
      const th = face * Math.PI / 2, c = Math.cos(th), s = Math.sin(th); let base = 0;
      return heights.map((h, i) => {
        const z = (10 - .45 * i) / 2 - (process.env.HP_TIER >= 2 ? .18 : -.006);
        const ok = points.some(p => Math.abs(p[0] * c - p[2] * s) < .61 && Math.abs(p[0] * s + p[2] * c - z) < .025 && p[1] > base + .45 && p[1] < base + 2.65);
        base += h; return ok;
      });
    }) };
}
const memo = new Map();
async function tierBuild(tier) {
  if (!memo.has(tier)) {
    const r = spawnSync(process.execPath, [FILE], { cwd: ROOT, env: { ...process.env, HP_TIER: String(tier), M2L3_PROBE: '1' },
      encoding: 'utf8', timeout: 120000, maxBuffer: 8 * 1024 * 1024 });
    assert.equal(r.status, 0, r.stderr || r.stdout);
    const line = r.stdout.split('\n').find(l => l.startsWith('M2L3_PROBE '));
    assert.ok(line, r.stdout); memo.set(tier, JSON.parse(line.slice(11)));
  }
  return memo.get(tier);
}
if (process.env.M2L3_PROBE) {
  console.log('M2L3_PROBE ' + JSON.stringify(await probe()));
} else {
  test('M2L3 finial tip is 37.14 m above the platform', async () => {
    const m = await import('../../js/lm/ds_tuonglong.js').catch(e => e.code === 'ERR_MODULE_NOT_FOUND' ? {} : Promise.reject(e));
    const h = m.DS_LM ? (await tierBuild(3)).tipAboveTop : NaN;
    assert.ok(Math.abs(h - 37.14) <= .3, 'M2L3 tower height ' + h);
  });
  test('all four tiers meet geometry, deterministic and collision contracts', async () => {
    const m = await import('../../js/lm/ds_tuonglong.js');
    const tiers = [];
    for (const t of [0, 1, 2, 3]) {
      const r = await tierBuild(t); tiers.push(r);
      assert.equal(r.tier, t); assert.ok(r.tris <= (t <= 1 ? 9000 : 27000));
      assert.ok(r.tris <= m.DS_LM.budget[t <= 1 ? 1 : 3]); assert.ok(r.calls <= 5);
      assert.equal(r.nan, 0); assert.ok(r.badNormals <= r.vertices * .001); assert.equal(r.degenerate, 0);
      assert.equal(r.solids.length, 3); assert.equal(r.hash, r.secondHash);
      assert.equal(r.flushCalls, r.calls); assert.equal(r.facadeWash, true);
      assert.ok(r.groundCalls < 800, 'build samples local foundations; it never searches the site');
      assert.ok(r.maxOutside <= 2); assert.ok(r.storeyGeometry.every(Boolean));
      assert.deepEqual(r.info.storeys.map(s => s.h), heights);
      r.info.storeys.forEach((s, i) => assert.ok(Math.abs(s.w - (10 - .45 * i)) <= .02));
      assert.equal(r.info.niches.length, 36); assert.ok(r.nicheBacks.flat().every(Boolean));
      assert.deepEqual(r.lamps, ['++', '+-', '-+', '--']); assert.equal(r.lampVertices, 80);
      assert.equal(r.platformGeometry, true); assert.equal(r.hallGeometry, true);
      assert.ok(r.info.niches.every(n => n.depth === (t >= 2 ? .18 : 0)));
      assert.ok(Math.abs(r.solids[0].h - r.info.yTop + r.info.platform.lo) < 1e-8);
      assert.equal(r.solids[1].h, 37.14); assert.equal(r.solids[2].h, 7);
      assert.ok(Math.abs(r.info.hall.w - 12) < .1 && Math.abs(r.info.hall.d - 8) < .1);
      assert.equal(r.info.hall.family, 'chua'); assert.equal(r.info.face, m.PLACE.face);
      const dims = s => [0, 1].map(i => Math.max(...s.local.map(p => p[i])) - Math.min(...s.local.map(p => p[i])));
      dims(r.solids[0]).forEach(d => assert.ok(Math.abs(d - 18) < .05));
      dims(r.solids[2]).forEach((d, i) => assert.ok(Math.abs(d - [12, 8][i]) < .1));
      assert.ok(r.skirt <= r.info.platform.edgeMin - .3);
      assert.ok(Math.abs(r.info.stair.footY - r.footGround) <= .2);
      assert.ok(r.footMesh.some(y => Math.abs(y - r.footGround) <= .2));
      assert.ok(r.info.stair.rise <= .17 && r.info.stair.rise > 0);
      assert.ok(Math.abs(r.shift - 8) < 1e-7, 'live hill datum, no clamped base');
      const fixture = JSON.parse(read('tests/lm/fixtures/m2l3/tier' + t + '.json'));
      assert.deepEqual({ hash: r.hash, tris: r.tris, calls: r.calls, counts: r.counts }, fixture);
    }
    assert.ok(tiers[2].tris <= tiers[3].tris); assert.ok(tiers[1].tris <= tiers[2].tris);
  });
  test('terrain placement, independent OBB and highest feasible plateau', async () => {
    const m = await import('../../js/lm/ds_tuonglong.js');
    const { groundHeightNoDeck: ground } = await import('../../js/terrain.js');
    const { obbOf } = await import('../../js/lm/index.js');
    const place = m.derivePlacement(ground), o = obbOf(m.DS_LM.site);
    assert.deepEqual(Object.keys(place).sort(), ['face', 'hi', 'lo', 'mean', 'th', 'x', 'z']);
    for (const key of ['x', 'z', 'th', 'lo', 'hi', 'mean']) assert.ok(Math.abs(place[key] - m.PLACE[key]) < (key === 'th' ? .001 : .5), key);
    assert.equal(place.face, m.PLACE.face); assert.ok(place.hi - place.lo <= 2.5);
    const angle = Math.atan2(-o.uz, o.ux);
    assert.ok(Math.abs(Math.sin((place.th - angle) * 2)) < 1e-7);
    const at = (x, z) => [place.x + x * Math.cos(place.th) + z * Math.sin(place.th), place.z - x * Math.sin(place.th) + z * Math.cos(place.th)];
    const samples = [];
    for (let x = -9; x <= 9; x++) for (let z = -9; z <= 9; z++) samples.push(ground(...at(x, z)));
    assert.ok(Math.abs(Math.min(...samples) - place.lo) < 1e-7); assert.ok(Math.abs(Math.max(...samples) - place.hi) < 1e-7);
    assert.ok(Math.abs(samples.reduce((a, b) => a + b) / samples.length - place.mean) < 1e-7);
    for (let t = -10; t <= 10; t++) for (const p of [[t, -10], [t, 10], [-10, t], [10, t]]) assert.ok(inside(...at(...p), m.DS_LM.site));
    const r = await tierBuild(3), hallZ = r.info.hall.z;
    assert.ok(hallZ - 4 - 9 >= Math.max(6, r.info.stair.run + 3) - .02);
    for (const x of [-7, 7]) for (const z of [hallZ - 5, hallZ + 5]) assert.ok(inside(...at(x, z), m.DS_LM.site));
    assert.ok(inside(...at(0, r.info.stair.footZ), m.DS_LM.site));
    assert.throws(() => m.derivePlacement(ground, [[0, 0], [1, 0], [1, 1], [0, 1]]), /feasible/i);
    const flat = m.derivePlacement(() => 10);
    assert.ok(Math.hypot(flat.x - 9206, flat.z - 15833) < 2, 'flat tie goes to site centre');
    assert.equal(flat.face, 0, 'flat entrance uses sea-facing feasible face');
  });
  test('sheet authority, frozen metadata and exact opt-in', async () => {
    const m = await import('../../js/lm/ds_tuonglong.js'), d = m.DS_LM;
    const sheet = findSheet(JSON.parse(read('docs/v2/design/D9/data/landmarks.json')));
    assert.equal(d.name, 'ds_tuonglong'); assert.equal(d.file, 'ds_tuonglong.js'); assert.equal(d.key, 'tuonglong'); assert.equal(d.flag, 'doson');
    assert.deepEqual(d.site, sheet.footprintPolygon); assert.deepEqual(d.pos, sheet.pos); assert.equal(d.heightM, sheet.look.height);
    assert.deepEqual(d.budget, { 3: sheet.budget.T3, 1: sheet.budget.T1, calls: sheet.budget.calls });
    assert.equal(d.place, m.PLACE);
    for (const x of [d, d.site, ...d.site, d.pos, d.budget, m.PLACE]) assert.ok(Object.isFrozen(x));
    for (const q of ['', '?doson=0', '?doson=true']) assert.equal(m.dsRegistration(q), null);
    assert.equal(m.dsRegistration('?doson=1'), d);
    const r = spawnSync(process.execPath, ['--input-type=module', '-e', "await import('./tests/net/register.mjs');document.createElement=()=>{throw Error('import effect')};await import('./js/lm/ds_tuonglong.js');"], { cwd: ROOT, encoding: 'utf8', timeout: 30000 });
    assert.equal(r.status, 0, r.stderr);
  });
  test('flag off stays outside all runtime registries and static import closure', async () => {
    const r = await import('../../js/lm/registry.js'), { TARGETS } = await import('../../js/lm/index.js');
    for (const x of [r.LM_MODULES, r.LM_BUDGETS, r.LM_REPLACES, TARGETS]) assert.ok(!Object.hasOwn(x, 'ds_tuonglong'));
    assert.ok(!r.LM_OPT_IN.includes('ds_tuonglong')); assert.ok(!r.lmActiveList().some(x => x[0] === 'ds_tuonglong'));
    const files = execFileSync('git', ['ls-files', 'js', 'index.html', 'tools/pages_manifest.json'], { cwd: ROOT, encoding: 'utf8', timeout: 30000 }).trim().split('\n');
    for (const f of files) if (f !== 'js/lm/ds_tuonglong.js') assert.ok(!read(f).includes('ds_tuonglong'), f);
    // Trace local static ESM and HTML module entry points. Dynamic imports never
    // activate this module because the registries above do not list it.
    const seen = new Set();
    const visit = f => {
      if (seen.has(f) || !fs.existsSync(path.join(ROOT, f))) return; seen.add(f);
      const s = read(f); assert.notEqual(f, 'js/lm/ds_tuonglong.js');
      for (const match of s.matchAll(/(?:import|export)\s+(?:[^'";]*?\s+from\s*)?['"]([^'"]+)['"]/g)) if (match[1].startsWith('.')) visit(path.posix.normalize(path.posix.join(path.posix.dirname(f), match[1])));
      if (f.endsWith('.html')) for (const match of s.matchAll(/<script[^>]+src=['"]([^'"]+)['"]/g)) visit(match[1].replace(/^\.\//, ''));
    }; visit('index.html'); assert.ok(seen.size > 5);
  });
  test('builder source has only approved static dependencies and no disallowed operations', () => {
    const s = read('js/lm/ds_tuonglong.js');
    assert.deepEqual([...s.matchAll(/^import\s+.*?from\s+['"]([^'"]+)['"]/gm)].map(m => m[1]).sort(), ['./kit.js', 'three']);
    assert.ok(!/[\u00c0-\u024f\u1e00-\u1eff]/u.test(s), 'ASCII source has no Vietnamese literal');
    for (const pattern of [/fillText/, /strokeText/, /Math\.random/, /\bDate\b/, /setTimeout|setInterval|requestAnimationFrame/, /\bfetch\s*\(/, /\bimport\s*\(/, /BRAND_WATCH/, /Google|Street View|audit\//i]) assert.ok(!pattern.test(s), pattern.source);
  });
}
