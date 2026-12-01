// js/landing_tri_an.js — "Tri ân 20/11" edition of the landing page (Trường THPT Ngô Quyền). LANDING1.
//
// TRAILER (3:4 portrait video). The slot #triAnTrailer stays hidden while TRI_AN_TRAILER_SRC is ''. To show it:
//   1. put the file at e.g. assets/brand/trailer/tri_an_3x4.mp4 (H.264 + AAC, faststart, <= 8 MB; build cap 25 MiB);
//   2. set TRI_AN_TRAILER_SRC below to that same-origin relative path (.mp4 or .webm only);
//   3. add ONE include to tools/pages_manifest.json (no existing glob ships video):
//        {"glob": "assets/brand/trailer/tri_an_3x4.mp4", "why": "LANDING1 trailer 20/11, own footage"}
// Nothing else changes: the module unhides the slot, paints the poster, and only creates the <video> on click.
//
// Light module: no imports, no WebGL, no network, no storage. js/brand.js imports it ONLY when
// js/ui3/tri_an_season.js has put class "tri-an" on <html> (dynamic import, errors swallowed: the landing and its
// #brandPlay entry keep working without it).
//
// What it does: paints the hero artwork (same "Chàm phượng" ornament as js/nq/tex/tribute_faces.js: flame-tree
// sprays, open book, light rays; copied here because that module imports content tables and the UiText helpers)
// on one <canvas> after first paint; keeps the ceremony strip in step with the device clock in Vietnam time; paints
// the six small card icons; shows the trailer slot when TRI_AN_TRAILER_SRC is set.
// All lettering stays HTML (never canvas text here, never SVG text). Nothing moves except five CSS petals.
//
// LANDING2 (19/11/2026): symbols of the city. A skyline band (Nhà hát lớn, cầu Hoàng Văn Thụ, cảng, tượng Lê Chân,
// Nhà Kèn, phượng, a lighthouse) is drawn INTO the hero canvas, behind the book, once its WebP has loaded; if it
// never loads the hero is simply the cloth, the sprays and the book as before. Artwork and prompts:
// assets/brand/tri-an/SOURCES.md. The six round vignettes (row #triAnSymbols) are built here too, lazy <img> plus a
// caption each, and the row is unhidden only then: index.html carries an empty hidden slot, so outside the season
// (or if this module fails) nothing of it shows or loads. Their captions live in TRI_AN_SYMBOLS, not in js/brand.js:
// the front door (index.html + brand.js) has a pinned transfer budget (tests/ld_invite.test.mjs).
//
// Exports for tests: TRI_AN_TRAILER_SRC, TRI_AN_SKYLINE, TRI_AN_SYMBOLS, TRI_AN_SCHEDULE, triAnEventState, paintTriAnHero, paintTriAnPoster,
// paintTriAnIcon, mountTriAn.

export const TRI_AN_TRAILER_SRC = '';

// Skyline files: [file, quay line as a share of the image height, water colour under the quay]. The two numbers per
// file are printed by tools/landing_symbols_pack.py. "stacked" = phone and tablet (landmarks centred), "wide" =
// desktop (open centre for the book).
export const TRI_AN_SKYLINE = Object.freeze({
  dir: 'assets/brand/tri-an/',
  stacked: Object.freeze({ day: Object.freeze(['skyline-day.webp', .8049, '#063261']), night: Object.freeze(['skyline-night.webp', .7966, '#07295F']) }),
  wide: Object.freeze({ day: Object.freeze(['skyline-wide-day.webp', .7989, '#0D3A73']), night: Object.freeze(['skyline-wide-night.webp', .7851, '#102A51']) }),
});

// Vignette row "Thành phố Hoa Phượng Đỏ": file in TRI_AN_SKYLINE.dir + caption (the landmark keeps its real name).
export const TRI_AN_SYMBOLS = Object.freeze({
  title: Object.freeze({ vi: 'Thành phố Hoa Phượng Đỏ', en: 'The City of Red Flamboyants' }),
  items: Object.freeze([
    Object.freeze({ file: 'sym-nhahat.webp', vi: 'Nhà hát lớn', en: 'The Opera House' }),
    Object.freeze({ file: 'sym-cau.webp', vi: 'Cầu Hoàng Văn Thụ', en: 'Hoàng Văn Thụ Bridge' }),
    Object.freeze({ file: 'sym-cang.webp', vi: 'Cảng và cần cẩu', en: 'Port and cranes' }),
    Object.freeze({ file: 'sym-lechan.webp', vi: 'Tượng đài Nữ tướng Lê Chân', en: 'Statue of General Lê Chân' }),
    Object.freeze({ file: 'sym-nhaken.webp', vi: 'Nhà Kèn', en: 'Nhà Kèn bandstand' }),
    Object.freeze({ file: 'sym-phuong.webp', vi: 'Hoa phượng', en: 'Flamboyant blossoms' }),
  ]),
});

const TAU = Math.PI * 2, D = Math.PI / 180, MIN = 60000, DAY_MS = 86400000, VN = 7 * 3600000;

// Mirrors content/nq/ceremony.json (ceremonyDay, sessions, gatherLeadMin, durationMin, phases). Pin with a test.
export const TRI_AN_SCHEDULE = Object.freeze({
  year: 2026, month: 11, day: 20, gatherLeadMin: 10, durationMin: 20,
  sessions: Object.freeze(['07:30', '12:00', '17:30', '19:30', '21:00']),
  phases: Object.freeze([['flag', 0, 4], ['speech', 4, 8], ['show', 8, 16], ['flowers', 16, 18], ['confetti', 18, 20]]),
});
const KIND_KEY = { before: 'taBefore', tomorrow: 'taTomorrow', today: 'taToday', gather: 'taGather', live: 'taLive', done: 'taDone' };
const PHASE_KEY = { flag: 'taPhaseFlag', speech: 'taPhaseSpeech', show: 'taPhaseShow', flowers: 'taPhaseFlowers', confetti: 'taPhaseClosing' };
const MARK_KEY = { done: 'taMarkDone', live: 'taMarkLive', next: 'taMarkNext' };

