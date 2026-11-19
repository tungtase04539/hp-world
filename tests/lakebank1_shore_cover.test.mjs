// LAKEBANK1 (19/11/2026) — luật "không lộ đất giữa mặt nước và mép kè" ở bờ hồ Tam Bạc (cảnh trailer: nêm đất cam ở góc đông
// (−383,8; 218,5) dưới lan can). Đỏ trên base cdfe06600 (không có js/lakebank.js, tường kè dừng ở LAND_H − 0,05), xanh trên nhánh.
await import('./net/register.mjs');
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const T = await import('../js/terrain.js');
const P = await import('../js/paving.js');
let LB = null;
try { LB = await import('../js/lakebank.js'); } catch { LB = null; }
const { LAKE_POLY, lakeSD, groundHeightNoDeck } = T;
const DIN = -0.6;   // world.js buildLakeRibbon(LAKE_POLY, { dIn: -0.6 })

// Bản sao lưới ground_lake của world.js (FINE_BOXES[0], bước 5 m, nắn đỉnh về mép/chân kè, y = groundHeightNoDeck + 0,05).
function lakeGroundTriangles() {
  const [X1, X2, Z1, Z2] = [-1330, -65, -75, 530], STEP = 5, nx = (X2 - X1) / STEP, nz = (Z2 - Z1) / STEP, V = [];
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
    let x = X1 + i * STEP, z = Z1 + j * STEP, bd = 1e9, bpx = 0, bpz = 0;
    for (let e = 0, k = LAKE_POLY.length - 1; e < LAKE_POLY.length; k = e++) {
      const [x1, z1] = LAKE_POLY[k], [x2, z2] = LAKE_POLY[e], dx = x2 - x1, dz = z2 - z1;
      const t = Math.max(0, Math.min(1, ((x - x1) * dx + (z - z1) * dz) / (dx * dx + dz * dz)));
      const px = x1 + dx * t, pz = z1 + dz * t, d = Math.hypot(x - px, z - pz);
      if (d < bd) { bd = d; bpx = px; bpz = pz; }
    }
    if (bd > 0.01 && bd < 11) {
      const sd = lakeSD(x, z), target = Math.abs(sd) < 3.6 ? 0 : sd < -3.6 && sd > -9.6 ? 2.1 : -1;
      if (target >= 0) { const s = target / bd; x = bpx + (x - bpx) * s; z = bpz + (z - bpz) * s; }
    }
    V.push([x, groundHeightNoDeck(x, z) + 0.05, z]);
  }
  const tris = [];
  for (let iy = 0; iy < nz; iy++) for (let ix = 0; ix < nx; ix++) {
    const a = ix + (nx + 1) * iy, b = a + nx + 1, c = b + 1, d = a + 1;
    tris.push([V[a], V[b], V[d]], [V[b], V[c], V[d]]);
  }
  return tris;
}
// Mẫu đất lộ: phía nước của mặt đứng kè quá 5 cm, cao hơn mặt nước 2 cm, và luật cắt (nếu có) không cắt.
function exposedSpots(cut) {
  const spots = [];
  for (const P3 of lakeGroundTriangles()) {
    const cx = (P3[0][0] + P3[1][0] + P3[2][0]) / 3, cz = (P3[0][2] + P3[1][2] + P3[2][2]) / 3;
    if (Math.abs(lakeSD(cx, cz)) > 12) continue;
    const N = 10;
    for (let u = 0; u <= N; u++) for (let v = 0; u + v <= N; v++) {
      const w = N - u - v, q = k => (P3[0][k] * u + P3[1][k] * v + P3[2][k] * w) / N, x = q(0), y = q(1), z = q(2);
      if (y <= 0.02) continue;
      const sd = lakeSD(x, z);
      if (sd < DIN - 0.05 && !cut(x, y, z)) spots.push({ x, z, sd, y });
    }
  }
  return spots;
}

test('LAKEBANK1 base defect is real: raw lake ground pokes 3.4 m into the water at the east corner', () => {
  const raw = exposedSpots(() => false), worst = Math.min(...raw.map(s => s.sd));
  assert.ok(raw.length > 1000 && worst < -3, `raw exposed ${raw.length}, worst ${worst}`);
  assert.ok(raw.some(s => Math.hypot(s.x + 383.8, s.z - 218.5) < 6 && s.sd < -2.5 && s.y > 1), 'trailer wedge (−383.8, 218.5)');
});

