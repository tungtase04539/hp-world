// D9 §7.2. Dimensions are metres; unmeasured details are design estimates.
// The module stays inert until M2 supplies this target to makeCtx explicitly.
import { balustrade, hipRoof, windowUnit, COL } from './kit.js';

export const DIMS = Object.freeze({
  pos: Object.freeze([11589, 18790]), // osm_geometry: D9 way/693082808 reference position.
  polygon: Object.freeze([
    Object.freeze([11581, 18777]), // osm_geometry: way/693082808, verbatim D9 polygon.
    Object.freeze([11591, 18775]), // osm_geometry: way/693082808.
    Object.freeze([11595, 18777]), // osm_geometry: way/693082808.
    Object.freeze([11599, 18800]), // osm_geometry: way/693082808.
    Object.freeze([11596, 18803]), // osm_geometry: way/693082808.
    Object.freeze([11585, 18805]), // osm_geometry: way/693082808.
    Object.freeze([11581, 18802]), // osm_geometry: way/693082808.
    Object.freeze([11578, 18780]), // osm_geometry: way/693082808.
    Object.freeze([11581, 18777]), // osm_geometry: closed way/693082808.
  ]),
  footprint: Object.freeze([28.8, 17.6]), // osm_geometry: rounded D9 OBB, polygon governs construction.
  basement: 1.5, // D9 §7.2: raised basement.
  storeys: Object.freeze([4.2, 3.8]), // D9 §7.2: ground and upper storey heights.
  eave: 0.8, // D9 §7.2: roof overhang.
  hipDeg: 30, // D9 §7.2: hip roof pitch, degrees.
  chimneys: 2, // D9 §7.2.
  arches: 5, // D9 §7.2: arches on each of the two storeys.
  terrace: Object.freeze([34, 26]), // D9 §7.2: terrace long side and depth.
  balustrade: 0.95, // D9 §7.2: terrace guard height above its paving.
  stairWidth: 6.0, // D9 §7.2: east stair width.
  centralBay: 11.0, // design-M2L2 estimate: five bays at 2.2 m, not a surveyed dimension.
  archPitch: 2.2, // design-M2L2 estimate: five equal loggia bays.
  bayProjection: 1.2, // design-M2L2 estimate: central screen ahead of the wings.
  loggiaDepth: 2.4, // design-M2L2 estimate: open gallery behind the screen.
  archClear: 1.6, // design-M2L2 estimate: clear opening width.
  windowWidth: 1.1, // design-M2L2 estimate: wing window opening.
  windowHeights: Object.freeze([2.3, 2.0]), // design-M2L2 estimates: ground and upper windows.
  windowPitch: 3.0, // design-M2L2 estimate: approximate wing window spacing.
  terraceEast: 3.0, // design-M2L2 estimate: terrace centre east of the exact polygon OBB centre.
  driveWidth: 4.0, // design-M2L2 estimate: curved approach, high tiers only.
  legacyCircle: Object.freeze([11562, 18780, 17]), // legacy: EXTRAS.baodai and world.js collider radius.
  colours: Object.freeze({
    wall: 0xe0c890, // D9 §7.2: ds.villa_wall.
    trim: 0xe4ded0, // D9 §7.2: ds.villa_trim.
    shutter: 0x3e6b4a, // D9 §7.2: ds.shutter_green.
    roof: 0xa0583a, // D9 §7.2 / XD1 roof.clay_tile albedo_srgb.typ.
  }),
});

export const lmTarget = Object.freeze({
  key: 'baodai', title: 'baodai', site: DIMS.polygon,
  legacy: Object.freeze({
    circles: Object.freeze([DIMS.legacyCircle]),
    groups: o => !!o.isGroup && Math.hypot(o.position.x - DIMS.legacyCircle[0],
      o.position.z - DIMS.legacyCircle[1]) < 0.05,
  }),
});
export const lmBudget = Object.freeze({ 3: 45000, 1: 16000, calls: 6 }); // D9 §7.2.

// Sutherland-Hodgman clipping keeps the bevelled OSM corners, including the back wall.
function clip(P, axis, edge, keepLess) {
  const result = [];
  for (let i = 0; i < P.length; i++) {
    const a = P[i], b = P[(i + 1) % P.length];
    const ai = keepLess ? a[axis] <= edge : a[axis] >= edge;
    const bi = keepLess ? b[axis] <= edge : b[axis] >= edge;
    if (ai) result.push(a);
    if (ai !== bi) {
      const t = (edge - a[axis]) / (b[axis] - a[axis]);
      result.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
    }
  }
  return result;
}

