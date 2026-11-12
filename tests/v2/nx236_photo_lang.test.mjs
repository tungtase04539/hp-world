import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {mountPhoto, mount} from '../../js/jobs4/service/photo.js';
import {mountServiceJob, serviceMiniGames} from '../../js/jobs4/service/index.js';
import {photoPlugin} from '../../js/shared/v2/jobs/service/photo.js';
import {encodeShot, decodeShot, shotMetrics, sunAzimuthDeg} from '../../js/shared/v2/jobs/service/photo_geom.js';
import {gradeBeat} from '../../js/shared/v2/jobs/service/common.js';
import {scoreLog} from '../../js/shared/v2/jobs_api.js';
import {scanJsLiterals} from '../../tools/check_i18n_js.mjs';
import {loadTables} from './harness.mjs';
import {fixture as callerFixture} from './fixtures/nx26/node.mjs';
import {photoEnvironment, capture, freezeTask} from './fixtures/nx236/photo_env.mjs';

const tables = loadTables();
const makeTask = (rank = 'hoc_viec') => photoPlugin.makeTask('nx236:copy', rank, {gameHour: rank === 'tho_ca' ? 23 : 10});
const poseNames = {
  'pose-dung-nghieng': ['Đứng nghiêng', 'Stand at an angle'],
  'pose-nhin-qua-vai': ['Nhìn qua vai', 'Look over the shoulder'],
  'pose-tay-chi-xa': ['Tay chỉ xa', 'Point into the distance'],
  'pose-hai-nguoi-nam-tay': ['Nắm tay', 'Hold hands'],
  'pose-hai-nguoi-tua-vai': ['Tựa vai', 'Lean on a shoulder'],
  'pose-nhom-xep-hang': ['Xếp hàng', 'Line up'],
};
const lightNames = {xuoi: ['Xuôi sáng', 'Front lighting'], nghieng: ['Nghiêng sáng', 'Side lighting'], nguoc: ['Ngược sáng', 'Backlighting']};

function mounted(t, task = makeTask(), lang = 'en', factory = mountPhoto) {
  const env = photoEnvironment(task, lang), controller = factory(env.options);
  t.after(() => controller.dispose());
  return {...env, env, controller};
}
function pose(env, task, index = task.brief.poseIndex) {
  env.at(task.poseCue.targetAtMs); env.click(`pose-${index}`);
}

test('NX236 behavioral red: English capture shortcut and brief use the real task English pose', t => {
  const task = makeTask(), {env} = mounted(t, task);
  assert.deepEqual({capture: env.action('camera').textContent, brief: env.node('.g6-photo-brief').children[1].textContent}, {
    capture: 'Shoot · Space', brief: 'Pose 3 · Point into the distance · Side lighting',
  });
  assert.equal(env.node('.g6-photo-brief').children[0].textContent, `${task.checkinName.en} · 1 person`);
  assert.equal(env.action('deliver').textContent, 'Deliver photo · Enter');
  assert.equal(env.node('.g6-photo-placeholder').textContent, 'Choose a pose · Frame the shot · Take a photo');
});

test('NX236 only options.lang=en selects English; other or missing values retain Vietnamese for the mount lifetime', t => {
  for (const lang of [undefined, '', 'vi', 'fr', 'EN', 'en-US']) {
    const task = makeTask(), env = photoEnvironment(task, lang);
    env.doc.documentElement.lang = 'en';
    const controller = mountPhoto(env.options); t.after(() => controller.dispose());
    assert.equal(env.action('camera').textContent, 'Chụp · Space');
    assert.equal(env.action('deliver').textContent, 'Giao ảnh · Enter');
    assert.equal(env.node('.g6-photo-brief').children[0].textContent, `${task.checkinName.vi} · 1 người`);
    assert.equal(env.action('pose-2').textContent, '3 · Tay chỉ xa');
    env.doc.documentElement.lang = 'fr'; controller.update();
    assert.equal(env.action('camera').textContent, 'Chụp · Space');
  }
});

