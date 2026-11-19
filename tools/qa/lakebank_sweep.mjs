// tools/qa/lakebank_sweep.mjs — LAKEBANK1: quét số mọi mặt nước trong vùng chơi tìm "đất lộ thò vào nước" trên lưới đất ĐANG
// DỰNG (không phải công thức): mẫu dọc bờ mỗi 2 m, đi vào lòng nước 0,6 → 4 m (bước 0,2); điểm lộ = có mặt lưới đất (tên
// ^ground / cityx_ground / horizon_ground, theo luật sở hữu WLAKE 13 m và luật cắt HARD_BANKS) cao hơn mặt nước + 3 cm.
// Độ sâu lộ của mẫu = −sd lớn nhất của điểm còn lộ (WLAKE trừ 0,46 vì taluy thiết kế 3 m cắt nước ở 1,32 m). Taluy thiết kế (polygon OSM: lerp(−3,1,7) qua 2 m ⇒ cắt mặt nước ở 0,86 m)
// nên "vệt" = mẫu có độ sâu ≥ 1,0 m; cụm = các mẫu vệt liên tiếp. Chạy dưới khoá GPU (server tĩnh ở gốc worktree):
//   node tools/qa/gpulock.mjs run -- node tools/qa/lakebank_sweep.mjs --port 8191 [--off] [--json out.json]
import fs from 'fs';
import { openGame, args } from './launch.mjs';

