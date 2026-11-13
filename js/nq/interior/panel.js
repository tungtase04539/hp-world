import { L as localize } from '../contract.js';
import INTERIOR from '../../../content/nq/interior.json' with { type: 'json' };
import { contentTable, contentText, setUiText, uiPlain, isUiText, uiFormat, uiJoin } from '../../shared/ui_text.js';
const copy = contentTable(INTERIOR, 'content/nq/interior.json');

export function mountPanel({ doc = globalThis.document, win = globalThis.window, L = localize, strings, title, onKey, onAction, onLeave, onLayout = () => {} }) {
  const listeners = [], actionListeners = [], held = new Map();
  const actionButtons = [];
  let disposed = false, overflowOpen = false;
  const language = () => doc.documentElement?.lang === 'en' ? 'en' : 'vi';
  const text = label => isUiText(label) ? uiPlain(label) : typeof label === 'string' ? label : L(label, language());
  // Untyped labels remain supported for injected legacy hosts; production labels are UiText.
  const paint = (el, label) => { if (isUiText(label)) setUiText(el, uiJoin([label])); else el.textContent = text(label); };
  const node = (tag, cls, label) => { const el = doc.createElement(tag); el.className = cls; if (label !== undefined) paint(el, label); return el; };
  const listen = (target, name, fn, options = false, scope = listeners) => { target?.addEventListener?.(name, fn, options); scope.push(() => target?.removeEventListener?.(name, fn, options)); };
  const button = (cls, label) => { const b = node('button', 'pc-btn ' + cls, label); b.type = 'button'; return b; };
  if (!doc.querySelector?.('link[data-nq-css]')) {
    const link = doc.createElement('link'); link.rel = 'stylesheet'; link.href = new URL('../../../css/nq.css', import.meta.url).href; link.dataset.nqCss = '1'; doc.head.append(link);
  }
  const el = node('section', 'interiorRoom pc-kit nqInteriorPanel');
  const chip = node('div', 'nqTitleChip'), heading = node('h2', 'nqTitle');
  const help = node('p', 'nqHelp', contentText(copy, 'help', language()));
  chip.append(heading, help); chip.setAttribute('data-hud', ''); el.append(chip);
  const moves = node('div', 'nqMoveButtons'); moves.setAttribute('data-hud', '');
  function release(b, id) {
    const pointers = held.get(b); if (!pointers?.has(id)) return;
    pointers.delete(id);
    if (!pointers.size) { held.delete(b); onKey(b.dataset.direction, false); }
    if (b.hasPointerCapture?.(id)) b.releasePointerCapture?.(id);
  }
  function releaseAll() { for (const [b, pointers] of [...held]) for (const id of [...pointers]) release(b, id); }
  for (const [key, arrow, label] of [['ArrowLeft', '\u2190', 'left'], ['ArrowUp', '\u2191', 'up'], ['ArrowDown', '\u2193', 'down'], ['ArrowRight', '\u2192', 'right']]) {
    const b = button('nqMove', arrow); b.dataset.direction = key; b.setAttribute('aria-label', uiPlain(contentText(copy, ['move', label], language())));
    listen(b, 'pointerdown', event => {
      event.preventDefault(); b.setPointerCapture?.(event.pointerId);
      if (!held.has(b)) { held.set(b, new Set()); onKey(key, true); }
      held.get(b).add(event.pointerId);
    });
    for (const name of ['pointerup', 'pointercancel', 'lostpointercapture']) listen(b, name, event => release(b, event.pointerId));
    moves.append(b);
  }
  el.append(moves);
  const bar = node('div', 'nqCommandBar'), actions = node('div', 'nqActions'), primary = button('nqPrimary', ''), more = button('nqMore', contentText(copy, 'moreShort', language())), overflow = node('div', 'nqOverflow');
  more.setAttribute('aria-label', uiPlain(contentText(copy, 'more', language())));
  const leave = button('nqLeave', contentText(copy, 'leave', language())); bar.setAttribute('data-hud', ''); actions.setAttribute('aria-live', 'polite');
  actions.append(primary, more, overflow); bar.append(actions, leave); el.append(bar);
  listen(leave, 'click', onLeave);
  listen(more, 'click', () => { overflowOpen = !overflowOpen; overflow.hidden = !overflowOpen; more.setAttribute('aria-expanded', String(overflowOpen)); onLayout(); });
  for (const name of ['click', 'keydown', 'keyup', 'pointerdown', 'pointerup', 'pointermove', 'pointercancel', 'wheel']) listen(el, name, event => event.stopPropagation?.());
  const media = win?.matchMedia?.('(any-pointer: coarse)');
  function actionText(b, action) {
    if (isUiText(action.uiText)) setUiText(b, el.dataset.touch === '1' ? uiJoin([action.uiText]) : uiFormat(contentText(copy, 'keyboardAction', language()), { action: action.uiText }));
    else b.textContent = (el.dataset.touch === '1' ? '' : 'E \u00b7 ') + action.text;
  }
  function touch(force) {
    el.dataset.touch = force === true || (win?.navigator?.maxTouchPoints ?? 0) > 0 || media?.matches ? '1' : '0';
    setUiText(help, contentText(copy, el.dataset.touch === '1' ? 'helpTouch' : 'help', language()));
    for (const [b, action] of actionButtons) actionText(b, action);
    onLayout();
  }
  listen(media, 'change', () => touch()); listen(win, 'pointerdown', event => { if (event.pointerType === 'touch') touch(true); }, true); listen(win, 'blur', releaseAll);
  touch();
  function setTitle(value) { if (disposed) return; paint(heading, value); el.setAttribute('aria-label', text(value)); onLayout(); }
  function setActions(list) {
    if (disposed) return;
    // E still invokes the nearest action. If that is Leave, its permanent
    // control is enough; promoting another action would mislabel the E key.
    const exits = action => action?.act === 'exit' || action?.act === 'leave';
    list = exits(list[0]) ? [] : list.filter(action => !exits(action));
    for (const off of actionListeners.splice(0)) off(); overflow.replaceChildren(); actionButtons.length = 0;
    const first = list[0]; primary.textContent = ''; primary.disabled = !first; primary.hidden = !first;
    if (first) { actionText(primary, first); actionButtons.push([primary, first]); listen(primary, 'click', () => onAction(first.id), false, actionListeners); }
    more.hidden = list.length < 2; if (more.hidden) overflowOpen = false;
    overflow.hidden = !overflowOpen; more.setAttribute('aria-expanded', String(overflowOpen));
    for (const action of list.slice(1)) {
      const b = button('nqAction', ''); actionText(b, action); actionButtons.push([b, action]); b.dataset.action = action.id;
      listen(b, 'click', () => onAction(action.id), false, actionListeners); overflow.append(b);
    }
    onLayout();
  }
  function dispose() {
    if (disposed) return; disposed = true; releaseAll();
    for (const off of [...actionListeners.splice(0), ...listeners.splice(0)]) off(); el.remove();
  }
  setTitle(title); setActions([]); doc.body.append(el); onLayout();
  return Object.freeze({ el, setTitle, setActions, dispose });
}
