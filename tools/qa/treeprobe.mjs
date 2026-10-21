// Probe thẻ lá "bay" SAU BIẾN HÌNH INSTANCE (phản biện vòng 2): chạy GAME thật (SwiftShader — CPU, không đụng GPU),
// teleport tới từng view, lấy instance đang vẽ của mọi nhóm kit gần (trees_*), tái hiện VERT_BEGIN của js/trees.js trong JS
// (hpAmp thùy tán, co tán cs, ép tường, nâng tán; bỏ gió), nhân instanceMatrix → toạ độ THẾ GIỚI. Mỗi thẻ LÁ còn sống
// (qua phép bỏ theo độ kín aInst.w), trong khung hình, cách camera ≤ 30 m:
//   gapW  = khoảng cách tâm thẻ → đoạn GỖ gần nhất (kit.skel, đã biến hình) − nửa cạnh thẻ (thế giới)
//   gapV  = như gapW nhưng chỉ gỗ THẤY ĐƯỢC: đường kính thế giới ≥ 0,8 px ở khoảng cách đó (fov dọc camera, cao 720)
//   iso   = thẻ không chồng thẻ lá sống nào khác cùng cây (khoảng cách tâm > 0,9 × tổng nửa cạnh)
//   "bay" = gapV > 0,8 m VÀ iso  (thứ mắt thấy: mảng lá lẻ giữa trời, không cành thấy được tới)
// + --pick x,y;x,y : với điểm ảnh 1280×720, thẻ lá/gỗ gần nhất mà tia camera trúng (alpha atlas ≥ 0,5): kit, ô atlas, khoảng cách
// node tools/qa/treeprobe.mjs <port> <full|lite> <views.json> <out.json> [--pick "835,240;1000,130"]  (view có thể mang "pick" riêng)
// Khung: js/trees.js treeSystem().kits[i].skel (đoạn gỗ + aHt). Phản biện cây thật vòng 2, 22/10/2026 — xem KNOWLEDGE §10
import fs from 'fs';
import { PW_URL } from './pw.mjs';
const A = process.argv.slice(2);
const [port = '8231', quality = 'full', viewsF, out] = A;
const pickArg = A.includes('--pick') ? A[A.indexOf('--pick') + 1] : '';
const views = JSON.parse(fs.readFileSync(viewsF, 'utf8'));
const { chromium } = await import(PW_URL);
const br = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const result = { quality, views: [] };
try {
  const pg = await br.newPage({ viewport: { width: 1280, height: 720 } });
  const errs = []; pg.on('pageerror', (e) => errs.push(e.message));
  await pg.goto(`http://127.0.0.1:${port}/index.html?quality=${quality}&qa=1`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  for (let i = 0; i < 600; i++) { if (await pg.evaluate(() => !!(window.__hp && window.__hp.teleport)).catch(() => false)) break; await pg.waitForTimeout(1000); }
  await pg.evaluate(() => { const sb = document.getElementById('startBtn'); if (sb) sb.click(); });
  for (let i = 0; i < 240; i++) { if (await pg.evaluate(() => { const sb = document.getElementById('startBtn'); return !sb || !sb.classList.contains('loading'); })) break; await pg.waitForTimeout(500); }
  await pg.evaluate(() => window.__hp.pinQuality && window.__hp.pinQuality(true));
  for (const v of views) {
    await pg.evaluate((v) => { const hp = window.__hp; hp.setTime(0.35); if (hp.camOcclusion) hp.camOcclusion(false); hp.aerialOff(); hp.teleport(v.X, v.Z, -v.h * Math.PI / 180, v.pitch ?? 0.02, 0.1); hp.player.group.visible = false; }, v);
    await pg.waitForTimeout(12000);   // vài khung SwiftShader: LOD cây gần cập nhật theo vị trí camera
    const picks = (v.pick || pickArg) ? (v.pick || pickArg).split(';').map((s) => s.split(',').map(Number)) : [];
    const r = await pg.evaluate(async ({ port, picks }) => {
      const t = await import(`http://127.0.0.1:${port}/js/trees.js`);
      const sys = t.treeSystem(), hp = window.__hp, cam = hp.camera;
      cam.updateMatrixWorld(); const cp = cam.matrixWorld.elements.slice(12, 15);
      const tanH = Math.tan(cam.fov * Math.PI / 360), pxPerM = (D) => 720 / (2 * tanH * D);
      const VP = cam.projectionMatrix.clone().multiply(cam.matrixWorldInverse).elements;
      const proj = (x, y, z) => { const e = VP, w = e[3] * x + e[7] * y + e[11] * z + e[15]; return [((e[0] * x + e[4] * y + e[8] * z + e[12]) / w * 0.5 + 0.5) * 1280, (1 - ((e[1] * x + e[5] * y + e[9] * z + e[13]) / w * 0.5 + 0.5)) * 720, w]; };
      // atlas alpha (canvas của CanvasTexture)
      let atl = null;
      const meshes = []; hp.scene.traverse((o) => { if (o.isInstancedMesh && /^trees_/.test(o.name) && o.geometry.attributes.aPiv && o.count > 0) meshes.push(o); });
      if (meshes.length && meshes[0].material.map && meshes[0].material.map.image) { const c = meshes[0].material.map.image; const cx = c.getContext('2d'); atl = { w: c.width, h: c.height, d: cx.getImageData(0, 0, c.width, c.height).data }; }
      const alphaAt = (u, v) => { if (!atl) return 1; const x = Math.min(atl.w - 1, Math.max(0, Math.floor(u * atl.w))), y = Math.min(atl.h - 1, Math.max(0, Math.floor((1 - v) * atl.h))); return atl.d[(y * atl.w + x) * 4 + 3] / 255; };
      const lumAt = (u, v) => { if (!atl) return 0; const x = Math.min(atl.w - 1, Math.max(0, Math.floor(u * atl.w))), y = Math.min(atl.h - 1, Math.max(0, Math.floor((1 - v) * atl.h))), i = (y * atl.w + x) * 4, a = Math.max(1, atl.d[i + 3]); return [atl.d[i] / a, atl.d[i + 1] / a, atl.d[i + 2] / a]; };
      // tái hiện VERT_BEGIN (không gió) — p: [x,y,z] kit, piv: aPiv, ht: aHt; S: aShape, I: aInst
      const xf = (px, py, pz, vx, vy, vz, ht, S, I, M, o) => {
        const cr = ht >= 1.5 ? 1 : 0, hH = ht - 2 * cr, sq = S[1] <= 0 ? 1 : 0;
        let x = px, y = py, z = pz;
        const amp = Math.floor(I[1] * 0.5) * 0.03125;
        if (amp > 0 && cr) {
          const Px = x + vx, Pz = z + vz, ph = I[2], a = Math.atan2(Pz, Px + 1e-6), Rr = Math.hypot(Px, Pz);
          const f = amp * (0.55 * Math.cos(a - ph) + 0.35 * Math.cos(2 * a + ph * 1.7) + 0.22 * Math.cos(3 * a + ph * 2.3));
          x += Px * f; z += Pz * f; y += amp * 0.32 * Rr * Math.cos(a - ph * 1.31);
        }
        const c = cr ? Math.abs(S[1]) : 1; x *= c; z *= c;
        const SL = Math.hypot(S[2], S[3]), nx = S[2] / Math.max(SL, 1e-5), nz = S[3] / Math.max(SL, 1e-5);
        const dd = Math.max(-(x * nx + z * nz), 0) * SL * sq * cr; x += nx * dd; z += nz * dd;
        x += S[2] * hH * (1 - sq); z += S[3] * hH * (1 - sq); y += S[0] * hH;
        const e = M; o[0] = e[0] * x + e[4] * y + e[8] * z + e[12]; o[1] = e[1] * x + e[5] * y + e[9] * z + e[13]; o[2] = e[2] * x + e[6] * y + e[10] * z + e[14];
        return o;
      };
      const out = { meshes: meshes.length, trees: 0, cards: 0, bands: {}, worst: [], picks: [] };
      const allCards = [], allWood = [];
      for (const m of meshes) {
        const kitI = +(m.name.match(/(\d+)$/) || [])[1], kit = sys.kits[kitI];
        if (!kit || !kit.skel) continue;
        const g = m.geometry, P = g.attributes.position.array, V = g.attributes.aPiv.array, K = g.attributes.aKind.array, H = g.attributes.aHt.array, UV = g.attributes.uv.array;
        const SH = g.attributes.aShape.array, IN = g.attributes.aInst.array, MM = m.instanceMatrix.array, n = K.length, SK = kit.skel;
        const mw = m.matrixWorld.elements;
        for (let ii = 0; ii < m.count; ii++) {
          const M = MM.slice(ii * 16, ii * 16 + 16);
          // M ← matrixWorld · instanceMatrix (matrixWorld thường là đơn vị)
          const Mw = new Array(16); for (let c = 0; c < 4; c++) for (let rr = 0; rr < 4; rr++) { let s = 0; for (let k = 0; k < 4; k++) s += mw[k * 4 + rr] * M[c * 4 + k]; Mw[c * 4 + rr] = s; }
          const ox = Mw[12], oy = Mw[13], oz = Mw[14], D0 = Math.hypot(ox - cp[0], oy - cp[1], oz - cp[2]);
          if (D0 > 45) continue;
          const S = [SH[ii * 4], SH[ii * 4 + 1], SH[ii * 4 + 2], SH[ii * 4 + 3]], I = [IN[ii * 4], IN[ii * 4 + 1], IN[ii * 4 + 2], IN[ii * 4 + 3]];
          const sxz = Math.hypot(Mw[0], Mw[1], Mw[2]);
          out.trees++;
          // gỗ (skel) → thế giới: [ax,ay,az, bx,by,bz, rWorld]
          const W = [], a = [0, 0, 0], b = [0, 0, 0];
          for (let s = 0; s < SK.length; s += 10) {   // [ax,ay,az,ar,aHt, bx,by,bz,br,bHt]
            xf(SK[s], SK[s + 1], SK[s + 2], 0, 0, 0, SK[s + 4], S, I, Mw, a); xf(SK[s + 5], SK[s + 6], SK[s + 7], 0, 0, 0, SK[s + 9], S, I, Mw, b);
            const f = sxz * (SK[s + 4] > 1.5 ? Math.min(1, Math.abs(S[1])) : 1);
            W.push([a[0], a[1], a[2], b[0], b[1], b[2], Math.min(SK[s + 3], SK[s + 8]) * f, Math.max(SK[s + 3], SK[s + 8]) * f]);
          }
          const cards = [], c4 = [[0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0]], cc = [0, 0, 0];
          for (let i = 0; i + 3 < n; i++) {
            const k = K[i];
            if (!(k >= 1.5 && k < 2.5)) continue;
            const kr = (k - Math.floor(k)) * 2.5, keep = ((kr + ((I[2] * 0.6180339) % 1)) % 1) <= I[3];
            xf(P[i * 3] + V[i * 3], P[i * 3 + 1] + V[i * 3 + 1], P[i * 3 + 2] + V[i * 3 + 2], 0, 0, 0, H[i], S, I, Mw, cc);
            // tâm thẻ: hpAmp tính tại tâm (aPiv) — gọi xf với p = đỉnh, piv = aPiv cho từng góc
            for (let q = 0; q < 4; q++) xf(P[(i + q) * 3], P[(i + q) * 3 + 1], P[(i + q) * 3 + 2], V[(i + q) * 3], V[(i + q) * 3 + 1], V[(i + q) * 3 + 2], H[i + q], S, I, Mw, c4[q]);
            const cx = (c4[0][0] + c4[2][0]) / 2, cy = (c4[0][1] + c4[2][1]) / 2, cz = (c4[0][2] + c4[2][2]) / 2;
            const e1 = Math.hypot(c4[1][0] - c4[0][0], c4[1][1] - c4[0][1], c4[1][2] - c4[0][2]), e2 = Math.hypot(c4[3][0] - c4[0][0], c4[3][1] - c4[0][1], c4[3][2] - c4[0][2]);
            const half = Math.sqrt(e1 * e2) / 2;
            const uc = (UV[i * 2] + UV[i * 2 + 4]) / 2, vc = (UV[i * 2 + 1] + UV[i * 2 + 5]) / 2, cell = Math.floor(uc * 8) + 8 * Math.floor((1 - vc) * 3);
            cards.push({ cx, cy, cz, half, keep, cell, c4: c4.map((p) => p.slice()), uv: [UV[i * 2], UV[i * 2 + 1], UV[(i + 1) * 2], UV[(i + 1) * 2 + 1], UV[(i + 2) * 2], UV[(i + 2) * 2 + 1], UV[(i + 3) * 2], UV[(i + 3) * 2 + 1]], kit: kitI, tree: out.trees });
            i += 3;
          }
          const live = cards.filter((c) => c.keep);
          // gỗ của cây cho pick (ống: đoạn + bán kính)
          for (const w of W) allWood.push({ w, kit: kitI });
          for (const c of live) {
            const D = Math.hypot(c.cx - cp[0], c.cy - cp[1], c.cz - cp[2]);
            const [sx, sy, sw] = proj(c.cx, c.cy, c.cz);
            const onScr = sw > 0 && sx > -20 && sx < 1300 && sy > -20 && sy < 740;
            c.D = D; c.sx = sx; c.sy = sy;
            allCards.push(c);
            if (!onScr || D > 30) continue;
            const minR = 0.4 / pxPerM(D);   // bán kính ≥ 0,4 px ⇒ đường kính ≥ 0,8 px
            let bw = 1e9, bv = 1e9;
            for (const w of W) {
              const dx = w[3] - w[0], dy = w[4] - w[1], dz = w[5] - w[2], L2 = dx * dx + dy * dy + dz * dz || 1e-9;
              let tt = ((c.cx - w[0]) * dx + (c.cy - w[1]) * dy + (c.cz - w[2]) * dz) / L2; tt = Math.max(0, Math.min(1, tt));
              const d = Math.hypot(w[0] + dx * tt - c.cx, w[1] + dy * tt - c.cy, w[2] + dz * tt - c.cz);
              if (d < bw) bw = d;
              if (d < bv && w[7] >= minR) bv = d;   // đoạn có đầu dày ≥ ngưỡng (côn: đầu to thấy được)
            }
            c.gapW = bw - c.half; c.gapV = bv - c.half;
            let iso = true;
            for (const o of live) { if (o === c) continue; const d = Math.hypot(o.cx - c.cx, o.cy - c.cy, o.cz - c.cz); if (d < 0.9 * (o.half + c.half)) { iso = false; break; } }
            c.iso = iso;
            const band = D < 15 ? '0-15' : '15-30';
            const B = out.bands[band] || (out.bands[band] = { cards: 0, gapW08: 0, gapV08: 0, float: 0, gW: [], gV: [] });
            B.cards++; out.cards++;
            if (c.gapW > 0.8) B.gapW08++;
            if (c.gapV > 0.8) B.gapV08++;
            if (c.gapV > 0.8 && iso) { B.float++; out.worst.push({ kit: c.kit, cell: c.cell, D: +D.toFixed(1), gapV: +c.gapV.toFixed(2), gapW: +c.gapW.toFixed(2), sx: Math.round(sx), sy: Math.round(sy) }); }
            B.gW.push(c.gapW); B.gV.push(c.gapV);
          }
        }
      }
      for (const B of Object.values(out.bands)) {
        for (const k of ['gW', 'gV']) { const a = B[k].sort((x, y) => x - y); B[k + 'p95'] = +(a[Math.floor(a.length * 0.95)] || 0).toFixed(2); B[k + 'p99'] = +(a[Math.floor(a.length * 0.99)] || 0).toFixed(2); delete B[k]; }
      }
      out.worst.sort((a, b) => b.gapV - a.gapV); out.worst = out.worst.slice(0, 25);
      // PICK: tia camera qua điểm ảnh → giao thẻ lá sống (alpha atlas ≥ 0,5) gần nhất
      for (const [px, py] of picks) {
        const ndc = [px / 1280 * 2 - 1, 1 - py / 720 * 2];
        const ray = (() => { const a = new (Object.getPrototypeOf(cam.position).constructor)(ndc[0], ndc[1], 0.5).unproject(cam); return [a.x - cp[0], a.y - cp[1], a.z - cp[2]]; })();
        const rl = Math.hypot(...ray); const rd = ray.map((x) => x / rl);
        let best = null;
        for (const c of allCards) {
          if (c.D > 60) continue;
          // mặt phẳng thẻ (2 tam giác 0-1-2, 0-2-3) — giao tia
          for (const [ia, ib, ic] of [[0, 1, 2], [0, 2, 3]]) {
            const A0 = c.c4[ia], B0 = c.c4[ib], C0 = c.c4[ic];
            const e1 = [B0[0] - A0[0], B0[1] - A0[1], B0[2] - A0[2]], e2 = [C0[0] - A0[0], C0[1] - A0[1], C0[2] - A0[2]];
            const pv = [rd[1] * e2[2] - rd[2] * e2[1], rd[2] * e2[0] - rd[0] * e2[2], rd[0] * e2[1] - rd[1] * e2[0]];
            const det = e1[0] * pv[0] + e1[1] * pv[1] + e1[2] * pv[2]; if (Math.abs(det) < 1e-9) continue;
            const tv = [cp[0] - A0[0], cp[1] - A0[1], cp[2] - A0[2]], u = (tv[0] * pv[0] + tv[1] * pv[1] + tv[2] * pv[2]) / det; if (u < 0 || u > 1) continue;
            const qv = [tv[1] * e1[2] - tv[2] * e1[1], tv[2] * e1[0] - tv[0] * e1[2], tv[0] * e1[1] - tv[1] * e1[0]];
            const w = (rd[0] * qv[0] + rd[1] * qv[1] + rd[2] * qv[2]) / det; if (w < 0 || u + w > 1) continue;
            const tt = (e2[0] * qv[0] + e2[1] * qv[1] + e2[2] * qv[2]) / det; if (tt <= 0.3) continue;
            const U2 = c.uv, ua = U2[ia * 2], va = U2[ia * 2 + 1], ub = U2[ib * 2], vb = U2[ib * 2 + 1], uc2 = U2[ic * 2], vc2 = U2[ic * 2 + 1];
            const uu = ua + (ub - ua) * u + (uc2 - ua) * w, vv = va + (vb - va) * u + (vc2 - va) * w;
            if (alphaAt(uu, vv) < 0.5) continue;
            if (!best || tt < best.t) best = { t: +tt.toFixed(2), kit: c.kit, cell: c.cell, half: +c.half.toFixed(2), gapW: c.gapW !== undefined ? +c.gapW.toFixed(2) : null, gapV: c.gapV !== undefined ? +c.gapV.toFixed(2) : null, iso: c.iso, rgb: lumAt(uu, vv).map((x) => +x.toFixed(2)) };
          }
        }
        out.picks.push({ px, py, hit: best });
      }
      out.tier = hp.tier; out.gpu = hp.gpu; { const st = sys.stats(); out.kitMs = st.kitMs; out.buildMs = st.buildMs; out.atlasMs = st.atlasMs; }
      return out;
    }, { port, picks });
    result.views.push({ id: v.id, ...r });
    console.log(v.id, JSON.stringify({ trees: r.trees, cards: r.cards, bands: r.bands }), JSON.stringify(r.picks));
  }
  result.errs = errs;
} finally { await br.close(); }
fs.writeFileSync(out, JSON.stringify(result, null, 1));