/** Pure: where the ceremony day stands at `nowMs` (epoch ms). kind: before | tomorrow | today | gather | live | next | done. */
export function triAnEventState(nowMs, S = TRI_AN_SCHEDULE) {
  const day0 = Date.UTC(S.year, S.month - 1, S.day) - VN, marks = S.sessions.map(() => 'future');
  const out = (kind, session = null, phase = null, minutes = 0) => ({ kind, session, phase, minutes, marks });
  if (!(nowMs >= day0)) return out(nowMs >= day0 - DAY_MS ? 'tomorrow' : 'before');
  for (let i = 0; i < S.sessions.length; i++) {
    const start = day0 + (Number(S.sessions[i].slice(0, 2)) * 60 + Number(S.sessions[i].slice(3))) * MIN;
    if (nowMs >= start + S.durationMin * MIN) { marks[i] = 'done'; continue; }
    const minutes = Math.max(1, Math.ceil((start - nowMs) / MIN));
    if (nowMs < start) { marks[i] = 'next'; return out(nowMs >= start - S.gatherLeadMin * MIN ? 'gather' : i ? 'next' : 'today', i, null, minutes); }
    marks[i] = 'live';
    const elapsed = (nowMs - start) / MIN, phase = S.phases.find(p => elapsed >= p[1] && elapsed < p[2]);
    return out('live', i, phase ? phase[0] : null);
  }
  return out('done');
}