test('NX236 all six stable pose IDs translate both the brief and existing pose controls without mutating tasks', t => {
  for (const rank of ['hoc_viec', 'tho']) for (let i = 0; i < 3; i++) for (const lang of ['vi', 'en']) {
    const task = structuredClone(makeTask(rank)); task.brief.poseIndex = i; freezeTask(task);
    const before = JSON.stringify(task), {env} = mounted(t, task, lang), label = poseNames[task.poses[i].id][lang === 'en' ? 1 : 0];
    assert.equal(env.action(`pose-${i}`).textContent, `${i + 1} · ${label}`);
    assert.ok(env.node('.g6-photo-brief').children[1].textContent.includes(label));
    assert.equal(env.action(`pose-${i}`).children[0].src.endsWith(`/${task.poses[i].id}.svg`), true);
    assert.equal(env.action(`pose-${i}`).children[0].alt, '');
    assert.equal(JSON.stringify(task), before);
  }
});

test('NX236 task English prose wins over generic maps and proper names survive absent English values', t => {
  for (const lang of ['vi', 'en']) {
    const task = structuredClone(makeTask());
    task.checkinName = {vi: 'Cầu Hoàng Văn Thụ', en: 'Hoàng Văn Thụ Bridge'};
    task.poses[2] = {...task.poses[2], vi: 'Tay hướng ra xa', en: 'Point towards the horizon'};
    freezeTask(task);
    const {env} = mounted(t, task, lang);
    assert.equal(env.node('.g6-photo-brief').children[0].textContent, lang === 'en' ? 'Hoàng Văn Thụ Bridge · 1 person' : 'Cầu Hoàng Văn Thụ · 1 người');
    assert.equal(env.action('pose-2').textContent, lang === 'en' ? '3 · Point towards the horizon' : '3 · Tay hướng ra xa');
    assert.ok(env.node('.g6-photo-brief').children[1].textContent.includes(task.poses[2][lang]));
  }
  const task = structuredClone(makeTask('tho'));
  task.checkinName = {vi: 'Cầu Hoàng Văn Thụ', en: '   '};
  const {env} = mounted(t, freezeTask(task));
  assert.equal(env.node('.g6-photo-brief').children[0].textContent, `Cầu Hoàng Văn Thụ · ${task.subjects.length} people`);
});

test('NX236 unknown or blank data gets labelled fallbacks rather than invented poses, places or light directions', t => {
  for (const id of ['future-pose', 'constructor', '__proto__']) {
    const task = structuredClone(makeTask());
    task.poses[2] = {id, vi: 'Dáng chưa được dịch'}; task.brief.light = id; task.checkinName = {};
    const {env} = mounted(t, freezeTask(task));
    assert.equal(env.action('pose-2').textContent, '3 · Unknown pose');
    assert.equal(env.node('.g6-photo-brief').children[0].textContent, 'Unknown check-in · 1 person');
    assert.equal(env.node('.g6-photo-brief').children[1].textContent, 'Pose 3 · Unknown pose · Unknown light direction');
  }
});

test('NX236 all light briefs and live front/side/back/unknown directions and horizon states use the selected language', t => {
  for (const lang of ['vi', 'en']) {
    const column = lang === 'en' ? 1 : 0;
    for (const [light, names] of Object.entries(lightNames)) {
      const task = structuredClone(makeTask()); task.brief.light = light;
      const {env, controller} = mounted(t, freezeTask(task), lang);
      assert.ok(env.node('.g6-photo-brief').children[1].textContent.endsWith(names[column]));
      const offset = {xuoi: 0, nghieng: 90, nguoc: 180}[light], yaw = (sunAzimuthDeg(task.gameHour) + offset) * Math.PI / 180;
      const distance = Math.hypot(task.view.camera.x - task.subject.x, task.view.camera.z - task.subject.z);
      env.options.camera.setPose({camera: {x: task.subject.x + Math.sin(yaw) * distance, y: task.subject.y, z: task.subject.z + Math.cos(yaw) * distance, qx: 0, qy: Math.sin(yaw / 2), qz: 0, qw: Math.cos(yaw / 2)}}); controller.update();
      assert.equal(env.node('.g6-photo-light').textContent, `${names[column]} · ${lang === 'en' ? 'Level horizon' : 'Chân trời thẳng'}`);
    }
    const {env, controller} = mounted(t, makeTask(), lang);
    env.options.camera.read = () => ({...makeTask().view, camera: {...makeTask().view.camera, fov: 0}}); controller.update();
    assert.equal(env.node('.g6-photo-light').textContent, lang === 'en' ? 'Unknown light direction · Camera tilted' : 'Chưa rõ hướng sáng · Máy đang nghiêng');
  }
});

