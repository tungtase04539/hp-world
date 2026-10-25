import { registerPhoneApp } from './registry.js';

// LIFE1 and LIFE2 share one launcher while keeping their own state and cleanup.
const sections = new Map();
let selected = 'activities', mounted = null, target = null, context = null;
const app = {
  id: 'activities', title: { vi: 'Hoạt động', en: 'Activities' },
  icon: 'assets/uikit/icons/quest.svg', order: 35, solo: true,
  mount(host, ctx, params) { target = host; context = ctx; show(params); },
  onParams(params) { show(params); },
  unmount() { mounted?.unmount?.(); mounted = null; target = context = null; },
};
function show(params) {
  if (!target) return;
  mounted?.unmount?.();
  target.replaceChildren();
  if (sections.has(params?.activity)) selected = params.activity;
  const nav = document.createElement('nav');
  nav.className = 'life2-tabs';
  nav.setAttribute('aria-label', context.lang === 'en' ? 'Activities' : 'Hoạt động');
  for (const section of sections.values()) {
    const button = document.createElement('button');
    button.type = 'button'; button.className = 'pc-btn';
    button.dataset.coach = 'activity.' + section.id;
    button.textContent = section.id === 'activities'
      ? (context.lang === 'en' ? 'Street life' : 'Đời sống phố')
      : (context.lang === 'en' ? 'Fishing, kites & check-ins' : 'Câu cá, diều & check-in');
    button.setAttribute('aria-pressed', String(section.id === selected));
    button.onclick = () => show({ activity: section.id });
    nav.append(button);
  }
  const body = document.createElement('div');
  target.append(nav, body);
  mounted = sections.get(selected) || sections.values().next().value;
  mounted?.mount(body, context, params);
}
export function registerActivityApp(section) {
  sections.set(section.id, section);
  registerPhoneApp(app);
}
