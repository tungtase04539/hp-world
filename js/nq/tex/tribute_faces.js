// NQTRIBUTE1: supplied artwork; UiText preserves content provenance through fitting.
import YARD_SOURCE from '../../../content/nq/yard.json' with { type: 'json' };
import THCS_SOURCE from '../../../content/lm/thcsnq_signs.json' with { type: 'json' };
import { contentTable, contentText, uiPlain, uiUpper, uiSlice, uiJoin, drawUiText } from '../../shared/ui_text.js';
const YARD_COPY = contentTable(YARD_SOURCE, 'content/nq/yard.json');
const THCS_COPY = contentTable(THCS_SOURCE, 'content/lm/thcsnq_signs.json');
// nq_tribute_faces.candidate.js — "Chàm phượng" 20/11 tribute set for Trường THPT Ngô Quyền + Trường THCS Ngô Quyền.
//
// One pure canvas-2D module: no DOM lookups, no images, no Math.random (seeded noise only), only content/UiText imports.
// Every painter draws inside (0,0)-(w,h) UNDER THE CURRENT TRANSFORM (so an atlas painter may translate /
// rotate a cell first) and restores the context state. The caller owns the canvas and should have the game
// fonts loaded (Baloo 2 800, Be Vietnam Pro 600/700 — css/ui3/fonts.css); when a font is missing the text
// is measured with whatever fallback the browser picks, so nothing overflows and nothing throws.
//
//   drawStageBackdrop(ctx, { w, h, lang, night, tier, texts, style, fonts })   fonts = optional { title, text } CSS font-family stacks
//   drawGateBanner(ctx, { w, h, variant, lang, night, tier, texts, style })
//       variant: 'main-left' | 'main-right' | 'main-top' | 'side'
//              | 'thcs-a-left' | 'thcs-a-right' | 'thcs-a-top' | 'thcs-b-left' | 'thcs-b-right' | 'thcs-b-top'
//   paintTributeAtlas(ctx, atlasKey, { tier, lang, night, texts, style })   atlasKey: 'thpt_gates' | 'thcs_gates'
//   NQ_TRIBUTE_GEOMETRY   physical sizes (m), mounting positions, per-TIER texture sizes, atlas cells
//   NQ_TRIBUTE_CONTENT    the content rows to add to content/nq/yard.json (+ content/lm/thcsnq_signs.json)
//   NQ_TRIBUTE_PALETTE / NQ_TRIBUTE_FONTS
//
// `texts` is a { key: UiText } map for ONE language (the game builds it from its content tables);
// any key that is missing falls back to NQ_TRIBUTE_CONTENT. `style` defaults to 'cham' (the recommended
// direction); 'sonmai' and 'giay' are the two alternative directions shown to the owner and can be deleted
// once the direction is final.

const TAU = Math.PI * 2, D = Math.PI / 180;

export const NQ_TRIBUTE_FONTS = Object.freeze({
  title: '"Baloo 2", "Be Vietnam Pro", system-ui, sans-serif',   // weight 800
  text: '"Be Vietnam Pro", system-ui, sans-serif',               // weights 600 / 700
  load: Object.freeze(['800 64px "Baloo 2"', '700 32px "Be Vietnam Pro"', '600 32px "Be Vietnam Pro"']),
});
const TITLE = NQ_TRIBUTE_FONTS.title, TEXT = NQ_TRIBUTE_FONTS.text;

// ---------------------------------------------------------------------------------------------------------
// Content (vi primary, en for the live language switch). Own wording; no facts about the school.
export const NQ_TRIBUTE_CONTENT = Object.freeze({
  ...Object.fromEntries(Object.entries(YARD_COPY).filter(([key]) => key.startsWith('tribute_') || key === 'school_name')),
  school_name_thcs: THCS_COPY.school_name_thcs,
});
export function tributeTexts(lang = 'vi', table = YARD_COPY) {
  return Object.fromEntries(Object.keys(NQ_TRIBUTE_CONTENT).map(key => [key,
    contentText(Object.hasOwn(table, key) ? table : key === 'school_name_thcs' ? THCS_COPY : YARD_COPY, key, lang)]));
}

// ---------------------------------------------------------------------------------------------------------
// Palettes. 'cham' = indigo cloth, warm gold lettering, coral flame-flowers (the recommended direction).
const CHAM_DAY = {
  field0: '#2C3A7C', field1: '#1C2557', fieldFlat: '#232E68', edge: '#141B45',
  frame: '#E9C36C', frameSoft: 'rgba(233,195,108,0.55)',
  hero0: '#FFF6DF', hero1: '#F6D88F', heroFlat: '#FBE7B4', heroShadow: 'rgba(12,16,48,0.55)',
  kicker: '#F2CC78', small: '#DADFF6', ray: '255,222,160', glow: '255,214,150',
  petal: '#E9573F', petalLight: '#F78A63', petalDark: '#B5362B', standard: '#FFEBC8', stamen: '#F7CD62',
  leaf: '#62AC7C', leafDark: '#3E8160', stem: '#7A5A3C', seed: '#4A2A16',
  ribbon: '#D94C38', ribbonDark: '#9E2F25', ribbonText: '#FFF3D6',
  page: '#F8EBC9', pageShade: '#DCC48F', cover: '#C2912F', pageLine: 'rgba(120,96,52,0.55)',
  seal: '#EFC665', sealLight: '#F9E3A0', sealInk: '#1C2557', hem: '#E9C36C',
};
const CHAM_NIGHT = {
  ...CHAM_DAY,
  field0: '#1F2A62', field1: '#11173B', fieldFlat: '#182050', edge: '#0A0E2A',
  frame: '#F0B95A', frameSoft: 'rgba(240,185,90,0.5)',
  hero0: '#FFEFCB', hero1: '#F7C76E', heroFlat: '#FBDD9C', heroShadow: 'rgba(5,7,26,0.6)',
  kicker: '#F5BE60', small: '#C9CEEC', ray: '255,200,120', glow: '255,190,110',
  petal: '#E2553F', petalLight: '#F58A5E', petalDark: '#A93327', standard: '#FFE3B4', stamen: '#F9C452',
  leaf: '#4E9A72', leafDark: '#2F6E54',
  ribbon: '#CF4635', ribbonDark: '#8E2A22', ribbonText: '#FFEBC4',
  page: '#F1DBA6', pageShade: '#CDAE72', cover: '#B58226',
  seal: '#F1BC55', sealLight: '#FAD98A', sealInk: '#141B45', hem: '#F0B95A',
  wash: '255,186,104',
};
const SONMAI_DAY = {
  ...CHAM_DAY,
  field0: '#55211C', field1: '#30130F', fieldFlat: '#431A16', edge: '#1F0B09',
  frame: '#E3B24C', frameSoft: 'rgba(227,178,76,0.55)',
  hero0: '#FBEFD2', hero1: '#EDC56A', heroFlat: '#F3DCA0', heroShadow: 'rgba(20,6,4,0.6)',
  kicker: '#E9BD5C', small: '#EBDCC4', ray: '236,190,96', glow: '240,190,100',
  petal: '#E2AC3F', petalLight: '#F3CF74', petalDark: '#B37A22', standard: '#F6E2A6', stamen: '#F3CF74',
  leaf: '#7C9A52', leafDark: '#4F6B36', stem: '#6A4A2A', seed: '#3A1D10',
  ribbon: '#C2412E', ribbonDark: '#84271C', ribbonText: '#FBEFD2',
  page: '#EFE3C8', pageShade: '#CDB98C', cover: '#B8862B',
  seal: '#E3B24C', sealLight: '#F5D988', sealInk: '#3A140F', hem: '#E3B24C', fleck: '239,227,200',
};
const SONMAI_NIGHT = {
  ...SONMAI_DAY,
  field0: '#421812', field1: '#210B08', fieldFlat: '#32110D', edge: '#120504',
  hero0: '#F9E6BC', hero1: '#EDB656', heroFlat: '#F1CE86', kicker: '#EDB04C', small: '#DCCBAE',
  petal: '#DFA233', petalLight: '#F2C562', leaf: '#6B8A48', leafDark: '#415A2C', wash: '255,176,90',
};
const GIAY_DAY = {
  ...CHAM_DAY,
  field0: '#F8EDD3', field1: '#EEDDB6', fieldFlat: '#F3E5C5', edge: '#D8C192',
  frame: '#27346F', frameSoft: 'rgba(39,52,111,0.4)',
  hero0: '#27346F', hero1: '#1C2557', heroFlat: '#27346F', heroShadow: 'rgba(255,255,255,0)',
  kicker: '#B8402E', small: '#3B4577', ray: '217,164,65', glow: '255,255,255',
  ribbon: '#27346F', ribbonDark: '#1A2250', ribbonText: '#FFF3D6',
  band: '#27346F', bandText0: '#FFF6DF', bandText1: '#F6D88F', bandShadow: 'rgba(60,44,20,0.28)',
  wave0: '#E4B458', wave1: '#62AC7C', wave2: '#3D4A8C', cutShadow: 'rgba(70,50,20,0.30)',
  seal: '#D94C38', sealLight: '#E96A52', sealInk: '#FFF3D6', hem: '#D94C38', paper: true,
};
const GIAY_NIGHT = {
  ...GIAY_DAY,
  field0: '#EBD6A8', field1: '#D9BF8A', fieldFlat: '#E2CB99', edge: '#B79A62',
  kicker: '#A63A2A', wave0: '#D6A44A', wave1: '#4E9A72', page: '#F1DBA6', wash: '255,176,90',
};
const STYLES = Object.freeze({
  cham: Object.freeze({ day: CHAM_DAY, night: CHAM_NIGHT, flower: 'phuong', stage: 'book' }),
  sonmai: Object.freeze({ day: SONMAI_DAY, night: SONMAI_NIGHT, flower: 'sun', stage: 'sun' }),
  giay: Object.freeze({ day: GIAY_DAY, night: GIAY_NIGHT, flower: 'phuong', stage: 'band' }),
});
export const NQ_TRIBUTE_STYLES = Object.freeze(Object.keys(STYLES));
export const NQ_TRIBUTE_PALETTE = Object.freeze({ day: Object.freeze({ ...CHAM_DAY }), night: Object.freeze({ ...CHAM_NIGHT }) });