// ---------------------------------------------------------------------------------------------------------
// Palette and ornament: copied from the "cham" style of js/nq/tex/tribute_faces.js (full-detail branch) so the
// page art is the same artwork as the stage backdrop in the game. Keep the two in step if either changes.
const P_DAY = {
  glow: '255,214,150', ray: '255,222,160', field0: '#2C3A7C', field1: '#1C2557', frame: '#E9C36C', frameSoft: 'rgba(233,195,108,0.55)',
  petal: '#E9573F', petalLight: '#F78A63', petalDark: '#B5362B', standard: '#FFEBC8', stamen: '#F7CD62',
  leaf: '#62AC7C', leafDark: '#3E8160', stem: '#7A5A3C', ribbon: '#D94C38',
  page: '#F8EBC9', pageShade: '#DCC48F', cover: '#C2912F', pageLine: 'rgba(120,96,52,0.55)', cream: '#FFF6DF', sky: '#DADFF6',
};
const P_NIGHT = {
  ...P_DAY, glow: '255,190,110', ray: '255,200,120', field0: '#1F2A62', field1: '#11173B', frame: '#F0B95A', frameSoft: 'rgba(240,185,90,0.5)',
  petal: '#E2553F', petalLight: '#F58A5E', petalDark: '#A93327', standard: '#FFE3B4', stamen: '#F9C452',
  leaf: '#4E9A72', leafDark: '#2F6E54', ribbon: '#CF4635',
  page: '#F1DBA6', pageShade: '#CDAE72', cover: '#B58226', cream: '#FFEFCB', sky: '#C9CEEC', wash: '255,186,104',
};
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
function mulberry(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
function rr(ctx, x, y, w, h, r) {
  const q = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath(); ctx.moveTo(x + q, y);
  ctx.lineTo(x + w - q, y); ctx.arcTo(x + w, y, x + w, y + q, q);
  ctx.lineTo(x + w, y + h - q); ctx.arcTo(x + w, y + h, x + w - q, y + h, q);
  ctx.lineTo(x + q, y + h); ctx.arcTo(x, y + h, x, y + h - q, q);
  ctx.lineTo(x, y + q); ctx.arcTo(x, y, x + q, y, q); ctx.closePath();
}
function petalPath(ctx, r, wide) {
  ctx.beginPath(); ctx.moveTo(0, 0);
  ctx.bezierCurveTo(r * .26, -r * .04, r * .30, -r * wide * .92, r * .62, -r * wide);
  ctx.bezierCurveTo(r * .88, -r * wide * 1.02, r * 1.04, -r * wide * .5, r, 0);
  ctx.bezierCurveTo(r * 1.04, r * wide * .5, r * .88, r * wide * 1.02, r * .62, r * wide);
  ctx.bezierCurveTo(r * .30, r * wide * .92, r * .26, r * .04, 0, 0); ctx.closePath();
}
// Flame-tree blossom (hoa phượng): four spoon petals, one pale streaked standard petal, gold stamens.
function drawPhuong(ctx, x, y, r, rotDeg, P) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rotDeg * D);
  ctx.fillStyle = P.leafDark;
  for (let i = 0; i < 5; i++) { ctx.save(); ctx.rotate((-54 + i * 72) * D); ctx.beginPath(); ctx.ellipse(r * .3, 0, r * .3, r * .075, 0, 0, TAU); ctx.fill(); ctx.restore(); }
  for (const a of [54, 126, -18, -162]) {
    ctx.save(); ctx.rotate(a * D); petalPath(ctx, r, .37);
    const g = ctx.createLinearGradient(0, 0, r, 0); g.addColorStop(0, P.petalDark); g.addColorStop(.5, P.petal); g.addColorStop(1, P.petalLight);
    ctx.fillStyle = g; ctx.fill();
    ctx.strokeStyle = P.petalDark; ctx.globalAlpha = .5; ctx.lineWidth = r * .03; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(r * .2, 0); ctx.quadraticCurveTo(r * .5, r * .05, r * .86, 0); ctx.stroke(); ctx.globalAlpha = 1;
    ctx.restore();
  }
  ctx.save(); ctx.rotate(-90 * D); petalPath(ctx, r * .98, .40); ctx.fillStyle = P.standard; ctx.fill();
  ctx.strokeStyle = P.petal; ctx.lineCap = 'round'; ctx.lineWidth = r * .04;
  for (const [dy, len] of [[-.2, .42], [-.1, .56], [0, .62], [.1, .56], [.2, .42]]) {
    ctx.beginPath(); ctx.moveTo(r * .26, r * dy * .45); ctx.lineTo(r * (.26 + len * .72), r * dy * 1.25); ctx.stroke();
  }
  ctx.restore();
  ctx.strokeStyle = P.stamen; ctx.fillStyle = P.stamen; ctx.lineWidth = r * .026; ctx.lineCap = 'round';
  for (let i = 0; i < 6; i++) {
    const a = (28 + i * 25) * D, ex = Math.cos(a) * r * .8, ey = Math.sin(a) * r * .8;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(ex * .35 - ey * .22, ey * .35 + ex * .22, ex, ey); ctx.stroke();
    ctx.beginPath(); ctx.arc(ex, ey, r * .045, 0, TAU); ctx.fill();
  }
  ctx.beginPath(); ctx.arc(0, 0, r * .12, 0, TAU); ctx.fill();
  ctx.restore();
}
// Feathery compound leaf of the flame tree: a curved midrib with paired leaflets.
function drawFrond(ctx, x, y, len, angDeg, curl, P) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(angDeg * D);
  for (let i = 0; i < 12; i++) {
    const t = .14 + .86 * i / 11, px = len * t, py = curl * len * 4 * t * (1 - t), a = Math.atan2(curl * 4 * (1 - 2 * t), 1);
    const l = len * (.06 + .17 * Math.sin(Math.PI * Math.pow(t, .8)));
    for (const sgn of [-1, 1]) {
      ctx.save(); ctx.translate(px, py); ctx.rotate(a + sgn * 58 * D); ctx.fillStyle = sgn < 0 ? P.leaf : P.leafDark;
      ctx.beginPath(); ctx.ellipse(l * .52, 0, l * .5, l * .18, 0, 0, TAU); ctx.fill(); ctx.restore();
    }
  }
  ctx.strokeStyle = P.leafDark; ctx.lineWidth = len * .016; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(len / 2, 2 * curl * len, len, 0); ctx.stroke();
  ctx.restore();
}
// The "flank" spray of the stage backdrop, in unit space (y up is negative): grows out of a bottom corner.
const FLANK = Object.freeze({
  stems: [[.02, -.02, .02, -.46, .34, -.76], [.02, -.02, .30, -.34, .64, -.21]],
  leaves: [[.03, -.03, .82, -84, .10], [.05, -.05, .88, -63, .08], [.06, -.04, .80, -41, -.06], [.05, -.02, .74, -21, -.10], [.03, -.01, .52, -5, -.08]],
  flowers: [[.17, -.19, .150, 10], [.31, -.41, .135, -10], [.11, -.46, .120, 40], [.39, -.14, .120, -25], [.55, -.27, .100, 20], [.22, -.68, .098, 5], [.63, -.08, .085, -40]],
  buds: [[.36, -.80, .034], [.45, -.57, .038], [.71, -.22, .034], [.12, -.87, .03]],
  petals: [[.64, -.63, .046, 30], [.82, -.43, .04, -50], [.50, -.93, .036, 80], [.93, -.17, .036, 10]],
});
function drawSpray(ctx, x, y, size, flip, P) {
  const c = FLANK;
  ctx.save(); ctx.translate(x, y); ctx.scale(flip ? -size : size, size);
  ctx.strokeStyle = P.stem; ctx.lineCap = 'round'; ctx.lineWidth = .014;
  for (const [x0, y0, cx, cy, x1, y1] of c.stems) { ctx.beginPath(); ctx.moveTo(x0, y0); ctx.quadraticCurveTo(cx, cy, x1, y1); ctx.stroke(); }
  for (const [lx, ly, len, ang, curl] of c.leaves) drawFrond(ctx, lx, ly, len, ang, curl, P);
  for (const [bx, by, br] of c.buds) {
    ctx.fillStyle = P.leafDark; ctx.beginPath(); ctx.arc(bx, by, br, 0, TAU); ctx.fill();
    ctx.fillStyle = P.petalDark; ctx.beginPath(); ctx.arc(bx + br * .25, by - br * .25, br * .62, 0, TAU); ctx.fill();
  }
  for (let i = c.flowers.length - 1; i >= 0; i--) { const [fx, fy, fr, rot] = c.flowers[i]; drawPhuong(ctx, fx, fy, fr, rot, P); }
  for (const [px, py, pr, rot] of c.petals) {
    ctx.save(); ctx.translate(px, py); ctx.rotate(rot * D); petalPath(ctx, pr, .4); ctx.fillStyle = P.petal; ctx.globalAlpha = .85; ctx.fill(); ctx.restore();
  }
  ctx.restore();
}
function drawBook(ctx, cx, cy, w, P) {
  ctx.save(); ctx.translate(cx, cy);
  ctx.fillStyle = P.cover; ctx.beginPath(); ctx.moveTo(-.53 * w, -.215 * w); ctx.lineTo(-.53 * w, .09 * w);
  ctx.quadraticCurveTo(-.26 * w, .0, 0, .14 * w); ctx.quadraticCurveTo(.26 * w, 0, .53 * w, .09 * w); ctx.lineTo(.53 * w, -.215 * w); ctx.closePath(); ctx.fill();
  for (const sgn of [-1, 1]) {
    ctx.beginPath(); ctx.moveTo(0, -.20 * w); ctx.quadraticCurveTo(sgn * .25 * w, -.34 * w, sgn * .5 * w, -.25 * w);
    ctx.lineTo(sgn * .5 * w, .05 * w); ctx.quadraticCurveTo(sgn * .25 * w, -.04 * w, 0, .10 * w); ctx.closePath();
    const g = ctx.createLinearGradient(0, 0, sgn * .5 * w, 0); g.addColorStop(0, P.pageShade); g.addColorStop(.22, P.page); g.addColorStop(1, P.page);
    ctx.fillStyle = g; ctx.fill();
    ctx.strokeStyle = P.pageLine; ctx.lineWidth = Math.max(w * .006, .6); ctx.lineCap = 'round';
    for (let i = 0; i < 4; i++) { const y = (-.135 + i * .05) * w; ctx.beginPath(); ctx.moveTo(sgn * .07 * w, y); ctx.quadraticCurveTo(sgn * .26 * w, y - .105 * w, sgn * .44 * w, y - .045 * w); ctx.stroke(); }
  }
  ctx.strokeStyle = P.cover; ctx.lineWidth = Math.max(w * .012, 1); ctx.beginPath(); ctx.moveTo(0, -.20 * w); ctx.lineTo(0, .10 * w); ctx.stroke();
  ctx.fillStyle = P.ribbon; ctx.beginPath(); ctx.moveTo(.035 * w, .085 * w); ctx.lineTo(.085 * w, .075 * w); ctx.lineTo(.085 * w, .215 * w);
  ctx.lineTo(.06 * w, .19 * w); ctx.lineTo(.035 * w, .215 * w); ctx.closePath(); ctx.fill();
  ctx.restore();
}
function drawRays(ctx, cx, cy, r, count, a0, a1, P, alpha) {
  const g = ctx.createRadialGradient(cx, cy, r * .08, cx, cy, r);
  g.addColorStop(0, `rgba(${P.ray},${alpha})`); g.addColorStop(.55, `rgba(${P.ray},${alpha * .45})`); g.addColorStop(1, `rgba(${P.ray},0)`);
  ctx.fillStyle = g; ctx.beginPath();
  const step = (a1 - a0) / count;
  for (let i = 0; i < count; i++) {
    const a = (a0 + step * (i + .5)) * D, half = step * .27 * D;
    ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(a - half) * r, cy + Math.sin(a - half) * r); ctx.lineTo(cx + Math.cos(a + half) * r, cy + Math.sin(a + half) * r); ctx.closePath();
  }
  ctx.fill();
}
function sparkle(ctx, x, y, r) {
  ctx.beginPath(); ctx.moveTo(x, y - r); ctx.quadraticCurveTo(x + r * .12, y - r * .12, x + r, y); ctx.quadraticCurveTo(x + r * .12, y + r * .12, x, y + r);
  ctx.quadraticCurveTo(x - r * .12, y + r * .12, x - r, y); ctx.quadraticCurveTo(x - r * .12, y - r * .12, x, y - r); ctx.closePath(); ctx.fill();
}
function glow(ctx, x, y, r, rgb, alpha, w, h) {
  const g = ctx.createRadialGradient(x, y, r * .06, x, y, r); g.addColorStop(0, `rgba(${rgb},${alpha})`); g.addColorStop(1, `rgba(${rgb},0)`);
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
}

