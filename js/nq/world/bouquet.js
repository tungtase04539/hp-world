// FLOWER1: a family of six gift bouquets. Same wrap, bow and grip for all; only blooms, paper and ribbon change.
// One canvas atlas (shared), one material and one mesh per bouquet; geometry arrays are cached per design and tier.
// Origin = the grip (same as GESTURE1): the wrap tip is at y = -0.12 and the blooms face +Z (the giver's front).
import {BOUQUET_DESIGNS, bouquetAtlasSize, bouquetTileUV, drawBouquetAtlas} from './bouquet_atlas.js';
export {BOUQUET_DESIGNS};

export const BOUQUET_BUDGET = Object.freeze({full: 900, lite: 350});
const TAU = Math.PI * 2, DEG = Math.PI / 180;
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

export function bouquetDesignIndex(design = 0) {
  if (typeof design === 'string') { const i = BOUQUET_DESIGNS.findIndex(d => d.key === design); return i < 0 ? 0 : i; }
  const n = Math.floor(Number(design)); return Number.isFinite(n) ? ((n % 6) + 6) % 6 : 0;
}
// Stable FNV-1a hash of the seed, plus an optional step: step 0, 1, 2 ... walks through all six designs.
export function pickBouquetDesign(seed, step = 0) {
  const text = String(seed ?? ''); let h = 2166136261;
  for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 16777619); }
  const n = Math.floor(Number(step)) || 0;
  return (((h >>> 0) + n) % 6 + 6) % 6;
}