// ---------------------------------------------------------------------------------------------------------
// Geometry (metres). x = along the gate front, measured from the gate centre line (left/right as seen
// from the street); y = height above the pavement; z = distance in front of the gate axis (street side).
// Pier cloths share one aspect (9:32) so one painter serves all gates. Every `covers` note was read from
// the landmark code (file:line in RECIPE.md).
const cell = (x, y, w, h, rot = false) => Object.freeze({ x, y, w, h, rot });   // rot: content is stored turned 90° clockwise
export const NQ_TRIBUTE_GEOMETRY = Object.freeze({
  units: 'm',
  stage: Object.freeze({
    size: Object.freeze([6.0, 3.0]), aspect: 2,
    mount: 'replaces the flat backdrop face of js/nq/yard/decor.js (box 6 x 3 x 0.1): centre y = 2.12 + stageBase, z = -1.36',
    texture: Object.freeze({ 3: Object.freeze([1536, 768]), 2: Object.freeze([1024, 512]), 1: Object.freeze([704, 352]), 0: Object.freeze([704, 352]) }),
    photoSafe: 'x 1.2–4.8 m, y 0–1.75 m above the stage floor: no text, only the low-contrast book and rays',
  }),
  pieces: Object.freeze({
    'main-left': Object.freeze({ kind: 'pier', size: Object.freeze([0.65, 2.31]), centre: Object.freeze([-2.5, 1.845, 0.62]), text: Object.freeze({ main: ['tribute_motto'], seal: ['tribute_seal'] }) }),
    'main-right': Object.freeze({ kind: 'pier', size: Object.freeze([0.65, 2.31]), centre: Object.freeze([2.5, 1.845, 0.62]), text: Object.freeze({ main: ['tribute_hero'], seal: ['tribute_seal'] }) }),
    'main-top': Object.freeze({ kind: 'top', size: Object.freeze([4.0, 0.5625]), centre: Object.freeze([0, 3.88, 0.62]), text: Object.freeze({ title: ['tribute_welcome'], sub: ['tribute_day_name'] }) }),
    'side': Object.freeze({ kind: 'pier', size: Object.freeze([0.72, 2.56]), centre: Object.freeze([[-3.535, 2.03, 0.5], [3.535, 2.03, 0.5]]), text: Object.freeze({ main: ['tribute_welcome'] }) }),
    'thcs-a-left': Object.freeze({ kind: 'pier', size: Object.freeze([0.65, 2.31]), centre: Object.freeze([-2.9, 2.005, 0.43]), text: Object.freeze({ main: ['tribute_motto'], seal: ['tribute_seal'] }) }),
    'thcs-a-right': Object.freeze({ kind: 'pier', size: Object.freeze([0.65, 2.31]), centre: Object.freeze([2.9, 2.005, 0.43]), text: Object.freeze({ main: ['tribute_hero'], seal: ['tribute_seal'] }) }),
    'thcs-a-top': Object.freeze({ kind: 'top', size: Object.freeze([5.4, 0.82]), centre: Object.freeze([0, 4.91, 0.43]), text: Object.freeze({ title: ['tribute_welcome'], sub: ['school_name_thcs', 'tribute_day_name'] }) }),
    'thcs-b-left': Object.freeze({ kind: 'pier', size: Object.freeze([0.62, 2.20]), centre: Object.freeze([-4.65, 2.70, 0.49]), text: Object.freeze({ main: ['tribute_motto'], seal: ['tribute_seal'] }) }),
    'thcs-b-right': Object.freeze({ kind: 'pier', size: Object.freeze([0.62, 2.20]), centre: Object.freeze([4.65, 2.70, 0.49]), text: Object.freeze({ main: ['tribute_hero'], seal: ['tribute_seal'] }) }),
    'thcs-b-top': Object.freeze({ kind: 'top', size: Object.freeze([8.32, 0.78]), centre: Object.freeze([0, 4.05, 0.0]), text: Object.freeze({ title: ['tribute_kicker'], sub: ['school_name_thcs', 'tribute_hero'] }) }),
  }),
  // Atlas layouts at TIER 3; multiply by `scale[tier]` for the other tiers. Pier cells are stored rotated.
  atlases: Object.freeze({
    thpt_gates: Object.freeze({
      size: Object.freeze([1024, 432]), scale: Object.freeze({ 3: 1, 2: 0.75, 1: 0.5, 0: 0.5 }),
      cells: Object.freeze({ 'main-top': cell(0, 0, 1024, 144), 'main-left': cell(0, 144, 512, 144, true), 'main-right': cell(512, 144, 512, 144, true), 'side': cell(0, 288, 512, 144, true) }),
      free: cell(512, 288, 512, 144),
    }),
    thcs_gates: Object.freeze({
      size: Object.freeze([1536, 432]), scale: Object.freeze({ 3: 1, 2: 0.75, 1: 0.5, 0: 0.5 }),
      // thcs-a-left/right double as thcs-b-left/right (same texts, same 9:32 cloth at a different physical size).
      cells: Object.freeze({ 'thcs-b-top': cell(0, 0, 1536, 144), 'thcs-a-top': cell(0, 144, 944, 144), 'thcs-a-left': cell(944, 144, 512, 144, true), 'thcs-a-right': cell(0, 288, 512, 144, true) }),
      alias: Object.freeze({ 'thcs-b-left': 'thcs-a-left', 'thcs-b-right': 'thcs-a-right' }),
      free: cell(512, 288, 1024, 144),
    }),
  }),
});

