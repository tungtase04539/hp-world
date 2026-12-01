// Pure viewport geometry; CSS pixels, including VisualViewport offsets.
export function placeHint(rect, width, height, tipWidth = 260, tipHeight = 88, inset = 12) {
  const w = Math.min(tipWidth, Math.max(1, width - inset * 2));
  const x = Math.max(inset, Math.min(width - w - inset, rect.left + rect.width / 2 - w / 2));
  const below = rect.bottom + 16;
  const y = below + tipHeight <= height - inset ? below : Math.max(inset, rect.top - tipHeight - 16);
  return { x, y: Math.min(y, Math.max(inset, height - tipHeight - inset)), width: w, below: y >= rect.bottom };
}
export function edgePoint(ndc, width, height, inset = 42) {
  let x = ndc.x, y = -ndc.y;
  if (ndc.behind) { x = -x; y = -y; }
  if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
  if (Math.hypot(x,y) < .00001) y = 1;
  const rx = Math.max(1,width/2-inset), ry = Math.max(1,height/2-inset);
  const scale = 1 / Math.max(Math.abs(x)/rx,Math.abs(y)/ry);
  return { x:width/2+x*scale, y:height/2+y*scale, angle:Math.atan2(y,x)*180/Math.PI };
}