function builder() {
  const pos = [], uv = [];
  let o = [0, 0, 0], t = [1, 0, 0], n = [0, 1, 0], b = [0, 0, 1], s = 1, r = [0, 0, 1, 1];
  const B = {
    pos, uv,
    // Local frame: +Y of the part points along `dir`; `spin` turns it about that axis.
    at(origin, dir = [0, 1, 0], scale = 1, spin = 0) {
      o = origin; n = unit(dir); s = scale;
      const t0 = Math.abs(n[1]) > .995 ? [1, 0, 0] : unit(cross([0, 1, 0], n)), b0 = cross(t0, n), c = Math.cos(spin), q = Math.sin(spin);
      t = [t0[0] * c + b0[0] * q, t0[1] * c + b0[1] * q, t0[2] * c + b0[2] * q];
      b = [b0[0] * c - t0[0] * q, b0[1] * c - t0[1] * q, b0[2] * c - t0[2] * q];
      return B;
    },
    use(name) { r = bouquetTileUV(name); return B; },
    tri(p0, p1, p2, u0, u1, u2) {
      for (const p of [p0, p1, p2]) pos.push(o[0] + s * (p[0] * t[0] + p[1] * n[0] + p[2] * b[0]), o[1] + s * (p[0] * t[1] + p[1] * n[1] + p[2] * b[1]), o[2] + s * (p[0] * t[2] + p[1] * n[2] + p[2] * b[2]));
      for (const u of [u0, u1, u2]) uv.push(r[0] + (r[2] - r[0]) * u[0], r[1] + (r[3] - r[1]) * u[1]);
    },
    quad(p0, p1, p2, p3, u0, u1, u2, u3) { B.tri(p0, p1, p2, u0, u1, u2); B.tri(p0, p2, p3, u0, u2, u3); }
  };
  return B;
}
// One petal or leaf: base on the bloom axis side, widest at fraction f, tip at the end; edges lifted by `cup`.
function petal(B, az, {r0 = 0, y0 = 0, len, w, a0 = 0, a1 = a0, f = .55, cup = .22, segs = 2}) {
  const c = Math.cos(az), q = Math.sin(az);
  const out = (d, a) => [c * d * Math.cos(a), d * Math.sin(a), q * d * Math.cos(a)];
  const base = [c * r0, y0, q * r0], d0 = out(len * f, a0), d1 = out(len * (1 - f), a1);
  const m = [base[0] + d0[0], base[1] + d0[1], base[2] + d0[2]], tip = [m[0] + d1[0], m[1] + d1[1], m[2] + d1[2]];
  const lift = w * cup, up = [-c * Math.sin(a0) * lift, Math.cos(a0) * lift, -q * Math.sin(a0) * lift], h = w / 2;
  const ml = [m[0] - q * h + up[0], m[1] + up[1], m[2] + c * h + up[2]], mr = [m[0] + q * h + up[0], m[1] + up[1], m[2] - c * h + up[2]];
  if (segs < 2) { B.tri(base, ml, tip, [.5, 0], [0, f], [.5, 1]); B.tri(base, tip, mr, [.5, 0], [.5, 1], [1, f]); return; }
  B.tri(base, ml, m, [.5, 0], [0, f], [.5, f]); B.tri(base, m, mr, [.5, 0], [.5, f], [1, f]);
  B.tri(ml, tip, m, [0, f], [.5, 1], [.5, f]); B.tri(m, tip, mr, [.5, f], [.5, 1], [1, f]);
}
function ring(B, count, turn, options) { for (let i = 0; i < count; i++) petal(B, turn + i * TAU / count, options); }
// A disc mapped flat onto a round tile (seed heads, eyes, tiny filler flowers, the lotus leaf).
function disc(B, count, radius, y, dome = 0, wave = 0) {
  for (let i = 0; i < count; i++) {
    const a = i * TAU / count, b = (i + 1) * TAU / count, ya = y + (i % 2 ? wave : -wave), yb = y + ((i + 1) % 2 ? wave : -wave);
    B.tri([0, y + dome, 0], [Math.cos(b) * radius, yb, Math.sin(b) * radius], [Math.cos(a) * radius, ya, Math.sin(a) * radius],
      [.5, .5], [.5 + Math.cos(b) * .47, .5 + Math.sin(b) * .47], [.5 + Math.cos(a) * .47, .5 + Math.sin(a) * .47]);
  }
}
// Closed spindle: buds, lavender whorls, the lotus pod wall (r1 = 0 gives a cone).
function spindle(B, count, y0, y1, y2, r0, r1, r2, turn = 0) {
  for (let i = 0; i < count; i++) {
    const a = turn + i * TAU / count, b = turn + (i + 1) * TAU / count, u0 = i / count, u1 = (i + 1) / count;
    const p = (ang, rad, y) => [Math.cos(ang) * rad, y, Math.sin(ang) * rad];
    if (r0 > 0) B.quad(p(a, r0, y0), p(b, r0, y0), p(b, r1, y1), p(a, r1, y1), [u0, 0], [u1, 0], [u1, .5], [u0, .5]);
    else B.tri(p(a, 0, y0), p(b, r1, y1), p(a, r1, y1), [(u0 + u1) / 2, 0], [u1, .5], [u0, .5]);
    if (r2 > 0) B.quad(p(a, r1, y1), p(b, r1, y1), p(b, r2, y2), p(a, r2, y2), [u0, .5], [u1, .5], [u1, 1], [u0, 1]);
    else if (y2 !== y1) B.tri(p(a, r1, y1), p(b, r1, y1), p(a, 0, y2), [u0, .5], [u1, .5], [(u0 + u1) / 2, 1]);
  }
}

