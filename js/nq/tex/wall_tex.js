import json from '../../../content/nq/wall_seed.json' with { type: 'json' };
import templates from '../../../content/nq/board_templates.json' with { type: 'json' };
import { contentTable, contentText, userText, uiFormat, uiSlice, uiWrap, uiPlain, drawUiText } from '../../shared/ui_text.js';
import { checkBoardText, composeTemplate } from '../board/rules.js';

const SEED = contentTable(json, 'content/nq/wall_seed.json');
const TPL = contentTable(templates, 'content/nq/board_templates.json');
export const WALL_TEX = { 3: [2048, 1024], 2: [2048, 1024], 1: [1024, 512], 0: [512, 256] };

function markText(e, lang) {
  if (!e || typeof e !== 'object') return null;
  if (!e.kind) {
    const index = SEED.marks.findIndex(row => row.id === e.id && row.khoa === e.khoa);
    return index < 0 ? null : contentText(SEED, ['marks', index, 'text'], lang);
  }
  if (e.kind === 'free') {
    if (typeof e.text !== 'string') return null;
    return userText(checkBoardText(e.text, { freeSay: true, schoolNames: TPL.schoolNames }));
  }
  if (e.kind !== 'tpl' || !e.tpl || typeof e.tpl !== 'object') return null;
  const raw = composeTemplate(TPL, e.tpl, lang);
  if (typeof raw !== 'string' || !checkBoardText(raw, { freeSay: true, schoolNames: TPL.schoolNames }).ok) return null;
  // Template IDs select registered content; retain its provenance after moderation.
  return uiFormat(contentText(TPL, 'pattern', lang), {
    opener: contentText(TPL, ['openers', TPL.openers.findIndex(row => row.id === e.tpl.o)], lang),
    target: contentText(TPL, ['targets', TPL.targets.findIndex(row => row.id === e.tpl.t)], lang),
    wish: contentText(TPL, ['wishes', TPL.wishes.findIndex(row => row.id === e.tpl.w)], lang),
  });
}

function trimmed(t) {
  const length = uiPlain(t).trimEnd().length;
  return length ? uiSlice(t, 0, length) : null;
}

function linesFor(ctx, t, maxW, lang) {
  const lines = uiWrap(t, maxW, s => ctx.measureText(s).width, { maxLines: 4 });
  const consumed = lines.reduce((sum, line) => sum + uiPlain(line).length, 0);
  const result = lines.map(trimmed).filter(Boolean);
  if (consumed < uiPlain(t).length && result.length) {
    let line = result.at(-1);
    const offsets = [...new Intl.Segmenter('vi', { granularity: 'grapheme' }).segment(uiPlain(line))].map(part => part.index);
    let more = uiFormat(contentText(SEED, 'ui.more', lang), { s: line });
    while (ctx.measureText(uiPlain(more)).width > maxW && offsets.length > 1) {
      line = uiSlice(line, 0, offsets.pop());
      more = uiFormat(contentText(SEED, 'ui.more', lang), { s: line });
    }
    result[result.length - 1] = more;
  }
  return result;
}

export function drawWall(ctx, { w, h, panels = [], lang = 'vi', tier }) {
  if (!WALL_TEX[tier] || !Number.isFinite(w) || !Number.isFinite(h) || w <= 0 || h <= 0) throw TypeError('nq_wall_draw');
  lang = lang === 'en' ? 'en' : 'vi';
  ctx.save();
  try {
    ctx.clearRect(0, 0, w, h); ctx.fillStyle = '#342b23'; ctx.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += h / 32) {
      ctx.fillStyle = y % (h / 16) === 0 ? '#42352a' : '#3b3026'; ctx.fillRect(0, y, w, h / 180);
    }
    const margin = w * .022, gap = w * .012, top = h * .115;
    const panelW = (w - 2 * margin - 3 * gap) / 4, panelH = (h - top - margin - gap) / 2;
    const inset = w * .009, textW = panelW - 2 * inset;
    const slotH = (panelH - h * .0589) / 4;
    // Four lines use about 88% of a slot, with full leading for Vietnamese accents.
    // Marks share the panel's khoa, so reserve one enlarged attribution at the end.
    const fontPx = h * .015, lineH = 1.38 * fontPx;
    const signaturePx = .9 * fontPx;
    ctx.textBaseline = 'top'; ctx.textAlign = 'left';
    ctx.font = '600 ' + h * .041 + 'px "Be Vietnam Pro"'; ctx.fillStyle = '#f5e6bf';
    drawUiText(ctx, contentText(SEED, 'ui.title', lang), margin, h * .029, w - 2 * margin);
    for (const [index, panel] of panels.slice(0, 8).entries()) {
      const khoa = panel?.khoa ?? panel?.label;
      if (typeof khoa !== 'string' || !/^\d{4}\u2013\d{4}$/.test(khoa)) continue;
      const x = margin + index % 4 * (panelW + gap), y = top + Math.floor(index / 4) * (panelH + gap);
      ctx.fillStyle = index % 2 ? '#342e28' : '#393127'; ctx.fillRect(x, y, panelW, panelH);
      ctx.fillStyle = '#493c30';
      for (let grain = 1; grain < 12; grain++) ctx.fillRect(x + inset / 2, y + grain * panelH / 12, panelW - inset, Math.max(.4, h / 1800));
      ctx.strokeStyle = '#b69463'; ctx.lineWidth = Math.max(1, w / 1400); ctx.strokeRect(x, y, panelW, panelH);
      ctx.fillStyle = '#e7c98c'; ctx.font = '600 ' + h * .021 + 'px "Be Vietnam Pro"';
      drawUiText(ctx, uiFormat(contentText(SEED, 'ui.panel', lang), { khoa }), x + inset, y + h * .014, textW);
      let slot = 0, sigY;
      for (const e of panel.marks ?? []) {
        const t = markText(e, lang); if (!t) continue;
        if (slot === 4) break;
        const base = y + h * .05 + slot * slotH;
        ctx.font = '400 ' + fontPx + 'px "Be Vietnam Pro"'; ctx.fillStyle = '#f1efe0';
        const lines = linesFor(ctx, t, textW, lang);
        if (!lines.length) continue;
        sigY = base + (lines.length - 1) * lineH + 1.3 * fontPx;
        for (const [lineIndex, line] of lines.entries()) drawUiText(ctx, line, x + inset, base + lineIndex * lineH, textW);
        slot++;
      }
      if (slot) {
        ctx.font = '500 ' + signaturePx + 'px "Be Vietnam Pro"'; ctx.fillStyle = '#c9c7ac';
        drawUiText(ctx, uiFormat(contentText(SEED, 'signature', lang), { khoa }), x + inset, sigY, textW);
      }
    }
  } finally { ctx.restore(); }
}
