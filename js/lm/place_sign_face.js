// LMSIGN2: adapted from the attached place_sign_face.candidate.js — "Men cảng" (harbour enamel) landmark sign face.
// Drop-in candidate for js/lm/place_sign_face.js.
//
// Pure canvas-2D: no DOM queries, no images, no randomness. The caller owns the canvas
// (512x256 for TIER >= 2, 256x128 for TIER <= 1) and must have the game fonts loaded
// (FontFaceSet.load('800 40px "Baloo 2"') + '600 20px "Be Vietnam Pro"') before calling,
// exactly like door_signs.js does with fontReady().
//
// Layout (in 512x256 design units, scaled by s = w/512):
//   enamel field + dark rim, thin cream double border, 4 rivet dots,
//   left: amber-ringed medallion with the kind glyph,
//   right: title (Baloo 2 800, auto-fit 1-2 lines), short amber rule, subtitle (Be Vietnam Pro 600),
//   bottom-right: small amber "i" badge = tap-to-read affordance.

import { drawUiText, uiPlain, uiSlice } from '../shared/ui_text.js';

export const PLACE_SIGN_KINDS = Object.freeze([
  'heritage', 'culture', 'market', 'station', 'school',
  'worship', 'park', 'sport', 'civic', 'museum',
]);

export const PLACE_SIGN_PALETTE = Object.freeze({
  day: Object.freeze({
    fieldTop: '#17505A', fieldBottom: '#0F3A42', rim: '#0A2629',
    border: '#F1DFB8', title: '#FFF3DB', subtitle: '#CFE3DE', rule: '#F6B93B',
    ring: '#F6B93B', disc: '#FFF3DB', glyph: '#103B3F', badge: '#F6B93B', badgeInk: '#2A1B17',
  }),
  night: Object.freeze({
    fieldTop: '#123E48', fieldBottom: '#0B2A33', rim: '#061A1F',
    border: '#FFC56B', title: '#FFF0D2', subtitle: '#BFD8D6', rule: '#FFB347',
    ring: '#FFB347', disc: '#FFE9C2', glyph: '#0E2A33', badge: '#FFB347', badgeInk: '#1A1206',
    lampWash: 'rgba(255,196,110,0.16)',
  }),
});

// Metres. Board aspect = texture aspect (2:1). Y is measured from the ground.
export const PLACE_SIGN_GEOMETRY = Object.freeze({
  units: 'm',
  // Flat aliases preserve the LMSIGN1 seam; the collider remains a thin post.
  postHeight: 2.61, postRadius: .035, boardWidth: 1.9, boardHeight: .95,
  boardTilt: -8 * Math.PI / 180, frameDepth: .05,
  board: Object.freeze({ w: 1.9, h: 0.95, centerY: 2.06, tiltDeg: 8, frameDepth: 0.05, frameLip: 0.03, cornerRadius: 0.04 }),
  posts: Object.freeze({ count: 2, spacing: 2.02, radius: 0.035, height: 2.61 }),
  cap: Object.freeze({ w: 2.12, d: 0.12, h: 0.06, y: 2.56 }),          // cornice over the board (bottom face y)
  finial: Object.freeze({ shape: 'sphere', radius: 0.045, y: 2.655 }), // ball on each post top
  base: Object.freeze({ w: 0.2, d: 0.2, h: 0.14 }),                   // stone plinth under each post
  colors: Object.freeze({ post: '#1C2B2D', frame: '#1C2B2D', cap: '#1C2B2D', base: '#8C8578', back: '#0F3A42' }),
  texture: Object.freeze({ high: Object.freeze([512, 256]), low: Object.freeze([256, 128]) }),
  facing: 'both',          // front face = texture, back face = plain field colour (colors.back)
  tapRadius: 1.4,          // suggested pick sphere radius around board centre
  totalHeight: 2.7,
});

const TITLE_FONT = '"Baloo 2", "Be Vietnam Pro", system-ui, sans-serif';
const SUB_FONT = '"Be Vietnam Pro", system-ui, sans-serif';

