// HUD layout classification is presentation-only. Graphics quality still comes
// from js/device.js; this module only decides which HUD geometry to use.
export function hudLayout({ window: win = globalThis.window, document: doc = globalThis.document, navigator: nav = globalThis.navigator } = {}) {
  const width = Number(win?.innerWidth) || Number(doc?.documentElement?.clientWidth) || 0;
  const height = Number(win?.innerHeight) || Number(doc?.documentElement?.clientHeight) || 0;
  const shortSide = Math.min(width || Infinity, height || Infinity);
  const media = query => {
    try { return !!win?.matchMedia?.(query)?.matches; } catch { return false; }
  };
  const touch = Number(nav?.maxTouchPoints) > 0 || 'ontouchstart' in (win || {});
  const coarse = media('(pointer: coarse)');
  const fine = media('(pointer: fine)');
  // A coarse primary pointer is the tablet signal. A touch laptop normally has
  // a fine primary pointer, so it remains on the PC layout even after a touch.
  const tablet = touch && coarse && shortSide >= 600;
  const phone = touch && shortSide < 600;
  const kind = tablet ? 'tablet' : phone ? 'phone' : 'pc';
  return Object.freeze({ kind, width, height, shortSide, touch, coarse, fine, tablet, phone, pc: kind === 'pc' });
}

export function applyHUDLayout(layout = hudLayout()) {
  const body = globalThis.document?.body;
  if (!body) return layout;
  for (const cls of ['touch-phone', 'touch-tablet', 'touch-pc', 'hud-phone', 'hud-tablet', 'hud-pc']) body.classList.remove(cls);
  body.classList.add(`hud-${layout.kind}`);
  if (layout.kind === 'pc' && layout.touch) body.classList.add('touch-pc');
  else if (layout.kind === 'phone') body.classList.add('touch-phone');
  else if (layout.kind === 'tablet') body.classList.add('touch-tablet');
  body.dataset.hudLayout = layout.kind;
  return layout;
}