// Skyline band along the bottom edge. `sky` = { img, ground, water, top }: the quay line sits `base` px above the
// bottom (the ceremony card overlaps part of that water); the band never climbs above `top` (bottom of the copy).
function drawSkyline(ctx, w, h, a, sky, P) {
  const iw = sky.img.naturalWidth || sky.img.width, ih = sky.img.naturalHeight || sky.img.height;
  if (!(iw > 0 && ih > 0 && sky.ground > 0)) return;
  const base = a ? (w <= 700 ? 54 : 62) : 62, room = h - base - (sky.top || 0), rise = sky.ground * ih / iw;
  let dw = a ? Math.max(w, Math.min(w * 1.14, 520)) : Math.min(w * 1.04, 1560);
  if (a) dw = Math.min(dw, room / rise);
  if (!(dw >= 200)) return;
  const dh = dw * ih / iw, gy = h - base, top = gy - dh * sky.ground;
  if (!a) {                                             // desktop: river haze, so the city reads in front of the sprays
    const haze = ctx.createLinearGradient(0, top - dh * .25, 0, gy);
    haze.addColorStop(0, P.field1 + '00'); haze.addColorStop(.55, P.field1 + 'B8'); haze.addColorStop(1, P.field1 + 'E6');
    ctx.fillStyle = haze; ctx.fillRect(0, top - dh * .25, w, gy - top + dh * .25);
  }
  ctx.fillStyle = sky.water; ctx.fillRect(0, gy, w, h - gy);
  ctx.drawImage(sky.img, (w - dw) / 2, top, dw, dh);
}

