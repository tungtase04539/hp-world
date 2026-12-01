// tools/row_split.mjs — WP7-A: tách DÃY NHÀ BỊ GỘP (một đa giác dài = nhiều nhà ống kề) theo quan sát mặt tiền,
// rồi cắt đa giác theo trục mặt tiền. Module THUẦN, không import; toạ độ game x đông / z nam (mét).
// Hàm public:
//   planRowCuts(L, obs, opts)                    — quyết định các lát cắt dọc trục mặt tiền [0, L]
//   splitPolyAtCuts(P, origin, axis, cuts, opts) — cắt đa giác theo các lát cắt (Sutherland–Hodgman)
//   isSimple(P)                                  — đa giác đơn (chặt: không cạnh không kề chạm/cắt, không gai)
//   polyArea(P)                                  — diện tích có dấu (shoelace)
// Quy ước: đa giác = mảng [[x,z],...] KHÔNG lặp điểm đầu; diện tích < 0 = thứ tự "tường ra ngoài".

const EPS_DUP = 1e-6;   // trùng điểm / cạnh dài 0 / gộp lát cắt trùng (m)

// ───────────────────────────── planRowCuts ─────────────────────────────

// Hai quan sát "khác nhà" khi khác màu tường (xa >= dWall trong RGB), khác số tầng, hoặc khác tầng trệt.
function differ(a, b, dWall) {
  if (a.wall >= 0 && b.wall >= 0) {
    const ar = (a.wall >> 16) & 255, ag = (a.wall >> 8) & 255, ab = a.wall & 255;
    const br = (b.wall >> 16) & 255, bg = (b.wall >> 8) & 255, bb = b.wall & 255;
    if (Math.hypot(ar - br, ag - bg, ab - bb) >= dWall) return true;
  }
  if (a.floors > 0 && b.floors > 0 && a.floors !== b.floors) return true;
  if (a.ground >= 0 && b.ground >= 0 && a.ground !== b.ground) return true;
  return false;
}

