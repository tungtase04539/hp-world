import { registerPhoneApp } from './registry.js';
import { appBody } from './apps4-ui.js';
import { showActivity } from '../ui3/activity-overlay.js';

// LIFE1 and LIFE2 share one launcher while keeping their own state and cleanup.
const sections = new Map();
const games = new Map();
export function openActivity(id='activities',params={}) {
  const section=sections.get(id);if(!section)return false;
  return showActivity(section,params,games.get(id));
}
let selected = 'activities', mounted = null, target = null, context = null, revision=0;
const app = {
  id: 'activities', title: { vi: 'Hoạt động', en: 'Activities' },
  icon: 'assets/uikit/icons/quest.svg', order: 35, solo: true,
  mount(host, ctx, params) { target = appBody(host, 'activities'); context = ctx; show(params); },
  onParams(params) { show(params); },
  unmount() { revision++;mounted?.unmount?.(); mounted = null; target = context = null; },
};
function show(params) {
  if (!target) return;
  const ticket=++revision;
  // Legacy deep links still resolve, but gameplay is never mounted in the phone.
  if(params?.point||params?.leisure){
    const id=params.activity||'activities';
    queueMicrotask(()=>{if(ticket===revision&&target)openActivity(id,params);});return;
  }
  mounted?.unmount?.();
  target.replaceChildren();
  if (sections.has(params?.activity)) selected = params.activity;
  const nav = document.createElement('nav');
  nav.className = 'life2-tabs';
  nav.dataset.a4MainTabs = '';
  nav.setAttribute('role', 'tablist');
  nav.setAttribute('aria-label', context.lang === 'en' ? 'Activities' : 'Hoạt động');
  const ordered=[...sections.values()].sort((a,b) => a.id === b.id ? 0 : a.id === 'activities' ? -1 : b.id === 'activities' ? 1 : 0);
  for (const section of ordered) {
    const button = document.createElement('button');
    button.type = 'button'; button.className = 'pc-btn';
    button.dataset.coach = 'activity.' + section.id;
    button.textContent = section.tab ? section.tab[context.lang === 'en' ? 'en' : 'vi'] : section.id === 'activities'
      ? (context.lang === 'en' ? 'Street life' : 'Đời sống phố')
      : (section.id === 'thu-vui' ? (context.lang === 'en' ? 'Fishing & kites' : 'Câu cá & diều') : section.title[context.lang === 'en' ? 'en' : 'vi']);
    button.setAttribute('aria-pressed', String(section.id === selected));
    button.setAttribute('role', 'tab');
    button.setAttribute('aria-selected', String(section.id === selected));
    button.setAttribute('aria-controls', 'a4-activity-panel');
    button.id = 'a4-activity-' + section.id;
    button.tabIndex = section.id === selected ? 0 : -1;
    button.onclick = () => show({ activity: section.id });
    button.onkeydown = event => {
      const ids = ordered.map(section=>section.id), index = ids.indexOf(selected);
      const next = event.key === 'Home' ? ids[0] : event.key === 'End' ? ids.at(-1) : event.key === 'ArrowRight' ? ids[(index + 1) % ids.length] : event.key === 'ArrowLeft' ? ids[(index + ids.length - 1) % ids.length] : null;
      if (!next) return;
      event.preventDefault(); show({ activity: next });
      target.querySelector('#a4-activity-' + next)?.focus();
    };
    nav.append(button);
  }
  const body = document.createElement('div');
  body.id = 'a4-activity-panel';
  body.setAttribute('role', 'tabpanel');
  body.setAttribute('aria-labelledby', 'a4-activity-' + selected);
  target.append(nav, body);
  mounted = sections.get(selected) || sections.values().next().value;
  (mounted?.directory||mounted?.mount)?.(body, context, params);
}
export function registerActivityApp(section,game) {
  sections.set(section.id, section);
  games.set(section.id,game);
  registerPhoneApp(app);
}