const BLOOM = {
  rose(B, lite) {
    B.use('rose'); ring(B, 5, 0, {r0: .006, len: .037, w: .044, a0: .5, a1: 1.2, segs: lite ? 1 : 2});
    ring(B, lite ? 4 : 5, .63, {r0: .004, y0: .004, len: .032, w: .035, a0: .98, a1: 1.42, segs: 1});
    B.use('rose_in'); if (!lite) ring(B, 4, .3, {r0: .002, y0: .008, len: .027, w: .025, a0: 1.3, a1: 1.6, segs: 1});
    spindle(B, 3, .012, .012, .036, 0, .009, 0, .4);
  },
  sunflower(B, lite) {
    B.use('sepal'); spindle(B, lite ? 4 : 6, -.016, 0, 0, 0, .026, 0);
    B.use('sun'); ring(B, lite ? 9 : 13, 0, {r0: .017, len: .034, w: .017, a0: .1, a1: -.12, f: .45, cup: .12, segs: 1});
    if (!lite) ring(B, 8, .24, {r0: .015, y0: .003, len: .027, w: .016, a0: .34, a1: .12, f: .45, cup: .12, segs: 1});
    B.use('sun_disc'); disc(B, lite ? 6 : 8, .021, .004, .007);
  },
  lily(B, lite) {
    B.use('lily'); ring(B, 3, 0, {r0: .004, len: .078, w: .03, a0: 1.02, a1: .05, f: .6, cup: .18, segs: lite ? 1 : 2});
    ring(B, 3, TAU / 6, {r0: .003, y0: .002, len: .07, w: .026, a0: 1.12, a1: .2, f: .6, cup: .18, segs: lite ? 1 : 2});
    for (let i = 0; i < (lite ? 3 : 5); i++) {
      const a = i * TAU / (lite ? 3 : 5) + .5, x = Math.cos(a), z = Math.sin(a);
      B.use('lav_stem'); B.tri([0, .004, 0], [x * .017 + z * .002, .05, z * .017 - x * .002], [x * .017 - z * .002, .05, z * .017 + x * .002], [.5, 0], [0, 1], [1, 1]);
      B.use('anther'); B.quad([x * .011, .05, z * .011], [x * .017 + z * .006, .055, z * .017 - x * .006], [x * .023, .052, z * .023], [x * .017 - z * .006, .047, z * .017 + x * .006], [0, 0], [1, 0], [1, 1], [0, 1]);
    }
  },
  lily_bud(B, lite) { B.use('bud_lily'); spindle(B, lite ? 3 : 4, 0, .03, .085, .004, .0115, 0, .3); },
  daisy(B, lite) {
    B.use('daisy'); ring(B, lite ? 8 : 12, 0, {r0: .008, len: .024, w: .0115, a0: .12, a1: -.06, f: .6, cup: .12, segs: 1});
    B.use('daisy_eye'); disc(B, lite ? 5 : 6, .0095, .003, .006);
  },
  lavender(B, lite) {
    B.use('lav_stem'); B.quad([-.0025, -.03, 0], [.0025, -.03, 0], [.0025, .03, 0], [-.0025, .03, 0], [0, 0], [1, 0], [1, 1], [0, 1]);
    B.use('lavender');
    if (lite) return spindle(B, 4, .022, .05, .112, .004, .0105, 0, .3);
    spindle(B, 4, .022, .036, .052, .004, .0115, .006, 0); spindle(B, 4, .05, .064, .08, .005, .0105, .005, .785);
    spindle(B, 4, .078, .09, .114, .004, .008, 0, 0);
  },
  lotus(B, lite) {
    B.use('lotus'); ring(B, lite ? 7 : 8, 0, {r0: .008, len: .062, w: .04, a0: .42, a1: .95, f: .5, cup: .2, segs: lite ? 1 : 2});
    ring(B, lite ? 5 : 7, .4, {r0: .007, y0: .004, len: .056, w: .034, a0: .9, a1: 1.3, f: .5, cup: .2, segs: lite ? 1 : 2});
    B.use('lotus_in'); if (!lite) ring(B, 5, .9, {r0: .011, y0: .006, len: .042, w: .026, a0: 1.22, a1: 1.5, f: .5, segs: 1});
    B.use('pod_side'); spindle(B, lite ? 5 : 6, 0, .022, .022, .008, .0155, 0);
    B.use('pod_top'); disc(B, lite ? 5 : 6, .0155, .022, .002);
  },
  lotus_bud(B, lite) { B.use('bud_lotus'); spindle(B, lite ? 4 : 5, 0, .034, .09, .005, .023, 0, .2); },
  lotus_pod(B, lite) {
    B.use('pod_side'); spindle(B, lite ? 5 : 8, 0, .04, .04, .004, .027, 0);
    B.use('pod_top'); disc(B, lite ? 5 : 8, .027, .04, .003);
  },
  lotus_leaf(B, lite) { B.use('lotus_leaf'); disc(B, lite ? 8 : 10, .068, .014, -.014, .006); },
  phuong(B, lite) {
    B.use('phuong'); for (let i = 0; i < 4; i++) petal(B, (i + 1) * TAU / 5, {r0: .003, len: .04, w: .03, a0: .2, a1: .46, f: .72, cup: .16, segs: lite ? 1 : 2});
    B.use('phuong_std'); petal(B, 0, {r0: .003, y0: .002, len: .043, w: .032, a0: .62, a1: .9, f: .7, cup: .2, segs: lite ? 1 : 2});
    B.use('stamen_red');
    for (let i = 0; i < (lite ? 2 : 4); i++) { const a = 1.9 + i * 1.1, x = Math.cos(a), z = Math.sin(a); B.tri([-z * .003, .002, x * .003], [z * .003, .002, -x * .003], [x * .02, .036, z * .02], [0, 0], [1, 0], [.5, 1]); }
  },
  phuong_bud(B, lite) { B.use('bud_phuong'); spindle(B, lite ? 3 : 4, 0, .012, .026, .003, .0105, 0, .5); },
  gyp(B, lite) { B.use('gyp'); disc(B, lite ? 4 : 6, .021, .004, .009); },
  mini_daisy(B, lite) { B.use('mini_daisy'); disc(B, lite ? 4 : 6, .02, .003, .006); },
  leaf(B, lite, tile = 'leaf', len = .07, w = .034) { B.use(tile); petal(B, Math.PI / 2, {len, w, a0: .25, a1: -.25, f: .45, cup: .2, segs: lite ? 1 : 2}); },
  // Feathery flame-tree leaf: an arching rib carrying pairs of narrow leaflet blades.
  feather(B, lite) {
    const pairs = lite ? 3 : 5, len = .125;
    B.use('pinna');
    for (let i = 0; i < pairs; i++) {
      const k = (i + .6) / pairs, z = len * k, y = .03 * Math.sin(k * Math.PI) - .02 * k, l = .05 * (1 - .35 * k);
      for (const side of [-1, 1]) B.quad([0, y, z - .007], [0, y, z + .007], [side * l, y - .012, z + .022], [side * l, y - .012, z + .006], [0, 0], [1, 0], [1, 1], [0, 1]);
    }
    B.use('stem'); B.quad([-.003, 0, 0], [.003, 0, 0], [.002, .008, len], [-.002, .008, len], [0, 0], [1, 0], [1, 1], [0, 1]);
  }
};