function rr(ctx, x, y, w, h, r) {
  const q = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + q, y);
  ctx.lineTo(x + w - q, y); ctx.arcTo(x + w, y, x + w, y + q, q);
  ctx.lineTo(x + w, y + h - q); ctx.arcTo(x + w, y + h, x + w - q, y + h, q);
  ctx.lineTo(x + q, y + h); ctx.arcTo(x, y + h, x, y + h - q, q);
  ctx.lineTo(x, y + q); ctx.arcTo(x, y, x + q, y, q);
  ctx.closePath();
}

// contentText normalizes NFC; keep provenance while fitting and ellipsizing.
function drawFittedText(ctx, source, fitted, x, y) {
  const text = uiPlain(source), clipped = fitted.endsWith('…') && fitted !== text;
  const part = clipped ? fitted.slice(0, -1) : fitted;
  const start = text.indexOf(part);
  if (part) drawUiText(ctx, uiSlice(source, start, start + part.length), x, y);
  if (clipped) {
    // Three geometric dots keep the truncation mark independent of content.
    const px = parseFloat(ctx.font.match(/([\d.]+)px/)[1]), dx = ctx.measureText(part).width;
    for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(x + dx + px * (.12 + i * .22), y - px * .05, px * .045, 0, Math.PI * 2); ctx.fill(); }
  }
}

function ellipsize(ctx, text, maxW) {
  if (ctx.measureText(text).width <= maxW) return text;
  let lo = 0, hi = text.length;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (ctx.measureText(text.slice(0, mid).trimEnd() + '…').width <= maxW) lo = mid; else hi = mid - 1;
  }
  return text.slice(0, lo).trimEnd() + '…';
}

// Returns { px, lines } for the title. 1 line if it fits at >= minOne, else best balanced 2-line split.
function fitTitle(ctx, title, maxW, s, low) {
  const step = Math.max(1, 2 * s);
  const maxOne = 58 * s, minOne = (low ? 40 : 40) * s;
  for (let px = maxOne; px >= minOne; px -= step) {
    ctx.font = `800 ${px.toFixed(1)}px ${TITLE_FONT}`;
    if (ctx.measureText(title).width <= maxW) return { px, lines: [title] };
  }
  const words = title.split(' ');
  const maxTwo = 44 * s, minTwo = Math.max(low ? 13 : 0, 26 * s);
  if (words.length > 1) {
    for (let px = maxTwo; px >= minTwo; px -= step) {
      ctx.font = `800 ${px.toFixed(1)}px ${TITLE_FONT}`;
      let best = null;
      for (let i = 1; i < words.length; i++) {
        const a = words.slice(0, i).join(' '), b = words.slice(i).join(' ');
        const wa = ctx.measureText(a).width, wb = ctx.measureText(b).width;
        if (wa <= maxW && wb <= maxW) {
          const score = Math.max(wa, wb);
          if (!best || score < best.score) best = { score, lines: [a, b] };
        }
      }
      if (best) return { px, lines: best.lines };
    }
  }
  // Last resort: greedy 2-line wrap at the smallest 2-line size, second line ellipsized.
  const px = minTwo;
  ctx.font = `800 ${px.toFixed(1)}px ${TITLE_FONT}`;
  if (words.length < 2) return { px, lines: [ellipsize(ctx, title, maxW)] };
  let i = 1;
  while (i < words.length && ctx.measureText(words.slice(0, i + 1).join(' ')).width <= maxW) i++;
  return { px, lines: [ellipsize(ctx, words.slice(0, i).join(' '), maxW), ellipsize(ctx, words.slice(i).join(' '), maxW)] };
}