export function planRowCuts(L, obs, opts = {}) {
  const minLot = opts.minLot === undefined ? 3 : opts.minLot;
  const minSep = opts.minSep === undefined ? 3 : opts.minSep;
  const dWall = opts.dWall === undefined ? 40 : opts.dWall;
  const snap = opts.snap === undefined ? 0.5 : opts.snap;
  const extra = opts.extra === undefined ? 3 : opts.extra;
  const coreFrac = opts.coreFrac === undefined ? 0.76 : opts.coreFrac;
  const verts = Array.isArray(opts.verts) ? opts.verts : [];

  // 1. quan sát HỮU HIỆU: số hữu hạn, s0 <= s1, w > 0, tâm trong [0, L]; sắp theo tâm rồi id.
  const list = [];
  for (const o of Array.isArray(obs) ? obs : []) {
    if (!o || typeof o !== 'object') continue;
    const s0 = o.s0, s1 = o.s1, w = o.w;
    if (!Number.isFinite(s0) || !Number.isFinite(s1) || !Number.isFinite(w)) continue;
    if (!(s0 <= s1) || !(w > 0)) continue;
    const c = (s0 + s1) / 2;
    if (!(c >= 0 && c <= L)) continue;
    list.push({ id: o.id, s0, s1, w, c, wall: o.wall, floors: o.floors, ground: o.ground, widthM: o.widthM });
  }
  list.sort((a, b) => (a.c - b.c) || (a.id - b.id));

  // 3. lát cắt BIÊN giữa 2 quan sát liền kề khác nhà, đủ xa nhau.
  const boundary = [];   // { u, at } — at = chỉ số quan sát bên trái
  for (let i = 0; i + 1 < list.length; i++) {
    const a = list[i], b = list[i + 1];
    if (differ(a, b, dWall) && b.c - a.c >= minSep) boundary.push({ u: (a.c + b.c) / 2, at: i });
  }

  // Nhóm = các khoảng [a, b] giữa 2 lát cắt biên liên tiếp; mỗi nhóm sở hữu các quan sát ở giữa.
  const groups = [];
  let gA = 0, gI = 0;
  for (const bd of boundary) {
    groups.push({ a: gA, b: bd.u, i0: gI, i1: bd.at });
    gA = bd.u; gI = bd.at + 1;
  }
  groups.push({ a: gA, b: L, i0: gI, i1: list.length - 1 });

  const cuts = boundary.map((bd) => bd.u);

  // 4. SIẾT mỗi nhóm có quan sát về quanh "nhà" ước lượng (W) thay vì cả khoảng.
  for (const g of groups) {
    if (g.i1 < g.i0) continue;   // nhóm rỗng
    const gobs = list.slice(g.i0, g.i1 + 1);
    const widths = gobs.map((o) => o.widthM).filter((v) => Number.isFinite(v) && v > 0).sort((x, y) => x - y);
    let W;
    if (widths.length) W = widths[Math.floor((widths.length - 1) / 2)];   // trung vị DƯỚI
    else {
      W = 0;
      for (const o of gobs) W = Math.max(W, (o.s1 - o.s0) / coreFrac);
    }
    if (!(g.b - g.a > W + extra)) continue;
    let sw = 0, sc = 0;
    for (const o of gobs) { sw += o.w; sc += o.w * o.c; }
    const cg = sc / sw;   // tâm nhóm theo trọng số
    let hs = cg - W / 2, he = cg + W / 2;
    if (hs < g.a) { hs = g.a; he = g.a + W; }
    else if (he > g.b) { hs = g.b - W; he = g.b; }
    if (hs - g.a >= minLot) cuts.push(hs);   // mảnh bên hẹp hơn minLot thì bỏ, không cắt
    if (g.b - he >= minLot) cuts.push(he);
  }

  // 5. SNAP lát cắt vào đỉnh đa giác gần nhất trong bán kính snap (ưu tiên v nhỏ hơn khi bằng khoảng cách).
  const snapped = cuts.map((u) => {
    let best = null, bestD = Infinity;
    for (const v of verts) {
      if (!Number.isFinite(v) || !(v > 0 && v < L)) continue;
      const d = Math.abs(v - u);
      if (d <= snap && (best === null || d < bestD || (d === bestD && v < best))) { best = v; bestD = d; }
    }
    return best === null ? u : best;
  });

  // 6. sắp xếp, bỏ lát cắt ngoài (0, L), gộp trùng.
  snapped.sort((a, b) => a - b);
  let cur = [];
  for (const u of snapped) {
    if (!(u > 0 && u < L)) continue;
    if (cur.length && u - cur[cur.length - 1] < EPS_DUP) continue;
    cur.push(u);
  }

  // 7. LÔ TỐI THIỂU: gộp dần lô hẹp hơn minLot vào lô bên cạnh cho tới khi hết.
  while (cur.length) {
    const lots = [];
    let p = 0;
    for (const u of cur) { lots.push([p, u]); p = u; }
    lots.push([p, L]);
    let k = -1, kw = Infinity;
    for (let i = 0; i < lots.length; i++) {
      const w = lots[i][1] - lots[i][0];
      if (w < minLot - 1e-9 && w < kw) { k = i; kw = w; }   // hẹp nhất, đồng hạng: chỉ số nhỏ
    }
    if (k < 0) break;
    if (k === 0) cur.splice(0, 1);                            // lô đầu: bỏ lát cắt phải
    else if (k === lots.length - 1) cur.splice(cur.length - 1, 1);   // lô cuối: bỏ lát cắt trái
    else {
      const lw = lots[k - 1][1] - lots[k - 1][0], rw = lots[k + 1][1] - lots[k + 1][0];
      if (rw < lw) cur.splice(k, 1);        // hàng xóm phải hẹp hơn → bỏ lát cắt phải
      else cur.splice(k - 1, 1);            // ngược lại (kể cả đồng hạng) → bỏ lát cắt trái
    }
  }

  // 8. không còn lát cắt nào → không tách được.
  if (!cur.length) return null;

  // 9. gán quan sát vào lô (u0 <= c < u1; lô cuối nhận cả c === L).
  const lots = [];
  let u0 = 0;
  for (const u of cur) { lots.push({ u0, u1: u, obs: [], kind: 'rest' }); u0 = u; }
  lots.push({ u0, u1: L, obs: [], kind: 'rest' });
  for (const o of list) {
    let k = -1;
    if (o.c === L) k = lots.length - 1;
    else {
      for (let i = 0; i < lots.length; i++) {
        if (lots[i].u0 <= o.c && o.c < lots[i].u1) { k = i; break; }
      }
    }
    if (k >= 0) lots[k].obs.push(o.id);
  }
  for (const l of lots) l.kind = l.obs.length ? 'obs' : 'rest';
  return { cuts: cur, lots };
}

// ───────────────────────────── hình học ─────────────────────────────

export function polyArea(P) {
  let s = 0;
  for (let i = 0, n = P.length; i < n; i++) {
    const a = P[i], b = P[(i + 1) % n];
    s += a[0] * b[1] - b[0] * a[1];
  }
  return s / 2;
}

function maxAbsCoord(P) {
  let m = 0;
  for (const p of P) { m = Math.max(m, Math.abs(p[0]), Math.abs(p[1])); }
  return m;
}