// ---------------------------------------------------------------------------------------------------------
// helpers
function mulberry(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const clean = t => uiPlain(t).replace(/\s+/g, ' ').trim();
const wordsOf = t => [...uiPlain(t).matchAll(/\S+/g)].map(m => uiSlice(t, m.index, m.index + m[0].length));
function upper(t, lang) { return uiUpper(t, lang === 'en' ? 'en' : 'vi'); }
function setFont(ctx, weight, px, family, tracking = 0) {
  ctx.font = `${weight} ${Math.max(1, px).toFixed(2)}px ${family}`;
  try { if ('letterSpacing' in ctx) ctx.letterSpacing = (tracking * px).toFixed(2) + 'px'; } catch { /* older engines: no tracking */ }
}
function resetTracking(ctx) { try { if ('letterSpacing' in ctx) ctx.letterSpacing = '0px'; } catch { /* ignore */ } }

// All ways to cut `words` into n consecutive lines (words.length is small); returns the most balanced one.
function balanced(ctx, words, n) {
  if (n <= 1) return [uiJoin(words, ' ')];
  if (words.length > 14) { // greedy fallback for very long strings
    const per = Math.ceil(words.length / n), out = [];
    for (let i = 0; i < words.length; i += per) out.push(uiJoin(words.slice(i, i + per), ' '));
    return out;
  }
  let best = null;
  const walk = (start, left, acc) => {
    if (left === 1) {
      const lines = [...acc, uiJoin(words.slice(start), ' ')];
      const widest = Math.max(...lines.map(l => ctx.measureText(uiPlain(l)).width));
      if (!best || widest < best.widest) best = { widest, lines };
      return;
    }
    for (let end = start + 1; end <= words.length - (left - 1); end++) walk(end, left - 1, [...acc, uiJoin(words.slice(start, end), ' ')]);
  };
  walk(0, n, []);
  return best.lines;
}

/**
 * Shrink-to-fit text block: one line down to `minPx`, then wrap (balanced) up to `maxLines`, then keep
 * shrinking — the block never leaves the box. Line height >= 1.14 em keeps stacked Vietnamese marks clear.
 * box = {x, y, w, h}. Returns the metrics that were used ({px, lines, top, bottom, left, right}).
 */
function fitBlock(ctx, raw, box, o) {
  let text = raw;
  if (!text || !clean(text) || box.w <= 0 || box.h <= 0) return null;
  if (o.upper) text = upper(text, o.lang);
  const words = wordsOf(text), lineH = Math.max(1.14, o.lineH ?? 1.16), ref = 100, track = o.tracking || 0;
  const family = o.family || TEXT, weight = o.weight || 700;
  setFont(ctx, weight, ref, family, track);
  const maxLines = Math.max(1, Math.min(o.maxLines ?? 1, words.length));
  const first = o.perWord ? maxLines : 1;
  let pick = null;
  for (let n = first; n <= maxLines; n++) {
    const lines = o.perWord && words.length <= maxLines ? words.slice() : balanced(ctx, words, n);
    const widest = Math.max(1, ...lines.map(l => ctx.measureText(uiPlain(l)).width - track * ref));
    const px = Math.min(o.maxPx, box.w / widest * ref, box.h / (1.08 + (lines.length - 1) * lineH));
    if (!pick || px > pick.px + 0.01) pick = { px, lines };
    if (px >= (o.minPx ?? 0)) { pick = { px, lines }; break; }
  }
  let { px, lines } = pick, asc = 0, desc = 0, height = 0;
  for (let pass = 0; pass < 2; pass++) {
    setFont(ctx, weight, px, family, track);
    const a = ctx.measureText(uiPlain(lines[0])), z = ctx.measureText(uiPlain(lines[lines.length - 1]));
    asc = Number.isFinite(a.actualBoundingBoxAscent) && a.actualBoundingBoxAscent > 0 ? a.actualBoundingBoxAscent : px * 0.86;
    desc = Number.isFinite(z.actualBoundingBoxDescent) ? Math.max(0, z.actualBoundingBoxDescent) : px * 0.24;
    height = asc + desc + (lines.length - 1) * lineH * px;
    if (height <= box.h + 0.5) break;
    px *= box.h / height;
  }
  const align = o.align || 'center', valign = o.valign || 'middle';
  let y = box.y + asc + (valign === 'top' ? 0 : valign === 'bottom' ? box.h - height : (box.h - height) / 2);
  const x = align === 'left' ? box.x : align === 'right' ? box.x + box.w : box.x + box.w / 2 + track * px / 2;
  const top = y - asc;
  ctx.textAlign = align; ctx.textBaseline = 'alphabetic';
  let left = Infinity, right = -Infinity;
  const widths = lines.map(l => Math.min(box.w, ctx.measureText(uiPlain(l)).width - track * px));
  if (o.shadow) {
    ctx.fillStyle = o.shadow; const off = Math.max(0.6, px * (o.shadowOffset ?? 0.035));
    let ys = y; for (const l of lines) { drawUiText(ctx, l, x + off * 0.4, ys + off, box.w + track * px); ys += lineH * px; }
  }
  ctx.fillStyle = typeof o.fill === 'function' ? o.fill(top, top + height) : o.fill;
  for (let i = 0; i < lines.length; i++) {
    // Keep the fitted array lookup explicitly branded for the release text proof.
    drawUiText(ctx, uiSlice(lines[i], 0, uiPlain(lines[i]).length), x, y, box.w + track * px);
    const l = align === 'left' ? box.x : align === 'right' ? box.x + box.w - widths[i] : box.x + (box.w - widths[i]) / 2;
    left = Math.min(left, l); right = Math.max(right, l + widths[i]);
    y += lineH * px;
  }
  resetTracking(ctx);
  return { px, lines, top, bottom: top + height, left, right, asc, desc };
}

function rr(ctx, x, y, w, h, r) {
  const q = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath(); ctx.moveTo(x + q, y);
  ctx.lineTo(x + w - q, y); ctx.arcTo(x + w, y, x + w, y + q, q);
  ctx.lineTo(x + w, y + h - q); ctx.arcTo(x + w, y + h, x + w - q, y + h, q);
  ctx.lineTo(x + q, y + h); ctx.arcTo(x, y + h, x, y + h - q, q);
  ctx.lineTo(x, y + q); ctx.arcTo(x, y, x + q, y, q); ctx.closePath();
}
function diamond(ctx, x, y, r) { ctx.beginPath(); ctx.moveTo(x, y - r); ctx.lineTo(x + r, y); ctx.lineTo(x, y + r); ctx.lineTo(x - r, y); ctx.closePath(); }

// ---------------------------------------------------------------------------------------------------------
// ornament (all original, procedural)
function petalPath(ctx, r, wide) {
  ctx.beginPath(); ctx.moveTo(0, 0);
  ctx.bezierCurveTo(r * .26, -r * .04, r * .30, -r * wide * .92, r * .62, -r * wide);
  ctx.bezierCurveTo(r * .88, -r * wide * 1.02, r * 1.04, -r * wide * .5, r, 0);
  ctx.bezierCurveTo(r * 1.04, r * wide * .5, r * .88, r * wide * 1.02, r * .62, r * wide);
  ctx.bezierCurveTo(r * .30, r * wide * .92, r * .26, r * .04, 0, 0); ctx.closePath();
}

// Flame-tree blossom (hoa phượng): four spoon petals + one pale streaked standard petal + gold stamens.
function drawPhuong(ctx, x, y, r, rotDeg, P, hi) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rotDeg * D);
  if (hi) {
    ctx.fillStyle = P.leafDark;
    for (let i = 0; i < 5; i++) { ctx.save(); ctx.rotate((-54 + i * 72) * D); ctx.beginPath(); ctx.ellipse(r * .3, 0, r * .3, r * .075, 0, 0, TAU); ctx.fill(); ctx.restore(); }
  }
  for (const a of [54, 126, -18, -162]) {
    ctx.save(); ctx.rotate(a * D); petalPath(ctx, r, .37);
    if (hi) { const g = ctx.createLinearGradient(0, 0, r, 0); g.addColorStop(0, P.petalDark); g.addColorStop(.5, P.petal); g.addColorStop(1, P.petalLight); ctx.fillStyle = g; }
    else ctx.fillStyle = P.petal;
    ctx.fill();
    if (hi) {
      ctx.strokeStyle = P.petalDark; ctx.globalAlpha = .5; ctx.lineWidth = Math.max(r * .03, .004 * r); ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(r * .2, 0); ctx.quadraticCurveTo(r * .5, r * .05, r * .86, 0); ctx.stroke(); ctx.globalAlpha = 1;
    }
    ctx.restore();
  }
  ctx.save(); ctx.rotate(-90 * D); petalPath(ctx, r * .98, .40); ctx.fillStyle = P.standard; ctx.fill();
  ctx.strokeStyle = P.petal; ctx.lineCap = 'round'; ctx.lineWidth = r * .04;
  for (const [dy, len] of (hi ? [[-.2, .42], [-.1, .56], [0, .62], [.1, .56], [.2, .42]] : [[-.12, .5], [.12, .5]])) {
    ctx.beginPath(); ctx.moveTo(r * .26, r * dy * .45); ctx.lineTo(r * (.26 + len * .72), r * dy * 1.25); ctx.stroke();
  }
  ctx.restore();
  if (hi) {
    ctx.strokeStyle = P.stamen; ctx.fillStyle = P.stamen; ctx.lineWidth = r * .026; ctx.lineCap = 'round';
    for (let i = 0; i < 6; i++) {
      const a = (28 + i * 25) * D, ex = Math.cos(a) * r * .8, ey = Math.sin(a) * r * .8;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(ex * .35 - ey * .22, ey * .35 + ex * .22, ex, ey); ctx.stroke();
      ctx.beginPath(); ctx.arc(ex, ey, r * .045, 0, TAU); ctx.fill();
    }
  }
  ctx.fillStyle = P.stamen; ctx.beginPath(); ctx.arc(0, 0, r * .12, 0, TAU); ctx.fill();
  ctx.restore();
}
function drawSunflower(ctx, x, y, r, rotDeg, P, hi) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rotDeg * D);
  const n = hi ? 16 : 10;
  for (let layer = 0; layer < (hi ? 2 : 1); layer++) {
    const rad = r * (layer ? .84 : 1); ctx.fillStyle = layer ? P.petalLight : P.petal;
    for (let i = 0; i < n; i++) {
      ctx.save(); ctx.rotate((i + layer * .5) * TAU / n); ctx.beginPath();
      ctx.moveTo(rad * .3, 0); ctx.quadraticCurveTo(rad * .62, -rad * .2, rad, 0); ctx.quadraticCurveTo(rad * .62, rad * .2, rad * .3, 0); ctx.fill(); ctx.restore();
    }
  }
  ctx.fillStyle = P.seed; ctx.beginPath(); ctx.arc(0, 0, r * .42, 0, TAU); ctx.fill();
  if (hi) {
    ctx.strokeStyle = P.petalDark; ctx.lineWidth = r * .035; ctx.beginPath(); ctx.arc(0, 0, r * .30, 0, TAU); ctx.stroke();
    ctx.fillStyle = P.petalDark; for (let i = 0; i < 7; i++) { const a = i * TAU / 7; ctx.beginPath(); ctx.arc(Math.cos(a) * r * .15, Math.sin(a) * r * .15, r * .035, 0, TAU); ctx.fill(); }
  }
  ctx.restore();
}
const flower = (ctx, kind, ...rest) => (kind === 'sun' ? drawSunflower : drawPhuong)(ctx, ...rest);

