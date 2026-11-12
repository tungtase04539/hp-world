import { icon } from '../ui3/icon.js';
export const tr = (ctx, vi, en) => ctx.lang === 'en' ? en : vi;
export function add(parent, tag, text, cls) {
  const n = document.createElement(tag);
  if (text != null) n.textContent = text;
  if (cls) n.className = cls;
  parent.append(n); return n;
}
export function action(parent, text, run, primary = false) {
  const b = add(parent, 'button', text, `u3-button u3-button-compact u3-button-${primary ? 'primary' : 'secondary'}`);
  b.type = 'button'; b.addEventListener('click', run); return b;
}
export function iconButton(parent, glyph, label, run) {
  const b = action(parent, '', run); b.classList.add('u3-button-icon');
  b.setAttribute('aria-label', label); b.append(icon(glyph, {size:20})); return b;
}
export function avatar(parent, name, online = false) {
  const a = add(parent, 'span', String(name || '?').trim().charAt(0).toUpperCase(), 'social-avatar');
  a.dataset.tint=String([...String(name||'')].reduce((hash,c)=>(hash*31+c.codePointAt(0))>>>0,0)%4);
  a.setAttribute('aria-hidden', 'true');
  if (online) add(a, 'i', '', 'social-presence'); return a;
}
export function searchField(parent, placeholder) {
  const field=add(parent,'label',null,'social-search-field');field.append(icon('search-messages',{size:20}));
  const input=add(field,'input',null,'social-search');input.type='search';input.placeholder=placeholder;input.setAttribute('aria-label',placeholder);return input;
}
export function body(host) {
  if (!document.getElementById('ui3-social-css')) {
    const link = document.createElement('link'); link.id = 'ui3-social-css'; link.rel = 'stylesheet';
    link.href = new URL('../../css/ui3/phone-social.css', import.meta.url).href; document.head.append(link);
  }
  host.replaceChildren(); return add(host, 'section', null, 'u3-social');
}
export function tabs(parent, items, active, change) {
  const bar = add(parent, 'div', null, 'social-tabs'); bar.setAttribute('role', 'tablist');
  bar.setAttribute('aria-label', document.documentElement.lang === 'en' ? 'Views' : 'Chế độ xem');
  const selected=items.some(([id])=>id===active)?active:items[0]?.[0];
  const buttons = items.map(([id, label]) => {
    const b = action(bar, label, () => change(id)); b.setAttribute('role', 'tab');
    b.dataset.tab=id;b.dataset.tabLabel=label;
    b.setAttribute('aria-selected', String(id === selected)); b.tabIndex = id === selected ? 0 : -1;
    b.addEventListener('keydown', e => {
      const index = buttons.indexOf(b); let next;
      if (e.key === 'ArrowRight') next = (index + 1) % buttons.length;
      if (e.key === 'ArrowLeft') next = (index + buttons.length - 1) % buttons.length;
      if (e.key === 'Home') next = 0;
      if (e.key === 'End') next = buttons.length - 1;
      if (next !== undefined) { e.preventDefault();e.stopPropagation();const appHost=parent.parentNode;change(items[next][0]);appHost?.querySelectorAll('[role=tab]')[next]?.focus(); }
    }); return b;
  }); return bar;
}
export function tabCount(bar,id,count) {
  const button=[...bar.querySelectorAll('button')].find(b=>b.dataset.tab===id);if(!button)return;
  button.textContent=button.dataset.tabLabel;
  if(count>0)add(button,'span',String(count),'social-tab-count');
}
export function heading(parent, text) { return add(parent, 'h2', text, 'social-label'); }
export function status(parent, text = '') { const p = add(parent, 'p', text, 'social-status'); p.setAttribute('role', 'status'); return p; }
export function row(parent, name, preview, run, online = false) {
  const b = add(parent, 'button', null, 'social-row'); b.type = 'button'; avatar(b, name, online);
  const copy = add(b, 'span', null, 'social-copy'); add(copy, 'strong', name); add(copy, 'span', preview, 'social-preview');
  b.addEventListener('click', run); return b;
}
// Snapshot ownership and view revision prevent late responses writing into another screen/account.
export function lifecycle() {
  let version = 0, context = null, owner;
  const identity = ctx => ctx?.net?.hudIdentity?.().playerId;
  return {
    mount(ctx) { context = ctx; owner = identity(ctx); version++; },
    next() { return ++version; },
    valid(token) { return !!context && version === token && identity(context) === owner; },
    dispose() { context = null; version++; },
  };
}