/**
 * Hero artwork on a transparent canvas (the indigo field itself is a CSS gradient, so nothing flashes before
 * this paints). Draws in CSS pixels under the current transform.
 *   artH > 0  phone / tablet: the art sits in the top `artH` px, the copy starts below it;
 *   artH = 0  desktop: book and sprays sit along the bottom edge, the copy is above them.
 * Centred like the stage backdrop (direction A, chosen 19/11/2026).
 */
export function paintTriAnHero(ctx, w, h, o = {}) {
  const night = !!o.night, P = night ? P_NIGHT : P_DAY, a = o.artH > 0 ? Math.min(o.artH, h) : 0;
  ctx.save(); ctx.clearRect(0, 0, w, h); ctx.beginPath(); ctx.rect(0, 0, w, h); ctx.clip();
  let bx, by, bw, rayR, sprays;
  if (a) {
    const s = clamp(w * .43, 150, 285);
    bw = clamp(w * .37, 132, 260); by = a - bw * .30 - 6; rayR = Math.max(w * .78, a * 1.2);
    bx = w / 2; sprays = [[-4, a - 14, s, false], [w + 4, a - 14, s, true]];
  } else {
    const s = clamp(w * .36, 380, 590);
    bw = clamp(w * .2, 230, 320);
    bx = w / 2; by = h - bw * .34 - 26; rayR = Math.max(w * .52, h * 1.05); sprays = [[-6, h + 6, s, false], [w + 6, h + 6, s, true]];
  }
  glow(ctx, bx, by - bw * .9, Math.max(w, a || h) * .6, P.glow, night ? .13 : .12, w, h);
  drawRays(ctx, bx, by, rayR, 15, -168, -12, P, night ? .13 : .12);
  const far = Math.max(w, h), v = ctx.createRadialGradient(w / 2, h * .45, far * .3, w / 2, h * .45, far * .78);
  v.addColorStop(0, 'rgba(8,10,34,0)'); v.addColorStop(1, `rgba(8,10,34,${night ? .5 : .36})`); ctx.fillStyle = v; ctx.fillRect(0, 0, w, h);
  if (night) { const g = ctx.createLinearGradient(0, 0, 0, h * .36); g.addColorStop(0, `rgba(${P.wash},.08)`); g.addColorStop(1, `rgba(${P.wash},0)`); ctx.fillStyle = g; ctx.fillRect(0, 0, w, h * .36); }
  const R = mulberry(2011); ctx.fillStyle = `rgba(${P.ray},0.55)`;
  for (let i = 0; i < 12; i++) { const side = i % 2 ? 1 : -1; sparkle(ctx, bx + side * bw * (.42 + R() * 1.05), by - bw * (.02 + R() * (a ? .78 : .46)), bw * (.012 + R() * .02)); }
  for (const [x, y, size, flip] of sprays) drawSpray(ctx, x, y, size, flip, P);
  if (o.sky && o.sky.img) drawSkyline(ctx, w, h, a, o.sky, P);
  glow(ctx, bx, by - bw * .08, bw * .78, P.glow, night ? .30 : .22, w, h);
  drawBook(ctx, bx, by, bw, P);
  ctx.restore();
}

/** Poster frame of the trailer slot (3:4 portrait): the stage backdrop without lettering. Opaque. */
export function paintTriAnPoster(ctx, w, h, o = {}) {
  const night = !!o.night, P = night ? P_NIGHT : P_DAY, cx = w / 2, by = h * .74, bw = w * .46, m = w * .04;
  ctx.save(); ctx.beginPath(); ctx.rect(0, 0, w, h); ctx.clip();
  const f = ctx.createLinearGradient(0, 0, 0, h); f.addColorStop(0, P.field0); f.addColorStop(1, P.field1); ctx.fillStyle = f; ctx.fillRect(0, 0, w, h);
  glow(ctx, cx, h * .36, h * .6, P.glow, night ? .17 : .13, w, h);
  drawRays(ctx, cx, by, h * .95, 15, -168, -12, P, night ? .16 : .13);
  const v = ctx.createRadialGradient(cx, h / 2, h * .3, cx, h / 2, h * .8); v.addColorStop(0, 'rgba(8,10,34,0)'); v.addColorStop(1, `rgba(8,10,34,${night ? .5 : .38})`); ctx.fillStyle = v; ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = P.frame; ctx.lineWidth = Math.max(w * .006, 1.2); ctx.strokeRect(m, m, w - 2 * m, h - 2 * m);
  ctx.strokeStyle = P.frameSoft; ctx.lineWidth = Math.max(w * .003, .8); ctx.strokeRect(m * 1.6, m * 1.6, w - 3.2 * m, h - 3.2 * m);
  drawSpray(ctx, m, h - m, w * .56, false, P); drawSpray(ctx, w - m, h - m, w * .56, true, P);
  glow(ctx, cx, by - bw * .08, bw * .8, P.glow, night ? .30 : .22, w, h);
  drawBook(ctx, cx, by, bw, P);
  ctx.restore();
}

