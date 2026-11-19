await import('./net/register.mjs');
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
const T = await import('../js/terrain.js');
const LB = await import('../js/lakebank.js');
const hb = LB.hardBankTextures();
const cut = (x, y, z) => LB.hardBankCuts(hb.banks, x, y, z) || !!(hb.rivers && LB.riverBankCuts(hb.rivers, x, y, z));

for (const wi of [0, 1, 16, 17]) test(`RIVERBANK1 ${T.WATER_ALL[wi].n} #${wi}: no slab beyond the 1.2 m bank slope`, t => {
    const bank = T.WATER_ALL[wi];
    let samples = 0, remaining = 0;
    for (let i = 0; i < bank.pts.length; i++) {
      const a = bank.pts[i], b = bank.pts[(i + 1) % bank.pts.length], dx = b[0] - a[0], dz = b[1] - a[1], len = Math.hypot(dx, dz);
      for (let s = 0.25; s < len; s += 2) for (const depth of [-4, -2, -1.21, 1.21, 2, 4]) {
        const x = a[0] + dx * s / len - dz * depth / len, z = a[1] + dz * s / len + dx * depth / len;
        if (Math.hypot(x, z) >= (wi === 1 ? T.R_POLY : T.R_POLY_END) || LB.hardBankSD(bank, x, z) > -1.2) continue;
        if ((wi === 0 || wi === 16) && Math.hypot(x, z) > T.R_POLY)
          assert.ok(T.groundHeightNoDeck(x, z) < 0, 'extended bank already has underwater navigation terrain');
        samples++;
        if (!cut(x, 2.012, z)) remaining++;
      }
    }
    t.diagnostic(JSON.stringify({ water: wi, samples, remaining }));
    assert.ok(samples > 1000, bank.n + ': full shoreline sampled');
    assert.equal(remaining, 0, bank.n + ': exposed slab samples');
});

test('RIVERBANK1 indexed Float32 segments preserve dry land, holes and cell boundaries', () => {
  assert.ok(hb.rivers, 'river bank index missing');
  let checked = 0;
  for (const bank of LB.RIVER_BANKS) {
    const index = LB.makeRiverBankIndex([bank]);
    const check = (x, z) => {
      if (Math.hypot(x, z) > bank.radius - 0.01) return;
      const exact = Math.max(-LB.RB_MARGIN, Math.min(LB.RB_MARGIN, LB.hardBankSD(bank, x, z)));
      assert.ok(Math.abs(LB.riverBankDistance(index, x, z) - exact) < 0.002, `${bank.name}: distance at ${x},${z}`);
      if (exact >= -0.9) assert.equal(LB.riverBankCuts(index, x, 2, z), false, 'design slope/dry land survives');
      assert.equal(LB.riverBankCuts(index, x, -0.01, z), false, 'underwater terrain survives');
      checked++;
    };
    for (let e = 0; e < bank.pts.length; e++) {
      const a = bank.pts[e], b = bank.pts[(e + 1) % bank.pts.length];
      for (let s = 0; s < 1; s += 0.13) {
        const x = a[0] + (b[0] - a[0]) * s, z = a[1] + (b[1] - a[1]) * s;
        for (const d of [-1.3, -0.5, 0, 0.5, 1.3]) check(x + d, z - d);
        for (const d of [-0.0001, 0, 0.0001]) {
          check(Math.round(x / LB.RB_CELL) * LB.RB_CELL + d, z);
          check(x, Math.round(z / LB.RB_CELL) * LB.RB_CELL + d);
        }
      }
    }
  }
  assert.ok(checked > 8000, checked + ' exact/seam probes');
  const island = { name: 'hole fixture', pts: [[-90,-90],[90,-90],[90,90],[-90,90]], holes: [[[-20,-20],[-20,20],[20,20],[20,-20]]] };
  const index = LB.makeRiverBankIndex([island]);
  assert.equal(LB.riverBankCuts(index, 0, 2, 0), false, 'island remains dry');
  assert.equal(LB.riverBankCuts(index, 30, 2, 0), true, 'water around island is uncovered');
  assert.equal(T.waterLevelAt(-447.1, -73.9), 1.1);
  assert.equal(LB.riverBankCuts(hb.rivers, -447.1, 1.05, -73.9), false, 'raised Tam Bac submerged ground survives');
  assert.equal(LB.riverBankCuts(hb.rivers, -447.1, 1.2, -73.9), true, 'above the raised waterline is cut');
  for (const [x, z] of [[-1142.09, -1420.21], [-1229.4, -1255.77]]) {
    assert.ok(T.groundHeightNoDeck(x, z) < 0, 'north Ha Ly already has underwater navigation terrain');
    assert.equal(LB.riverBankCuts(hb.rivers, x, 2.012, z), true, 'whole Ha Ly river survives the core radius boundary');
  }
});

test('RIVERBANK1 lake atlas stays byte-identical; one extra bounded WebGL2 sampler and no geometry', () => {
  assert.equal(createHash('sha256').update(hb.tex.image.data).digest('hex'), '7c09fe3c99a7c35e51ce581843d182c879fd04479467e5e2383c3a108a0f6279', 'LAKEBANK1 pinned base 0b2e05d atlas');
  assert.ok(hb.rivers, 'river bank index missing');
  let preserved = 0;
  for (const bank of LB.HARD_BANKS) for (let e = 0; e < bank.pts.length; e++) {
    const a = bank.pts[e], b = bank.pts[(e + 1) % bank.pts.length], dx = b[0] - a[0], dz = b[1] - a[1], len = Math.hypot(dx, dz);
    for (let s = 0.25; s < len; s += 2) for (const depth of [-4, -1.2, -0.6, 0, 0.6, 1.2, 4]) {
      const x = a[0] + dx * s / len - dz * depth / len, z = a[1] + dz * s / len + dx * depth / len;
      const prior = LB.hardBankCuts(hb.banks, x, 2.012, z);
      assert.equal(cut(x, 2.012, z), prior, `${bank.name}: existing lake shore result`);
      preserved++;
    }
  }
  assert.equal(preserved, 19663, 'every existing lake bank and both sides of its edge');
  assert.ok(hb.rivers.bytes <= 2 * 1024 * 1024, 'phone added memory limit');
  assert.ok(hb.rivers.fields.every(f => f.maxEdges <= 16), 'bounded per-fragment work');
  const glsl = LB.hardBankGLSL(hb);
  assert.equal((glsl.match(/uniform(?: highp)? sampler2D/g) || []).length, 2, 'lake plus river');
  assert.match(glsl, /texelFetch\(tRiverBank/);
  assert.match(glsl, /riverBankCut\(w\);/);
  const water = readFileSync(new URL('../js/water.js', import.meta.url), 'utf8');
  assert.match(water, /shader\.uniforms\.tRiverBank = \{ value: hb\.rivers\.tex \}/, 'every ground material gets the lookup');
});