// Feathery compound leaf of the flame tree: a curved midrib with paired leaflets.
function drawFrond(ctx, x, y, len, angDeg, curl, P, hi) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(angDeg * D);
  const n = hi ? 12 : 6;
  for (let i = 0; i < n; i++) {
    const t = .14 + .86 * i / (n - 1), px = len * t, py = curl * len * 4 * t * (1 - t), a = Math.atan2(curl * 4 * (1 - 2 * t), 1);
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

// Cluster recipes in unit space (y up is negative). [leaves], [flowers], [buds], [loose petals]
const CLUSTERS = Object.freeze({
  flank: { // grows out of a bottom corner
    stems: [[.02, -.02, .02, -.46, .34, -.76], [.02, -.02, .30, -.34, .64, -.21]],
    leaves: [[.03, -.03, .82, -84, .10], [.05, -.05, .88, -63, .08], [.06, -.04, .80, -41, -.06], [.05, -.02, .74, -21, -.10], [.03, -.01, .52, -5, -.08]],
    flowers: [[.17, -.19, .150, 10], [.31, -.41, .135, -10], [.11, -.46, .120, 40], [.39, -.14, .120, -25], [.55, -.27, .100, 20], [.22, -.68, .098, 5], [.63, -.08, .085, -40]],
    buds: [[.36, -.80, .034], [.45, -.57, .038], [.71, -.22, .034], [.12, -.87, .03]],
    petals: [[.64, -.63, .046, 30], [.82, -.43, .04, -50], [.50, -.93, .036, 80], [.93, -.17, .036, 10]],
  },
  pier: { // fans up from a bottom centre
    stems: [],
    leaves: [[0, 0, .78, -152, .12], [0, 0, .78, -28, -.12], [0, 0, .98, -118, .10], [0, 0, .98, -62, -.10], [0, 0, 1.02, -90, .04]],
    flowers: [[0, -.40, .27, 0], [-.28, -.20, .19, -30], [.28, -.20, .19, 30]],
    buds: [[-.31, -.62, .055], [.23, -.74, .05], [.02, -.90, .042]],
    petals: [],
  },
  end: { // lies along a horizontal banner, anchored at its end
    stems: [],
    leaves: [[0, .04, 1.28, -10, -.07], [0, 0, 1.12, -36, .08], [0, .02, 1.12, 24, -.10], [0, 0, .80, -64, .10], [0, 0, .80, 56, -.10]],
    flowers: [[.30, .02, .27, 15], [.63, -.18, .19, -20], [.61, .24, .17, 40]],
    buds: [[.97, .03, .048], [.90, -.31, .042]],
    petals: [],
  },
});
function drawCluster(ctx, name, x, y, size, flip, P, hi, kind) {
  const c = CLUSTERS[name];
  ctx.save(); ctx.translate(x, y); ctx.scale(flip ? -size : size, size);
  if (P.cutShadow && hi) { ctx.shadowColor = P.cutShadow; ctx.shadowOffsetX = size * .012; ctx.shadowOffsetY = size * .016; ctx.shadowBlur = 0; }
  ctx.strokeStyle = P.stem; ctx.lineCap = 'round'; ctx.lineWidth = .014;
  for (const [x0, y0, cx, cy, x1, y1] of (hi ? c.stems : [])) { ctx.beginPath(); ctx.moveTo(x0, y0); ctx.quadraticCurveTo(cx, cy, x1, y1); ctx.stroke(); }
  const leaves = hi ? c.leaves : c.leaves.slice(0, 3);
  for (const [lx, ly, len, ang, curl] of leaves) drawFrond(ctx, lx, ly, len, ang, curl, P, hi);
  if (hi) for (const [bx, by, br] of c.buds) {
    ctx.fillStyle = P.leafDark; ctx.beginPath(); ctx.arc(bx, by, br, 0, TAU); ctx.fill();
    ctx.fillStyle = kind === 'sun' ? P.petal : P.petalDark; ctx.beginPath(); ctx.arc(bx + br * .25, by - br * .25, br * .62, 0, TAU); ctx.fill();
  }
  const flowers = hi ? c.flowers : c.flowers.slice(0, Math.min(4, c.flowers.length));
  for (let i = flowers.length - 1; i >= 0; i--) { const [fx, fy, fr, rot] = flowers[i]; flower(ctx, kind, fx, fy, fr, rot, P, hi); }
  if (hi && kind !== 'sun') for (const [px, py, pr, rot] of c.petals) {
    ctx.save(); ctx.translate(px, py); ctx.rotate(rot * D); petalPath(ctx, pr, .4); ctx.fillStyle = P.petal; ctx.globalAlpha = .85; ctx.fill(); ctx.restore();
  }
  ctx.restore();
}

function drawBook(ctx, cx, cy, w, P, hi) {
  ctx.save(); ctx.translate(cx, cy);
  if (P.cutShadow && hi) { ctx.shadowColor = P.cutShadow; ctx.shadowOffsetY = w * .014; ctx.shadowBlur = 0; }
  ctx.fillStyle = P.cover; ctx.beginPath(); ctx.moveTo(-.53 * w, -.215 * w); ctx.lineTo(-.53 * w, .09 * w);
  ctx.quadraticCurveTo(-.26 * w, .0, 0, .14 * w); ctx.quadraticCurveTo(.26 * w, 0, .53 * w, .09 * w); ctx.lineTo(.53 * w, -.215 * w); ctx.closePath(); ctx.fill();
  ctx.shadowColor = 'transparent';
  for (const sgn of [-1, 1]) {
    ctx.beginPath(); ctx.moveTo(0, -.20 * w); ctx.quadraticCurveTo(sgn * .25 * w, -.34 * w, sgn * .5 * w, -.25 * w);
    ctx.lineTo(sgn * .5 * w, .05 * w); ctx.quadraticCurveTo(sgn * .25 * w, -.04 * w, 0, .10 * w); ctx.closePath();
    if (hi) { const g = ctx.createLinearGradient(0, 0, sgn * .5 * w, 0); g.addColorStop(0, P.pageShade); g.addColorStop(.22, P.page); g.addColorStop(1, P.page); ctx.fillStyle = g; }
    else ctx.fillStyle = P.page;
    ctx.fill();
    if (hi) {
      ctx.strokeStyle = P.pageLine; ctx.lineWidth = Math.max(w * .006, .6); ctx.lineCap = 'round';
      for (let i = 0; i < 4; i++) { const y = (-.135 + i * .05) * w; ctx.beginPath(); ctx.moveTo(sgn * .07 * w, y); ctx.quadraticCurveTo(sgn * .26 * w, y - .105 * w, sgn * .44 * w, y - .045 * w); ctx.stroke(); }
    }
  }
  ctx.strokeStyle = P.cover; ctx.lineWidth = Math.max(w * .012, 1); ctx.beginPath(); ctx.moveTo(0, -.20 * w); ctx.lineTo(0, .10 * w); ctx.stroke();
  if (hi) { // bookmark ribbon
    ctx.fillStyle = P.ribbon; ctx.beginPath(); ctx.moveTo(.035 * w, .085 * w); ctx.lineTo(.085 * w, .075 * w); ctx.lineTo(.085 * w, .215 * w);
    ctx.lineTo(.06 * w, .19 * w); ctx.lineTo(.035 * w, .215 * w); ctx.closePath(); ctx.fill();
  }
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

// Thin double frame with a small diamond set into each corner.
function drawFrame(ctx, x, y, w, h, u, P, hi) {
  ctx.strokeStyle = P.frame; ctx.lineWidth = Math.max(u * 3, 1.2); ctx.lineJoin = 'miter';
  ctx.strokeRect(x, y, w, h);
  if (!hi) return;
  const g = u * 13;
  ctx.strokeStyle = P.frameSoft; ctx.lineWidth = Math.max(u * 1.3, .8); ctx.strokeRect(x + g, y + g, w - 2 * g, h - 2 * g);
  ctx.fillStyle = P.frame;
  for (const [px, py] of [[x, y], [x + w, y], [x, y + h], [x + w, y + h]]) { diamond(ctx, px + (px === x ? g : -g), py + (py === y ? g : -g), u * 7.5); ctx.fill(); }
}
// rule — diamond — rule
function drawRule(ctx, cx, y, half, u, color) {
  ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineWidth = Math.max(u * 2.2, 1); ctx.lineCap = 'round';
  const inner = u * 16;
  if (half > inner) { ctx.beginPath(); ctx.moveTo(cx - half, y); ctx.lineTo(cx - inner, y); ctx.moveTo(cx + inner, y); ctx.lineTo(cx + half, y); ctx.stroke(); }
  diamond(ctx, cx, y, u * 7); ctx.fill();
}
// a short rule ending in a diamond on each side of a text line
function sideRules(ctx, left, right, y, len, u, color) {
  ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineWidth = Math.max(u * 2.2, 1); ctx.lineCap = 'round';
  for (const s of [-1, 1]) {
    const x0 = (s < 0 ? left : right) + s * u * 30, x1 = x0 + s * len;
    ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(x1, y); ctx.stroke(); diamond(ctx, x1 + s * u * 14, y, u * 6); ctx.fill();
  }
}
function drawRibbon(ctx, cx, cy, w, h, P, hi) {
  const x0 = cx - w / 2, y0 = cy - h / 2, t = h * .95, drop = h * .26;
  if (hi) for (const s of [-1, 1]) {
    const ex = cx + s * w / 2;
    ctx.fillStyle = P.ribbonDark; ctx.beginPath(); ctx.moveTo(ex - s * h * .5, y0 + drop); ctx.lineTo(ex + s * t, y0 + drop); ctx.lineTo(ex + s * (t - h * .36), cy + drop);
    ctx.lineTo(ex + s * t, y0 + h + drop); ctx.lineTo(ex - s * h * .5, y0 + h + drop); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.28)'; ctx.beginPath(); ctx.moveTo(ex, y0 + h); ctx.lineTo(ex - s * h * .5, y0 + h + drop); ctx.lineTo(ex - s * h * .5, y0 + h); ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = P.ribbon; ctx.fillRect(x0, y0, w, h);
  if (hi) { ctx.strokeStyle = 'rgba(255,240,210,0.38)'; ctx.lineWidth = Math.max(h * .03, .8); ctx.beginPath(); ctx.moveTo(x0, y0 + h * .13); ctx.lineTo(x0 + w, y0 + h * .13); ctx.moveTo(x0, y0 + h * .87); ctx.lineTo(x0 + w, y0 + h * .87); ctx.stroke(); }
}
// Scalloped rosette carrying the date.
function drawSeal(ctx, cx, cy, r, text, P, hi, lang, F) {
  const n = 16;
  ctx.fillStyle = P.seal; ctx.beginPath();
  for (let i = 0; i < n; i++) { const a = i * TAU / n; ctx.moveTo(cx + Math.cos(a) * r * .86 + r * .17, cy + Math.sin(a) * r * .86); ctx.arc(cx + Math.cos(a) * r * .86, cy + Math.sin(a) * r * .86, r * .17, 0, TAU); }
  ctx.moveTo(cx + r * .88, cy); ctx.arc(cx, cy, r * .88, 0, TAU); ctx.fill();
  if (hi) { const g = ctx.createRadialGradient(cx - r * .3, cy - r * .35, r * .1, cx, cy, r); g.addColorStop(0, P.sealLight); g.addColorStop(1, P.seal); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, r * .86, 0, TAU); ctx.fill(); }
  ctx.strokeStyle = P.sealInk; ctx.globalAlpha = .6; ctx.lineWidth = Math.max(r * .03, .8); ctx.beginPath(); ctx.arc(cx, cy, r * .72, 0, TAU); ctx.stroke(); ctx.globalAlpha = 1;
  fitBlock(ctx, text, { x: cx - r * .58, y: cy - r * .36, w: r * 1.16, h: r * .72 }, { family: F.title, weight: 800, maxPx: r * .8, minPx: 4, fill: P.sealInk, lang });
}
function field(ctx, DW, DH, P, hi) {
  if (hi) { const g = ctx.createLinearGradient(0, 0, 0, DH); g.addColorStop(0, P.field0); g.addColorStop(1, P.field1); ctx.fillStyle = g; }
  else ctx.fillStyle = P.fieldFlat;
  ctx.fillRect(0, 0, DW, DH);
}
function paperFibres(ctx, DW, DH, seed, count) {
  const R = mulberry(seed); ctx.lineCap = 'round';
  for (let i = 0; i < count; i++) {
    const x = R() * DW, y = R() * DH, a = R() * TAU, l = 6 + R() * 22;
    ctx.strokeStyle = R() < .5 ? 'rgba(120,90,40,0.07)' : 'rgba(255,255,255,0.18)'; ctx.lineWidth = .8 + R();
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); ctx.stroke();
  }
}
function lacquerFlecks(ctx, DW, DH, P, seed, count) {
  const R = mulberry(seed);
  for (let i = 0; i < count; i++) {
    const edge = R(), x = R() * DW, y = edge < .5 ? DH * (1 - Math.pow(R(), 2.2) * .32) : DH * Math.pow(R(), 2.4) * .2, s = 2.5 + R() * 6, a = R() * TAU;
    ctx.fillStyle = `rgba(${P.fleck},${(.06 + R() * .16).toFixed(3)})`;
    ctx.beginPath(); ctx.moveTo(x + Math.cos(a) * s, y + Math.sin(a) * s);
    for (let k = 1; k < 4; k++) { const b = a + k * TAU / 4 + (R() - .5) * .9, q = s * (.6 + R() * .7); ctx.lineTo(x + Math.cos(b) * q, y + Math.sin(b) * q); }
    ctx.closePath(); ctx.fill();
  }
}
function heroFill(ctx, P, hi) {
  return hi ? (top, bottom) => { const g = ctx.createLinearGradient(0, top, 0, bottom); g.addColorStop(.15, P.hero0); g.addColorStop(1, P.hero1); return g; } : P.heroFlat;
}
function begin(ctx, o, DH) {
  const w = o.w, h = o.h, k = h / DH, DW = w / k;
  const style = STYLES[o.style] || STYLES.cham, P = o.night ? style.night : style.day;
  const hi = (o.tier ?? 2) >= 2, lang = o.lang === 'en' ? 'en' : 'vi';
  const fallback = tributeTexts(lang), T = keys => uiJoin((Array.isArray(keys) ? keys : [keys]).map(key => o.texts?.[key] ?? fallback[key]), ' · ');
  ctx.save();
  try { if ('lang' in ctx) ctx.lang = lang; } catch { /* older engines */ }
  ctx.beginPath(); ctx.rect(0, 0, w, h); ctx.clip();
  ctx.scale(k, k);
  const F = { title: o.fonts?.title || TITLE, text: o.fonts?.text || TEXT };
  return { DW, DH, P, hi, lang, T, style, night: !!o.night, F };
}
function nightWash(ctx, DW, DH, P, reach, alpha) {
  if (!P.wash) return;
  const g = ctx.createLinearGradient(0, 0, 0, DH * reach); g.addColorStop(0, `rgba(${P.wash},${alpha})`); g.addColorStop(1, `rgba(${P.wash},0)`);
  ctx.fillStyle = g; ctx.fillRect(0, 0, DW, DH * reach);
}

