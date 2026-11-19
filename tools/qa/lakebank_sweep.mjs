// tools/qa/lakebank_sweep.mjs — LAKEBANK1: quét số mọi mặt nước trong vùng chơi tìm "đất lộ thò vào nước" trên lưới đất ĐANG
// DỰNG (không phải công thức): mẫu dọc bờ mỗi 2 m, đi vào lòng nước 0,6 → 4 m (bước 0,2); điểm lộ = có mặt lưới đất (tên
// ^ground / cityx_ground / horizon_ground, theo luật sở hữu WLAKE 13 m và luật cắt HARD_BANKS) cao hơn mặt nước + 3 cm.
// Độ sâu lộ của mẫu = −sd lớn nhất của điểm còn lộ (WLAKE trừ 0,46 vì taluy thiết kế 3 m cắt nước ở 1,32 m). Taluy thiết kế (polygon OSM: lerp(−3,1,7) qua 2 m ⇒ cắt mặt nước ở 0,86 m)
// nên "vệt" = mẫu có độ sâu ≥ 1,0 m; cụm = các mẫu vệt liên tiếp. Chạy dưới khoá GPU (server tĩnh ở gốc worktree):
//   node tools/qa/gpulock.mjs run -- node tools/qa/lakebank_sweep.mjs --port 8191 [--off] [--json out.json]
import fs from 'fs';
import { openGame, args } from './launch.mjs';

const A = args();
const port = +A.get('port', '8191'), off = A.has('off'), tier = +A.get('tier', '3');
const g = await openGame({ port, quality: tier <= 1 ? 'lite' : 'full', mobile: tier <= 1,
  viewport: { width: 960, height: 540 }, seed: 19112026,
  extra: `&server=off&assetsrc=pages&qaTier=${tier}&aq=0` + (off ? '&lakebank=off' : '') + (A.has('river-off') ? '&riverbank=off' : '') });