// ---- kind glyphs: 24-unit grid, centred at (0,0), stroke-only, round caps ----
const GLYPHS = {
  heritage(c) { // pediment + columns + stylobate
    c.moveTo(-9, -4); c.lineTo(0, -10); c.lineTo(9, -4); c.closePath();
    for (const x of [-6, -2, 2, 6]) { c.moveTo(x, -2); c.lineTo(x, 6); }
    c.moveTo(-10, 8.5); c.lineTo(10, 8.5);
  },
  culture(c) { // stage arch with curtain swags
    c.moveTo(-9, 9); c.lineTo(-9, -4); c.quadraticCurveTo(-9, -10, 0, -10); c.quadraticCurveTo(9, -10, 9, -4); c.lineTo(9, 9);
    c.moveTo(-9, -5); c.quadraticCurveTo(-4.5, 1, 0, -5); c.quadraticCurveTo(4.5, 1, 9, -5);
    c.moveTo(-11, 9); c.lineTo(11, 9);
  },
  market(c) { // scalloped awning over a stall
    c.moveTo(-10, -8); c.lineTo(10, -8); c.lineTo(10, -3);
    for (let i = 0; i < 4; i++) { const x = 10 - i * 5; c.arc(x - 2.5, -3, 2.5, 0, Math.PI, false); }
    c.moveTo(-8, -1); c.lineTo(-8, 9); c.lineTo(8, 9); c.lineTo(8, -1);
    c.moveTo(-3, 9); c.lineTo(-3, 3); c.lineTo(3, 3); c.lineTo(3, 9);
  },
  station(c) { // train front + rails
    c.moveTo(-7, 5); c.lineTo(-7, -6); c.quadraticCurveTo(-7, -10, -3, -10); c.lineTo(3, -10); c.quadraticCurveTo(7, -10, 7, -6); c.lineTo(7, 5); c.closePath();
    c.moveTo(-4.5, -6.5); c.lineTo(4.5, -6.5); c.lineTo(4.5, -1.5); c.lineTo(-4.5, -1.5); c.closePath();
    c.moveTo(-3.6, 2.2); c.arc(-4, 2.2, 0.4, 0, Math.PI * 2);
    c.moveTo(4.4, 2.2); c.arc(4, 2.2, 0.4, 0, Math.PI * 2);
    c.moveTo(-4, 5); c.lineTo(-7, 10); c.moveTo(4, 5); c.lineTo(7, 10);
    c.moveTo(-6, 8); c.lineTo(6, 8);
  },
  school(c) { // open book
    c.moveTo(0, -5); c.quadraticCurveTo(-5, -9, -10, -7); c.lineTo(-10, 7); c.quadraticCurveTo(-5, 5, 0, 9);
    c.quadraticCurveTo(5, 5, 10, 7); c.lineTo(10, -7); c.quadraticCurveTo(5, -9, 0, -5); c.lineTo(0, 9);
  },
  worship(c) { // two-tier curved roof
    c.moveTo(-10, -2); c.quadraticCurveTo(-5, -3, 0, -9); c.quadraticCurveTo(5, -3, 10, -2);
    c.moveTo(-11, 5); c.quadraticCurveTo(-6, 3.5, -6, 1); c.lineTo(6, 1); c.quadraticCurveTo(6, 3.5, 11, 5);
    c.moveTo(-5, -3); c.lineTo(-5, 1); c.moveTo(5, -3); c.lineTo(5, 1);
    c.moveTo(-5, 5); c.lineTo(-5, 10); c.moveTo(5, 5); c.lineTo(5, 10); c.moveTo(-8, 10); c.lineTo(8, 10);
  },
  park(c) { // tree
    c.moveTo(7, -3); c.arc(0, -3, 7, 0, Math.PI * 2);
    c.moveTo(0, 4); c.lineTo(0, 10); c.moveTo(0, 0); c.lineTo(-3, -3); c.moveTo(0, 2); c.lineTo(3, -1);
    c.moveTo(-6, 10); c.lineTo(6, 10);
  },
  sport(c) { // ball with seams
    c.moveTo(9, 0); c.arc(0, 0, 9, 0, Math.PI * 2);
    c.moveTo(-9, 0); c.lineTo(9, 0);
    c.moveTo(0, -9); c.quadraticCurveTo(-6, 0, 0, 9);
    c.moveTo(0, -9); c.quadraticCurveTo(6, 0, 0, 9);
  },
  civic(c) { // hall with clock tower
    c.moveTo(-3, -4); c.lineTo(-3, -9); c.lineTo(0, -11); c.lineTo(3, -9); c.lineTo(3, -4);
    c.moveTo(1.6, -6.5); c.arc(0, -6.5, 1.6, 0, Math.PI * 2);
    c.moveTo(-10, 9); c.lineTo(-10, -1); c.lineTo(10, -1); c.lineTo(10, 9);
    c.moveTo(-3, -4); c.lineTo(3, -4);
    for (const x of [-7, -3.5, 3.5, 7]) { c.moveTo(x, 2); c.lineTo(x, 6); }
    c.moveTo(-1.5, 9); c.lineTo(-1.5, 3); c.lineTo(1.5, 3); c.lineTo(1.5, 9);
    c.moveTo(-11, 9); c.lineTo(11, 9);
  },
  museum(c) { // amphora
    c.moveTo(-2.5, -10); c.lineTo(2.5, -10);
    c.moveTo(-2, -10); c.lineTo(-2, -7); c.quadraticCurveTo(-8, -4, -7, 2); c.quadraticCurveTo(-6, 7, -3, 9);
    c.lineTo(3, 9); c.quadraticCurveTo(6, 7, 7, 2); c.quadraticCurveTo(8, -4, 2, -7); c.lineTo(2, -10);
    c.moveTo(-2.5, -8); c.quadraticCurveTo(-6, -8, -5.5, -4.5);
    c.moveTo(2.5, -8); c.quadraticCurveTo(6, -8, 5.5, -4.5);
    c.moveTo(-6.5, 0); c.lineTo(6.5, 0);
  },
};

