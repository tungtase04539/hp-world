const pointIn = (P, x, z) => {
  let c = false;
  for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
    const a = P[i], b = P[j];
    if (a[1] > z !== b[1] > z && x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0]) c = !c;
  }
  return c;
};
function polygon(D, b) {
  return Array.from({ length: D.vStart[b + 1] - D.vStart[b] }, (_, i) => [D.x[D.vStart[b] + i], D.z[D.vStart[b] + i]]);
}
function geometry(P) {
  let a = 0, x = 0, z = 0;
  for (let i = 0; i < P.length; i++) {
    const p = P[i], q = P[(i + 1) % P.length], c = p[0] * q[1] - q[0] * p[1];
    a += c;
    x += (p[0] + q[0]) * c;
    z += (p[1] + q[1]) * c;
  }
  return { area: Math.abs(a / 2), cx: x / (3 * a), cz: z / (3 * a), n: P.length };
}
function bbox(P) {
  return [Math.min(...P.map((p) => p[0])), Math.min(...P.map((p) => p[1])), Math.max(...P.map((p) => p[0])), Math.max(...P.map((p) => p[1]))];
}
function shapeHas(c, x, z) {
  if (c.type === "circle") return (x - c.cx) ** 2 + (z - c.cz) ** 2 <= c.r * c.r;
  if (c.type === "poly") return pointIn(c.pts, x, z);
  const dx = x - c.cx, dz = z - c.cz, co = Math.cos(c.rot), si = Math.sin(c.rot);
  return Math.abs(dx * co - dz * si) <= c.hx && Math.abs(dx * si + dz * co) <= c.hz;
}
function samples(P, shapes) {
  const [x0, z0, x1, z1] = bbox(P), step = Math.max(1, Math.sqrt((x1 - x0) * (z1 - z0) / 400));
  let hit = 0, total = 0;
  const individual = shapes.map(() => 0);
  for (let x = x0 + step / 2; x < x1; x += step) for (let z = z0 + step / 2; z < z1; z += step) {
    if (!pointIn(P, x, z)) continue;
    total++;
    let any = false;
    shapes.forEach((s, i) => {
      if (shapeHas(s, x, z)) {
        individual[i]++;
        any = true;
      }
    });
    if (any) hit++;
  }
  return { hit, total, step, fraction: total ? hit / total : 0, individual };
}
function distanceEdge(P, x, z) {
  let d = Infinity;
  for (let i = 0; i < P.length; i++) {
    const a = P[i], b = P[(i + 1) % P.length], dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1)));
    d = Math.min(d, Math.hypot(x - a[0] - t * dx, z - a[1] - t * dz));
  }
  return d;
}
function interior(P) {
  const g = geometry(P), bb = bbox(P);
  if (pointIn(P, g.cx, g.cz) && distanceEdge(P, g.cx, g.cz) >= 2) return [g.cx, g.cz];
  let best = null, dist = 0;
  for (let x = bb[0] + 0.5; x < bb[2]; x += 0.5) for (let z = bb[1] + 0.5; z < bb[3]; z += 0.5) {
    if (!pointIn(P, x, z)) continue;
    const d = distanceEdge(P, x, z);
    if (d > dist) {
      dist = d;
      best = [x, z];
    }
  }
  if (dist < 2) throw Error("No verified interior point");
  return best;
}
function hashBytes(a) {
  const u = new Uint8Array(a.buffer, a.byteOffset, a.byteLength);
  let h = 2166136261, j = 2654435769;
  for (const v of u) {
    h = Math.imul(h ^ v, 16777619);
    j = Math.imul(j ^ v, 2246822507);
  }
  return [u.length, (h >>> 0).toString(16).padStart(8, "0") + (j >>> 0).toString(16).padStart(8, "0")];
}
const bearing = (from, p) => (Math.atan2(p[0] - from[0], -(p[1] - from[1])) * 180 / Math.PI % 360 + 360) % 360;
function angularSpan(from, P) {
  const angles = P.map((p) => bearing(from, p)).sort((a, b) => a - b);
  let gap = -1, index = 0;
  for (let i = 0; i < angles.length; i++) {
    const d = (angles[(i + 1) % angles.length] - angles[i] + 360) % 360;
    if (d > gap) {
      gap = d;
      index = i;
    }
  }
  const lo = angles[(index + 1) % angles.length], width = 360 - gap;
  return { lo, hi: (lo + width) % 360, width, contains: (b) => (b - lo + 360) % 360 <= width };
}
function decision(E1, E2) {
  return E1 <= 0.01 ? "A" : E1 >= 0.1 && E2 ? "remove" : "STOP";
}
function blockedSpans(x0, x1, half, P, eps = 0.02) {
  const h = half + eps, events = [x0, x1];
  for (let i = 0; i < P.length; i++) {
    const a = P[i], b = P[(i + 1) % P.length];
    events.push(a[0]);
    for (const z of [-h, h]) if (a[1] <= z && b[1] >= z || b[1] <= z && a[1] >= z) {
      if (a[1] !== b[1]) events.push(a[0] + (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]));
    }
  }
  const xs = [...new Set(events.filter((x) => x >= x0 && x <= x1))].sort((a, b) => a - b), out = [];
  const meets = (x) => {
    if (pointIn(P, x, 0)) return true;
    for (let i = 0; i < P.length; i++) {
      const a = P[i], b = P[(i + 1) % P.length];
      if (x < Math.min(a[0], b[0]) - 1e-9 || x > Math.max(a[0], b[0]) + 1e-9) continue;
      if (a[0] === b[0]) {
        if (Math.min(a[1], b[1]) <= h && Math.max(a[1], b[1]) >= -h) return true;
      } else {
        const z = a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]);
        if (Math.abs(z) <= h + 1e-9) return true;
      }
    }
    return false;
  };
  for (let i = 0; i + 1 < xs.length; i++) if (meets((xs[i] + xs[i + 1]) / 2)) out.push([xs[i], xs[i + 1]]);
  return out;
}
function mergeSpans(spans) {
  const out = [];
  for (const [a, b] of spans.sort((p, q) => p[0] - q[0])) {
    if (out.length && a <= out.at(-1)[1] + 1e-8) out.at(-1)[1] = Math.max(out.at(-1)[1], b);
    else out.push([a, b]);
  }
  return out;
}
function remainingSpans(x0, x1, half, polys, eps = 0.02) {
  const blocked = mergeSpans(polys.flatMap((P) => blockedSpans(x0, x1, half, P, eps))), out = [];
  let x = x0;
  for (const [a, b] of blocked) {
    if (a > x) out.push([x, a]);
    x = Math.max(x, b);
  }
  if (x < x1) out.push([x, x1]);
  return out.filter(([a, b]) => b - a >= 0.3 - 1e-9);
}
const PIN_VALUES = [{ way: "1019670903", cx: -945.436, cz: 469.131, area: 2035.717, floors: 16, look: "hospital" }, { way: "1019670902", cx: -944.676, cz: 523.399, area: 1069.83, floors: 7, look: null }, { way: "1019670905", cx: -982.82, cz: 402.905, area: 741.19, floors: 10, look: "hospital" }];
function locate(D) {
  return [...PIN_VALUES, { way: "1019670904", cx: -912.983, cz: 457.061, area: 435.105, floors: 4, look: null }].map((pin) => {
    const rows = [];
    for (let b = 0; b < D.nB; b++) {
      const P = polygon(D, b), g = geometry(P);
      if (Math.hypot(g.cx - pin.cx, g.cz - pin.cz) <= 0.5 && Math.abs(g.area / pin.area - 1) <= 0.01 && D.floors[b] === pin.floors) rows.push({ b, P, ...g });
    }
    if (rows.length !== 1) throw Error("Pin match " + pin.way + ": " + rows.length);
    return { ...pin, ...rows[0] };
  });
}
function h21(x, y) {
  const f = Math.fround, fract = (x2) => f(x2 - Math.floor(x2));
  x = fract(f(f(x) * f(123.34)));
  y = fract(f(f(y) * f(456.21)));
  const d = f(f(x * f(x + f(45.32))) + f(y * f(y + f(45.32))));
  x = f(x + d);
  y = f(y + d);
  return fract(f(x * y));
}
function litWindows(walls, threshold = 0.60) {
  let eligible = 0, lit = 0;
  const cells = [];
  for (const w of walls) {
    for (let bay = 0; bay < w.bays; bay++) for (let fl = 2; fl < w.floors; fl++) {
      const value = h21(Math.fround(Math.fround(Math.fround(w.seed8 / 255) * Math.fround(31.7)) + Math.fround(bay * 7 + fl * 13)), Math.fround(4.1));
      eligible++;
      if (value >= threshold) lit++;
      cells.push([w.edge, bay, fl, value, value >= threshold]);
    }
  }
  return { eligible: eligible * 2, lit: lit * 2, bayCells: eligible, fraction: lit / eligible, cells };
}
export {
  PIN_VALUES,
  angularSpan,
  bbox,
  bearing,
  blockedSpans,
  decision,
  distanceEdge,
  geometry,
  h21,
  hashBytes,
  interior,
  litWindows,
  locate,
  mergeSpans,
  pointIn,
  polygon,
  remainingSpans,
  samples,
  shapeHas
};