try {
  await g.pg.waitForTimeout(3000);
  const res = await g.pg.evaluate(async ({ radius, maxDepth }) => {
    const T = await import('./js/terrain.js'), LB = await import('./js/lakebank.js');
    const hp = window.__hp, scene = hp.scene, THREE = hp.THREE;
    const hb = LB.hardBankTextures(), banks = hb.banks;
    const grounds = [];
    scene.traverseVisible(o => { if (o.isMesh && !o.isInstancedMesh && /^(?:ground(?:_|$)|horizon_ground$|cityx_ground$)/.test(o.name) && o.geometry?.attributes?.position) grounds.push(o); });
    // RIVERBANK1: include triangles straddling water even when no vertex is
    // within 8 m of it. This also catches a flat slab across a narrow canal.
    const C = 8, cells = new Map(), v = new THREE.Vector3();
    for (const m of grounds) {
      m.updateMatrixWorld(true);
      const pos = m.geometry.attributes.position, idx = m.geometry.index, n = idx ? idx.count : pos.count;
      const W = new Float32Array(pos.count * 3);
      for (let i = 0; i < pos.count; i++) { v.fromBufferAttribute(pos, i).applyMatrix4(m.matrixWorld); W[i * 3] = v.x; W[i * 3 + 1] = v.y; W[i * 3 + 2] = v.z; }
      const patch = /^ground_wlake_/.test(m.name);
      let alpha = null;
      if (m.material.alphaTest > 0 && m.material.map?.image && m.geometry.attributes.uv) {
        const tex = m.material.map, im = tex.image, canvas = document.createElement('canvas');
        canvas.width = im.width; canvas.height = im.height;
        const ctx = canvas.getContext('2d', { willReadFrequently: true }); ctx.drawImage(im, 0, 0);
        const pixels = ctx.getImageData(0, 0, im.width, im.height).data;
        alpha = (u, v) => {
          if (tex.flipY) v = 1 - v;
          const x = u * im.width - 0.5, y = v * im.height - 0.5, ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy;
          const at = (i, j) => pixels[(Math.max(0, Math.min(im.height - 1, j)) * im.width + Math.max(0, Math.min(im.width - 1, i))) * 4 + 3] / 255;
          return (at(ix, iy) * (1-fx) + at(ix+1, iy) * fx) * (1-fy) + (at(ix, iy+1) * (1-fx) + at(ix+1, iy+1) * fx) * fy;
        };
      }
      for (let t = 0; t < n; t += 3) {
        const a = idx ? idx.getX(t) : t, b = idx ? idx.getX(t + 1) : t + 1, c = idx ? idx.getX(t + 2) : t + 2;
        const xs = [W[a * 3], W[b * 3], W[c * 3]], zs = [W[a * 3 + 2], W[b * 3 + 2], W[c * 3 + 2]];
        if (Math.min(...xs) > radius || Math.max(...xs) < -radius || Math.min(...zs) > radius || Math.max(...zs) < -radius) continue;
        if (Math.max(W[a * 3 + 1], W[b * 3 + 1], W[c * 3 + 1]) <= 0) continue;
        const uv = m.geometry.attributes.uv;
        const tri = [a, b, c].map(k => [W[k * 3], W[k * 3 + 1], W[k * 3 + 2], uv?.getX(k), uv?.getY(k)]);
        tri.patch = patch; tri.name = m.name; tri.alpha = alpha; tri.alphaTest = m.material.alphaTest;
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
        // HLOD and the local grid crossfade only in this authored radial band.
        if (tri.name === 'horizon_ground' && Math.hypot(x, z) <= 1598 || tri.name === 'ground_local' && Math.hypot(x, z) >= 1680) continue;
        const [p, q, r] = tri, d = (q[2] - r[2]) * (p[0] - r[0]) + (r[0] - q[0]) * (p[2] - r[2]);
        if (Math.abs(d) < 1e-9) continue;
        const l1 = ((q[2] - r[2]) * (x - r[0]) + (r[0] - q[0]) * (z - r[2])) / d, l2 = ((r[2] - p[2]) * (x - r[0]) + (p[0] - r[0]) * (z - r[2])) / d, l3 = 1 - l1 - l2;
        if (l1 < -1e-6 || l2 < -1e-6 || l3 < -1e-6) continue;
        if (tri.alpha && tri.alpha(l1*p[3]+l2*q[3]+l3*r[3], l1*p[4]+l2*q[4]+l3*r[4]) < tri.alphaTest) continue;
        const y = l1 * p[1] + l2 * q[1] + l3 * r[1];
        if (LB.hardBankCuts(banks, x, y, z) || (hb.rivers && LB.riverBankCuts(hb.rivers, x, y, z))) continue;
        if (y > best) best = y;
      }
      return best;
    };
    const out = [];
    T.WATER_ALL.forEach((w, wi) => {
      const xs = w.pts.map(p => p[0]), zs = w.pts.map(p => p[1]);
      // A long river's bbox center can be kilometers outside the city while
      // its banks pass through it (notably Cam). Test overlap, not the center.
      if (Math.min(...xs) > radius || Math.max(...xs) < -radius || Math.min(...zs) > radius || Math.max(...zs) < -radius) return;
      const rings = [w.pts, ...(w.holes || [])], samples = [];
      for (const ring of rings) for (let e = 0; e < ring.length; e++) {
        const [ax, az] = ring[e], [bx, bz] = ring[(e + 1) % ring.length], L = Math.hypot(bx - ax, bz - az);
        if (L < 0.01) continue;
        for (let s = 1; s < L; s += 2) {
          const x0 = ax + (bx - ax) * s / L, z0 = az + (bz - az) * s / L;
          if (Math.hypot(x0, z0) > radius - maxDepth) continue;
          if (T.waterSD(x0, z0) < -0.3) continue;   // cạnh trong (2 polygon kề nhau) — không phải bờ
          let nx = -(bz - az) / L, nz = (bx - ax) / L;
          if (T.waterSD(x0 + nx, z0 + nz) > T.waterSD(x0 - nx, z0 - nz)) { nx = -nx; nz = -nz; }   // n hướng vào nước
          let depth = 0;   // = khoảng cách từ mép polygon tới điểm đất lộ sâu nhất (đo bằng sd của chính điểm đó)
          for (let d = 0.6; d <= maxDepth + 0.001; d += 0.2) {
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
        if (s[2] > 1.2) { if (!cur) spots.push(cur = { x: s[0], z: s[1], n: 0, worst: 0 }); cur.n++; if (s[2] > cur.worst) { cur.worst = s[2]; cur.x = s[0]; cur.z = s[1]; } }
        else cur = null;
      }
      out.push({ i: wi, name: w.n || '-', samples: samples.length, spots: spots.length, worst: Math.max(0, ...spots.map(s => s.worst)), slopeWorst: Math.max(0, ...samples.map(s => s[2])), top: spots.sort((a, b) => b.worst - a.worst).slice(0, 20) });
    });
    return { radius, maxDepth, grounds: grounds.map(m => m.name), out, tier: hp.tier, gpu: hp.gpu,
      rivers: hb.rivers && { bytes: hb.rivers.bytes, buildMs: hb.rivers.buildMs, fields: hb.rivers.fields } };
  }, { radius: +A.get('radius', '1750'), maxDepth: +A.get('depth', '12') });
  console.log(off ? 'BEFORE (lakebank=off)' : 'AFTER', 'tier', res.tier, res.gpu);
  console.log('ground meshes:', res.grounds.join(' '));
  for (const r of res.out) console.log(`${String(r.i).padStart(3)} ${r.name.padEnd(18)} samples ${String(r.samples).padStart(5)} spots ${String(r.spots).padStart(3)} worst ${r.worst.toFixed(1)} m  ${r.top.map(s => `(${s.x},${s.z}) ${s.worst}m×${s.n}`).join(' ')}`);
  if (A.get('json')) fs.writeFileSync(A.get('json'), JSON.stringify(res, null, 1));
  console.log(g.errors.length ? 'PAGE ERRORS:\n' + g.errors.join('\n') : 'NO PAGE ERRORS');
  if (g.errors.length) process.exitCode = 1;
} finally { await g.close(); }
