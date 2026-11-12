const validSize = size => Number.isSafeInteger(size) && size > 0;
const font = pixels => `600 ${pixels}px "Be Vietnam Pro", sans-serif`;

function wrapped(ctx, text, width) {
  const lines = [];
  let line = '';
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const candidate = line ? `${line} ${word}` : word;
    if (ctx.measureText(candidate).width <= width) { line = candidate; continue; }
    if (line) { lines.push(line); line = ''; }
    for (const character of word) {
      if (line && ctx.measureText(line + character).width > width) { lines.push(line); line = ''; }
      line += character;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function label(ctx, text, { y, width, pixels, maxLines }) {
  const normalized = String(text).normalize('NFC');
  let lines;
  let height = pixels;
  do {
    ctx.font = font(height);
    lines = wrapped(ctx, normalized, width);
    if (lines.length <= maxLines || height <= 6) break;
    height--;
  } while (true);
  const spacing = height * 1.3;
  for (let i = 0; i < lines.length; i++) ctx.fillText(lines[i], 128, y + (i - (lines.length - 1) / 2) * spacing, width);
}

// All visible text comes from the caller's localized content; no clock is read.
export function drawBadge(ctx, { size = 256, L, content, year }) {
  if (!validSize(size) || !ctx || typeof L !== 'function' || !content?.badge) throw new TypeError('invalid_badge_options');
  const badge = content.badge;
  const name = L(badge.name);
  const school = L(badge.school);
  const line = String(L(badge.line)).replaceAll('{year}', String(year));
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
  ctx.beginPath(); ctx.arc(128, 100, 87, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#fff2cb';
  ctx.beginPath(); ctx.arc(128, 100, 78, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#886222'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(128, 100, 82, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = '#c89a3b'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.arc(128, 100, 73, 0, Math.PI * 2); ctx.stroke();

  ctx.fillStyle = '#59421f';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  label(ctx, name, { y: 66, width: 119, pixels: 11, maxLines: 3 });
  label(ctx, school, { y: 105, width: 136, pixels: 14, maxLines: 2 });
  ctx.strokeStyle = '#c89a3b';
  ctx.beginPath(); ctx.moveTo(93, 125); ctx.lineTo(163, 125); ctx.stroke();
  label(ctx, line, { y: 146, width: 108, pixels: 11, maxLines: 2 });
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