function drawGlyph(ctx, kind, cx, cy, size, color, lw) {
  const g = GLYPHS[kind] || GLYPHS.heritage;
  ctx.save();
  ctx.translate(cx, cy); ctx.scale(size / 24, size / 24);
  ctx.beginPath(); g(ctx);
  ctx.strokeStyle = color; ctx.lineWidth = lw * 24 / size; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.stroke();
  ctx.restore();
}

// LMSIGN2: the reader uses the same original category artwork as the board.
export function drawPlaceSignBadge(ctx, kind, size = 48) {
  const p = PLACE_SIGN_PALETTE.day;
  ctx.clearRect(0, 0, size, size);
  ctx.beginPath(); ctx.arc(size / 2, size / 2, size / 2, 0, Math.PI * 2);
  ctx.fillStyle = p.ring; ctx.fill();
  ctx.beginPath(); ctx.arc(size / 2, size / 2, size * .44, 0, Math.PI * 2);
  ctx.fillStyle = p.disc; ctx.fill();
  drawGlyph(ctx, kind, size / 2, size / 2, size * .58, p.glyph, size * .035);
}

function drawTapBadge(ctx, cx, cy, r, P) {
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fillStyle = P.badge; ctx.fill();
  ctx.fillStyle = P.badgeInk;
  ctx.beginPath(); ctx.arc(cx, cy - r * 0.42, r * 0.16, 0, Math.PI * 2); ctx.fill();
  ctx.fillRect(cx - r * 0.13, cy - r * 0.14, r * 0.26, r * 0.62);
}

/**
 * Paint a landmark sign face.
 * @param {CanvasRenderingContext2D} ctx
 * @param {{w:number,h:number,title:UiText,subtitle?:UiText,kindIcon?:string,lang?:string,night?:boolean,tier?:number}} o
 */
