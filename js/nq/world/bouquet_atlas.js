// FLOWER1: one self-drawn atlas for the six gift bouquets (no image files; every pixel is canvas code).
// 8 x 8 cells; a cell is 64 px on the 512 atlas (tier >= 2) and 32 px on the 256 atlas (tier <= 1).
export const BOUQUET_DESIGNS = Object.freeze([
  {key: 'hong_do', vi: 'Hồng đỏ', en: 'Red roses', colour: '#c8242f', paper: '#c9a06c', inner: '#f3e3c3', ribbon: '#c5252d', hem: '#a8742f', pattern: 'kraft'},
  {key: 'huong_duong', vi: 'Hướng dương', en: 'Sunflowers', colour: '#f4b41a', paper: '#f7ead0', inner: '#fffdf5', ribbon: '#e9a820', hem: '#e9a820', pattern: 'pin'},
  {key: 'ly_trang', vi: 'Hoa ly trắng', en: 'White lilies', colour: '#f6f4ea', paper: '#6fb59a', inner: '#d6efe2', ribbon: '#fbfbf6', hem: '#f4faf6', pattern: 'dots'},
  {key: 'hoa_mi_oai_huong', vi: 'Cúc họa mi & oải hương', en: 'Daisies & lavender', colour: '#8d6cc9', paper: '#d9c8ea', inner: '#f3ecfa', ribbon: '#7b4fb0', hem: '#7b4fb0', pattern: 'sprig'},
  {key: 'sen_hong', vi: 'Sen hồng', en: 'Pink lotus', colour: '#ee8fb0', paper: '#1f5a45', inner: '#a9d3b4', ribbon: '#e8719a', hem: '#e8719a', pattern: 'vein'},
  {key: 'phuong_do', vi: 'Phượng đỏ', en: 'Flame flowers', colour: '#e8402a', paper: '#1c2557', inner: '#fff3db', ribbon: '#f6b93b', hem: '#f6b93b', pattern: 'star'}
].map(Object.freeze));

const cell = (x, y, w = 1, h = 1) => Object.freeze([x, y, w, h]);
const tiles = {};
for (let i = 0; i < 6; i++) {
  tiles['paper' + i] = cell(i, 0, 1, 2); tiles['inner' + i] = cell(i, 2); tiles['ribbon' + i] = cell(6 + i % 2, i >> 1);
}
['rose', 'rose_in', 'sun', 'lily', 'daisy', 'lotus', 'phuong', 'phuong_std'].forEach((n, i) => { tiles[n] = cell(i, 3); });
['anther', 'daisy_eye', 'lavender', 'gyp', 'mini_daisy', 'bud_lily', 'bud_lotus', 'bud_phuong'].forEach((n, i) => { tiles[n] = cell(i, 4); });
['leaf', 'leaf_broad', 'leaf_long', 'pinna', 'stem', 'core', 'pod_side', 'stamen_red'].forEach((n, i) => { tiles[n] = cell(i, 5); });
tiles.sun_disc = cell(0, 6, 2, 2); tiles.lotus_leaf = cell(2, 6, 2, 2); tiles.pod_top = cell(4, 6, 2, 2);
tiles.lotus_in = cell(6, 6); tiles.lav_stem = cell(7, 6); tiles.sepal = cell(6, 7); tiles.cream = cell(7, 7);
export const BOUQUET_TILES = Object.freeze(tiles);
export const BOUQUET_ATLAS_GRID = 8;
export const bouquetAtlasSize = tier => (Number(tier) >= 2 ? 512 : 256);
// [u0, v0, u1, v1] with v0 = bottom of the tile (texture flipY), inset against mip bleeding.
export function bouquetTileUV(name) {
  const t = BOUQUET_TILES[name], g = BOUQUET_ATLAS_GRID, e = 2.5 / 512;
  return [t[0] / g + e, 1 - (t[1] + t[3]) / g + e, (t[0] + t[2]) / g - e, 1 - t[1] / g - e];
}

