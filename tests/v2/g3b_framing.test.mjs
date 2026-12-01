import test from 'node:test';
import assert from 'node:assert/strict';
import { Box3, Vector3, PerspectiveCamera } from '../../lib/three.module.js';
import { workRect, fitCamera, projectBox, boundsInside } from '../../tools/qa/g3b_framing.mjs';

const r = (x, y, width, height, name) => ({ x, y, width, height, name });
const box = new Box3(new Vector3(-.62, 0, -2.2), new Vector3(.62, 3.2, 1.4));
const dir = { x: 4.5 * .65, y: 2.6, z: 4.5 };
const canvas = { left: -1, right: 1, bottom: -1, top: 1 };
const synthetic = (w, h) => [
  r(0, h - 45, w, 45, 'hint'), r(0, 0, w, 40, 'gauges'),
  r(0, 45, 40, h - 100, 'rail'), r(w - 44, 45, 44, h - 100, 'actions'),
  r(w / 2 - 35, 48, 70, 20, 'ghost')
];

for (const [w, h] of [[390, 844], [844, 390], [1280, 720]]) {
  test(`G3b workRect ${w}x${h}: all edges, interior ghost, NDC and order`, () => {
    const overlays = synthetic(w, h), work = workRect(r(0, 0, w, h), overlays);
    assert.equal(work.valid, true);
    assert.deepEqual(work.px, { x: 40, y: 68, left: 40, top: 68, right: w - 44, bottom: h - 45, width: w - 84, height: h - 113 });
    assert.deepEqual(work.ndc, { left: 80 / w - 1, right: 2 * (w - 44) / w - 1, top: 1 - 136 / h, bottom: 1 - 2 * (h - 45) / h });
    assert.equal(work.overlays.find(o => o.name === 'ghost').edge, 'top');
    assert.deepEqual(workRect(r(0, 0, w, h), [...overlays].reverse()).px, work.px);
    for (const o of overlays) assert.ok(Math.min(work.px.right, o.x + o.width) <= Math.max(work.px.left, o.x) ||
      Math.min(work.px.bottom, o.y + o.height) <= Math.max(work.px.top, o.y), o.name);
  });
}

test('G3b workRect clips partial overlays, ignores exterior/zero areas and retains canvas offset', () => {
  const work = workRect(r(12, 86, 820, 248), [r(0, 100, 104, 150, 'rail'), r(12, 320, 820, 30, 'hint'), r(-20, -20, 5, 5), r(20, 90, 0, 2)]);
  assert.equal(work.px.left, 104); assert.equal(work.px.bottom, 320);
  assert.equal(work.overlays.length, 2);
  assert.equal(work.ndc.left, 2 * 92 / 820 - 1); assert.equal(work.ndc.bottom, 1 - 2 * 234 / 248);
  assert.equal(workRect(r(0, 0, 100, 100), [r(0, 0, 100, 100)]).valid, false);
});

test('G3b workRect excludes controls already below the hint before fitting interior status plates', () => {
  const overlays = [r(0, 500, 366, 32, 'hint'), r(187, 0, 179, 210, 'gauges'), r(0, 0, 179, 180, 'manifest'),
    r(60, 340, 246, 50, 'ghost'), r(133, 310, 100, 20, 'step'), r(0, 600, 88, 88, 'stick'),
    r(96, 540, 214, 156, 'actions'), r(96, 540, 100, 64, 'lift'), r(318, 600, 48, 96, 'fork')];
  const work = workRect(r(0, 0, 366, 696), overlays);
  assert.equal(work.valid, true);
  assert.ok(work.px.width > 300 && work.px.height >= 100);
  assert.deepEqual(workRect(r(0, 0, 366, 696), [...overlays].reverse()).px, work.px);
  assert.equal(fitCamera({ box, dir, fovV: 50, aspect: 366 / 696, work }).ok, true);
});

test('G3b workRect recognises a landscape action rail spanning the remaining height', () => {
  const work = workRect(r(0, 0, 820, 242), [r(0, 0, 92, 170, 'manifest'), r(98, 0, 722, 36, 'gauges'),
    r(98, 42, 80, 24, 'step'), r(184, 42, 200, 24, 'ghost'), r(558, 78, 224, 164, 'actions'),
    r(788, 146, 32, 96, 'fork'), r(98, 228, 454, 14, 'hint'), r(0, 178, 64, 64, 'stick')]);
  assert.equal(work.valid, true);
  assert.equal(work.overlays.find(o => o.name === 'actions').edge, 'right');
  assert.ok(work.px.height >= 150);
  assert.equal(fitCamera({ box, dir, fovV: 50, aspect: 820 / 242, work }).ok, true);
});

