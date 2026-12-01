import { SERVICE_DESIGN } from '../../shared/v2/jobs/service/design.js';

const FRAME_COPY = {
  cancel: { vi: 'Bỏ ca · Esc', en: 'Leave shift · Esc' },
  leftOn: { vi: 'Tay trái: bật', en: 'Left-handed: on' },
  leftOff: { vi: 'Tay trái: tắt', en: 'Left-handed: off' },
  holdOn: { vi: 'Chạm để giữ: bật', en: 'Tap to hold: on' },
  holdOff: { vi: 'Chạm để giữ: tắt', en: 'Tap to hold: off' },
  feedback: {
    perfect: { vi: 'Chuẩn!', en: 'Perfect!' },
    good: { vi: 'Khá', en: 'Good' },
    ok: { vi: 'Được', en: 'OK' },
    miss: { vi: 'Lệch', en: 'Miss' },
    soft_fail: { vi: 'Hỏng một chút', en: 'Small mistake' },
    streak: { vi: 'Liền tay ×{n}', en: 'Streak ×{n}' },
    step_done: { vi: 'Xong {step}', en: 'Done {step}' },
    task_done: { vi: 'Xong ca!', en: 'Shift complete!' },
  },
};

// G6_SERVICE_CONTRACT_V1. G14 owns the kit; this module owns job composition only.
export function createServiceFrame(options) {
  const { root, task, kit, clock, runner, camera, scene, assets, sfx, bowEye, tier = 1 } = options || {};
  if (!root?.ownerDocument || !task || typeof clock?.now !== 'function' || !runner || !['record', 'finish', 'cancel'].every(k => typeof runner[k] === 'function') || !kit?.render || !['MiniGameFrame', 'QualityMeter', 'ShiftTimer'].every(k => typeof kit.render[k] === 'function') || !['update', 'glyph', 'ensureCss'].every(k => typeof kit[k] === 'function')) throw new TypeError('invalid_service_mount');
  const lang = options.lang === 'en' ? 'en' : 'vi';
  const doc = root.ownerDocument, cleanups = [], cleanupErrors = [];
  let disposed = false, cancelled = false, lastMs = -1;
  const settings = { leftHanded: false, tapToHold: false, reducedMotion: false, ...options.settings };
  const make = (tag, className, text) => { const el = doc.createElement(tag); el.className = className; if (text !== undefined) el.textContent = text; return el; };
  const title = options.title || SERVICE_DESIGN.rows.find(j => j.id === task.jobId)?.name[lang] || task.jobId;
  kit.ensureCss();
  if (!doc.head.querySelector?.('[data-g6-service-css]')) {
    const link = doc.createElement('link'); link.rel = 'stylesheet'; link.href = new URL('../../../css/v2/service.css', import.meta.url).href;
    link.setAttribute('data-g6-service-css', ''); doc.head.append(link);
  }
  const header = make('header', 'g6-header'), body = make('div', 'g6-body'), footer = make('footer', 'g6-footer');
  const chip = make('div', 'g6-job-chip', title), step = make('div', 'g6-step', '');
  chip.setAttribute('data-service-slot', 'jobChip'); step.setAttribute('data-service-slot', 'step');
  chip.append(kit.glyph('d1-app-viec-lam', { size: 20, label: title }));
  const timerModel = elapsed => {
    const remainingMs = Math.max(0, task.durationMs - elapsed), remainingS = Math.ceil(remainingMs / 1000);
    return { remainingS, secondsLeft: remainingS, remainingMs, elapsedMs: elapsed, durationMs: task.durationMs, provisional: true };
  };
  const qualityModel = quality => ({ quality, value: quality, min: task.grades?.miss ?? SERVICE_DESIGN.scoring.grades.miss, max: task.grades?.perfect ?? SERVICE_DESIGN.scoring.grades.perfect, estimate: true, provisional: true });
  // Kit updates repaint their roots, including className. Keep layout on our nodes.
  const timerElement = kit.render.ShiftTimer(timerModel(0)), qualityElement = kit.render.QualityMeter(qualityModel(task.grades?.miss ?? SERVICE_DESIGN.scoring.grades.miss));
  const timer = make('div', 'g6-timer'), quality = make('div', 'g6-quality');
  timer.append(timerElement); quality.append(qualityElement);
  timer.setAttribute('data-service-slot', 'timer'); quality.setAttribute('data-service-slot', 'quality');
  header.append(chip, timer, quality, step);
  const leave = make('button', 'g6-secondary g6-leave', FRAME_COPY.cancel[lang]); leave.type = 'button'; leave.setAttribute('data-service-action', 'cancel'); leave.setAttribute('data-service-slot', 'leave');
  const left = make('button', 'g6-secondary', ''), hold = make('button', 'g6-secondary', '');
  for (const b of [left, hold]) b.type = 'button';
  left.setAttribute('data-service-action', 'left-handed'); hold.setAttribute('data-service-action', 'tap-to-hold');
  const settingsRow = make('div', 'g6-settings'); settingsRow.append(left, hold); footer.append(settingsRow);
  const feedbackNode = make('div', 'g6-feedback'); feedbackNode.setAttribute('role', 'status'); feedbackNode.setAttribute('aria-live', 'polite');
  const feedbackShape = make('span', 'g6-feedback-shape'), feedbackWord = make('span', 'g6-feedback-word'); feedbackShape.setAttribute('aria-hidden', 'true'); feedbackNode.append(feedbackShape, feedbackWord);
  const element = kit.render.MiniGameFrame({ title, headerElement: header, bodyElement: body, footerElement: footer,
    // Retain aliases for the original structural G6 harness; G14 uses *Element.
    header, body, footer, provisional: true });
  if (!element || element.nodeType !== 1) throw new TypeError('invalid_kit_element');
  element.className += ' g6-service-frame'; element.setAttribute('data-service-job', task.jobId); element.setAttribute('data-tier', String(tier));
  // The structural harness may omit slot attachment. Real G14 already owns it.
  for (const slot of [header, body, footer]) if (!element.contains(slot)) element.append(slot);
  element.append(leave, feedbackNode); root.append(element);
  const listen = (target, name, fn, opts) => {
    if (disposed) return () => {};
    target.addEventListener(name, fn, opts); let active = true;
    const off = () => { if (active) { active = false; target.removeEventListener(name, fn, opts); } };
    cleanups.push(off); return off;
  };
  const own = handle => {
    if (!handle) return handle;
    if (typeof handle === 'function') cleanups.push(handle);
    else if (typeof handle.dispose === 'function') cleanups.push(() => handle.dispose());
    return handle;
  };
  let cameraHandle, sceneHandle;
  try {
    cameraHandle = own(camera?.enter?.({ root: body, task, preset: options.cameraPreset || null, reducedMotion: settings.reducedMotion }));
    sceneHandle = own(scene?.mount?.({ root: body, task, tier, assets, bowEye, settings: { ...settings } }));
    if (sfx?.stopAll) own(() => sfx.stopAll());
  } catch (error) { dispose(); throw error; }
  function setSettings(patch) {
    if (disposed) return;
    for (const key of ['leftHanded', 'tapToHold', 'reducedMotion']) if (patch && key in patch) settings[key] = Boolean(patch[key]);
    element.setAttribute('data-left-handed', String(settings.leftHanded));
    element.setAttribute('data-tap-to-hold', String(settings.tapToHold));
    element.setAttribute('data-motion', settings.reducedMotion ? 'reduced' : 'full');
    left.textContent = FRAME_COPY[settings.leftHanded ? 'leftOn' : 'leftOff'][lang];
    hold.textContent = FRAME_COPY[settings.tapToHold ? 'holdOn' : 'holdOff'][lang];
    left.setAttribute('aria-pressed', String(settings.leftHanded)); hold.setAttribute('aria-pressed', String(settings.tapToHold));
  }
  function dispose() {
    if (disposed) return { ok: cleanupErrors.length === 0, errors: [...cleanupErrors] };
    disposed = true;
    for (const cleanup of cleanups.reverse()) { try { cleanup(); } catch (e) { cleanupErrors.push(String(e.message || e)); } }
    cleanups.length = 0; element.remove();
    return { ok: cleanupErrors.length === 0, errors: [...cleanupErrors] };
  }
  function cancel() {
    if (disposed || cancelled) return;
    cancelled = true;
    try { runner.cancel({ reason: 'user' }); } finally { dispose(); }
  }
  listen(leave, 'click', cancel);
  listen(left, 'click', () => setSettings({ leftHanded: !settings.leftHanded }));
  listen(hold, 'click', () => setSettings({ tapToHold: !settings.tapToHold }));
  setSettings(settings);
  function bindHold(button, { onPress, onRelease, keyCodes = [], target = options.input?.target || element }) {
    let held = false, owning = false, ownerId;
    const clearOwner = () => {
      if (!owning) return;
      const id = ownerId; owning = false; ownerId = undefined;
      try { button.releasePointerCapture?.(id); } catch {}
    };
    const press = () => { if (!held && !disposed) { held = true; onPress(clock.now()); } };
    const release = () => {
      const wasHeld = held; held = false; clearOwner();
      if (wasHeld) onRelease(clock.now());
    };
    listen(button, 'pointerdown', e => {
      if (owning || disposed) return;
      e.preventDefault(); owning = true; ownerId = e.pointerId;
      try { button.setPointerCapture?.(ownerId); } catch { /* pointer đã hết hiệu lực: vẫn giữ nút, pointerup/cancel sẽ nhả */ }
      if (settings.tapToHold && held) release(); else press();
    });
    listen(button, 'pointerup', e => {
      if (!owning || e.pointerId !== ownerId) return;
      e.preventDefault();
      // The following lostpointercapture must not end a normal tap latch.
      clearOwner(); if (!settings.tapToHold) release();
    });
    const cancelPointer = e => { if (owning && e.pointerId === ownerId) release(); };
    listen(button, 'pointercancel', cancelPointer);
    listen(button, 'lostpointercapture', cancelPointer);
    listen(target, 'keydown', e => { if (!keyCodes.includes(e.code) || e.repeat) return; e.preventDefault(); if (settings.tapToHold && held) release(); else press(); });
    listen(target, 'keyup', e => { if (keyCodes.includes(e.code) && !settings.tapToHold) { e.preventDefault(); release(); } });
    if (typeof doc.defaultView?.addEventListener === 'function') listen(doc.defaultView, 'blur', release);
    if (target !== doc.defaultView) listen(target, 'blur', release);
    if (typeof doc.addEventListener === 'function') listen(doc, 'visibilitychange', () => {
      if (doc.hidden === true || doc.visibilityState === 'hidden') release();
    });
    own(() => { held = false; clearOwner(); });
    return Object.freeze({ release });
  }
  return Object.freeze({ element, body, header, footer, listen, own, bindHold, setSettings, cancel, dispose,
    get disposed() { return disposed; }, get settings() { return { ...settings }; },
    setStep(text) { if (!disposed) step.textContent = text; },
    setQuality(value) { if (!disposed && Number.isFinite(value)) kit.update(qualityElement, qualityModel(value)); },
    feedback(grade, values = {}) {
      if (disposed) return;
      const model = (task.frame || SERVICE_DESIGN.frame).feedback[grade];
      if (!model) throw new TypeError('unknown_feedback_grade');
      if (!/^[a-z][a-z0-9-]*$/.test(model.token)) throw new TypeError('invalid_feedback_token');
      feedbackNode.setAttribute('data-grade', grade); feedbackNode.setAttribute('data-token', model.token);
      feedbackNode.style.setProperty('--g6-feedback-color', `var(--${model.token})`);
      feedbackShape.setAttribute('data-shape', model.shape);
      // Translate only this grade's canonical D5 word. Custom strings and leaf
      // placeholder values stay verbatim; the stored task remains authoritative.
      const copy = FRAME_COPY.feedback[grade];
      const template = lang === 'en' && model.word === copy?.vi ? copy.en : model.word;
      feedbackWord.textContent = template.replace(/\{([a-z]+)\}/g, (_match, key) => typeof values[key] === 'string' || Number.isFinite(values[key]) ? String(values[key]) : '');
      if (model.sfx) sfx?.play?.(model.sfx, { grade, atMs: clock.now() });
    },
    update(elapsedMs = clock.now()) {
      if (disposed) return;
      if (!Number.isFinite(elapsedMs) || elapsedMs < 0 || elapsedMs < lastMs) throw new RangeError('nonmonotonic_service_clock');
      lastMs = elapsedMs; kit.update(timerElement, timerModel(elapsedMs));
      cameraHandle?.update?.(elapsedMs); sceneHandle?.update?.(elapsedMs, { ...settings });
    },
  });
}
