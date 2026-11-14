// NX122 — UBND thành phố, mét thật; NYAf đăng ký và gỡ block legacy SAU khi nó dựng.
// Mặt tiền thuộc địa vàng/kem, mansard đá xám, đồng hồ; cờ trơn, không huy hiệu.
import { HI, hipRoof, clockFace, signMaterial } from './kit.js';
import { obbOf } from './index.js';
import { LM_POLY } from '../landmark_polys.js';
import { LM_FACE } from '../mapdata.js';
import LANDMARK_CONTENT from '../../content/v2/ui/landmark_labels.json' with { type: 'json' };
import { contentTable, contentText } from '../shared/ui_text.js';

const LANDMARK_LABELS = contentTable(LANDMARK_CONTENT, 'content/v2/ui/landmark_labels.json');

const WALL = 0xe6cd7e, TRIM = 0xf4efe2, SLATE = 0x737c84, IRON = 0x23282c;
const rect = (x0, z0, x1, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
const area = P => P.reduce((s, a, i) => { const b = P[(i + 1) % P.length]; return s + a[0] * b[1] - b[0] * a[1]; }, 0);
const inside = (p, P) => {
  let c = false;
  for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
    const a = P[j], b = P[i];
    if ((a[1] > p[1]) !== (b[1] > p[1]) && p[0] < (b[0] - a[0]) * (p[1] - a[1]) / (b[1] - a[1]) + a[0]) c = !c;
  } return c;
};

function inset(P, d) {
  const sign = area(P) < 0 ? -1 : 1;
  return P.map((b, i) => {
    const a = P[(i + P.length - 1) % P.length], c = P[(i + 1) % P.length];
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]), M = Math.hypot(c[0] - b[0], c[1] - b[1]);
    const u = [-(b[1] - a[1]) / L, (b[0] - a[0]) / L], v = [-(c[1] - b[1]) / M, (c[0] - b[0]) / M];
    const len = Math.hypot(u[0] + v[0], u[1] + v[1]), n = [(u[0] + v[0]) / len, (u[1] + v[1]) / len];
    const scale = sign * d / Math.max(.5, u[0] * n[0] + u[1] * n[1]);
    return [b[0] + n[0] * scale, b[1] + n[1] * scale];
  });
}

// Same 0.5m fitting steps as the anchored legacy constructor. In particular the
// west wing and conference block retain their ACTUAL fitted sizes, not the OBB.
function fitRect(Q, x0, x1, z0, z1) {
  for (let it = 0; it < 120; it++) {
    const bad = [];
    for (const [x, z, side] of [[x0, z0, 'a'], [x1, z0, 'b'], [x1, z1, 'c'], [x0, z1, 'd'], [(x0 + x1) / 2, z0, 'z0'], [(x0 + x1) / 2, z1, 'z1'], [x0, (z0 + z1) / 2, 'x0'], [x1, (z0 + z1) / 2, 'x1']]) if (!inside([x, z], Q)) bad.push(side);
    if (!bad.length) return [x0, z0, x1, z1];
    for (const side of bad) {
      if (['x0', 'a', 'd'].includes(side)) x0 += .5;
      if (['x1', 'b', 'c'].includes(side)) x1 -= .5;
      if (['z0', 'a', 'b'].includes(side)) z0 += .5;
      if (['z1', 'c', 'd'].includes(side)) z1 -= .5;
    }
    if (x1 - x0 < 2 || z1 - z0 < 2) return null;
  } return null;
}

// Convex clipping keeps the lawn inside the generated, nonrectangular site.
function clip(P, Q) {
  const sign = area(Q) < 0 ? -1 : 1;
  for (let i = 0; i < Q.length && P.length; i++) {
    const a = Q[i], b = Q[(i + 1) % Q.length], side = p => sign * ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]));
    const out = [];
    for (let j = 0; j < P.length; j++) {
      const p = P[j], q = P[(j + 1) % P.length], sp = side(p), sq = side(q);
      if (sp >= 0) out.push(p);
      if ((sp >= 0) !== (sq >= 0)) { const t = sp / (sp - sq); out.push([p[0] + t * (q[0] - p[0]), p[1] + t * (q[1] - p[1])]); }
    } P = out;
  } return P;
}

function ledge(B, x, y, z, w, h, d) {
  const l = x - w / 2, r = x + w / 2, b = y - h / 2, t = y + h / 2;
  B.quad([l, b, z + d], [r, b, z + d], [r, t, z + d], [l, t, z + d]);
  B.quad([l, t, z + d], [r, t, z + d], [r, t, z], [l, t, z]);
  B.quad([l, b, z], [r, b, z], [r, b, z + d], [l, b, z + d]);
}

