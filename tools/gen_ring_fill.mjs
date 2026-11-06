// gen_ring_fill.mjs — sinh điểm chụp Street View BÙ LỖ cho vành 10 km quanh Nhà hát lớn (06/11/2026).
// Đầu vào: JSON Overpass (`way[highway~trunk|primary|secondary|tertiary(_link)?](around:10300, Nhà hát lớn); out geom;`) + các bộ coords đã có.
// Quy tắc: lấy mẫu dọc đường mỗi STEP m, giữ điểm cách tâm 1,6–10,2 km; đường chính (trunk/primary/secondary) thêm khi chưa có điểm nào trong
// DEDUP m; đường cấp 3 (tertiary) chỉ thêm ở VÙNG TRỐNG (chưa có điểm nào trong SPARSE m) — để phủ Thủy Nguyên / cửa Bạch Đằng mà không thổi phồng
// số điểm ở nơi đã dày. Ảnh chụp CHỈ để đối chiếu nội bộ (luật bản quyền chủ dự án), không làm texture, không phát hành.
//   node tools/gen_ring_fill.mjs <roads.json> <out.js> [coords cũ …]
import fs from 'node:fs';
const [roadsPath, outPath, ...olds] = process.argv.slice(2);
if (!roadsPath || !outPath) { console.error('node tools/gen_ring_fill.mjs <roads.json> <out.js> [coords cũ …]'); process.exit(2); }
const C = { lat: 20.8577, lng: 106.6836 }, STEP = 150, DEDUP = 150, SPARSE = 400, RMIN = 1600, RMAX = 10200;
const KY = 110574, KX = 111320 * Math.cos(C.lat * Math.PI / 180);
const xy = (p) => [(p.lng - C.lng) * KX, (p.lat - C.lat) * KY];
const load = (f) => JSON.parse(fs.readFileSync(f, 'utf8').match(/window\.HP_WAYPOINTS\s*=\s*(\[[\s\S]*?\]);/)[1]);
// lưới 100 m để tra "có điểm trong bán kính r" nhanh
const grid = new Map(), cell = 100, key = (x, y) => `${Math.floor(x / cell)},${Math.floor(y / cell)}`;
const add = (x, y) => { const k = key(x, y); if (!grid.has(k)) grid.set(k, []); grid.get(k).push([x, y]); };
const near = (x, y, r) => { const n = Math.ceil(r / cell), cx = Math.floor(x / cell), cy = Math.floor(y / cell);
  for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) for (const [a, b] of grid.get(`${cx + i},${cy + j}`) || []) if (Math.hypot(a - x, b - y) <= r) return true; return false; };
let oldN = 0; for (const f of olds) for (const w of load(f)) { const [x, y] = xy(w); add(x, y); oldN++; }
const ways = JSON.parse(fs.readFileSync(roadsPath, 'utf8')).elements.filter((e) => e.type === 'way' && e.geometry);
const main = /^(trunk|primary|secondary)(_link)?$/;
const out = [];
for (const pass of ['main', 'tertiary']) {   // đường chính trước, cấp 3 lấp lỗ sau
  for (const w of ways) {
    const isMain = main.test(w.tags.highway); if ((pass === 'main') !== isMain) continue;
    const g = w.geometry.map((p) => xy({ lat: p.lat, lng: p.lon }));
    let carry = 0;
    for (let i = 0; i + 1 < g.length; i++) {
      const [x1, y1] = g[i], [x2, y2] = g[i + 1], len = Math.hypot(x2 - x1, y2 - y1);
      for (let s = carry; s < len; s += STEP) {
        const x = x1 + (x2 - x1) * (s / len), y = y1 + (y2 - y1) * (s / len), d = Math.hypot(x, y);
        if (d < RMIN || d > RMAX || near(x, y, isMain ? DEDUP : SPARSE)) continue;
        add(x, y); out.push({ lat: +(C.lat + y / KY).toFixed(6), lng: +(C.lng + x / KX).toFixed(6), x, y, road: w.tags.highway });
      }
      carry = (carry - len) % STEP; if (carry < 0) carry += STEP;
    }
  }
}
const sect = Array(12).fill(0); for (const p of out) sect[Math.floor(((Math.atan2(p.x, p.y) * 180 / Math.PI + 360) % 360) / 30)]++;
fs.writeFileSync(outPath, `// ${new Date().toISOString().slice(0, 10)} — VÀNH 10 KM BÙ LỖ (1,6–10,2 km quanh Nhà hát lớn): ${out.length} điểm từ OSM (Overpass, ODbL) ngoài ${oldN} điểm đã có;\n// đường chính cách ${STEP} m nếu chưa có điểm trong ${DEDUP} m, đường cấp 3 chỉ ở vùng trống (> ${SPARSE} m). Sinh bởi tools/gen_ring_fill.mjs. Ảnh CHỈ đối chiếu nội bộ.\nwindow.HP_WAYPOINTS = ${JSON.stringify(out.map(({ lat, lng }) => ({ lat, lng })))};\n`);
console.log(`đường: ${ways.length}; điểm cũ: ${oldN}; điểm bù: ${out.length} (chính ${out.filter((p) => main.test(p.road)).length}, cấp 3 ${out.filter((p) => !main.test(p.road)).length})`);
console.log(`theo góc 30° (0=Bắc): ${sect.join(' ')}`);
