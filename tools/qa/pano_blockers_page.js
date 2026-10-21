// tools/qa/pano_blockers_page.js — DÒ VẬT CHẮN TRƯỚC CAMERA PANO (Đợt 6, vai BLOCKER PROBE). Tiêm bằng
// tools/qa/pano_blockers.mjs (addInitScript); main.js được vá TẠM (page.route, chỉ trong phiên QA) để gọi
// `await window.__hpPreFreeze(scene, world)` NGAY TRƯỚC world.freezeStatic — cùng cơ chế tools/qa/clearance_page.js:
// còn đủ tên vật thể (freeze gộp mất tên), geometry chưa bị nhả CPU. Không import three, không vẽ gì.
//
// Với mỗi vị trí pano × mỗi hướng: bắn tia từ mắt (mặt đất + 2,2 m) quét ngang ±HALF° quanh hướng nhìn (bước STEP°)
// × các góc ngẩng ELEV; mỗi tia lấy điểm chạm gần nhất trong R m (khoảng cách NGANG). Vật thể được phân loại:
//   fab#<b>   nhà sinh từ footprint THẬT (citygen buildRealFabric) → b = chỉ số footprint RB01 + cờ FLAG.*
//   cellKept  nhà ô giữ lại (cellsink) · prop (props_*) · tree (thân cây từ trees.recs, lăng trụ r 0,32 m cao 3,2 m —
//   KHÔNG tính tán) · lm:<khoá> (khối LM_POLY cao LM_H m: GLB địa danh chỉ nạp SAU freeze nên thay bằng đa giác OSM) ·
//   obj (mọi mesh tĩnh khác, tên = gốc scene). Điểm chạm nào cũng tra thêm footprint tại điểm lùi sâu 0,4 m (fpAt).
// Kết quả window.__blkResult = { views:[{id, pos, h, x, z, gh, near:{d, name, kind, b, flags, y}, f8, f25, f8h, f25h,
//   med, top8:[[name,kind,share]], kinds8:{kind:share}}], objs, stats }.
(() => {
  const CFG = window.__blkCfg || {};
  window.__hpPreFreeze = async (scene, world) => {
    const T0 = performance.now();
    const base = new URL('.', location.href).href;
    const { groundHeight } = await import(base + 'js/terrain.js');
    const { FLAG } = await import(base + 'js/buildings_data.js');
    let LM_POLY = {};
    try { LM_POLY = (await import(base + 'js/landmark_polys.js')).LM_POLY; } catch (e) { console.warn('[blk] LM_POLY', e); }
    let treeRecs = [];
    try { const T = await import(base + 'js/trees.js'); const s = T.treeSystem && T.treeSystem(); if (s && s.recs) treeRecs = s.recs; } catch (e) { console.warn('[blk] trees', e); }
    const R = CFG.r || 25, EYE = CFG.eye || 2.2, HALF = CFG.half ?? 20, STEP = CFG.step || 2, ELEV = CFG.elev || [-3, 0, 4, 10];
    const NEAR = CFG.near || 8, LM_H = CFG.lmH || 30, LM_SKIP = new Set(CFG.lmSkip || ['square']);
    const YMAX = EYE + R * Math.tan(Math.max(...ELEV) * Math.PI / 180) + 1;
    scene.updateMatrixWorld(true);
    const D = world.rbData, rbGrid = world.rbGrid;
    const flagStr = (b) => { if (!D || b < 0) return ''; const f = D.flags[b], s = []; for (const k in FLAG) if (f & FLAG[k]) s.push(k); return s.join('|'); };

    // ---------- camera (vị trí pano) ----------
    const cams = (CFG.pos || []).map((p) => ({ ...p, gh: Math.max(groundHeight(p.x, p.z), 0) }));
    const CC = 32, camGrid = new Map();
    for (const c of cams) { const k = Math.floor(c.x / CC) * 100003 + Math.floor(c.z / CC); let a = camGrid.get(k); if (!a) camGrid.set(k, (a = [])); a.push(c); }
    const tmpC = [];
    const camsInBox = (x0, z0, x1, z1, pad, out) => {
      out.length = 0;
      for (let i = Math.floor((x0 - pad) / CC); i <= Math.floor((x1 + pad) / CC); i++)
        for (let j = Math.floor((z0 - pad) / CC); j <= Math.floor((z1 + pad) / CC); j++) {
          const a = camGrid.get(i * 100003 + j); if (!a) continue;
          for (const c of a) if (c.x >= x0 - pad && c.x <= x1 + pad && c.z >= z0 - pad && c.z <= z1 + pad) out.push(c);
        }
      return out;
    };

    // ---------- vật thể + kho tam giác DÙNG CHUNG (mỗi tam giác lưu 1 lần, lưới XZ ô TG m) ----------
    const objs = [], objIdx = new Map();
    const objId = (name, kind, b = -1) => { const k = kind + '|' + name; let i = objIdx.get(k); if (i === undefined) { i = objs.length; objs.push({ name, kind, b, flags: flagStr(b) }); objIdx.set(k, i); } return i; };
    let TRI = new Float32Array(9 << 18), TOBJ = new Int32Array(1 << 18), nTri = 0;
    const TG = 8, triGrid = new Map();
    const pushTri = (ax, ay, az, bx, by, bz, cx, cy, cz, id) => {
      if (Math.abs(ax - bx) + Math.abs(ay - by) + Math.abs(az - bz) < 1e-6 && Math.abs(ax - cx) + Math.abs(ay - cy) + Math.abs(az - cz) < 1e-6) return;
      const x0 = Math.min(ax, bx, cx), x1 = Math.max(ax, bx, cx), z0 = Math.min(az, bz, cz), z1 = Math.max(az, bz, cz);
      camsInBox(x0, z0, x1, z1, R, tmpC);
      if (!tmpC.length) return;
      const y0 = Math.min(ay, by, cy), y1 = Math.max(ay, by, cy);
      let ok = false;
      for (const c of tmpC) if (!(y1 < c.gh + 0.3 || y0 > c.gh + YMAX)) { ok = true; break; }
      if (!ok) return;
      if (nTri * 9 + 9 > TRI.length) { const n = new Float32Array(TRI.length * 2); n.set(TRI); TRI = n; const m = new Int32Array(TOBJ.length * 2); m.set(TOBJ); TOBJ = m; }
      const o = nTri * 9;
      TRI[o] = ax; TRI[o + 1] = ay; TRI[o + 2] = az; TRI[o + 3] = bx; TRI[o + 4] = by; TRI[o + 5] = bz; TRI[o + 6] = cx; TRI[o + 7] = cy; TRI[o + 8] = cz;
      TOBJ[nTri] = id;
      for (let i = Math.floor(x0 / TG); i <= Math.floor(x1 / TG); i++) for (let j = Math.floor(z0 / TG); j <= Math.floor(z1 / TG); j++) {
        const k = i * 100003 + j; let a = triGrid.get(k); if (!a) triGrid.set(k, (a = [])); a.push(nTri);
      }
      nTri++;
    };
    const fabAt = (x, z) => {
      if (!rbGrid) return -1;
      let b = rbGrid.at(x, z); if (b >= 0) return b;
      for (const [dx, dz] of [[0.35, 0], [-0.35, 0], [0, 0.35], [0, -0.35], [0.5, 0.5], [-0.5, -0.5], [0.5, -0.5], [-0.5, 0.5]]) { b = rbGrid.at(x + dx, z + dz); if (b >= 0) return b; }
      return -1;
    };
    const topOf = (o) => { let t = o; while (t.parent && t.parent !== scene) t = t.parent; return t; };
    const anon = (m) => { if (!m.isMesh || !m.geometry) return '#' + m.type; const q = Array.isArray(m.material) ? m.material[0] : m.material; return '#' + (m.geometry.type || 'G').replace('Geometry', '') + ':' + (q && q.color ? q.color.getHexString() : '-') + ':' + m.geometry.attributes.position.count; };
    const nameOf = (top, m) => top.name || (top === m ? anon(m) : anon(top) + '>' + (m.name || anon(m)));
    const visChain = (o) => { for (let p = o; p && p !== scene; p = p.parent) if (!p.visible) return false; return true; };
    // như clearance_page.js: bỏ mặt đất/nước/đường/vỉa hè/dây/đèn hắt/người/xe xa/bầu trời; thêm: cây (thay bằng thân)
    const EXCL = /^(ground|water|roads_|sidewalk_|lake|tree_pits|props_lamp_pools|props_cables|props_people|props_bikes_far|props_cars_far|props_furniture_far|props_lamp_glow|traffic_signal_lamps|aerial|sky|trees_|hero_trees)|_ground$|ground_/i;
    const exclName = (o) => { for (let p = o; p && p !== scene; p = p.parent) if (p.name && EXCL.test(p.name)) return true; return false; };
    const kept = new Set((world.cellKept || []).map((k) => k.name).filter(Boolean));
    const E = new Float32Array(16);
    const mul = (a, b, out) => { for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) out[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]; return out; };
    const P = new Float32Array(9);
    function meshTris(m, me, id, varSel) {
      const g = m.geometry, pos = g.attributes.position, idx = g.index;
      const aVar = varSel !== undefined && g.attributes.aVar ? g.attributes.aVar : null;
      const n = idx ? idx.count : pos.count, fab = /^fab_/.test(m.name);
      for (let t = 0; t + 2 < n; t += 3) {
        let skip = false;
        for (let k = 0; k < 3; k++) {
          const vi = idx ? idx.getX(t + k) : t + k;
          if (aVar && k === 0 && Math.round(aVar.getX(vi)) !== varSel) { skip = true; break; }
          const x = pos.getX(vi), y = pos.getY(vi), z = pos.getZ(vi);
          P[k * 3] = me[0] * x + me[4] * y + me[8] * z + me[12];
          P[k * 3 + 1] = me[1] * x + me[5] * y + me[9] * z + me[13];
          P[k * 3 + 2] = me[2] * x + me[6] * y + me[10] * z + me[14];
        }
        if (skip) continue;
        let oid = id;
        if (fab) { const b = fabAt((P[0] + P[3] + P[6]) / 3, (P[2] + P[5] + P[8]) / 3); oid = objId('fab#' + b, 'fab', b); }
        pushTri(P[0], P[1], P[2], P[3], P[4], P[5], P[6], P[7], P[8], oid);
      }
    }
    const BB = {};
    const bbW = (bb, me, out) => {
      let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9;
      for (let k = 0; k < 8; k++) {
        const x = k & 1 ? bb.max.x : bb.min.x, y = k & 2 ? bb.max.y : bb.min.y, z = k & 4 ? bb.max.z : bb.min.z;
        const X = me[0] * x + me[4] * y + me[8] * z + me[12], Z = me[2] * x + me[6] * y + me[10] * z + me[14];
        if (X < x0) x0 = X; if (X > x1) x1 = X; if (Z < z0) z0 = Z; if (Z > z1) z1 = Z;
      }
      out.x0 = x0; out.x1 = x1; out.z0 = z0; out.z1 = z1; return out;
    };
    const meshes = [];
    scene.traverse((m) => { if (m.isMesh && m.geometry && m.geometry.attributes.position && visChain(m) && (m.layers.mask & 3) !== 0) meshes.push(m); });
    let nMesh = 0;
    for (const m of meshes) {
      if (exclName(m)) continue;
      const mats = Array.isArray(m.material) ? m.material : [m.material];
      if (mats.every((q) => q && q.transparent && q.opacity < 0.35)) continue;
      if (mats.every((q) => q && q.colorWrite === false)) continue;
      const g = m.geometry;
      if (!g.boundingBox) g.computeBoundingBox();
      const top = topOf(m), tname = nameOf(top, m);
      const kind = /^props_/.test(m.name) ? 'prop' : /^fab_/.test(m.name) ? 'fab' : kept.has(top.name) ? 'cellKept' : 'obj';
      const id = objId(kind === 'prop' ? m.name : tname + (m.name && m.name !== tname ? '/' + m.name : ''), kind);
      nMesh++;
      if (m.isInstancedMesh) {
        const im = m.instanceMatrix.array, iv = g.attributes.iVar;
        for (let i = 0; i < m.count; i++) {
          if (!im[i * 16 + 15]) continue;
          mul(m.matrixWorld.elements, im.subarray(i * 16, i * 16 + 16), E);
          bbW(g.boundingBox, E, BB);
          if (!camsInBox(BB.x0, BB.z0, BB.x1, BB.z1, R, tmpC).length) continue;
          meshTris(m, E, id, iv ? Math.round(iv.getX(i)) : undefined);
        }
      } else {
        bbW(g.boundingBox, m.matrixWorld.elements, BB);
        if (!camsInBox(BB.x0, BB.z0, BB.x1, BB.z1, R, tmpC).length) continue;
        meshTris(m, m.matrixWorld.elements, id);
      }
      if ((nMesh & 255) === 0) await new Promise((r) => setTimeout(r, 0));
    }
    // thân cây (InstancedMesh cây chưa có instance trước khung đầu)
    let nTree = 0;
    for (const r of treeRecs) {
      if (!camsInBox(r.x, r.z, r.x, r.z, R, tmpC).length) continue;
      const id = objId('tree@' + r.x.toFixed(1) + ',' + r.z.toFixed(1), 'tree'), rr = 0.32, h = 3.2; nTree++;
      for (let k = 0; k < 8; k++) {
        const a0 = k / 8 * Math.PI * 2, a1 = (k + 1) / 8 * Math.PI * 2;
        const x0 = r.x + Math.cos(a0) * rr, z0 = r.z + Math.sin(a0) * rr, x1 = r.x + Math.cos(a1) * rr, z1 = r.z + Math.sin(a1) * rr;
        pushTri(x0, r.y, z0, x1, r.y, z1, x1, r.y + h, z1, id); pushTri(x0, r.y, z0, x1, r.y + h, z1, x0, r.y + h, z0, id);
      }
    }
    // khối địa danh = đa giác OSM đùn lên LM_H m (GLB địa danh nạp SAU freezeStatic — main.js)
    let nLm = 0;
    for (const [key, poly] of Object.entries(LM_POLY)) {
      if (LM_SKIP.has(key) || !poly || poly.length < 3) continue;
      const id = objId('lm:' + key, 'lm');
      for (let k = 0; k < poly.length; k++) {
        const [x0, z0] = poly[k], [x1, z1] = poly[(k + 1) % poly.length];
        const y0 = Math.max(groundHeight(x0, z0), 0), y1 = Math.max(groundHeight(x1, z1), 0);
        const n0 = nTri;
        pushTri(x0, y0, z0, x1, y1, z1, x1, y1 + LM_H, z1, id); pushTri(x0, y0, z0, x1, y1 + LM_H, z1, x0, y0 + LM_H, z0, id);
        nLm += nTri - n0;
      }
    }
    const tCollect = performance.now();
    console.log(`[blk] thu ${nTri} tam giác từ ${nMesh} mesh, ${nTree} thân cây, ${nLm} tam giác địa danh, ${objs.length} vật thể — ${((tCollect - T0) / 1000).toFixed(1)} s`);

    // ---------- bắn tia ----------
    const NB = 180, BW = 360 / NB;   // ngăn góc phương vị 2°
    const OFFS = []; for (let a = -HALF; a <= HALF + 1e-9; a += STEP) OFFS.push(+a.toFixed(4));
    const EL = ELEV.map((e) => [Math.sin(e * Math.PI / 180), Math.cos(e * Math.PI / 180)]);
    const stamp = new Int32Array(nTri).fill(-1);
    const bins = Array.from({ length: NB }, () => []);
    const need = new Uint8Array(NB);
    const out = [];
    let nRay = 0;
    for (let ci = 0; ci < cams.length; ci++) {
      const c = cams[ci], ex = c.x, ey = c.gh + EYE, ez = c.z;
      need.fill(0);
      for (const h of c.heads) for (const o of OFFS) { const az = ((h + o) % 360 + 360) % 360; need[Math.floor(az / BW + 1e-6) % NB] = 1; }
      for (let b = 0; b < NB; b++) bins[b].length = 0;
      // gom tam giác trong R quanh camera, xếp vào ngăn phương vị
      for (let i = Math.floor((ex - R) / TG); i <= Math.floor((ex + R) / TG); i++)
        for (let j = Math.floor((ez - R) / TG); j <= Math.floor((ez + R) / TG); j++) {
          const a = triGrid.get(i * 100003 + j); if (!a) continue;
          for (const t of a) {
            if (stamp[t] === ci) continue; stamp[t] = ci;
            const o = t * 9;
            const y0 = Math.min(TRI[o + 1], TRI[o + 4], TRI[o + 7]), y1 = Math.max(TRI[o + 1], TRI[o + 4], TRI[o + 7]);
            if (y1 < c.gh + 0.3 || y0 > c.gh + YMAX) continue;
            const x0 = Math.min(TRI[o], TRI[o + 3], TRI[o + 6]), x1 = Math.max(TRI[o], TRI[o + 3], TRI[o + 6]);
            const z0 = Math.min(TRI[o + 2], TRI[o + 5], TRI[o + 8]), z1 = Math.max(TRI[o + 2], TRI[o + 5], TRI[o + 8]);
            const dxb = Math.max(x0 - ex, 0, ex - x1), dzb = Math.max(z0 - ez, 0, ez - z1);
            if (dxb * dxb + dzb * dzb > R * R) continue;
            // cung phương vị nhỏ nhất phủ 3 đỉnh (0 = Bắc = −z, 90 = Đông = +x)
            const A = [0, 1, 2].map((k) => { const vx = TRI[o + k * 3] - ex, vz = TRI[o + k * 3 + 2] - ez; return Math.hypot(vx, vz) < 0.25 ? NaN : ((Math.atan2(vx, -vz) * 180 / Math.PI) + 360) % 360; });
            let lo, hi;
            if (A.some(Number.isNaN) || (dxb === 0 && dzb === 0 && x1 - x0 + z1 - z0 > 0 && (() => {
              // camera nằm trong hình chiếu XZ của tam giác → mọi hướng
              const ax = TRI[o], az = TRI[o + 2], bx = TRI[o + 3], bz = TRI[o + 5], cx = TRI[o + 6], cz = TRI[o + 8];
              const s1 = (bx - ax) * (ez - az) - (bz - az) * (ex - ax), s2 = (cx - bx) * (ez - bz) - (cz - bz) * (ex - bx), s3 = (ax - cx) * (ez - cz) - (az - cz) * (ex - cx);
              return (s1 >= 0 && s2 >= 0 && s3 >= 0) || (s1 <= 0 && s2 <= 0 && s3 <= 0);
            })())) { lo = 0; hi = 360; }
            else {
              const s = A.slice().sort((p, q) => p - q);
              const gaps = [s[1] - s[0], s[2] - s[1], 360 - s[2] + s[0]];
              const gi = gaps.indexOf(Math.max(...gaps));
              if (gi === 0) { lo = s[1]; hi = s[0] + 360; } else if (gi === 1) { lo = s[2]; hi = s[1] + 360; } else { lo = s[0]; hi = s[2]; }
              if (hi - lo > 180) { lo = 0; hi = 360; }
              lo -= 0.05; hi += 0.05;
            }
            const b0 = Math.floor(lo / BW), b1 = Math.floor(hi / BW);
            for (let b = b0; b <= b1 && b < b0 + NB; b++) { const bb = ((b % NB) + NB) % NB; if (need[bb]) bins[bb].push(t); }
          }
        }
      for (const h of c.heads) {
        const nO = OFFS.length, nE = EL.length, hitD = new Float32Array(nO * nE).fill(Infinity), hitO = new Int32Array(nO * nE).fill(-1), hitY = new Float32Array(nO * nE);
        const hitX = new Float32Array(nO * nE), hitZ = new Float32Array(nO * nE);
        for (let oi = 0; oi < nO; oi++) {
          const az = ((h + OFFS[oi]) % 360 + 360) % 360, list = bins[Math.floor(az / BW + 1e-6) % NB];
          const sa = Math.sin(az * Math.PI / 180), ca = Math.cos(az * Math.PI / 180);
          for (let ei = 0; ei < nE; ei++) {
            const [se, ce] = EL[ei];
            const dx = sa * ce, dy = se, dz = -ca * ce;
            const tMax = R / ce;
            let best = tMax, bo = -1;
            for (const t of list) {   // Möller–Trumbore
              const o = t * 9;
              const e1x = TRI[o + 3] - TRI[o], e1y = TRI[o + 4] - TRI[o + 1], e1z = TRI[o + 5] - TRI[o + 2];
              const e2x = TRI[o + 6] - TRI[o], e2y = TRI[o + 7] - TRI[o + 1], e2z = TRI[o + 8] - TRI[o + 2];
              const px = dy * e2z - dz * e2y, py = dz * e2x - dx * e2z, pz = dx * e2y - dy * e2x;
              const det = e1x * px + e1y * py + e1z * pz;
              if (det > -1e-9 && det < 1e-9) continue;
              const inv = 1 / det, tx = ex - TRI[o], ty = ey - TRI[o + 1], tz = ez - TRI[o + 2];
              const u = (tx * px + ty * py + tz * pz) * inv; if (u < 0 || u > 1) continue;
              const qx = ty * e1z - tz * e1y, qy = tz * e1x - tx * e1z, qz = tx * e1y - ty * e1x;
              const v = (dx * qx + dy * qy + dz * qz) * inv; if (v < 0 || u + v > 1) continue;
              const tt = (e2x * qx + e2y * qy + e2z * qz) * inv;
              if (tt > 0.05 && tt < best) { best = tt; bo = t; }
            }
            nRay++;
            if (bo >= 0) { const k = oi * nE + ei; hitD[k] = best * ce; hitO[k] = TOBJ[bo]; hitY[k] = ey + dy * best - c.gh; hitX[k] = ex + dx * best; hitZ[k] = ez + dz * best; }
          }
        }
        // tổng hợp hướng
        const n = nO * nE, e0 = ELEV.indexOf(0);
        let n8 = 0, n25 = 0, n8h = 0, n25h = 0, bk = -1;
        const per8 = new Map(), kinds8 = {};
        const ds = [];
        for (let k = 0; k < n; k++) {
          const d = hitD[k]; ds.push(d);
          if (d < Infinity) { n25++; if (k % nE === e0) n25h++; }
          if (d < NEAR) { n8++; if (k % nE === e0) n8h++; per8.set(hitO[k], (per8.get(hitO[k]) || 0) + 1); const kd = objs[hitO[k]].kind; kinds8[kd] = (kinds8[kd] || 0) + 1; }
          if (d < Infinity && (bk < 0 || d < hitD[bk])) bk = k;
        }
        ds.sort((a, b) => a - b);
        const med = ds[Math.floor(n / 2)];
        let near = null;
        if (bk >= 0) {
          const ob = objs[hitO[bk]];
          // footprint tại điểm chạm lùi sâu 0,4 m theo phương ngang của tia
          const az = ((h + OFFS[Math.floor(bk / nE)]) % 360 + 360) % 360, sa = Math.sin(az * Math.PI / 180), ca = Math.cos(az * Math.PI / 180);
          const fb = rbGrid ? rbGrid.at(hitX[bk] + sa * 0.4, hitZ[bk] - ca * 0.4) : -1;
          near = { d: +hitD[bk].toFixed(2), name: ob.name, kind: ob.kind, b: ob.b, flags: ob.flags, y: +hitY[bk].toFixed(2), off: OFFS[Math.floor(bk / nE)], el: ELEV[bk % nE], fpAt: fb, fpAtFlags: flagStr(fb) };
        }
        for (const k in kinds8) kinds8[k] = +(kinds8[k] / n).toFixed(3);
        out.push({ id: c.pos + '_h' + String(h).padStart(3, '0'), pos: c.pos, h, x: c.x, z: c.z, gh: +c.gh.toFixed(2), near,
          f8: +(n8 / n).toFixed(3), f25: +(n25 / n).toFixed(3), f8h: +(n8h / nO).toFixed(3), f25h: +(n25h / nO).toFixed(3), med: med === Infinity ? null : +med.toFixed(2),
          top8: [...per8.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([id, k]) => [objs[id].name, objs[id].kind, +(k / n).toFixed(3), objs[id].b, objs[id].flags]), kinds8 });
      }
      if ((ci & 15) === 15) { console.log(`[blk] ${ci + 1}/${cams.length} vị trí, ${nRay} tia, ${((performance.now() - tCollect) / 1000).toFixed(1)} s`); await new Promise((r) => setTimeout(r, 0)); }
    }
    const tEnd = performance.now();
    window.__blkResult = { views: out, stats: { cams: cams.length, views: out.length, tris: nTri, meshes: nMesh, trees: nTree, lmTris: nLm, objs: objs.length, rays: nRay, collectS: +((tCollect - T0) / 1000).toFixed(1), rayS: +((tEnd - tCollect) / 1000).toFixed(1) } };
    console.log('[blk] xong', JSON.stringify(window.__blkResult.stats));
    if (CFG.hold !== false) await new Promise(() => {});   // giữ trang trước freeze (không tốn GPU vẽ)
  };
})();