function cross3(a, b, c) {
  return (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
}

// Dấu của phép thử hướng, sai số scaled theo độ lớn toạ độ.
function signEps(v, eps) { return Math.abs(v) <= eps ? 0 : (v > 0 ? 1 : -1); }

// p (đã coi là thẳng hàng) có nằm trong hộp bao của đoạn a-b không.
function onSeg(a, b, p, eps) {
  return p[0] >= Math.min(a[0], b[0]) - eps && p[0] <= Math.max(a[0], b[0]) + eps
    && p[1] >= Math.min(a[1], b[1]) - eps && p[1] <= Math.max(a[1], b[1]) + eps;
}

function edgesIntersect(a, b, c, d, epsArea, epsLen) {
  if (Math.max(a[0], b[0]) < Math.min(c[0], d[0]) - epsLen) return false;
  if (Math.max(c[0], d[0]) < Math.min(a[0], b[0]) - epsLen) return false;
  if (Math.max(a[1], b[1]) < Math.min(c[1], d[1]) - epsLen) return false;
  if (Math.max(c[1], d[1]) < Math.min(a[1], b[1]) - epsLen) return false;
  const o1 = signEps(cross3(a, b, c), epsArea), o2 = signEps(cross3(a, b, d), epsArea);
  const o3 = signEps(cross3(c, d, a), epsArea), o4 = signEps(cross3(c, d, b), epsArea);
  if (o1 * o2 < 0 && o3 * o4 < 0) return true;                       // cắt ngang thật sự
  if (o1 === 0 && onSeg(a, b, c, epsLen)) return true;               // chạm / chồng đồng tuyến
  if (o2 === 0 && onSeg(a, b, d, epsLen)) return true;
  if (o3 === 0 && onSeg(c, d, a, epsLen)) return true;
  if (o4 === 0 && onSeg(c, d, b, epsLen)) return true;
  return false;
}

// 2 cạnh KỀ nhau (chung đỉnh q): nếu đồng tuyến và quay ngược (gai gập lại) → không đơn.
function adjacentBad(p, q, r, epsArea) {
  const ux = q[0] - p[0], uz = q[1] - p[1];
  const vx = r[0] - q[0], vz = r[1] - q[1];
  return Math.abs(ux * vz - uz * vx) <= epsArea && (ux * vx + uz * vz) < 0;
}

export function isSimple(P) {
  if (!Array.isArray(P)) return false;
  const n = P.length;
  if (n < 3) return false;
  const scale = Math.max(1, maxAbsCoord(P));
  const epsArea = 1e-9 * scale * scale;   // sai số phép thử hướng (m²)
  const epsLen = 1e-9 * scale;            // sai số vị trí (m)
  for (let i = 0; i < n; i++) {
    const a = P[i], b = P[(i + 1) % n];
    if (Math.hypot(b[0] - a[0], b[1] - a[1]) < EPS_DUP) return false;   // cạnh dài 0
  }
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      if (j === i + 1) {
        if (adjacentBad(P[i], P[j], P[(j + 1) % n], epsArea)) return false;
      } else if (i === 0 && j === n - 1) {
        if (adjacentBad(P[n - 1], P[0], P[1], epsArea)) return false;    // cạnh đầu và cạnh cuối kề nhau
      } else if (edgesIntersect(P[i], P[(i + 1) % n], P[j], P[(j + 1) % n], epsArea, epsLen)) {
        return false;
      }
    }
  }
  return true;
}

// Cắt đa giác bởi nửa mặt phẳng giữ { val(p) >= 0 } (Sutherland–Hodgman, giữ nguyên thứ tự đỉnh).
function clipNonNeg(P, val) {
  const n = P.length;
  if (!n) return [];
  const out = [];
  for (let i = 0; i < n; i++) {
    const a = P[i], b = P[(i + 1) % n];
    const fa = val(a), fb = val(b);
    const ain = fa >= 0, bin = fb >= 0;
    if (ain) out.push([a[0], a[1]]);
    if (ain !== bin) {
      const t = fa / (fa - fb);
      out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
    }
  }
  return out;
}

// Bỏ điểm lặp LIÊN TIẾP (< 1e-6), kể cả điểm cuối trùng điểm đầu.
function dedupe(P) {
  const Q = [];
  for (const p of P) {
    const q = Q[Q.length - 1];
    if (!q || Math.hypot(p[0] - q[0], p[1] - q[1]) >= EPS_DUP) Q.push(p);
  }
  while (Q.length > 1 && Math.hypot(Q[0][0] - Q[Q.length - 1][0], Q[0][1] - Q[Q.length - 1][1]) < EPS_DUP) Q.pop();
  return Q;
}

export function splitPolyAtCuts(P, origin, axis, cuts, opts = {}) {
  const minArea = opts.minArea === undefined ? 1 : opts.minArea;
  const ax = origin[0], az = origin[1], ux = axis[0], uz = axis[1];
  const uOf = (p) => (p[0] - ax) * ux + (p[1] - az) * uz;   // vị trí dọc trục mặt tiền
  const list = Array.isArray(cuts) ? cuts : [];
  const sP = Math.sign(polyArea(P));
  const pieces = [];

  for (let k = 0; k <= list.length; k++) {
    let poly = P.map((p) => [p[0], p[1]]);   // bản sao (không sửa P)
    if (k > 0) { const lo = list[k - 1]; poly = clipNonNeg(poly, (p) => uOf(p) - lo); }
    if (k < list.length) { const hi = list[k]; poly = clipNonNeg(poly, (p) => hi - uOf(p)); }
    if (list.length) poly = dedupe(poly);    // cuts = [] → trả đúng bản sao P (vẫn qua các kiểm tra)
    if (poly.length < 3) return null;
    const a = polyArea(poly);
    if (Math.abs(a) < minArea) return null;
    if (!isSimple(poly)) return null;
    if (sP !== 0 && Math.sign(a) !== sP) poly.reverse();   // giữ hướng (dấu shoelace) của P
    pieces.push(poly);
  }
  return pieces;
}
