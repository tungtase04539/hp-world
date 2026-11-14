// A seated view is a render-local override. Gameplay, streaming, horizon and
// the next frame's early consumers always see the independently evolving chase.
import { on } from '../gamehooks.js';
import { lang, tx } from '../i18n.js';

const STANDS = new Set(['W', 'E', 'NW', 'SE']);
const noop = () => {};
const INERT = Object.freeze({ setSeat: noop, clear: noop, dispose: noop });
const clamp = (x, limit) => Math.max(-limit, Math.min(limit, x));
const editable = e => e && (['INPUT', 'TEXTAREA', 'SELECT'].includes(e.tagName) || e.isContentEditable ||
  e.closest?.('[contenteditable="true"], [contenteditable=""], [contenteditable="plaintext-only"]'));
const fields = ['near', 'far', 'fov', 'aspect', 'zoom', 'focus', 'filmGauge', 'filmOffset',
  'matrixAutoUpdate', 'matrixWorldAutoUpdate', 'matrixWorldNeedsUpdate'];
const vectors = ['position', 'quaternion', 'scale', 'up', 'matrix', 'matrixWorld',
  'matrixWorldInverse', 'projectionMatrix', 'projectionMatrixInverse'];

export function createStandFirstPerson(ctx) {
  const camera = ctx?.camera, scene = ctx?.scene, renderer = ctx?.renderer;
  const canvas = renderer?.domElement, win = globalThis.window, doc = globalThis.document;
  if (!ctx?.pState || !ctx.cam || !camera?.isPerspectiveCamera || !scene?.isScene || !canvas?.addEventListener) return INERT;
  const eye = camera.position.clone(), scale = eye.clone(), aim = eye.clone();
  const pointers = new Map(), chasePointers = new Set(), listeners = [], stack = [];
  let seat = null, first = true, dead = false, yaw = 0, pitch = 0;
  let rig = null, root = null, head = null;
  let installed = false, previousBefore, previousAfter, beforeOwn, afterOwn;
  let focused = doc?.hasFocus?.() !== false, showing = false;
  let button, label, buttonStyle, lastLang, lastFirst;

  function snapshot() {
    const s = { values: {}, objects: {}, rotation: camera.rotation.clone(), group: ctx.player?.group };
    for (const key of fields) s.values[key] = camera[key];
    for (const key of vectors) s.objects[key] = camera[key].clone();
    s.visible = s.group?.visible;
    return s;
  }
  function restore(s) {
    if (!s) return;
    for (const key of vectors) camera[key].copy(s.objects[key]);
    // Quaternion.copy updates Euler angles; retain the exact original Euler
    // representation as well, without recalculating the restored quaternion.
    camera.rotation._x = s.rotation.x; camera.rotation._y = s.rotation.y;
    camera.rotation._z = s.rotation.z; camera.rotation._order = s.rotation.order;
    for (const key of fields) camera[key] = s.values[key];
    if (s.group) s.group.visible = s.visible;
  }
  function restoreAll() {
    while (stack.length) {
      const s = stack.pop();
      if (s.chase) restore(s.chase);
    }
  }
  function uninstall() {
    restoreAll();
    if (!installed) return;
    if (scene.onBeforeRender === beforeRender) {
      if (beforeOwn) scene.onBeforeRender = previousBefore; else delete scene.onBeforeRender;
    }
    if (scene.onAfterRender === afterRender) {
      if (afterOwn) scene.onAfterRender = previousAfter; else delete scene.onAfterRender;
    }
    installed = false;
  }
  function install() {
    if (installed) return;
    previousBefore = scene.onBeforeRender; previousAfter = scene.onAfterRender;
    beforeOwn = Object.hasOwn(scene, 'onBeforeRender'); afterOwn = Object.hasOwn(scene, 'onAfterRender');
    scene.onBeforeRender = beforeRender; scene.onAfterRender = afterRender; installed = true;
  }
  function eligible() {
    if (!seat) return false;
    const p = ctx.pState, row = seat.row, rows = ctx.world?.lmProc?.seats?.svd_lachtray;
    return Array.isArray(rows) && rows.includes(row) && STANDS.has(row.stand) && Number.isInteger(seat.slot) &&
      p.sit && !p.mounted && !p.ride && !ctx.interior?.active && !ctx.home?.active &&
      Math.hypot(p.pos.x - seat.x, p.pos.z - seat.z, p.pos.y - (row.y + .42 - .86)) <= .05 &&
      Math.hypot(ctx.input?.forward || 0, ctx.input?.right || 0) <= .05 && !ctx.input?.jump;
  }
  const external = () => !!(ctx.photoMode || win?.__cine?.active || win?.__hp?._aerialCam || ctx.cam.dist > 40);
  function blocked(e) {
    if (!focused || doc?.hasFocus?.() === false || editable(e?.target) || editable(doc?.activeElement) ||
        ctx.ui?.isAnyModalOpen?.() || doc?.querySelector?.('dialog[open]') ||
        doc?.getElementById?.('chatBox')?.classList?.contains('open')) return true;
    for (const m of doc?.querySelectorAll?.('[aria-modal="true"]') || []) {
      if (!m.hidden && !m.classList?.contains('hidden') && (!m.getClientRects || m.getClientRects().length)) return true;
    }
    return false;
  }
  function cancelPointers() {
    pointers.clear();
    const Pointer = win?.PointerEvent || globalThis.PointerEvent;
    if (Pointer) for (const pointerId of chasePointers) win.dispatchEvent(new Pointer('pointercancel', { pointerId }));
    chasePointers.clear();
  }
  function clear() {
    uninstall();
    if (seat || pointers.size || showing) cancelPointers();
    seat = null; first = true; yaw = pitch = 0; rig = root = head = null;
    showing = false;
    if (button && !button.hidden) button.hidden = true;
  }
  function posedEye() {
    const next = ctx.player, group = next?.group;
    if (!group) return false;
    let nextRoot = null;
    if (!next.mesh?.visible) for (const child of group.children) {
      if (child.name.startsWith('N1_')) { nextRoot = child; break; }
    }
    if (next !== rig || root !== nextRoot || (!nextRoot && next.head !== head)) {
      rig = next; root = nextRoot; head = root ? root.getObjectByName('Head') : next.head;
    }
    if (!head?.localToWorld) return false;
    head.updateWorldMatrix(true, false); head.getWorldScale(scale);
    if (!(Math.abs(scale.y) > 1e-8 && Math.abs(scale.z) > 1e-8)) return false;
    // Head is the skull-base pivot. Metric offsets account for the .01 N1
    // armature scale as well as a scaled procedural rig (eye error < .10 m).
    head.localToWorld(eye.set(0, .15 / Math.abs(scale.y), .08 / Math.abs(scale.z)));
    return Number.isFinite(eye.x) && Number.isFinite(eye.y) && Number.isFinite(eye.z);
  }
  function apply() {
    // Frozen matrix flags belong to the chase snapshot too. Both lookAt's
    // world-position read and the renderer need the actual seated view matrix.
    camera.matrixAutoUpdate = true; camera.matrixWorldAutoUpdate = true;
    camera.position.copy(eye);
    if (camera.parent) camera.parent.worldToLocal(camera.position);
    const dx = 727.33 - eye.x, dz = 627.805 - eye.z;
    const y = Math.atan2(dx, dz) + yaw, p = Math.atan2(2 - eye.y, Math.hypot(dx, dz)) + pitch;
    const cp = Math.cos(p);
    aim.set(eye.x + Math.sin(y) * cp, eye.y + Math.sin(p), eye.z + Math.cos(y) * cp);
    camera.lookAt(aim); camera.near = .08; camera.updateProjectionMatrix(); camera.updateMatrixWorld(true);
    // The local skin contains merged head/hair/headwear. Hide the whole LOCAL
    // group for this render; bones, child flags, remote rigs and shared assets
    // stay intact, including outfits attached between frames.
    rig.group.visible = false;
  }
  function beforeRender(r, s, c, target) {
    const outer = stack.at(-1);
    let resume = null;
    if (outer?.chase) { resume = snapshot(); restore(outer.chase); }
    // Foreign renders cannot inherit an in-flight local FP override.
    const own = r === renderer && s === scene && c === camera;
    if (!own) {
      if (stack.length) stack.push({ resume, r, s, c });
      try { return previousBefore?.call(this, r, s, c, target); }
      catch (error) { restoreAll(); throw error; }
    }
    try {
      previousBefore?.call(this, r, s, c, target);
      if (dead || !first || !eligible() || external() || !posedEye()) {
        if (resume) stack.push({ resume, r, s, c });
        return;
      }
      // This is after updateHorizon and all chase-based world preparation.
      stack.push({ chase: snapshot(), resume, r, s, c });
      apply();
    } catch (error) {
      restoreAll(); throw error;
    }
  }
  function afterRender(r, s, c) {
    const entry = stack.at(-1);
    try { return previousAfter?.call(this, r, s, c); }
    finally {
      if (entry && stack.at(-1) === entry && entry.r === r && entry.s === s && entry.c === c) {
        stack.pop(); if (entry.chase) restore(entry.chase);
        if (entry.resume) restore(entry.resume);
      }
    }
  }
  function paint() {
    if (!button) return;
    if (lastLang !== lang || lastFirst !== first) {
      const text = first ? tx({ vi: 'Góc nhìn thứ ba', en: 'Third-person view' }) : tx({ vi: 'Góc nhìn thứ nhất', en: 'First-person view' });
      label.textContent = text; button.setAttribute('aria-label', text + ' (C)');
      button.setAttribute('aria-pressed', String(first)); button.title = text + ' (C)';
      lastLang = lang; lastFirst = first;
    }
    if (button.hidden) button.hidden = false;
  }
  function update() {
    if (dead || !seat) return;
    if (!eligible()) { clear(); return; }
    if (external()) {
      uninstall(); cancelPointers(); showing = false;
      if (button && !button.hidden) button.hidden = true;
      return;
    }
    if (!showing) cancelPointers();
    showing = true; paint();
    if (first) install(); else uninstall();
  }
  function setSeat(next) {
    if (dead || !next) return;
    const rows = ctx.world?.lmProc?.seats?.svd_lachtray;
    // Other registries retain their chase drag and input session unchanged.
    // Reject before clearing pointers or creating a transient FP session.
    if (!ctx.pState.sit || !Array.isArray(rows) || !rows.includes(next.row) ||
        !STANDS.has(next.row?.stand) || !Number.isInteger(next.slot) || next.slot < 0) {
      if (seat) clear();
      return;
    }
    if (seat !== next) { cancelPointers(); clear(); seat = next; }
    update();
  }
  function toggle() {
    if (!eligible() || external()) return;
    cancelPointers(); uninstall(); first = !first; update();
  }
  function listen(target, type, fn, options) {
    target?.addEventListener?.(type, fn, options);
    listeners.push(() => target?.removeEventListener?.(type, fn, options));
  }
  if (doc?.body?.appendChild && doc.createElement) {
    // Same live layout/input signals as the HUD's P/M/T lean-keycap badges
    // (css/lean-hud.css). Fine-pointer touch laptops retain the PC hint.
    buttonStyle = doc.createElement('style');
    buttonStyle.textContent = `
      #standFirstPerson { right: max(16px, env(safe-area-inset-right)); top: max(env(safe-area-inset-top), calc(50% - 24px)); background: var(--glass-solid, #18202b); }
      #standFirstPerson > kbd { display: none; }
      #standFirstPerson > kbd { width: 18px; height: 18px; box-sizing: border-box; border: 1px solid var(--ink-2); border-radius: 50%; font: 600 11px/16px var(--font-ui); text-align: center; color: var(--ink-2); }
      body:not(.touch):not(.hud-phone):not(.hud-tablet) #standFirstPerson > kbd,
      body.hud-pc #standFirstPerson > kbd,
      body.hud-tablet[data-hud-input="keyboard"] #standFirstPerson > kbd { display: inline-block; }
      body.touch:not(.touch-pc) #standFirstPerson {
        top: auto; right: var(--lean-right, max(16px, env(safe-area-inset-right)));
        bottom: calc(var(--lean-bottom, max(64px, calc(env(safe-area-inset-bottom) + 24px))) + 168px);
        background: color-mix(in srgb, var(--glass-solid, #18202b) 82%, transparent);
        backdrop-filter: blur(12px); -webkit-backdrop-filter: blur(12px);
      }`;
    (doc.head || doc.body).appendChild(buttonStyle);
    button = doc.createElement('button'); button.id = 'standFirstPerson'; button.type = 'button'; button.hidden = true;
    button.className = 'u3-label';
    Object.assign(button.style, { position: 'fixed', minWidth: '44px', minHeight: '48px',
      maxWidth: 'calc(100vw - 32px)', padding: '12px', zIndex: '10', color: 'var(--ink, #fff)',
      border: '1px solid var(--ink-2)', borderRadius: '999px',
      fontFamily: 'var(--font-ui)', cursor: 'pointer', touchAction: 'manipulation' });
    label = doc.createElement('span'); const hint = doc.createElement('kbd'); hint.textContent = 'C'; hint.style.marginLeft = '8px';
    hint.setAttribute('aria-hidden', 'true');
    button.appendChild(label); button.appendChild(hint); doc.body.appendChild(button);
    listen(button, 'pointerdown', e => e.stopPropagation());
    listen(button, 'click', e => { e.stopPropagation(); if (!blocked(e)) toggle(); });
    listen(button, 'keydown', e => { if (e.code === 'Space' || e.code === 'Enter') e.stopPropagation(); });
  }
  // The existing window-bubble translator runs first: remapped movement,
  // jump and interaction edges take precedence over this private C action.
  listen(win, 'keydown', e => {
    if (e.code !== 'KeyC' || e.repeat || e.isComposing || e.keyCode === 229 || e.ctrlKey || e.altKey || e.metaKey || e.shiftKey ||
        e.defaultPrevented || blocked(e) || ctx.input?.jump || ctx.input?.interact ||
        Math.hypot(ctx.input?.forward || 0, ctx.input?.right || 0) > .05 || !eligible() || external()) return;
    e.preventDefault(); toggle();
  });
  listen(canvas, 'pointerdown', e => {
    if (!seat || !first || !eligible() || external()) { chasePointers.add(e.pointerId); return; }
    e.stopImmediatePropagation(); if (!blocked(e)) pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  }, true);
  listen(win, 'pointermove', e => {
    const p = pointers.get(e.pointerId); if (!p) return;
    if (!seat || !first || !eligible() || external() || blocked(e)) { cancelPointers(); return; }
    const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY;
    if (pointers.size === 1) {
      const sensitivity = ctx.cam.sensitivity || 1;
      yaw = clamp(yaw - dx * .0052 * sensitivity, Math.PI * 75 / 180);
      pitch = clamp(pitch - dy * .004 * sensitivity * (ctx.cam.invert ? -1 : 1), Math.PI / 6);
    }
    e.stopImmediatePropagation();
  }, true);
  const up = e => { pointers.delete(e.pointerId); chasePointers.delete(e.pointerId); };
  listen(win, 'pointerup', up, true); listen(win, 'pointercancel', up, true);
  listen(win, 'blur', () => { focused = false; cancelPointers(); }); listen(win, 'focus', () => { focused = true; });
  listen(canvas, 'wheel', e => {
    if (seat && first && eligible() && !external()) { e.stopImmediatePropagation(); e.preventDefault(); }
  }, { capture: true, passive: false });
  const offFrame = on('frame', (_dt, _time, current) => { if (!current || current === ctx) update(); });
  // Fallback for bypassed/aborted rendering. No ordinary frame/camera hook
  // applies FP, and a normal onAfterRender has already made this a no-op.
  const offRendered = on('rendered', restoreAll);
  function dispose() {
    if (dead) return;
    clear(); dead = true; offFrame(); offRendered();
    for (const off of listeners) off(); button?.remove(); buttonStyle?.remove();
  }
  return { setSeat, clear, dispose };
}
