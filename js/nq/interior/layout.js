// Cell-local metres. Yaw and rectangle rotation use degrees about +Y.
const EPS = 1e-8, DEG = Math.PI / 180;
const point = (x, z) => typeof x === 'object' && x !== null ? x : { x, z };
const finite = p => p && Number.isFinite(p.x) && Number.isFinite(p.z);
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

export function seatApproach(seat) {
  const explicit = seat.o?.approach ?? seat.approach;
  if (explicit !== undefined) return { ...explicit };
  const angle = seat.yaw * DEG;
  return { x: seat.x + Math.sin(angle) * .6, z: seat.z + Math.cos(angle) * .6 };
}

export function createWalkGrid(cell, { step = .25, radius = .3 } = {}) {
  if (![cell?.W, cell?.D, step].every(n => Number.isFinite(n) && n > 0) || !Number.isFinite(radius) || radius < 0) throw new TypeError('nq_invalid_grid');
  const W = cell.W, D = cell.D, cols = Math.ceil(W / step), rows = Math.ceil(D / step);
  if (cols * rows > 2_000_000) throw new RangeError('nq_grid_too_large');
  const rects = (cell.rects ?? []).map(r => ({
    x: r.x + r.w / 2, z: r.z + r.d / 2, w: r.w, d: r.d,
    c: Math.cos((r.o?.rot ?? 0) * DEG), s: Math.sin((r.o?.rot ?? 0) * DEG),
    kind: r.o?.kind, h: r.o?.h ?? 0, y: r.o?.y ?? 0, dir: r.o?.dir
  }));
  const solids = rects.filter(r => !['zone', 'decor', 'platform', 'steps'].includes(r.kind));
  const surfaces = rects.filter(r => r.kind === 'platform' || r.kind === 'steps');
  for (const r of surfaces) if (!Number.isFinite(r.h) || r.h < 0 || r.kind === 'steps' && !['+x', '-x', '+z', '-z'].includes(r.dir)) throw new TypeError('nq_invalid_surface');
  const local = (p, r) => ({ x: (p.x - r.x) * r.c - (p.z - r.z) * r.s, z: (p.x - r.x) * r.s + (p.z - r.z) * r.c });
  function canWalk(x, z) {
    const p = point(x, z);
    if (!finite(p) || p.x < radius - EPS || p.z < radius - EPS || p.x > W - radius + EPS || p.z > D - radius + EPS) return false;
    return !solids.some(r => {
      const q = local(p, r), dx = Math.max(0, Math.abs(q.x) - r.w / 2), dz = Math.max(0, Math.abs(q.z) - r.d / 2);
      return Math.hypot(dx, dz) < radius - EPS || Math.abs(q.x) < r.w / 2 && Math.abs(q.z) < r.d / 2;
    });
  }
  function heightAt(x, z) {
    const p = point(x, z); if (!finite(p)) throw new TypeError('nq_invalid_point');
    let height = 0;
    for (const r of surfaces) {
      const q = local(p, r);
      if (Math.abs(q.x) > r.w / 2 + EPS || Math.abs(q.z) > r.d / 2 + EPS) continue;
      let t = 1;
      if (r.kind === 'steps') {
        t = r.dir.endsWith('x') ? (q.x + r.w / 2) / r.w : (q.z + r.d / 2) / r.d;
        if (r.dir.startsWith('-')) t = 1 - t;
      }
      height = Math.max(height, r.y + clamp(t, 0, 1) * r.h);
    }
    return height;
  }
  function canStep(from, to) {
    if (!canWalk(from) || !canWalk(to) || Math.abs(heightAt(to) - heightAt(from)) > .3 + EPS) return false;
    // Sweep the segment as well as its endpoints: an adapter cannot skip a wall
    // or cross a raised apron simply by submitting a long movement vector.
    const count = Math.max(1, Math.ceil(Math.hypot(to.x - from.x, to.z - from.z) / Math.min(step / 2, .125)));
    let h = heightAt(from);
    for (let i = 1; i <= count; i++) {
      const p = { x: from.x + (to.x - from.x) * i / count, z: from.z + (to.z - from.z) * i / count };
      if (!canWalk(p)) return false;
      const next = heightAt(p); if (Math.abs(next - h) > .3 + EPS) return false; h = next;
    }
    return true;
  }
  const centre = n => ({ x: (n % cols + .5) * step, z: (Math.floor(n / cols) + .5) * step });
  const blocked = Object.freeze(Array.from({ length: rows * cols }, (_, n) => canWalk(centre(n)) ? 0 : 1));
  function reachable(from, to) {
    if (!canWalk(from) || !canWalk(to)) return false;
    const index = p => Math.floor(p.z / step) * cols + Math.floor(p.x / step), start = index(from), end = index(to);
    if (blocked[start] || blocked[end] || !canStep(from, centre(start)) || !canStep(centre(end), to)) return false;
    const seen = new Uint8Array(blocked.length), queue = [start]; seen[start] = 1;
    for (let k = 0; k < queue.length; k++) {
      const n = queue[k]; if (n === end) return true;
      const x = n % cols, z = Math.floor(n / cols);
      for (const [dx, dz] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
        const i = x + dx, j = z + dz, m = j * cols + i;
        if (i < 0 || j < 0 || i >= cols || j >= rows || seen[m] || blocked[m] || !canStep(centre(n), centre(m))) continue;
        seen[m] = 1; queue.push(m);
      }
    }
    return false;
  }
  function nearestWalkable(p, maxR = 2) {
    if (!finite(p) || !Number.isFinite(maxR) || maxR < 0) return null;
    if (canWalk(p)) return { x: p.x, z: p.z, y: heightAt(p) };
    let best = null, distance = maxR + EPS;
    const minX = Math.max(0, Math.floor((p.x - maxR) / step)), maxX = Math.min(cols - 1, Math.floor((p.x + maxR) / step));
    const minZ = Math.max(0, Math.floor((p.z - maxR) / step)), maxZ = Math.min(rows - 1, Math.floor((p.z + maxR) / step));
    for (let j = minZ; j <= maxZ; j++) for (let i = minX; i <= maxX; i++) {
      if (blocked[j * cols + i]) continue;
      const q = centre(j * cols + i), d = Math.hypot(q.x - p.x, q.z - p.z);
      if (d < distance - EPS || best === null && d <= distance) { best = q; distance = d; }
    }
    return best && { ...best, y: heightAt(best) };
  }
  return Object.freeze({ cols, rows, blocked, canWalk, heightAt, canStep, reachable, nearestWalkable });
}

