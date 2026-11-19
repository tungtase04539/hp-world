import teacherJson from '../../../content/nq/teachers.json' with {type:'json'};
import {contentTable,contentText,setUiText,uiPlain} from '../../shared/ui_text.js';

const COPY = contentTable(teacherJson,'content/nq/teachers.json');
const pairs = new Map();
function indexPairs(node) {
  if (!node || typeof node !== 'object') return;
  if (typeof node.vi === 'string') pairs.set(JSON.stringify([node.vi,node.en]),node);
  else for (const value of Object.values(node)) indexPairs(value);
}
indexPairs(COPY);
// Legacy callers inject raw teacher records; match them to the registered table.
// Optional room/timeline pairs already carry their own registered provenance.
const trustedPair = pair => pairs.get(JSON.stringify([pair?.vi,pair?.en])) ?? pair;

export function createTeacherTalk({ document: doc, L, content, flowers, onClose = () => {}, index = 0, extraActions = () => [], onGive = (_id, commit) => { commit(); return true; } }) {
  const language = () => L(content.ui.close) === content.ui.close.en ? 'en' : 'vi';
  const records = new Map(content.teachers.map(row => [row.id, row]));
  const cursors = new Map(), bindings = [];
  let root = null, previousFocus = null, disposed = false;
  let buttons, teacher, kind, line, gift, claimButton, nextButton, closeButton, highlight;
  let extras = [], custom = null;
  let giving = false; // GESTURE1: reserve the button until the physical hand-over.
  // NQMISC2: retain the pair, not a translated string, for live locale changes.
  let currentLine=null,title=null,extraLabels=[];
  const paintLine=pair=>{currentLine=trustedPair(pair);setUiText(line,contentText(currentLine,language()));};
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
  function element(tag, host) {
    const node = doc.createElement(tag);
    host.append(node);
    return node;
  }
  function textElement(tag, host, text) {
    const node = element(tag,host);setUiText(node,text);return node;
  }
  function action(host, label, handler, primary = false) {
    const node = textElement('button', host, contentText(trustedPair(label),language()));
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
      if (giving) return;
      giving = true; gift.disabled = true;
      const id = teacher.id, panel = root; let committed = false;
      const cancel = () => { if (root === panel) {giving = false; refreshActions();} };
      const commit = () => {
        if (committed) return {ok:false}; committed = true;
        const result = flowers.give(id); giving = false;
        if (root && teacher.id === id) {
          if (result.ok) { kind = 'thanks'; paintLine(selectLine(kind, true)); }
          else paintLine(teacher.noFlower);
          refreshActions();
        }
        return result;
      };
      if (onGive(id, commit, cancel) === false) { giving = false; paintLine(teacher.noFlower); refreshActions(); }
    }, true);
    if (gift) {
      gift.disabled = giving; // GESTURE1
      gift.dataset.highlightGift = highlight ? 'true' : 'false';
      gift.style.boxShadow = highlight ? 'var(--glow-accent, 0 0 12px rgba(255, 200, 90, .7))' : '';
    }
    if (claimButton) {
      claimButton.disabled = snapshot.held === 1 || snapshot.day === null || snapshot.claimDay === snapshot.day;
      setUiText(claimButton,contentText(trustedPair(claimButton.disabled ? content.ui.claimed : content.ui.claim),language()));
    }
    const ordered = orderedButtons(), focused = doc.activeElement;
    if (ordered.some((button,index)=>buttons.children[index]!==button)) {
      for (const button of ordered) buttons.append(button);
      if (ordered.includes(focused)) (focused.disabled ? ordered.find(node=>!node.disabled) : focused)?.focus();
    }
  }
  function orderedButtons() {
    return [gift,claimButton&&!claimButton.disabled?claimButton:null,nextButton,...extras.filter(node=>!node.disabled),
      claimButton?.disabled?claimButton:null,...extras.filter(node=>node.disabled),closeButton].filter(Boolean);
  }
  function close() {
    if (!root) return;
    giving = false; // GESTURE1: closing cancels an unfinished exchange through its owner.
    unlisten();
    root.remove(); root = null;
    teacher = buttons = line = gift = claimButton = nextButton = closeButton = custom = currentLine = title = null;
    extras = [];extraLabels=[];
    const focus = previousFocus; previousFocus = null;
    focus?.focus?.();
    onClose();
  }
  function keydown(event) {
    if (event.key === 'Escape') {
      event.preventDefault(); event.stopPropagation(); close();
    } else if (event.key === 'Tab') {
      const buttons = orderedButtons().filter(node => !node.disabled);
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
    // NQMISC2: a location greeting continues into the full deck for this visitor role.
    const deck=role==='alumni'?'alumni':role==='student'?'greet':teacher.guest?'guest':'greet';
    custom = Array.isArray(lines) && lines.length ? [...lines,...teacher[deck]] : null;
    kind = custom ? 'custom' : role === 'alumni' ? 'alumni' : role === 'student' ? 'greet' : teacher.guest ? 'guest' : 'greet'; // NQMISC2
    highlight = highlightGift;
    root = doc.createElement('section');
    root.className = 'u3-card';
    root.dataset.nqTeacherId = teacher.id;
    root.setAttribute('role', 'dialog');
    root.setAttribute('aria-modal', 'true');
    root.setAttribute('aria-label', uiPlain(contentText(trustedPair(content.ui.dialogLabel),language())));
    Object.assign(root.style, { position: 'fixed', zIndex: '1400', left: '50%', bottom: 'max(16px, env(safe-area-inset-bottom))',
      transform: 'translateX(-50%)', width: 'min(560px, calc(100vw - 24px))', maxHeight: '70vh', overflow: 'auto',
      padding: '16px', boxSizing: 'border-box', background: 'var(--glass-solid, #17242d)', color: 'var(--ink, #f4f0e8)', borderRadius: '16px' });
    title = textElement('h2', root, contentText(trustedPair(teacher.role),language()));
    line = element('p', root);paintLine(selectLine(kind));
    line.style.margin = '0 0 12px';
    line.setAttribute('aria-live', 'polite');
    buttons = element('div', root);
    Object.assign(buttons.style, { display: 'flex', flexWrap: 'wrap', gap: '8px', marginTop: '12px' });
    nextButton = action(buttons, content.ui.next, () => { paintLine(selectLine(kind, true)); refreshActions(); });
    extraLabels=[];
    extras = extraActions({teacherId, role}).map(item => {
      const node = action(buttons, item.label, () => { if (!node.disabled) { close(); item.run(); } });
      extraLabels.push(item.label);node.disabled = item.disabled === true;
      return node;
    });
    if (teacher.spot === 'gate') claimButton = action(buttons, content.ui.claim, () => {
      const result = flowers.claim();
      paintLine(result.ok ? content.ui.claimed : teacher.noFlower);
      refreshActions();
    });
    closeButton = action(buttons, content.ui.close, close);
    refreshActions();
    doc.body.append(root);
    listen(doc, 'keydown', keydown, true);
    orderedButtons().find(node=>!node.disabled)?.focus();
  }
  // NQMISC2: no cursor advance or DOM replacement on a language switch.
  function refreshLocale() {
    if(!root)return;
    root.setAttribute('aria-label',uiPlain(contentText(trustedPair(content.ui.dialogLabel),language())));
    setUiText(title,contentText(trustedPair(teacher.role),language()));paintLine(currentLine);
    for(const [node,pair] of [[nextButton,content.ui.next],[closeButton,content.ui.close],[gift,content.ui.give],...extras.map((node,i)=>[node,extraLabels[i]])])
      if(node)setUiText(node,contentText(trustedPair(pair),language()));
    refreshActions();
  }
  function dispose() {
    if (disposed) return;
    disposed = true;
    close();
    unlisten();
    cursors.clear();
  }
  return Object.freeze({ show, close, dispose, refreshLocale, get root() { return root; }, get listenerCount() { return bindings.length; } });
}