// What the painters return: the main lettering as painted, in canvas pixels (for tests and readability checks).
function metrics(fit, k) { return fit ? { px: fit.px * k, lines: fit.lines.map(uiPlain), top: fit.top * k, bottom: fit.bottom * k, left: fit.left * k, right: fit.right * k } : null; }

// ---------------------------------------------------------------------------------------------------------
/**
 * Stage backdrop, 6.0 x 3.0 m (2:1). Three levels: hero line, kicker, small school/place lines.
 * The centre-lower area carries only the low-contrast book and rays so avatars' heads stay clear of text.
 */
export function drawStageBackdrop(ctx, o) {
  const { DW, DH, P, hi, lang, T, style, night, F } = begin(ctx, o, 1024);
  const cx = DW / 2, m = 30, k = o.h / 1024;
  let out = null;
  field(ctx, DW, DH, P, hi);
  if (style.stage === 'sun') out = stageSun(ctx, DW, DH, P, hi, lang, T, night, style, F);
  else if (style.stage === 'band') out = stageBand(ctx, DW, DH, P, hi, lang, T, night, style, F);
  else {
    if (hi) {
      let g = ctx.createRadialGradient(cx, 330, 40, cx, 330, DW * .5); g.addColorStop(0, `rgba(${P.glow},${night ? .16 : .12})`); g.addColorStop(1, `rgba(${P.glow},0)`);
      ctx.fillStyle = g; ctx.fillRect(0, 0, DW, DH);
      drawRays(ctx, cx, 800, 980, 15, -168, -12, P, night ? .15 : .12);
      g = ctx.createRadialGradient(cx, DH * .5, DW * .28, cx, DH * .5, DW * .62); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, `rgba(8,10,34,${night ? .5 : .38})`);
      ctx.fillStyle = g; ctx.fillRect(0, 0, DW, DH);
      if (night) nightWash(ctx, DW, DH, P, .36, .11);
      const R = mulberry(2011); ctx.fillStyle = `rgba(${P.ray},0.55)`;
      for (let i = 0; i < 12; i++) { const side = i % 2 ? 1 : -1, x = cx + side * (170 + R() * 430), y = 500 + R() * 330; sparkle(ctx, x, y, 5 + R() * 8); }
    }
    drawFrame(ctx, m, m, DW - 2 * m, DH - 2 * m, 1, P, hi);
    drawCluster(ctx, 'flank', m + 6, DH - m - 6, 560, false, P, hi, style.flower);
    drawCluster(ctx, 'flank', DW - m - 6, DH - m - 6, 560, true, P, hi, style.flower);
    if (hi) { const g = ctx.createRadialGradient(cx, 760, 20, cx, 760, 330); g.addColorStop(0, `rgba(${P.glow},${night ? .30 : .22})`); g.addColorStop(1, `rgba(${P.glow},0)`); ctx.fillStyle = g; ctx.fillRect(cx - 340, 430, 680, 480); }
    drawBook(ctx, cx, 800, 430, P, hi);
    // level 3 (top): school name between two rules
    const school = fitBlock(ctx, T('school_name'), { x: cx - 520, y: 58, w: 1040, h: 46 }, { family: F.text, weight: 700, maxPx: 35, minPx: 22, upper: true, tracking: .16, fill: P.small, lang });
    if (school) sideRules(ctx, school.left, school.right, (school.top + school.bottom) / 2, 150, 1, P.frame);
    // level 2: kicker
    fitBlock(ctx, T('tribute_kicker'), { x: cx - 760, y: 118, w: 1520, h: 62 }, { family: F.text, weight: 700, maxPx: 47, minPx: 28, maxLines: 2, upper: true, tracking: .07, fill: P.kicker, lang });
    // level 1: hero
    const hero = fitBlock(ctx, T('tribute_hero'), { x: cx - 760, y: 190, w: 1520, h: 246 },
      { family: F.title, weight: 800, maxPx: 214, minPx: 110, maxLines: 2, lineH: 1.14, fill: heroFill(ctx, P, hi), shadow: hi ? P.heroShadow : null, lang });
    out = hero;
    drawRule(ctx, cx, Math.min(474, (hero ? hero.bottom : 430) + 30), 210, 1, P.frame);
    // level 3 (bottom): place and date on a ribbon at foot level
    const place = T('tribute_place_date');
    if (place) {
      setFont(ctx, 700, 31, F.text, .08); const tw = Math.min(700, ctx.measureText(uiPlain(upper(place, lang))).width + 110); resetTracking(ctx);
      drawRibbon(ctx, cx, 938, tw, 58, P, hi);
      fitBlock(ctx, place, { x: cx - tw / 2 + 24, y: 913, w: tw - 48, h: 50 }, { family: F.text, weight: 700, maxPx: 31, minPx: 14, upper: true, tracking: .08, fill: P.ribbonText, lang });
    }
  }
  ctx.restore();
  return metrics(out, k);
}

