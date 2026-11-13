#!/usr/bin/env node
// Eight-neighbour waterbfs rule: only h < -0.8 is wet. No browser/renderer.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {groundHeightNoDeck} from '../../js/terrain.js';
import {coastHeight, shoreProjection, shoreNearest} from '../../js/doson_coast_terrain.js';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const DIRECTORY = path.join(ROOT, 'content/doson/coast/terrain');
const round = n => Number.isFinite(n) ? Math.round(n * 1000) / 1000 : null;
const project = (b, x, z) => {
  if (b.coastline.length !== 1) return shoreProjection(b, x, z);
  const p = b.coastline[0], n = Math.hypot(p[2], p[3]);
  return {offsetM: ((x - p[0]) * p[2] + (z - p[1]) * p[3]) / n, distance2: (x - p[0]) ** 2 + (z - p[1]) ** 2, capM: 0};
};
function segmentDistance(x, z, a, b) {
  const dx = b[0] - a[0], dz = b[1] - a[1];
  const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(x - a[0] - t * dx, z - a[1] - t * dz);
}
function covered(walls, x, z, lo, hi) {
  return walls.segments.some(w => w.collider && w.bottomY <= lo + .2 && w.topY >= hi - .2
    && segmentDistance(x, z, w.a, w.b) <= (w.thicknessM || 0) + .1);
}
function activeAt(shore, x, z) {
  return shore.beaches.some(b => {
    if (!b.coastline.length) return false;
    if (b.bounds && (x < b.bounds.minX || x > b.bounds.maxX || z < b.bounds.minZ || z > b.bounds.maxZ)) return false;
    const p = project(b, x, z);
    return p && p.offsetM >= -(b.inlandM ?? b.widthM) - (b.blendM ?? 25)
      && p.offsetM <= (b.offshoreM ?? 400) && p.capM <= (b.blendM ?? 25);
  });
}