function facade(B, ring, h, floors, { main = false } = {}) {
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length];
    B.push(); const L = B.onWall(b, a), n = Math.max(1, Math.round(L / (floors === 5 ? 3.6 : 4.5))), storey = h / floors;
    const front = main && i === 2;
    for (let f = 0; f < floors; f++) for (let j = 0; j < n; j++) {
      const u = L * (j + .5) / n, w = Math.min(2.1, L / n * .52), y = f * storey + storey * .25, wh = storey * .53;
      if (front && f === 0 && Math.abs(u - L / 2) < 2.3) continue;
      B.mat('flat').color(TRIM).quad([u - w / 2 - .13, y - .12, .025], [u + w / 2 + .13, y - .12, .025], [u + w / 2 + .13, y + wh + .14, .025], [u - w / 2 - .13, y + wh + .14, .025]);
      B.mat('louvre').color(0x3f604c).quad([u - w / 2, y, .04], [u + w / 2, y, .04], [u + w / 2, y + wh, .04], [u - w / 2, y + wh, .04]);
      if (HI && front) { B.mat('stucco').color(TRIM); ledge(B, u, y - .16, .02, w + .5, .15, .23); ledge(B, u, y + wh + .2, .02, w + .65, .16, .18); }
    }
    B.mat('stucco').color(TRIM);
    for (const [y, ht, depth] of [[.4, .8, .12], [h / 2, .22, .2], [h - .2, .4, .3]]) ledge(B, L / 2, y, 0, L, ht, depth);
    B.pop();
  }
}