// Alternative direction B "Sơn mài": lacquer field, gold-leaf sun, left-aligned lettering, sunflowers.
function stageSun(ctx, DW, DH, P, hi, lang, T, night, style, F) {
  const m = 30, sx = DW * .80, sy = 300, sr = 250;
  if (hi) {
    lacquerFlecks(ctx, DW, DH, P, 1120, 420);
    let g = ctx.createRadialGradient(sx, sy, sr * .6, sx, sy, sr * 2.6); g.addColorStop(0, `rgba(${P.glow},.28)`); g.addColorStop(1, `rgba(${P.glow},0)`); ctx.fillStyle = g; ctx.fillRect(0, 0, DW, DH);
    ctx.strokeStyle = P.frame; ctx.lineCap = 'round';
    for (let i = 0; i < 48; i++) { const a = i * TAU / 48, r0 = sr + 22, r1 = sr + (i % 2 ? 70 : 128); ctx.globalAlpha = i % 2 ? .5 : .85; ctx.lineWidth = i % 2 ? 2.2 : 3.4; ctx.beginPath(); ctx.moveTo(sx + Math.cos(a) * r0, sy + Math.sin(a) * r0); ctx.lineTo(sx + Math.cos(a) * r1, sy + Math.sin(a) * r1); ctx.stroke(); }
    ctx.globalAlpha = 1;
    g = ctx.createRadialGradient(sx - 70, sy - 80, 20, sx, sy, sr); g.addColorStop(0, P.sealLight); g.addColorStop(1, P.petalDark); ctx.fillStyle = g;
  } else ctx.fillStyle = P.seal;
  ctx.beginPath(); ctx.arc(sx, sy, sr, 0, TAU); ctx.fill();
  if (hi) { ctx.strokeStyle = 'rgba(60,20,10,0.25)'; ctx.lineWidth = 2; for (const r of [.86, .7, .5]) { ctx.beginPath(); ctx.arc(sx, sy, sr * r, 0, TAU); ctx.stroke(); } if (night) nightWash(ctx, DW, DH, P, .4, .16); }
  fitBlock(ctx, T('tribute_seal'), { x: sx - sr * .68, y: sy - sr * .42, w: sr * 1.36, h: sr * .84 }, { family: F.title, weight: 800, maxPx: 190, minPx: 40, fill: P.sealInk, lang });
  drawFrame(ctx, m, m, DW - 2 * m, DH - 2 * m, 1, P, hi);
  drawCluster(ctx, 'flank', DW - m - 6, DH - m - 6, 600, true, P, hi, style.flower);
  drawCluster(ctx, 'flank', m + 6, DH - m - 6, 380, false, P, hi, style.flower);
  const x = 118, tw = sx - sr - 150 - x;
  fitBlock(ctx, T('school_name'), { x, y: 84, w: tw, h: 50 }, { family: F.text, weight: 700, maxPx: 37, minPx: 22, upper: true, tracking: .14, fill: P.small, align: 'left', lang });
  ctx.fillStyle = P.frame; ctx.fillRect(x, 150, 150, 5);
  const hero = fitBlock(ctx, T('tribute_hero'), { x, y: 176, w: tw, h: 250 }, { family: F.title, weight: 800, maxPx: 196, minPx: 110, maxLines: 2, lineH: 1.14, align: 'left', fill: heroFill(ctx, P, hi), shadow: hi ? P.heroShadow : null, lang });
  fitBlock(ctx, T('tribute_kicker'), { x, y: (hero ? hero.bottom : 420) + 22, w: tw, h: 110 }, { family: F.text, weight: 700, maxPx: 44, minPx: 26, maxLines: 2, upper: true, tracking: .07, align: 'left', valign: 'top', fill: P.kicker, lang });
  const place = T('tribute_place_date');
  if (place) { drawRibbon(ctx, DW / 2, 938, 620, 58, P, hi); fitBlock(ctx, place, { x: DW / 2 - 286, y: 913, w: 572, h: 50 }, { family: F.text, weight: 700, maxPx: 31, minPx: 14, upper: true, tracking: .08, fill: P.ribbonText, lang }); }
  return hero;
}