function rail(B, path, y, detailed) {
  const { trim } = DIMS.colours;
  if (detailed) {
    balustrade(B, path, y, { h: DIMS.balustrade, pitch: 0.34, postEvery: 3.0, color: trim, geom: true });
  } else {
    B.mat('stucco').color(trim);
    for (let i = 1; i < path.length; i++) {
      const a = path[i - 1], b = path[i], length = Math.hypot(b[0] - a[0], b[1] - a[1]);
      B.box((a[0] + b[0]) / 2, y + DIMS.balustrade / 2, (a[1] + b[1]) / 2,
        length, DIMS.balustrade, 0.22, { ry: Math.atan2(a[1] - b[1], b[0] - a[0]), skip: ['bottom'] });
      B.box((a[0] + b[0]) / 2, y + DIMS.balustrade - 0.055, (a[1] + b[1]) / 2,
        length + 0.04, 0.11, 0.28, { ry: Math.atan2(a[1] - b[1], b[0] - a[0]), skip: ['bottom'] });
    }
  }
}

// Mask kit wash at flush time, once per build, before any renderer sees the meshes.
// Six overlapping warm pools face east; kit's shared night uniform handles time.
function eastWash(B, k) {
  const flush = B.flush;
  const F = { ...k.F }, c = Math.cos(F.th), s = Math.sin(F.th);
  B.flush = function (scene, name) {
    const result = flush.call(this, scene, name);
    for (const mesh of result.meshes) {
      const p = mesh.geometry.getAttribute('position'), n = mesh.geometry.getAttribute('normal');
      const e = mesh.geometry.getAttribute('lmNight');
      for (let i = 0; i < p.count; i++) {
        const x = (p.getX(i) - F.ox) * c - (p.getZ(i) - F.oz) * s;
        let pool = 0;
        for (let lamp = 0; lamp < 6; lamp++) pool = Math.max(pool, Math.exp(-(((x - (lamp - 2.5) * 4.4) / 3.8) ** 2)));
        const facing = n.getX(i) * s + n.getZ(i) * c;
        e.setY(i, facing > 0.6 ? e.getY(i) * pool : 0);
      }
      e.needsUpdate = true;
    }
    return result;
  };
}

