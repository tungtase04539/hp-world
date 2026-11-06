// QA-stage geometry only. Importable in Node without DOM or Three.js.
export const OVERLAY_SELECTORS = Object.freeze([
  '.pc-stevedore-manifest', '.pc-port-gauges', '.pc-port-hint', '.pc-stevedore-ghost',
  '.pc-stevedore-stick', '.pc-stevedore-fork-slider', '.pc-port-step', '.pc-port-feedback',
  '.pc-stevedore-actions', '.pc-stevedore-fork', '.pc-stevedore-fork-capacity', 'button'
]);
const rect = r => {
  const left = r.left ?? r.x, top = r.top ?? r.y;
  const right = r.right ?? left + r.width, bottom = r.bottom ?? top + r.height;
  return { x: left, y: top, left, top, right, bottom, width: right - left, height: bottom - top };
};
// Half-pixel tolerance for DOM boundary rounding.
const spans = (extent, available) => extent >= available - .5;

export function workRect(canvasRect, overlayRects) {
  const canvas = rect(canvasRect), edges = { left: canvas.left, right: canvas.right, top: canvas.top, bottom: canvas.bottom };
  if (!(canvas.width > 0 && canvas.height > 0)) throw RangeError('invalid_canvas_rect');
  const overlays = [];
  const clip = (r, c) => rect({ left: Math.max(c.left, r.left), right: Math.min(c.right, r.right),
    top: Math.max(c.top, r.top), bottom: Math.min(c.bottom, r.bottom) });
  // Edge-to-edge bars go first, then top-to-bottom/left-to-right. Reclassify
  // against the remaining canvas: a control already below the hint must not
  // cut a second edge, and a tall action group becomes a side rail after gauges.
  const pending = overlayRects.map(o => ({ name: o.name, px: clip(rect(o), canvas) }))
    .filter(o => o.px.width > 0 && o.px.height > 0);
  const bar = r => Number(!(spans(r.width, canvas.width) || spans(r.height, canvas.height)));
  pending.sort((a, b) => bar(a.px) - bar(b.px) || a.px.top - b.px.top || a.px.left - b.px.left ||
    b.px.width - a.px.width || b.px.height - a.px.height || (String(a.name) < String(b.name) ? -1 : String(a.name) > String(b.name) ? 1 : 0));
  for (const overlay of pending) {
    const area = rect(edges), r = clip(overlay.px, area);
    if (!(r.width > 0 && r.height > 0)) { overlays.push({ ...overlay, excluded: true }); continue; }
    let edge;
    if (spans(r.width, area.width)) edge = r.top + r.bottom <= area.top + area.bottom ? 'top' : 'bottom';
    else if (spans(r.height, area.height)) edge = r.left + r.right <= area.left + area.right ? 'left' : 'right';
    else {
      // Nearest edge to the overlay centre in NDC, so a landscape side rail
      // stays a side rail despite its small bottom gap. Break corner ties by
      // the discarded canvas fraction, then by a stable edge order.
      const candidates = [
        ['top', (r.top + r.bottom - 2 * area.top) / (2 * area.height), (r.bottom - area.top) / area.height],
        ['right', (2 * area.right - r.left - r.right) / (2 * area.width), (area.right - r.left) / area.width],
        ['bottom', (2 * area.bottom - r.top - r.bottom) / (2 * area.height), (area.bottom - r.top) / area.height],
        ['left', (r.left + r.right - 2 * area.left) / (2 * area.width), (r.right - area.left) / area.width]
      ];
      candidates.sort((a, b) => a[1] - b[1] || a[2] - b[2]); edge = candidates[0][0];
    }
    if (edge === 'left') edges.left = Math.max(edges.left, r.right);
    if (edge === 'right') edges.right = Math.min(edges.right, r.left);
    if (edge === 'top') edges.top = Math.max(edges.top, r.bottom);
    if (edge === 'bottom') edges.bottom = Math.min(edges.bottom, r.top);
    overlays.push({ name: overlay.name, edge, px: overlay.px });
  }
  const px = rect(edges), ndc = {
    left: 2 * (px.left - canvas.left) / canvas.width - 1,
    right: 2 * (px.right - canvas.left) / canvas.width - 1,
    top: 1 - 2 * (px.top - canvas.top) / canvas.height,
    bottom: 1 - 2 * (px.bottom - canvas.top) / canvas.height
  };
  return { canvas, px, ndc, valid: px.width > 0 && px.height > 0, overlays };
}

