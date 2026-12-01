// tools/qa/mark_probe.mjs — đọc VẠCH KẺ THỰC VẼ quanh từng pano từ chính lưới đường trong game (Đợt 6 W6-B, 21/10/2026).
// Không cần mã debug trong game: duyệt mesh 'roads_*' (js/roadnet.js), lấy đỉnh DẢI lòng đường (lớp 0, không WUV/FACE) gần pano,
// giải mã aSurf.y & 31 (MK: 1 tim vàng đứt, 2 vàng đôi, 4 mép, 8 phân làn, 16 tim trắng). Dùng để tìm view BỊ ẢNH HƯỞNG khi đổi
// vạch kẻ (chạy trên bản cũ và bản mới, so tệp ra) → chỉ chụp/chấm lại những view đó.
// usage: node tools/qa/mark_probe.mjs --port 8861 --out <file.json> [--r 25]
//   in: {tier, gpu, errors, panos: {pano_XXX: {near: mã đỉnh gần nhất, d, any: OR mọi đỉnh ≤ r m}}}
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { openGame, args } from './launch.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const a = args();
const port = +a.get('port', 8861), out = a.get('out'), R = +a.get('r', 25);
const PANOS = JSON.parse(fs.readFileSync(path.join(ROOT, 'tools/pano_loop/list_full_551.json'), 'utf8')).map((e) => [e.id, e.X, e.Z]);
const g = await openGame({ port, quality: 'full' });
try {
  const res = await g.pg.evaluate(({ PANOS, R }) => {
    const H = window.__hp, pts = [];
    H.scene.traverse((o) => {
      if (!o.isMesh || !/^roads_/.test(o.name)) return;
      const P = o.geometry.attributes.position, S = o.geometry.attributes.aSurf; if (!P || !S) return;
      o.updateMatrixWorld();
      const e = o.matrixWorld.elements;
      for (let i = 0; i < P.count; i++) {
        const code = Math.round(S.getY(i)); if (Math.round(S.getX(i)) !== 0 || (code & (128 | 512))) continue;
        const x = P.getX(i), y = P.getY(i), z = P.getZ(i);
        pts.push(e[0] * x + e[4] * y + e[8] * z + e[12], e[2] * x + e[6] * y + e[10] * z + e[14], code & 31);
      }
    });
    const G = new Map(), C = 30;
    for (let i = 0; i < pts.length; i += 3) { const k = Math.floor(pts[i] / C) + ',' + Math.floor(pts[i + 1] / C); let l = G.get(k); if (!l) G.set(k, l = []); l.push(i); }
    const panos = {};
    for (const [id, X, Z] of PANOS) {
      let best = -1, bd = 1e9, any = 0;
      const ix = Math.floor(X / C), iz = Math.floor(Z / C);
      for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const i of G.get((ix + a) + ',' + (iz + b)) || []) {
        const d = Math.hypot(pts[i] - X, pts[i + 1] - Z);
        if (d < bd) { bd = d; best = pts[i + 2]; }
        if (d <= R) any |= pts[i + 2];
      }
      panos[id] = { near: best, d: +bd.toFixed(1), any };
    }
    return { tier: H.tier, gpu: H.gpu, nPts: pts.length / 3, panos };
  }, { PANOS, R });
  res.errors = g.errors;
  fs.writeFileSync(out, JSON.stringify(res));
  const hist = {}; for (const v of Object.values(res.panos)) hist[v.near] = (hist[v.near] || 0) + 1;
  console.log(JSON.stringify({ out, tier: res.tier, gpu: res.gpu, nPts: res.nPts, errors: res.errors.length, nearHist: hist }));
} finally { await g.close(); }