export function entryPoint(cell, fromId) {
  const source = cell.pointsOut.find(p => p.act === 'cell_link' && p.o?.to === fromId)
    ?? cell.pointsOut.find(p => p.act === 'exit' || p.act === 'leave') ?? cell.pointsOut[0];
  const origin = source ?? { x: cell.W / 2, z: cell.D / 2, yaw: 0 }, angle = origin.yaw * DEG;
  let dx = Math.sin(angle), dz = Math.cos(angle);
  const edge = [[origin.x, 1, 0], [cell.W - origin.x, -1, 0], [origin.z, 0, 1], [cell.D - origin.z, 0, -1]].sort((a, b) => a[0] - b[0])[0];
  // A room may describe its doorway facing out. Near an edge the spawn offset
  // must still point into the room, including doors with a tangential yaw.
  if (edge[0] <= 1.2 && dx * edge[1] + dz * edge[2] < .25) [, dx, dz] = edge;
  const grid = createWalkGrid(cell), inward = { x: origin.x + dx * .6, z: origin.z + dz * .6 };
  const p = grid.nearestWalkable(inward);
  return p && { ...p, yaw: Math.atan2(dx, dz) / DEG };
}

export function validateLinks(cells) {
  const list = Array.isArray(cells) ? cells : Object.values(cells), byId = new Map(list.map(cell => [cell.id, cell])), errors = [];
  for (const cell of list) {
    const grid = createWalkGrid(cell), entry = entryPoint(cell);
    for (const p of cell.pointsOut) {
      if (p.act === 'cell_link') {
        const target = byId.get(p.o?.to);
        if (!target) errors.push(`${cell.id}:${p.id}: unknown target ${p.o?.to}`);
        else if (!target.pointsOut.some(q => q.act === 'cell_link' && q.o?.to === cell.id)) errors.push(`${cell.id}:${p.id}: missing reciprocal`);
      }
      if (!entry || !grid.reachable(entry, p)) errors.push(`${cell.id}:${p.id}: unreachable point`);
    }
    for (const seat of cell.seats) {
      const approach = seatApproach(seat);
      if (!entry || !grid.reachable(entry, approach)) errors.push(`${cell.id}:${seat.id}: unwalkable seat approach`);
    }
  }
  return errors;
}
