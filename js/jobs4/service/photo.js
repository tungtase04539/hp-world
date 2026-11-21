import { createServiceFrame } from './frame.js';
import { shotMetrics, encodeShot, decodeShot } from '../../shared/v2/jobs/service/photo_geom.js';
import { gradeBeat } from '../../shared/v2/jobs/service/common.js';
import { tourSim } from '../../shared/v2/jobs/service/tour_sim.js';

// Leaf-owned copy only. Stable task IDs remain inputs to geometry and replay.
const PHOTO_COPY = Object.freeze({
  locale: { vi: 'vi-VN', en: 'en-US' },
  viewfinder: {
    vi: 'Kéo để nhìn; hai ngón hoặc con lăn để đổi tiêu cự. Lưới một phần ba, góc khung và đường chân trời xoay theo độ nghiêng máy.',
    en: 'Drag to look; pinch or scroll to change focal length. Rule-of-thirds grid, frame corners and horizon rotate with camera tilt.',
  },
  subject: { vi: '{place} · {count} người', en: '{place} · {count} person' },
  subjects: { vi: '{place} · {count} người', en: '{place} · {count} people' },
  brief: { vi: 'Dáng {index} · {pose} · {light}{tripod}', en: 'Pose {index} · {pose} · {light}{tripod}' },
  tripodRequired: { vi: ' · Chân máy', en: ' · Tripod' },
  bands: { vi: 'Chủ thể {min}–{max}% · Chân trời ±{level}°', en: 'Subject {min}–{max}% · Horizon ±{level}°' },
  caption: { vi: 'Chọn dáng · Ngắm khung · Chụp ảnh', en: 'Choose a pose · Frame the shot · Take a photo' },
  focalLength: { vi: 'Tiêu cự', en: 'Focal length' },
  zoom: { vi: 'Tiêu cự {value} mm', en: 'Focal length {value} mm' },
  poseButton: { vi: '{index} · {pose}', en: '{index} · {pose}' },
  poseStep: { vi: 'dáng', en: 'pose' },
  shoot: { vi: 'Chụp · Space', en: 'Shoot · Space' },
  deliver: { vi: 'Giao ảnh · Enter', en: 'Deliver photo · Enter' },
  tripodSetup: { vi: 'Dựng chân máy · T', en: 'Set up tripod · T' },
  tripodFold: { vi: 'Hạ chân máy · T', en: 'Fold tripod · T' },
  shot: { vi: 'Ảnh {count}', en: 'Photo {count}' },
  attempts: { vi: 'Kiểu {count}/{max}', en: 'Shots {count}/{max}' },
  liveLight: { vi: '{direction} · {level}', en: '{direction} · {level}' },
  horizonLevel: { vi: 'Chân trời thẳng', en: 'Level horizon' },
  horizonTilted: { vi: 'Máy đang nghiêng', en: 'Camera tilted' },
  selectedShot: { vi: 'Đang chọn ảnh {count}', en: 'Selected photo {count}' },
  noShots: { vi: 'Chưa có ảnh', en: 'No photos yet' },
  unknownCheckin: { vi: 'Chưa rõ điểm chụp', en: 'Unknown check-in' },
  unknownPose: { vi: 'Chưa rõ dáng', en: 'Unknown pose' },
  unknownLight: { vi: 'Chưa rõ hướng sáng', en: 'Unknown light direction' },
  poses: {
    'pose-dung-nghieng': { vi: 'Đứng nghiêng', en: 'Stand at an angle' },
    'pose-nhin-qua-vai': { vi: 'Nhìn qua vai', en: 'Look over the shoulder' },
    'pose-tay-chi-xa': { vi: 'Tay chỉ xa', en: 'Point into the distance' },
    'pose-hai-nguoi-nam-tay': { vi: 'Nắm tay', en: 'Hold hands' },
    'pose-hai-nguoi-tua-vai': { vi: 'Tựa vai', en: 'Lean on a shoulder' },
    'pose-nhom-xep-hang': { vi: 'Xếp hàng', en: 'Line up' },
  },
  lights: {
    xuoi: { vi: 'Xuôi sáng', en: 'Front lighting' },
    nghieng: { vi: 'Nghiêng sáng', en: 'Side lighting' },
    nguoc: { vi: 'Ngược sáng', en: 'Backlighting' },
  },
});