export function build(k) {
  k.frameOBB();
  const B = k.builder(), P = k.polyLocal(), Q = inset(P, 1), east = Math.cos(k.F.th) >= 0 ? 1 : -1;
  const X = t => east * t, Z = d => k.obb.hv - d, W = p => k.toWorld(...p), at = (t, d) => W([X(t), Z(d)]), ringWorld = R => R.map(W);
  const boxRing = (t0, t1, d0, d1) => rect(Math.min(X(t0), X(t1)), Z(d1), Math.max(X(t0), X(t1)), Z(d0));
  const mainRing = boxRing(-36, 16, 20, 37), cx = X(-10), zf = Z(20), zb = Z(37);
  // Recessed 4m doorway: split actual collision masses, leaving an open vestibule.
  for (const R of [rect(mainRing[0][0], zb, cx - 2, zf), rect(cx + 2, zb, mainRing[1][0], zf), rect(cx - 2, zb, cx + 2, Z(23.5))]) {
    B.mat('stucco').color(WALL).prism(R, 0, 12.5, { top: false }); k.solid(R, 18.55);
  }
  B.mat('stucco').color(WALL).box(cx, 8.15, Z(28.5), 4, 8.7, 17, { skip: ['top'] });
  B.mat('stone').color(0xd8d2c2).flatPoly(boxRing(-12, -8, 20, 23.5), .04);
  facade(B, mainRing, 12.5, 2, { main: true });
  // The original 52 x 17m slate frustum, with a flat crown at 16.9m.
  const top = rect(cx - 26 * .62, Z(28.5) - 8.5 * .62, cx + 26 * .62, Z(28.5) + 8.5 * .62);
  B.mat('slate').color(SLATE).loft([mainRing.map(([x, z]) => [x, 12.5, z]), top.map(([x, z]) => [x, 16.9, z])], { smooth: false, flip: true });
  B.flatPoly(top, 16.9);
  for (let i = 0; i < 8; i++) {
    const dx = -26 + 52 * (i + .5) / 8; if (Math.abs(dx) < 5) continue;
    const x = cx + dx, z = zf - 1;
    B.mat('slate').color(SLATE).box(x, 14.35, z - .75, 2.3, 2.1, 1.5, { skip: ['bottom'] });
    B.mat('flat').color(TRIM); const outline = [[x - .8, 13.65, z + .02], [x + .8, 13.65, z + .02]];
    const n = HI ? 8 : 4;
    for (let j = 0; j <= n; j++) { const a = j / n * Math.PI; outline.push([x + .8 * Math.cos(a), 14.55 + .8 * Math.sin(a), z + .02]); }
    B.poly(outline);
    B.color(0x2f4038).box(x, 14.3, z + .04, 1.1, 1.4, .03, { skip: ['bottom', 'top', 'px', 'nx', 'nz'] });
  }
  B.mat('stucco').color(WALL).box(cx, 14.9, Z(28.5) + 5.1, 9.5, 5.8, 3.4, { skip: ['bottom'] });
  B.mat('slate').color(SLATE).box(cx, 18.1, Z(28.5) + 5.1, 7, .9, 2.6, { skip: ['bottom'] });
  B.push().translate(cx, 15.8, Z(28.5) + 6.85); clockFace(B, 0, 0, 1.3, { roman: HI, h: 10, m: 10 }); B.pop();
  B.mat('stucco').color(TRIM).box(cx, 4.4, Z(18.5), 8, .45, 3.6);
  // Corner quoins and the balcony are attached relief, not a portico.
  for (const x of [cx - 25.6, cx + 25.6, cx - 4.1, cx + 4.1]) B.box(x, 6.1, zf + .09, .65, 11.8, .2, { skip: ['bottom', 'top', 'nz'] });
  B.box(cx, 6.1, zf + .45, 6.8, .3, 1.1, { skip: ['bottom'] });
  if (HI) for (let i = -5; i <= 5; i++) B.box(cx + i * .55, 6.75, zf + .9, .08, 1, .08, { skip: ['bottom', 'top'] });
  B.mat('flat').color(IRON).box(cx, 7.3, zf + .9, 6.6, .08, .08, { skip: ['bottom'] });

  const blocks = [];
  for (const [id, t0, t1, d0, d1, h, conference] of [
    ['west-front', -63, -36.2, 20, 37, 12.5, false], ['east-front', 16.2, 40, 20, 37, 12.5, false],
    ['west-wing', -79, -63.2, 20, 71, 12.5, false], ['rear', -63, 40, 57, 72, 12.5, false], ['conference', 44, 79, 12, 66, 18, true],
  ]) {
    const R0 = boxRing(t0, t1, d0, d1), r = fitRect(Q, R0[0][0], R0[1][0], R0[0][1], R0[2][1]);
    if (!r) continue;
    const R = rect(...r); B.mat('stucco').color(conference ? 0xebe2c8 : WALL).prism(R, 0, h, { top: false });
    facade(B, R, h, conference ? 5 : 2);
    const roof = hipRoof(B, ...r, h, { pitch: conference ? .28 : .85, over: conference ? .9 : .5, matKey: 'slate', color: conference ? 0x66816a : SLATE, fasciaColor: TRIM });
    const ring = k.solid(R, h + roof.rise); blocks.push({ id, ring, h, roof: conference ? 'green' : 'slate' });
  }

  const lawns = [];
  for (const [t0, t1] of [[-60, -17], [-3, 40]]) {
    const R = clip(boxRing(t0, t1, 5, 17.5), inset(P, 1.5));
    if (R.length < 3) continue;
    B.mat('flat').color(0x64734d).flatPoly(R, .05); lawns.push(ringWorld(R));
  }
  const fx = cx, fz = Z(10), circle = (x, z, r, n) => Array.from({ length: n }, (_, i) => [x + r * Math.cos(i * Math.PI * 2 / n), z + r * Math.sin(i * Math.PI * 2 / n)]);
  B.mat('stone').color(0xd8d2c2).cyl(fx, fz, 0, .7, 6.8, 6.5, HI ? 28 : 14, { cap: true });
  B.mat('flat').color(0x5d8fa0).flatPoly(circle(fx, fz, 6, HI ? 28 : 14), .71);
  B.mat('stone').color(0xe2dccb).cyl(fx, fz, .3, 2.7, 1.6, 1.2, HI ? 12 : 6, { cap: true }); k.collider(fx, fz, 6.8);
  const beds = [];
  for (const t of [-34, 14]) {
    const x = X(t), z = Z(10); B.mat('flat').color(0x4f8a3e).cyl(x, z, 0, .5, 5.2, 5, HI ? 24 : 12, { cap: true });
    B.mat('stone').color(0xd8d2c2).cyl(x, z, 0, .35, 5.3, 5.3, HI ? 24 : 12);
    k.collider(x, z, 5.3); beds.push(at(t, 10));
  }
  const flags = [];
  for (let t = -54; t <= 34; t += 11) {
    const x = X(t), flagSite = inset(P, .25);
    let d0 = 3.2;
    // The westernmost legacy pole is outside the actual diagonal site edge.
    // Move inward only as needed, also keeping its retained palm trunk clear.
    for (let j = 0; j < 32; j++) {
      const p = [x, Z(d0)], end = [x + east * 1.8, p[1]];
      let trunkClear = true;
      for (let u = -59; u <= 39; u += 11) if (Math.abs(u + 10) >= 9 && Math.hypot(p[0] - X(u + 5.5), p[1] - Z(4.6)) < .75) trunkClear = false;
      if (inside(p, flagSite) && inside(end, flagSite) && trunkClear) break;
      d0 += .25;
    }
    const z = Z(d0); B.mat('flat').color(0xe0e0e0).cyl(x, z, 0, 9, .09, .07, HI ? 6 : 4, { cap: true });
    const a = [x, 7.6, z], b = [x + east * 1.8, 7.6, z], c = [b[0], 8.8, z], d = [x, 8.8, z];
    B.color(0xd8202a).quad(a, b, c, d).quad(d, c, b, a); k.collider(x, z, .25); flags.push(at(t, d0));
  }

  const fence = [], fenceSolids = [], gate = [], gateX = cx;
  const rail = (a, b) => {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < .1) return;
    const dx = (b[0] - a[0]) / L, dz = (b[1] - a[1]) / L;
    const R = [[a[0] - dz * .175, a[1] + dx * .175], [b[0] - dz * .175, b[1] + dx * .175], [b[0] + dz * .175, b[1] - dx * .175], [a[0] + dz * .175, a[1] - dx * .175]];
    fence.push([W(a), W(b)]); fenceSolids.push(k.solid(R, 1.96));
    B.push(); B.onWall(a, b); B.mat('stone').color(0xd8d0bc).box(L / 2, .275, 0, L, .55, .35, { skip: ['bottom'] });
    B.mat('flat').color(IRON).box(L / 2, 1.9, 0, L, .06, .06, { skip: ['bottom'] });
    for (let u = .6; u < L; u += HI ? .6 : 1.2) {
      const a0 = [u - .0175, .545, .018], b0 = [u + .0175, .545, .018], c0 = [u + .0175, 1.895, .018], d0 = [u - .0175, 1.895, .018];
      B.quad(a0, b0, c0, d0).quad([b0[0], b0[1], -.018], [a0[0], a0[1], -.018], [d0[0], d0[1], -.018], [c0[0], c0[1], -.018]);
    } B.pop();
  };
  const Pin = inset(P, .7), winding = area(Pin) < 0 ? -1 : 1;
  for (let i = 0; i < Pin.length; i++) {
    const a = Pin[i], b = Pin[(i + 1) % Pin.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const nx = winding * (b[1] - a[1]) / L, nz = -winding * (b[0] - a[0]) / L;
    const faceLocal = [k.face[0] * Math.cos(k.F.th) - k.face[1] * Math.sin(k.F.th), k.face[0] * Math.sin(k.F.th) + k.face[1] * Math.cos(k.F.th)];
    const front = nx * faceLocal[0] + nz * faceLocal[1] > .8, west = -nx * east > .8;
    if (!front && !west) continue;
    if (!front) { rail(a, b); continue; }
    // Subtract the gate interval from EVERY front edge. Its centre is near an
    // OSM vertex, so an edge-local centre test would accidentally seal the gate.
    const cuts = [0, 1];
    for (const x of [gateX - 6, gateX + 6]) { const t = (x - a[0]) / (b[0] - a[0]); if (t > 0 && t < 1) { cuts.push(t); gate.push(W([x, a[1] + t * (b[1] - a[1])])); } }
    cuts.sort((x, y) => x - y);
    for (let j = 1; j < cuts.length; j++) {
      const u = cuts[j - 1], v = cuts[j], x = a[0] + (u + v) / 2 * (b[0] - a[0]); if (Math.abs(x - gateX) < 6) continue;
      rail([a[0] + u * (b[0] - a[0]), a[1] + u * (b[1] - a[1])], [a[0] + v * (b[0] - a[0]), a[1] + v * (b[1] - a[1])]);
    }
  }

  B.use('sign', signMaterial(contentText(LANDMARK_LABELS, 'ubnd', 'vi'), { sub: contentText(LANDMARK_LABELS, 'ubnd', 'en'), w: 2048, h: 128, bg: '#e6cd7e', fg: '#584e38', border: '', serif: false }));
  // Above the 9m poles as well as their 8.8m flags; retain the street stations.
  B.color(0xffffff).quad([cx - 10.5, 9.5, zf + .22], [cx + 10.5, 9.5, zf + .22], [cx + 10.5, 10.8, zf + .22], [cx - 10.5, 10.8, zf + .22], [[0, 0], [1, 0], [1, 1], [0, 1]]);
  return {
    layout: {
      main: { center: at(-10, 28.5), width: 52, depth: 17, wallHeight: 12.5, roofHeight: 4.4, roof: 'slate' }, blocks,
      lawns, beds, fountain: { center: at(-10, 10), radius: 6.8 }, flags, fence, fenceSolids,
      entrance: { gate, width: 4, height: 3.8, recess: at(-10, 21.5), routes: [-1, 1].map(side => [[-10, 1.8], [-10 + side * 9, 4.6], [-10 + side * 9, 15.5], [-10, 18], [-10, 21.5]].map(([t, d]) => at(t, d))) },
    },
    detail: { high: HI, fenceSpacing: HI ? .6 : 1.2, roundSegments: HI ? 28 : 14 },
  };
}

