import { BOARD_MAX_CHARS, checkBoardText, composeTemplate } from './rules.js';
import { acquireBoardStyle } from './style.js';
import { contentText, userText, uiFormat, uiPlain, setUiText, uiJoin } from '../../shared/ui_text.js';
import { templateText } from '../glue/templates.js';


export function createBoardUI({ doc = globalThis.document, L, templates, seed = [], store, canFreeSay = () => false, emit, now = Date.now, getRole = () => null }) {
  let root = null, disposed = false, restoreFocus = null, releaseStyle = null, refreshOpen = null;
  const removers = [];
  // NQBOARD3: all content and moderated user text retain UiText provenance.
  const language = () => doc.documentElement?.lang === 'en' ? 'en' : 'vi';
  const label = (key, values) => values ? uiFormat(contentText(templates, ['ui', key], language()), values) : contentText(templates, ['ui', key], language());
  const shared = () => { try { return store.syncStatus?.() === 'online'; } catch { return false; } };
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
    if (text !== undefined) setUiText(node, uiJoin([text]));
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
    // NQLOW1: keep the phone dialog inside the viewport left by the keyboard.
    const win = doc.defaultView ?? globalThis.window, viewport = win?.visualViewport;
    function fitViewport() {
      const width = win?.innerWidth, height = win?.innerHeight;
      root.dataset.nqCompact = width <= 700 || width <= 1000 && (height <= 520 || win?.navigator?.maxTouchPoints > 0) ? '1' : '0';
      root.style?.setProperty?.('--nq-board-height', (viewport?.height ?? height) + 'px');
      root.style?.setProperty?.('--nq-board-top', (viewport?.offsetTop ?? 0) + 'px');
    }
    fitViewport();
    if (win?.addEventListener) listen(win, 'resize', fitViewport);
    if (viewport?.addEventListener) { listen(viewport, 'resize', fitViewport); listen(viewport, 'scroll', fitViewport); }
    const panel = element('section', undefined, undefined, 'nqBoardPanel');
    panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-modal', 'true'); panel.setAttribute('aria-label', uiPlain(label('title')));
    const header = element('header', undefined, undefined, 'nqBoardHeader');
    const title = element('h2', label('title'), undefined, 'nqBoardTitle');
    const closeButton = element('button', label('close'), undefined, 'nqBoardButton nqBoardClose'); closeButton.type = 'button';
    header.append(title, closeButton);
    const body = element('div', undefined, undefined, 'nqBoardBody');
    const notice = element('p', label(shared() ? 'onlineNotice' : 'localNotice'), undefined, 'nqBoardNotice');
    body.append(element('p', label('intro'), undefined, 'nqBoardIntro'), notice);
    panel.append(header, body);
    const form = element('form', undefined, 'board-form', 'nqBoardForm');
    const templateFields = element('div', undefined, undefined, 'nqBoardTemplateFields');
    const controls = [closeButton];
    function picker(parent, name, caption, rows) {
      const wrapper = element('label', undefined, undefined, 'nqBoardField'), select = element('select', undefined, name, 'nqBoardControl');
      for (const row of rows) {
        const option = element('option', row.text); option.value = row.id; select.append(option);
      }
      select.value = rows[0]?.id ?? '';
      wrapper.append(element('span', label(caption), undefined, 'nqBoardLabel'), select); parent.append(wrapper); controls.push(select);
      return select;
    }
    const freeAtOpen = allowed();
    const kinds = [{ id: 'tpl', text: label('template') }];
    if (freeAtOpen) kinds.push({ id: 'free', text: label('free') });
    const kind = picker(form, 'kind', 'kind', kinds);
    const choices = key => templates[key].map((row, index) => ({ id: row.id, text: contentText(templates, [key, index], language()) }));
    const opener = picker(templateFields, 'o', 'opener', choices('openers'));
    const target = picker(templateFields, 't', 'target', choices('targets'));
    const wish = picker(templateFields, 'w', 'wish', choices('wishes'));
    form.append(templateFields);
    const sig = picker(form, 'sig', 'signature', Object.keys(templates.signatures).map(id => ({ id, text: contentText(templates, ['signatures', id], language()) })));
    // NQQA1: sign as the visitor's own role by default (an alumnus used to sign "Một học sinh").
    try { const current = getRole?.()?.role, role = current === 'guest' ? 'parent' : current; // NQBOARD3
      if (typeof role === 'string' && Object.hasOwn(templates.signatures, role)) sig.value = role; } catch { /* keep the first signature */ }
    let textarea = null, freeFields = null;
    if (freeAtOpen) {
      freeFields = element('label', undefined, undefined, 'nqBoardField nqBoardFreeFields'); freeFields.hidden = true;
      textarea = element('textarea', undefined, 'text', 'nqBoardControl'); textarea.rows = 4;
      textarea.setAttribute('aria-label', uiPlain(label('text')));
      freeFields.append(element('span', label('text'), undefined, 'nqBoardLabel'), textarea, element('p', label('textHint', { max: BOARD_MAX_CHARS }), undefined, 'nqBoardHint'));
      form.append(freeFields); controls.push(textarea);
    }
    const preview = element('p', undefined, undefined, 'nqBoardPreview'); preview.setAttribute('aria-label', uiPlain(label('preview')));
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
      setUiText(preview, uiJoin([templateText(templates, ids(), language())]));
    }
    let shown = null;
    const signature = () => { try { return store.list().map(row => row.id).join(','); } catch { return null; } };
    function refreshList() {
      shown = signature();
      list.replaceChildren();
      const rows = store.list().slice().sort((a, b) => b.at - a.at).concat(seed);
      let count = 0;
      for (const row of rows) {
        if (!Object.hasOwn(templates.signatures, row.sig)) continue;
        const text = row.kind === 'tpl' ? templateText(templates, row.tpl, language()) : row.kind === 'free'
          ? userText(checkBoardText(row.text, { freeSay: true, schoolNames: templates.schoolNames }))
          : contentText(seed, [seed.indexOf(row), 'text'], language());
        if (!text) continue;
        const line = label('line', { text, signature: contentText(templates, ['signatures', row.sig], language()) });
        list.append(element('li', line, undefined, 'nqBoardEntry'));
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
      if (!Object.hasOwn(templates.signatures, sig.value)) { setUiText(status, uiJoin([label('invalid')])); return; }
      let entry;
      if (kind.value === 'tpl') {
        if (!composeTemplate(templates, ids(), 'vi') || !composeTemplate(templates, ids(), 'en')) { setUiText(status, uiJoin([label('invalid')])); return; }
        entry = { kind: 'tpl', tpl: ids(), sig: sig.value };
      } else if (kind.value === 'free') {
        const freeSay = allowed() && !!textarea;
        const checked = checkBoardText(textarea?.value ?? '', { freeSay, schoolNames: templates.schoolNames });
        if (!checked.ok) {
          const key = checked.reasons.includes('no_free_say') ? 'noFreeSay' : checked.reasons.includes('too_long') ? 'tooLong' : 'declined';
          setUiText(status, uiJoin([label(key, key === 'tooLong' ? { max: BOARD_MAX_CHARS } : undefined)])); return;
        }
        entry = { kind: 'free', text: checked.text, sig: sig.value };
      } else { setUiText(status, uiJoin([label('invalid')])); return; }
      const result = store.post({ ...entry, at: now() });
      if (!result.ok) { setUiText(status, uiJoin([label(result.reason === 'daily' ? 'daily' : 'invalid')])); return; }
      setUiText(status, uiJoin([label(result.persisted ? 'saved' : 'savedMemory')]));
      if (textarea) textarea.value = '';
      refreshList();
      notify({ type: 'board_post', kind: entry.kind, sig: entry.sig });
    });
    // Remote entries usually arrive after the dialog has opened; redraw only when the entry set changed.
    const openedLanguage = language();let shownShared = shared();
    refreshOpen = () => {
      if (language() !== openedLanguage) { close(); open(); return; }
      if (shownShared !== shared()) { shownShared = shared();setUiText(notice, uiJoin([label(shownShared ? 'onlineNotice' : 'localNotice')])); }
      if (signature() !== shown) refreshList();
    };
    refreshPreview(); refreshList(); closeButton.focus();
    return true;
  }
  function dispose() { close(); releaseStyle?.(); releaseStyle = null; disposed = true; }
  return { open, close, dispose, isOpen: () => root !== null, refresh() { if (!disposed && root) refreshOpen?.(); } };
}
