await import('../../../net/register.mjs');

import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import fs from 'node:fs';

const tier = +process.env.HP_TIER;
const ownURL = new URL('../../../../js/lm/ds_baodai.js', import.meta.url);
const mod = await import(ownURL).catch(error => {
  if (error.code === 'ERR_MODULE_NOT_FOUND' && error.url === ownURL.href) return {};
  throw error;
});
if (!mod.default) {
  console.log('M2L2_RESULT ' + JSON.stringify({ tier, built: false }));
} else {
  const THREE = await import('three');
  const { makeCtx } = await import('../../../../js/lm/index.js');
  const { initKit } = await import('../../../../js/lm/kit.js');
  const { TIER } = await import('../../../../js/device.js');
  const { groundHeightNoDeck } = await import('../../../../js/terrain.js');
  const { DIMS, lmTarget } = mod;
  assert.equal(TIER, tier);
  const distance = (p, ring) => {
    let inside = false, d = Infinity;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const a = ring[j], b = ring[i], dx = b[0] - a[0], dz = b[1] - a[1];
      if ((a[1] > p[1]) !== (b[1] > p[1]) && p[0] < dx * (p[1] - a[1]) / (dz || 1) + a[0]) inside = !inside;
      const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / (dx * dx + dz * dz || 1)));
      d = Math.min(d, Math.hypot(p[0] - a[0] - dx * t, p[1] - a[1] - dz * t));
    }
    return inside ? 0 : d;
  };
  function build(ground) {
    const world = { lmMasses: [], facadeMats: [], roadNet: null }; initKit(world);
    const c = makeCtx('baodai', lmTarget, { world, LAND_H: 2, groundHeightNoDeck: ground }, null);
    const info = mod.default.build(c.k);
    const hash = createHash('sha256');
    let tris = 0, calls = 0, nan = 0, badNormals = 0, outsideMargin = 0;
    const pitches = [], glassUV = [], wingWindows = [];
    for (const B of c.pend.builders) for (const [key, b] of B.bufs) {
      if (!b.i.length) continue;
      calls++; tris += b.i.length / 3;
      hash.update(key);
      for (const key of ['p', 'n', 'c', 'u', 'i', 'e']) {
        hash.update(key); hash.update(JSON.stringify(b[key]));
        if (b[key]) nan += b[key].filter(v => !Number.isFinite(v)).length;
      }
      for (let i = 0; i < b.n.length; i += 3) {
        if (Math.abs(Math.hypot(...b.n.slice(i, i + 3)) - 1) > .001) badNormals++;
        if (distance([b.p[i], b.p[i + 2]], DIMS.polygon) > 15 + 1e-6) outsideMargin++;
        if (b.mk === 'tileFR' && b.n[i + 1] > .1) pitches.push(Math.acos(Math.min(1, b.n[i + 1])) * 180 / Math.PI);
      }
      if (b.mk === 'glass') for (let i = 0; i < b.u.length; i += 12) {
        // A rectangular kit window has two triangles/six vertices. Its minimum
        // u distinguishes the lit atlas half without counting the shared edge.
        glassUV.push(Math.min(...b.u.slice(i, i + 12).filter((_, j) => j % 2 === 0)));
        const vertex = i / 2, local = [];
        for (let j = vertex; j < vertex + 6; j++) {
          const p = c.k.toLocal(b.p[j * 3], b.p[j * 3 + 2]);
          local.push([p[0], b.p[j * 3 + 1] - info.y0, p[1]]);
        }
        const z = local.reduce((sum, p) => sum + p[2] / 6, 0);
        const eastNormal = b.n[vertex * 3] * info.facadeDir[0] + b.n[vertex * 3 + 2] * info.facadeDir[1];
        if (eastNormal > .999 && z > info.loggia.frontZ - 1.8 && z < info.loggia.frontZ - 1.2) {
          const x = (Math.min(...local.map(p => p[0])) + Math.max(...local.map(p => p[0]))) / 2;
          const bottom = Math.min(...local.map(p => p[1])), top = Math.max(...local.map(p => p[1]));
          const floor = bottom > 5 ? 1 : 0;
          assert.ok(Math.abs(Math.max(...local.map(p => p[0])) - Math.min(...local.map(p => p[0])) - 1.1) < .001);
          assert.ok(Math.abs(top - bottom - (floor ? 2 : 2.3)) < .001);
          wingWindows.push({ x, floor, side: Math.sign(x) });
        }
      }
    }
    assert.ok(pitches.length > 0); for (const p of pitches) assert.ok(Math.abs(p - 30) <= 1, 'actual roof pitch ' + p);
    const wingPitches = [];
    for (const floor of [0, 1]) for (const side of [-1, 1]) {
      const windows = wingWindows.filter(w => w.floor === floor && w.side === side).sort((a, b) => a.x - b.x);
      assert.equal(windows.length, 2, 'two real windows per floor on each east wing');
      const pitch = windows[1].x - windows[0].x;
      assert.ok(pitch >= 2.7 && pitch <= 3.3, 'actual wing window pitch about 3 m: ' + pitch);
      wingPitches.push(pitch);
    }
    assert.ok(Math.abs(info.eaveY - info.y0 - 9.5) <= .1);
    assert.ok(info.ridgeY > info.eaveY);
    assert.equal(info.loggia.floors, 2); assert.equal(info.loggia.arches, 5);
    assert.equal(c.pend.solids.length, 2); assert.equal(c.pend.plants.length, 0);
    assert.deepEqual(c.pend.solids[0].ring, info.buildingRing);
    assert.ok(Math.abs(c.pend.solids[0].h - (info.ridgeY - info.y0)) < 1e-6);
    assert.equal(c.pend.solids[1].h, 1.5);
    for (const p of info.buildingRing) assert.ok(distance(p, DIMS.polygon) <= .5);
    const ringCentre = info.buildingRing.slice(0, -1).reduce((s, p, _, all) => s.map((v, i) => v + p[i] / all.length), [0, 0]);
    assert.ok(Math.hypot(...ringCentre.map((v, i) => v - DIMS.pos[i])) <= 1);
    const local = info.terrace.ring.map(p => c.k.toLocal(...p));
    assert.ok(Math.abs(Math.max(...local.map(p => p[0])) - Math.min(...local.map(p => p[0])) - 34) <= .3);
    assert.ok(Math.abs(Math.max(...local.map(p => p[1])) - Math.min(...local.map(p => p[1])) - 26) <= .3);
    const tc = info.terrace.ring.reduce((s, p) => s.map((v, i) => v + p[i] / 4), [0, 0]);
    assert.ok(Math.abs(tc[0] - c.k.F.ox - 3) < .01 && Math.abs(tc[1] - c.k.F.oz) < .01);
    assert.ok(Math.abs(info.terrace.top - info.y0 - 1.5) < 1e-6);
    const grounds = DIMS.polygon.map(p => ground(...p)).concat(ground(c.k.F.ox, c.k.F.oz));
    assert.ok(Math.abs(info.y0 - Math.max(...grounds)) < 1e-6, 'maximum polygon + OBB-centre ground datum');
    assert.ok(Math.abs(info.groundMin - Math.min(...grounds)) < 1e-6);
    assert.ok(Math.abs(info.groundMax - Math.max(...grounds)) < 1e-6);
    const edgeSamples = [];
    for (let i = 0; i < 4; i++) for (let s = 0; s <= 40; s++) {
      const a = info.terrace.ring[i], b = info.terrace.ring[(i + 1) % 4];
      edgeSamples.push(ground(a[0] + (b[0] - a[0]) * s / 40, a[1] + (b[1] - a[1]) * s / 40));
    }
    assert.ok(info.terrace.skirtBottom <= Math.min(...edgeSamples) - .3, 'skirt embeds into minimum edge terrain');
    for (let x = Math.min(...local.map(p => p[0])); x <= Math.max(...local.map(p => p[0])); x += 2) {
      for (let z = Math.min(...local.map(p => p[1])); z <= Math.max(...local.map(p => p[1])); z += 2) {
        assert.ok(ground(...c.k.toWorld(x, z)) <= info.terrace.top - .05, 'no terrain protrudes through the terrace');
      }
    }
    const group = new THREE.Group();
    for (const B of c.pend.builders) B.flush(group, 'm2l2_probe');
    group.updateMatrixWorld(true);
    // Inspect the actual central screen: each ray must pass it and hit the back wall.
    const F = info.facadeDir, frontZ = info.loggia.frontZ;
    let archesChecked = 0;
    for (let floor = 0; floor < 2; floor++) for (let arch = 0; arch < 5; arch++) {
      const x = (arch - 2) * 2.2, y = info.y0 + 1.5 + (floor ? 4.2 : 0) + 1.7;
      function cast(u, height) {
        const p = c.k.toWorld(u, frontZ + .5);
        return new THREE.Raycaster(new THREE.Vector3(p[0], height, p[1]), new THREE.Vector3(-F[0], 0, -F[1])).intersectObject(group, true)[0];
      }
      for (const dx of [-.65, 0, .65]) {
        const hit = cast(x + dx, y);
        assert.ok(hit && hit.distance > 2, 'open arcade ' + floor + ':' + arch + ' distance ' + hit?.distance);
      }
      const bottom = info.y0 + 1.5 + (floor ? 4.2 : 0) + .12;
      const crown = bottom + (floor ? 3.05 : 3.4);
      assert.ok(cast(x, crown - .2).distance > 2, 'open arch crown');
      assert.ok(cast(x + .72, crown - .15).distance < .6, 'curved arch shoulder is solid');
      if (arch < 4) assert.ok(cast(x + 1.1, y).distance < .6, 'pier between neighbouring arches is solid');
      archesChecked++;
    }
    const fromTop = (x, z, predicate) => {
      const p = c.k.toWorld(x, z);
      const ray = new THREE.Raycaster(new THREE.Vector3(p[0], info.ridgeY + 10, p[1]), new THREE.Vector3(0, -1, 0));
      return ray.intersectObject(group, true).find(predicate)?.point.y;
    };
    const railY = fromTop(local[0][0], (local[0][1] + local[3][1]) / 2, h => /stucco/.test(h.object.name));
    assert.ok(Math.abs(railY - info.terrace.top - .95) < .05, 'actual balustrade height ' + railY);
    const foot = info.terrace.stair.foot;
    assert.equal(info.terrace.stair.width, 6);
    assert.ok(Math.abs(foot[1] - ground(foot[0], foot[2])) <= .3, 'stair foot meets ground');
    const sf = c.k.toLocal(foot[0], foot[2]);
    const footY = fromTop(sf[0], sf[1], h => /stone/.test(h.object.name));
    assert.ok(Math.abs(footY - ground(foot[0], foot[2])) <= .3, 'actual last tread meets ground');
    const localFoot = c.k.toLocal(foot[0], foot[2]);
    assert.ok(Math.abs(localFoot[0]) < .01, 'stair on local east facade axis');
    const emits = group.children.flatMap(m => Array.from(m.geometry.getAttribute('lmNight').array));
    assert.ok(emits.some((v, i) => i % 3 === 0 && v > 0), 'uplight/globe masks exist');
    let eastWash = 0, otherWash = 0;
    for (const mesh of group.children) {
      const n = mesh.geometry.getAttribute('normal'), e = mesh.geometry.getAttribute('lmNight');
      for (let i = 0; i < n.count; i++) if (e.getY(i) > 0) {
        if (n.getX(i) * F[0] + n.getZ(i) * F[1] > .6) eastWash++; else otherWash++;
      }
    }
    assert.ok(eastWash > 0); assert.equal(otherWash, 0, 'facade wash only points east');
    let lit = 0, dark = 0;
    for (const u of glassUV) { if (u === 0) lit++; else dark++; }
    for (const m of group.children) m.geometry.dispose();
    return { tier, built: true, tris, calls, nan, badNormals, outsideMargin, sha: hash.digest('hex'), solids: c.pend.solids.length,
      plants: c.pend.plants.length, archesChecked, wingPitches, glassLitFraction: lit / (lit + dark), features: info.features,
      groundFit: { yG: info.y0, groundMin: info.groundMin, groundMax: info.groundMax, terraceTop: info.terrace.top,
        skirtBottom: info.terrace.skirtBottom, terraceEdgeMin: Math.min(...edgeSamples), stairFoot: foot }, info };
  }
  const a = build(groundHeightNoDeck), b = build(groundHeightNoDeck);
  const fits = [a.groundFit];
  for (const ground of [() => 14, (x, _z) => 14 + (x - DIMS.pos[0]) / 8, (_x, z) => 14 + (z - DIMS.pos[1]) / 8]) fits.push(build(ground).groundFit);
  const result = { ...a, repeatSHA: b.sha, groundFits: fits };
  if (process.env.M2L2_PROBE_OUT) fs.writeFileSync(process.env.M2L2_PROBE_OUT, JSON.stringify(result, null, 2) + '\n');
  console.log('M2L2_RESULT ' + JSON.stringify(result));
}
