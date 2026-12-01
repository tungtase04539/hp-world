import { PORT_DESIGN } from '../../shared/v2/jobs/port/design.js';
import { createRecorder, qualityFromBeats } from '../../shared/v2/jobs/port/common.js';
import { createStevedoreReplay, createStevedoreCueProvider, stevedorePlacement, stevedorePlugin } from '../../shared/v2/jobs/port/stevedore.js';
import { createPortFrame } from './frame.js';
import { createStevedoreProps } from './stevedore_props.js';

const styles = new WeakMap(), noop = Object.freeze(() => {});
function css(doc) {
  let item = styles.get(doc);
  if (!item) {
    const link = doc.createElement('link'); link.rel = 'stylesheet'; link.href = new URL('../../../css/v2/port/stevedore.css', import.meta.url).href;
    link.dataset.portCss = 'stevedore'; doc.head.append(link); item = { link, count: 0 }; styles.set(doc, item);
  }
  item.count++;
  return () => { if (--item.count === 0) { item.link.remove(); styles.delete(doc); } };
}
const disabled = Object.freeze({ update: noop, resize: noop, dispose: noop, snapshot: () => null });

export const mountStevedore = Object.freeze((options = {}) => {
  if (!options.enabled || options.signal?.aborted) return disabled;
  const { task, host = {}, clock, design = PORT_DESIGN, profile = 'T1', signal } = options;
  if (typeof clock?.nowMs !== 'function') throw TypeError('clock_required');
  const sim = createStevedoreReplay(task);
  let disposed = false, cancelled = false, resultSent = false, frame, props, dropCss, releaseCamera;
  let now = 0, previousPreset, cameraAlt = false, stickPointer = null, stickStart, aimPointer = null, aimStart, forkSlider;
  const removers = [], held = new Set(), liftOwners = new Set(), pointerHolds = new Map(), keyHeld = new Set();
  const accepted = event => { sim.enqueue([event]); host.onEvent?.(event); };
  const recorder = host.recorder ?? createRecorder({ task, submit: host.submit ?? {}, cueProvider: createStevedoreCueProvider(task),
    isCaughtUp: () => { const s = sim.snapshot(); return s.caughtUp && s.queued === 0; } });
  const record = (kind, payload) => {
    if (disposed || cancelled) return { ok: false, code: 'disposed' };
    const result = recorder.record({ atMs: clock.nowMs(), kind, payload });
    if (result.ok) accepted(result.event);
    else if (result.code === 'overflow' || result.code === 'incomplete') {
      frame?.update({ hint: 'Nhật ký đã đầy. Hãy thử lại.' }); cancel('overflow');
    }
    return result;
  };
  function releaseHolds(reason) {
    held.clear(); liftOwners.clear(); keyHeld.clear(); pointerHolds.clear(); stickPointer = aimPointer = null;
    if (forkSlider) forkSlider.value = 0;
    let safe = true;
    // Cancel before releasing lift: loss of focus must never place a load by accident.
    if (recorder.snapshot().held.some(h => h.payload.c === 'lift')) {
      const cancelledLoad = recorder.record({ atMs: clock.nowMs(), kind: 'tap', payload: { c: 'cancel', id: 'load' } });
      if (cancelledLoad.ok) accepted(cancelledLoad.event);
      else safe = false;
    }
    const released = recorder.releaseAll(clock.nowMs()); for (const e of released.events) accepted(e);
    host.actor?.releaseHolds?.(reason);
    return safe;
  }
  const dispose = () => {
    if (disposed) return;
    try { releaseHolds('dispose'); } finally {
      disposed = true;
      for (const remove of removers.splice(0).reverse()) remove();
      try { releaseCamera?.(); } finally {
        try { props?.dispose(); } finally { try { frame?.dispose(); } finally { dropCss?.(); } }
      }
    }
  };
  const cancel = reason => {
    if (disposed || cancelled) return;
    try { releaseHolds(reason); } finally {
      cancelled = true;
      try { host.cancel?.(reason); } finally { dispose(); }
    }
  };
  const listen = (el, type, fn, opts) => { el?.addEventListener(type, fn, opts); removers.push(() => el?.removeEventListener(type, fn, opts)); };
  try {
    const safeRelease = reason => { if (!releaseHolds(reason)) cancel('overflow'); };
    frame = options.frame ?? createPortFrame({ ...options, onEvent: e => { if (e.type === 'release_holds') safeRelease(e.reason); }, onCancel: cancel });
    const root = frame.root;
    if (!root?.ownerDocument) throw TypeError('frame_required');
    const doc = root.ownerDocument, win = doc.defaultView;
    const lang = (doc?.documentElement?.lang || 'vi').startsWith('en') ? 'en' : 'vi';
    root.classList.add('pc-stevedore'); root.dataset.role = task.role; root.dataset.forklift = String(task.forklift);
    const slot = name => root.querySelector(`[data-port-slot="${name}"]`);
    const stage = slot('stage'), controls = slot('controls'), gauges = slot('gauges');
    if (!stage || !controls || !gauges) throw TypeError('frame_slots');
    const make = (tag, cls, text = '') => { const el = doc.createElement(tag); el.className = cls; el.textContent = text; return el; };
    dropCss = css(doc);
    // Reserve independent HUD cells; only the scene canvas spans underneath them.
    const body = slot('body'), status = make('div', 'pc-stevedore-status'), actions = make('div', 'pc-stevedore-actions');
    for (const name of ['step', 'feedback']) { const el = slot(name); if (el) status.append(el); }
    body.append(status); controls.append(actions);
    const manifest = make('ol', 'pc-stevedore-manifest'); manifest.setAttribute('aria-label', 'Phiếu xếp hàng');
    const manifestRows = task.pieces.map((p, i) => {
      const prop = design.props.props[p.prop];
      const name = `${i + 1}. ${prop[lang] ?? prop.vi}`, kg = ` · ${p.kg} kg`;
      const row = make('li'); row.dataset.piece = p.id; row.setAttribute('title', name + kg);
      row.append(make('span', 'pc-stevedore-manifest-name', name), make('span', 'pc-stevedore-manifest-kg', kg)); manifest.append(row); return row;
    }); body.append(manifest);
    const ghost = make('div', 'pc-stevedore-ghost', 'Khớp ô'); ghost.setAttribute('role', 'status'); status.append(ghost);
    const balance = make('div', 'pc-stevedore-balance');
    const arc = make('div', 'pc-stevedore-arc'), needle = make('div', 'pc-stevedore-needle'); arc.append(needle);
    const balanceWord = make('span', '', 'Vững'), angle = make('span', '', '0° · an toàn ±5°'); balance.append(arc, balanceWord, angle);
    const weight = make('p', 'pc-stevedore-weight'), stack = make('progress', 'pc-stevedore-stack'); stack.max = 100;
    stack.setAttribute('aria-label', 'Độ vững chồng hàng');
    const stackWord = make('p', 'pc-stevedore-stack-label', 'Độ vững chồng hàng'), forkWord = make('p', 'pc-stevedore-fork');
    const forkStatus = make('span', 'pc-stevedore-fork-status'), forkCapacity = make('span', 'pc-stevedore-fork-capacity');
    forkWord.append(forkStatus, forkCapacity);
    gauges.append(balance, weight, stackWord, stack, forkWord);
    const helperBox = make('div', 'pc-stevedore-helpers'); helperBox.setAttribute('aria-label', 'Hai người phụ');
    const buttons = new Map();
    const button = (label, action, key) => {
      const b = make('button', '', label); b.type = 'button'; b.dataset.stevedoreAction = key; b.setAttribute('aria-label', label);
      actions.append(b); if (action) listen(b, 'click', action); buttons.set(key, b); return b;
    };
    const axis = (c, v) => {
      const snap = recorder.snapshot(); const current = snap.held.find(h => h.kind === 'ax' && h.payload.c === c);
      if (v === 0 && !current) return;
      record('ax', { c, v });
    };
    const sourceId = e => typeof e === 'string' ? e : 'pointer_' + e.pointerId;
    const press = source => {
      const id = sourceId(source);
      if (held.has('lift')) { liftOwners.add(id); return; }
      const r = record('kd', { c: 'lift' }); if (r.ok) { held.add('lift'); liftOwners.add(id); }
    };
    const release = source => {
      if (!liftOwners.delete(sourceId(source)) || liftOwners.size) return;
      if (held.delete('lift')) record('ku', { c: 'lift' });
    };
    const currentPiece = () => sim.snapshot().state.pieces.find(p => p.owner === 'self' && p.status !== 'done');
    const tap = c => { const p = currentPiece(); if (p) record('tap', { c, id: `${p.id}_${c === 'chock' ? 'gap' : 'strap'}` }); };
    const bindHold = (b, start, end) => {
      listen(b, 'pointerdown', e => { e.preventDefault(); if (e.isTrusted) b.setPointerCapture?.(e.pointerId); pointerHolds.set(e.pointerId, end); start(e); });
      listen(b, 'pointerup', e => { e.preventDefault(); if (pointerHolds.delete(e.pointerId)) end(e); });
      listen(b, 'pointercancel', () => safeRelease('pointercancel'));
      listen(b, 'lostpointercapture', e => { if (pointerHolds.has(e.pointerId)) safeRelease('lostpointercapture'); });
    };
    const lift = button('Giữ để nhấc · Nhả để đặt', null, 'lift'); bindHold(lift, press, release);
    button(task.forklift ? 'Nghiêng sau Q' : 'Xoay trái Q', () => record('tap', { c: task.forklift ? 'tilt' : 'rotate', id: task.forklift ? 'back' : 'left' }), 'rotate_left');
    button(task.forklift ? 'Thẳng / Nghiêng E' : 'Xoay phải E', () => record('tap', { c: task.forklift ? 'tilt' : 'rotate',
      id: task.forklift ? root.dataset.layout === 'pc' || sim.snapshot().state.mastTiltDeg ? 'straight' : 'back' : 'right' }), 'rotate_right');
    const chock = button('Chèn F', () => tap('chock'), 'chock');
    const strap = button('Chằng dây · 2 nhịp', () => tap('strap'), 'strap'); strap.hidden = !task.forklift;
    button('Đặt xuống đất', () => safeRelease('drop'), 'drop');
    const cameraButton = button('Góc nhìn Tab', () => { cameraAlt = !cameraAlt; record('tap', { c: 'camera', id: 'toggle' }); }, 'camera');
    const finish = button('Hoàn tất ca', () => {
      if (!record('tap', { c: 'finish', id: task.id }).ok) return;
      update({ nowMs: Math.max(clock.nowMs(), recorder.snapshot().events.at(-1).atMs + design.tuning.simulation.stepSeconds * 1000) });
      const ready = recorder.body(), state = sim.snapshot().state;
      if (!ready.ok || !state.finished || resultSent) return;
      resultSent = true;
      try { host.result?.({ body: ready.body, estimate: stevedorePlugin.score(ready.body.events, task) }); } finally { dispose(); }
    }, 'finish');
    const stick = make('div', 'pc-stevedore-stick', 'Đi'); stick.setAttribute('aria-label', 'Cần di chuyển'); stick.setAttribute('role', 'application'); controls.prepend(stick);
    const stickMove = e => {
      if (stickPointer !== e.pointerId) return;
      const radius = design.jobs.boc_xep.controls.touch.elements.stick.port[2];
      axis('move_x', Math.max(-1, Math.min(1, (e.clientX - stickStart.x) / radius)));
      axis('move_z', Math.max(-1, Math.min(1, (e.clientY - stickStart.y) / radius)));
    };
    listen(stick, 'pointerdown', e => { e.preventDefault(); stickPointer = e.pointerId; stickStart = { x: e.clientX, y: e.clientY }; if (e.isTrusted) stick.setPointerCapture?.(e.pointerId); });
    listen(stick, 'pointermove', stickMove);
    listen(stick, 'pointerup', () => { stickPointer = null; axis('move_x', 0); axis('move_z', 0); });
    listen(stick, 'pointercancel', () => safeRelease('pointercancel'));
    if (task.forklift) {
      bindHold(button('Càng lên R', null, 'fork_up'), () => axis('fork', 1), () => axis('fork', 0));
      bindHold(button('Càng xuống F', null, 'fork_down'), () => axis('fork', -1), () => axis('fork', 0));
      const slider = forkSlider = make('input', 'pc-stevedore-fork-slider'); slider.type = 'range'; slider.min = -1; slider.max = 1; slider.step = design.tuning.recorder.axisQuantum; slider.value = 0;
      slider.setAttribute('aria-label', 'Càng lên xuống'); slider.dataset.stevedoreAction = 'fork_slider'; controls.append(slider);
      listen(slider, 'input', () => axis('fork', Number(slider.value)));
      listen(slider, 'pointerup', () => { slider.value = 0; axis('fork', 0); });
      listen(slider, 'pointercancel', () => { slider.value = 0; safeRelease('pointercancel'); });
      listen(slider, 'blur', () => { slider.value = 0; axis('fork', 0); });
    }
    for (const assignment of task.assignments) {
      const b = button(`Giao ${assignment.slot} · NPC`, () => record('tap', { c: 'assign', id: assignment.id }), `assign_${assignment.slot}`);
      helperBox.append(b);
    }
    if (task.assignments.length) actions.append(helperBox);
    const movement = () => {
      axis('move_x', (keyHeld.has('KeyD') ? 1 : 0) - (keyHeld.has('KeyA') ? 1 : 0));
      axis('move_z', (keyHeld.has('KeyS') ? 1 : 0) - (keyHeld.has('KeyW') ? 1 : 0));
    };
    listen(win, 'keydown', e => {
      if (e.repeat || disposed || /INPUT|TEXTAREA|SELECT/.test(e.target?.tagName ?? '')) return;
      const code = e.code || e.key;
      if (['KeyW', 'KeyA', 'KeyS', 'KeyD'].includes(code)) { e.preventDefault(); keyHeld.add(code); movement(); }
      else if (code === 'Space') { e.preventDefault(); press('keyboard'); }
      else if (code === 'KeyQ' || code === 'KeyE') { e.preventDefault(); record('tap', { c: task.forklift ? 'tilt' : 'rotate', id: task.forklift ? code === 'KeyQ' ? 'back' : 'straight' : code === 'KeyQ' ? 'left' : 'right' }); }
      else if (code === 'KeyR' && task.forklift) { e.preventDefault(); axis('fork', 1); }
      else if (code === 'ArrowLeft' || code === 'ArrowRight') { e.preventDefault(); axis('balance', code === 'ArrowLeft' ? -1 : 1); }
      else if (code === 'KeyF') { e.preventDefault(); currentPiece()?.status === 'placed' ? tap('chock') : task.forklift && axis('fork', -1); }
      else if (code === 'Tab') { e.preventDefault(); cameraButton.click(); }
      else if (code === 'Escape' || e.key === 'Escape') { e.preventDefault(); cancel('escape'); }
    });
    listen(win, 'keyup', e => {
      const code = e.code || e.key;
      if (['KeyW', 'KeyA', 'KeyS', 'KeyD'].includes(code)) { keyHeld.delete(code); movement(); }
      else if (code === 'Space') release('keyboard');
      else if (['KeyR', 'KeyF'].includes(code) && task.forklift) axis('fork', 0);
      else if (['ArrowLeft', 'ArrowRight'].includes(code)) axis('balance', 0);
    });
    listen(win, 'blur', () => safeRelease('blur'));
    listen(root, 'pointercancel', () => safeRelease('pointercancel'));
    listen(root, 'contextmenu', e => { e.preventDefault(); safeRelease('right_click'); });
    listen(root, 'click', e => { if (e.target?.closest?.('[data-action="leave"]')) cancel('leave'); });
    listen(signal, 'abort', () => cancel('abort'));
    listen(host.disconnectSignal, 'abort', () => cancel('disconnect'));
    listen(stage, 'mousedown', e => { if (e.button === 0 && !e.target.closest?.('button,input,ol')) { e.preventDefault(); press('mouse'); } });
    listen(win, 'mouseup', e => { if (e.button === 0) release('mouse'); });
    listen(stage, 'pointerdown', e => {
      const rect = stage.getBoundingClientRect();
      if (e.clientX < rect.left + rect.width / 2 || !sim.snapshot().state.carrying) return;
      aimPointer = e.pointerId; aimStart = { x: e.clientX, y: e.clientY }; if (e.isTrusted) stage.setPointerCapture?.(e.pointerId);
    });
    listen(stage, 'pointermove', e => {
      if (aimPointer !== e.pointerId) return;
      const b = task.controls.pointer.bounds;
      record('pt', { x: Math.max(b[0], Math.min(b[2], e.clientX - aimStart.x)), y: Math.max(b[1], Math.min(b[3], e.clientY - aimStart.y)) });
    });
    listen(stage, 'pointerup', () => { aimPointer = null; });
    const scene = options.scene ?? host.scene;
    if (scene?.add) { props = createStevedoreProps({ profile, design, task, materialFactory: host.materialFactory, remainingBudget: host.remainingBudget }); scene.add(props.root); }
    const cameraLease = host.camera?.enter?.({ task, preset: design.frame.cameras['cam.follow_work'] });
    releaseCamera = typeof cameraLease === 'function' ? cameraLease : () => cameraLease?.release?.();
    function update({ nowMs = clock.nowMs(), authoritative } = {}) {
      if (disposed) return;
      now = Math.max(now, Number.isFinite(nowMs) ? nowMs : now);
      // Live time never runs ahead of the injected clock. Finish explicitly drains
      // the last containing tick before body(), including boundary releases.
      const target = Math.max(now, sim.snapshot().targetMs);
      let snap = sim.drainTo(target); while (!snap.caughtUp) snap = sim.advance(0);
      const s = snap.state, p = s.pieces.find(p => p.id === s.carrying), next = currentPiece(); props?.update(s);
      const angleDeg = Math.max(-design.tuning.stevedore.balanceDisplayDeg, Math.min(design.tuning.stevedore.balanceDisplayDeg, s.phiDeg));
      needle.style.transform = `rotate(${angleDeg}deg)`;
      const word = Math.abs(s.phiDeg) > design.tuning.stevedore.balanceDisplayDeg ? 'Sắp rơi' : Math.abs(s.phiDeg) > design.tuning.stevedore.balanceSafeDeg ? 'Chao' : 'Vững';
      balanceWord.textContent = word; angle.textContent = `${s.phiDeg.toFixed(1)}° · an toàn ±5°`; balance.dataset.state = word === 'Vững' ? 'steady' : word === 'Chao' ? 'sway' : 'tip';
      weight.textContent = p ? `${p.kg} kg` : 'Chưa mang kiện';
      const placed = s.pieces.filter(p => ['placed', 'done'].includes(p.status));
      const coverage = placed.length ? Math.min(...placed.map(p => p.coverage ?? 1)) * 100 : 100;
      stack.value = coverage; stackWord.textContent = `Chồng hàng ${Math.round(coverage)}%`;
      forkStatus.textContent = task.forklift ? `Càng ${s.forkY.toFixed(2)} m · ${s.mastTiltDeg ? 'Nghiêng sau' : 'Thẳng'}` : 'Xe đẩy tay · Chồng 2 lớp';
      forkCapacity.textContent = task.forklift ? (root.dataset.layout === 'land' ? ' ≤1.500 kg' : 'tải ≤1.500 kg') : '';
      forkWord.title = task.forklift ? 'Tải trọng tối đa 1.500 kg' : 'Xe đẩy tay, chồng tối đa 2 lớp';
      let placement;
      if (p) placement = stevedorePlacement(s, task, p, { x: s.actor.x + s.aim.x / 100, y: p.slot.y, z: s.actor.z + s.aim.z / 100 }, s.loadYawDeg);
      const aligned = placement?.ok && placement.offsetCm <= 3 && placement.yawDeg <= 4;
      ghost.hidden = !p; ghost.dataset.state = !placement?.ok ? 'clash' : aligned ? 'aligned' : 'near';
      ghost.textContent = !placement?.ok ? '× Chạm kiện / thiếu đỡ' : aligned ? '✓ Khớp ô' : '○ Gần khớp';
      manifestRows.forEach((row, i) => { row.dataset.state = s.pieces[i].status; });
      const activeRow = manifestRows.find(row => row.dataset.state === 'held') ?? manifestRows.find(row => row.dataset.state !== 'done' && row.dataset.state !== 'placed');
      if (activeRow && manifest.scrollHeight > manifest.clientHeight) manifest.scrollTop = Math.max(0, activeRow.offsetTop - manifest.clientHeight / 2);
      for (const helper of s.helpers) {
        const b = buttons.get(`assign_${helper.slot}`); b.disabled = helper.assignedAtMs !== null;
        b.textContent = `${helper.slot} · NPC · ${helper.completed ? 'Đã xong' : helper.assignedAtMs !== null ? 'Đang xếp' : 'Chưa giao'}`;
      }
      chock.disabled = next?.status !== 'placed' || Boolean(next.chocked); strap.disabled = !next?.chocked || next?.status === 'done';
      if (!chock.disabled) {
        const phase = (now - next.placedAtMs - next.glowPhaseMs) % design.tuning.stevedore.chockGlowPeriodMs;
        const glowing = phase >= 0 && phase <= design.tuning.stevedore.chockGlowWidthMs;
        chock.textContent = glowing ? 'Chèn F · Khe sáng' : 'Chèn F · Đợi sáng'; chock.dataset.glow = glowing ? 'on' : 'off';
      } else { chock.textContent = 'Chèn F'; chock.dataset.glow = 'off'; }
      strap.textContent = `Chằng dây · ${next?.chocked ? next.strapTaps : 0}/2`;
      finish.disabled = !task.requiredOperations.every(id => s.beats.some(b => b.id === id)) || now / 1000 < task.minimumS || s.finished || recorder.snapshot().incomplete;
      const estimate = qualityFromBeats(s.beats, { jobId: 'boc_xep' }).quality;
      frame.update({ title: `Bốc xếp · ${task.role === 'to_truong' ? 'Tổ trưởng' : task.role === 'phu_a' ? 'Phụ A' : 'Phụ B'}`,
        remainingS: Math.max(0, (task.durationMs - now) / 1000), quality: authoritative?.quality ?? estimate, authoritative: Boolean(authoritative),
        step: `Kiện ${s.pieces.filter(p => p.status === 'done').length}/${task.pieces.length}`, gameHour: task.gameHour,
        hint: `${task.route === 'warehouse' ? 'Trong kho' : 'Bãi hàng'} · ${s.carrying ? 'Mang tới ô, nhả để đặt' : next?.status === 'placed' ? next.chocked ? 'Chằng 2 nhịp' : 'Chèn khi khe sáng' : 'Giữ Space hoặc nút Nhấc'}`, nowMs: now });
      const preset = cameraAlt || (p && Math.hypot(s.actor.x - p.slot.x, s.actor.z - p.slot.z) < 3) ? 'cam.place_top' : 'cam.follow_work';
      if (preset !== previousPreset) { previousPreset = preset; host.camera?.setPreset?.({ id: preset, preset: design.frame.cameras[preset], target: p?.slot ?? s.actor,
        reducedMotion: root.dataset.motion === 'reduced', forklift: task.forklift ? design.jobs.boc_xep.camera.forklift.override : null }); }
      host.actor?.update?.({ state: s, animation: s.carrying ? 'carry' : s.liftDown ? 'lift' : 'idle', heavyTaskMul: options.needsEffects?.heavyTaskMul ?? 1 });
      const latest = s.beats.filter(b => b.weight > 0).at(-1);
      if (latest && root.dataset.lastBeat !== latest.id) { root.dataset.lastBeat = latest.id; frame.showFeedback(latest.grade, { atMs: now }); }
      if (s.drops > (Number(root.dataset.drops) || 0)) { frame.showFeedback('soft_fail', { text: 'Rơi kiện · Nhấc lại', atMs: now }); host.audio?.play?.('sfx-sack-drop'); }
      root.dataset.drops = String(s.drops);
      if (now > task.durationMs && !s.finished) cancel('timeout');
    }
    update();
    return Object.freeze({ update: Object.freeze(update), resize: Object.freeze(size => { if (!disposed) frame.resize(size); }),
      dispose: Object.freeze(dispose), snapshot: Object.freeze(() => ({ state: sim.snapshot().state, recorder: recorder.snapshot(), budgets: props?.stats() ?? null,
        caughtUp: sim.snapshot().caughtUp && sim.snapshot().queued === 0, disposed, resultSent })) });
  } catch (e) { dispose(); throw e; }
});
