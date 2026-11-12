import { createServiceFrame } from './frame.js';
import { mechanicPlugin } from '../../shared/v2/jobs/service/mechanic.js';
import { SERVICE_DESIGN } from '../../shared/v2/jobs/service/design.js';

// Leaf-owned copy only. IDs and the scorer's Vietnamese engine values stay intact.
const COPY = Object.freeze({
  jobName: { vi: 'Sửa xe', en: 'Mechanic' },
  ranks: {
    hoc_viec: { vi: 'Học việc', en: 'Apprentice' },
    tho: { vi: 'Thợ', en: 'Technician' },
    tho_ca: { vi: 'Thợ cả', en: 'Senior technician' },
    chu: { vi: 'Chủ', en: 'Owner' },
  },
  parts: {
    bugi: { vi: 'Bugi', en: 'Spark plug' },
    loc_gio: { vi: 'Lọc gió', en: 'Air filter' },
    ac_quy: { vi: 'Ắc quy', en: 'Battery' },
    xich_nhong: { vi: 'Xích nhông', en: 'Chain and sprocket' },
    ma_phanh: { vi: 'Má phanh', en: 'Brake pads' },
    sam_lop: { vi: 'Săm lốp', en: 'Inner tube and tyre' },
    bong_den: { vi: 'Bóng đèn', en: 'Light bulb' },
    day_ga: { vi: 'Dây ga', en: 'Throttle cable' },
    bo_che_hoa_khi: { vi: 'Chế hòa khí', en: 'Carburettor' },
    dau_may: { vi: 'Dầu máy', en: 'Engine oil' },
    day_curoa: { vi: 'Dây curoa', en: 'Drive belt' },
    ma_phanh_oto: { vi: 'Má phanh ô tô', en: 'Car brake pads' },
    ac_quy_oto: { vi: 'Ắc quy ô tô', en: 'Car battery' },
    dai_cam: { vi: 'Đai cam', en: 'Timing belt' },
  },
  verbs: {
    diagnose: { vi: 'Chẩn đoán', en: 'Diagnose' },
    remove: { vi: 'Tháo', en: 'Remove' },
    patch: { vi: 'Vá săm', en: 'Patch tube' },
    pump: { vi: 'Bơm', en: 'Inflate' },
    replace: { vi: 'Thay', en: 'Replace' },
    assemble: { vi: 'Lắp', en: 'Assemble' },
    torque: { vi: 'Siết', en: 'Tighten' },
    test_engine: { vi: 'Chạy thử', en: 'Test engine' },
  },
  symptoms: {
    blueSmoke: { vi: 'Khói xanh', en: 'Blue smoke' },
    blackSmoke: { vi: 'Khói đen', en: 'Black smoke' },
    hardStart: { vi: 'Khó nổ', en: 'Hard to start' },
    rattling: { vi: 'Tiếng lạch cạch', en: 'Rattling noise' },
    lowTyre: { vi: 'Lốp non', en: 'Underinflated tyre' },
    unlit: { vi: 'Đèn không sáng', en: 'Light does not turn on' },
    brakes: { vi: 'Phanh kêu', en: 'Squeaking brakes' },
  },
  engine: {
    untested: { vi: 'Chưa chạy thử', en: 'Not tested' },
    smooth: { vi: 'Êm', en: 'Smooth' },
    vibrating: { vi: 'Rung', en: 'Vibrating' },
    rattling: { vi: 'Lạch cạch', en: 'Rattling' },
  },
  mutedNote: { vi: 'Tắt âm vẫn chơi được', en: 'Playable with sound off' },
  bench: { vi: 'Bàn sửa xe', en: 'Repair bench' },
  chooseFault: { vi: 'Chọn chỗ hỏng', en: 'Choose the faulty part' },
  diagnoseHint: { vi: 'chọn chỗ hỏng', en: 'choose the faulty part' },
  tolerance: { vi: 'Chuẩn ±{perfect}° · cung {arc}°', en: 'Perfect ±{perfect}° · arc {arc}°' },
  part: { vi: 'Bộ phận', en: 'Part' },
  choosePart: { vi: 'Chọn bộ phận', en: 'Choose part' },
  keyControl: { vi: '{action} · {key}', en: '{action} · {key}' },
  hold: { vi: 'Giữ để siết', en: 'Hold to tighten' },
  release: { vi: 'Nhả để dừng siết', en: 'Release to stop' },
  tapHold: { vi: 'Chạm để siết', en: 'Tap to tighten' },
  tapRelease: { vi: 'Chạm để nhả', en: 'Tap to release' },
  startEngine: { vi: 'Đề máy', en: 'Start engine' },
  symptomButton: { vi: 'Dấu hiệu', en: 'Symptoms' },
  rotate: { vi: 'Xoay', en: 'Rotate' },
  symptomHeading: { vi: 'Triệu chứng cần kiểm tra', en: 'Symptoms to check' },
  step: { vi: 'Bước {current}/{total}', en: 'Step {current}/{total}' },
  completion: { vi: 'Xong ca · máy {engine}', en: 'Shift complete · engine {engine}' },
  wait: { vi: 'Chờ cue · quan sát triệu chứng', en: 'Wait for cue · observe symptoms' },
  instruction: { vi: '{action} · {part}', en: '{action} · {part}' },
  orderStep: { vi: '{action} {part}', en: '{action} {part}' },
  diagnoseFirst: { vi: 'Chẩn đoán trước khi tháo · triệu chứng luôn có chữ', en: 'Diagnose before disassembly · symptoms are always written' },
  done: { vi: 'Xong', en: 'Done' },
  loose: { vi: 'Lỏng', en: 'Loose' },
  goodTorque: { vi: 'Đủ lực', en: 'Good torque' },
  overTight: { vi: 'Quá lực ×', en: 'Over-tight ×' },
  angle: { vi: 'Kim {angle} độ · Đủ lực {from} đến {to} độ', en: 'Pointer {angle} degrees · Good torque {from} to {to} degrees' },
  unknownPart: { vi: 'Bộ phận chưa rõ: {id}', en: 'Unknown part: {id}' },
  untranslatedSymptom: { vi: 'Dấu hiệu chưa dịch: {text}', en: 'Untranslated symptom: {text}' },
  unknownEngine: { vi: 'Trạng thái máy chưa rõ: {state}', en: 'Unknown engine state: {state}' },
});

