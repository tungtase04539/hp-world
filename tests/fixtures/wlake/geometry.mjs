// Oracle hình học độc lập với bucket terrain, không dùng DOM.
export function ringArea(pts) {
  return Math.abs(pts.reduce((s, [x, z], i) => {
    const [qx, qz] = pts[(i + 1) % pts.length];
    return s + x * qz - qx * z;
  }, 0)) / 2;
}
export function ringSD(x, z, pts) {
  let inside = false, d = Infinity;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [ax, az] = pts[i], [bx, bz] = pts[j], dx = bx - ax, dz = bz - az;
    if ((az > z) !== (bz > z) && x < (bx - ax) * (z - az) / (bz - az) + ax) inside = !inside;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
    d = Math.min(d, Math.hypot(x - ax - t * dx, z - az - t * dz));
  }
  return inside ? -d : d;
}
export function polygonSD(x, z, water) {
  let inside = false, d = Infinity;
  for (const ring of [water.pts, ...(water.holes || [])]) {
    const sd = ringSD(x, z, ring);
    if (sd < 0) inside = !inside;
    d = Math.min(d, Math.abs(sd));
  }
  return inside ? -d : d;
}
export const box = pts => pts.reduce((b, [x, z]) => [Math.min(b[0], x), Math.max(b[1], x), Math.min(b[2], z), Math.max(b[3], z)], [Infinity, -Infinity, Infinity, -Infinity]);
export function coverage(water, height, step = 4) {
  const [x1, x2, z1, z2] = box(water.pts);
  let samples = 0, wet = 0;
  const dry = [];
  for (let z = Math.ceil(z1 / step) * step; z <= z2; z += step) for (let x = Math.ceil(x1 / step) * step; x <= x2; x += step) {
    if (polygonSD(x, z, water) >= -4) continue;
    samples++;
    const h = height(x, z);
    if (h < -0.5) wet++;
    else if (dry.length < 8) dry.push([x, z, h]);
  }
  return { samples, wet, ratio: samples ? wet / samples : 1, dry };
}
export function supplementRings(element, role) {
  const same = (a, b) => Math.abs(a.lat - b.lat) < 1e-7 && Math.abs(a.lon - b.lon) < 1e-7;
  const pool = (element.type === 'way' ? role === 'outer' ? [element.geometry] : []
    : element.members.filter(m => m.type === 'way' && m.role === role).map(m => m.geometry)).map(g => g.slice());
  const rings = [];
  while (pool.length) {
    let ring = pool.shift();
    while (!same(ring[0], ring.at(-1))) {
      const i = pool.findIndex(p => same(p[0], ring.at(-1)) || same(p.at(-1), ring.at(-1)));
      if (i < 0) return null;
      const next = pool.splice(i, 1)[0];
      if (!same(next[0], ring.at(-1))) next.reverse();
      ring.push(...next.slice(1));
    }
    const ux = 111320 * Math.cos(20.85750 * Math.PI / 180);
    rings.push(ring.map(p => [(p.lon - 106.68182) * ux, -(p.lat - 20.85750) * 110574]));
  }
  return rings;
}
export function fullLake(element) {
  const tags = element.tags || {};
  if (!(tags.natural === 'water' || tags.water) || ['river', 'canal', 'stream', 'ditch', 'drain'].includes(tags.water) || /^(Sông|Kênh|Mương)/i.test(tags.name || '')) return false;
  const outer = supplementRings(element, 'outer'), holes = supplementRings(element, 'inner');
  return !!(outer?.length && holes && [...outer, ...holes].every(p => p.every(([x, z]) => Math.abs(x) <= 1960 && Math.abs(z) <= 1960)) &&
    outer.some(p => ringArea(p) >= 200 && p.some(([x, z]) => Math.hypot(x, z) < 1950)));
}