test('LAKEBANK1 Tam Bạc: no terrain above water beyond the embankment face, anywhere on the shoreline', () => {
  assert.ok(LB, 'js/lakebank.js missing');
  const banks = LB.HARD_BANKS.map(bank => ({ bank, field: LB.makeHardBankField(bank) }));
  const tb = banks.find(b => b.bank.pts === LAKE_POLY);
  assert.ok(tb, 'Tam Bạc is a hard bank');
  assert.equal(tb.bank.dIn, DIN);
  assert.equal(tb.bank.level, 0, 'Tam Bạc lake water plane y 0');
  const left = exposedSpots((x, y, z) => LB.hardBankCuts(banks, x, y, z));
  const worst = left.length ? Math.min(...left.map(s => s.sd)) : 0;
  assert.ok(left.length === 0, `exposed after cut: ${left.length}, worst ${worst.toFixed(2)} at ${left[0] && left[0].x.toFixed(1)},${left[0] && left[0].z.toFixed(1)}`);
  // GPU field ≡ exact distance within 15 cm (bilinear along the medial ridge of the narrow tips) wherever the cut decides (|sd| < 3 m), and dry promenade (sd > 0) is never cut.
  for (let k = 0; k < 4000; k++) {
    const e = k % (LAKE_POLY.length), [ax, az] = LAKE_POLY[e], [bx, bz] = LAKE_POLY[(e + 1) % LAKE_POLY.length], t = (k * 0.618) % 1;
    for (const off of [-2.5, -1, -0.65, -0.3, 0.2, 1, 3]) {
      const dx = bx - ax, dz = bz - az, L = Math.hypot(dx, dz) || 1, x0 = ax + dx * t, z0 = az + dz * t;
      const x = x0 - dz / L * off * (lakeSD(x0 - dz / L, z0 + dx / L) > 0 ? -1 : 1), z = z0 + dx / L * off * (lakeSD(x0 - dz / L, z0 + dx / L) > 0 ? -1 : 1);
      const ex = lakeSD(x, z);
      if (Math.abs(ex) < 3) assert.ok(Math.abs(LB.hardBankFieldSD(tb.field, x, z) - ex) < 0.15, `field error at ${x},${z}`);
      if (ex > 0) assert.equal(LB.hardBankCuts(banks, x, 2.2, z), false, `dry promenade cut at ${x},${z}`);
    }
  }
});

test('LAKEBANK1 embankment face reaches below the water line along the whole Tam Bạc ribbon (no extra triangles)', () => {
  const deps = { lakeSD, groundHeightNoDeck, LAND_H: 2, y: 2.27, yBot: 1.95, dIn: DIN, kerb: P.LAKE_KERB,
    surfaceAt: () => 0, capAt: () => 10, roadDist: () => 100 };
  const R = P.buildLakeRibbon(LAKE_POLY, deps), pos = R.geo.position;
  let oldFoot = 0, foot = 0;
  for (let i = 0; i < pos.length; i += 3) {
    if (lakeSD(pos[i], pos[i + 2]) > -0.4) continue;   // water-side (inner) edge of the ribbon
    if (pos[i + 1] > 1.9 && pos[i + 1] < 2.0) oldFoot++;
    if (pos[i + 1] < -0.2) foot++;
  }
  assert.ok(oldFoot === 0 && foot > 500, `inner face foot: ${foot} below water, ${oldFoot} still at LAND_H - 0.05`);
  const old = P.ribbonGeometry(R.F, DIN, R.dOut, { y: 2.27, yBot: 1.95, layer: 9, kerbBand: R.kerbBand, outerFaceLayer: 9, outerFaceFlag: 0 });
  assert.equal(R.geo.tris, old.tris, 'same triangle count');
});

