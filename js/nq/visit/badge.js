import VISIT from '../../../content/nq/visit.json' with { type: 'json' };
import { contentTable, contentText, uiFormat, uiWrap, drawUiText } from '../../shared/ui_text.js';

const T = contentTable(VISIT, 'content/nq/visit.json');
const validSize = size => Number.isSafeInteger(size) && size > 0;
const font = pixels => `600 ${pixels}px "Be Vietnam Pro", sans-serif`;

function fitPixels(ctx, text, { width, pixels, maxLines }) {
  for (let height = pixels; height >= 13; height--) {
    ctx.font = font(height);
    if (uiWrap(text, width, plain => ctx.measureText(plain).width).length <= maxLines || height === 13) return height;
  }
  return 13;
}

function label(ctx, text, { y, width, pixels, maxLines }) {
  const height = fitPixels(ctx, text, { width, pixels, maxLines });
  ctx.font = font(height);
  const lines = uiWrap(text, width, plain => ctx.measureText(plain).width);
  const spacing = height * 1.3;
  for (let i = 0; i < lines.length; i++) drawUiText(ctx, lines[i], 128, y + (i - (lines.length - 1) / 2) * spacing, width);
}

// The shipped table owns visible copy; callers supply language and a safe year.
export function drawBadge(ctx, { size = 256, lang = 'vi', year, L } = {}) {
  if (!validSize(size) || !ctx || !Number.isSafeInteger(year)
    || (L !== undefined && typeof L !== 'function')) throw new TypeError('invalid_badge_options');
  const language = L === undefined ? lang : L({ vi: 'vi', en: 'en' });
  const name = contentText(T, 'badge.name', language);
  const school = contentText(T, 'badge.school', language);
  const line = uiFormat(contentText(T, 'badge.line', language), { year });
  ctx.save();
  ctx.scale(size / 256, size / 256);
  ctx.clearRect(0, 0, 256, 256);

  ctx.fillStyle = '#a52c42';
  ctx.beginPath();
  ctx.moveTo(100, 150); ctx.lineTo(73, 242); ctx.lineTo(97, 231);
  ctx.lineTo(112, 248); ctx.lineTo(135, 162); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#bd3a50';
  ctx.beginPath();
  ctx.moveTo(121, 162); ctx.lineTo(144, 248); ctx.lineTo(159, 231);
  ctx.lineTo(183, 242); ctx.lineTo(156, 150); ctx.closePath(); ctx.fill();

  ctx.fillStyle = '#d7ac50';
  ctx.beginPath(); ctx.arc(128, 100, 96, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#fff2cb';
  ctx.beginPath(); ctx.arc(128, 100, 90, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#886222'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.arc(128, 100, 93, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = '#c89a3b'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.arc(128, 100, 87, 0, Math.PI * 2); ctx.stroke();

  ctx.fillStyle = '#59421f';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  label(ctx, name, { y: 56, width: 144, pixels: 13, maxLines: 3 });
  label(ctx, school, { y: 110, width: 154, pixels: 16, maxLines: 2 });
  ctx.strokeStyle = '#c89a3b';
  ctx.beginPath(); ctx.moveTo(93, 136); ctx.lineTo(163, 136); ctx.stroke();
  label(ctx, line, { y: 151, width: 144, pixels: 13, maxLines: 1 });
  ctx.restore();
}

export function badgeCanvas({ document, ...opts }) {
  const size = opts.size ?? 256;
  if (!validSize(size)) throw new TypeError('invalid_badge_size');
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  drawBadge(canvas.getContext('2d'), { ...opts, size });
  return canvas;
}