// Dome layout: head 0 is the centre front; ring 1 surrounds it; ring 2 fills the back and the sides.
const AXIS = unit([0, Math.cos(.9), Math.sin(.9)]), CENTRE = [0, .135, 0], RADIUS = .118;
// Tall parts (spikes, buds, pods) lean back towards the vertical instead of pointing straight out of the dome.
const UPRIGHT = {lavender: 1.3, lily_bud: .6, lotus_bud: .7, lotus_pod: .5};
function domeDir(theta, phi) {
  const t = [1, 0, 0], b = cross(AXIS, t), c = Math.cos(theta), q = Math.sin(theta);
  return unit([c * AXIS[0] + q * (Math.cos(phi) * t[0] + Math.sin(phi) * b[0]), c * AXIS[1] + q * (Math.cos(phi) * t[1] + Math.sin(phi) * b[1]), c * AXIS[2] + q * (Math.cos(phi) * t[2] + Math.sin(phi) * b[2])]);
}
function domeSlots(count) {
  const slots = [{theta: 0, phi: 0, ring: 0}], first = Math.min(count - 1, 6), second = count - 1 - first;
  for (let i = 0; i < first; i++) slots.push({theta: 52 * DEG, phi: -Math.PI / 2 + (i + .5) * TAU / first, ring: 1});
  for (let i = 0; i < second; i++) slots.push({theta: 80 * DEG, phi: Math.PI / 2 + (i - (second - 1) / 2) * (250 * DEG / second), ring: 2});
  return slots;
}
const onDome = (dir, lift = 0) => [CENTRE[0] + dir[0] * (RADIUS + lift), CENTRE[1] + dir[1] * (RADIUS + lift), CENTRE[2] + dir[2] * (RADIUS + lift)];
function heads(B, lite, kinds, {big = 1.3, scale = 1, lift = 0} = {}) {
  domeSlots(kinds.length).forEach((slot, i) => {
    const dir = domeDir(slot.theta, slot.phi), kind = kinds[i], up = UPRIGHT[kind] ?? 0;
    B.at(onDome(dir, lift - (slot.ring === 2 ? .012 : 0) - (up ? .02 : 0)), [dir[0], dir[1] + up, dir[2]], scale * (i ? 1 : big) * (kind === 'lavender' ? .8 : 1), i * 1.7);
    BLOOM[kind](B, lite);
  });
}
function fillers(B, lite, kind, inner, outer, scale = 1, lift = .012) {
  for (let i = 0; i < inner; i++) { const dir = domeDir(27 * DEG, i * TAU / inner + .4); B.at(onDome(dir, lift), dir, scale, i); BLOOM[kind](B, lite); }
  for (let i = 0; i < outer; i++) { const dir = domeDir(70 * DEG, i * TAU / outer + .1); B.at(onDome(dir, lift - .004), dir, scale, i); BLOOM[kind](B, lite); }
}
function rimLeaves(B, lite, count, tile, len, w, theta = 98) {
  for (let i = 0; i < count; i++) {
    const phi = i * TAU / count + .26, dir = domeDir(theta * DEG, phi), out = unit([dir[0], dir[1] + .75, dir[2]]);
    B.at(onDome(dir, -.035), out, 1, 0); B.use(tile);
    petal(B, 0, {len, w, a0: Math.PI / 2 - .25, a1: Math.PI / 2 - .7, f: .45, cup: .2, segs: lite ? 1 : 2});
  }
}
const ARRANGE = [
  (B, lite) => { rimLeaves(B, lite, lite ? 4 : 5, 'leaf', .075, .04); heads(B, lite, Array(lite ? 8 : 9).fill('rose'), {scale: 1.3, big: 1.22}); fillers(B, lite, 'gyp', lite ? 3 : 4, lite ? 4 : 6); },
  (B, lite) => { rimLeaves(B, lite, lite ? 4 : 6, 'leaf_broad', .085, .06); heads(B, lite, Array(7).fill('sunflower'), {scale: 1.02, big: 1.25}); fillers(B, lite, 'mini_daisy', lite ? 3 : 5, lite ? 4 : 6, 1, .02); },
  (B, lite) => {
    rimLeaves(B, lite, lite ? 5 : 8, 'leaf_long', .11, .028, 92);
    heads(B, lite, ['lily', 'lily', 'lily', 'lily_bud', 'lily', 'lily', 'lily_bud', 'lily', 'lily_bud', 'lily'].slice(0, lite ? 8 : 10), {scale: 1.12, big: 1.15, lift: -.02});
  },
  (B, lite) => {
    rimLeaves(B, lite, lite ? 3 : 5, 'leaf', .07, .03);
    heads(B, lite, ['daisy', 'daisy', 'daisy', 'lavender', 'lavender', 'daisy', 'daisy', 'lavender', 'daisy', 'lavender', 'daisy', 'lavender'].slice(0, lite ? 10 : 12), {scale: 1.38, big: 1.2});
    fillers(B, lite, 'daisy', lite ? 2 : 4, lite ? 0 : 4, 1.1, .014);
  },
  (B, lite) => {
    for (const [phi, s] of [[2.2, 1.05], [.75, .9]]) { const dir = domeDir(74 * DEG, phi); B.at(onDome(dir, .012), unit([dir[0], dir[1] + .9, dir[2] + .5]), s, phi); BLOOM.lotus_leaf(B, lite); }
    heads(B, lite, ['lotus', 'lotus_bud', 'lotus', 'lotus_pod', 'lotus_bud', 'lotus', 'lotus_bud', 'lotus_pod'], {scale: 1.06, big: 1.25, lift: -.02});
  },
  (B, lite) => {
    const leaves = lite ? 3 : 5;
    for (let i = 0; i < leaves; i++) {
      const yaw = [0.95, 2.2, -1.9, -.4, 3.3][i], pitch = [.25, .35, .5, .2, .6][i];
      B.at([Math.sin(yaw) * .05, .165 + pitch * .05, Math.cos(yaw) * .05], [Math.sin(yaw) * .25, 1, Math.cos(yaw) * .25], 1.05, 0); BLOOM.feather(B, lite);
    }
    heads(B, lite, ['phuong', 'phuong', 'phuong', 'phuong', 'phuong', 'phuong', 'phuong', 'phuong', 'phuong', 'phuong', 'phuong'].slice(0, lite ? 9 : 11), {scale: 1.32, big: 1.15, lift: -.006});
    fillers(B, lite, 'phuong_bud', lite ? 3 : 5, lite ? 3 : 6, 1.25, .004);
  }
];

