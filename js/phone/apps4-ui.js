import { icon } from '../ui3/icon.js';

export function node(parent, tag, text, className) {
  const element = document.createElement(tag);
  if (text != null) element.textContent = text;
  if (className) element.className = className;
  parent?.append(element);
  return element;
}
export function loadApps4Style() {
  if (document.querySelector('link[data-apps4-css]')) return;
  const link = node(document.head, 'link');
  link.rel = 'stylesheet';
  link.href = new URL('../../css/ui3/apps4.css', import.meta.url).href;
  link.dataset.apps4Css = '';
}
export function appBody(host, name) {
  loadApps4Style();
  host.replaceChildren();
  host.scrollTop = 0;
  return node(host, 'section', null, `u3-apps4 u3-apps4-${name}`);
}
export function action(parent, text, run, glyph, primary = false) {
  const button = node(parent, 'button', null, `u3-button u3-button-${primary ? 'primary' : 'secondary'}`);
  button.type = 'button';
  if (glyph) button.append(icon(glyph, { size: 20 }));
  button.append(document.createTextNode(text));
  button.onclick = run;
  return button;
}
export function group(parent, title) {
  const section = node(parent, 'section', null, 'a4-section');
  node(section, 'h2', title, 'a4-section-title');
  return node(section, 'div', null, 'a4-group');
}
export function toggle(parent, text, checked, change, hint) {
  const label = node(parent, 'label', null, 'u3-toggle a4-toggle');
  const words=node(label, 'span', null, 'u3-toggle-text');
  node(words,'span',text,'u3-toggle-name');
  if(hint)node(words,'span',hint,'u3-toggle-hint');
  const input = node(label, 'input');
  input.type = 'checkbox'; input.setAttribute('role', 'switch'); input.checked = checked;
  const state = node(label, 'span', null, 'u3-toggle-state');
  const english=document.documentElement?.lang==='en';
  node(state, 'span', english?'On':'Bật', 'u3-toggle-is-on'); node(state, 'span', english?'Off':'Tắt', 'u3-toggle-is-off');
  node(node(label, 'span', null, 'u3-toggle-track'), 'span', null, 'u3-toggle-thumb');
  input.onchange = () => change(input.checked);
  return input;
}
// A radio group uses native arrow-key behaviour, with a full 44px label target.
export function choices(parent, label, options, selected, change) {
  const row = node(parent, 'div', null, 'a4-choices');
  row.setAttribute('role', 'radiogroup'); row.setAttribute('aria-label', label);
  const name = `a4-${++choices.id}`;
  for (const [value, text, glyph] of options) {
    const item = node(row, 'label');
    const input = node(item, 'input'); input.type = 'radio'; input.name = name; input.value = value; input.checked = value === selected;
    const content = node(item, 'span');
    if (glyph) content.append(icon(glyph, { size: 16 }));
    content.append(document.createTextNode(text));
    input.onchange = () => { if (input.checked) change(value); };
  }
  return row;
}
choices.id = 0;
