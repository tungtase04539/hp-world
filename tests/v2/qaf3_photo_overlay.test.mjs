import test from 'node:test';
import assert from 'node:assert/strict';
import { structuralDoc } from './g6a_client.test.mjs';
import { createV2Kit } from '../../js/ui/v2kit.js';
import { mountServiceJob } from '../../js/jobs4/service/index.js';
import { photoPlugin } from '../../js/shared/v2/jobs/service/photo.js';
import { encodeShot, shotMetrics } from '../../js/shared/v2/jobs/service/photo_geom.js';
import { scoreLog } from '../../js/shared/v2/jobs_api.js';
import { loadTables } from './harness.mjs';

const tables = loadTables();
function fixture() {
  const doc = structuralDoc();
  doc.querySelector = s => doc.head.querySelector(s) ?? doc.body.querySelector(s);
  const root = doc.createElement('main'); doc.body.append(root);
  root.clientWidth = 390; root.clientHeight = 844;
  const task = photoPlugin.makeTask(313, 'tho', { gameHour: 6.5 });
  const log = [], cameraWrites = [], resources = [];
  let now = 0, state = structuredClone(task.view), finished = 0, reads = 0;
  const camera = {
    read() { reads++; return state && structuredClone(state); },
    setPose(patch) {
      cameraWrites.push(structuredClone(patch));
      state = { ...state, ...patch, camera: { ...state?.camera, ...patch.camera }, position: { ...state?.position, ...patch.position } };
    },
    enter: () => ({ update() {}, dispose: () => resources.push('camera') }),
    capture() {
      const detail = { ...structuredClone(state), version: 1, capturedAtMs: 1000000 + now, width: 390, height: 844,
        photoId: 'qaf3-local', blob: new Blob(['local test capture'], { type: 'image/png' }) };
      root.dispatchEvent({ type: 'hp-photo-shot', detail });
    },
  };
  const mounted = mountServiceJob({ enabled: true, jobId: task.jobId, root, task, tables,
    kit: createV2Kit({ doc, tables, tier: 1 }), clock: { now: () => now, captureToElapsedMs: ms => ms - 1000000 },
    captureTarget: root, input: { target: root }, camera,
    scene: { mount: () => ({ update() {}, dispose: () => resources.push('scene') }), set() {} },
    runner: { record: e => log.push(structuredClone(e)), finish: () => finished++, cancel() {} },
  });
  return { doc, root, task, mounted, camera, log, cameraWrites, resources,
    at(ms) { now = ms; mounted.update(); }, unavailable() { state = null; },
    click(action) { root.querySelector(`[data-service-action="${action}"]`).dispatchEvent({ type: 'click' }); },
    get reads() { return reads; }, get finished() { return finished; },
  };
}

test('QAF3 real kit keeps instructions outside the decorative viewfinder and preserves frame slots', () => {
  const f = fixture(), view = f.root.querySelector('.g6-photo-viewfinder');
  assert.equal(view.textContent, '');
  assert.equal(f.root.querySelectorAll('.g6-photo-scene-label').length, 0);
  assert.equal(f.root.querySelectorAll('.g6-photo-third').length, 4);
  assert.equal(f.root.querySelectorAll('.g6-photo-corner').length, 4);
  assert.equal(f.root.querySelector('.g6-photo-guides').getAttribute('aria-hidden'), 'true');
  assert.match(view.getAttribute('aria-label'), /Kéo.*hai ngón.*chân trời/);
  const caption = f.root.querySelector('.g6-photo-placeholder');
  assert.equal(view.contains(caption), false);
  assert.match(caption.textContent, /Ngắm khung/);
  for (const slot of ['timer', 'quality', 'step']) assert.ok(f.root.querySelector(`[data-service-slot="${slot}"]`));
  assert.equal(f.root.querySelectorAll('[data-action="abandon"]').length, 0);
  f.mounted.dispose(); f.mounted.dispose();
});

test('QAF3 horizon follows both signs of the existing camera roll and safely handles invalid or absent poses', () => {
  const f = fixture(), line = f.root.querySelector('.g6-photo-horizon');
  assert.ok(line, 'horizon is mounted');
  for (const degrees of [17, -23, 0]) {
    const a = degrees * Math.PI / 360;
    f.camera.setPose({ camera: { ...f.task.view.camera, qx: 0, qy: 0, qz: Math.sin(a), qw: Math.cos(a) } });
    const before = f.reads; f.mounted.update();
    assert.equal(f.reads - before, 1, 'the guide reuses the existing update snapshot');
    const value = Number.parseFloat(line.style['--g6-photo-roll']);
    assert.ok(Math.abs(value - degrees) < .002, `${value} vs ${degrees}`);
  }
  f.camera.setPose({ camera: { qx: 0, qy: 0, qz: 0, qw: 0 } }); f.mounted.update();
  assert.equal(line.style['--g6-photo-roll'], '0deg');
  f.unavailable(); f.mounted.update();
  assert.equal(line.style['--g6-photo-roll'], '0deg');
  f.mounted.dispose();
});

test('QAF3 real-kit pose/zoom/shot/deliver keeps the original log, quality and capture lifetime', () => {
  const f = fixture();
  f.at(f.task.poseCue.targetAtMs); f.click(`pose-${f.task.brief.poseIndex}`);
  const zoom = f.root.querySelector('[data-service-action="zoom"]');
  zoom.value = '38'; zoom.dispatchEvent({ type: 'input' });
  assert.equal(f.cameraWrites.length, 2);
  const state = f.camera.read();
  f.at(2000); f.click('camera');
  assert.equal(f.mounted.inspect().retainedCaptures, 1);
  assert.deepEqual(f.log, [
    { kind: 'pose', atMs: f.task.poseCue.targetAtMs, reactionMs: f.task.poseCue.targetAtMs - f.task.poseCue.scheduledMs, payload: { i: f.task.brief.poseIndex } },
    { kind: 'shot', atMs: 2000, reactionMs: 2000 - f.task.poseCue.targetAtMs - f.task.actionDelayMs,
      payload: encodeShot({ ...state, width: 390, height: 844 }, 1) },
  ]);
  const expectedMetrics = shotMetrics(f.task, { ...state, width: 390, height: 844, atMs: 2000 }, { poseIndex: f.task.brief.poseIndex, tripod: false });
  assert.ok(Number.isFinite(expectedMetrics.horizonDeg));
  f.at(f.task.delivery.targetAtMs); f.click('deliver');
  assert.equal(f.finished, 1);
  const scored = scoreLog(tables.jobs, photoPlugin, f.log, f.task);
  assert.equal(scored.valid, true, JSON.stringify(scored));
  assert.deepEqual(scored, scoreLog(tables.jobs, photoPlugin, structuredClone(f.log), f.task));
  const before = { log: f.log.length, writes: f.cameraWrites.length, reads: f.reads };
  f.mounted.dispose(); f.mounted.dispose(); f.mounted.update();
  rootEvent(f.root, 'keydown', { code: 'Space' }); rootEvent(f.root, 'hp-photo-shot', {});
  assert.deepEqual({ log: f.log.length, writes: f.cameraWrites.length, reads: f.reads }, before);
  assert.deepEqual(f.resources.sort(), ['camera', 'scene']);
  assert.equal(f.root.children.length, 0);
  assert.equal(f.mounted.inspect().retainedCaptures, 0);
  assert.equal(f.mounted.inspect().listenerActive, false);
});

function rootEvent(root, type, detail) { root.dispatchEvent({ type, ...detail }); }