// Shared wrap: outer paper with four flared corners (front edge dips), a lighter inner sheet standing tall at the back.
const wrapRadius = y => (y <= 0 ? .014 + (y + .12) / .12 * .026 : .04 + y / .1 * .05);
function wrap(B, lite, index) {
  const N = lite ? 8 : 12, step = N / 4;
  const front = a => (1 + Math.sin(a)) / 2;
  const sheet = (tile, turn, low, lowR, top, flare) => {
    B.use(tile);
    for (let i = 0; i < N; i++) {
      const j = i + 1, a = turn + i * TAU / N, b = turn + j * TAU / N, u0 = i % 2, u1 = j % 2;
      const pa = [Math.cos(a) * lowR, low, Math.sin(a) * lowR], pb = [Math.cos(b) * lowR, low, Math.sin(b) * lowR];
      const ta = top(a, i % step === 0), tb = top(b, j % step === 0), ra = flare(a, i % step === 0), rb = flare(b, j % step === 0);
      const v = (low + .12) / .27;
      if (low > -.1 && tile.startsWith('paper')) B.tri([0, -.12, 0], pb, pa, [.5, 0], [u1, v], [u0, v]);
      B.quad(pa, pb, [Math.cos(b) * rb, tb, Math.sin(b) * rb], [Math.cos(a) * ra, ta, Math.sin(a) * ra], [u0, v], [u1, v], [u1, 1], [u0, 1]);
    }
  };
  B.at([0, 0, 0]);
  sheet('inner' + index, 0, .03, wrapRadius(.03) * .9, (a, corner) => .095 + .11 * (1 - front(a)) + (corner ? .03 * (1 - .8 * front(a)) : 0), (a, corner) => .082 + (corner ? .018 : 0));
  sheet('paper' + index, TAU / 8, 0, wrapRadius(0), (a, corner) => (corner ? .132 + .03 * (1 - front(a)) : .1 - .02 * front(a) + .035 * (1 - front(a))), (a, corner) => (corner ? .126 : .088));
}
function bow(B, lite, index) {
  const N = lite ? 6 : 8, y0 = .02, y1 = .04, r0 = wrapRadius(y0) + .004, r1 = wrapRadius(y1) + .004;
  B.at([0, 0, 0]).use('ribbon' + index);
  for (let i = 0; i < N; i++) {
    const a = i * TAU / N, b = (i + 1) * TAU / N;
    B.quad([Math.cos(a) * r0, y0, Math.sin(a) * r0], [Math.cos(b) * r0, y0, Math.sin(b) * r0], [Math.cos(b) * r1, y1, Math.sin(b) * r1], [Math.cos(a) * r1, y1, Math.sin(a) * r1], [0, i % 2], [0, (i + 1) % 2], [1, (i + 1) % 2], [1, i % 2]);
  }
  const z = r1 + .006, k = [0, .03, z];
  for (const s of [-1, 1]) {
    const top = [s * .058, .072, z + .004], far = [s * .086, .04, z - .008], low = [s * .054, .01, z + .004], mid = [s * .05, .04, z + .022];
    if (lite) { B.tri(k, top, far, [.5, 0], [0, .7], [.5, 1]); B.tri(k, far, low, [.5, 0], [.5, 1], [1, .7]); }
    else { B.tri(k, top, mid, [.5, 0], [0, .7], [.5, .6]); B.tri(top, far, mid, [0, .7], [.5, 1], [.5, .6]); B.tri(far, low, mid, [.5, 1], [1, .7], [.5, .6]); B.tri(low, k, mid, [1, .7], [.5, 0], [.5, .6]); }
    const zt = wrapRadius(-.06) + .03;
    B.quad([s * .002, .03, z + .002], [s * .018, .022, z + .004], [s * .056, -.066, zt], [s * .03, -.082, zt + .006], [0, 0], [1, 0], [1, 1], [0, 1]);
  }
  const e = .012;
  if (lite) B.quad([-e, .03 - e, z + .006], [e, .03 - e, z + .006], [e, .03 + e, z + .006], [-e, .03 + e, z + .006], [0, 0], [1, 0], [1, 1], [0, 1]);
  else for (let i = 0; i < 4; i++) { const a = i * TAU / 4 + .785, b = a + TAU / 4; B.tri([0, .03, z + .014], [Math.cos(a) * e * 1.3, .03 + Math.sin(a) * e * 1.3, z], [Math.cos(b) * e * 1.3, .03 + Math.sin(b) * e * 1.3, z], [.45, .5], [.2, 0], [.8, 0]); }
}
function core(B, lite) {
  const N = lite ? 5 : 6; B.at([CENTRE[0], CENTRE[1] - .01, CENTRE[2]], AXIS).use('core');
  spindle(B, N, -.05, .035, .084, .058, .074, 0, .2);
}