function rgb(hex) { const n = parseInt(hex.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; }
// k > 0 mixes towards white, k < 0 towards black.
function shade(hex, k = 0, alpha = 1) {
  const to = k > 0 ? 255 : 0, a = Math.abs(k), c = rgb(hex).map(v => Math.round(v + (to - v) * a));
  return alpha === 1 ? `rgb(${c[0]},${c[1]},${c[2]})` : `rgba(${c[0]},${c[1]},${c[2]},${alpha})`;
}
function lcg(seed) { let s = seed >>> 0; return () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296; }
const TAU = Math.PI * 2;
function vertical(ctx, a, stops) {
  const g = ctx.createLinearGradient(0, a, 0, 0);
  stops.forEach((c, i) => g.addColorStop(i / (stops.length - 1), c));
  ctx.fillStyle = g; ctx.fillRect(0, 0, 1, a);
}
function sides(ctx, a, colour, centre) {
  const g = ctx.createLinearGradient(0, 0, 1, 0);
  g.addColorStop(0, colour); g.addColorStop(.3, 'rgba(0,0,0,0)'); g.addColorStop(.7, 'rgba(0,0,0,0)'); g.addColorStop(1, colour);
  ctx.fillStyle = g; ctx.fillRect(0, 0, 1, a);
  if (centre) { ctx.strokeStyle = centre; ctx.lineWidth = .05; line(ctx, .5, a, .5, a * .15); }
}
function line(ctx, x0, y0, x1, y1) { ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke(); }
function dot(ctx, x, y, r) { ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); }
function oval(ctx, x, y, rx, ry, turn = 0) { ctx.beginPath(); ctx.ellipse(x, y, rx, ry, turn, 0, TAU); ctx.fill(); }
// A petal fills its whole tile: base at the bottom, tip at the top. Shape comes from geometry, not alpha.
function petal(ctx, a, {stops, vein, edge = 'rgba(0,0,0,.2)', centre, rim, fan = 7}) {
  vertical(ctx, a, stops);
  ctx.strokeStyle = vein; ctx.lineWidth = .022;
  for (let i = 0; i < fan; i++) line(ctx, .5, a * 1.05, .04 + .92 * i / (fan - 1), 0);
  sides(ctx, a, edge, centre);
  if (rim) { const g = ctx.createLinearGradient(0, 0, 0, a * .22); g.addColorStop(0, rim); g.addColorStop(1, 'rgba(255,255,255,0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, 1, a * .22); }
}
function leaf(ctx, a, {stops, rib, parallel}) {
  vertical(ctx, a, stops);
  ctx.strokeStyle = rib; ctx.lineWidth = .028;
  if (parallel) for (let i = 1; i < 6; i++) line(ctx, i / 6, a, .5 + (i / 6 - .5) * .5, 0);
  else for (let i = 0; i < 6; i++) { const y = a * (.95 - i * .16); line(ctx, .5, y, 0, y - a * .2); line(ctx, .5, y, 1, y - a * .2); }
  ctx.lineWidth = .06; line(ctx, .5, a, .5, 0);
  sides(ctx, a, 'rgba(0,0,0,.22)');
}
const PATTERNS = {
  kraft(ctx, a, d, r) {
    for (let i = 0; i < 46; i++) {
      const x = r(), y = r() * a, t = (r() - .5) * .5;
      ctx.strokeStyle = i % 3 ? 'rgba(112,74,36,.26)' : 'rgba(255,240,212,.3)'; ctx.lineWidth = .014;
      line(ctx, x, y, x + Math.sin(t) * .12, y + Math.cos(t) * .16);
    }
    ctx.fillStyle = 'rgba(255,243,219,.55)';
    for (let j = 0; j < 7; j++) for (let i = 0; i < 3; i++) dot(ctx, (i + .5 + (j % 2) * .5) / 3 % 1, a * (.2 + j * .11), .028);
  },
  pin(ctx, a) {
    ctx.strokeStyle = 'rgba(233,168,32,.6)'; ctx.lineWidth = .02;
    for (let i = -8; i < 8; i++) line(ctx, 0, i * .25, 1, i * .25 + .5);
    ctx.strokeStyle = 'rgba(232,85,58,.28)'; ctx.lineWidth = .01;
    for (let i = -8; i < 8; i++) line(ctx, 0, i * .25 + .06, 1, i * .25 + .56);
  },
  dots(ctx, a) {
    ctx.fillStyle = 'rgba(255,255,255,.78)';
    for (let j = 0; j < 9; j++) for (let i = 0; i < 4; i++) dot(ctx, (i + (j % 2 ? .5 : 0)) / 4 + .125, a * (.14 + j * .1), .038);
  },
  sprig(ctx, a) {
    for (let j = 0; j < 6; j++) for (let i = 0; i < 2; i++) {
      const x = (i / 2 + (j % 2 ? .5 : .25)) % 1, y = a * (.2 + j * .14);
      ctx.fillStyle = 'rgba(255,255,255,.85)';
      for (let p = 0; p < 5; p++) dot(ctx, x + Math.cos(p * TAU / 5) * .055, y + Math.sin(p * TAU / 5) * .055, .034);
      ctx.fillStyle = 'rgba(246,185,59,.95)'; dot(ctx, x, y, .026);
    }
  },
  vein(ctx, a) {
    ctx.strokeStyle = 'rgba(126,196,150,.34)'; ctx.lineWidth = .016;
    for (let i = -10; i < 10; i++) { line(ctx, .5, i * .2 + .3, 0, i * .2); line(ctx, .5, i * .2 + .3, 1, i * .2); }
    ctx.strokeStyle = 'rgba(232,113,154,.4)'; ctx.lineWidth = .014; line(ctx, .5, a, .5, a * .12);
  },
  star(ctx, a, d, r) {
    for (let i = 0; i < 26; i++) {
      const x = .08 + r() * .84, y = a * (.16 + r() * .8), s = .014 + r() * .024;
      ctx.fillStyle = i % 4 ? 'rgba(246,185,59,.92)' : 'rgba(255,243,219,.9)';
      if (i % 3) dot(ctx, x, y, s);
      else { ctx.beginPath(); ctx.moveTo(x, y - s * 2.6); ctx.lineTo(x + s * .7, y); ctx.lineTo(x, y + s * 2.6); ctx.lineTo(x - s * .7, y); ctx.fill(); ctx.beginPath(); ctx.moveTo(x - s * 2.6, y); ctx.lineTo(x, y - s * .7); ctx.lineTo(x + s * 2.6, y); ctx.lineTo(x, y + s * .7); ctx.fill(); }
    }
  }
};
function radial(ctx, stops, r = .5) {
  const g = ctx.createRadialGradient(.5, .5, 0, .5, .5, r);
  stops.forEach(([at, c]) => g.addColorStop(at, c)); ctx.fillStyle = g; ctx.fillRect(0, 0, 1, 1);
}
const DRAW = {
  rose: (c, a) => petal(c, a, {stops: ['#6a0b17', '#b3182a', '#dd3340', '#ee5a62'], vein: 'rgba(90,6,18,.3)', edge: 'rgba(70,0,12,.34)', rim: 'rgba(255,170,170,.6)'}),
  rose_in: (c, a) => petal(c, a, {stops: ['#4a0610', '#8c1221', '#c02635'], vein: 'rgba(60,0,10,.34)', edge: 'rgba(40,0,8,.42)', rim: 'rgba(255,140,150,.5)'}),
  sun: (c, a) => petal(c, a, {stops: ['#d97a00', '#f4ac05', '#ffcf2e', '#ffe36a'], vein: 'rgba(190,96,0,.34)', edge: 'rgba(170,84,0,.3)', centre: 'rgba(255,240,150,.35)'}),
  lily: (c, a) => {
    petal(c, a, {stops: ['#b9d46c', '#f3f6dc', '#fffdf6', '#ffffff'], vein: 'rgba(150,168,150,.22)', edge: 'rgba(96,122,128,.3)', centre: 'rgba(170,205,96,.5)'});
    const r = lcg(7); c.fillStyle = 'rgba(140,42,60,.62)';
    for (let i = 0; i < 16; i++) dot(c, .26 + r() * .48, a * (.42 + r() * .46), .022);
  },
  daisy: (c, a) => petal(c, a, {stops: ['#dfe6c4', '#ffffff', '#ffffff'], vein: 'rgba(150,160,190,.3)', edge: 'rgba(110,120,170,.34)', fan: 5}),
  lotus: (c, a) => petal(c, a, {stops: ['#fff3e4', '#fbc4d4', '#f086ad', '#de4480'], vein: 'rgba(196,48,110,.3)', edge: 'rgba(170,40,100,.26)', rim: 'rgba(214,40,112,.45)', fan: 9}),
  lotus_in: (c, a) => petal(c, a, {stops: ['#fff6d8', '#ffe0d6', '#f7a4c0', '#ea6f9e'], vein: 'rgba(196,48,110,.26)', edge: 'rgba(170,40,100,.3)', fan: 9}),
  phuong: (c, a) => {
    petal(c, a, {stops: ['#a8120c', '#de2c18', '#f8481f', '#ff6a2a'], vein: 'rgba(120,8,4,.36)', edge: 'rgba(120,10,0,.3)', rim: 'rgba(255,170,80,.55)'});
    const r = lcg(11); c.fillStyle = 'rgba(255,196,96,.5)'; for (let i = 0; i < 9; i++) dot(c, r(), a * r() * .18, .03);
  },
  phuong_std: (c, a) => {
    vertical(c, a, ['#ffd978', '#fff1c4', '#fffaf0']);
    c.strokeStyle = 'rgba(206,32,20,.78)'; c.lineWidth = .034;
    for (let i = 0; i < 9; i++) { const x = .08 + .84 * i / 8; line(c, .5 + (x - .5) * .3, a * .92, x, a * (.1 + .12 * (i % 2))); }
    const g = c.createLinearGradient(0, 0, 0, a * .2); g.addColorStop(0, 'rgba(222,44,24,.85)'); g.addColorStop(1, 'rgba(222,44,24,0)'); c.fillStyle = g; c.fillRect(0, 0, 1, a * .2);
    sides(c, a, 'rgba(206,32,20,.5)');
  },
  anther: (c, a) => { vertical(c, a, ['#a84a0c', '#e07a12', '#f09a24']); const r = lcg(3); c.fillStyle = 'rgba(255,214,120,.7)'; for (let i = 0; i < 24; i++) dot(c, r(), r() * a, .03); },
  daisy_eye: c => { radial(c, [[0, '#f7c61c'], [.6, '#f2a70e'], [1, '#d98208']]); const r = lcg(5); c.fillStyle = 'rgba(160,90,0,.5)'; for (let i = 0; i < 40; i++) { const t = i * 2.39996, q = .42 * Math.sqrt(i / 40); dot(c, .5 + Math.cos(t) * q, .5 + Math.sin(t) * q, .024); } },
  lavender: (c, a) => {
    vertical(c, a, ['#5a3f9a', '#7a58c2', '#9a7be0']);
    for (let j = 0; j < 6; j++) for (let i = 0; i < 4; i++) {
      const x = (i + (j % 2 ? .5 : 0)) / 4 + .1, y = a * (.1 + j * .16);
      c.fillStyle = '#4a3186'; oval(c, x, y + .04, .09, .06);
      c.fillStyle = (i + j) % 2 ? '#c4aef2' : '#a98fe8'; oval(c, x, y, .075, .055);
    }
  },
  gyp: c => {
    c.fillStyle = '#3b7a4c'; c.fillRect(0, 0, 1, 1);
    for (let k = 0; k < 7; k++) {
      const x = k ? .5 + Math.cos(k * TAU / 6) * .3 : .5, y = k ? .5 + Math.sin(k * TAU / 6) * .3 : .5;
      c.fillStyle = '#ffffff'; for (let p = 0; p < 5; p++) dot(c, x + Math.cos(p * TAU / 5 + k) * .062, y + Math.sin(p * TAU / 5 + k) * .062, .05);
      c.fillStyle = '#f3e3a0'; dot(c, x, y, .03);
    }
  },
  mini_daisy: c => {
    c.fillStyle = '#3f8246'; c.fillRect(0, 0, 1, 1); c.fillStyle = '#ffffff';
    for (let p = 0; p < 11; p++) { const t = p * TAU / 11; oval(c, .5 + Math.cos(t) * .27, .5 + Math.sin(t) * .27, .2, .075, t); }
    c.fillStyle = '#f4b41a'; dot(c, .5, .5, .13); c.fillStyle = '#d98a08'; dot(c, .5, .5, .06);
  },
  bud_lily: (c, a) => petal(c, a, {stops: ['#7fae52', '#c3d98e', '#f1f3d4', '#fffdf2'], vein: 'rgba(96,140,70,.36)', edge: 'rgba(60,100,60,.3)', fan: 5}),
  bud_lotus: (c, a) => petal(c, a, {stops: ['#b9d79a', '#f8c6d6', '#ec6d9e', '#d23a78'], vein: 'rgba(180,40,100,.34)', edge: 'rgba(150,30,90,.3)', fan: 7}),
  bud_phuong: (c, a) => { vertical(c, a, ['#5c8433', '#86a23c', '#d9461f', '#f2551f']); c.strokeStyle = 'rgba(222,44,24,.8)'; c.lineWidth = .05; for (let i = 1; i < 4; i++) line(c, i / 4, a * .7, i / 4, 0); sides(c, a, 'rgba(30,60,10,.3)'); },
  leaf: (c, a) => leaf(c, a, {stops: ['#1c5534', '#2c7a48', '#46985a'], rib: 'rgba(186,226,170,.5)'}),
  leaf_broad: (c, a) => leaf(c, a, {stops: ['#2a6328', '#3f8a35', '#62a845'], rib: 'rgba(214,236,150,.5)'}),
  leaf_long: (c, a) => leaf(c, a, {stops: ['#1f5a48', '#2f7f62', '#4ea27c'], rib: 'rgba(190,232,206,.42)', parallel: true}),
  pinna: (c, a) => {
    c.fillStyle = '#1d4a2a'; c.fillRect(0, 0, 1, a);
    for (let j = 0; j < 8; j++) { const y = a * (.07 + j * .123); c.fillStyle = j % 2 ? '#7cb84e' : '#5fa243'; oval(c, .26, y, .2, .05, -.3); oval(c, .74, y, .2, .05, .3); }
    c.strokeStyle = '#a9c96a'; c.lineWidth = .05; line(c, .5, a, .5, 0);
  },
  stem: (c, a) => { vertical(c, a, ['#2c6a3a', '#3f8a4a']); sides(c, a, 'rgba(0,0,0,.3)', 'rgba(190,230,160,.3)'); },
  core: (c, a) => {
    c.fillStyle = '#1f5132'; c.fillRect(0, 0, 1, a); const r = lcg(19);
    for (let i = 0; i < 34; i++) { c.fillStyle = ['#2b6b40', '#39814b', '#1a4429', '#4c9458'][i % 4]; oval(c, r(), r() * a, .1 + r() * .08, .05 + r() * .03, r() * 3.1); }
  },
  pod_side: (c, a) => { vertical(c, a, ['#4f7f3a', '#7fa64a', '#a9c25c']); c.strokeStyle = 'rgba(40,80,30,.5)'; c.lineWidth = .04; for (let i = 0; i < 6; i++) line(c, i / 5, a, i / 5, 0); },
  stamen_red: (c, a) => { vertical(c, a, ['#b3180f', '#e2331c', '#e2331c', '#ffd35a']); c.fillStyle = '#ffe07a'; c.fillRect(0, 0, 1, a * .2); },
  lav_stem: (c, a) => { vertical(c, a, ['#5f8a62', '#86a886']); sides(c, a, 'rgba(0,0,0,.25)'); },
  sepal: (c, a) => leaf(c, a, {stops: ['#2a5f2c', '#4b8a3a', '#6aa548'], rib: 'rgba(210,236,160,.35)', parallel: true}),
  cream: (c, a) => { vertical(c, a, ['#f3e3c3', '#fff3db']); },
  sun_disc: c => {
    radial(c, [[0, '#3a2408'], [.3, '#2a1606'], [.62, '#5e3610'], [.84, '#8a5412'], [.93, '#c98a12'], [1, '#f0a808']], .5);
    c.fillStyle = '#f0a808'; c.fillRect(0, 0, 1, .02);
    for (let i = 0; i < 230; i++) {
      const t = i * 2.39996, q = .47 * Math.sqrt(i / 230);
      c.fillStyle = q < .16 ? (i % 2 ? '#6b7a1e' : '#4e5a14') : i % 3 ? 'rgba(232,170,60,.6)' : 'rgba(30,14,2,.6)';
      dot(c, .5 + Math.cos(t) * q, .5 + Math.sin(t) * q, .012 + q * .012);
    }
  },
  lotus_leaf: c => {
    radial(c, [[0, '#7fbf7a'], [.12, '#3f9a5e'], [.7, '#2f7d4f'], [1, '#225f3d']], .52);
    c.strokeStyle = 'rgba(176,226,170,.6)'; c.lineWidth = .012;
    for (let i = 0; i < 18; i++) { const t = i * TAU / 18; line(c, .5, .5, .5 + Math.cos(t) * .5, .5 + Math.sin(t) * .5); }
    c.strokeStyle = 'rgba(20,70,40,.35)'; c.lineWidth = .02; c.beginPath(); c.arc(.5, .5, .3, 0, TAU); c.stroke();
    c.fillStyle = '#cfe9b8'; dot(c, .5, .5, .035);
  },
  pod_top: c => {
    c.fillStyle = '#f2c230'; c.fillRect(0, 0, 1, 1);
    c.strokeStyle = '#d98a08'; c.lineWidth = .014;
    for (let i = 0; i < 64; i++) { const t = i * TAU / 64; line(c, .5 + Math.cos(t) * .33, .5 + Math.sin(t) * .33, .5 + Math.cos(t) * .5, .5 + Math.sin(t) * .5); }
    radial(c, [[0, '#d7dc74'], [.52, '#b9c858'], [.62, '#8fae46'], [.66, 'rgba(143,174,70,0)'], [1, 'rgba(143,174,70,0)']], .5);
    for (let k = 0; k < 9; k++) {
      const x = k ? .5 + Math.cos(k * TAU / 8) * .2 : .5, y = k ? .5 + Math.sin(k * TAU / 8) * .2 : .5;
      c.fillStyle = '#f1f0b4'; dot(c, x, y, .05); c.fillStyle = '#3f6a2c'; dot(c, x, y, .03);
    }
  }
};
function paper(ctx, a, design, index) {
  vertical(ctx, a, [shade(design.paper, -.2), design.paper, shade(design.paper, .1)]);
  PATTERNS[design.pattern](ctx, a, design, lcg(101 + index));
  sides(ctx, a, shade(design.paper, -.6, .2));
  // Shared wrapping language: every paper ends in a hem band and a fine fold line.
  ctx.fillStyle = design.hem; ctx.fillRect(0, 0, 1, a * .045);
  ctx.fillStyle = shade(design.hem, .45, .8); ctx.fillRect(0, a * .045, 1, a * .012);
  ctx.fillStyle = shade(design.paper, -.5, .28); ctx.fillRect(0, a * .075, 1, a * .01);
}
function inner(ctx, a, design, index) {
  vertical(ctx, a, [shade(design.inner, -.14), design.inner, shade(design.inner, .35)]);
  const r = lcg(211 + index); ctx.strokeStyle = 'rgba(255,255,255,.4)'; ctx.lineWidth = .02;
  for (let i = 0; i < 9; i++) { const x = r(); line(ctx, x, a, x + (r() - .5) * .4, 0); }
  ctx.fillStyle = shade(design.hem, .3, .55); ctx.fillRect(0, 0, 1, a * .04);
  sides(ctx, a, shade(design.inner, -.6, .16));
}
function ribbon(ctx, a, design) {
  const g = ctx.createLinearGradient(0, 0, 1, 0), c = design.ribbon;
  [[0, shade(c, -.38)], [.16, shade(c, -.08)], [.42, shade(c, .42)], [.56, shade(c, .12)], [.86, shade(c, -.16)], [1, shade(c, -.4)]].forEach(([at, v]) => g.addColorStop(at, v));
  ctx.fillStyle = g; ctx.fillRect(0, 0, 1, a);
  ctx.strokeStyle = shade(c, .7, .5); ctx.lineWidth = .02; line(ctx, .09, 0, .09, a); line(ctx, .91, 0, .91, a);
}
// Draws the whole atlas with ordinary 2D calls only, in a fixed order with fixed seeds: same input, same pixels.
export function drawBouquetAtlas(ctx, size = 512) {
  const unit = size / BOUQUET_ATLAS_GRID;
  ctx.fillStyle = '#3b7a4c'; ctx.fillRect(0, 0, size, size);
  function tile(name, draw) {
    const [x, y, w, h] = BOUQUET_TILES[name];
    ctx.save(); ctx.beginPath(); ctx.rect(x * unit, y * unit, w * unit, h * unit); ctx.clip();
    ctx.translate(x * unit, y * unit); ctx.scale(w * unit, w * unit); ctx.globalAlpha = 1; ctx.lineCap = 'round';
    draw(ctx, h / w); ctx.restore();
  }
  BOUQUET_DESIGNS.forEach((design, i) => {
    tile('paper' + i, (c, a) => paper(c, a, design, i));
    tile('inner' + i, (c, a) => inner(c, a, design, i));
    tile('ribbon' + i, (c, a) => ribbon(c, a, design));
  });
  for (const name of Object.keys(DRAW)) tile(name, DRAW[name]);
  return ctx;
}
