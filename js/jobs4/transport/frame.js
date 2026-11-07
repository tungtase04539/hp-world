import { freezeData } from '../../shared/v2/econ.js';

const finite = Number.isFinite;
const timerMs = seconds => finite(seconds) ? Math.max(0, seconds) * 1000 : null;
const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));
const slotNames = ['jobChip', 'leave', 'timer', 'quality', 'step', 'gaugeSide', 'hint', 'keycaps'];
const editable = el => el && (['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName) || el.isContentEditable || el.getAttribute?.('contenteditable') === 'true');
const interactive = el => el && (['BUTTON', 'A', 'INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName) || el.getAttribute?.('tabindex') !== null && el.getAttribute?.('tabindex') !== undefined);
const rectValid = r => r && ['x', 'y', 'width', 'height'].every(k => finite(r[k])) && r.width > 0 && r.height > 0;
const gapBetween = (a, b) => Math.max(b.x - a.x - a.width, a.x - b.x - b.width, b.y - a.y - a.height, a.y - b.y - b.height);

// G14 owns all three kit components. This adapter only positions their Elements
// and owns the transport-specific slots, contextual buttons and resource leases.
export const createTransportFrame = Object.freeze((host, ports) => {
  if (!host?.ownerDocument || typeof host.appendChild !== 'function') throw Error('transport_host_required');
  const doc = host.ownerDocument, kit = ports?.kit, row = ports?.table?.transportDetails?.[ports.jobId], cfg = ports?.table?.defaults?.frame;
  if (!row || !cfg) throw Error('transport_table_required');
  const lang = ports.lang === 'en' ? 'en' : 'vi';
  const local = value => typeof value === 'string' ? value : value?.[lang] || value?.vi || value?.en || '';
  let settings = { touch: false, leftHand: false, reducedMotion: false, night: false, shiftsPlayed: 0, tier: 2, ...ports.settings };
  let model = { title: row.name, rank: '', remainingS: 0, quality: 1, step: '', hint: '', focused: true,
    actions: Object.fromEntries(['C1', 'C2'].map(name => [name, { label: row.controls.touch.labels[name], enabled: true }])) };
  let mounted = false, disposed = false, root = null, layout = null, camera = null, previousFocus;
  let manualCamera = cfg.cameras[settings.cameraId] ? settings.cameraId : row.camera.default, appliedCamera;
  let size, header, body, footer, quality, timer, title, rank, secondaryGlyph;
  let displayedSecond, displayedQuality, displayedTitle, keycapsDirty = true;
  const slots = {}, buttons = {}, cleanups = [], callerElements = new Set(), overrides = new Set();
  const make = (tag, className) => { const el = doc.createElement(tag); el.className = className; return el; };
  const setText = (el, value) => { if (el.textContent !== value) el.textContent = value; };
  const setLabel = (el, value) => { if (el.getAttribute('aria-label') !== value) el.setAttribute('aria-label', value); };
  const listen = (el, type, fn, options) => { el.addEventListener(type, fn, options); cleanups.push(() => el.removeEventListener(type, fn, options)); };

  function blocked() {
    return disposed || !mounted || root.hidden || model.focused === false || model.chatOpen || model.modalOpen || ports.isInputBlocked?.();
  }
  function fire(name) {
    if (blocked() || model.actions[name]?.enabled === false) return false;
    ports.actions?.[name]?.(); return true;
  }
  function secondary() {
    const handled = fire('C2');
    if (handled && ['taxi', 'xe_tai'].includes(ports.jobId)) cycleCamera();
    return handled;
  }
  function leave() {
    if (blocked()) return;
    try { ports.onLeave?.(); } finally { dispose(); }
  }
  function automaticCamera() {
    return ports.jobId === 'xe_tai' && model.reversing && finite(model.distanceToBayM) && model.distanceToBayM >= 0 && model.distanceToBayM <= cfg.reverseRadiusM;
  }
  function applyCamera(force = false) {
    if (!mounted || !camera) return;
    const id = automaticCamera() ? 'cam.reverse_high' : manualCamera;
    if (!force && appliedCamera === id) return;
    const preset = cfg.cameras[id]; if (!preset) return;
    const desc = { ...preset, ...(id === row.camera.default ? row.camera.override : {}) };
    const aspect = size ? size.width / size.height : 1;
    let fitDistanceM = finite(desc.distM) ? desc.distM : null;
    if (Array.isArray(desc.fit) && desc.fit.length === 2 && desc.fit.every(n => finite(n) && n > 0) && finite(desc.fovV)) {
      const halfTan = Math.tan(desc.fovV * Math.PI / 360);
      fitDistanceM = Math.max(desc.fit[1] / (2 * halfTan), desc.fit[0] / (2 * halfTan * aspect)) * cfg.fitMargin;
    }
    camera.apply(freezeData(structuredClone(desc)), freezeData({
      blendMs: settings.reducedMotion ? 0 : desc.blendMs ?? cfg.blendMs,
      fitDistanceM, aspect, reducedMotion: !!settings.reducedMotion, occluderOpacity: cfg.occluderOpacity,
    }));
    appliedCamera = id;
  }
  function setCamera(id) {
    if (disposed || !cfg.cameras[id]) return false;
    manualCamera = id; ports.rememberCamera?.(ports.jobId, id); applyCamera(); return true;
  }
  function cycleCamera() {
    const choices = [row.camera.default, ...(row.camera.alt || []), ...(row.camera.handover ? [row.camera.handover] : [])];
    if (choices.length > 1) setCamera(choices[(choices.indexOf(manualCamera) + 1) % choices.length]);
  }
  function keydown(event) {
    if (blocked() || typeof event.key !== 'string' || event.repeat || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey || editable(event.target) || editable(doc.activeElement)) return;
    const key = event.key.length === 1 ? event.key.toUpperCase() : event.key;
    if (key === 'Tab' && root.contains(doc.activeElement) && interactive(doc.activeElement)) return;
    let handled = false;
    if (key === 'Escape') { leave(); handled = true; }
    else {
      const action = row.controls.pc.find(c => c.key === key)?.actionId;
      if (action === 'primary') handled = fire('C1');
      if (action === 'secondary') handled = secondary();
      if (action === 'camera') { cycleCamera(); handled = true; }
    }
    if (handled) { event.preventDefault?.(); event.stopPropagation?.(); }
  }

  // Kit paint resets className/aria-label. These root fields belong to G5a.
  function ownRoot() {
    if (!(root.className || '').split(/\s+/).includes('g5t-frame')) root.classList.add('g5t-frame');
    setLabel(root, local(row.name));
    const data = { theme: settings.night ? 'night' : 'day', motion: settings.reducedMotion ? 'reduced' : 'full',
      hand: settings.leftHand ? 'left' : 'right', glass: settings.tier <= 1 ? 'solid' : 'blur', input: settings.touch ? 'touch' : 'keys' };
    if (layout) data.layout = layout.mode;
    for (const [key, value] of Object.entries(data)) if (root.dataset[key] !== value) root.dataset[key] = value;
  }
  function display() {
    if (!mounted) return;
    const titleText = local(model.title), rankText = local(row.ranks[model.rank]?.name || model.rank);
    if (titleText !== displayedTitle) {
      const hidden = root.hidden;
      kit.update(root, { title: titleText, headerElement: header, bodyElement: body, footerElement: footer });
      root.hidden = hidden; displayedTitle = titleText;
    }
    ownRoot();
    setText(title, titleText); setText(rank, rankText);
    setLabel(slots.jobChip, [titleText, rankText].filter(Boolean).join(' · '));
    if (!overrides.has('step')) setText(slots.step, local(model.step));
    if (!overrides.has('hint')) setText(slots.hint, local(model.hint));
    const remainingMs = timerMs(model.remainingS), second = remainingMs === null ? null : Math.ceil(remainingMs / 1000);
    if (second !== displayedSecond) { kit.update(timer, { remainingMs }); displayedSecond = second; }
    if (!Object.is(model.quality, displayedQuality)) { kit.update(quality, { value: model.quality }); displayedQuality = model.quality; }
    const orientation = settings.touch ? 'horizontal' : 'vertical';
    if (slots.quality.dataset.orientation !== orientation) slots.quality.dataset.orientation = orientation;
    for (const name of ['C1', 'C2']) {
      if (name === 'C2' && secondaryGlyph) { if (secondaryGlyph.parentNode !== buttons[name]) buttons[name].replaceChildren(secondaryGlyph); }
      else setText(buttons[name], local(model.actions[name]?.label));
      setLabel(buttons[name], local(model.actions[name]?.label));
      const disabled = model.actions[name]?.enabled === false;
      if (buttons[name].disabled !== disabled) buttons[name].disabled = disabled;
    }
    if (keycapsDirty && !overrides.has('keycaps')) {
      const caps = [];
      for (const control of row.controls.pc) {
        const item = make('span', 'g5t-key'), cap = make('kbd', 'g5t-keycap'), label = make('span', 'g5t-key-label');
        cap.textContent = control.key; label.textContent = local(control.label); item.append(cap, label); caps.push(item);
      }
      slots.keycaps.replaceChildren(...caps); keycapsDirty = false;
    }
  }

  function resize(next) {
    if (disposed || !mounted) return layout;
    if (!finite(next?.width) || !finite(next?.height) || next.width <= 0 || next.height <= 0) throw Error('transport_size_required');
    const { width, height } = next, touch = !!settings.touch, portrait = height > width;
    const style = doc.defaultView?.getComputedStyle?.(root);
    const safe = Object.fromEntries(['top', 'right', 'bottom', 'left'].map(side => [side,
      Math.max(0, finite(next.safeArea?.[side]) ? next.safeArea[side] : parseFloat(style?.getPropertyValue(`--g5t-safe-${side}`)) || 0)]));
    size = { width, height, safeArea: safe };
    const baseInset = touch ? cfg.minInsetPx : cfg.pcInsetPx;
    const left = Math.max(baseInset, safe.left), right = width - Math.max(baseInset, safe.right);
    const top = Math.max(baseInset, safe.top), bottom = height - Math.max(baseInset, safe.bottom);
    const w = right - left, g = cfg.gapPx, d = cfg.layout, rectangles = {};
    const r = (x, y, rw, rh, hidden = false) => ({ x, y, width: rw, height: rh, hidden });
    const centre = rw => left + (w - rw) / 2;
    const rowH = touch ? d.phoneRowH : d.pcRowH, timerW = touch ? d.phoneTimerW : d.pcTimerW;
    const jobW = touch && portrait ? w - timerW - g : Math.min(touch ? d.phoneJobW : d.pcJobW, (w - timerW - 2 * g - d.stepW));
    rectangles.jobChip = r(left, top, jobW, rowH);
    rectangles.timer = r(right - timerW, top, timerW, rowH);
    rectangles.leave = r(left, top + rowH + g, touch ? cfg.secondaryPx : d.leaveW, cfg.secondaryPx);
    if (touch && portrait) {
      const stepX = left + cfg.secondaryPx + g;
      rectangles.step = r(stepX, top + rowH + g, w - cfg.secondaryPx - timerW - 2 * g, cfg.secondaryPx);
    } else rectangles.step = r(centre(d.stepW), top, d.stepW, rowH);
    rectangles.quality = r(right - (touch ? timerW : d.qualityW), top + rowH + g, touch ? timerW : d.qualityW,
      touch ? d.phoneQualityH : d.pcQualityH);
    rectangles.keycaps = r(centre(Math.min(d.keycapsW, w)), bottom - d.pcKeysBottom, Math.min(d.keycapsW, w), d.keycapsH,
      touch || settings.shiftsPlayed >= cfg.keycapShifts && !settings.alwaysShowKeycaps);

    let drive = null;
    const actions = {};
    if (touch) {
      drive = ports.controls?.getDriveBounds?.({ width, height, leftHand: !!settings.leftHand });
      if (!rectValid(drive?.steering) || !rectValid(drive?.throttle)) throw Error('transport_drive_bounds_required');
      drive = structuredClone(drive);
      const throttle = drive.throttle, actionY = Math.min(throttle.y, drive.steering.y) - cfg.driveGapPx - cfg.primaryPx;
      const primaryX = settings.leftHand ? clamp(throttle.x, left, right - cfg.primaryPx - g - cfg.secondaryPx) :
        clamp(throttle.x + throttle.width - cfg.primaryPx, left + cfg.secondaryPx + g, right - cfg.primaryPx);
      actions.C1 = r(primaryX, actionY, cfg.primaryPx, cfg.primaryPx);
      actions.C2 = r(settings.leftHand ? primaryX + cfg.primaryPx + g : primaryX - cfg.secondaryPx - g,
        actionY + cfg.primaryPx - cfg.secondaryPx, cfg.secondaryPx, cfg.secondaryPx);
      if (portrait) {
        rectangles.gaugeSide = r(left, actionY - g - d.portGaugeH, w, d.portGaugeH);
        rectangles.hint = r(centre(Math.min(d.hintW, w)), rectangles.gaugeSide.y - g - d.hintH, Math.min(d.hintW, w), d.hintH);
      } else {
        const gaugeY = top + rowH + g + cfg.secondaryPx + g;
        const gaugeH = Math.min(d.landGaugeH, Math.min(drive.steering.y, drive.throttle.y) - g - gaugeY);
        rectangles.gaugeSide = r(settings.leftHand ? right - d.landGaugeW : left, gaugeY, d.landGaugeW, gaugeH);
        const middleL = Math.max(left, Math.min(drive.steering.x + drive.steering.width, drive.throttle.x + drive.throttle.width) + g);
        const middleR = Math.min(right, Math.max(drive.steering.x, drive.throttle.x) - g);
        const hintW = Math.min(d.hintW, middleR - middleL);
        rectangles.hint = r(middleL + (middleR - middleL - hintW) / 2, bottom - d.landHintBottom, hintW, d.hintH);
      }
    } else {
      const actionY = bottom - cfg.primaryPx;
      actions.C1 = r(settings.leftHand ? left : right - cfg.primaryPx, actionY, cfg.primaryPx, cfg.primaryPx);
      actions.C2 = r(settings.leftHand ? left + cfg.primaryPx + g : right - cfg.primaryPx - g - cfg.secondaryPx,
        actionY + cfg.primaryPx - cfg.secondaryPx, cfg.secondaryPx, cfg.secondaryPx);
      rectangles.gaugeSide = r(settings.leftHand ? left : right - d.pcGaugeW,
        top + rowH + g + d.pcQualityH + g, d.pcGaugeW, d.pcGaugeH);
      rectangles.hint = r(centre(Math.min(d.hintW, w)), bottom - d.pcHintBottom, Math.min(d.hintW, w), d.hintH);
    }
    // Do not silently move the driving controls or cover them on unsupported
    // host geometry. The caller can resize its own bounds and retry explicitly.
    const visible = Object.values(rectangles).filter(x => !x.hidden).concat(Object.values(actions));
    if (visible.some(a => a.width <= 0 || a.height <= 0 || a.x < left || a.y < top || a.x + a.width > right || a.y + a.height > bottom) ||
        visible.some((a, i) => visible.slice(i + 1).some(b => gapBetween(a, b) < g)) ||
        drive && visible.some(a => [drive.steering, drive.throttle].some(b => gapBetween(a, b) < g))) {
      root.hidden = true; throw Error('transport_layout_no_space');
    }
    layout = freezeData({ width, height, safeArea: safe, mode: touch ? portrait ? 'portrait' : 'landscape' : 'pc',
      slots: rectangles, actions, drive });
    root.hidden = false;
    root.dataset.layout = layout.mode;
    for (const [name, rect] of [...Object.entries(rectangles), ...Object.entries(actions)]) {
      const element = slots[name] || buttons[name];
      for (const [prop, value] of Object.entries({ left: rect.x, top: rect.y, width: rect.width, height: rect.height })) element.style[prop] = `${value}px`;
      element.hidden = !!rect.hidden;
    }
    slots.quality.dataset.orientation = touch ? 'horizontal' : 'vertical';
    applyCamera(true); return layout;
  }

  function update(patch = {}) {
    if (disposed) return;
    const { settings: changes, actions, ...rest } = patch;
    model = { ...model, ...rest, actions: { ...model.actions } };
    if (actions) for (const name of ['C1', 'C2']) if (actions[name]) model.actions[name] = { ...model.actions[name], ...actions[name] };
    if (changes) {
      if (Object.keys(changes).some(key => !Object.is(settings[key], changes[key]))) keycapsDirty = true;
      settings = { ...settings, ...changes };
      if (cfg.cameras[changes.cameraId]) manualCamera = changes.cameraId;
    }
    display();
    if (mounted && changes && size) resize(size);
    else applyCamera();
  }

  function mount(initial = {}) {
    if (disposed || mounted) return api;
    if (!['MiniGameFrame', 'QualityMeter', 'ShiftTimer'].every(name => typeof kit?.render?.[name] === 'function') ||
        typeof kit?.update !== 'function' || typeof kit?.ensureCss !== 'function') throw Error('transport_g14_kit_required');
    previousFocus = doc.activeElement;
    try {
      kit.ensureCss();
      header = make('div', 'g5t-layer'); body = make('div', 'g5t-layer'); footer = make('div', 'g5t-layer');
      for (const name of slotNames) {
        const el = make(name === 'leave' ? 'button' : 'div', `g5t-slot g5t-${name}`); el.dataset.slot = name; slots[name] = el;
        (['jobChip', 'timer', 'quality', 'step'].includes(name) ? header : name === 'leave' || name === 'keycaps' ? footer : body).appendChild(el);
      }
      slots.leave.type = 'button'; slots.leave.textContent = lang === 'vi' ? 'Bỏ ca' : 'Leave';
      slots.leave.setAttribute('aria-label', lang === 'vi' ? 'Bỏ ca' : 'Leave shift');
      slots.hint.setAttribute('role', 'status'); slots.hint.setAttribute('aria-live', 'polite');
      title = make('span', 'g5t-title'); rank = make('span', 'g5t-rank');
      if (ports.jobGlyph) { slots.jobChip.appendChild(ports.jobGlyph); callerElements.add(ports.jobGlyph); }
      slots.jobChip.append(title, rank);
      quality = kit.render.QualityMeter({ value: model.quality }); displayedQuality = model.quality;
      const remainingMs = timerMs(model.remainingS);
      timer = kit.render.ShiftTimer({ remainingMs }); displayedSecond = remainingMs === null ? null : Math.ceil(remainingMs / 1000);
      const estimate = make('small', 'g5t-estimate'); estimate.textContent = lang === 'vi' ? 'Ước tính' : 'Estimate';
      slots.quality.append(estimate, quality); slots.timer.appendChild(timer);
      for (const name of ['C1', 'C2']) {
        const el = make('button', `g5t-action g5t-${name}`); el.type = 'button'; el.dataset.action = name; buttons[name] = el; body.appendChild(el);
        listen(el, 'pointerdown', event => event.stopPropagation?.());
        listen(el, 'click', event => { event.preventDefault?.(); event.stopPropagation?.(); if (name === 'C2') secondary(); else fire(name); });
      }
      if (typeof kit.glyph === 'function') secondaryGlyph = kit.glyph(['taxi', 'xe_tai'].includes(ports.jobId) ? 'u3:camera' : 'u3:map');
      displayedTitle = local(model.title);
      root = kit.render.MiniGameFrame({ title: displayedTitle, headerElement: header, bodyElement: body, footerElement: footer });
      if (typeof root?.appendChild !== 'function' || !root.contains(header) || !root.contains(body) || !root.contains(footer)) throw Error('transport_g14_slot_contract');
      ownRoot();
      root.hidden = true;
      // A full-screen host can itself intercept the driving controls even when
      // its child frame does not. Claim this style for the mounted lifetime.
      const pointerEvents = host.style.pointerEvents || '';
      host.style.pointerEvents = 'none';
      cleanups.push(() => { if (host.style.pointerEvents === 'none') host.style.pointerEvents = pointerEvents; });
      host.appendChild(root); mounted = true;
      if (ports.camera?.acquire) {
        camera = ports.camera.acquire(ports.jobId);
        if (typeof camera?.release === 'function') cleanups.push(() => camera.release());
        if (typeof camera?.apply !== 'function' || typeof camera?.release !== 'function') throw Error('transport_camera_lease_required');
      }
      if (ports.controls?.claimContextActions) {
        const release = ports.controls.claimContextActions({ C1: () => fire('C1'), C2: secondary });
        if (typeof release !== 'function') throw Error('transport_controls_release_required'); cleanups.push(release);
      }
      listen(slots.leave, 'click', event => { event.preventDefault?.(); event.stopPropagation?.(); leave(); });
      listen(slots.leave, 'pointerdown', event => event.stopPropagation?.());
      listen(doc, 'keydown', keydown, { capture: true });
      update(initial);
      const bounds = host.getBoundingClientRect();
      // Host and controls can publish their first measurements on different
      // turns (including a hidden phone panel). Await a valid explicit resize;
      // never draw a provisional overlay across the driving controls.
      try { resize({ width: bounds.width, height: bounds.height }); }
      catch (failure) { if (!['transport_layout_no_space', 'transport_size_required'].includes(failure.message)) throw failure; }
      if (ports.controls?.onBoundsChange) {
        const off = ports.controls.onBoundsChange(() => { if (mounted && size) resize(size); });
        if (typeof off !== 'function') throw Error('transport_bounds_unsubscribe_required'); cleanups.push(off);
      }
      return api;
    } catch (failure) { dispose(); throw failure; }
  }

  function slot(name, element) {
    const target = slots[name]; if (!mounted || disposed || !target) return null;
    if (element !== undefined) { target.replaceChildren(element); callerElements.add(element); overrides.add(name); }
    return target;
  }
  function dispose() {
    if (disposed) return;
    disposed = true;
    const restore = root?.contains?.(doc.activeElement);
    for (const release of cleanups.splice(0).reverse()) { try { release(); } catch { /* Finish releasing the other leases too. */ } }
    for (const el of callerElements) if (Object.values(slots).some(slot => slot.contains(el))) el.remove();
    callerElements.clear();
    root?.remove?.(); mounted = false;
    if (restore) previousFocus?.focus?.();
  }
  const api = Object.freeze({ mount, update, resize, slot, setCamera, dispose,
    get element() { return root; }, get layout() { return layout; } });
  return api;
});
