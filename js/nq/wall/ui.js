import { contentText, userText, uiFormat, uiPlain, setUiText, uiJoin } from '../../shared/ui_text.js';
import { checkBoardText, composeTemplate } from '../board/rules.js';
import { groupByKhoa, parseKhoa } from './wall.js';
import { templateText } from '../glue/templates.js';

export function createWallUI({ doc = globalThis.document, L, content, templates, store, getRole, canFreeSay = () => false, emit, now = Date.now, sync = null }) {
  let root = null, disposed = false, previousFocus = null, refreshOpen = null;
  const removers = [];
  const identity = () => { try { return getRole?.() ?? {}; } catch { return {}; } };
  const allowed = () => { try { return canFreeSay() === true; } catch { return false; } };
  const language = () => {
    const lang = doc.documentElement?.lang === 'en' ? 'en' : 'vi';
    return typeof L === 'function' ? (L(content.ui.title, lang) === content.ui.title.en ? 'en' : 'vi') : lang;
  };
  const label = key => contentText(content, ['ui', key], language());
  const shared = () => { try { return store.syncStatus?.() === 'online'; } catch { return false; } }; // NQBOARD3
  function listen(node, type, fn) { node.addEventListener(type, fn); removers.push(() => node.removeEventListener(type, fn)); }
  function node(tag, text, name) {
    const result = doc.createElement(tag);
    if (text) setUiText(result, uiJoin([text]));
    if (name) result.name = name;
    return result;
  }
  function close() {
    if (!root) return false;
    for (const remove of removers.splice(0)) remove();
    root.remove(); root = null; refreshOpen = null; previousFocus?.focus?.(); previousFocus = null;
    return true;
  }
  function open() {
    if (disposed || root) return false;
    previousFocus = doc.activeElement;
    root = node('div');
    Object.assign(root.style, { position: 'fixed', inset: '0', zIndex: '10000', background: '#07121bc9', display: 'grid', placeItems: 'center', padding: 'max(16px, env(safe-area-inset-top)) 16px max(16px, env(safe-area-inset-bottom))' });
    const panel = node('section');
    Object.assign(panel.style, { width: 'min(680px, 100%)', maxHeight: '90dvh', overflow: 'auto', boxSizing: 'border-box', border: '1px solid #b69463', borderRadius: '12px', background: '#182b25', color: '#f1efe0', padding: '20px', font: '16px "Be Vietnam Pro", sans-serif' });
    panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-modal', 'true'); panel.setAttribute('aria-label', uiPlain(label('title')));
    const header = node('header'), closeButton = node('button', label('close'));
    Object.assign(header.style, { position: 'sticky', top: '-20px', background: '#182b25', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '16px', padding: '8px 0', zIndex: '1' });
    closeButton.type = 'button'; closeButton.className = 'u3-button nqDialogClose'; header.append(node('h2', label('title')), closeButton);
    const notice = node('p', label(shared() ? 'onlineNotice' : 'localNotice')); // NQBOARD3
    panel.append(header, node('p', label('intro')), notice);
    const list = node('div');
    let shown = null;
    const signature = () => { try { return store.list().map(entry => entry.id).join(','); } catch { return null; } };
    function refresh() {
      shown = signature();
      list.replaceChildren();
      for (const cohort of groupByKhoa(store.list(), content.marks)) {
        const section = node('section'), heading = uiFormat(contentText(content, 'ui.panel', language()), { khoa: cohort.khoa });
        section.append(node('h3', heading));
        for (const e of cohort.marks) {
          let t;
          if (!e.kind) {
            const index = content.marks.indexOf(e); if (index < 0) continue;
            t = contentText(content, ['marks', index, 'text'], language());
          } else {
            if (e.kind === 'tpl' && (!e.tpl || typeof e.tpl !== 'object')) continue;
            const raw = e.text, freeSay = Boolean(e.kind === 'free');
            t = e.kind === 'tpl' ? templateText(templates, e.tpl, language()) : userText(checkBoardText(raw, { freeSay, schoolNames: templates.schoolNames }));
          }
          if (!t) continue;
          const item = node('article'); item.append(node('p', t), node('small', uiFormat(contentText(content, 'signature', language()), { khoa: cohort.khoa }))); section.append(item);
        }
        list.append(section);
      }
    }
    const controls = [closeButton];
    if (identity().role !== 'alumni') panel.append(node('p', label('alumniOnly')));
    else {
      const form = node('form'), status = node('p'); status.setAttribute('role', 'status'); status.setAttribute('aria-live', 'polite');
      function picker(name, caption, rows, key) {
        const field = node('label'), select = node('select', null, name);
        Object.assign(select.style, { display: 'block', width: '100%', minHeight: '44px', margin: '8px 0', font: 'inherit', background: '#22372f', color: '#f1efe0', border: '1px solid #b69463', borderRadius: '8px' });
        for (const [index, row] of rows.entries()) { const option = node('option', contentText(templates, [key, index], language())); option.value = row.id; select.append(option); }
        select.value = rows[0]?.id ?? ''; field.append(node('span', contentText(templates, ['ui', caption], language())), select); form.append(field); controls.push(select); return select;
      }
      const kindField = node('label'), kind = node('select', null, 'kind');
      kindField.append(node('span', contentText(templates, 'ui.kind', language())), kind); form.append(kindField);
      for (const value of allowed() ? ['tpl', 'free'] : ['tpl']) {
        const option = node('option', contentText(templates, ['ui', value === 'tpl' ? 'template' : 'free'], language())); option.value = value; kind.append(option);
      }
      Object.assign(kind.style, { minHeight: '44px', font: 'inherit', background: '#22372f', color: '#f1efe0', border: '1px solid #b69463', borderRadius: '8px' });
      kind.value = 'tpl'; controls.push(kind);
      const o = picker('o', 'opener', templates.openers, 'openers'), t = picker('t', 'target', templates.targets, 'targets'), w = picker('w', 'wish', templates.wishes, 'wishes');
      let textarea = null, freeField = null;
      if (allowed()) {
        freeField = node('label'); freeField.hidden = true; textarea = node('textarea', null, 'text'); textarea.rows = 4;
        textarea.setAttribute('aria-label', uiPlain(contentText(templates, 'ui.text', language())));
        Object.assign(textarea.style, { display: 'block', width: '100%', boxSizing: 'border-box', font: 'inherit', background: '#22372f', color: '#f1efe0', border: '1px solid #b69463', borderRadius: '8px' });
        freeField.append(node('span', contentText(templates, 'ui.text', language())), textarea); form.append(freeField); controls.push(textarea);
      }
      const submit = node('button', label('leaveMark')); submit.type = 'submit'; controls.push(submit);
      Object.assign(submit.style, { minHeight: '44px', padding: '8px 16px', marginTop: '12px', font: 'inherit', background: '#22372f', color: '#f1efe0', border: '1px solid #b69463', borderRadius: '8px' });
      form.append(node('p', label('onceADay')), submit, status); panel.append(form);
      listen(kind, 'change', () => { if (freeField) freeField.hidden = kind.value !== 'free'; for (const select of [o, t, w]) select.disabled = kind.value === 'free'; });
      listen(form, 'submit', event => {
        event.preventDefault();
        const current = identity();
        let khoa;
        try { khoa = parseKhoa(current.khoa, { nowMs: now() }); } catch {}
        if (current.role !== 'alumni') { close(); open(); return; } // NQBOARD3: revoke stale controls too.
        if (!khoa || !['tpl', 'free'].includes(kind.value)) { setUiText(status, uiJoin([label('blocked')])); return; }
        const input = { role: current.role, khoa: khoa.label, kind: kind.value, freeSay: allowed() };
        if (kind.value === 'free') {
          const verdict = checkBoardText(textarea?.value, { freeSay: input.freeSay && !!textarea, schoolNames: templates.schoolNames });
          if (!verdict.ok) { setUiText(status, uiJoin([label('blocked')])); return; }
          input.text = verdict.text;
        } else {
          input.tpl = { o: o.value, t: t.value, w: w.value };
          if (!composeTemplate(templates, input.tpl, 'vi') || !composeTemplate(templates, input.tpl, 'en')) { setUiText(status, uiJoin([label('blocked')])); return; }
        }
        const result = store.post(input);
        if (!result.ok) { setUiText(status, uiJoin([label(result.reason === 'daily' ? 'onceADay' : 'blocked')])); return; }
        setUiText(status, uiJoin([label(result.persisted ? 'saved' : 'savedMemory')]));
        if (textarea) textarea.value = '';
        refresh();
        const detail = { type: 'board_post', surface: 'wall', khoa: khoa.label, kind: input.kind };
        try { emit?.(detail); } catch {}
        try {
          const entry = { ...result.entry, surface: 'wall' };
          const pending = typeof sync === 'function' ? sync(entry) : sync?.post?.(entry);
          // FB-NQID: the server refused the cohort signature; reuse the blocked notice.
          Promise.resolve(pending).then(sent => { if (sent?.error === 'alumni_only') setUiText(status, uiJoin([label('blocked')])); }).catch(() => {});
        } catch {}
      });
    }
    panel.append(list); root.append(panel); doc.body.append(root);
    listen(closeButton, 'click', close); listen(root, 'click', event => { if (event.target === root) close(); });
    listen(doc, 'keydown', event => {
      if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); close(); }
      if (event.key === 'Tab') {
        const visible = controls.filter(c => !c.disabled && !c.hidden && !c.parentNode?.hidden), first = visible[0], last = visible.at(-1);
        if (event.shiftKey && doc.activeElement === first) { event.preventDefault(); last?.focus(); }
        else if (!event.shiftKey && doc.activeElement === last) { event.preventDefault(); first?.focus(); }
      }
    });
    // Marks pulled from the server arrive after the dialog opened; redraw only when the entry set changed.
    // NQBOARD3: role/takeover and language changes rebuild consent controls.
    const openedRole = identity().role, openedLanguage = language();let shownShared = shared();
    refreshOpen = () => {
      if (identity().role !== openedRole || language() !== openedLanguage) { close(); open(); return; }
      if (shownShared !== shared()) { shownShared = shared();setUiText(notice, uiJoin([label(shownShared ? 'onlineNotice' : 'localNotice')])); }
      if (signature() !== shown) refresh();
    };
    if (doc.defaultView?.addEventListener) {
      listen(doc.defaultView, 'hp3d:nq', () => refreshOpen?.());
      listen(doc.defaultView, 'storage', () => refreshOpen?.());
    }
    refresh(); closeButton.focus(); return true;
  }
  function dispose() { close(); disposed = true; }
  return { open, close, dispose, isOpen: () => root !== null, refresh() { if (!disposed && root) refreshOpen?.(); } };
}