const dot = (a, b) => a.x * b.x + a.y * b.y + a.z * b.z;
const sub = (a, b) => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });
const add = (a, b) => ({ x: a.x + b.x, y: a.y + b.y, z: a.z + b.z });
const scale = (a, s) => ({ x: a.x * s, y: a.y * s, z: a.z * s });
const cross = (a, b) => ({ x: a.y * b.z - a.z * b.y, y: a.z * b.x - a.x * b.z, z: a.x * b.y - a.y * b.x });
const unit = a => scale(a, 1 / Math.hypot(a.x, a.y, a.z));
function basis(dir) {
  if (!dir || ![dir.x, dir.y, dir.z].every(Number.isFinite) || Math.hypot(dir.x, dir.y, dir.z) < 1e-12) return null;
  const back = unit(dir), right = cross({ x: 0, y: 1, z: 0 }, back);
  if (Math.hypot(right.x, right.y, right.z) < 1e-12) return null;
  const x = unit(right); return { back, x, y: cross(back, x) };
}
function corners(box) {
  if (!box || !['x', 'y', 'z'].every(k => Number.isFinite(box.min?.[k]) && Number.isFinite(box.max?.[k]) && box.min[k] <= box.max[k])) return null;
  const points = [];
  for (const x of [box.min.x, box.max.x]) for (const y of [box.min.y, box.max.y]) for (const z of [box.min.z, box.max.z]) points.push({ x, y, z });
  return points;
}
export function boundsInside(bounds, work, marginNdc = 0) {
  const w = work.ndc ?? work;
  return Boolean(bounds && !bounds.behindCamera && [bounds.left, bounds.right, bounds.bottom, bounds.top].every(Number.isFinite) &&
    bounds.left >= w.left + marginNdc - 1e-9 && bounds.right <= w.right - marginNdc + 1e-9 &&
    bounds.bottom >= w.bottom + marginNdc - 1e-9 && bounds.top <= w.top - marginNdc + 1e-9);
}
export function projectBox({ box, position, target, fovV, aspect }) {
  const axes = basis(sub(position, target)), points = corners(box), ty = Math.tan(fovV * Math.PI / 360), tx = ty * aspect;
  if (!axes || !points || !(tx > 0 && ty > 0)) return null;
  const projected = points.map(p => {
    const q = sub(p, position), depth = -dot(q, axes.back);
    return { x: dot(q, axes.x) / (tx * depth), y: dot(q, axes.y) / (ty * depth), depth };
  });
  return { left: Math.min(...projected.map(p => p.x)), right: Math.max(...projected.map(p => p.x)),
    bottom: Math.min(...projected.map(p => p.y)), top: Math.max(...projected.map(p => p.y)),
    minDepth: Math.min(...projected.map(p => p.depth)), behindCamera: projected.some(p => p.depth <= 0) };
}

// dir points from the look-at plane towards the camera (world up is +Y).
// For each axis, the eight perspective inequalities give an interval for the
// look-at offset. Equating its lower/upper envelopes solves distance directly.
export function fitCamera({ box, dir, fovV, aspect, work, marginNdc = .04 }) {
  const axes = basis(dir), points = corners(box), w = work.ndc ?? work;
  const ty = Math.tan(fovV * Math.PI / 360), tx = ty * aspect;
  const left = w.left + marginNdc, right = w.right - marginNdc, bottom = w.bottom + marginNdc, top = w.top - marginNdc;
  if (!axes || !points || !(fovV > 0 && fovV < 180 && aspect > 0 && marginNdc >= 0) ||
      ![left, right, bottom, top, tx, ty].every(Number.isFinite) || !(left < right && bottom < top)) return { ok: false, reason: 'invalid_fit' };
  const center = scale(add(box.min, box.max), .5);
  const local = points.map(p => { const q = sub(p, center); return { x: dot(q, axes.x), y: dot(q, axes.y), z: dot(q, axes.back) }; });
  const xLo = Math.max(...local.map(p => p.x + right * tx * p.z)), xHi = Math.min(...local.map(p => p.x + left * tx * p.z));
  const yLo = Math.max(...local.map(p => p.y + top * ty * p.z)), yHi = Math.min(...local.map(p => p.y + bottom * ty * p.z));
  const distance = Math.max((xLo - xHi) / ((right - left) * tx), (yLo - yHi) / ((top - bottom) * ty), Math.max(...local.map(p => p.z)) + .05);
  const offset = { x: (xLo + xHi - (right + left) * tx * distance) / 2,
    y: (yLo + yHi - (top + bottom) * ty * distance) / 2 };
  const target = add(center, add(scale(axes.x, offset.x), scale(axes.y, offset.y))), position = add(target, scale(axes.back, distance));
  const bounds = projectBox({ box, position, target, fovV, aspect });
  if (!bounds || bounds.behindCamera) return { ok: false, reason: 'corner_behind_camera' };
  if (!boundsInside(bounds, w, marginNdc)) return { ok: false, reason: 'outside_work_area' };
  return { ok: true, position, target, distance, offset, bounds, marginNdc };
}