test('NX236 initial and dynamic zoom, scoring bands and viewfinder ARIA format with the chosen locale', t => {
  for (const lang of ['vi', 'en']) {
    const {env, controller} = mounted(t, makeTask(), lang), zoom = env.action('zoom');
    assert.equal(env.node('.g6-photo-brief').children[2].textContent, lang === 'en' ? 'Subject 30–60% · Horizon ±1.5°' : 'Chủ thể 30–60% · Chân trời ±1,5°');
    assert.equal(zoom.getAttribute('aria-label'), lang === 'en' ? 'Focal length' : 'Tiêu cự');
    assert.equal(env.node('.g6-photo-zoom-label').firstChild.textContent, lang === 'en' ? 'Focal length 25.7 mm' : 'Tiêu cự 25,7 mm');
    assert.equal(env.node('.g6-photo-viewfinder').getAttribute('aria-label'), lang === 'en'
      ? 'Drag to look; pinch or scroll to change focal length. Rule-of-thirds grid, frame corners and horizon rotate with camera tilt.'
      : 'Kéo để nhìn; hai ngón hoặc con lăn để đổi tiêu cự. Lưới một phần ba, góc khung và đường chân trời xoay theo độ nghiêng máy.');
    assert.deepEqual([zoom.min, zoom.max, zoom.step], ['24', '85', '.1']);
    zoom.value = '35.5'; zoom.dispatchEvent(new Event('input'));
    assert.equal(env.node('.g6-photo-zoom-label').firstChild.textContent, lang === 'en' ? 'Focal length 35.5 mm' : 'Tiêu cự 35,5 mm');
    assert.equal(Number.isFinite(Number(zoom.value)), true);
    controller.update();
    assert.equal(env.node('.g6-photo-zoom-label').firstChild.textContent, lang === 'en' ? 'Focal length 35.5 mm' : 'Tiêu cự 35,5 mm');
  }
});

test('NX236 tripod state and leaf-owned feedback step update via the existing buttons and shortcuts', t => {
  for (const lang of ['vi', 'en']) {
    const task = makeTask('tho_ca'), {env, controller} = mounted(t, task, lang), tripod = env.action('tripod');
    assert.ok(env.node('.g6-photo-brief').children[1].textContent.endsWith(lang === 'en' ? ' · Tripod' : ' · Chân máy'));
    assert.equal(tripod.textContent, lang === 'en' ? 'Set up tripod · T' : 'Dựng chân máy · T');
    assert.equal(tripod.getAttribute('aria-pressed'), 'false');
    env.click('tripod'); assert.equal(env.events.length, 0);
    pose(env, task);
    // Only this leaf's placeholder word is asserted; frame templates may be VI or EN.
    assert.ok(env.node('.g6-feedback-word').textContent.includes(lang === 'en' ? 'pose' : 'dáng'));
    env.at(2253); env.key('KeyT');
    assert.equal(tripod.textContent, lang === 'en' ? 'Fold tripod · T' : 'Hạ chân máy · T');
    assert.equal(tripod.getAttribute('aria-pressed'), 'true');
    env.at(4006); env.click('tripod');
    assert.equal(tripod.textContent, lang === 'en' ? 'Set up tripod · T' : 'Dựng chân máy · T');
    assert.equal(tripod.getAttribute('aria-pressed'), 'false');
    assert.deepEqual(env.events.filter(e => e.kind === 'tripod').map(e => e.payload), [{on: 1}, {on: 0}]);
    assert.ok(controller.qaPlan().some(a => a.code === 'KeyT'));
  }
  assert.equal(mounted(t).env.root.querySelector('[data-service-action="tripod"]'), null);
});