test('G3b landscape side actions use the nearest NDC edge despite a smaller bottom gap', () => {
  const work = workRect(r(0, 0, 820, 241), [r(0, 0, 92, 169, 'manifest'), r(98, 0, 722, 36, 'gauges'),
    r(98, 42, 63.21875, 24, 'step'), r(546, 92, 224, 149, 'actions'),
    r(776, 145, 44, 96, 'fork'), r(98, 220, 442, 21, 'hint'), r(0, 177, 64, 64, 'stick')]);
  assert.equal(work.valid, true);
  assert.equal(work.overlays.find(o => o.name === 'actions').edge, 'right');
  assert.ok(work.px.height > 150);
});

// Include the CSS stage slots as well as whole-viewport aspects; measured slots
// from the browser run are documented alongside these cases in FIX1_REPORT.
for (const [w, h] of [[390, 844], [844, 390], [1280, 720], [366, 695], [820, 241], [1256, 571]]) {
  for (const place of [false, true]) {
    test(`G3b fitCamera ${w}x${h} ${place ? 'place' : 'follow'} respects HUD and margin`, () => {
      const work = workRect(r(12, 86, w, h), synthetic(w, h).map(o => ({ ...o, x: o.x + 12, y: o.y + 86 })));
      const fovV = place ? 45 : 50, viewDir = place ? { x: 3.2 * .65, y: 3.2 * Math.sin(42 * Math.PI / 180), z: 3.2 } : dir;
      const fit = fitCamera({ box, dir: viewDir, fovV, aspect: w / h, work, marginNdc: .04 });
      assert.equal(fit.ok, true, fit.reason);
      assert.ok(boundsInside(fit.bounds, work, .04));
      assert.ok(fit.bounds.minDepth > .049);
      // An independent Three projection verifies every corner, not the solver's
      // own projection routine or only a symmetric bounding sphere.
      const camera = new PerspectiveCamera(fovV, w / h, .05, 1000);
      camera.position.copy(fit.position); camera.lookAt(fit.target.x, fit.target.y, fit.target.z); camera.updateMatrixWorld(true);
      for (const x of [box.min.x, box.max.x]) for (const y of [box.min.y, box.max.y]) for (const z of [box.min.z, box.max.z]) {
        const point = new Vector3(x, y, z).project(camera), v = new Vector3(x, y, z).applyMatrix4(camera.matrixWorldInverse);
        assert.ok(v.z < -.049);
        assert.ok(point.x >= work.ndc.left + .04 - 1e-9 && point.x <= work.ndc.right - .04 + 1e-9);
        assert.ok(point.y >= work.ndc.bottom + .04 - 1e-9 && point.y <= work.ndc.top - .04 + 1e-9);
      }
      const actual = new Vector3().subVectors(camera.position, new Vector3(fit.target.x, fit.target.y, fit.target.z)).normalize();
      assert.ok(actual.distanceTo(new Vector3(viewDir.x, viewDir.y, viewDir.z).normalize()) < 1e-12, 'preserve yaw/pitch');
    });
  }
}

test('G3b fitCamera offset handles asymmetric work areas and translated boxes', () => {
  const work = { left: -.2, right: .9, bottom: -.8, top: .2 };
  const first = fitCamera({ box, dir, fovV: 50, aspect: 16 / 9, work, marginNdc: .04 });
  assert.equal(first.ok, true); assert.ok(Math.abs(first.offset.x) > .1 && Math.abs(first.offset.y) > .1);
  const delta = new Vector3(20, 5, -10), translated = box.clone().translate(delta);
  const second = fitCamera({ box: translated, dir, fovV: 50, aspect: 16 / 9, work, marginNdc: .04 });
  assert.equal(second.ok, true); assert.equal(second.distance, first.distance);
  for (const k of ['x', 'y', 'z']) assert.ok(Math.abs(second.position[k] - first.position[k] - delta[k]) < 1e-12);
});

test('G3b a corner behind the camera fails even with plausible x/y bounds', () => {
  const bounds = projectBox({ box, position: { x: 0, y: 1, z: 0 }, target: { x: 0, y: 1, z: -1 }, fovV: 50, aspect: 16 / 9 });
  assert.equal(bounds.behindCamera, true); assert.ok(bounds.minDepth < 0);
  assert.equal(boundsInside({ ...bounds, left: -.1, right: .1, bottom: -.1, top: .1 }, canvas), false);
  assert.equal(boundsInside(null, canvas), false);
});

test('G3b invalid work/direction and insufficient margin fail explicitly', () => {
  for (const change of [{ work: { left: .5, right: .4, bottom: -1, top: 1 } }, { dir: { x: 0, y: 0, z: 0 } },
    { dir: { x: 0, y: 1, z: 0 } }, { marginNdc: 1 }, { aspect: 0 }]) {
    assert.equal(fitCamera({ box, dir, fovV: 50, aspect: 1, work: canvas, ...change }).ok, false);
  }
  assert.equal(boundsInside({ left: -.99, right: .99, bottom: -.5, top: .5 }, canvas, .02), false);
});
