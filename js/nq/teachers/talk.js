export function createTeacherTalk({ document: doc, L, content, flowers, onClose = () => {}, index = 0, extraActions = () => [] }) {
  const records = new Map(content.teachers.map(row => [row.id, row]));
  const cursors = new Map(), bindings = [];
  let root = null, previousFocus = null, disposed = false;
  let buttons, teacher, kind, line, gift, claimButton, nextButton, closeButton, highlight;
  let extras = [], custom = null;
  function listen(target, type, handler, options) {
    target.addEventListener(type, handler, options);
    bindings.push({ target, type, handler, options });
  }
  function unlisten(target) {
    for (let cursor = bindings.length - 1; cursor >= 0; cursor--) {
      const binding = bindings[cursor];
      if (target && binding.target !== target) continue;
      binding.target.removeEventListener(binding.type, binding.handler, binding.options);
      bindings.splice(cursor, 1);
    }
  }
  function element(tag, host, text) {
    const node = doc.createElement(tag);
    if (text !== undefined) node.textContent = text;
    host.append(node);
    return node;
  }
  function action(host, label, handler, primary = false) {
    const node = element('button', host, L(label));
    node.type = 'button';
    node.className = `u3-button u3-button-${primary ? 'primary' : 'secondary'}`;
    Object.assign(node.style, { minHeight: '48px', padding: '8px 16px', maxWidth: '100%', whiteSpace: 'normal' });
    listen(node, 'click', handler);
    return node;
  }
  function selectLine(mode, advance = false) {
    const lines = mode === 'custom' ? custom : teacher[mode], key = teacher.id + ':' + mode;
    let cursor = cursors.get(key);
    if (cursor === undefined) {
      const supplied = typeof index === 'function' ? index({ teacherId: teacher.id, kind: mode, length: lines.length }) : index;
      cursor = Number.isFinite(supplied) ? Math.trunc(supplied) : 0;
    } else if (advance) cursor++;
    cursor = ((cursor % lines.length) + lines.length) % lines.length;
    cursors.set(key, cursor);
    return lines[cursor];
  }
  function refreshActions() {
    const snapshot = flowers.state();
    const canGive = snapshot.held === 1 && typeof snapshot.day === 'string' && snapshot.given[teacher.id] !== snapshot.day;
    if (!canGive && gift) {
      const focused = doc.activeElement === gift;
      unlisten(gift); gift.remove(); gift = null;
      if (focused) nextButton.focus();
    }
    if (canGive && !gift) gift = action(buttons, content.ui.give, () => {
      const result = flowers.give(teacher.id);
      if (result.ok) { kind = 'thanks'; line.textContent = L(selectLine(kind, true)); }
      else line.textContent = L(teacher.noFlower);
      refreshActions();
    }, true);
    if (gift) {
      gift.dataset.highlightGift = highlight ? 'true' : 'false';
      gift.style.boxShadow = highlight ? 'var(--glow-accent, 0 0 12px rgba(255, 200, 90, .7))' : '';
    }
    if (claimButton) {
      claimButton.disabled = snapshot.held === 1 || snapshot.day === null || snapshot.claimDay === snapshot.day;
      claimButton.textContent = L(claimButton.disabled ? content.ui.claimed : content.ui.claim);
    }
  }
  function close() {
    if (!root) return;
    unlisten();
    root.remove(); root = null;
    teacher = buttons = line = gift = claimButton = nextButton = closeButton = custom = null;
    extras = [];
    const focus = previousFocus; previousFocus = null;
    focus?.focus?.();
    onClose();
  }
  function keydown(event) {
    if (event.key === 'Escape') {
      event.preventDefault(); event.stopPropagation(); close();
    } else if (event.key === 'Tab') {
      const buttons = [nextButton, ...extras, claimButton, gift, closeButton].filter(node => node && !node.disabled);
      const current = buttons.indexOf(doc.activeElement);
      const next = (current + (event.shiftKey ? -1 : 1) + buttons.length) % buttons.length;
      event.preventDefault(); buttons[next]?.focus();
    }
  }
  // `lines` (vi/en pairs) replaces the room greeting where the teacher stands elsewhere.
  function show({ teacherId, role, highlightGift = false, lines = null }) {
    if (disposed || !records.has(teacherId)) return;
    if (!root) previousFocus = doc.activeElement;
    else { unlisten(); root.remove(); }
    gift = claimButton = null;
    teacher = records.get(teacherId);
    custom = Array.isArray(lines) && lines.length ? lines : null;
    kind = custom ? 'custom' : role === 'alumni' ? 'alumni' : 'greet';
    highlight = highlightGift;
    root = doc.createElement('section');
    root.className = 'u3-card';
    root.dataset.nqTeacherId = teacher.id;
    root.setAttribute('role', 'dialog');
    root.setAttribute('aria-modal', 'true');
    root.setAttribute('aria-label', L(content.ui.dialogLabel));
    Object.assign(root.style, { position: 'fixed', zIndex: '1400', left: '50%', bottom: 'max(16px, env(safe-area-inset-bottom))',
      transform: 'translateX(-50%)', width: 'min(560px, calc(100vw - 24px))', maxHeight: '70vh', overflow: 'auto',
      padding: '16px', boxSizing: 'border-box', background: 'var(--glass-solid, #17242d)', color: 'var(--ink, #f4f0e8)', borderRadius: '16px' });
    element('h2', root, L(teacher.role));
    line = element('p', root, L(selectLine(kind)));
    line.style.margin = '0 0 12px';
    line.setAttribute('aria-live', 'polite');
    buttons = element('div', root);
    Object.assign(buttons.style, { display: 'flex', flexWrap: 'wrap', gap: '8px', marginTop: '12px' });
    nextButton = action(buttons, content.ui.next, () => { line.textContent = L(selectLine(kind, true)); refreshActions(); });
    extras = extraActions({teacherId, role}).map(item => {
      const node = action(buttons, item.label, () => { if (!node.disabled) { close(); item.run(); } });
      node.disabled = item.disabled === true;
      return node;
    });
    if (teacher.spot === 'gate') claimButton = action(buttons, content.ui.claim, () => {
      const result = flowers.claim();
      line.textContent = L(result.ok ? content.ui.claimed : teacher.noFlower);
      refreshActions();
    });
    closeButton = action(buttons, content.ui.close, close);
    refreshActions();
    doc.body.append(root);
    listen(doc, 'keydown', keydown, true);
    (highlightGift && gift ? gift : nextButton).focus();
  }
  function dispose() {
    if (disposed) return;
    disposed = true;
    close();
    unlisten();
    cursors.clear();
  }
  return Object.freeze({ show, close, dispose, get root() { return root; }, get listenerCount() { return bindings.length; } });
}
