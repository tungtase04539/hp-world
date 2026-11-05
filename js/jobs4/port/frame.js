// D5 slots around the injected G14 render port; no kit widgets are reimplemented here.
import { PORT_DESIGN } from '../../shared/v2/jobs/port/design.js';

const styles = new WeakMap();
const noop = Object.freeze(() => {});
function ownCss(doc) {
  let item = styles.get(doc);
  if (!item) {
    const link = doc.createElement('link'); link.rel = 'stylesheet';
    link.href = new URL('../../../css/v2/port.css', import.meta.url).href;
    link.dataset.portCss = 'common'; doc.head.append(link);
    item = { link, count: 0 }; styles.set(doc, item);
  }
  item.count++;
  return () => { if (--item.count === 0) { item.link.remove(); styles.delete(doc); } };
}
const leaseRelease = lease => typeof lease === 'function' ? lease() : lease?.release?.();

export const createPortFrame = Object.freeze(({ enabled = false, root: host, kit, profile = 'T1', scene, camera, input,
  clock, design = PORT_DESIGN, needsEffects = {}, onEvent = noop, onCancel = noop, signal } = {}) => {
  if (!enabled || signal?.aborted) return Object.freeze({ root: null, update: noop, resize: noop, showFeedback: noop, setEstimate: noop, dispose: noop });
  if (!host?.ownerDocument || !kit?.render || !['MiniGameFrame', 'QualityMeter', 'ShiftTimer'].every(k => typeof kit.render[k] === 'function') ||
      typeof kit.update !== 'function' || typeof clock?.nowMs !== 'function' || !design.budgets.classes.profiles.includes(profile)) throw TypeError('invalid_frame_port');
  const doc = host.ownerDocument, win = doc.defaultView;
  let disposed = false, cancelled = false, inputLease, cameraLease, dropCss;
  const removers = [], make = (name, tag = 'div') => {
    const el = doc.createElement(tag); el.dataset.portSlot = name; el.className = 'pc-port-' + name; return el;
  };
  const body = make('body'), header = make('header'), stage = make('stage'), gauges = make('gauges'), controls = make('controls'),
    hint = make('hint', 'p'), step = make('step'), feedback = make('feedback');
  gauges.setAttribute('aria-label', 'Đồng hồ công việc'); controls.setAttribute('aria-label', 'Điều khiển công việc');
  feedback.setAttribute('role', 'status'); feedback.setAttribute('aria-live', 'polite'); feedback.hidden = true;
  hint.textContent = 'Xoay ngang để dễ điều khiển';
  let hintCustom = false;
  body.append(stage, step, gauges, controls, hint, feedback);
  const timer = kit.render.ShiftTimer({ remainingS: 0 });
  const meter = kit.render.QualityMeter({ quality: 1, estimate: true, label: 'Ước tính' });
  header.append(timer, meter);
  const root = kit.render.MiniGameFrame({ title: 'Cảng', header, body });
  root.classList.add('pc-port'); root.dataset.profile = profile; root.dataset.theme = 'day';
  root.dataset.motion = 'full'; root.dataset.overlay = profile === 'T0' ? 'dom' : 'scene';
  let feedbackUntil = 0;
  const listen = (target, type, fn) => { target?.addEventListener(type, fn); removers.push(() => target?.removeEventListener(type, fn)); };
  const releaseHolds = reason => {
    try { inputLease?.releaseHolds?.(reason); }
    finally { onEvent(Object.freeze({ type: 'release_holds', reason, atMs: clock.nowMs() })); }
  };
  const dispose = () => {
    if (disposed) return; disposed = true;
    try { releaseHolds('dispose'); }
    finally {
      for (const remove of removers.splice(0).reverse()) remove();
      try { leaseRelease(inputLease); } finally {
        try { leaseRelease(cameraLease); } finally { root.remove(); dropCss?.(); }
      }
    }
  };
  const cancel = reason => {
    if (disposed || cancelled) return; cancelled = true;
    try { releaseHolds(reason); onCancel(reason); } finally { dispose(); }
  };
  const resize = ({ width, height, safeArea = {} } = {}) => {
    if (disposed) return;
    const bounds = host.getBoundingClientRect();
    width = Number.isFinite(width) && width > 0 ? width : bounds.width;
    height = Number.isFinite(height) && height > 0 ? height : bounds.height;
    root.dataset.layout = width >= 1000 ? 'pc' : width > height ? 'land' : 'port';
    hint.hidden = !hintCustom && root.dataset.layout !== 'port';
    root.style.setProperty('--pc-port-w', Math.max(1, width) + 'px'); root.style.setProperty('--pc-port-h', Math.max(1, height) + 'px');
    for (const k of ['top', 'right', 'bottom', 'left']) root.style.setProperty('--pc-port-safe-' + k,
      Math.max(design.tuning.frame.safeInsetPx, Number.isFinite(safeArea[k]) ? safeArea[k] : 0) + 'px');
    cameraLease?.resize?.({ width, height, safeArea });
  };
  const setEstimate = (quality, { authoritative = false } = {}) => {
    if (disposed) return;
    if (!Number.isFinite(quality) || quality < 0.8 || quality > 1.25) throw RangeError('invalid_quality');
    kit.update(meter, { quality, estimate: !authoritative, label: authoritative ? 'Kết quả' : 'Ước tính' });
  };
  const showFeedback = (grade, { text, atMs = clock.nowMs() } = {}) => {
    if (disposed) return;
    const beat = design.frame.feedback.beats[grade];
    if (!beat || !Number.isFinite(atMs)) throw TypeError('invalid_feedback');
    feedback.dataset.grade = grade; feedback.dataset.shape = beat.shape;
    feedback.textContent = (grade === 'perfect' ? '✓ ' : grade === 'good' ? '○ ' : grade === 'ok' ? '— ' : '× ') + (text ?? beat.word);
    feedback.hidden = false; feedbackUntil = atMs + design.tuning.frame.feedbackMs;
  };
  const motion = win?.matchMedia?.('(prefers-reduced-motion: reduce)');
  const update = ({ title, remainingS, quality, authoritative = false, step: stepText, hint: hintText,
    gameHour, reducedMotion, nowMs = clock.nowMs() } = {}) => {
    if (disposed) return;
    if (title !== undefined) kit.update(root, { title: String(title) });
    if (remainingS !== undefined) {
      if (!Number.isFinite(remainingS) || remainingS < 0) throw RangeError('invalid_timer');
      kit.update(timer, { remainingS });
    }
    if (quality !== undefined) setEstimate(quality, { authoritative });
    if (stepText !== undefined) step.textContent = String(stepText);
    if (hintText !== undefined) { hint.textContent = String(hintText); hintCustom = true; hint.hidden = false; }
    if (gameHour !== undefined) {
      if (!Number.isFinite(gameHour)) throw RangeError('invalid_hour');
      const hour = ((gameHour % 24) + 24) % 24;
      root.dataset.theme = hour >= 18 || hour < 6 ? 'night' : 'day';
    }
    root.dataset.motion = (reducedMotion ?? (Boolean(motion?.matches) || doc.documentElement?.dataset.motion === 'reduced')) ? 'reduced' : 'full';
    // The host consumes this for animation only; quality always comes from replay/server.
    root.dataset.heavySpeed = String(needsEffects.heavyTaskMul ?? 1);
    if (feedbackUntil && nowMs >= feedbackUntil) feedback.hidden = true;
  };
  try {
    kit.ensureCss?.(); dropCss = ownCss(doc); host.append(root);
    inputLease = input?.acquire?.({ owner: 'port', root, onDisconnect: () => cancel('disconnect') });
    cameraLease = camera?.acquire?.({ owner: 'port', scene, root });
    listen(root, 'click', e => { if (e.target?.closest?.('[data-action="leave"]')) cancel('leave'); });
    listen(root, 'pointercancel', () => releaseHolds('pointercancel'));
    listen(win, 'blur', () => releaseHolds('blur'));
    listen(win, 'keydown', e => { if (e.key === 'Escape') { e.preventDefault(); cancel('escape'); } });
    listen(win, 'resize', () => resize()); listen(signal, 'abort', () => cancel('abort'));
    listen(motion, 'change', () => update());
    resize(); update();
  } catch (error) { dispose(); throw error; }
  return Object.freeze({ root, update: Object.freeze(update), resize: Object.freeze(resize), showFeedback: Object.freeze(showFeedback),
    setEstimate: Object.freeze(setEstimate), dispose: Object.freeze(dispose) });
});
