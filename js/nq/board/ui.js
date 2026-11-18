import { BOARD_MAX_CHARS, checkBoardText, composeTemplate, latestLines } from './rules.js';
import { acquireBoardStyle } from './style.js';

function setUiText(node, text) { node.textContent = String(text ?? ''); }

export function createBoardUI({ doc = globalThis.document, L, templates, seed = [], store, canFreeSay = () => false, emit, now = Date.now, getRole = () => null }) {
  let root = null, disposed = false, restoreFocus = null, releaseStyle = null, refreshOpen = null;
  const removers = [];
  const localise = (pair, values = {}) => {
    const lang = doc.documentElement?.lang === 'en' ? 'en' : 'vi';
    const text = typeof L === 'function' ? L(pair, values) : pair?.[lang];
    return String(text ?? '').replace(/\{(\w+)\}/g, (whole, key) => Object.hasOwn(values, key) ? String(values[key]) : whole);
  };
  const label = (key, values) => localise(templates.ui[key], values);
  const allowed = () => { try { return canFreeSay() === true; } catch { return false; } };
  const notify = emit ?? (detail => {
    const win = doc.defaultView ?? globalThis.window;
    const Event = win?.CustomEvent ?? globalThis.CustomEvent;
    if (win && typeof Event === 'function') win.dispatchEvent(new Event('hp3d:nq', { detail }));
  });
  function listen(target, type, fn) {
    target.addEventListener(type, fn);
    removers.push(() => target.removeEventListener(type, fn));
  }
  function element(tag, text, name, className) {
    const node = doc.createElement(tag);
    if (text !== undefined) setUiText(node, text);
    if (name) node.name = name;
    if (className) node.className = className;
    return node;
  }
  function close() {
    if (!root) return false;
    for (const remove of removers.splice(0)) remove();
    root.remove(); root = null; refreshOpen = null;
    restoreFocus?.focus?.(); restoreFocus = null;
    return true;
  }
  function open() {
    if (disposed || root) return false;
    releaseStyle ??= acquireBoardStyle(doc);
    restoreFocus = doc.activeElement;
    root = element('div', undefined, undefined, 'nqBoardOverlay');
    const panel = element('section', undefined, undefined, 'nqBoardPanel');
    panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-modal', 'true'); panel.setAttribute('aria-label', label('title'));
    const header = element('header', undefined, undefined, 'nqBoardHeader');
    const title = element('h2', label('title'), undefined, 'nqBoardTitle');
    const closeButton = element('button', label('close'), undefined, 'nqBoardButton nqBoardClose'); closeButton.type = 'button';
    header.append(title, closeButton);
    const body = element('div', undefined, undefined, 'nqBoardBody');
    body.append(element('p', label('intro'), undefined, 'nqBoardIntro'), element('p', label('localNotice'), undefined, 'nqBoardNotice'));
    panel.append(header, body);
    const form = element('form', undefined, 'board-form', 'nqBoardForm');
    const templateFields = element('div', undefined, undefined, 'nqBoardTemplateFields');
    const controls = [closeButton];
    function picker(parent, name, caption, rows) {
      const wrapper = element('label', undefined, undefined, 'nqBoardField'), select = element('select', undefined, name, 'nqBoardControl');
      for (const row of rows) {
        const option = element('option', localise(row)); option.value = row.id; select.append(option);
      }
      select.value = rows[0]?.id ?? '';
      wrapper.append(element('span', label(caption), undefined, 'nqBoardLabel'), select); parent.append(wrapper); controls.push(select);
      return select;
    }
    const freeAtOpen = allowed();
    const kinds = [{ id: 'tpl', ...templates.ui.template }];
    if (freeAtOpen) kinds.push({ id: 'free', ...templates.ui.free });
    const kind = picker(form, 'kind', 'kind', kinds);
    const opener = picker(templateFields, 'o', 'opener', templates.openers);
    const target = picker(templateFields, 't', 'target', templates.targets);
    const wish = picker(templateFields, 'w', 'wish', templates.wishes);
    form.append(templateFields);
    const sig = picker(form, 'sig', 'signature', Object.entries(templates.signatures).map(([id, pair]) => ({ id, ...pair })));
    // NQQA1: sign as the visitor's own role by default (an alumnus used to sign "Một học sinh").
    try { const role = getRole?.()?.role; if (typeof role === 'string' && Object.hasOwn(templates.signatures, role)) sig.value = role; } catch { /* keep the first signature */ }
    let textarea = null, freeFields = null;
    if (freeAtOpen) {
      freeFields = element('label', undefined, undefined, 'nqBoardField nqBoardFreeFields'); freeFields.hidden = true;
      textarea = element('textarea', undefined, 'text', 'nqBoardControl'); textarea.rows = 4;
      textarea.setAttribute('aria-label', label('text'));
      freeFields.append(element('span', label('text'), undefined, 'nqBoardLabel'), textarea, element('p', label('textHint', { max: BOARD_MAX_CHARS }), undefined, 'nqBoardHint'));
      form.append(freeFields); controls.push(textarea);
    }
    const preview = element('p', undefined, undefined, 'nqBoardPreview'); preview.setAttribute('aria-label', label('preview'));
    const status = element('p', undefined, undefined, 'nqBoardStatus'); status.setAttribute('role', 'status'); status.setAttribute('aria-live', 'polite');
    const submit = element('button', label('submit'), undefined, 'nqBoardButton nqBoardSubmit'); submit.type = 'submit'; controls.push(submit);
    form.append(preview, submit, status); body.append(form, element('h3', label('recent'), undefined, 'nqBoardRecent'));
    const list = element('ol', undefined, undefined, 'nqBoardList'); body.append(list); root.append(panel); doc.body.append(root);
    const ids = () => ({ o: opener.value, t: target.value, w: wish.value });
    function refreshPreview() {
      const free = kind.value === 'free';
      templateFields.hidden = free;
      if (freeFields) freeFields.hidden = !free;
      preview.hidden = free;
      setUiText(preview, localise({ vi: composeTemplate(templates, ids(), 'vi') ?? '', en: composeTemplate(templates, ids(), 'en') ?? '' }));
    }
    let shown = null;
    const signature = () => { try { return store.list().map(row => row.id).join(','); } catch { return null; } };
    function refreshList() {
      shown = signature();
      list.replaceChildren();
      const rows = store.list().slice().sort((a, b) => b.at - a.at).concat(seed);
      let count = 0;
      for (const row of rows) {
        const input = { entries: row.kind ? [row] : [], seed: row.kind ? [] : [row], templates, n: 1 };
        const vi = latestLines({ ...input, lang: 'vi' })[0], en = latestLines({ ...input, lang: 'en' })[0];
        if (!vi || !en || !Object.hasOwn(templates.signatures, row.sig)) continue;
        const text = label('line', { text: localise({ vi, en }), signature: localise(templates.signatures[row.sig]) });
        list.append(element('li', text, undefined, 'nqBoardEntry'));
        if (++count >= 20) break;
      }
    }
    for (const select of [kind, opener, target, wish]) listen(select, 'change', refreshPreview);
    listen(closeButton, 'click', close);
    listen(root, 'click', event => { if (event.target === root) close(); });
    listen(doc, 'keydown', event => {
      if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); close(); }
      if (event.key === 'Tab') {
        const visible = controls.filter(node => !node.disabled && !node.hidden && !node.parentNode?.hidden
          && !(templateFields.hidden && [opener, target, wish].includes(node)));
        const first = visible[0], last = visible.at(-1);
        if (event.shiftKey && doc.activeElement === first) { event.preventDefault(); last?.focus(); }
        else if (!event.shiftKey && doc.activeElement === last) { event.preventDefault(); first?.focus(); }
      }
    });
    listen(form, 'submit', event => {
      event.preventDefault();
      if (!Object.hasOwn(templates.signatures, sig.value)) { setUiText(status, label('invalid')); return; }
      let entry;
      if (kind.value === 'tpl') {
        if (!composeTemplate(templates, ids(), 'vi') || !composeTemplate(templates, ids(), 'en')) { setUiText(status, label('invalid')); return; }
        entry = { kind: 'tpl', tpl: ids(), sig: sig.value };
      } else if (kind.value === 'free') {
        const freeSay = allowed() && !!textarea;
        const checked = checkBoardText(textarea?.value ?? '', { freeSay, schoolNames: templates.schoolNames });
        if (!checked.ok) {
          const key = checked.reasons.includes('no_free_say') ? 'noFreeSay' : checked.reasons.includes('too_long') ? 'tooLong' : 'declined';
          setUiText(status, label(key, { max: BOARD_MAX_CHARS })); return;
        }
        entry = { kind: 'free', text: checked.text, sig: sig.value };
      } else { setUiText(status, label('invalid')); return; }
      const result = store.post({ ...entry, at: now() });
      if (!result.ok) { setUiText(status, label(result.reason === 'daily' ? 'daily' : 'invalid')); return; }
      setUiText(status, label(result.persisted ? 'saved' : 'savedMemory'));
      if (textarea) textarea.value = '';
      refreshList();
      notify({ type: 'board_post', kind: entry.kind, sig: entry.sig });
    });
    // Remote entries usually arrive after the dialog has opened; redraw only when the entry set changed.
    refreshOpen = () => { if (signature() !== shown) refreshList(); };
    refreshPreview(); refreshList(); closeButton.focus();
    return true;
  }
  function dispose() { close(); releaseStyle?.(); releaseStyle = null; disposed = true; }
  return { open, close, dispose, isOpen: () => root !== null, refresh() { if (!disposed && root) refreshOpen?.(); } };
}