function build(k) {
  const initial = k.frameOBB({ long: true, face: [1, 0] });
  const ground = DIMS.polygon.map(p => k.ground(...p)).concat(k.ground(initial.ox, initial.oz));
  const groundMin = Math.min(...ground), groundMax = Math.max(...ground), yG = groundMax;
  k.frame(initial.ox, initial.oz, initial.th, yG);
  const B = k.builder({ night: { wash: 0.32, height: 11 } });
  eastWash(B, k);
  const detailed = k.tier >= 2, { wall, trim, shutter, roof } = DIMS.colours;
  const P = k.polyLocal(DIMS.polygon).slice(0, -1), front = Math.max(...P.map(p => p[1]));
  const x0 = Math.min(...P.map(p => p[0])), x1 = Math.max(...P.map(p => p[0]));
  const back = Math.min(...P.map(p => p[1])), wingFront = front - DIMS.bayProjection;
  const galleryBack = front - DIMS.loggiaDepth, halfBay = DIMS.centralBay / 2;
  const floorY = DIMS.basement, upperY = floorY + DIMS.storeys[0];
  const eave = upperY + DIMS.storeys[1], facadeDir = [Math.sin(k.F.th), Math.cos(k.F.th)];

  // The terrace top is the ground-floor datum, never the clamped context baseAt.
  const tc = k.toLocal(k.F.ox + DIMS.terraceEast, k.F.oz);
  const tx0 = tc[0] - DIMS.terrace[0] / 2, tx1 = tc[0] + DIMS.terrace[0] / 2;
  const tz0 = tc[1] - DIMS.terrace[1] / 2, tz1 = tc[1] + DIMS.terrace[1] / 2;
  const terraceLocal = [[tx0, tz0], [tx1, tz0], [tx1, tz1], [tx0, tz1]];
  const terraceRing = terraceLocal.map(p => k.toWorld(...p)), edgeGround = [];
  for (let i = 0; i < terraceLocal.length; i++) {
    const a = terraceLocal[i], b = terraceLocal[(i + 1) % terraceLocal.length];
    const samples = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.5);
    for (let j = 0; j <= samples; j++) edgeGround.push(k.ground(...k.toWorld(
      a[0] + (b[0] - a[0]) * j / samples, a[1] + (b[1] - a[1]) * j / samples)));
  }
  const skirtBottom = Math.min(...edgeGround) - 0.5;
  B.mat('stone').color(COL.stone).prism(terraceLocal, skirtBottom - yG, floorY);
  // Separate paving lip and plinth are offset from the terrace surface.
  B.mat('stucco').color(wall).prism(P, 0, floorY, { top: false });
  B.color(trim).sweep(P, [[0.01, 0], [0.1, 0], [0.1, 0.16], [0.01, 0.19]], { y: floorY + 0.03, closed: true });

  const wings = clip(P, 1, wingFront, true);
  const plans = [clip(wings, 0, -halfBay, true),
    clip(clip(clip(P, 0, -halfBay, false), 0, halfBay, true), 1, galleryBack, true),
    clip(wings, 0, halfBay, false)];

  function windowWall(a, b, width = DIMS.windowWidth, count = null, gallery = false) {
    B.push(); const L = B.onWall(a, b);
    // Keep the estimated pitch fixed, with room for both open shutter leaves.
    const n = count ?? Math.max(1, Math.min(Math.round(L / DIMS.windowPitch), Math.floor((L - 2.5) / DIMS.windowPitch) + 1));
    const windowPitch = gallery ? L / n : DIMS.windowPitch;
    const holes = [], windows = [];
    for (let f = 0; f < 2; f++) {
      const y = f ? upperY : floorY, h = DIMS.windowHeights[f];
      for (let i = 0; i < n; i++) {
        const u = L / 2 + (i - (n - 1) / 2) * windowPitch - width / 2, v = y + (gallery ? 0.12 : 0.7);
        holes.push({ u0: u, u1: u + width, v0: v, v1: v + h, depth: 0.26 });
        windows.push({ u, v, h, seed: 37 + i + f * 19 + a[0] * 2 + a[1] });
      }
    }
    B.mat('stucco').color(wall).wall(L, floorY, eave, holes, { depth: 0.26 });
    for (const w of windows) windowUnit(B, w.u, w.v, width, w.h, {
      kind: gallery ? 'casement' : 'shutterOpen', frame: 0.12, frameColor: trim, shutterColor: shutter, lintel: true, seed: w.seed,
    });
    // Continuous storey band and cornice stop below the eave, with no coincident faces.
    B.mat('stucco').color(trim).box(L / 2, upperY - 0.1, 0.07, L, 0.2, 0.16, { skip: ['bottom'] });
    B.box(L / 2, eave - 0.22, 0.1, L, 0.2, 0.24, { skip: ['bottom'] });
    B.pop();
  }

  for (const plan of plans) {
    let signed = 0;
    for (let i = 0; i < plan.length; i++) {
      const a = plan[i], b = plan[(i + 1) % plan.length]; signed += a[0] * b[1] - b[0] * a[1];
    }
    for (let i = 0; i < plan.length; i++) {
      const a = plan[i], b = plan[(i + 1) % plan.length];
      // Internal partition faces are invisible; the open loggia gets its own returns.
      if (Math.abs(a[0] - b[0]) < 1e-6 && Math.abs(Math.abs(a[0]) - halfBay) < 1e-6) continue;
      const gallery = Math.abs(a[1] - galleryBack) < 1e-6 && Math.abs(b[1] - galleryBack) < 1e-6;
      windowWall(signed > 0 ? b : a, signed > 0 ? a : b, DIMS.windowWidth, gallery ? 5 : null, gallery);
    }
  }

  // Two genuinely open five-arch screens, with deep reveals and set-back doors.
  B.push().translate(-halfBay, 0, front);
  const openings = [];
  for (let f = 0; f < 2; f++) for (let a = 0; a < DIMS.arches; a++) {
    const bottom = (f ? upperY : floorY) + 0.12;
    const u = (a + 0.5) * DIMS.archPitch - DIMS.archClear / 2;
    openings.push({ u0: u, u1: u + DIMS.archClear, v0: bottom,
      v1: bottom + (f ? 3.05 : 3.4), arch: 'semi', depth: 0.32, cap: false });
  }
  B.mat('stucco').color(wall).wall(DIMS.centralBay, floorY, eave, openings, { depth: 0.32, revealColor: trim });
  // Arch surrounds follow the same polygonal arcs as the actual openings.
  for (const h of openings) {
    B.mat('stucco').color(trim);
    B.box(h.u0 - 0.055, (h.v0 + h.v1 - DIMS.archClear / 2) / 2, 0.04,
      0.11, h.v1 - h.v0 - DIMS.archClear / 2, 0.08);
    B.box(h.u1 + 0.055, (h.v0 + h.v1 - DIMS.archClear / 2) / 2, 0.04,
      0.11, h.v1 - h.v0 - DIMS.archClear / 2, 0.08);
    const n = k.tier >= 3 ? 12 : detailed ? 10 : 6, radius = DIMS.archClear / 2;
    const cx = (h.u0 + h.u1) / 2, spring = h.v1 - radius;
    for (let j = 0; j < n; j++) {
      const t0 = j / n * Math.PI, t1 = (j + 1) / n * Math.PI;
      B.quad([cx + radius * Math.cos(t0), spring + radius * Math.sin(t0), 0.045],
        [cx + (radius + 0.13) * Math.cos(t0), spring + (radius + 0.13) * Math.sin(t0), 0.045],
        [cx + (radius + 0.13) * Math.cos(t1), spring + (radius + 0.13) * Math.sin(t1), 0.045],
        [cx + radius * Math.cos(t1), spring + radius * Math.sin(t1), 0.045]);
    }
    B.box(cx, h.v1 + 0.04, 0.08, 0.22, 0.24, 0.12);
  }
  B.color(trim).box(halfBay, upperY - 0.11, 0.08, DIMS.centralBay + 0.12, 0.22, 0.26, { skip: ['bottom'] });
  B.box(halfBay, eave - 0.15, 0.1, DIMS.centralBay + 0.16, 0.2, 0.3, { skip: ['bottom'] });
  B.pop();
  for (const y of [floorY + 0.025, upperY + 0.025]) {
    B.mat('stone').color(COL.stone).box(0, y - 0.07, (front + galleryBack) / 2, DIMS.centralBay, 0.14, DIMS.loggiaDepth);
  }
  B.mat('stucco').color(wall);
  for (const sign of [-1, 1]) B.box(sign * (halfBay - 0.13), (floorY + eave) / 2,
    (front + galleryBack) / 2, 0.26, eave - floorY, DIMS.loggiaDepth, { skip: ['top', 'bottom'] });
  for (let i = 0; i < DIMS.arches; i++) rail(B,
    [[(i - 2) * DIMS.archPitch - 0.78, front - 0.12], [(i - 2) * DIMS.archPitch + 0.78, front - 0.12]], upperY + 0.025, detailed);

  const pitch = DIMS.hipDeg * Math.PI / 180;
  const mainRoof = hipRoof(B, x0, back, x1, wingFront, eave, {
    pitch, over: DIMS.eave, color: roof, fasciaColor: trim, soffitColor: trim,
  });
  hipRoof(B, -halfBay, galleryBack, halfBay, front, eave, {
    pitch, over: DIMS.eave, color: roof, fasciaColor: trim, soffitColor: trim,
  });
  // Small dentils/modillions remain in the existing stucco band.
  let modillions = 0;
  if (detailed) {
    B.mat('stucco').color(trim);
    for (let x = x0 + 0.45; x < x1 - 0.2; x += 0.7) for (const z of [back - 0.34, wingFront + 0.34]) {
      B.box(x, eave - 0.38, z, 0.17, 0.24, 0.48, { skip: ['top'] }); modillions++;
    }
    for (let x = -halfBay + 0.3; x < halfBay; x += 0.7) {
      B.box(x, eave - 0.38, front + 0.34, 0.17, 0.24, 0.48, { skip: ['top'] }); modillions++;
    }
  }
  const ridge = eave + mainRoof.rise;
  for (let i = 0; i < DIMS.chimneys; i++) {
    const x = (i ? 1 : -1) * 7.3, z = (back + wingFront) / 2 - 1.3;
    const roofAt = ridge - 1.3 * Math.tan(pitch);
    B.mat('stucco').color(trim).box(x, roofAt + 0.65, z, 0.85, 1.7, 0.7, { skip: ['bottom'] });
    B.mat('flat').color(COL.tileBrown).box(x, roofAt + 1.48, z, 1.05, 0.16, 0.9);
    B.color(0x332d28).box(x, roofAt + 1.57, z, 0.53, 0.025, 0.4, { skip: ['bottom'] });
  }

  rail(B, [[DIMS.stairWidth / 2, tz1], [tx1, tz1], [tx1, tz0], [tx0, tz0], [tx0, tz1], [-DIMS.stairWidth / 2, tz1]], floorY, detailed);
  // Adapt the stair to the supplied hill instead of assuming LAND_H or a level site.
  let run = 3.2;
  for (let i = 0; i < 8; i++) {
    const footGround = k.ground(...k.toWorld(0, tz1 + run));
    run = Math.max(2, Math.min(7, Math.ceil((yG + floorY - footGround - 0.06) / 0.17) * 0.29));
  }
  const farGround = k.ground(...k.toWorld(0, tz1 + run));
  const drop = Math.max(0.1, yG + floorY - farGround - 0.06);
  const nSteps = Math.max(2, Math.ceil(drop / 0.17) + 1), tread = run / nSteps, rise = drop / (nSteps - 1);
  B.mat('stone').color(COL.stone);
  for (let i = 0; i < nSteps; i++) {
    const zn = tz1 + i * tread, zf = zn + tread, top = floorY - i * rise;
    const base = Math.min(...[-DIMS.stairWidth / 2, DIMS.stairWidth / 2].flatMap(x => [zn, zf].map(z => k.ground(...k.toWorld(x, z))))) - yG - 0.3;
    B.box2(-DIMS.stairWidth / 2, base, zn, DIMS.stairWidth / 2, top, zf, { skip: ['bottom'] });
  }
  const footXZ = k.toWorld(0, tz1 + run - tread / 2), foot = [footXZ[0], yG + floorY - drop, footXZ[1]];

  if (detailed) {
    // A quadratic approach outside the north-west retaining wall; every edge hugs terrain.
    const path = [], segments = k.tier >= 3 ? 28 : 20;
    for (let j = 0; j <= segments; j++) {
      const t = j / segments, a = 1 - t;
      path.push([a * a * -21 + 2 * a * t * -24 + t * t * -6,
        a * a * 12 + 2 * a * t * -15 + t * t * -16.2]);
    }
    B.mat('stone').color(0x888173);
    const sides = path.map((p, j) => {
      const a = path[Math.max(0, j - 1)], b = path[Math.min(path.length - 1, j + 1)];
      const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const nx = -(b[1] - a[1]) / L * DIMS.driveWidth / 2, nz = (b[0] - a[0]) / L * DIMS.driveWidth / 2;
      return [[p[0] + nx, p[1] + nz], [p[0] - nx, p[1] - nz]];
    });
    for (let j = 1; j < path.length; j++) {
      const p = [sides[j - 1][0], sides[j][0], sides[j][1], sides[j - 1][1]];
      const q = p.map(([x, z]) => [x, k.ground(...k.toWorld(x, z)) - yG + 0.045, z]);
      B.poly([q[0], q[1], q[2]]); B.poly([q[0], q[2], q[3]]);
    }
  }

  // Six physical uplight housings, four terrace globes on high tiers; no scene lights.
  for (let i = 0; i < 6; i++) {
    const x = (i - 2.5) * 4.4;
    B.mat('flat').color(COL.ironBlack).box(x, floorY + 0.06, front + 0.65, 0.24, 0.12, 0.24);
    B.color(0xffe0ad).light(0.35).box(x, floorY + 0.124, front + 0.65, 0.15, 0.02, 0.15, { skip: ['bottom'] });
    B.light(0);
  }
  if (detailed) for (const [x, z] of [[tx0 + 0.4, tz0 + 0.4], [tx1 - 0.4, tz0 + 0.4], [tx0 + 0.4, tz1 - 0.4], [tx1 - 0.4, tz1 - 0.4]]) {
    B.mat('flat').color(COL.ironGreen).cyl(x, z, floorY, floorY + 1.38, 0.045, 0.045, 6, { cap: true });
    B.color(0xffe6c0).light(0.8).lathe(x, z,
      [[0.05, floorY + 1.35], [0.19, floorY + 1.4], [0.25, floorY + 1.56], [0.19, floorY + 1.73], [0.001, floorY + 1.79]],
      k.tier >= 3 ? 12 : 8, { smooth: true, cap: true });
    B.light(0);
  }
  B.clean();
  const buildingRing = k.solid(k.polyLocal(DIMS.polygon), ridge);
  k.solid(terraceLocal, DIMS.basement);
  return {
    facadeDir, y0: yG, groundMin, groundMax,
    terrace: { top: yG + floorY, skirtBottom, ring: terraceRing,
      stair: { width: DIMS.stairWidth, foot, steps: nSteps, rise, tread } },
    loggia: { floors: DIMS.storeys.length, arches: DIMS.arches, frontZ: front },
    eaveY: yG + eave, ridgeY: yG + ridge, buildingRing,
    features: { modillions, balusters: detailed, drive: detailed, globes: detailed ? 4 : 0 },
  };
}

export default { lmTarget, lmBudget, build };