/** One of six small card icons, drawn in an s × s box. name: flag | drum | board | flower | photo | name. */
export function paintTriAnIcon(ctx, s, name, o = {}) {
  const P = o.night ? P_NIGHT : P_DAY, u = s / 100;
  ctx.save(); ctx.clearRect(0, 0, s, s); ctx.scale(u, u); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  if (name === 'flag') {
    ctx.strokeStyle = P.stamen; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(29, 20); ctx.lineTo(29, 86); ctx.stroke();
    ctx.fillStyle = P.stamen; ctx.beginPath(); ctx.arc(29, 16, 5, 0, TAU); ctx.fill();
    ctx.fillStyle = P.ribbon; ctx.beginPath(); ctx.moveTo(33, 23); ctx.bezierCurveTo(47, 15, 61, 31, 81, 22); ctx.lineTo(81, 55); ctx.bezierCurveTo(61, 64, 47, 48, 33, 56); ctx.closePath(); ctx.fill();
    ctx.fillStyle = P.stamen; ctx.beginPath();
    for (let i = 0; i < 10; i++) { const r = i % 2 ? 4.3 : 10.5, a = (-90 + i * 36) * D; ctx.lineTo(57 + Math.cos(a) * r, 39.5 + Math.sin(a) * r); }
    ctx.closePath(); ctx.fill();
  } else if (name === 'drum') {
    ctx.fillStyle = P.petalDark; ctx.beginPath(); ctx.moveTo(20, 46); ctx.quadraticCurveTo(13, 63, 22, 80); ctx.quadraticCurveTo(50, 92, 78, 80); ctx.quadraticCurveTo(87, 63, 80, 46); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = P.stamen; ctx.lineWidth = 3.4; ctx.beginPath(); ctx.moveTo(17.5, 58); ctx.quadraticCurveTo(50, 70, 82.5, 58); ctx.moveTo(19, 71); ctx.quadraticCurveTo(50, 83, 81, 71); ctx.stroke();
    ctx.fillStyle = P.cream; ctx.beginPath(); ctx.ellipse(50, 46, 30, 10.5, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = P.stamen; ctx.lineWidth = 3.4; ctx.beginPath(); ctx.ellipse(50, 46, 30, 10.5, 0, 0, TAU); ctx.stroke();
    ctx.strokeStyle = P.cream; ctx.lineWidth = 4.6; ctx.beginPath(); ctx.moveTo(22, 14); ctx.lineTo(45, 38); ctx.moveTo(78, 14); ctx.lineTo(55, 38); ctx.stroke();
    ctx.fillStyle = P.petal; for (const x of [45, 55]) { ctx.beginPath(); ctx.arc(x, 38.5, 4.6, 0, TAU); ctx.fill(); }
  } else if (name === 'board') {
    ctx.fillStyle = P.leafDark; rr(ctx, 13, 20, 74, 52, 6); ctx.fill();
    ctx.strokeStyle = P.stamen; ctx.lineWidth = 4; rr(ctx, 13, 20, 74, 52, 6); ctx.stroke();
    ctx.strokeStyle = P.cream; ctx.lineWidth = 3.6; ctx.beginPath(); ctx.moveTo(24, 35); ctx.lineTo(62, 35); ctx.moveTo(24, 46); ctx.lineTo(74, 46); ctx.moveTo(24, 57); ctx.lineTo(50, 57); ctx.stroke();
    ctx.fillStyle = P.petal; ctx.beginPath(); ctx.moveTo(68, 62); ctx.bezierCurveTo(57, 54, 64, 47, 68, 53); ctx.bezierCurveTo(72, 47, 79, 54, 68, 62); ctx.fill();
    ctx.strokeStyle = P.stamen; ctx.lineWidth = 4.6; ctx.beginPath(); ctx.moveTo(30, 83); ctx.lineTo(70, 83); ctx.stroke();
  } else if (name === 'flower') {
    drawFrond(ctx, 50, 56, 44, 152, .1, P); drawFrond(ctx, 50, 56, 44, 28, -.1, P);
    drawPhuong(ctx, 50, 50, 37, 0, P);
  } else if (name === 'photo') {
    ctx.fillStyle = P.cream; rr(ctx, 13, 17, 74, 68, 6); ctx.fill();
    ctx.fillStyle = P.field0; rr(ctx, 20, 24, 60, 44, 3); ctx.fill();
    ctx.save(); rr(ctx, 20, 24, 60, 44, 3); ctx.clip();
    for (const [x, y, c] of [[34, 50, P.petalLight], [66, 50, P.leaf], [50, 46, P.stamen]]) {
      ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x, y, 7, 0, TAU); ctx.fill(); ctx.beginPath(); ctx.ellipse(x, y + 21, 12, 12, 0, 0, TAU); ctx.fill();
    }
    ctx.restore();
    ctx.strokeStyle = P.cover; ctx.lineWidth = 3.2; ctx.beginPath(); ctx.moveTo(34, 77); ctx.lineTo(66, 77); ctx.stroke();
  } else {
    ctx.strokeStyle = P.stamen; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(34, 8); ctx.lineTo(46, 29); ctx.moveTo(66, 8); ctx.lineTo(54, 29); ctx.stroke();
    ctx.fillStyle = P.cream; rr(ctx, 17, 31, 66, 55, 8); ctx.fill();
    ctx.fillStyle = P.stamen; rr(ctx, 41, 24, 18, 12, 4); ctx.fill();
    ctx.fillStyle = P.petal; ctx.beginPath(); ctx.arc(34, 55, 8, 0, TAU); ctx.fill();
    ctx.strokeStyle = P.field1; ctx.lineWidth = 4.6; ctx.beginPath(); ctx.moveTo(49, 51); ctx.lineTo(73, 51); ctx.moveTo(49, 62); ctx.lineTo(66, 62); ctx.stroke();
    ctx.strokeStyle = P.cover; ctx.lineWidth = 4.6; ctx.beginPath(); ctx.moveTo(27, 75); ctx.lineTo(73, 75); ctx.stroke();
  }
  ctx.restore();
}

