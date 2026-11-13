import { SCHOOLS } from './data.js';

export const SCHOOLS_DEFAULT = false;

export function schoolsEnabled(search = '') {
  try {
    const value = new URLSearchParams(search).get('schools2011');
    if (value === '1') return true;
    if (value === '0') return false;
  } catch (e) { return SCHOOLS_DEFAULT; }
  return SCHOOLS_DEFAULT;
}

const cross = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
function onEdge(a, b, p) {
  return Math.abs(cross(a, b, p)) < 1e-8 &&
    p[0] >= Math.min(a[0], b[0]) && p[0] <= Math.max(a[0], b[0]) &&
    p[1] >= Math.min(a[1], b[1]) && p[1] <= Math.max(a[1], b[1]);
}
function intersects(a, b, c, d) {
  return cross(a, b, c) * cross(a, b, d) < 0 && cross(c, d, a) * cross(c, d, b) < 0 ||
    onEdge(a, b, c) || onEdge(a, b, d) || onEdge(c, d, a) || onEdge(c, d, b);
}

export function schoolClaimPolys(schools = SCHOOLS) {
  const claims = [];
  for (const school of schools) {
    if (school.zone !== 'core' || (school.synth !== 0 && school.synth !== 1)) continue;
    const bad = () => { throw new TypeError('schools: invalid ring ' + school.id); };
    const flat = school.poly;
    if (!Array.isArray(flat) || flat.length < 6 || flat.length % 2 || !Array.from(flat).every(Number.isFinite)) bad();
    const ring = Array.from({ length: flat.length / 2 }, (_, i) => [flat[i * 2], flat[i * 2 + 1]]);
    let area = 0;
    for (let i = 0; i < ring.length; i++) {
      const a = ring[i], b = ring[(i + 1) % ring.length];
      if (a[0] === b[0] && a[1] === b[1]) bad();
      area += a[0] * b[1] - b[0] * a[1];
      for (let j = i + 2; j < ring.length; j++) {
        if (i === 0 && j === ring.length - 1) continue;
        if (intersects(a, b, ring[j], ring[(j + 1) % ring.length])) bad();
      }
    }
    if (!Number.isFinite(area) || Math.abs(area) < 1e-8) bad();
    claims.push(Object.freeze([Object.freeze(ring.map(p => Object.freeze(p))), 'school_' + school.id]));
  }
  return Object.freeze(claims);
}