// Lazily evaluate coordinates: importing index.js is safe in the landmark worker,
// evaluating an OBB through its still-initializing module at top level is not.
let legacy;
function legacySite() {
  if (legacy) return legacy;
  const o = obbOf(LM_POLY.ubnd), face = LM_FACE.ubnd, fv = o.vx * face[0] + o.vz * face[1] >= 0 ? 1 : -1, eu = o.ux >= 0 ? 1 : -1;
  const at = (t, d) => [o.cx + o.ux * eu * t + o.vx * fv * (o.hv - d), o.cz + o.uz * eu * t + o.vz * fv * (o.hv - d)];
  legacy = { o, at, eu, yaw: Math.atan2(fv * o.vx, fv * o.vz), flagYaw: Math.atan2(-o.uz, o.ux) }; return legacy;
}

const suppress = {
  names: ['lm_ubnd', 'lm_ubnd_lawn', 'lm_ubnd_fence'], masses: 'all',
  circles() { const { at } = legacySite(), out = [[...at(-10, 10), 6.8]]; for (let t = -54; t <= 34; t += 11) out.push([...at(t, 3.2), .25]); return out; },
  groups(obj) {
    if (obj.name || obj.userData?.noMerge) return false; // Includes every lmp_*.
    const { o, at, eu, yaw, flagYaw } = legacySite(), near = (a, b) => Math.abs(a - b) < 1e-5;
    const pos = (p, y) => near(obj.position.x, p[0]) && near(obj.position.z, p[1]) && near(obj.position.y, y);
    const params = (type, p) => obj.isMesh && obj.geometry?.type === type && Object.entries(p).every(([k, v]) => obj.geometry.parameters[k] === v);
    const cyl = (radiusTop, radiusBottom, height, radialSegments, openEnded = false) => params('CylinderGeometry', { radiusTop, radiusBottom, height, radialSegments, openEnded });
    if (obj.isGroup && pos(at(-10, 28.5), 2) && near(obj.rotation.y, yaw) && obj.children.length === 21) {
      const a = obj.children[0], b = obj.children[1], p = a.geometry?.parameters, r = b.geometry?.parameters;
      if (a.isMesh && a.geometry.type === 'BoxGeometry' && p.width === 52 && p.height === 12.5 && p.depth === 17 && Array.isArray(a.material) && a.material.length === 6 && b.geometry?.type === 'CylinderGeometry' && r.radiusTop === .62 && r.radiusBottom === 1 && r.height === 4.4 && r.radialSegments === 4) return true;
    }
    if (pos(at(-10, 10), 2.35) && cyl(6.5, 6.8, .7, 28)) return true;
    if (pos(at(-10, 10), 2.66) && cyl(6, 6, .1, 28)) return true;
    if (pos(at(-10, 10), 3.5) && cyl(1.2, 1.6, 2.4, 12)) return true;
    for (const t of [-34, 14]) {
      if (pos(at(t, 10), 2.25) && cyl(5, 5.2, .5, 24)) return true;
      if (pos(at(t, 10), 2.18) && cyl(5.3, 5.3, .35, 24, true)) return true;
    }
    for (let t = -54; t <= 34; t += 11) {
      const p = at(t, 3.2);
      if (pos(p, 6.5) && cyl(.07, .09, 9, 6)) return true;
      const q = [p[0] + .9 * o.ux * eu, p[1] + .9 * o.uz * eu];
      if (pos(q, 10.2) && near(obj.rotation.y, flagYaw) && params('PlaneGeometry', { width: 1.8, height: 1.2, widthSegments: 1, heightSegments: 1 }) && !Array.isArray(obj.material) && obj.material.side === 2 && obj.material.color.getHex() === 0xd8202a) return true;
    } return false;
  },
};

export default { build, suppress };