export function auditCoast({bounds, step = 8, shore, walls, heightAt}) {
  if (!Number.isFinite(step) || step < .5 || step > 100) throw new TypeError('STEP must be finite in 0.5..100 m');
  const width = Math.ceil((bounds.maxX - bounds.minX) / step), height = Math.ceil((bounds.maxZ - bounds.minZ) / step);
  if (!Number.isSafeInteger(width * height) || width <= 0 || height <= 0 || width * height > 20_000_000) throw new TypeError('Invalid coast box');
  const heights = new Float64Array(width * height), wet = new Uint8Array(heights.length), reach = new Uint8Array(heights.length);
  const queue = new Uint32Array(heights.length), leaks = [], holes = [], cliffs = [];
  const position = id => [bounds.minX + (id % width + .5) * step, bounds.minZ + (Math.floor(id / width) + .5) * step];
  let tail = 0, seedCount = 0, wetCount = 0;
  for (let id = 0; id < heights.length; id++) {
    const [x, z] = position(id), h = heightAt(x, z);
    heights[id] = typeof h === 'number' ? h : NaN;
    if (!Number.isFinite(h)) holes.push({x: round(x), z: round(z), value: String(h)});
    wet[id] = Number.isFinite(h) && h < -.8 ? 1 : 0; wetCount += wet[id];
    const ix = id % width, iz = Math.floor(id / width);
    if (!wet[id] || ix !== 0 && ix !== width - 1 && iz !== 0 && iz !== height - 1) continue;
    let nearest = null;
    for (const b of shore.beaches) {
      if (!b.coastline.length) continue;
      const p = b.coastline.length > 1 ? shoreNearest(b, x, z) : project(b, x, z);
      if (!nearest || p.distance2 < nearest.distance2) nearest = p;
    }
    if (nearest && nearest.distance2 >= 3000 ** 2 && nearest.offsetM >= 3000) {
      reach[id] = 1; queue[tail++] = id; seedCount++;
    }
  }
  let head = 0;
  while (head < tail) {
    const id = queue[head++], ix = id % width, iz = Math.floor(id / width);
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
      if (!dx && !dz || ix + dx < 0 || ix + dx >= width || iz + dz < 0 || iz + dz >= height) continue;
      const next = id + dz * width + dx;
      if (wet[next] && !reach[next]) {reach[next] = 1; queue[tail++] = next;}
    }
  }
  for (let id = 0; id < heights.length; id++) {
    const [x, z] = position(id);
    if (reach[id]) for (const b of shore.beaches) {
      if (!b.coastline.length) continue;
      if (b.bounds && (x < b.bounds.minX || x > b.bounds.maxX || z < b.bounds.minZ || z > b.bounds.maxZ)) continue;
      const p = project(b, x, z);
      // Audit the full local landward band, including the 25 m blend and caps.
      // A water-filled legacy mask in that transition remains a reported leak.
      if (p && p.capM <= (b.blendM ?? 25) && p.offsetM < 0 && p.offsetM >= -(b.inlandM ?? b.widthM) - (b.blendM ?? 25))
        leaks.push({x: round(x), z: round(z), beachId: b.id, offsetM: round(p.offsetM), height: round(heights[id])});
    }
    for (const neighbor of [id % width + 1 < width ? id + 1 : -1, id + width < heights.length ? id + width : -1]) {
      if (neighbor < 0 || !Number.isFinite(heights[id]) || !Number.isFinite(heights[neighbor]) || Math.abs(heights[id] - heights[neighbor]) <= 1.5) continue;
      const [bx, bz] = position(neighbor);
      if (!activeAt(shore, x, z) && !activeAt(shore, bx, bz)) continue;
      // Refine an 8 m difference: a smooth hill/slope is not a vertical step.
      let a = {x, z, h: heights[id]}, b = {x: bx, z: bz, h: heights[neighbor]};
      for (let n = 0; n < 12 && Math.hypot(a.x - b.x, a.z - b.z) > .02; n++) {
        const m = {x: (a.x + b.x) / 2, z: (a.z + b.z) / 2}; m.h = heightAt(m.x, m.z);
        if (!Number.isFinite(m.h)) {holes.push({...m, value: String(m.h)}); break;}
        if (Math.abs(a.h - m.h) >= Math.abs(m.h - b.h)) b = m; else a = m;
      }
      const jump = Math.abs(a.h - b.h), cx = (a.x + b.x) / 2, cz = (a.z + b.z) / 2;
      if (jump > 1.5 && !covered(walls, cx, cz, Math.min(a.h, b.h), Math.max(a.h, b.h)))
        cliffs.push({x: round(cx), z: round(cz), jumpM: round(jump), probeM: round(Math.hypot(a.x - b.x, a.z - b.z)), reason: 'vertical-step-without-collider'});
    }
  }
  // A wall face also needs a collider even when no grid-centre edge hits it.
  for (const b of shore.beaches.filter(b => b.wall && b.coastline.length)) {
    for (let i = 1; i < b.coastline.length; i++) {
      const id = `${b.id}_wall_${String(i - 1).padStart(3, '0')}`;
      const a = offsetPoint(b.coastline[i - 1], .8 - b.widthM), c = offsetPoint(b.coastline[i], .8 - b.widthM);
      if (!walls.segments.some(w => w.id === id && w.collider && w.topY === 4 && w.bottomY >= 1.6 && w.bottomY <= 2
        && Math.hypot(w.a[0] - a[0], w.a[1] - a[1]) < .01 && Math.hypot(w.b[0] - c[0], w.b[1] - c[1]) < .01)) cliffs.push({beachId: b.id, segment: i - 1, reason: 'seawall-face-without-collider'});
    }
  }
  return {schema: 'hp.doson.coast-bfs/1', bounds, stepM: step, width, height, wetThreshold: -.8, neighbors: 8,
    seeds: 'wet boundary cells, nearest shore >=3000 m and seaward offset >=3000 m', seedCount, wetCount, reachableCount: tail,
    leakScope: 'all supplied coastline segments: entire local landward band including the 25 m inland blend and end caps',
    cliffRule: 'height jump >1.5 m across <=0.02 m after refinement; any seawall face must also have a collider',
    leaks, holes, cliffs, ok: seedCount > 0 && !leaks.length && !holes.length && !cliffs.length};
}
function offsetPoint(s, d) {const n = Math.hypot(s[2], s[3]); return [s[0] + d * s[2] / n, s[1] + d * s[3] / n];}
function waterline(sample, heightAt) {
  let previous = 1;
  for (let d = .25; d <= 100; d += .25) {
    const h = heightAt(...offsetPoint(sample, d));
    if (previous > 0 && h <= 0) {
      let lo = d - .25, hi = d;
      for (let i = 0; i < 18; i++) {const m = (lo + hi) / 2; if (heightAt(...offsetPoint(sample, m)) > 0) lo = m; else hi = m;}
      const at = (lo + hi) / 2;
      return Math.abs(heightAt(...offsetPoint(sample, at))) < .001 ? round(at) : null;
    }
    previous = h;
  }
  return null;
}
export function shoreTable(shore, heightAt) {
  return shore.beaches.map(b => {
    const samples = b.coastline.map((s, index) => ({index, x: s[0], z: s[1], height: round(heightAt(s[0], s[1])), waterlineM: waterline(s, heightAt),
      ...(b.wall ? {promenadeY: round(heightAt(...offsetPoint(s, -b.widthM - 2))), toeY: round(heightAt(...offsetPoint(s, -b.widthM + 2.8)))} : {})}));
    const range = key => {const values = samples.map(s => s[key]).filter(Number.isFinite); return values.length ? [Math.min(...values), Math.max(...values)] : null;};
    const failures = samples.filter(s => Math.abs(s.height - 1) > .3 || s.waterlineM === null || s.waterlineM < 15 || s.waterlineM > 35);
    const profileFailures = b.wall ? samples.filter(s => Math.abs(s.promenadeY - 4) > .2 || s.toeY < 1.6 - .001 || s.toeY > 2 + .001) : [];
    return {id: b.id, profile: b.profile, widthM: b.widthM, sampleCount: samples.length, coastlineY: range('height'), waterlineM: range('waterlineM'),
      promenadeY: range('promenadeY'), toeY: range('toeY'), status: samples.length ? failures.length || profileFailures.length ? 'FAIL' : 'PASS' : 'N/A',
      shoreFailures: failures.map(s => s.index), profileFailures: profileFailures.map(s => s.index), samples, note: b.reason};
  });
}
async function main() {
  const opts = {step: 8};
  const args = process.argv.slice(2);
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--out') {const p = args[++i]; if (!p || p.startsWith('--')) throw Error('--out requires a path'); opts.out = path.resolve(p);}
    else if (args[i] === '--step') opts.step = Number(args[++i]);
    else throw Error(`Unknown argument ${args[i]}`);
  }
  const read = file => JSON.parse(fs.readFileSync(path.join(DIRECTORY, file), 'utf8'));
  const shore = read('shore.json'), walls = read('walls.json'), floor = read('sea_floor.json');
  const heightAt = (x, z) => coastHeight(x, z, groundHeightNoDeck(x, z));
  const result = auditCoast({bounds: floor.bounds, step: opts.step, shore, walls, heightAt});
  const table = shoreTable(shore, heightAt);
  if (opts.out) {
    fs.mkdirSync(path.dirname(opts.out), {recursive: true});
    fs.writeFileSync(opts.out, JSON.stringify(result, null, 2) + '\n');
    fs.writeFileSync(path.join(path.dirname(opts.out), 'shore_table.json'), JSON.stringify(table, null, 2) + '\n');
  }
  console.log(JSON.stringify({ok: result.ok, stepM: result.stepM, seedCount: result.seedCount, reachable: result.reachableCount,
    leaks: result.leaks.length, holes: result.holes.length, cliffs: result.cliffs.length, shore: table.map(b => ({id: b.id, status: b.status}))}));
  if (!result.ok || table.some(b => b.status === 'FAIL')) process.exitCode = 1;
}
if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) main().catch(error => {console.error(error.stack); process.exitCode = 1;});
