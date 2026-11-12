import content from '../../../content/nq/uniform.json' with {type: 'json'};

// A single line leaves at least 1.6 em for stacked accents, including at small sizes.
export function drawUniformBadge(ctx, text, {w = 256, h = 96} = {}) {
  const label = String(text).normalize('NFC');
  const padding = w / 16, radius = Math.min(w, h) / 10;
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
  ctx.shadowColor = 'transparent';
  ctx.shadowBlur = 0;
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = 0;
  ctx.filter = 'none';
  ctx.direction = 'ltr';
  ctx.setLineDash([]);
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = content.colors.patch;
  ctx.strokeStyle = content.colors.ink;
  ctx.lineWidth = Math.max(1, h / 48);
  ctx.beginPath();
  ctx.roundRect(2, 2, w - 4, h - 4, radius);
  ctx.fill();
  ctx.stroke();
  let size = Math.min(28, Math.floor(h / 1.6));
  const font = px => `600 ${px}px system-ui, -apple-system, sans-serif`;
  ctx.font = font(size);
  const width = ctx.measureText(label).width;
  if (width > w - 2 * padding) size = Math.max(1, Math.floor(size * (w - 2 * padding) / width));
  ctx.font = font(size);
  ctx.fillStyle = content.colors.ink;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, w / 2, h / 2, w - 2 * padding);
  ctx.restore();
}

export function uniformBadgeCanvas(text, {makeCanvas} = {}) {
  const canvas = makeCanvas ? makeCanvas() : document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 96;
  canvas.setAttribute?.('role', 'img');
  canvas.setAttribute?.('aria-label', content.badge.en);
  drawUniformBadge(canvas.getContext('2d'), text, {w: canvas.width, h: canvas.height});
  return canvas;
}