const cache = new Map();
// Pure arrays (positions, uvs, flat normals); no THREE needed. Cached per design and tier class.
export function buildBouquetGeometry(design = 0, tier = 2) {
  const index = bouquetDesignIndex(design), lite = Number(tier) <= 1, key = index + (lite ? 'L' : 'F');
  if (!cache.has(key)) {
    const B = builder();
    wrap(B, lite, index); bow(B, lite, index); core(B, lite); ARRANGE[index](B, lite);
    const positions = new Float32Array(B.pos), uvs = new Float32Array(B.uv), normals = new Float32Array(positions.length);
    for (let i = 0; i < positions.length; i += 9) {
      const p = positions, n = unit(cross([p[i + 3] - p[i], p[i + 4] - p[i + 1], p[i + 5] - p[i + 2]], [p[i + 6] - p[i], p[i + 7] - p[i + 1], p[i + 8] - p[i + 2]]));
      for (let k = 0; k < 9; k += 3) { normals[i + k] = n[0]; normals[i + k + 1] = n[1]; normals[i + k + 2] = n[2]; }
    }
    cache.set(key, Object.freeze({index, lite, positions, uvs, normals, triangles: positions.length / 9}));
  }
  return cache.get(key);
}

const atlases = new WeakMap();
function sharedAtlas(THREE, canvas, size) {
  let bySize = atlases.get(THREE); if (!bySize) atlases.set(THREE, bySize = new Map());
  let entry = bySize.get(size);
  if (!entry) {
    const c = canvas(); c.width = size; c.height = size;
    // A 2D context that cannot draw must not break the gift: the bouquet then keeps a plain texture.
    try { drawBouquetAtlas(c.getContext('2d'), size); } catch { /* plain atlas */ }
    const texture = new THREE.CanvasTexture(c); texture.colorSpace = THREE.SRGBColorSpace; texture.anisotropy = 4;
    bySize.set(size, entry = {texture, users: 0, release() { if (--entry.users <= 0) { texture.dispose(); bySize.delete(size); } }});
  }
  entry.users++; return entry;
}
function readTier(tier) {
  const n = Number(tier ?? globalThis.__hp?.tier);
  return Number.isFinite(n) ? n : 2;
}
// Static display (the flower stall): several bouquets baked into one mesh that uses the shared atlas.
// Always the light meshes; items = [{design, position: [x, y, z], yaw = 0, scale = 1}] in the parent's space.
export function createBouquetDisplay({THREE, canvas = () => document.createElement('canvas'), tier, items = []} = {}) {
  const level = readTier(tier), atlas = sharedAtlas(THREE, canvas, bouquetAtlasSize(level));
  const parts = items.map(item => buildBouquetGeometry(item.design, 1)), triangles = parts.reduce((n, d) => n + d.triangles, 0);
  const positions = new Float32Array(triangles * 9), uvs = new Float32Array(triangles * 6), normals = new Float32Array(triangles * 9);
  let at = 0;
  items.forEach((item, k) => {
    const d = parts[k], c = Math.cos(item.yaw ?? 0), s = Math.sin(item.yaw ?? 0), size = item.scale ?? 1, [px, py, pz] = item.position;
    for (let i = 0; i < d.positions.length; i += 3) {
      const x = d.positions[i] * size, y = d.positions[i + 1] * size, z = d.positions[i + 2] * size, nx = d.normals[i], nz = d.normals[i + 2], o = at * 9 + i;
      positions[o] = px + x * c + z * s; positions[o + 1] = py + y; positions[o + 2] = pz - x * s + z * c;
      normals[o] = nx * c + nz * s; normals[o + 1] = d.normals[i + 1]; normals[o + 2] = -nx * s + nz * c;
    }
    uvs.set(d.uvs, at * 6); at += d.triangles;
  });
  const material = new THREE.MeshStandardMaterial({map: atlas.texture, roughness: .85, metalness: 0, side: THREE.DoubleSide});
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geometry.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  geometry.computeBoundingBox(); geometry.computeBoundingSphere();
  const mesh = new THREE.Mesh(geometry, material); mesh.name = 'nq_bouquet_display'; mesh.castShadow = false; mesh.receiveShadow = false;
  let live = true;
  return {mesh, triangles, atlasSize: bouquetAtlasSize(level),
    dispose() { if (!live) return; live = false; mesh.removeFromParent(); geometry.dispose(); material.dispose(); atlas.release(); }};
}
// createBouquet({THREE, canvas}) still works as in GESTURE1; `design` (0-5 or key) and `tier` are optional.
export function createBouquet({THREE, canvas = () => document.createElement('canvas'), design = 0, tier} = {}) {
  const level = readTier(tier), data = buildBouquetGeometry(design, level), atlas = sharedAtlas(THREE, canvas, bouquetAtlasSize(level));
  const material = new THREE.MeshStandardMaterial({map: atlas.texture, roughness: .82, metalness: 0, side: THREE.DoubleSide, transparent: true});
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(data.positions, 3));
  geometry.setAttribute('uv', new THREE.BufferAttribute(data.uvs, 2));
  geometry.setAttribute('normal', new THREE.BufferAttribute(data.normals, 3));
  material.forceSinglePass = true; // double-sided + transparent would otherwise cost two draw calls per bouquet
  const mesh = new THREE.Mesh(geometry, material); mesh.name = 'nq_gesture_bouquet'; mesh.frustumCulled = false;
  let live = true;
  return {mesh, triangles: data.triangles, design: BOUQUET_DESIGNS[data.index], atlasSize: bouquetAtlasSize(level),
    dispose() { if (!live) return; live = false; mesh.removeFromParent(); geometry.dispose(); material.dispose(); atlas.release(); }};
}
