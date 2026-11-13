import YARD_SOURCE from '../../../content/nq/yard.json' with { type: 'json' };
import { contentTable, contentText, uiWrap, uiPlain, drawUiText } from '../../shared/ui_text.js';

export const YARD = contentTable(YARD_SOURCE, 'content/nq/yard.json');
export const YARD_SLOTS = Object.freeze(['headline', 'school_name', 'stage_title', 'photo_title', 'flower_title', 'board_title']);
export const ATLAS_SIZE = Object.freeze({ width: 2048, height: 768, columns: 2, rows: 3 });
// Match the taller school card without stretching its single line of lettering.
export const YARD_CELLS = Object.freeze(YARD_SLOTS.map((key, i) => Object.freeze({
  x: i % 2 * 1024, y: Math.floor(i / 2) * 256, width: 1024, height: key === 'school_name' ? 150 : 256
})));

// The caller passes a registered table by reference. Raw strings fail at contentText.
export function paintYardAtlas(ctx, table = YARD, lang = 'vi') {
  const texts = YARD_SLOTS.map(key => contentText(table, key, lang));
  ctx.clearRect(0, 0, ATLAS_SIZE.width, ATLAS_SIZE.height);
  for (let i = 0; i < texts.length; i++) {
    const { x, y, width, height } = YARD_CELLS[i], flower = YARD_SLOTS[i] === 'flower_title';
    ctx.fillStyle = flower ? '#fff1cd' : i % 2 ? '#174c4c' : '#922e37';
    ctx.fillRect(x, y, width, height);
    ctx.strokeStyle = '#f1cd83'; ctx.lineWidth = 6;
    ctx.strokeRect(x + 14, y + 14, width - 28, height - 28);
    ctx.fillStyle = flower ? '#174c4c' : '#fff1cd';
    ctx.font = '600 80px "Be Vietnam Pro", sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const text = texts[i];
    if (YARD_SLOTS[i] === 'school_name') {
      const size = Math.max(1, Math.min(80, Math.floor(80 * 944 / ctx.measureText(uiPlain(text)).width)));
      ctx.font = '600 ' + size + 'px "Be Vietnam Pro", sans-serif';
    }
    const whole = ctx.measureText(uiPlain(text));
    const lines = uiWrap(text, 944, value => ctx.measureText(value).width, { maxLines: 3 });
    const lineH = Math.max(54, (whole.actualBoundingBoxAscent || 34) + (whole.actualBoundingBoxDescent || 10) + 12);
    for (let j = 0; j < lines.length; j++) drawUiText(ctx, lines[j], x + width / 2, y + height / 2 + (j - (lines.length - 1) / 2) * lineH, 944);
  }
}