test('LAKEBANK1 wiring: every ground mesh gets the cut; world.js ribbon dIn matches HARD_BANKS', () => {
  const water = readFileSync(new URL('../js/water.js', import.meta.url), 'utf8');
  assert.match(water, /^import \{ hardBankTextures, hardBankGLSL \} from '\.\/lakebank\.js';\r?$/m);
  assert.match(water, /hardBankCut\(vec3\(vWlakeXZ\.x, vHardBankY, vWlakeXZ\.y\)\);\s*\n\s*float wlakeD = wlakeSD/);
  const world = readFileSync(new URL('../js/world.js', import.meta.url), 'utf8');
  assert.match(world, /buildLakeRibbon\(LAKE_POLY, \{[^}]*dIn: -0\.6,/);
  const plans = readFileSync(new URL('../js/gfx/street_qa/plans.js', import.meta.url), 'utf8');
  assert.match(plans, /"js\/lakebank\.js"/);
});

// Đợt 2 (chủ dự án 19/11 14:27 "kiểm cùng lỗi ở các hồ khác"): quét tools/qa/lakebank_sweep.mjs trên lưới đang dựng tìm thấy nêm
// đất 2,5–4 m trong lòng hồ Sen, Bán Nguyệt, Tiên Nga, Tiên Dung, bể bơi Việt Tiệp, 2 kênh và ao #19. Luật cho mọi mặt nước
// polygon nhỏ không phải WLAKE/sông: cắt đất trên mặt nước khi sd < −0,95 (ngoài đường mặt nước thiết kế −0,86).
test('LAKEBANK1 small water bodies: every non-WLAKE, non-river polygon in the city is a hard bank cut just beyond its design waterline', () => {
  assert.ok(LB, 'js/lakebank.js missing');
  const names = LB.HARD_BANKS.map(b => b.name);
  for (const n of ['Hồ Tam Bạc', 'Hồ Sen#4', 'Hồ Bán Nguyệt#7', 'Hồ Tiên Nga#11', 'bể bơi Việt Tiệp#12', 'Kênh#2', 'Kênh#3'])
    assert.ok(names.includes(n), n + ' covered; got ' + names.join(', '));
  assert.ok(!names.some(n => /^Sông|An Biên|Quần Ngựa|Lâm Tường|Ông Báo/i.test(n)), 'rivers and WLAKE lakes keep their own banks');
  // design OSM taluy reaches the water plane at sd −0.86: the cut must start beyond it, never on the dry/design bank
  const HB_CLAMP = LB.HB_RANGE - 0.1;
  const hDesign = sd => -3 + 4.7 * (t => t * t * (3 - 2 * t))(Math.max(0, Math.min(1, (sd + 2) / 2)));
  for (const b of LB.HARD_BANKS.filter(b => b.name !== 'Hồ Tam Bạc')) {
    assert.ok(b.dIn < -0.86 && hDesign(b.dIn) < 0, b.name + ' cut beyond the design waterline');
    assert.equal(b.level, 0, b.name);
  }
  // one R8 atlas texture (one sampler), small enough for phones
  const hb = LB.hardBankTextures();
  assert.ok(hb.W <= 2048 && hb.H <= 2048 && hb.bytes < 1.5e6, `atlas ${hb.W}×${hb.H} ${hb.bytes}`);
  for (const { bank, field } of hb.banks) {
    for (let k = 0; k < 300; k++) {
      const p = bank.pts[k % bank.pts.length], q = bank.pts[(k + 1) % bank.pts.length], t = (k * 0.618) % 1;
      const x = p[0] + (q[0] - p[0]) * t, z = p[1] + (q[1] - p[1]) * t;
      for (const [dx, dz] of [[0.7, 0], [-0.7, 0], [0, 0.7], [0, -0.7], [1.6, 1.6], [-1.6, -1.6]]) {
        // bilinear 1 m field: exact on straight shores, ≤ ~0.5 m off at sharp OSM tips — check both directions with that margin
        const ex = LB.hardBankSD(bank, x + dx, z + dz), tol = field.step * 0.5 + 0.05, cut = LB.hardBankCuts([{ bank, field }], x + dx, 1.5, z + dz);
        if (ex > bank.dIn + tol) assert.equal(cut, false, `${bank.name} cut inside design bank at ${x + dx},${z + dz} (sd ${ex.toFixed(2)})`);
        if (ex < bank.dIn - tol && ex > -HB_CLAMP) assert.equal(cut, true, `${bank.name} wedge kept at ${x + dx},${z + dz} (sd ${ex.toFixed(2)})`);
      }
    }
  }
  // atlas texel == per-field texel (packing does not shift or bleed)
  const d = hb.tex.image.data;
  for (const { field: f, row, col } of hb.banks) for (const [i, j] of [[0, 0], [f.nx - 1, f.nz - 1], [f.nx >> 1, f.nz >> 1]])
    assert.equal(d[(row + j) * hb.W + col + i], f.data[j * f.nx + i]);
});
