await import('../net/register.mjs');
const { default: test } = await import('node:test');
const { default: assert } = await import('node:assert/strict');
const { spawnSync } = await import('node:child_process');
const { fileURLToPath } = await import('node:url');
const { readBaseline } = await import('./cifix93_baseline.mjs');

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const SELF = fileURLToPath(import.meta.url);
const FILES = ['js/lm/nhnn.js', 'js/lm/nhahat.js'];

function pointDistance(P, A, B) {
  const x = B[0] - A[0], y = B[1] - A[1], length2 = x * x + y * y;
  const t = length2 ? Math.max(0, Math.min(1, ((P[0] - A[0]) * x + (P[1] - A[1]) * y) / length2)) : 0;
  return Math.hypot(P[0] - A[0] - x * t, P[1] - A[1] - y * t);
}

async function probe() {
  const tier = +process.env.HP_TIER;
  const measurement = spawnSync(process.execPath,
    ['--import', './tests/net/register.mjs', 'tests/nx142_lm_budget.test.mjs', '--measure'],
    { cwd: ROOT, env: process.env, encoding: 'utf8', timeout: 120000, maxBuffer: 8 << 20 });
  const line = measurement.stdout.split('\n').find(s => s.startsWith('NX142_CPU '));
  assert.ok(line, measurement.stdout + measurement.stderr);
  const inventory = JSON.parse(line.slice('NX142_CPU '.length));
  const { LM_TOTAL_BUDGETS } = await import('../../js/lm/registry.js');
  assert.deepEqual(LM_TOTAL_BUDGETS, { 3: 340000, 1: 142000 });
  const raw = Object.values(inventory.modules).reduce((sum, m) => sum + m.tris, 0);
  const total = raw + inventory.flames;
  assert.ok(total <= LM_TOTAL_BUDGETS[tier], `T${tier} all-opt-in modules + installed school flames: ${total} > ${LM_TOTAL_BUDGETS[tier]}`);
  assert.equal(measurement.status, 0, measurement.stdout + measurement.stderr);
  console.log('CIFIX93_LEDGER ' + JSON.stringify({ tier, raw, flames: inventory.flames, total, headroom: LM_TOTAL_BUDGETS[tier] - total }));

  const { makeCtx, TARGETS } = await import('../../js/lm/index.js');
  const { initKit } = await import('../../js/lm/kit.js');
  const { groundHeightNoDeck } = await import('../../js/terrain.js');
  function capture(name, mod, emitLathe) {
    const world = { lmMasses: [], facadeMats: [], roadNet: null }; initKit(world);
    const { k, pend } = makeCtx(name, TARGETS[name], { world, LAND_H: 2, groundHeightNoDeck }, null);
    const builder = k.builder, profiles = [];
    k.builder = (...args) => {
      const B = builder(...args), lathe = B.lathe;
      B.lathe = function (x, z, profile, n, options) {
        profiles.push(structuredClone({ x, z, profile, n, options, matrix: this.M, material: this.mk, color: this.c }));
        return emitLathe ? lathe.call(this, x, z, profile, n, options) : this;
      };
      return B;
    };
    const info = mod.build(k);
    const buffers = pend.builders.map(B => [...B.bufs].map(([key, b]) => [key,
      Object.fromEntries(['p', 'n', 'c', 'u', 'i'].map(k => [k, b[k]]))]));
    const tris = pend.builders.reduce((sum, B) => sum + [...B.bufs.values()].reduce((n, b) => n + b.i.length / 3, 0), 0);
    return { profiles, buffers, tris, info, plan: { solids: pend.solids, colliders: pend.colliders, plants: pend.plants } };
  }
  for (const file of FILES) {
    const original = readBaseline(file);
    const url = new URL('../../' + file, import.meta.url);
    const source = original.replace(/from\s+(['"])(\.[^'"]+)\1/g, (_, q, p) => 'from ' + q + new URL(p, url).href + q);
    const oldModule = (await import('data:text/javascript;base64,' + Buffer.from(source).toString('base64'))).default;
    const newModule = (await import(url.href)).default, name = file.split('/').at(-1).slice(0, -3);
    const before = capture(name, oldModule, false), after = capture(name, newModule, false);
    assert.deepEqual(after.buffers, before.buffers, name + ' all non-lathe geometry/normal/color/UV/index bytes');
    assert.deepEqual(after.plan, before.plan, name + ' collision and planting plans');
    // CENTRALSTRIP K7 publishes existing facade dimensions; the geometry and
    // every pre-existing metadata field remain covered by exact comparisons.
    const expectedInfo = name === 'nhahat'
      ? { ...before.info, frontage: 29, columnHeight: 12.3 - 3.6, columns: 4 }
      : before.info;
    // LMSIGN1 Part B mandates public entrance anchors; all older fields stay exact.
    const entrance = name === 'nhahat' ? {point:[0.3220799805328052,25.099974608011195],normal:[0.002299997972167203,0.999997355001166],approachClearance:3.1800000000000006} : {point:[-244.04515441564934,-604.9399249555536],normal:[-0.3162277660168383,0.9486832980505137]};
    assert.deepEqual(after.info, {...expectedInfo, entrance}, name + ' public dimensions and metadata');
    assert.equal(after.profiles.length, before.profiles.length, name + ' retains every lathe');
    let removed = 0, maxDeviation = 0;
    const tolerance = tier === 3 ? .03 : .05;
    for (let i = 0; i < before.profiles.length; i++) {
      const { profile: oldProfile, ...oldRest } = before.profiles[i];
      const { profile: newProfile, ...newRest } = after.profiles[i];
      assert.deepEqual(newRest, oldRest, name + ' keeps placement, radial tessellation, material and caps');
      assert.deepEqual(newProfile[0], oldProfile[0]); assert.deepEqual(newProfile.at(-1), oldProfile.at(-1));
      for (const axis of [0, 1]) for (const extrema of [Math.min, Math.max]) {
        assert.equal(extrema(...newProfile.map(p => p[axis])), extrema(...oldProfile.map(p => p[axis])), name + ' exact radius/height extrema');
      }
      // Each retained edge spans an ordered run of the old profile. Distance
      // to that segment is convex on every old edge, so checking every old
      // vertex bounds the entire surface, not just a few rendered samples.
      let at = 0;
      for (let j = 1; j < newProfile.length; j++) {
        const end = oldProfile.findIndex((p, index) => index > at && p[0] === newProfile[j][0] && p[1] === newProfile[j][1]);
        assert.ok(end > at, name + ' ordered original vertices');
        for (let k = at; k <= end; k++) {
          const distance = pointDistance(oldProfile[k], newProfile[j - 1], newProfile[j]);
          maxDeviation = Math.max(maxDeviation, distance);
          assert.ok(distance <= tolerance + 1e-9, `${name} profile ${i}: ${distance} exceeds ${tolerance} m`);
        }
        at = end;
      }
      assert.equal(at, oldProfile.length - 1);
      removed += (oldProfile.length - newProfile.length) * 2 * oldRest.n;
    }
    assert.ok(removed > 0, name + ' must actually release triangle capacity');
    const fullBefore = capture(name, oldModule, true), fullAfter = capture(name, newModule, true);
    assert.equal(fullBefore.tris - fullAfter.tris, removed, name + ' actual emitted triangle saving');
    assert.equal(fullAfter.tris, inventory.modules[name].tris, name + ' matches the complete NX142 inventory');
    console.log('CIFIX93_PROFILE ' + JSON.stringify({ tier, name, before: fullBefore.tris, after: fullAfter.tris, removed, maxDeviation, tolerance }));
  }
}

if (process.argv.includes('--probe')) await probe();
else for (const tier of [3, 1]) test(`CIFIX93 T${tier}: all-opt-in ledger and bounded profiles retain the existing landmarks`, () => {
  const r = spawnSync(process.execPath, [SELF, '--probe'], { cwd: ROOT, env: { ...process.env, HP_TIER: String(tier) },
    encoding: 'utf8', timeout: 180000, maxBuffer: 16 << 20 });
  assert.equal(r.status, 0, r.stdout + r.stderr);
  process.stdout.write(r.stdout);
});
