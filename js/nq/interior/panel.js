import { L as localize } from '../contract.js';

export function mountPanel({ doc = globalThis.document, win = globalThis.window, L = localize, strings, title, onKey, onAction, onLeave }) {
  const listeners = [], actionListeners = [], held = new Map();
  let disposed = false, overflowOpen = false;
  const text = label => typeof label === 'string' ? label : L(label, doc.documentElement?.lang);
  const node = (tag, cls, label) => { const el = doc.createElement(tag); el.className = cls; if (label !== undefined) el.textContent = text(label); return el; };
  const listen = (target, name, fn, options = false, scope = listeners) => { target?.addEventListener?.(name, fn, options); scope.push(() => target?.removeEventListener?.(name, fn, options)); };
  const button = (cls, label) => { const b = node('button', 'pc-btn ' + cls, label); b.type = 'button'; return b; };
  if (!doc.querySelector?.('link[data-nq-css]')) {
    const link = doc.createElement('link'); link.rel = 'stylesheet'; link.href = new URL('../../../css/nq.css', import.meta.url).href; link.dataset.nqCss = '1'; doc.head.append(link);
  }
  const el = node('section', 'interiorRoom pc-kit nqInteriorPanel');
  const chip = node('div', 'nqTitleChip'), heading = node('h2', 'nqTitle');
  chip.append(heading, node('p', 'nqHelp', strings.help)); chip.setAttribute('data-hud', ''); el.append(chip);
  const moves = node('div', 'nqMoveButtons'); moves.setAttribute('data-hud', '');
  function release(b, id) {
    const pointers = held.get(b); if (!pointers?.has(id)) return;
    pointers.delete(id);
    if (!pointers.size) { held.delete(b); onKey(b.dataset.direction, false); }
    if (b.hasPointerCapture?.(id)) b.releasePointerCapture?.(id);
  }
  function releaseAll() { for (const [b, pointers] of [...held]) for (const id of [...pointers]) release(b, id); }
  for (const [key, arrow, label] of [['ArrowLeft', '\u2190', 'left'], ['ArrowUp', '\u2191', 'up'], ['ArrowDown', '\u2193', 'down'], ['ArrowRight', '\u2192', 'right']]) {
    const b = button('nqMove', arrow); b.dataset.direction = key; b.setAttribute('aria-label', text(strings.move[label]));
    listen(b, 'pointerdown', event => {
      event.preventDefault(); b.setPointerCapture?.(event.pointerId);
      if (!held.has(b)) { held.set(b, new Set()); onKey(key, true); }
      held.get(b).add(event.pointerId);
    });
    for (const name of ['pointerup', 'pointercancel', 'lostpointercapture']) listen(b, name, event => release(b, event.pointerId));
    moves.append(b);
  }
  el.append(moves);
  const bar = node('div', 'nqCommandBar'), actions = node('div', 'nqActions'), primary = button('nqPrimary', ''), more = button('nqMore', strings.moreShort ?? strings.more), overflow = node('div', 'nqOverflow');
  more.setAttribute('aria-label', text(strings.more));
  const leave = button('nqLeave', strings.leave); bar.setAttribute('data-hud', ''); actions.setAttribute('aria-live', 'polite');
  actions.append(primary, more, overflow); bar.append(actions, leave); el.append(bar);
  listen(leave, 'click', onLeave);
  listen(more, 'click', () => { overflowOpen = !overflowOpen; overflow.hidden = !overflowOpen; more.setAttribute('aria-expanded', String(overflowOpen)); });
  for (const name of ['click', 'keydown', 'keyup', 'pointerdown', 'pointerup', 'pointermove', 'pointercancel', 'wheel']) listen(el, name, event => event.stopPropagation?.());
  const media = win?.matchMedia?.('(any-pointer: coarse)');
  const touch = () => { el.dataset.touch = (win?.navigator?.maxTouchPoints ?? 0) > 0 || media?.matches ? '1' : '0'; };
  listen(media, 'change', touch); listen(win, 'pointerdown', event => { if (event.pointerType === 'touch') el.dataset.touch = '1'; }, true); listen(win, 'blur', releaseAll);
  touch();
  function setTitle(value) { if (disposed) return; heading.textContent = text(value); el.setAttribute('aria-label', text(value)); }
  function setActions(list) {
    if (disposed) return;
    for (const off of actionListeners.splice(0)) off(); overflow.replaceChildren();
    const first = list[0]; primary.textContent = first ? 'E \u00b7 ' + first.text : ''; primary.disabled = !first; primary.hidden = !first;
    if (first) listen(primary, 'click', () => onAction(first.id), false, actionListeners);
    more.hidden = list.length < 2; if (more.hidden) overflowOpen = false;
    overflow.hidden = !overflowOpen; more.setAttribute('aria-expanded', String(overflowOpen));
    for (const action of list.slice(1)) {
      const b = button('nqAction', 'E \u00b7 ' + action.text); b.dataset.action = action.id;
      listen(b, 'click', () => onAction(action.id), false, actionListeners); overflow.append(b);
    }
  }
  function dispose() {
    if (disposed) return; disposed = true; releaseAll();
    for (const off of [...actionListeners.splice(0), ...listeners.splice(0)]) off(); el.remove();
  }
  setTitle(title); setActions([]); doc.body.append(el);
  return Object.freeze({ el, setTitle, setActions, dispose });
}