export function mountMechanic(options) {
  const { root, task, runner, clock, input, assets, sfx, camera, scene } = options || {};
  if (task?.kind !== 'service_task' || task.jobId !== 'sua_xe' || !Array.isArray(task.steps) || mechanicPlugin.score([], task).flags.includes('invalid_task')) throw new TypeError('invalid_mechanic_task');
  const lang = options.lang === 'en' ? 'en' : 'vi', text = pair => pair[lang];
  const format = (pair, values) => text(pair).replace(/\{([a-z]+)\}/g, (_match, key) => String(values[key]));
  const numbers = new Intl.NumberFormat(lang === 'en' ? 'en-US' : 'vi-VN', { maximumFractionDigits: 20 });
  const partName = id => Object.hasOwn(COPY.parts, id) ? text(COPY.parts[id]) : format(COPY.unknownPart, { id });
  const verb = action => text(COPY.verbs[action]);
  const keyControl = (action, key) => format(COPY.keyControl, { action, key });
  const engineName = state => {
    const pair = Object.values(COPY.engine).find(pair => pair.vi === state);
    return pair ? text(pair) : format(COPY.unknownEngine, { state });
  };
  const symptomCopy = task.symptoms.map(symptom => {
    const pair = Object.values(COPY.symptoms).find(pair => pair.vi === symptom);
    return pair ? text(pair) : format(COPY.untranslatedSymptom, { text: symptom });
  });
  const jobName = SERVICE_DESIGN.rows.find(row => row.id === task.jobId)?.name;
  const title = (jobName?.[lang] || text(COPY.jobName)) + ' · ' + text(COPY.ranks[task.rank]);
  const frame = createServiceFrame({ ...options, title, cameraPreset: task.cameraPreset }), doc = root.ownerDocument, keyboard = input?.target || root;
  const make = (tag, className, text) => { const e = doc.createElement(tag); e.className = className; if (text !== undefined) e.textContent = text; return e; };
  const button = (action, text, parent, primary = true) => { const e = make('button', primary ? 'g6-action' : 'g6-secondary', text); e.type = 'button'; e.setAttribute('data-service-action', action); parent.append(e); return e; };
  if (!doc.head.querySelector('[data-g6-mechanic-css]')) { const link = make('link', ''); link.rel = 'stylesheet'; link.href = new URL('../../../css/v2/service_mechanic.css', import.meta.url).href; link.setAttribute('data-g6-mechanic-css', ''); doc.head.append(link); }
  for (const prop of task.props) frame.own(assets?.acquire?.(prop.id));
  const actor = (id, kind, position, size) => ({ id, kind, position, size });
  const propSize = p => Array.isArray(p.dims) ? { x: p.dims[0], y: p.dims[2], z: p.dims[1] } : { x: p.dims?.dia || p.dims?.l || .35, y: p.dims?.h || .2, z: p.dims?.dia || .25 };
  scene?.set?.({ origin: { x: 0, y: 0, z: 0 }, actors: [
    actor('mechanic', 'player', { x: -1.3, y: .9, z: 0 }, { x: .5, y: 1.8, z: .4 }),
    actor('customer', 'npc', { x: 1.6, y: .9, z: -1.6 }, { x: .5, y: 1.8, z: .4 }),
    actor('vehicle', 'prop', { x: 0, y: .6, z: 0 }, task.vehicle === 'motorbike' ? { x: .6, y: 1.1, z: 1.9 } : { x: 2.6, y: 1.4, z: 5 }),
    ...task.props.map((p, i) => actor('tool_' + p.id, 'prop', { x: -1.6 + (i % 5) * .7, y: .25, z: 1.8 + Math.floor(i / 5) * .5 }, propSize(p))),
  ] });
  const gauge = make('aside', 'g6-mech-gauge'), symptoms = make('div', 'g6-mech-symptoms', symptomCopy.join(' · ')), engine = make('div', 'g6-mech-engine', text(COPY.engine.untested));
  gauge.setAttribute('data-service-slot', 'gaugeSide'); gauge.append(symptoms, engine); frame.body.append(gauge);
  const hint = make('div', 'g6-mech-hint'), work = make('section', 'g6-mech-work'), note = make('p', 'g6-mech-note', text(COPY.mutedNote));
  hint.setAttribute('role', 'status'); work.setAttribute('aria-label', text(COPY.bench)); frame.body.append(hint, work);
  const ring = make('div', 'g6-mech-torque'), needle = make('i', 'g6-mech-needle'), ringWord = make('strong', 'g6-mech-ring-word', text(COPY.chooseFault));
  ring.setAttribute('role', 'img'); ring.append(needle, ringWord);
  const tolerance = make('p', 'g6-mech-tolerances', format(COPY.tolerance, { perfect: numbers.format(task.tolerances.torque.perfect.predicates.find(p => p.metric === 'torqueErrorDeg').value), arc: numbers.format(task.torque.arcWidthDeg) }));
  const partLabel = make('label', 'g6-mech-picker', text(COPY.part)), select = make('select', ''); select.setAttribute('aria-label', text(COPY.choosePart)); select.setAttribute('data-service-action', 'part');
  for (const part of task.parts) { const opt = make('option', '', partName(part)); opt.value = part; select.append(opt); }
  select.value = task.parts[0]; partLabel.append(select);
  const order = make('p', 'g6-mech-order'), controls = make('div', 'g6-mech-controls');
  const act = button('repair', keyControl(verb('diagnose'), 'Enter'), controls), hold = button('torque', keyControl(text(COPY.hold), 'T'), controls);
  work.append(note, ring, tolerance, partLabel, order, controls);
  const auxiliary = make('div', 'g6-mech-aux'); frame.body.append(auxiliary);
  const test = button('engine', text(COPY.startEngine), auxiliary), symptomButton = button('symptoms', text(COPY.symptomButton), auxiliary), rotate = button('rotate', text(COPY.rotate), auxiliary);
  const symptomCard = make('section', 'g6-mech-symptom-card'), symptomList = make('ul', 'g6-mech-symptom-list');
  for (const symptom of symptomCopy) symptomList.append(make('li', '', symptom));
  symptomCard.append(make('strong', '', text(COPY.symptomHeading)), symptomList); frame.body.append(symptomCard);
  symptomButton.setAttribute('aria-expanded', String(!symptoms.hidden)); symptomCard.hidden = symptoms.hidden;
  symptomCard.setAttribute('aria-hidden', String(symptomCard.hidden));
  const toggleSymptoms = () => {
    symptoms.hidden = !symptoms.hidden; symptomCard.hidden = symptoms.hidden;
    symptomButton.setAttribute('aria-expanded', String(!symptoms.hidden));
    symptomCard.setAttribute('aria-hidden', String(symptomCard.hidden));
  };
  const log = []; let finished = false, yaw = 0, lastCue = null, localHold = null, feedbackAtMs = -Infinity;
  const progress = () => mechanicPlugin.score(log, task);
  const current = () => task.steps[progress().state?.stepIndex ?? 0];
  function cue(step, detail) { return Math.max(step.scheduledMs, detail.state.previousAtMs < 0 ? 0 : detail.state.previousAtMs + task.retryDelayMs); }
  function record(kind, step, partId) {
    if (frame.disposed || finished || !step) return false;
    const detail = progress(), atMs = clock.now();
    const scheduledMs = kind === 'release' ? localHold?.cueMs : cue(step, detail);
    if (!Number.isFinite(atMs) || !Number.isFinite(scheduledMs) || atMs <= detail.state.previousAtMs || atMs - scheduledMs < task.validation.minReactionMs || atMs > task.maxDurationMs) return false;
    const event = { atMs, reactionMs: atMs - scheduledMs, kind, payload: { stepId: step.id, partId } };
    // The runner may refuse an action; only an accepted event enters local state.
    const after = mechanicPlugin.score([...log, event], task);
    if (!after.state) { frame.feedback('soft_fail'); return false; }
    runner.record(event); log.push(event);
    if (kind === 'press') localHold = { atMs, cueMs: scheduledMs, partId };
    else if (kind === 'release') localHold = null;
    const grade = kind === 'diagnose' ? (after.state.stepIndex ? after.beats[0].grade : 'miss') : kind === 'release' ? after.beats[1].grade : after.state.failedOrder ? 'soft_fail' : 'step_done';
    if (kind !== 'press') { frame.feedback(grade, { step: verb(step.action) }); feedbackAtMs = atMs; }
    frame.setQuality(after.quality);
    if (kind === 'test_engine' && after.state.completed) {
      engine.textContent = engineName(after.state.engine);
      sfx?.play?.(after.state.engine === COPY.engine.smooth.vi ? 'sfx-engine-start-good' : 'sfx-engine-start-bad', { atMs });
      finished = true; frame.feedback('task_done'); runner.finish();
    }
    update(); return true;
  }
  const perform = () => { const step = current(); if (step && !['torque', 'test_engine'].includes(step.action)) record(step.action, step, select.value); };
  frame.listen(act, 'click', perform);
  frame.listen(test, 'click', () => { const step = current(); if (step?.action === 'test_engine') record('test_engine', step, step.partId); });
  const holdHandle = frame.bindHold(hold, {
    keyCodes: ['KeyT'], target: keyboard,
    onPress() { const step = current(); if (step?.action === 'torque') record('press', step, step.partId); },
    onRelease() {
      const step = current();
      if (localHold && clock.now() > localHold.atMs) record('release', step, localHold.partId);
      else if (localHold) frame.cancel();
    },
  });
  const blur = () => { holdHandle.release(); pointers.clear(); dragX = null; };
  frame.listen(hold, 'blur', blur);
  frame.listen(keyboard, 'blur', blur);
  if (doc.defaultView && doc.defaultView !== keyboard) frame.listen(doc.defaultView, 'blur', blur);
  if (doc.addEventListener) frame.listen(doc, 'visibilitychange', () => { if (doc.hidden) blur(); });
  frame.listen(symptomButton, 'click', toggleSymptoms);
  function orbit(delta) {
    if (frame.disposed) return;
    yaw += delta; camera?.setPose?.({ camera: { x: Math.sin(yaw) * 5, y: 2.6, z: Math.cos(yaw) * 5, qx: 0, qy: Math.sin(yaw / 2), qz: 0, qw: Math.cos(yaw / 2) } });
  }
  frame.listen(rotate, 'click', () => orbit(Math.PI / 8));
  const pointers = new Map(); let dragX = null;
  frame.listen(work, 'pointerdown', e => { pointers.set(e.pointerId, e.clientX); if (e.button === 2 || pointers.size === 2) dragX = e.clientX; });
  frame.listen(work, 'pointermove', e => { if (dragX !== null && (e.buttons === 2 || pointers.size >= 2)) { orbit((e.clientX - dragX) / 150); dragX = e.clientX; } });
  const clearPointer = e => { pointers.delete(e.pointerId); dragX = null; };
  frame.listen(work, 'pointerup', clearPointer); frame.listen(work, 'pointercancel', clearPointer); frame.listen(work, 'contextmenu', e => e.preventDefault());
  frame.own(() => { pointers.clear(); dragX = null; localHold = null; });
  frame.listen(keyboard, 'keydown', e => {
    if (e.repeat) return;
    if (e.code === 'Escape') { e.preventDefault(); frame.cancel(); }
    else if (e.code === 'Enter') { e.preventDefault(); perform(); }
    else if (e.code === 'Space') { e.preventDefault(); const step = current(); if (step?.action === 'test_engine') record('test_engine', step, step.partId); }
    else if (e.code === 'KeyR') { e.preventDefault(); orbit(Math.PI / 8); }
    else if (e.code === 'KeyS') { e.preventDefault(); toggleSymptoms(); }
  });
  function update() {
    if (frame.disposed) return;
    const now = clock.now(); frame.update(now);
    const feedback = frame.element.querySelector('.g6-feedback'), recent = now - feedbackAtMs <= 2500;
    feedback.hidden = !recent; hint.hidden = recent;
    const detail = progress(), step = task.steps[detail.state.stepIndex];
    frame.setStep(format(COPY.step, { current: numbers.format(Math.min(detail.state.stepIndex + 1, task.steps.length)), total: numbers.format(task.steps.length) }));
    const active = step && now >= (localHold?.cueMs ?? cue(step, detail));
    hint.textContent = finished ? format(COPY.completion, { engine: engineName(detail.state.engine) }) : !active ? text(COPY.wait) : format(COPY.instruction, { action: verb(step.action), part: step.action === 'diagnose' ? text(COPY.diagnoseHint) : partName(step.partId) });
    order.textContent = detail.state.stepIndex ? task.steps.slice(1).map(s => format(COPY.orderStep, { action: verb(s.action), part: partName(s.partId) })).join(' → ') : text(COPY.diagnoseFirst);
    act.hidden = !step || ['torque', 'test_engine'].includes(step.action); act.disabled = !active || finished;
    act.textContent = keyControl(step ? verb(step.action) : text(COPY.done), 'Enter');
    partLabel.hidden = !step || ['torque', 'test_engine'].includes(step.action);
    hold.hidden = step?.action !== 'torque'; hold.disabled = !active || finished;
    hold.textContent = keyControl(text(localHold ? (frame.settings.tapToHold ? COPY.tapRelease : COPY.release) : frame.settings.tapToHold ? COPY.tapHold : COPY.hold), 'T');
    test.disabled = step?.action !== 'test_engine' || now < task.durationMs || finished;
    const arc = task.steps.find(s => s.action === 'torque');
    ring.style.setProperty('--arc-start', String(arc.arcCenterDeg - task.torque.arcWidthDeg / 2) + 'deg');
    ring.style.setProperty('--arc-end', String(arc.arcCenterDeg + task.torque.arcWidthDeg / 2) + 'deg');
    const angle = localHold ? task.torque.startDeg + Math.min(task.torque.rotationDeg, task.torque.rotationDeg * (now - localHold.atMs) / task.torque.rotationMs) : task.torque.startDeg;
    needle.style.transform = 'rotate(' + angle + 'deg)';
    ringWord.textContent = step?.action === 'torque' ? text(angle < arc.arcCenterDeg - task.torque.arcWidthDeg / 2 ? COPY.loose : angle <= arc.arcCenterDeg + task.torque.arcWidthDeg / 2 ? COPY.goodTorque : COPY.overTight) : finished ? engineName(detail.state.engine) : text(COPY.chooseFault);
    ring.setAttribute('aria-label', format(COPY.angle, { angle: numbers.format(Math.round(angle)), from: numbers.format(arc.arcCenterDeg - task.torque.arcWidthDeg / 2), to: numbers.format(arc.arcCenterDeg + task.torque.arcWidthDeg / 2) }));
    if (active && lastCue !== step.id) { lastCue = step.id; sfx?.play?.(step.action === 'pump' ? 'sfx-air-compressor' : step.action === 'diagnose' && task.work === 'patch_pump' ? 'sfx-tyre-bubbles' : 'sfx-bolt-click', { atMs: now }); }
  }
  root.tabIndex = 0; update(); root.focus?.();
  return Object.freeze({ update, dispose: frame.dispose, setSettings: frame.setSettings,
    inspect: () => ({ disposed: frame.disposed, holding: Boolean(localHold), recorded: log.length, completed: finished, yaw }),
    qaPlan({ input: mode = 'keyboard' } = {}) {
      const plan = mode === 'keyboard' ? [] : [{ type: 'tap', selector: '[data-service-action="tap-to-hold"]', atMs: 0 }]; let count = 0;
      for (const step of task.steps) {
        if (step.action === 'torque') {
          plan.push({ type: mode === 'keyboard' ? 'keyDown' : 'pointerDown', code: 'KeyT', pointer: 'touch', selector: '[data-service-action="torque"]', cueAtMs: step.scheduledMs, atMs: step.targetAtMs, waitForLogCount: ++count });
          if (mode !== 'keyboard') plan.push({ type: 'pointerUp', pointer: 'touch', selector: '[data-service-action="torque"]', atMs: step.targetAtMs, waitForLogCount: count });
          plan.push({ type: mode === 'keyboard' ? 'keyUp' : 'pointerDown', code: 'KeyT', pointer: 'touch', selector: '[data-service-action="torque"]', atMs: step.targetAtMs + step.arcCenterDeg / task.torque.rotationDeg * task.torque.rotationMs, waitForLogCount: ++count });
          if (mode !== 'keyboard') plan.push({ type: 'pointerUp', pointer: 'touch', selector: '[data-service-action="torque"]', atMs: step.targetAtMs + step.arcCenterDeg / task.torque.rotationDeg * task.torque.rotationMs, waitForLogCount: count });
        } else {
          if (step.action !== 'test_engine') plan.push({ type: 'select', selector: '[data-service-action="part"]', value: step.partId, cueAtMs: step.scheduledMs, atMs: step.targetAtMs - 1 });
          plan.push({ type: mode === 'keyboard' ? 'key' : 'tap', code: step.action === 'test_engine' ? 'Space' : 'Enter', selector: '[data-service-action="' + (step.action === 'test_engine' ? 'engine' : 'repair') + '"]', cueAtMs: step.scheduledMs, atMs: step.targetAtMs, waitForLogCount: ++count });
        }
      }
      return plan;
    },
  });
}

export { mountMechanic as mount };
