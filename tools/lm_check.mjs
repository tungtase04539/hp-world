// tools/lm_check.mjs — KIỂM NHANH builder địa danh tự dựng (js/lm/) KHÔNG cần trình duyệt/GPU (LMPROC 22/10/2026).
// Dựng từng module trong node (ngữ cảnh giống world.js: terrain thật, LM_POLY thật; roadNet = null) rồi đo:
//   tam giác theo material, ước draw call (số material lõi + band 'near'), NaN/pháp tuyến hỏng/tam giác suy biến, hộp bao,
//   đỉnh nằm XA footprint (> --margin m, mặc định 15), số vòng va chạm — và đối chiếu NGÂN SÁCH (≤ 6 call; ≤ 60 k tam giác
//   TIER 3 / ≤ 20 k TIER 1).
// Dùng: node --import ./tests/net/register.mjs tools/lm_check.mjs [tên… | _dummy | _dummy:<tên> | _dummy2:<tên>] [--both] [--margin 15] [--json out.json]
//       (không tên = mọi dòng LM_MODULES khác null; --both = chạy TIER 3 và TIER 1 — env HP_TIER cho tiến trình con)
// Thoát mã 1 nếu vượt ngân sách / có NaN / lỗi dựng.
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import fs from 'node:fs';
const A = process.argv.slice(2);
const flag = (k) => A.includes('--' + k);
const opt = (k, d) => { const i = A.indexOf('--' + k); return i >= 0 ? A[i + 1] : d; };
if (flag('both')) {
  let bad = 0;
  for (const t of ['3', '1']) {
    const r = spawnSync(process.execPath, [...process.execArgv, fileURLToPath(import.meta.url), ...A.filter((x) => x !== '--both')], { env: { ...process.env, HP_TIER: t }, stdio: 'inherit' });
    bad |= r.status;
  }
  process.exit(bad ? 1 : 0);
}
const { LM_MODULES, TARGETS, makeCtx } = await import('../js/lm/index.js');
const terrain = await import('../js/terrain.js');
const TIER = +(process.env.HP_TIER || 3);
const MAXT = TIER <= 1 ? 20000 : 60000, MAXC = 6, MARGIN = +opt('margin', 15);
const skipV = new Set(['--margin', '--json']);
const names = A.filter((x, i) => !x.startsWith('--') && !skipV.has(A[i - 1]));
const dummyAt = new Set();   // _dummy:<tên> = bảng mẫu dựng vào khung <tên> (= ?lmproc=dummy:<tên>)
const list = names.length ? names.map((n) => (n === '_dummy' ? ['trienlam', '_dummy.js'] : /^_dummy2?:/.test(n) ? (dummyAt.add(n.split(':')[1]), [n.split(':')[1], n.startsWith('_dummy2') ? '_dummy2.js' : '_dummy.js']) : [n, LM_MODULES[n] || n + '.js'])) : Object.entries(LM_MODULES).filter(([, f]) => f);
const inPoly = (x, z, P) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [xi, zi] = P[i], [xj, zj] = P[j]; if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) c = !c; } return c; };
const segD = (x, z, P) => { let d = 1e9; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length], dx = b[0] - a[0], dz = b[1] - a[1], L2 = dx * dx + dz * dz || 1e-9; let t = ((x - a[0]) * dx + (z - a[1]) * dz) / L2; t = Math.max(0, Math.min(1, t)); d = Math.min(d, Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t)); } return d; };
let fail = 0; const out = {};
if (!list.length) console.log('[lm_check] LM_MODULES chưa có module nào bật (dùng: lm_check.mjs _dummy)');
for (const [name, file] of list) {
  const rep = { tier: TIER, file, ok: true, problems: [] };
  try {
    const mod = (await import('../js/lm/' + file)).default;
    const T = TARGETS[dummyAt.has(name) ? name : (mod.target || name)];
    const deps = { world: { lmMasses: [], facadeMats: [], roadNet: null }, LAND_H: 2, groundHeightNoDeck: terrain.groundHeightNoDeck, colliders: [], addCollider() {}, lmSolid() {}, lmSolids: [] };
    const scene = { children: [], add(o) { this.children.push(o); } };
    const { k, pend } = makeCtx(name, T, deps, scene);
    const t0 = performance.now();
    await mod.build(k);
    rep.buildMs = +(performance.now() - t0).toFixed(1);
    const byMat = {}; let tris = 0, nan = 0, badN = 0, degen = 0, far = 0, nv = 0;
    const bb = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9];
    const P = k.poly || [[k.centroid[0] - 5, k.centroid[1] - 5], [k.centroid[0] + 5, k.centroid[1] - 5], [k.centroid[0] + 5, k.centroid[1] + 5], [k.centroid[0] - 5, k.centroid[1] + 5]];
    for (const B of pend.builders) for (const [key, b] of B.bufs) {
      const t = b.i.length / 3; tris += t; byMat[key] = (byMat[key] || 0) + t;
      for (const v of [...b.p, ...b.n, ...b.c, ...b.u]) if (!Number.isFinite(v)) nan++;
      for (let i = 0; i < b.n.length; i += 3) if (Math.abs(Math.hypot(b.n[i], b.n[i + 1], b.n[i + 2]) - 1) > 0.02) badN++;
      for (let i = 0; i < b.p.length; i += 3) {
        const x = b.p[i], y = b.p[i + 1], z = b.p[i + 2]; nv++;
        bb[0] = Math.min(bb[0], x); bb[1] = Math.min(bb[1], y); bb[2] = Math.min(bb[2], z); bb[3] = Math.max(bb[3], x); bb[4] = Math.max(bb[4], y); bb[5] = Math.max(bb[5], z);
        if (!inPoly(x, z, P) && segD(x, z, P) > MARGIN) far++;
      }
      for (let i = 0; i < b.i.length; i += 3) {
        const [a, c, d] = [b.i[i] * 3, b.i[i + 1] * 3, b.i[i + 2] * 3];
        const ux = b.p[c] - b.p[a], uy = b.p[c + 1] - b.p[a + 1], uz = b.p[c + 2] - b.p[a + 2], vx = b.p[d] - b.p[a], vy = b.p[d + 1] - b.p[a + 1], vz = b.p[d + 2] - b.p[a + 2];
        if (Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) < 1e-7) degen++;
      }
    }
    const coreMats = new Set(Object.keys(byMat).filter((x) => x.endsWith('|core')).map((x) => x.split('|')[0]));
    const nearKeys = Object.keys(byMat).filter((x) => !x.endsWith('|core'));
    Object.assign(rep, { tris, byMat, calls: [...coreMats].filter((m) => m !== 'flat').length + nearKeys.length,   // 'flat' nhập mesh màu gộp của ô (≈ 0 call)
      exempt: !!mod.exempt, coreMats: [...coreMats], nearKeys, verts: nv, nan, badNormals: badN, degenerate: degen, farVerts: far,
      bbox: bb.map((v) => +v.toFixed(1)), height: +(bb[4] - k.F.y0).toFixed(1), baseY: +k.F.y0.toFixed(2), solids: pend.solids.length, colliders: pend.colliders.length, plants: pend.plants.length });
    if (nan) rep.problems.push(nan + ' giá trị NaN/∞');
    if (badN > nv * 0.001) rep.problems.push(badN + ' pháp tuyến không đơn vị');
    if (tris > MAXT) rep.problems.push(`tam giác ${tris} > ${MAXT} (TIER ${TIER}) — cần giải trình hoặc giảm`);
    if (rep.calls > MAXC) rep.problems.push(`ước ${rep.calls} draw call > ${MAXC}`);
    if (!pend.solids.length) rep.problems.push('không có vòng va chạm (k.solid)');
    if (far > nv * 0.02) rep.problems.push(`${far} đỉnh cách footprint > ${MARGIN} m`);
  } catch (e) { rep.problems.push('lỗi dựng: ' + (e.stack || e).toString().split('\n').slice(0, 3).join(' | ')); }
  rep.ok = rep.problems.length === 0; if (!rep.ok && !rep.exempt) fail++;
  out[name] = rep;
  console.log(`[lm_check] TIER ${TIER} ${name} (${file}): ${rep.ok ? 'OK' : rep.exempt ? 'MIỄN (module kiểm)' : 'LỖI'} tris ${rep.tris} calls≈${rep.calls} [${(rep.coreMats || []).join(',')}${rep.nearKeys && rep.nearKeys.length ? ' + ' + rep.nearKeys.join(',') : ''}] cao ${rep.height} m ` +
    `degen ${rep.degenerate} far ${rep.farVerts} solids ${rep.solids} ${rep.buildMs} ms${rep.problems.length ? '\n   ⚠ ' + rep.problems.join('\n   ⚠ ') : ''}`);
}
if (opt('json')) fs.writeFileSync(opt('json'), JSON.stringify(out, null, 1));
process.exit(fail ? 1 : 0);
