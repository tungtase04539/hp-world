import { RB_PARCELS } from "/js/buildings_real.js";
import { claimsAll, claimAt, claimOverlapFrac } from "/js/claims.js";
import { nearestStreet } from "/js/clearance.js";
import { polygon, geometry, bbox, pointIn, samples, shapeHas, hashBytes, locate, interior, distanceEdge, angularSpan, bearing, decision, remainingSpans, mergeSpans } from "./e3c1_math.mjs";
const q = globalThis.__e3c1 = { rows: [], rowBytes: [], surfaces: [], meshes: [], strips: [], cellsPre: [], cells: [], origins: {}, pipeline: [], shaPending: [], pins: [], stripProof: null };
const box = (r) => ({ type: "box", cx: r.cx, cz: r.cz, hx: r.hx + 0.5, hz: r.hz + 0.5, rot: r.rot });
function cell(it, rects, KX, KZ) {
  const target = it.name === "toa_yte_ndc";
  return { i: it.i, name: it.name, kind: it.kind, removed: it.removed || null, pinnedBy: it.pinnedBy || null, cx: it.cx, cz: it.cz, H: it.H, shift: it.shift || [0, 0], keys: target ? it.keys.map((k) => [KX(k) + 0.5, KZ(k) + 0.5]) : void 0, shapes: rects(it).map(box), meshes: target ? it.shape.meshes.map((t) => ({ name: t.m.name, type: t.m.type, hull: t.h, y0: t.y0, y1: t.y1, tris: t.tris })) : void 0 };
}
function nearHullCause(P, H, sd, inH) {
  let over = false, near = false;
  for (const [x, z] of P) {
    if (inH(H, x, z)) {
      over = true;
      break;
    }
    if (!near) {
      for (let i = 0; i < H.length; i++) if (sd(x, z, ...H[i], ...H[(i + 1) % H.length]) < 6) {
        near = true;
        break;
      }
    }
  }
  if (!over && !near) return null;
  if (!over && H.some((p) => inH(P, ...p))) over = true;
  return over ? "over" : near ? "near" : null;
}
function w3b(D, b, kept) {
  if (!(D.flags[b] & 1)) return [];
  const P = polygon(D, b), BB = bbox(P), x = P.reduce((s, p) => s + p[0], 0) / P.length, z = P.reduce((s, p) => s + p[1], 0) / P.length;
  const sd = (px, pz, ax, az, bx, bz) => distanceEdge([[ax, az], [bx, bz]], px, pz), out = [];
  let st;
  for (const it of kept) {
    if (it.kind === "house" || !it.hull || it.hull.length < 3) continue;
    const H = it.hull, B = bbox(H);
    if (BB[2] < B[0] - 6 || BB[0] > B[2] + 6 || BB[3] < B[1] - 6 || BB[1] > B[3] + 6) continue;
    const c = nearHullCause(P, H, sd, pointIn);
    if (!c) continue;
    if (c === "over") {
      out.push([it.name, "over"]);
      continue;
    }
    if (st === void 0) st = nearestStreet(x, z, 30) || null;
    if (!st) {
      out.push([it.name, "core"]);
      continue;
    }
    const starts = [[x, z], ...Array.from({ length: 4 }, (_, k) => {
      const p = P[Math.floor(k * P.length / 4)];
      return [(x + p[0]) / 2, (z + p[1]) / 2];
    })];
    let back = 0;
    for (const p of P) back = Math.max(back, (p[0] - x) * st.nx + (p[1] - z) * st.nz);
    let hit = false;
    for (const p of starts) {
      const tMax = Math.min(30, back - ((p[0] - x) * st.nx + (p[1] - z) * st.nz) + 6);
      for (let t = 0.5; t <= tMax; t += 1) if (pointIn(H, p[0] + st.nx * t, p[1] + st.nz * t)) {
        hit = true;
        break;
      }
      if (hit) break;
    }
    if (hit) out.push([it.name, "front"]);
  }
  return out;
}
const probe = {
  preCells(bl, D, rects, KX, KZ) {
    q.pins = locate(D);
    q.cellsPre = bl.map((it) => cell(it, rects, KX, KZ));
  },
  postCells(items, cols, fcs, colliders, fc, rects, KX, KZ) {
    q.cells = items.filter((it) => it.bldg).map((it) => cell(it, rects, KX, KZ));
    q.targetChildren = items.filter((it) => it.host === "toa_yte_ndc").map((it) => ({ i: it.i, removed: it.removed || null }));
    q.sinkColliders = JSON.parse(JSON.stringify(colliders));
    q.sinkFC = JSON.parse(JSON.stringify(fc));
  },
  strip(mesh, name, kind) {
    q.strips.push({ mesh, name, kind });
  },
  beforeFabric(D, world) {
    q.preDead = Array.from(D.dead);
    q.kept = world.cellKept || [];
  },
  census(D, ctx, panoHit, parkKeep, PKEEP, LAND_H, maxR2) {
    const claims = claimsAll(), C = 32, G = /* @__PURE__ */ new Map();
    for (const c of claims) {
      const B = c.bb;
      for (let x = Math.floor(B[0] / C); x <= Math.floor(B[2] / C); x++) for (let z = Math.floor(B[1] / C); z <= Math.floor(B[3] / C); z++) {
        const k = x + "," + z;
        let a = G.get(k);
        if (!a) G.set(k, a = []);
        a.push(c);
      }
    }
    q.claims = JSON.parse(JSON.stringify(claims));
    q.rows = [];
    for (let b = 0; b < D.nB; b++) {
      const P = polygon(D, b), g = geometry(P), BB = bbox(P), skip = PKEEP.length && parkKeep(g.cx, g.cz) ? ["park", "plaza"] : null, cand = /* @__PURE__ */ new Set();
      for (let x = Math.floor(BB[0] / C); x <= Math.floor(BB[2] / C); x++) for (let z = Math.floor(BB[1] / C); z <= Math.floor(BB[3] / C); z++) for (const c of G.get(x + "," + z) || []) if (!(skip && skip.includes(c.kind)) && c.bb[0] <= BB[2] && c.bb[2] >= BB[0] && c.bb[1] <= BB[3] && c.bb[3] >= BB[1]) cand.add(c);
      const all = [...cand], sample = samples(P, all), per = all.map((c, i) => ({ id: c.id, kind: c.kind, name: c.name, shape: { type: c.type }, at: shapeHas(c, g.cx, g.cz), hit: sample.individual[i], total: sample.total, fraction: sample.total ? sample.individual[i] / sample.total : 0 })).filter((c) => c.hit || c.at);
      const causes = { deadPre: q.preDead?.[b] || 0, far: !!(maxR2 && g.cx * g.cx + g.cz * g.cz > maxR2), zone: !!(ctx.reject && ctx.reject(g.cx, g.cz)), pano: panoHit(D.vStart[b], P.length, ...BB), claimAt: per.filter((c) => c.at).map((c) => c.id), overlap: sample.fraction > 0.2, water: ctx.groundHeightNoDeck(g.cx, g.cz) < LAND_H - 1.2, w3b: w3b(D, b, q.kept) };
      q.rows.push({ b, key: [+g.cx.toFixed(2), +g.cz.toFixed(2), P.length].join(","), polygonBytes: hashBytes(new Float32Array(P.flat())), P, ...g, dead: D.dead[b], floors: D.floors[b], flags: D.flags[b], causes, claims: per, overlap: sample.fraction, sample: { hit: sample.hit, total: sample.total, step: sample.step } });
    }
  },
  rowStart(b, bufs) {
    return bufs.map((M) => M ? [M.n, M.ni] : null);
  },
  rowEnd(b, bufs, start) {
    const r = [];
    for (let k = 0; k < bufs.length; k++) {
      const M = bufs[k], S = start[k];
      if (!M || M.n === S[0]) {
        r.push(null);
        continue;
      }
      const at = {};
      for (const [key, n] of [["P", 3], ["Nn", 3], ["U", 2], ["Cc", 3], ["F", 4], ["FP", 4]]) at[key] = hashBytes(M[key].subarray(S[0] * n, M.n * n));
      const I = M.I.slice(S[1], M.ni);
      for (let j = 0; j < I.length; j++) I[j] -= S[0];
      at.I = hashBytes(I);
      let wallHighBit = 0, wallVertices = 0, wallMaxFloor = 0;
      for (let v = S[0]; v < M.n; v++) {
        if ((M.F[v * 4 + 1] & 7) > 3) continue;
        wallVertices++;
        wallMaxFloor = Math.max(wallMaxFloor, M.F[v * 4 + 3]);
        if (M.F[v * 4 + 3] & 128) wallHighBit++;
      }
      r.push({ vertices: M.n - S[0], triangles: I.length / 3, at, wallVertices, wallHighBit, wallMaxFloor });
      const pin = q.pins.find((p) => p.b === b && p.look === "hospital");
      if (pin && k === 0) for (let j = S[1]; j + 5 < M.ni; j += 6) {
        const a = M.I[j], kind = M.F[a * 4 + 1] & 7;
        if (kind > 3) continue;
        if (M.I[j + 3] !== a || M.I[j + 5] !== a + 3) continue;
        const vertices = Array.from({ length: 4 }, (_, i) => Array.from(M.P.subarray((a + i) * 3, (a + i + 1) * 3))), uv = Array.from({ length: 4 }, (_, i) => Array.from(M.U.subarray((a + i) * 2, (a + i + 1) * 2)));
        q.surfaces.push({ way: pin.way, b, kind, seed8: M.F[a * 4], floors: M.F[a * 4 + 3] & 127, flagged: !!(M.F[a * 4 + 3] & 128), vertices, uv, bays: Math.max(...uv.map((p) => p[0])) });
      }
    }
    q.rowBytes[b] = r;
  },
  mesh(mesh) {
    const at = {};
    for (const [k, a] of Object.entries(mesh.geometry.attributes)) at[k] = hashBytes(a.array);
    at.index = hashBytes(mesh.geometry.index.array);
    const entry = { name: mesh.name, at, sha256: {}, triangles: mesh.geometry.index.count / 3 };
    q.meshes.push(entry);
    for (const [key, attr] of [...Object.entries(mesh.geometry.attributes), ["index", mesh.geometry.index]]) q.shaPending.push(crypto.subtle.digest("SHA-256", attr.array).then((hash) => {
      entry.sha256[key] = Array.from(new Uint8Array(hash), (b) => b.toString(16).padStart(2, "0")).join("");
    }));
  },
  beforeFlush(world, colliders, fc) {
    q.beforeFlush = JSON.stringify(colliders);
    q.beforeFlushFC = JSON.stringify(fc);
  },
  afterFlush(world, colliders, fc) {
    q.stripProof = { collidersBefore: hashBytes(new TextEncoder().encode(q.beforeFlush)), collidersAfter: hashBytes(new TextEncoder().encode(JSON.stringify(colliders))), fcBefore: hashBytes(new TextEncoder().encode(q.beforeFlushFC)), fcAfter: hashBytes(new TextEncoder().encode(JSON.stringify(fc))), queueDeleted: !("_cbStrips" in world) };
  },
  freeze(world, scene, colliders, fc) {
    q.worldRef = world;
    q.colliderFinal = JSON.parse(JSON.stringify(colliders));
    q.fcFinal = JSON.parse(JSON.stringify(fc));
    q.stripState = q.strips.map(({ mesh: m, name, kind }) => {
      if (!m.parent) return { name, kind, removed: true };
      m.geometry.computeBoundingBox();
      const B = m.geometry.boundingBox, co = Math.cos(m.rotation.y), si = Math.sin(m.rotation.y), polys = [], near = [];
      world.rbGrid.near(m.position.x, m.position.z, Math.hypot(B.max.x - B.min.x, B.max.z - B.min.z) / 2 + 2, (b) => {
        const P2 = polygon(world.rbData, b).map(([x, z]) => {
          x -= m.position.x;
          z -= m.position.z;
          return [x * co - z * si, x * si + z * co];
        });
        polys.push(P2);
        near.push(b);
      });
      const P = m.geometry.attributes.position.array, N = m.geometry.attributes.normal?.array, I = m.geometry.index.array, top = [];
      for (let i = 0; i < I.length; i += 3) {
        const ii = I[i];
        if (N && N[ii * 3 + 1] > 0.5) {
          const xs = [I[i], I[i + 1], I[i + 2]].map((j) => P[j * 3]);
          top.push([Math.min(...xs), Math.max(...xs)]);
        }
      }
      const spans = mergeSpans(top), half = kind === "plinth" ? 0.31 : 0.29, intersections = [];
      for (let i = 0; i < polys.length; i++) for (const [a, b] of spans) {
        const keep = remainingSpans(a, b, half, [polys[i]], 0);
        if (keep.length !== 1 || Math.abs(keep[0][0] - a) > 1e-7 || Math.abs(keep[0][1] - b) > 1e-7) intersections.push({ b: near[i], span: [a, b], keep });
      }
      const gateIntersections = [];
      for (const gate of RB_PARCELS.gates.filter((g) => g[4] === 4)) {
        const cg = Math.cos(gate[2]), sg = Math.sin(gate[2]), opening = [[-gate[3] / 2, -0.31], [gate[3] / 2, -0.31], [gate[3] / 2, 0.31], [-gate[3] / 2, 0.31]].map(([x, z]) => {
          const wx = gate[0] + x * cg + z * sg - m.position.x, wz = gate[1] - x * sg + z * cg - m.position.z;
          return [wx * co - wz * si, wx * si + wz * co];
        });
        for (const [a, b] of spans) {
          const keep = remainingSpans(a, b, half, [opening], 0);
          if (keep.length !== 1 || Math.abs(keep[0][0] - a) > 1e-7 || Math.abs(keep[0][1] - b) > 1e-7) gateIntersections.push({ gate: gate.slice(0, 5), span: [a, b], keep });
        }
      }
      return { name, kind, removed: false, position: m.position.toArray(), rot: m.rotation.y, extent: [B.min.x, B.max.x], half, spans, intersections, gateIntersections, triangles: I.length / 3 };
    });
    q.pillars = [];
    scene.traverse((m) => {
      if (!/^cb_wall_.*_pillar$/.test(m.name) || !m.geometry?.attributes.position?.array) return;
      const P = m.geometry.attributes.position.array, hits = /* @__PURE__ */ new Set();
      for (let i = 0; i < P.length; i += 3) {
        const b = world.rbGrid.at(P[i] + m.position.x, P[i + 2] + m.position.z);
        if (b >= 0) hits.add(b);
      }
      q.pillars.push({ name: m.name, rows: [...hits] });
    });
  }
};
q.report = () => {
  const world = q.worldRef, D = world.rbData;
  const hp = globalThis.__hp;
  if (hp) {
    hp._aerialCam = hp.camera;
    if (!document.getElementById("e3c1-hide")) {
      const style = document.createElement("style");
      style.id = "e3c1-hide";
      style.textContent = "#experienceSigns,#coach-overlay,#resident-coach,#map2Guidance{display:none!important}";
      document.head.appendChild(style);
    }
    for (const k of ["x", "y", "z"]) if (!(k in hp.pState)) Object.defineProperty(hp.pState, k, { get: () => hp.pState.pos[k] });
  }
  const hospitals = q.pins.map((p) => {
    const ip = interior(p.P);
    return { way: p.way, b: p.b, dead: D.dead[p.b], floors: D.floors[p.b], centroid: [p.cx, p.cz], centroidAt: world.fabric.at(p.cx, p.cz), interior: ip, edgeDistance: distanceEdge(p.P, ...ip), interiorAt: world.fabric.at(...ip) };
  });
  const wing = q.pins.find((p) => p.way === "1019670905"), pre = q.cellsPre.find((c) => c.name === "toa_yte_ndc"), post = q.cells.find((c) => c.name === "toa_yte_ndc");
  const stand = post && !post.removed ? post : pre;
  const keys = stand.keys, hit = keys.filter((p) => pointIn(wing.P, ...p)).length, E1 = hit / wing.area, neighbours = q.rows.filter((r) => r.b !== wing.b && r.area >= 150 && bbox(r.P)[0] <= bbox(stand.H)[2] && bbox(r.P)[2] >= bbox(stand.H)[0] && bbox(r.P)[1] <= bbox(stand.H)[3] && bbox(r.P)[3] >= bbox(stand.H)[1] && samples(r.P, [{ type: "poly", pts: stand.H }]).fraction >= 0.5).map((r) => ({ b: r.b, cx: r.cx, cz: r.cz, area: r.area }));
  const span = angularSpan([-1007.4, 367.3], wing.P), centre = [stand.cx, stand.cz], heading = bearing([-1007.4, 367.3], centre), E2 = !neighbours.length && span.contains(heading);
  const registered = samples(wing.P, q.claims.filter((c) => c.name === "toa_yte_ndc")), preSample = samples(wing.P, pre.shapes);
  return { hospitals, surfaces: q.surfaces, decision: { E1, E2, hit, solidCells: keys.length, wingArea: wing.area, shift: stand.shift, heading, span: { lo: span.lo, hi: span.hi, width: span.width }, neighbours, chosen: decision(E1, E2), registered, preSample, preVerdict: pre.shapes.some((c) => shapeHas(c, wing.cx, wing.cz)) || preSample.fraction > 0.2, registeredVerdict: registered.fraction > 0.2 || q.claims.some((c) => c.name === "toa_yte_ndc" && shapeHas(c, wing.cx, wing.cz)) }, strips: q.stripState, pillars: q.pillars, stripProof: q.stripProof, cellsPre: q.cellsPre, cells: q.cells, targetChildren: q.targetChildren, colliders: q.colliderFinal, fc: q.fcFinal, claims905: q.rows[wing.b].claims.map((c) => ({ ...c, shape: q.claims.find((s) => s.id === c.id) })), overlap905: q.rows[wing.b].overlap, meshes: q.meshes, sink: { removed: world.cellSink.removed, pinned: world.cellSink.pinned || [], buildings: world.cellSink.buildings, keptBuildings: world.cellSink.keptBuildings, colliders: world.cellSink.colliders, featuredClear: world.cellSink.featuredClear, shopsCount: world.cellSink.shops.length, clear: world.cellSink.clear } };
};
let rendererWrapped = false, renderSamples = [], shadowSamples = [], savedAutoReset = true;
probe.frameBegin = (renderer) => {
  if (!rendererWrapped) {
    rendererWrapped = true;
    const render = renderer.render.bind(renderer), shadow = renderer.shadowMap.render.bind(renderer.shadowMap);
    const snap = () => ({ ...renderer.info.render });
    const delta = (a, b) => ({ calls: b.calls - a.calls, triangles: b.triangles - a.triangles });
    renderer.shadowMap.render = (...args) => {
      const a = snap(), r = shadow(...args);
      shadowSamples.push(delta(a, snap()));
      return r;
    };
    renderer.render = (...args) => {
      const a = snap(), s0 = shadowSamples.length, r = render(...args);
      renderSamples.push({ scene: args[0], ...delta(a, snap()), shadow: shadowSamples.slice(s0).reduce((s, v) => ({ calls: s.calls + v.calls, triangles: s.triangles + v.triangles }), { calls: 0, triangles: 0 }) });
      return r;
    };
  }
  savedAutoReset = renderer.info.autoReset;
  renderer.info.autoReset = false;
  renderer.info.reset();
  renderSamples = [];
  shadowSamples = [];
};
probe.frameEnd = (renderer, scene) => {
  const main = renderSamples.filter((s) => s.scene === scene).reduce((a, s) => ({ calls: a.calls + s.calls - s.shadow.calls, triangles: a.triangles + s.triangles - s.shadow.triangles }), { calls: 0, triangles: 0 });
  q.pipeline.push({ frame: renderer.info.render.frame, main, full: { calls: renderer.info.render.calls, triangles: renderer.info.render.triangles }, programs: renderer.info.programs.length });
  if (q.pipeline.length > 20) q.pipeline.shift();
  renderer.info.autoReset = savedAutoReset;
};
export {
  probe
};