export function mountPhoto(options) {
  const { root, task, runner, clock, camera, scene, assets } = options || {};
  if (task?.kind !== 'service_task' || task.jobId !== 'chup_anh' || !task.view || typeof clock?.captureToElapsedMs !== 'function') throw new TypeError('invalid_photo_mount');
  const frame = createServiceFrame(options), doc = root.ownerDocument;
  frame.element.className += ' g6-photo-frame';
  if (!doc.head.querySelector('[data-g6-photo-css]')) {
    const link = doc.createElement('link'); link.rel = 'stylesheet'; link.href = new URL('../../../css/v2/service_photo.css', import.meta.url).href; link.setAttribute('data-g6-photo-css', ''); doc.head.append(link);
  }
  const make = (tag, cls, text) => { const e = doc.createElement(tag); e.className = cls; if (text !== undefined) e.textContent = text; return e; };
  const lang = options.lang === 'en' ? 'en' : 'vi';
  const copy = (entry, values = {}) => entry[lang].replace(/\{([a-z]+)\}/g, (_match, key) => String(values[key] ?? ''));
  const textValue = value => typeof value === 'string' && value.trim() ? value : null;
  const poseName = pose => textValue(pose?.[lang]) || copy(Object.hasOwn(PHOTO_COPY.poses, pose?.id) ? PHOTO_COPY.poses[pose.id] : PHOTO_COPY.unknownPose);
  const lightName = light => copy(Object.hasOwn(PHOTO_COPY.lights, light) ? PHOTO_COPY.lights[light] : PHOTO_COPY.unknownLight);
  const number = new Intl.NumberFormat(copy(PHOTO_COPY.locale), { maximumFractionDigits: 1 });
  const button = (action, cls, text, fn) => { const e = make('button', cls, text); e.type = 'button'; e.setAttribute('data-service-action', action); frame.listen(e, 'click', fn); return e; };
  const overlay = make('div', 'g6-photo-overlay'), brief = make('section', 'g6-photo-brief'), viewfinder = make('div', 'g6-photo-viewfinder');
  viewfinder.setAttribute('role', 'group');
  viewfinder.setAttribute('aria-label', copy(PHOTO_COPY.viewfinder));
  const guides = make('div', 'g6-photo-guides'), horizon = make('span', 'g6-photo-horizon');
  guides.setAttribute('aria-hidden', 'true');
  for (const line of ['v1', 'v2', 'h1', 'h2']) guides.append(make('span', `g6-photo-third g6-photo-third-${line}`));
  for (const corner of ['tl', 'tr', 'br', 'bl']) guides.append(make('span', `g6-photo-corner g6-photo-corner-${corner}`));
  guides.append(horizon); viewfinder.append(guides);
  let guideRoll = null;
  const fillBand = task.tolerances.perfect.predicates.find(p => p.metric === 'subjectFill'), levelBand = task.tolerances.perfect.predicates.find(p => p.metric === 'horizonDeg');
  const place = textValue(task.checkinName?.[lang]) || textValue(task.checkinName?.vi) || copy(PHOTO_COPY.unknownCheckin);
  brief.append(make('strong', '', copy(task.subjects.length === 1 ? PHOTO_COPY.subject : PHOTO_COPY.subjects, { place, count: number.format(task.subjects.length) })),
    make('p', '', copy(PHOTO_COPY.brief, { index: number.format(task.brief.poseIndex + 1), pose: poseName(task.poses[task.brief.poseIndex]), light: lightName(task.brief.light), tripod: task.brief.tripod ? copy(PHOTO_COPY.tripodRequired) : '' })),
    make('small', '', copy(PHOTO_COPY.bands, { min: number.format(fillBand.min * 100), max: number.format(fillBand.max * 100), level: number.format(levelBand.value) })));
  const caption = make('p', 'g6-photo-placeholder', copy(PHOTO_COPY.caption));
  const poses = make('div', 'g6-photo-poses'), strip = make('div', 'g6-photo-strip'), controls = make('div', 'g6-photo-controls'), gauge = make('section', 'g6-photo-gauge');
  const light = make('p', 'g6-photo-light'), zoomLabel = make('label', 'g6-photo-zoom-label'), zoom = make('input', 'g6-photo-zoom');
  zoom.type = 'range'; zoom.min = String(task.zoom.minMm); zoom.max = String(task.zoom.maxMm); zoom.step = '.1'; zoom.setAttribute('aria-label', copy(PHOTO_COPY.focalLength)); zoom.setAttribute('data-service-action', 'zoom');
  zoomLabel.append(make('span', '', copy(PHOTO_COPY.focalLength)), zoom); gauge.append(light, zoomLabel);
  overlay.append(brief, viewfinder, caption, gauge, strip, poses, controls); frame.body.append(overlay);
  const saved = options.draft?.data;
  const log = [...(saved?.events ?? [])], captures = new Map(), ids = new Set(saved?.photoIds), pointers = new Map(), poseButtons = [];
  let poseIndex = log.findLast(e => e.kind === 'pose')?.payload.i ?? null;
  let tripod = log.findLast(e => e.kind === 'tripod')?.payload.on === 1;
  let attempts = ids.size, selected = saved?.selected ?? null, previous = log.at(-1)?.atMs ?? -1;
  let pending = null, completed = log.at(-1)?.kind === 'deliver', listenerActive = true, poseRevision = 0, sceneBucket = -1;
  const captureTarget = options.captureTarget || doc.defaultView || options.input?.target || root;
  const offCapture = frame.listen(captureTarget, 'hp-photo-shot', receive);
  const stopCapture = () => { if (listenerActive) { offCapture(); listenerActive = false; } pending = null; };
  frame.own(() => { stopCapture(); captures.clear(); ids.clear(); pointers.clear(); });
  for (const id of ['camera_dslr_d4', 'client_n1', 'pose_marks', ...(task.brief.tripod ? ['camera_tripod_d4', 'reflector_disc'] : [])]) frame.own(assets?.acquire?.(id));
  function record(kind, payload, atMs, scheduledMs, photoId) {
    if (frame.disposed || completed || !Number.isSafeInteger(atMs) || atMs <= previous || atMs < scheduledMs || atMs > task.maxDurationMs) return false;
    const event = { atMs, reactionMs: atMs - scheduledMs, kind, payload };
    if (new TextEncoder().encode(JSON.stringify(event)).length > task.logLimits.eventBytes) return false;
    if (runner.record(event, photoId) === false) return false;
    log.push(event); previous = atMs; return true;
  }
  const actionOrigin = () => previous < 0 ? task.poseCue.scheduledMs : previous + task.actionDelayMs;
  function choosePose(i) {
    if (i === poseIndex) return;
    if (!record('pose', { i }, Math.round(clock.now()), actionOrigin())) return;
    // Enter the task's framing only on the player's first pose action. The
    // injected camera enter/dispose handle keeps ownership of the caller view.
    if (poseIndex === null) camera?.setPose?.(structuredClone(task.view));
    poseIndex = i; poseRevision++; pending = null; frame.feedback('step_done', { step: copy(PHOTO_COPY.poseStep) }); updateScene(); update();
  }
  for (let i = 0; i < task.poses.length; i++) {
    const b = button(`pose-${i}`, 'g6-secondary g6-photo-pose', copy(PHOTO_COPY.poseButton, { index: number.format(i + 1), pose: poseName(task.poses[i]) }), () => choosePose(i));
    const icon = make('img', 'g6-photo-pose-icon'); icon.src = new URL(`../../../assets/v2/d5/service/${task.poses[i].id}.svg`, import.meta.url).href; icon.alt = ''; b.append(icon); poses.append(b); poseButtons.push(b);
  }
  const shoot = button('camera', 'g6-action', copy(PHOTO_COPY.shoot), openCamera), deliver = button('deliver', 'g6-secondary', copy(PHOTO_COPY.deliver), finish);
  controls.append(shoot, deliver);
  const tripodButton = task.brief.tripod ? button('tripod', 'g6-secondary', copy(PHOTO_COPY.tripodSetup), () => {
    if (poseIndex === null || !record('tripod', { on: tripod ? 0 : 1 }, Math.round(clock.now()), actionOrigin())) return;
    tripod = !tripod; poseRevision++; pending = null; updateScene(); update();
  }) : null;
  if (tripodButton) gauge.append(tripodButton);
  function addShot(ordinal) {
    strip.append(button(`select-${ordinal}`, 'g6-secondary', copy(PHOTO_COPY.shot, {count: number.format(ordinal)}), () => {
      selected = ordinal; options.draft?.select(ordinal); update();
    }));
  }
  for (let ordinal = 1; ordinal <= attempts; ordinal++) addShot(ordinal);
  if (poseIndex !== null) {
    const shot = log.findLast(e => e.kind === 'shot');
    const view = structuredClone(task.view);
    if (shot) {
      const restored = decodeShot(shot.payload);
      Object.assign(view, {camera: restored.camera, position: restored.position});
    }
    camera?.setPose?.(view);
  }
  function openCamera() {
    const atMs = Math.round(clock.now());
    if (frame.disposed || completed || poseIndex === null || attempts >= task.maxShots || pending || atMs <= previous + task.actionDelayMs) return;
    pending = { requestedAtMs: atMs, ordinal: attempts + 1, poseRevision, scheduledMs: actionOrigin() };
    try {
      if (typeof options.openCamera === 'function') {
        const handle = options.openCamera({ task, root: frame.body });
        if (typeof handle === 'function' || typeof handle?.dispose === 'function') frame.own(handle);
        else if (handle?.then) handle.catch(() => { pending = null; });
      } else if (typeof camera?.capture === 'function') {
        const request = pending;
        Promise.resolve(camera.capture()).catch(() => { if (pending === request) pending = null; });
      } else { pending = null; frame.feedback('miss'); }
    } catch { pending = null; frame.feedback('miss'); }
    update();
  }
  function receive(event) {
    const d = event?.detail, request = pending;
    const fields = ['version', 'photoId', 'blob', 'capturedAtMs', 'width', 'height', 'position', 'camera', 'landmarkId', 'tags'];
    const BlobType = doc.defaultView?.Blob || globalThis.Blob;
    if (frame.disposed || completed || !request || request.poseRevision !== poseRevision || attempts >= task.maxShots || d?.version !== 1 || Object.keys(d).length !== fields.length || !fields.every(k => Object.hasOwn(d, k)) || typeof d.photoId !== 'string' || !d.photoId.length || d.photoId.length > 128 || ids.has(d.photoId) || !Number.isSafeInteger(d.capturedAtMs) || d.capturedAtMs < 0 || typeof BlobType !== 'function' || !(d.blob instanceof BlobType) || d.blob.type !== 'image/png' || d.blob.size <= 0 || !Array.isArray(d.tags) || d.tags.length > 64 || d.tags.some(t => typeof t !== 'string' || t.length > 128) || new Set(d.tags).size !== d.tags.length || !(d.landmarkId === null || typeof d.landmarkId === 'string')) return;
    const converted = clock.captureToElapsedMs(d.capturedAtMs), atMs = Math.round(converted);
    if (!Number.isFinite(converted) || converted < request.requestedAtMs || converted > clock.now() || atMs <= previous || atMs < request.scheduledMs || atMs > task.maxDurationMs) return;
    const payload = encodeShot(d, request.ordinal);
    if (payload?.ok === false || !record('shot', payload, atMs, request.scheduledMs, d.photoId)) return;
    const capture = Object.freeze({ ...d, camera: Object.freeze({ ...d.camera }), position: Object.freeze({ ...d.position }), tags: Object.freeze([...d.tags]) });
    captures.set(request.ordinal, capture); ids.add(d.photoId); attempts++; selected = request.ordinal; pending = null;
    addShot(attempts);
    const metrics = shotMetrics(task, { ...decodeShot(payload), atMs }, { poseIndex, tripod }), grade = gradeBeat(metrics, task.tolerances);
    frame.feedback(grade); frame.setQuality(task.grades[grade]); update();
  }
  function finish() {
    const atMs = Math.round(clock.now());
    if (completed || frame.disposed || selected === null || atMs < task.durationMs || !record('deliver', { s: selected }, atMs, task.delivery.scheduledMs)) return;
    completed = true; stopCapture(); captures.clear(); frame.feedback('task_done');
    try { runner.finish(); } finally { frame.dispose(); }
  }
  function updateScene() {
    const tourists = task.tour ? tourSim(task.tour.task, task.tour.actions, Math.min(task.tour.task.maxDurationMs, Math.round(clock.now()))).tourists : null;
    const subjects = tourists ? tourists.map(t => ({ id: t.id, ...t.position })) : task.subjects;
    const actors = subjects.map(s => ({ id: s.id, kind: 'npc', position: { x: s.x, y: s.y, z: s.z }, size: { x: .65, y: 1.7, z: poseIndex === 1 ? .4 : .6 } }));
    actors.push({ id: 'photographer', kind: 'player', position: { ...task.view.position, y: .5 }, size: { x: .5, y: 1, z: .5 } }, { id: 'landmark-background', kind: 'prop', position: { ...task.background, y: 1 }, size: { x: 6, y: 2, z: .5 } });
    if (tripod) actors.push({ id: 'tripod', kind: 'prop', position: { ...task.view.position, y: .65 }, size: { x: .5, y: 1.3, z: .5 } });
    scene?.set?.({ origin: { x: task.subject.x, y: 0, z: task.subject.z }, actors });
  }
  function setZoom(mm) {
    if (!Number.isFinite(mm) || frame.disposed) return;
    const bounded = Math.max(task.zoom.minMm, Math.min(task.zoom.maxMm, mm));
    camera?.setPose?.({ camera: { fov: 2 * Math.atan(task.geometry.sensorHeightMm / (2 * bounded)) * 180 / Math.PI } }); update();
  }
  frame.listen(zoom, 'input', () => setZoom(Number(zoom.value)));
  frame.listen(viewfinder, 'wheel', e => { e.preventDefault(); const m = shotMetrics(task, { ...camera?.read?.(), width: root.clientWidth || 1600, height: root.clientHeight || 900 }); setZoom(m.zoomMm + (e.deltaY < 0 ? 1 : -1)); }, { passive: false });
  let pinchDistance = null;
  frame.listen(viewfinder, 'pointerdown', e => { pointers.set(e.pointerId, { x: e.clientX, y: e.clientY }); viewfinder.setPointerCapture?.(e.pointerId); });
  frame.listen(viewfinder, 'pointermove', e => {
    if (!pointers.has(e.pointerId) || frame.disposed) return;
    const before = pointers.get(e.pointerId); pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()], d = Math.hypot(a.x - b.x, a.y - b.y), current = camera?.read?.();
      if (pinchDistance && current) setZoom(task.geometry.sensorHeightMm / (2 * Math.tan(current.camera.fov * Math.PI / 360)) * d / pinchDistance);
      pinchDistance = d;
    } else {
      const c = camera?.read?.()?.camera;
      if (c) { const yaw = Math.atan2(2 * (c.qx * c.qz + c.qw * c.qy), 1 - 2 * (c.qx * c.qx + c.qy * c.qy)) + (e.clientX - before.x) * .004; camera?.setPose?.({ camera: { qx: 0, qy: Math.sin(yaw / 2), qz: 0, qw: Math.cos(yaw / 2) } }); }
    }
  });
  const pointerEnd = e => { pointers.delete(e.pointerId); pinchDistance = null; };
  frame.listen(viewfinder, 'pointerup', pointerEnd); frame.listen(viewfinder, 'pointercancel', pointerEnd);
  root.tabIndex = 0;
  frame.listen(options.input?.target || root, 'keydown', e => {
    if (e.repeat || frame.disposed || completed) return;
    if (e.code === 'Escape') { e.preventDefault(); frame.cancel(); }
    else if (/^Digit[123]$/.test(e.code)) { e.preventDefault(); choosePose(Number(e.code.slice(-1)) - 1); }
    else if (e.code === 'Space') { e.preventDefault(); openCamera(); }
    else if (e.code === 'Enter') { e.preventDefault(); finish(); }
    else if (e.code === 'KeyT') root.querySelector('[data-service-action="tripod"]')?.click?.();
    else if (['KeyW', 'KeyA', 'KeyS', 'KeyD'].includes(e.code)) {
      e.preventDefault(); const read = camera?.read?.(); if (!read) return;
      const c = read.camera, yaw = Math.atan2(2 * (c.qx * c.qz + c.qw * c.qy), 1 - 2 * (c.qx * c.qx + c.qy * c.qy)), forward = e.code === 'KeyW' ? -1 : e.code === 'KeyS' ? 1 : 0, side = e.code === 'KeyA' ? -1 : e.code === 'KeyD' ? 1 : 0;
      const dx = Math.sin(yaw) * forward + Math.cos(yaw) * side, dz = Math.cos(yaw) * forward - Math.sin(yaw) * side;
      camera.setPose?.({ camera: { x: c.x + dx, z: c.z + dz }, position: { x: read.position.x + dx, z: read.position.z + dz } }); update();
    }
  });
  function update() {
    if (frame.disposed) return;
    if (clock.now() > task.maxDurationMs) { frame.dispose(); return; }
    frame.update(clock.now()); frame.setStep(copy(PHOTO_COPY.attempts, { count: number.format(attempts), max: number.format(task.maxShots) }));
    if (task.tour && sceneBucket !== Math.floor(clock.now() / task.tour.task.sim.stepMs)) { sceneBucket = Math.floor(clock.now() / task.tour.task.sim.stepMs); updateScene(); }
    for (let i = 0; i < poseButtons.length; i++) poseButtons[i].setAttribute('aria-pressed', String(poseIndex === i));
    if (tripodButton) { tripodButton.textContent = copy(tripod ? PHOTO_COPY.tripodFold : PHOTO_COPY.tripodSetup); tripodButton.setAttribute('aria-pressed', String(tripod)); }
    shoot.disabled = completed || poseIndex === null || attempts >= task.maxShots || !!pending; deliver.disabled = completed || selected === null || clock.now() < task.durationMs;
    const current = camera?.read?.(), snapshot = current || task.view, encoded = encodeShot({ ...snapshot, width: root.clientWidth || 1600, height: root.clientHeight || 900 }, Math.min(attempts + 1, task.maxShots));
    const decoded = decodeShot(encoded), m = shotMetrics(task, { ...decoded, atMs: Math.round(clock.now()) }, { poseIndex, tripod });
    // Reuse G16's existing roll magnitude and this update's camera snapshot.
    // The sign of camera-local world-up gives the screen direction; invalid or
    // unavailable geometry leaves a neutral guide without changing scoring.
    const c = decoded.camera, upX = c ? 2 * (c.qx * c.qy + c.qz * c.qw) : 0;
    const roll = current && m.distance > 0 && Number.isFinite(m.horizonDeg) ? m.horizonDeg * (upX < 0 ? -1 : 1) : 0;
    if (roll !== guideRoll) { guideRoll = roll; horizon.style.setProperty('--g6-photo-roll', `${roll}deg`); }
    if (Number.isFinite(m.zoomMm)) { zoom.value = String(m.zoomMm); zoomLabel.firstChild && (zoomLabel.firstChild.textContent = copy(PHOTO_COPY.zoom, { value: number.format(m.zoomMm) })); }
    light.textContent = copy(PHOTO_COPY.liveLight, { direction: lightName(m.lightClass), level: copy(m.levelRow ? PHOTO_COPY.horizonLevel : PHOTO_COPY.horizonTilted) });
    strip.setAttribute('aria-label', selected ? copy(PHOTO_COPY.selectedShot, { count: number.format(selected) }) : copy(PHOTO_COPY.noShots));
  }
  updateScene(); update(); root.focus?.();
  return Object.freeze({ update, dispose: frame.dispose, setSettings: frame.setSettings,
    inspect: () => ({ disposed: frame.disposed, completed, attempts, recorded: log.length, retainedCaptures: captures.size, listenerActive, selected }),
    qaPlan({ input: mode = 'keyboard' } = {}) {
      const plan = [], add = (code, action, atMs, count) => plan.push({ atMs, cueAtMs: plan.length ? undefined : task.poseCue.scheduledMs, type: mode === 'keyboard' ? 'key' : 'tap', code, selector: `[data-service-action="${action}"]`, waitForLogCount: count });
      add(`Digit${task.brief.poseIndex + 1}`, `pose-${task.brief.poseIndex}`, task.poseCue.targetAtMs, 1);
      let next = task.poseCue.targetAtMs + 1753, n = 1;
      if (task.brief.tripod) { add('KeyT', 'tripod', next, ++n); next += 1753; }
      add('Space', 'camera', next, ++n);
      plan.push({ cueAtMs: task.delivery.scheduledMs, atMs: task.delivery.targetAtMs, type: mode === 'keyboard' ? 'key' : 'tap', code: 'Enter', selector: '[data-service-action="deliver"]', waitForLogCount: n + 1 });
      return plan;
    },
  });
}

export { mountPhoto as mount };
