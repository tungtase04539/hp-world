import { BOARD_MAX_CHARS, checkBoardText, composeTemplate, latestLines } from './rules.js';

export function createBoardUI({ doc = globalThis.document, L, templates, seed = [], store, canFreeSay = () => false, emit, now = Date.now }) {
  let root = null, disposed = false, restoreFocus = null;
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
  function element(tag, text, name) {
    const node = doc.createElement(tag);
    if (text !== undefined) node.textContent = text;
    if (name) node.name = name;
    return node;
  }
  function close() {
    if (!root) return false;
    for (const remove of removers.splice(0)) remove();
    root.remove(); root = null;
    restoreFocus?.focus?.(); restoreFocus = null;
    return true;
  }
  function open() {
    if (disposed || root) return false;
    restoreFocus = doc.activeElement;
    root = element('div'); root.className = 'nqBoardOverlay';
    Object.assign(root.style, { position: 'fixed', inset: '0', zIndex: '1000', display: 'grid', placeItems: 'center', padding: 'max(1rem, env(safe-area-inset-top, 0px)) max(1rem, env(safe-area-inset-right, 0px)) max(1rem, env(safe-area-inset-bottom, 0px)) max(1rem, env(safe-area-inset-left, 0px))', background: 'rgba(0,0,0,.7)' });
    const panel = element('section'); panel.className = 'nqBoardPanel';
    panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-modal', 'true'); panel.setAttribute('aria-label', label('title'));
    Object.assign(panel.style, { width: '100%', maxWidth: '40rem', maxHeight: '90vh', overflow: 'auto', padding: '1rem', borderRadius: '.75rem', boxSizing: 'border-box', background: 'var(--panel, #18232c)', color: 'var(--text, #f5f5f0)' });
    const title = element('h2', label('title'));
    const closeButton = element('button', label('close')); closeButton.type = 'button';
    Object.assign(closeButton.style, { position: 'sticky', top: '0', minHeight: '2.75rem' });
    panel.append(title, closeButton, element('p', label('intro')), element('p', label('localNotice')));
    const form = element('form', undefined, 'board-form');
    const templateFields = element('div');
    const controls = [closeButton];
    function picker(parent, name, caption, rows) {
      const wrapper = element('label'), select = element('select', undefined, name);
      Object.assign(wrapper.style, { display: 'block', marginBlock: '.75rem' });
      Object.assign(select.style, { display: 'block', width: '100%', minHeight: '2.75rem', font: 'inherit' });
      for (const row of rows) {
        const option = element('option', localise(row)); option.value = row.id; select.append(option);
      }
      select.value = rows[0]?.id ?? '';
      wrapper.append(element('span', label(caption)), select); parent.append(wrapper); controls.push(select);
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
    let textarea = null, freeFields = null;
    if (freeAtOpen) {
      freeFields = element('label'); freeFields.hidden = true;
      textarea = element('textarea', undefined, 'text'); textarea.rows = 4;
      textarea.setAttribute('aria-label', label('text'));
      Object.assign(textarea.style, { display: 'block', width: '100%', boxSizing: 'border-box', font: 'inherit' });
      freeFields.append(element('span', label('text')), textarea, element('p', label('textHint', { max: BOARD_MAX_CHARS })));
      form.append(freeFields); controls.push(textarea);
    }
    const preview = element('p'); preview.setAttribute('aria-label', label('preview'));
    const status = element('p'); status.setAttribute('role', 'status'); status.setAttribute('aria-live', 'polite');
    const submit = element('button', label('submit')); submit.type = 'submit'; controls.push(submit);
    form.append(preview, submit, status); panel.append(form, element('h3', label('recent')));
    const list = element('ol'); panel.append(list); root.append(panel); doc.body.append(root);
    const ids = () => ({ o: opener.value, t: target.value, w: wish.value });
    function refreshPreview() {
      const free = kind.value === 'free';
      templateFields.hidden = free;
      if (freeFields) freeFields.hidden = !free;
      preview.hidden = free;
      preview.textContent = localise({ vi: composeTemplate(templates, ids(), 'vi') ?? '', en: composeTemplate(templates, ids(), 'en') ?? '' });
    }
    function refreshList() {
      list.replaceChildren();
      const rows = store.list().slice().sort((a, b) => b.at - a.at).concat(seed);
      let count = 0;
      for (const row of rows) {
        const input = { entries: row.kind ? [row] : [], seed: row.kind ? [] : [row], templates, n: 1 };
        const vi = latestLines({ ...input, lang: 'vi' })[0], en = latestLines({ ...input, lang: 'en' })[0];
        if (!vi || !en || !Object.hasOwn(templates.signatures, row.sig)) continue;
        const text = label('line', { text: localise({ vi, en }), signature: localise(templates.signatures[row.sig]) });
        list.append(element('li', text));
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
      if (!Object.hasOwn(templates.signatures, sig.value)) { status.textContent = label('invalid'); return; }
      let entry;
      if (kind.value === 'tpl') {
        if (!composeTemplate(templates, ids(), 'vi') || !composeTemplate(templates, ids(), 'en')) { status.textContent = label('invalid'); return; }
        entry = { kind: 'tpl', tpl: ids(), sig: sig.value };
      } else if (kind.value === 'free') {
        const freeSay = allowed() && !!textarea;
        const checked = checkBoardText(textarea?.value ?? '', { freeSay, schoolNames: templates.schoolNames });
        if (!checked.ok) {
          const key = checked.reasons.includes('no_free_say') ? 'noFreeSay' : checked.reasons.includes('too_long') ? 'tooLong' : 'declined';
          status.textContent = label(key, { max: BOARD_MAX_CHARS }); return;
        }
        entry = { kind: 'free', text: checked.text, sig: sig.value };
      } else { status.textContent = label('invalid'); return; }
      const result = store.post({ ...entry, at: now() });
      if (!result.ok) { status.textContent = label(result.reason === 'daily' ? 'daily' : 'invalid'); return; }
      status.textContent = label(result.persisted ? 'saved' : 'savedMemory');
      if (textarea) textarea.value = '';
      refreshList();
      notify({ type: 'board_post', kind: entry.kind, sig: entry.sig });
    });
    refreshPreview(); refreshList(); closeButton.focus();
    return true;
  }
  function dispose() { close(); disposed = true; }
  return { open, close, dispose, isOpen: () => root !== null };
}