test('NX236 accepted delayed captures use capture-to-elapsed time; stale, future, duplicate and post-pose captures stay rejected', t => {
  const task = makeTask(), {env, controller} = mounted(t, task);
  assert.equal(env.action('camera').disabled, true); assert.equal(env.action('deliver').disabled, true);
  assert.equal(env.node('.g6-photo-strip').getAttribute('aria-label'), 'No photos yet');
  env.shot(capture(task, 0)); assert.equal(env.events.length, 0);
  pose(env, task); assert.equal(env.action('camera').disabled, false);
  env.at(2253); env.click('camera'); assert.equal(env.opens, 1); assert.equal(env.action('camera').disabled, true);
  env.at(9000);
  for (const elapsed of [2252, 9001]) env.shot(capture(task, elapsed, `rejected-${elapsed}`));
  assert.equal(controller.inspect().attempts, 0);
  env.shot(capture(task, 2254));
  assert.deepEqual(env.events.at(-1), {atMs: 2254, reactionMs: 2254 - task.poseCue.targetAtMs - task.actionDelayMs, kind: 'shot', payload: encodeShot(capture(task, 2254), 1)});
  assert.equal(env.conversions.at(-1), 1700000002254);
  assert.equal(env.action('select-1').textContent, 'Photo 1');
  assert.equal(env.node('[data-service-slot="step"]').textContent, 'Shots 1/5');
  assert.equal(env.node('.g6-photo-strip').getAttribute('aria-label'), 'Selected photo 1');
  env.at(10001); env.click('camera'); env.shot(capture(task, 10001));
  assert.equal(controller.inspect().attempts, 1, 'duplicate photoId');
  env.at(11754); env.click(`pose-${(task.brief.poseIndex + 1) % 3}`);
  env.shot(capture(task, 10002, 'after-pose'));
  assert.equal(controller.inspect().attempts, 1, 'pose revision invalidates in-flight capture');
  env.at(13507); env.click('camera');
  const convert = env.options.clock.captureToElapsedMs; env.options.clock.captureToElapsedMs = () => NaN;
  env.shot(capture(task, 13507, 'invalid-clock')); assert.equal(controller.inspect().attempts, 1);
  env.options.clock.captureToElapsedMs = convert;
  env.shot(capture(task, 13507, 'second')); assert.equal(controller.inspect().attempts, 2);
});

test('NX236 shot counter, strip selection and five-attempt readiness update in both languages', t => {
  for (const lang of ['vi', 'en']) {
    const task = makeTask(), {env, controller} = mounted(t, task, lang); pose(env, task);
    for (let n = 1; n <= task.maxShots; n++) {
      const elapsed = 500 + n * 1753; env.at(elapsed); env.key('Space');
      env.shot(capture(task, elapsed, `shot-${n}`));
      assert.equal(env.action(`select-${n}`).textContent, lang === 'en' ? `Photo ${n}` : `Ảnh ${n}`);
      assert.equal(env.node('[data-service-slot="step"]').textContent, lang === 'en' ? `Shots ${n}/5` : `Kiểu ${n}/5`);
      assert.equal(env.node('.g6-photo-strip').getAttribute('aria-label'), lang === 'en' ? `Selected photo ${n}` : `Đang chọn ảnh ${n}`);
    }
    assert.equal(env.action('camera').disabled, true); assert.equal(env.opens, 5);
    env.key('Space'); assert.equal(env.opens, 5);
    env.click('select-1');
    assert.equal(controller.inspect().selected, 1);
    assert.equal(env.node('.g6-photo-strip').getAttribute('aria-label'), lang === 'en' ? 'Selected photo 1' : 'Đang chọn ảnh 1');
    assert.equal(env.action('deliver').disabled, true);
    env.at(task.durationMs); controller.update(); assert.equal(env.action('deliver').disabled, false);
    env.key('Enter'); assert.equal(env.finished, 1); assert.deepEqual(env.events.at(-1).payload, {s: 1});
    assert.deepEqual(controller.inspect(), {disposed: true, completed: true, attempts: 5, recorded: 7, retainedCaptures: 0, listenerActive: false, selected: 1});
    assert.equal(env.root.children.length, 0);
    const count = env.events.length; env.shot(capture(task, task.durationMs, 'late')); controller.update(); controller.dispose();
    assert.equal(env.events.length, count); assert.equal(env.finished, 1);
  }
});