const A = args();
const port = +A.get('port', '8191'), off = A.has('off');
const g = await openGame({ port, quality: 'full', viewport: { width: 960, height: 540 }, extra: '&server=off' + (off ? '&lakebank=off' : '') });
try {
  await g.pg.waitForTimeout(3000);
  const res = await g.pg.evaluate(async () => {
    const T = await import('./js/terrain.js'), LB = await import('./js/lakebank.js');
    const hp = window.__hp, scene = hp.scene, THREE = hp.THREE;
    const banks = LB.HARD_BANKS.map(bank => ({ bank, field: LB.makeHardBankField(bank) }));
    const grounds = [];
    scene.traverse(o => { if (o.isMesh && !o.isInstancedMesh && /^(?:ground(?:_|$)|horizon_ground$|cityx_ground$)/.test(o.name) && o.geometry?.attributes?.position) grounds.push(o); });
    // chỉ mục ô 2 m các tam giác gần nước (|waterSD| < 8 tại một đỉnh) — tọa độ thế giới
    const C = 2, cells = new Map(), v = new THREE.Vector3();
    for (const m of grounds) {
      m.updateMatrixWorld(true);
      const pos = m.geometry.attributes.position, idx = m.geometry.index, n = idx ? idx.count : pos.count;
      const W = new Float32Array(pos.count * 3);
      for (let i = 0; i < pos.count; i++) { v.fromBufferAttribute(pos, i).applyMatrix4(m.matrixWorld); W[i * 3] = v.x; W[i * 3 + 1] = v.y; W[i * 3 + 2] = v.z; }
      const patch = /^ground_wlake_/.test(m.name);
      for (let t = 0; t < n; t += 3) {
        const a = idx ? idx.getX(t) : t, b = idx ? idx.getX(t + 1) : t + 1, c = idx ? idx.getX(t + 2) : t + 2;
        const xs = [W[a * 3], W[b * 3], W[c * 3]], zs = [W[a * 3 + 2], W[b * 3 + 2], W[c * 3 + 2]];
        if (Math.hypot(xs[0], zs[0]) > 1760) continue;
        if (Math.min(...xs.map((x, k) => Math.abs(T.waterSD(x, zs[k])))) > 8) continue;
        const tri = [a, b, c].map(k => [W[k * 3], W[k * 3 + 1], W[k * 3 + 2]]); tri.patch = patch;
        for (let ix = Math.floor(Math.min(...xs) / C); ix <= Math.floor(Math.max(...xs) / C); ix++)
          for (let iz = Math.floor(Math.min(...zs) / C); iz <= Math.floor(Math.max(...zs) / C); iz++) {
            const k = ix + ',' + iz; if (!cells.has(k)) cells.set(k, []); cells.get(k).push(tri);
          }
      }
    }
    const topGround = (x, z) => {
      let best = -Infinity;
      const owner = T.fullLakeSD(x, z);   // WLAKE: patch < 13 m, other ≥ 13 m (same analytic rings)
      for (const tri of cells.get(Math.floor(x / C) + ',' + Math.floor(z / C)) || []) {
        if (tri.patch ? owner >= 13 : owner < 13) continue;
        const [p, q, r] = tri, d = (q[2] - r[2]) * (p[0] - r[0]) + (r[0] - q[0]) * (p[2] - r[2]);
        if (Math.abs(d) < 1e-9) continue;
        const l1 = ((q[2] - r[2]) * (x - r[0]) + (r[0] - q[0]) * (z - r[2])) / d, l2 = ((r[2] - p[2]) * (x - r[0]) + (p[0] - r[0]) * (z - r[2])) / d, l3 = 1 - l1 - l2;
        if (l1 < -1e-6 || l2 < -1e-6 || l3 < -1e-6) continue;
        const y = l1 * p[1] + l2 * q[1] + l3 * r[1];
        if (LB.hardBankCuts(banks, x, y, z)) continue;
        if (y > best) best = y;
      }
      return best;
    };
    const out = [];
    T.WATER_ALL.forEach((w, wi) => {
      const xs = w.pts.map(p => p[0]), zs = w.pts.map(p => p[1]);
      if (Math.hypot((Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...zs) + Math.max(...zs)) / 2) > 1800) return;
      const rings = [w.pts, ...(w.holes || [])], samples = [];
      for (const ring of rings) for (let e = 0; e < ring.length; e++) {
        const [ax, az] = ring[e], [bx, bz] = ring[(e + 1) % ring.length], L = Math.hypot(bx - ax, bz - az);
        if (L < 0.01) continue;
        for (let s = 1; s < L; s += 2) {
          const x0 = ax + (bx - ax) * s / L, z0 = az + (bz - az) * s / L;
          if (Math.hypot(x0, z0) > 1700) continue;
          if (T.waterSD(x0, z0) < -0.3) continue;   // cạnh trong (2 polygon kề nhau) — không phải bờ
          let nx = -(bz - az) / L, nz = (bx - ax) / L;
          if (T.waterSD(x0 + nx, z0 + nz) > T.waterSD(x0 - nx, z0 - nz)) { nx = -nx; nz = -nz; }   // n hướng vào nước
          let depth = 0;   // = khoảng cách từ mép polygon tới điểm đất lộ sâu nhất (đo bằng sd của chính điểm đó)
          for (let d = 0.6; d <= 4.001; d += 0.2) {
            const x = x0 + nx * d, z = z0 + nz * d;
            const sdp = T.waterSD(x, z); if (sdp > -0.3) continue;
            const lvl = T.waterLevelAt ? T.waterLevelAt(x, z) : 0;
            if (topGround(x, z) > lvl + 0.03) depth = Math.max(depth, -sdp - (T.fullLakeSD(x, z) < 0 ? 0.46 : 0));   // WLAKE: thiết kế 1,32 m (đổi về thang 0,86)
          }
          samples.push([+x0.toFixed(1), +z0.toFixed(1), +depth.toFixed(1)]);
        }
      }
      const spots = [];
      let cur = null;
      for (const s of samples) {
        if (s[2] >= 1.0) { if (!cur) spots.push(cur = { x: s[0], z: s[1], n: 0, worst: 0 }); cur.n++; if (s[2] > cur.worst) { cur.worst = s[2]; cur.x = s[0]; cur.z = s[1]; } }
        else cur = null;
      }
      out.push({ i: wi, name: w.n || '-', samples: samples.length, spots: spots.length, worst: Math.max(0, ...spots.map(s => s.worst)), top: spots.sort((a, b) => b.worst - a.worst).slice(0, 6) });
    });
    return { grounds: grounds.map(m => m.name), out, tier: hp.tier, gpu: hp.gpu };
  });
  console.log(off ? 'BEFORE (lakebank=off)' : 'AFTER', 'tier', res.tier, res.gpu);
  console.log('ground meshes:', res.grounds.join(' '));
  for (const r of res.out) console.log(`${String(r.i).padStart(3)} ${r.name.padEnd(18)} samples ${String(r.samples).padStart(5)} spots ${String(r.spots).padStart(3)} worst ${r.worst.toFixed(1)} m  ${r.top.map(s => `(${s.x},${s.z}) ${s.worst}m×${s.n}`).join(' ')}`);
  if (A.get('json')) fs.writeFileSync(A.get('json'), JSON.stringify(res, null, 1));
  const pageErr = g.errors.filter(e => !/status of 404|HTTP 404/.test(e));
  console.log(pageErr.length ? 'PAGE ERRORS:\n' + pageErr.join('\n') : 'NO PAGE ERRORS (besides local GLB 404)');
} finally { await g.close(); }