export function drawPlaceSignFace(ctx, o) {
  const w = o.w, h = o.h, s = w / 512;
  const low = (o.tier ?? 2) <= 1;
  const P = o.night ? PLACE_SIGN_PALETTE.night : PLACE_SIGN_PALETTE.day;
  const title = uiPlain(o.title);
  const subtitle = o.subtitle ? uiPlain(o.subtitle) : '';
  const kind = PLACE_SIGN_KINDS.includes(o.kindIcon) ? o.kindIcon : 'heritage';
  try { if ('lang' in ctx) ctx.lang = o.lang === 'en' ? 'en' : 'vi'; } catch { /* older engines */ }

  ctx.save();
  ctx.clearRect(0, 0, w, h);

  // 1. rim + enamel field
  ctx.fillStyle = P.rim; ctx.fillRect(0, 0, w, h);
  const fi = 5 * s;
  rr(ctx, fi, fi, w - 2 * fi, h - 2 * fi, 12 * s);
  if (low) ctx.fillStyle = P.fieldBottom;
  else {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, P.fieldTop); g.addColorStop(1, P.fieldBottom);
    ctx.fillStyle = g;
  }
  ctx.fill();
  if (o.night && !low) { // soft wash from the cornice downlight
    const wash = ctx.createLinearGradient(0, fi, 0, h * 0.55);
    wash.addColorStop(0, P.lampWash); wash.addColorStop(1, 'rgba(255,196,110,0)');
    ctx.fillStyle = wash; rr(ctx, fi, fi, w - 2 * fi, h - 2 * fi, 12 * s); ctx.fill();
  }

  // 2. double border (single on low tier) + rivets
  ctx.strokeStyle = P.border;
  ctx.lineWidth = Math.max(1, 3 * s);
  rr(ctx, 13 * s, 13 * s, w - 26 * s, h - 26 * s, 8 * s); ctx.stroke();
  if (!low) {
    ctx.lineWidth = Math.max(1, 1.25 * s);
    rr(ctx, 20 * s, 20 * s, w - 40 * s, h - 40 * s, 5 * s); ctx.stroke();
    ctx.fillStyle = P.border;
    for (const [x, y] of [[9, 9], [w / s - 9, 9], [9, h / s - 9], [w / s - 9, h / s - 9]]) {
      ctx.beginPath(); ctx.arc(x * s, y * s, 2.4 * s, 0, Math.PI * 2); ctx.fill();
    }
  }

  // 3. medallion with kind glyph
  const mx = 76 * s, my = h / 2, mr = 44 * s;
  ctx.beginPath(); ctx.arc(mx, my, mr, 0, Math.PI * 2); ctx.fillStyle = P.ring; ctx.fill();
  ctx.beginPath(); ctx.arc(mx, my, mr - 5 * s, 0, Math.PI * 2); ctx.fillStyle = P.disc; ctx.fill();
  if (!low) {
    ctx.beginPath(); ctx.arc(mx, my, mr - 9 * s, 0, Math.PI * 2);
    ctx.strokeStyle = P.ring; ctx.lineWidth = 1.25 * s; ctx.stroke();
  }
  drawGlyph(ctx, kind, mx, my, 50 * s, P.glyph, (low ? 3.2 : 2.6) * s);

  // 4. text block
  const x0 = 138 * s, x1 = w - 30 * s, maxW = x1 - x0;
  const fit = fitTitle(ctx, title, maxW, s, low);
  const lineH = fit.px * 1.12;
  let subPx = 0, subText = '';
  const subMaxW = maxW - 34 * s; // leave room for the tap badge
  if (subtitle) {
    for (subPx = 22 * s; subPx > 16 * s; subPx -= Math.max(1, s)) {
      ctx.font = `600 ${subPx.toFixed(1)}px ${SUB_FONT}`;
      if (ctx.measureText(subtitle).width <= subMaxW) break;
    }
    subPx = Math.max(subPx, low ? 10 : 16 * s);
    ctx.font = `600 ${subPx.toFixed(1)}px ${SUB_FONT}`;
    subText = ellipsize(ctx, subtitle, subMaxW);
  }
  const ruleGap = 11 * s, ruleH = Math.max(1.5, 3 * s);
  // Baloo's diacritics sit up to ~0.95em above baseline; descenders ~0.3em.
  const titleTop = fit.px * 0.98, titleBottom = fit.px * 0.30;
  const blockH = titleTop + (fit.lines.length - 1) * lineH + titleBottom
    + (subText ? ruleGap + ruleH + ruleGap + subPx * 1.15 : 0);
  let y = (h - blockH) / 2 + titleTop;
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = P.title;
  ctx.font = `800 ${fit.px.toFixed(1)}px ${TITLE_FONT}`;
  for (const line of fit.lines) { drawFittedText(ctx, o.title, line, x0, y); y += lineH; }
  y -= lineH;
  if (subText) {
    y += titleBottom + ruleGap;
    ctx.fillStyle = P.rule;
    ctx.fillRect(x0, y, 44 * s, ruleH);
    if (!low) { ctx.beginPath(); ctx.arc(x0 + 52 * s, y + ruleH / 2, 2.2 * s, 0, Math.PI * 2); ctx.fill(); }
    y += ruleH + ruleGap + subPx * 0.9;
    ctx.fillStyle = P.subtitle;
    ctx.font = `600 ${subPx.toFixed(1)}px ${SUB_FONT}`;
    drawFittedText(ctx, o.subtitle, subText, x0, y);
  }

  // 5. tap-to-read badge
  drawTapBadge(ctx, w - 40 * s, h - 40 * s, 12 * s, P);

  ctx.restore();
}