test('NX236 capture errors, cancellation and expiry retain frame ownership and release ports/listeners', t => {
  for (const lang of ['vi', 'en']) for (const mode of ['cancel', 'expiry', 'dispose']) {
    const task = makeTask(), {env, controller} = mounted(t, task, lang); pose(env, task);
    env.options.openCamera = () => { throw Error('controlled capture unavailable'); };
    env.at(2253); env.click('camera');
    assert.equal(env.node('.g6-feedback').getAttribute('data-grade'), 'miss');
    assert.equal(env.action('camera').disabled, false);
    if (mode === 'cancel') env.key('Escape');
    else if (mode === 'expiry') { env.at(task.maxDurationMs + 1); controller.update(); }
    else controller.dispose();
    assert.equal(env.cancelled, mode === 'cancel' ? 1 : 0);
    assert.equal(controller.inspect().disposed, true); assert.equal(controller.inspect().listenerActive, false);
    assert.equal(env.root.children.length, 0);
    const count = env.events.length; env.shot(capture(task, 2253)); env.key('Space'); controller.dispose();
    assert.equal(env.events.length, count);
    assert.deepEqual(env.cleanups.toSorted(), ['camera', 'camera_dslr_d4', 'client_n1', 'pose_marks', 'scene', 'sfx'].toSorted());
  }
});

test('NX236 identical VI/EN actions deep-equal in event bytes, encoded shots, geometry, grades, qaPlan and final score', t => {
  const task = makeTask('tho_ca'), before = JSON.stringify(task), results = [];
  for (const lang of ['vi', 'en']) {
    const {env, controller} = mounted(t, task, lang), plan = controller.qaPlan(), touchPlan = controller.qaPlan({input: 'touch'}), grades = [], metrics = [], payloads = [];
    pose(env, task); env.at(2253); env.key('KeyT');
    for (const [n, requested, captured, received] of [[1, 4006, 4007, 9500], [2, 12254, 12256, 14000], [3, 16007, 16009, 18000]]) {
      if (n === 2) { env.at(10501); env.click(`pose-${(task.brief.poseIndex + 1) % 3}`); }
      env.at(requested); env.key('Space');
      const shot = capture(task, captured, `pair-${n}`);
      if (n === 3) Object.assign(shot.camera, {qx: 0, qy: 1, qz: 0, qw: 0});
      env.at(received); env.shot(shot);
      const encoded = encodeShot(shot, n), decoded = decodeShot(encoded);
      assert.deepEqual(env.events.at(-1).payload, encoded);
      const measured = shotMetrics(task, {...decoded, atMs: captured}, {poseIndex: n === 1 ? task.brief.poseIndex : (task.brief.poseIndex + 1) % 3, tripod: true});
      const grade = gradeBeat(measured, task.tolerances);
      assert.equal(env.node('.g6-feedback').getAttribute('data-grade'), grade);
      grades.push(grade); metrics.push(measured); payloads.push(encoded);
    }
    env.click('select-1'); env.at(task.delivery.targetAtMs); controller.update(); env.key('Enter');
    const score = scoreLog(tables.jobs, photoPlugin, env.events, task);
    assert.deepEqual(grades, ['perfect', 'good', 'miss']);
    assert.equal(score.valid, true, JSON.stringify(score)); assert.equal(score.quality, 1.25);
    assert.equal(env.finished, 1);
    results.push({events: env.events, bytes: new TextEncoder().encode(JSON.stringify(env.events)), payloads, metrics, grades, score, plan, touchPlan});
  }
  assert.deepEqual(results[0], results[1]); assert.equal(JSON.stringify(task), before);
});