// Alternative direction C "Giấy cắt": cream paper, indigo title band with a scalloped edge, layered paper hills.
function stageBand(ctx, DW, DH, P, hi, lang, T, night, style, F) {
  const m = 30, cx = DW / 2, y0 = 168, y1 = 438;
  if (hi) paperFibres(ctx, DW, DH, 2026, 520);
  const wave = (base, amp, len, phase, color) => {
    if (hi) { ctx.shadowColor = P.cutShadow; ctx.shadowOffsetY = -5; ctx.shadowBlur = 0; }
    ctx.fillStyle = color; ctx.beginPath(); ctx.moveTo(0, DH);
    for (let x = 0; x <= DW; x += 16) ctx.lineTo(x, base + Math.sin(x / len + phase) * amp + Math.sin(x / (len * .37) + phase * 2) * amp * .3);
    ctx.lineTo(DW, DH); ctx.closePath(); ctx.fill(); ctx.shadowColor = 'transparent';
  };
  wave(830, 26, 170, .4, P.wave0); wave(880, 22, 120, 2.1, P.wave1); wave(935, 18, 150, 4.0, P.wave2);
  if (hi) { ctx.shadowColor = P.bandShadow; ctx.shadowOffsetY = 8; ctx.shadowBlur = 0; }
  ctx.fillStyle = P.band; ctx.beginPath(); ctx.moveTo(m, y0); ctx.lineTo(DW - m, y0); ctx.lineTo(DW - m, y1);
  const n = Math.round((DW - 2 * m) / 62), step = (DW - 2 * m) / n;
  for (let i = 0; i < n; i++) { const xa = DW - m - i * step; ctx.arc(xa - step / 2, y1, step / 2, 0, Math.PI, false); }
  ctx.closePath(); ctx.fill(); ctx.shadowColor = 'transparent';
  if (hi) { ctx.strokeStyle = 'rgba(246,216,143,0.7)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(m, y0 + 14); ctx.lineTo(DW - m, y0 + 14); ctx.stroke(); }
  drawFrame(ctx, m, m, DW - 2 * m, DH - 2 * m, 1, { ...P, frameSoft: 'rgba(0,0,0,0)' }, false);
  drawCluster(ctx, 'flank', m + 6, DH - m - 6, 540, false, P, hi, style.flower);
  drawCluster(ctx, 'flank', DW - m - 6, DH - m - 6, 540, true, P, hi, style.flower);
  drawBook(ctx, cx, 800, 400, P, hi);
  fitBlock(ctx, T('tribute_kicker'), { x: cx - 760, y: 76, w: 1520, h: 66 }, { family: F.text, weight: 700, maxPx: 47, minPx: 28, maxLines: 2, upper: true, tracking: .07, fill: P.kicker, lang });
  const fill = hi ? (top, bottom) => { const g = ctx.createLinearGradient(0, top, 0, bottom); g.addColorStop(.15, P.bandText0); g.addColorStop(1, P.bandText1); return g; } : P.bandText0;
  const hero = fitBlock(ctx, T('tribute_hero'), { x: cx - 760, y: y0 + 26, w: 1520, h: y1 - y0 - 44 }, { family: F.title, weight: 800, maxPx: 196, minPx: 110, maxLines: 2, lineH: 1.14, fill, lang });
  fitBlock(ctx, T('school_name'), { x: cx - 520, y: 500, w: 1040, h: 50 }, { family: F.text, weight: 700, maxPx: 37, minPx: 22, upper: true, tracking: .14, fill: P.small, lang });
  const place = T('tribute_place_date');
  if (place) { drawRibbon(ctx, cx, 950, 620, 54, P, hi); fitBlock(ctx, place, { x: cx - 286, y: 927, w: 572, h: 46 }, { family: F.text, weight: 700, maxPx: 29, minPx: 14, upper: true, tracking: .08, fill: P.ribbonText, lang }); }
  if (hi && night) nightWash(ctx, DW, DH, P, .5, .14);
  return hero;
}

// ---------------------------------------------------------------------------------------------------------
// Vertical pier cloth ("phướn"), 9:32. One word per line, like a hand-lettered school banner.
function pierCloth(ctx, o, variant, text) {
  const { DW, DH, P, hi, lang, T, style, night, F } = begin(ctx, o, 1024);
  const cx = DW / 2, right = /right$/.test(variant), side = variant === 'side', paper = !!P.paper;
  field(ctx, DW, DH, P, hi);
  if (hi) {
    const g = ctx.createRadialGradient(cx, 430, 30, cx, 430, 520); g.addColorStop(0, `rgba(${P.glow},${paper ? .3 : .14})`); g.addColorStop(1, `rgba(${P.glow},0)`); ctx.fillStyle = g; ctx.fillRect(0, 0, DW, DH);
    if (paper) paperFibres(ctx, DW, DH, 77 + (right ? 5 : 0), 90); else if (P.fleck) lacquerFlecks(ctx, DW, DH, P, 31 + (right ? 9 : 0), 70);
    if (night) nightWash(ctx, DW, DH, P, .3, .12);
  }
  // sleeve for the hanging rod
  ctx.fillStyle = P.hem; ctx.fillRect(0, 0, DW, 22);
  if (hi) { ctx.fillStyle = 'rgba(0,0,0,0.22)'; ctx.fillRect(0, 17, DW, 5); }
  drawFrame(ctx, 14, 36, DW - 28, DH - 50, 1, P, hi);
  let top = 70;
  const sealText = text.seal ? T(text.seal) : '';
  if (sealText && !side) { drawSeal(ctx, cx, 152, 82, sealText, P, hi, lang, F); top = 258; }
  else { drawCluster(ctx, 'pier', cx, 232, 150, right, P, hi, style.flower); top = 262; }
  drawRule(ctx, cx, top, 74, 1, paper ? P.kicker : P.frame);
  // lettering: each word on its own line
  const words = wordsOf(T(text.main));
  const main = fitBlock(ctx, uiJoin(words, ' '), { x: 30, y: top + 26, w: DW - 60, h: 668 - top - 26 },
    { family: F.title, weight: 800, maxPx: 118, minPx: 30, maxLines: Math.min(5, Math.max(1, words.length)), perWord: true, lineH: 1.2, upper: true,
      fill: paper ? P.hero0 : heroFill(ctx, P, hi), shadow: hi && !paper ? P.heroShadow : null, lang });
  drawRule(ctx, cx, 690, 74, 1, paper ? P.kicker : P.frame);
  drawCluster(ctx, 'pier', cx, 946, DW * .92, right, P, hi, style.flower);
  // hem: a row of pennant teeth
  const n = 6, tw = (DW - 28) / n;
  for (let i = 0; i < n; i++) {
    ctx.fillStyle = i % 2 ? P.ribbon : P.hem; ctx.beginPath(); ctx.moveTo(14 + i * tw, 954); ctx.lineTo(14 + (i + 1) * tw, 954); ctx.lineTo(14 + (i + .5) * tw, 1004); ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = P.hem; ctx.fillRect(14, 948, DW - 28, 7);
  ctx.restore();
  return metrics(main, o.h / 1024);
}

// Horizontal welcome cloth ("băng rôn"); any aspect from about 5:1 to 12:1.
function topCloth(ctx, o, variant, text) {
  const { DW, DH, P, hi, lang, T, style, night, F } = begin(ctx, o, 256);
  const paper = !!P.paper;
  field(ctx, DW, DH, P, hi);
  if (hi) {
    const g = ctx.createRadialGradient(DW / 2, DH / 2, 20, DW / 2, DH / 2, DW * .42); g.addColorStop(0, `rgba(${P.glow},${paper ? .3 : .14})`); g.addColorStop(1, `rgba(${P.glow},0)`); ctx.fillStyle = g; ctx.fillRect(0, 0, DW, DH);
    if (paper) paperFibres(ctx, DW, DH, 404, 160); else if (P.fleck) lacquerFlecks(ctx, DW, DH, P, 55, 120);
    if (night) nightWash(ctx, DW, DH, P, .7, .1);
  }
  drawFrame(ctx, 10, 10, DW - 20, DH - 20, .8, P, hi);
  const endW = Math.min(300, DW * .17);
  drawCluster(ctx, 'end', 18, DH / 2, endW * .72, false, P, hi, style.flower);
  drawCluster(ctx, 'end', DW - 18, DH / 2, endW * .72, true, P, hi, style.flower);
  const x = endW + 24, w = DW - 2 * x, title = T(text.title), sub = text.sub ? T(text.sub) : '';
  const fill = paper ? P.hero0 : heroFill(ctx, P, hi), shadow = hi && !paper ? P.heroShadow : null;
  let main = null;
  if (sub) {
    const t = main = fitBlock(ctx, title, { x, y: 24, w, h: 142 }, { family: F.title, weight: 800, maxPx: 138, minPx: 60, maxLines: 1, fill, shadow, lang });
    const s = fitBlock(ctx, sub, { x: x + 40, y: 176, w: w - 80, h: 50 }, { family: F.text, weight: 700, maxPx: 34, minPx: 16, maxLines: 1, upper: true, tracking: .1, fill: P.kicker, lang });
    if (s && t) { const len = Math.min(110, (w - (s.right - s.left)) / 2 - 60); if (len > 24) sideRules(ctx, s.left, s.right, (s.top + s.bottom) / 2, len, .8, paper ? P.kicker : P.frame); }
  } else main = fitBlock(ctx, title, { x, y: 34, w, h: 188 }, { family: F.title, weight: 800, maxPx: 160, minPx: 60, maxLines: 2, fill, shadow, lang });
  ctx.restore();
  return metrics(main, o.h / 256);
}

/** Gate tribute cloth. See NQ_TRIBUTE_GEOMETRY.pieces for the physical size and text roles of each variant. */
export function drawGateBanner(ctx, o) {
  const piece = NQ_TRIBUTE_GEOMETRY.pieces[o.variant] || NQ_TRIBUTE_GEOMETRY.pieces['main-left'];
  const variant = NQ_TRIBUTE_GEOMETRY.pieces[o.variant] ? o.variant : 'main-left';
  return (piece.kind === 'top' ? topCloth : pierCloth)(ctx, o, variant, piece.text);
}

/** Paint every cell of one gate atlas. The canvas must be size * scale[tier] (see NQ_TRIBUTE_GEOMETRY.atlases). */
export function paintTributeAtlas(ctx, atlasKey, o = {}) {
  const atlas = NQ_TRIBUTE_GEOMETRY.atlases[atlasKey];
  if (!atlas) return null;
  const tier = o.tier ?? 2, k = atlas.scale[Math.max(0, Math.min(3, tier))] ?? 1;
  ctx.save(); ctx.clearRect(0, 0, atlas.size[0] * k, atlas.size[1] * k);
  for (const [variant, c] of Object.entries(atlas.cells)) {
    ctx.save();
    if (c.rot) { // content w x h = c.h x c.w, turned 90° clockwise into the cell
      ctx.translate((c.x + c.w) * k, c.y * k); ctx.rotate(Math.PI / 2);
      drawGateBanner(ctx, { ...o, variant, w: c.h * k, h: c.w * k });
    } else { ctx.translate(c.x * k, c.y * k); drawGateBanner(ctx, { ...o, variant, w: c.w * k, h: c.h * k }); }
    ctx.restore();
  }
  ctx.restore();
  return { width: atlas.size[0] * k, height: atlas.size[1] * k, scale: k };
}

/** UV rectangle helper: returns the four corners [u, v] (v up) in the order bottom-left, bottom-right, top-right, top-left of the upright cloth. */
export function tributeCellUV(atlasKey, variant) {
  const atlas = NQ_TRIBUTE_GEOMETRY.atlases[atlasKey]; if (!atlas) return null;
  const c = atlas.cells[atlas.alias?.[variant] ?? variant]; if (!c) return null;
  const [W, H] = atlas.size, u0 = c.x / W, u1 = (c.x + c.w) / W, v0 = 1 - (c.y + c.h) / H, v1 = 1 - c.y / H;
  // rotated cell: the cloth's top edge lies along the cell's right edge
  return c.rot ? [[u0, v1], [u0, v0], [u1, v0], [u1, v1]] : [[u0, v0], [u1, v0], [u1, v1], [u0, v1]];
}