// ---------------------------------------------------------------------------------------------------------
const fill = (template, vars) => String(template ?? '').replace(/\{(\w+)\}/g, (slot, key) => (vars && vars[key] != null ? vars[key] : slot));
const context = canvas => { try { return canvas.getContext('2d'); } catch { return null; } };
const safe = fn => { try { fn(); } catch { /* a failed paint leaves the CSS cloth and the HTML copy in place */ } };
/** Same-origin relative .mp4/.webm path, or '' (the slot stays hidden). */
export const trailerSource = src => {
  const s = String(src ?? '').trim();
  return /^[\w./-]+\.(?:mp4|webm)$/.test(s) && !s.includes('..') && !s.startsWith('/') ? s : '';
};

/**
 * Wires the tribute edition. `strings` is the landing table ({ vi, en } with the ta* keys), `getLang` returns
 * 'vi' | 'en'. Returns dispose(); it also disposes itself when #welcome is hidden (the game is starting), which
 * frees the canvases before the city loads. Never touches #brandPlay, [data-enter] or #brandAge: js/brand.js owns them.
 */
export function mountTriAn({ strings, getLang, now, trailerSrc = TRI_AN_TRAILER_SRC } = {}) {
  const doc = document, root = doc.documentElement;
  if (!root.classList.contains('tri-an')) return () => {};
  const $ = id => doc.getElementById(id);
  const clock = now || (() => (window.hp3dTriAn && window.hp3dTriAn.now ? window.hp3dTriAn.now() : Date.now()));
  const lang = () => ((getLang ? getLang() : root.lang) === 'en' ? 'en' : 'vi');
  const text = (key, vars) => fill(strings && strings[lang()] ? strings[lang()][key] : '', vars);
  const night = () => root.dataset.theme === 'night';
  const welcome = $('welcome'), hero = welcome && welcome.querySelector('.brand-hero');
  const copy = hero && hero.querySelector('.brand-copy'), art = hero && hero.querySelector('.ta-art'), canvas = $('triAnArt');
  const stacked = typeof matchMedia === 'function' ? matchMedia('(max-width:1000px)') : { matches: false };
  const raf = typeof requestAnimationFrame === 'function' ? requestAnimationFrame : fn => setTimeout(fn, 16);
  const unraf = typeof cancelAnimationFrame === 'function' ? cancelAnimationFrame : clearTimeout;
  const undo = [];
  const listen = (target, type, fn) => { target.addEventListener(type, fn); undo.push(() => target.removeEventListener(type, fn)); };
  let disposed = false;

  // --- skyline artwork (LANDING2): one WebP per layout and theme, requested once, drawn only after it has loaded
  const skies = {};
  function skyline() {
    if (disposed || typeof Image !== 'function') return null;
    const kind = stacked.matches ? 'stacked' : 'wide', theme = night() ? 'night' : 'day', id = kind + '-' + theme, spec = TRI_AN_SKYLINE[kind][theme];
    let sky = skies[id];
    if (!sky) {
      sky = skies[id] = { id, img: new Image(), ok: false, ground: spec[1], water: spec[2] };
      sky.img.decoding = 'async';
      sky.img.onload = () => { sky.ok = sky.img.naturalWidth > 0; queueHero(); };
      sky.img.onerror = () => { sky.ok = false; };
      sky.img.src = TRI_AN_SKYLINE.dir + spec[0];
    }
    return sky.ok ? sky : null;
  }
  // --- vignette row: built here (season only), captions follow the language; a failed image leaves its caption alone
  const symbols = $('triAnSymbols'), symTitle = $('triAnSymbolsTitle'), symList = symbols && symbols.querySelector('ul'), captions = [];
  function paintSymbols() {
    if (disposed || !captions.length) return;
    symTitle.textContent = TRI_AN_SYMBOLS.title[lang()];
    captions.forEach((caption, i) => { caption.textContent = TRI_AN_SYMBOLS.items[i][lang()]; });
  }
  if (symbols && symTitle && symList && typeof doc.createElement === 'function') safe(() => {
    for (const item of TRI_AN_SYMBOLS.items) {
      const row = doc.createElement('li'), img = doc.createElement('img'), caption = doc.createElement('strong');
      img.width = 120; img.height = 120; img.alt = ''; img.loading = 'lazy'; img.decoding = 'async';
      listen(img, 'error', () => { img.hidden = true; });
      img.src = TRI_AN_SKYLINE.dir + item.file;
      row.append(img, caption); symList.append(row); captions.push(caption);
    }
    paintSymbols(); symbols.hidden = false;
  });

  // --- hero artwork: painted after first paint, again only when its box, the theme or the pixel ratio changes
  let frame = 0, painted = '';
  function paintHero() {
    frame = 0;
    if (disposed || !canvas || !hero || !copy) return;
    const box = hero.getBoundingClientRect(), w = Math.round(box.width), h = Math.round(box.height);
    if (w < 40 || h < 40) return;
    const artH = stacked.matches ? Math.max(1, Math.round(copy.getBoundingClientRect().top - box.top)) : 0;
    const budget = navigator.deviceMemory && navigator.deviceMemory <= 4 ? 1.4e6 : 2.8e6;      // backing-store pixels
    const dpr = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(budget / (w * h)));
    const sky = skyline(), skyTop = stacked.matches ? Math.round(copy.getBoundingClientRect().bottom - box.top) + 8 : 0;
    const key = [w, h, artH, dpr.toFixed(2), night(), sky ? sky.id : '', skyTop].join('|');
    if (key === painted) return;
    const ctx = context(canvas); if (!ctx) return;
    painted = key;
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    paintTriAnHero(ctx, w, h, { night: night(), artH, sky: sky && { img: sky.img, ground: sky.ground, water: sky.water, top: skyTop } });
    hero.style.setProperty('--ta-fall', Math.round(h * .82) + 'px');
  }
  const queueHero = () => { if (!frame && !disposed) frame = raf(() => { frame = 0; safe(paintHero); }); };

  // --- small things painted once per theme
  function paintSmall() {
    if (disposed) return;
    for (const c of doc.querySelectorAll('canvas[data-ta-icon]')) safe(() => { const ctx = context(c); if (ctx) paintTriAnIcon(ctx, c.width, c.dataset.taIcon, { night: night() }); });
    const poster = $('triAnPoster');
    if (poster && !poster.closest('[hidden]')) safe(() => { const ctx = context(poster); if (ctx) { poster.width = 600; poster.height = 800; paintTriAnPoster(ctx, 600, 800, { night: night() }); } });
  }

  // --- ceremony strip
  const stateBox = $('triAnState'), stateText = $('triAnStateText'), stateLive = $('triAnStateLive'), times = $('triAnTimes');
  let shown = '', announced = '';
  function paintEvent() {
    if (disposed || !stateBox || !stateText || !times) return;
    const s = triAnEventState(clock()), time = s.session === null ? '' : TRI_AN_SCHEDULE.sessions[s.session];
    const phase = s.phase ? text(PHASE_KEY[s.phase]) : '';
    const left = s.minutes >= 60 ? text('taLeftHours', { h: Math.floor(s.minutes / 60), m: s.minutes % 60 }) : text('taLeftMinutes', { m: s.minutes });
    const label = s.kind === 'next' ? text('taNext', { time, left }) : text(KIND_KEY[s.kind], { time, phase });
    const key = lang() + '|' + label + '|' + s.marks.join();
    if (key === shown) return;
    shown = key;
    stateBox.dataset.kind = s.kind; stateText.textContent = label;
    times.setAttribute('aria-label', text('taTimesLabel'));
    [...times.children].forEach((item, i) => {
      const mark = s.marks[i] || 'future', note = item.querySelector('.ta-sr');
      item.dataset.mark = mark;
      if (note) note.textContent = MARK_KEY[mark] ? ' · ' + text(MARK_KEY[mark]) : '';
    });
    // Screen readers hear a change of stage, not the minute countdown.
    const stage = lang() + '|' + s.kind + '|' + s.session + '|' + s.phase;
    if (stateLive && stage !== announced) { announced = stage; stateLive.textContent = s.kind === 'next' ? text('taNext', { time, left: '' }).replace(/[\s·]+$/, '') : label; }
  }

  // --- trailer slot: stays collapsed until TRI_AN_TRAILER_SRC names a same-origin video file
  const trailer = $('triAnTrailer'), source = trailerSource(trailerSrc);
  if (trailer && source) {
    trailer.hidden = false;
    const play = $('triAnTrailerPlay'), stage = trailer.querySelector('.ta-trailer-frame');
    if (play && stage) listen(play, 'click', () => {
      const video = doc.createElement('video');
      video.controls = true; video.playsInline = true; video.preload = 'auto'; video.src = source;
      video.setAttribute('aria-label', text('taTrailerTitle'));
      stage.replaceChildren(video);
      const started = video.play(); if (started && started.catch) started.catch(() => {});
      video.focus();
    });
  }

  // --- browser chrome takes the cloth colour while the landing is up
  const metas = [...doc.querySelectorAll('meta[name="theme-color"]')], savedMeta = metas.map(m => m.content);
  const tint = () => { for (const m of metas) m.content = night() ? P_NIGHT.field0 : P_DAY.field0; };

  function dispose() {
    if (disposed) return;
    disposed = true;
    if (frame) unraf(frame);
    for (const fn of undo.splice(0)) safe(fn);
    metas.forEach((m, i) => { m.content = savedMeta[i]; });
    for (const id of Object.keys(skies)) { skies[id].img.onload = skies[id].img.onerror = null; delete skies[id]; }
    for (const c of doc.querySelectorAll('#triAnArt,#triAnPoster,canvas[data-ta-icon]')) { c.width = 0; c.height = 0; }
  }

  listen(window, 'hp3d:theme-change', () => { queueHero(); safe(paintSmall); safe(tint); });
  listen(window, 'resize', queueHero);
  listen(doc, 'visibilitychange', () => { if (!doc.hidden) safe(paintEvent); });
  if (typeof ResizeObserver === 'function' && hero) { const ro = new ResizeObserver(queueHero); ro.observe(hero); undo.push(() => ro.disconnect()); }
  if (typeof IntersectionObserver === 'function' && hero && art) {
    const io = new IntersectionObserver(entries => { for (const e of entries) art.classList.toggle('is-paused', !e.isIntersecting); });
    io.observe(hero); undo.push(() => io.disconnect());
  }
  if (typeof MutationObserver === 'function') {
    const mo = new MutationObserver(() => { if (welcome && welcome.hidden) dispose(); else { shown = ''; safe(paintEvent); safe(paintSymbols); queueHero(); } });
    mo.observe(root, { attributes: true, attributeFilter: ['lang'] });
    if (welcome) mo.observe(welcome, { attributes: true, attributeFilter: ['hidden'] });
    undo.push(() => mo.disconnect());
  }
  const timer = setInterval(() => { if (!doc.hidden) safe(paintEvent); }, 15000);
  undo.push(() => clearInterval(timer));

  // Text first (cheap); canvases only after the browser has shown the page, so painting never delays input.
  safe(tint); safe(paintEvent);
  frame = raf(() => { frame = 0; setTimeout(() => { safe(paintHero); safe(paintSmall); }, 0); });
  return dispose;
}