test('NX236 mount alias, synchronous controller/qaPlan fields and action/slot census remain compatible', t => {
  assert.equal(mount, mountPhoto); assert.equal(serviceMiniGames.chup_anh, mountPhoto);
  const {env, controller} = mounted(t);
  assert.equal(Object.isFrozen(controller), true);
  assert.deepEqual(Object.keys(controller).sort(), ['dispose', 'inspect', 'qaPlan', 'setSettings', 'update']);
  assert.deepEqual(env.root.querySelectorAll('[data-service-action]').map(e => e.getAttribute('data-service-action')).sort(),
    ['cancel', 'camera', 'deliver', 'left-handed', 'pose-0', 'pose-1', 'pose-2', 'tap-to-hold', 'zoom'].sort());
  assert.deepEqual(env.root.querySelectorAll('[data-service-slot]').map(e => e.getAttribute('data-service-slot')).sort(), ['jobChip', 'leave', 'quality', 'step', 'timer']);
  assert.deepEqual(controller.qaPlan().map(a => a.code), ['Digit3', 'Space', 'Enter']);
  assert.deepEqual(Object.keys(controller.inspect()).sort(), ['attempts', 'completed', 'disposed', 'listenerActive', 'recorded', 'retainedCaptures', 'selected']);
  controller.setSettings({leftHanded: true, reducedMotion: true});
  assert.equal(env.node('.g6-service-frame').getAttribute('data-left-handed'), 'true');
  assert.equal(env.node('.g6-service-frame').getAttribute('data-motion'), 'reduced');
});

test('NX236 unchanged service dispatcher reaches the English leaf with a supplied kit and capture ports', t => {
  const {env, controller} = mounted(t, makeTask(), 'en', options => mountServiceJob({...options, enabled: true, jobId: 'chup_anh'}));
  assert.equal(env.action('camera').textContent, 'Shoot · Space');
  pose(env, env.options.task); env.at(2253); env.click('camera'); env.shot(capture(env.options.task, 2253));
  assert.equal(controller.inspect().attempts, 1); assert.equal(env.opens, 1);
  assert.equal(env.node('.g6-photo-strip').getAttribute('aria-label'), 'Selected photo 1');
});

test('NX236 real I1 common reads document lang=en and mounts the existing photography registration', async () => callerFixture(async f => {
  f.doc.documentElement.lang = 'en'; await f.boot();
  const offer = f.offer(); assert.equal(offer.available, true, offer.reason); f.nearby(offer.task);
  const runner = f.client.jobs.runner('chup_anh');
  try {
    await runner.start(offer, {root: f.root});
    assert.equal(f.root.querySelector('[data-service-action="camera"]').textContent, 'Shoot · Space');
    assert.ok(f.root.querySelector('.g6-photo-brief').textContent.includes(offer.task.checkinName.en));
    f.advance(offer.task.poseCue.targetAtMs); f.click(`pose-${offer.task.brief.poseIndex}`);
    f.advance(1753); f.click('camera'); await f.turn(); await f.shutter(); await f.encode();
    assert.equal(runner.mount.inspect().attempts, 1); assert.equal(runner.snapshot().eventCount, 2);
    assert.equal(f.root.querySelector('.g6-photo-strip').getAttribute('aria-label'), 'Selected photo 1');
  } finally { runner.dispose(); }
}));

test('NX236 final Provides signatures and complete local catalogue are recognized by the shared literal scanner', async () => {
  const file = 'js/jobs4/service/photo.js', source = await readFile(new URL('../../' + file, import.meta.url), 'utf8');
  assert.match(source, /export function mountPhoto\(/);
  assert.match(source, /export \{ mountPhoto as mount \}/);
  assert.deepEqual(scanJsLiterals(source, {file}), []);
});
