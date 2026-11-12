import json from '../../../content/nq/roles.json' with {type:'json'};
import {L as localize} from '../contract.js';
import {contentTable, contentText, setUiText} from '../../shared/ui_text.js';

export const ROLES = contentTable(json, 'content/nq/roles.json');
export function shouldPromptOnEnter(identity) { return !identity.get(); }

export function createRolePicker({doc = globalThis.document, L = localize, strings = ROLES, identity, onDone = () => {}} = {}) {
  let root = null, previousFocus = null, disposed = false;
  let selection = null, years, yearsRow, error, save;
  let cleanups = [];
  const buttons = [];
  function listen(target, type, fn) {
    target.addEventListener(type, fn);
    cleanups.push(() => target.removeEventListener(type, fn));
  }
  function label(element, key) {
    const pair = key.split('.').reduce((row, part) => row[part], strings);
    // The injected NQ00 L selects the DOM language; text stays in the registered table.
    setUiText(element, contentText(ROLES, key, L(pair) === pair.en ? 'en' : 'vi'));
  }
  function make(tag, parent, key) {
    const element = doc.createElement(tag);
    if (key) label(element, key);
    parent.appendChild(element);
    return element;
  }
  function choose(role) {
    selection = role;
    for (const button of buttons) button.setAttribute('aria-pressed', button.getAttribute('data-role') === role ? 'true' : 'false');
    yearsRow.hidden = role === 'guest';
    years.hidden = role === 'guest';
    error.hidden = true;
    years.setAttribute('aria-invalid', 'false');
    save.disabled = false;
  }
  function close() {
    if (!root) return;
    for (const cleanup of cleanups.splice(0)) cleanup();
    root.remove();
    root = null;
    buttons.length = 0;
    selection = null;
    years = yearsRow = error = save = null;
    previousFocus?.focus?.();
    previousFocus = null;
  }
  function open(reason = 'first') {
    if (disposed || root || !['first','panel'].includes(reason)) return;
    previousFocus = doc.activeElement;
    root = make('div', doc.body);
    Object.assign(root.style, {position:'fixed',inset:'0',zIndex:'10000',display:'flex',alignItems:'center',justifyContent:'center',padding:'12px',boxSizing:'border-box',background:'rgba(0,0,0,0.55)'});
    const dialog = make('section', root);
    dialog.setAttribute('role', 'dialog');
    dialog.setAttribute('aria-modal', 'true');
    Object.assign(dialog.style, {width:'min(100%, 351px)',maxHeight:'calc(100dvh - 24px)',overflowY:'auto',boxSizing:'border-box',padding:'16px',borderRadius:'12px',background:'#fffdf5',color:'#243531',font:'16px system-ui, sans-serif'});
    const title = make('h2', dialog, 'picker.title');
    title.id = 'nq-role-title';
    dialog.setAttribute('aria-labelledby', title.id);
    make('p', dialog, 'picker.help');
    for (const role of ['student','alumni','guest']) {
      const button = make('button', dialog, 'roles.' + role);
      button.type = 'button';
      button.setAttribute('data-role', role);
      button.setAttribute('aria-pressed', 'false');
      Object.assign(button.style, {display:'block',width:'100%',minHeight:'44px',marginBottom:'8px',font:'inherit',whiteSpace:'normal'});
      listen(button, 'click', () => choose(role));
      buttons.push(button);
    }
    yearsRow = make('div', dialog);
    const caption = make('label', yearsRow, 'picker.years');
    years = make('input', yearsRow);
    years.id = 'nq-role-years';
    caption.setAttribute('for', years.id);
    years.type = 'text';
    years.inputMode = 'numeric';
    years.maxLength = 9;
    years.autocomplete = 'off';
    Object.assign(years.style, {display:'block',width:'100%',minHeight:'44px',boxSizing:'border-box',font:'inherit'});
    const hint = make('p', yearsRow, 'picker.yearsHelp');
    hint.id = 'nq-role-years-help';
    error = make('p', dialog);
    error.id = 'nq-role-error';
    error.setAttribute('role', 'alert');
    error.style.color = '#9b2525';
    error.hidden = true;
    years.setAttribute('aria-describedby', hint.id + ' ' + error.id);
    listen(years, 'input', () => { error.hidden = true; years.setAttribute('aria-invalid','false'); });
    save = make('button', dialog, 'picker.save');
    save.type = 'button';
    save.setAttribute('data-action', 'save');
    save.disabled = true;
    save.style.minHeight = '44px';
    listen(save, 'click', () => {
      if (!selection) return;
      const result = identity.set({role:selection, khoa:selection === 'guest' ? undefined : years.value});
      if (!result.ok) {
        label(error, 'errors.' + (Object.hasOwn(ROLES.errors,result.code) ? result.code : 'format'));
        error.hidden = false;
        years.setAttribute('aria-invalid','true');
        years.focus();
        return;
      }
      const record = identity.get();
      close();
      onDone(record);
    });
    const exit = make('button', dialog, 'picker.close');
    exit.type = 'button';
    exit.setAttribute('data-action','close');
    exit.style.minHeight = '44px';
    listen(exit,'click',close);
    listen(doc,'keydown',event => {
      if (event.key === 'Escape') { event.preventDefault(); close(); return; }
      if (event.key !== 'Tab') return;
      const focusable = [...buttons, ...(yearsRow.hidden ? [] : [years]), ...(!save.disabled ? [save] : []), exit];
      const index = focusable.indexOf(doc.activeElement);
      if (index < 0 || (event.shiftKey && index === 0) || (!event.shiftKey && index === focusable.length - 1)) {
        event.preventDefault();
        focusable[event.shiftKey ? focusable.length - 1 : 0].focus();
      }
    });
    const record = identity.get();
    years.value = record?.khoa ?? '';
    // An undecided picker initially shows only the three roles.
    yearsRow.hidden = !record || record.role === 'guest';
    years.hidden = yearsRow.hidden;
    if (record) choose(record.role);
    (buttons.find(button => button.getAttribute('data-role') === record?.role) ?? buttons[0]).focus();
  }
  function dispose() { close(); disposed = true; }
  return {open, close, dispose};
}
