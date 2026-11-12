// Host API v1 coordinates. The optional out parameters keep the render loop allocation-free.
export const API_VERSION = 1;
export function cellMarkSize(pitch,radius=0){return radius>0?Math.max(pitch*.96,2*(radius+.009)/.9,(radius+.006)/(.45-.09/2)):pitch*.96;}
// Optional v1 grid.captureZ; old adapters retain the xiangqi row.
export function capturedSlot(n,side,out,grid){out.x=(n%8-3.5)*.08;out.y=Math.floor(n/8)*.022;out.z=(side==='red'||side==='light'?1:-1)*(grid?.captureZ??.44);return out;}
export function cellToLocal(grid, cell, orientation = 0, out = { x: 0, y: 0, z: 0 }) {
  const fr = grid.toFR(cell), flip = orientation ? -1 : 1;
  out.x = (fr[0] - (grid.files - 1) / 2) * grid.pitchM * flip;
  out.z = ((grid.ranks - 1) / 2 - fr[1]) * grid.pitchM * flip; out.y = 0; return out;
}
export function localToCell(grid, x, z, orientation = 0) {
  const flip = orientation ? -1 : 1, f = x * flip / grid.pitchM + (grid.files - 1) / 2, r = (grid.ranks - 1) / 2 - z * flip / grid.pitchM;
  const extra = grid.kind === 'squares' ? .5 : .45;
  if (f < -extra || f > grid.files - 1 + extra || r < -extra || r > grid.ranks - 1 + extra) return -1;
  return grid.fromFR(Math.max(0, Math.min(grid.files-1,Math.round(f))), Math.max(0, Math.min(grid.ranks-1,Math.round(r))));
}
export function pickPlane(grid, origin, direction, orientation = 0, out = { x: 0, y: 0, z: 0, cell: -1 }) {
  out.cell = -1;
  if (Math.abs(direction.y) < 1e-8) return out;
  const t = -origin.y / direction.y; if (t < 0) return out;
  out.x = origin.x + direction.x * t; out.y = 0; out.z = origin.z + direction.z * t;
  out.cell = localToCell(grid, out.x, out.z, orientation); return out;
}
export const pickTolerance = projectedPitch => Math.max(22, .45 * projectedPitch);
export const acceptsPick = (dx, dy, pitch) => Math.hypot(dx, dy) <= pickTolerance(pitch);
export function layoutFor(width, height, touch = false) { return height > width ? 'phonePortrait' : height <= 500 || touch ? 'phoneLandscape' : 'pc'; }
export function solveFraming({ width, height, game = 'xiangqi', touch = false, top, bottom, rail }) {
  const layout = layoutFor(width, height, touch), portrait = layout === 'phonePortrait', landscape = layout === 'phoneLandscape';
  top ??= portrait ? 80 : 20; bottom ??= portrait ? 168 : 20; rail ??= portrait ? 0 : landscape ? 172 : 224;
  // Chess frames the full captured rows (.35 + Queen length .101). The 90 cm
  // depth retains both stack levels; keep pitch steep enough for the slab edge.
  const boardWidth = game === 'xiangqi' ? .74 : .66, boardDepth = game === 'xiangqi' ? .82 : .90;
  const pitchDeg = (portrait ? 62 : landscape ? 55 : 52) + (game === 'xiangqi' ? 0 : 16), pitch = pitchDeg * Math.PI / 180;
  const fov = portrait ? 2 * Math.atan(Math.tan(25 * Math.PI / 180) * height / width) * 180 / Math.PI : landscape ? 42 : 40;
  const tanV = Math.tan(fov * Math.PI / 360), tanH = tanV * width / height, a = boardWidth / 2, b = boardDepth / 2, s = Math.sin(pitch), c = Math.cos(pitch);
  const freeH = height - top - bottom, freeW = width - rail, fill = portrait ? .92 : landscape ? .86 : .8;
  const kw = (portrait ? fill : .96) * freeW / width, kh = (portrait ? .96 : fill) * freeH / height;
  const dw = b * c + a / (kw * tanH), dh = (b * s + Math.sqrt(b * b * s * s + 4 * kh * kh * tanV * tanV * b * b * c * c)) / (2 * kh * tanV);
  const distance = Math.max(.6, Math.min(1.8, Math.max(dw, dh)));
  const projectedWidth = width * a / (tanH * (distance - b * c));
  const projectedHeight = height * b * s * distance / (tanV * (distance * distance - b * b * c * c));
  const intrinsicY = height / 2 + height / (2 * tanV) * b * b * s * c / (distance * distance - b * b * c * c);
  return { apiVersion: 1, layout, pitch, pitchDeg, fov, distance, boardWidth, boardDepth, top, bottom, rail,
    offsetX: rail / 2, offsetY: intrinsicY - (top + freeH / 2), width, height,
    projectedWidth, projectedHeight, fill: portrait ? projectedWidth / freeW : projectedHeight / freeH, targetFill: fill };
}
