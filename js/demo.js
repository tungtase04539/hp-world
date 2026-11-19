import { birthYearBand as checkBirthYear } from './shared/age_rule.js';
import {pageLanguage,rememberLanguage} from './ui3/outgame.js';
import { PUBLIC_SOLO } from './solo.js';
import { COPY, POLICY_VERSION, COMMUNITY } from './demo_content.js';
import { lang, setLang, onLangChange } from './i18n.js';
import { registerModal } from './ui.js';

export const CONSENT_KEY = 'hp3d.demoConsent.v1';
export function ageBandFromYear(value, now = new Date()) { return checkBirthYear(value, now); }
export function readConsent() {
  try { return JSON.parse(localStorage.getItem(CONSENT_KEY) || 'null'); } catch { return null; }
}
export function detailedConsent() {
  const r = readConsent();
  return r?.version === POLICY_VERSION && r?.analytics === true;
}
function saveConsent(r) { try { localStorage.setItem(CONSENT_KEY, JSON.stringify(r)); } catch { /* session may still proceed */ } }
export function withdrawAnalytics() {
  const r = readConsent();
  if (r) saveConsent({ ...r, analytics: false, withdrawnAt: new Date().toISOString() });
}
const copy = () => COPY[lang] || COPY.vi;
function el(tag, text, parent) {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (parent) parent.append(node);
  return node;
}
function button(text, parent, fn) {
  const b = el('button', text, parent); b.type = 'button'; b.addEventListener('click', fn); return b;
}
function modal(title) {
  const previous = document.activeElement;
  const d = el('dialog'); d.className = 'demo-dialog';
  const unregister = registerModal({ isOpen: () => d.open, close: () => d.close(), blocking: true });
  const h = el('h2', title, d); h.id = 'demoDialogTitle'; d.setAttribute('aria-labelledby', h.id);
  // Prevent game controls and other document key handlers from acting through a dialog.
  d.addEventListener('keydown', e => e.stopPropagation());
  d.addEventListener('close', () => { unregister(); d.remove(); previous?.focus?.(); });
  document.body.append(d); d.showModal(); return d;
}
function paragraphs(body, parent) { body.forEach(s => el('p', s, parent)); }
// Online legal pages carry headed sections; the solo copy stays a plain paragraph list.
function legalText(c, kind, parent) {
  const list = c[kind + 'Sections'];
  if (!list) { paragraphs(c[kind + 'Body'], parent); return; }
  for (const section of list) { el('h2', section.h, parent); paragraphs(section.p, parent); }
}
function community(parent) {
  for (const [key, label] of [['zalo', 'Zalo'], ['discord', 'Discord']]) {
    if (COMMUNITY[key]) {
      const a = el('a', label, parent); a.href = COMMUNITY[key]; a.target = '_blank'; a.rel = 'noopener noreferrer';
    }
  }
}
export function showAbout() {
  const c = copy(), d = modal(c.about); paragraphs(c.aboutBody, d); community(d);
  button(lang === 'vi' ? 'English' : 'Tiếng Việt', d, () => { d.close(); setLang(lang === 'vi' ? 'en' : 'vi'); showAbout(); });
  button(c.close, d, () => { try { localStorage.setItem('hp3d.demoSeen.v1', POLICY_VERSION); } catch {} d.close(); });
}
export function showSettings() {
  const c = copy(), d = modal(c.settings);
  document.dispatchEvent(new CustomEvent('hp:hud-settings',{detail:d}));
  for (const key of ['terms', 'privacy', 'download']) {
    const a = el('a', c[key], d); a.href = `${key}.html?lang=${lang}`; a.target = '_blank'; a.rel = 'noopener';
  }
  if (!PUBLIC_SOLO) el('p', c.analytics + ': ' + (detailedConsent() ? '✓' : '—'), d);
  if (!PUBLIC_SOLO) button(c.withdraw, d, () => { withdrawAnalytics(); d.close(); });
  button(c.about, d, () => { d.close(); showAbout(); });
  button(c.close, d, () => d.close());
}
export function showFeedback() {
  document.dispatchEvent(new CustomEvent('hp:coach-event',{detail:{event:'feedback:open'}}));
  const c = copy(), d = modal(c.feedback); el('p', c.feedbackBody, d);
  const input = el('textarea', '', d); input.maxLength = 4000; input.setAttribute('aria-label', c.feedback);
  button(c.saveFeedback, d, () => {
    const report = { version: POLICY_VERSION, at: new Date().toISOString(), message: input.value };
    // No automatic chat/voice/position capture or upload; player reviews exactly what they send.
    const url = URL.createObjectURL(new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' }));
    const a = el('a', '', d); a.href = url; a.download = 'pho-cang-feedback.json'; a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  });
  community(d); button(c.close, d, () => d.close());
}
let pending = null;
export function requestDemoConsent() {
  if (pending) return pending;
  pending = new Promise(resolve => {
    const c = copy(), d = modal(c.consent);
    el('p', PUBLIC_SOLO ? c.draft : c.updated, d);
    const checks = [];
    for (const key of ['terms', 'privacy']) {
      const section = el('details', '', d); el('summary', c[key], section);
      const body = el('div', '', section); body.className = 'demo-reader'; body.tabIndex = 0;
      paragraphs(c[key + 'Body'], body);
      const label = el('label', '', section), check = el('input', '', label); check.type = 'checkbox'; check.disabled = true;
      label.append(document.createTextNode(c[key === 'terms' ? 'readTerms' : 'readPrivacy'])); checks.push(check);
      const unlock = () => { if (section.open && body.scrollTop + body.clientHeight >= body.scrollHeight - 4) check.disabled = false; };
      section.addEventListener('toggle', unlock); body.addEventListener('scroll', unlock);
    }
    const yearLabel = el('label', c.year, d), year = el('input', '', yearLabel);
    year.type = 'number'; year.min = '1900'; year.max = String(new Date().getFullYear()); year.inputMode = 'numeric';
    function checkbox(text) { const l = el('label', '', d), i = el('input', '', l); i.type = 'checkbox'; l.append(document.createTextNode(text)); return i; }
    const accept = checkbox(c.accept), analytics = checkbox(c.analytics);
    const error = el('p', '', d); error.setAttribute('role', 'alert');
    const yes = button(c.register, d, () => {
      const band = ageBandFromYear(year.value);
      if (!band) { error.textContent = c.ageError; return; }
      if (!accept.checked || checks.some(i => !i.checked || i.disabled)) return;
      const receipt = { version: POLICY_VERSION, acceptedAt: new Date().toISOString(), locale: lang, necessary: true, analytics: analytics.checked };
      saveConsent(receipt); result = { band, receipt }; d.close();
    });
    yes.disabled = true;
    d.addEventListener('change', () => { yes.disabled = !accept.checked || checks.some(i => !i.checked || i.disabled); });
    let result = null;
    button(c.cancel, d, () => d.close());
    d.addEventListener('close', () => { pending = null; resolve(result); }, { once: true });
  });
  return pending;
}

export function initDemo() {
  if (PUBLIC_SOLO) {
    const settings = document.getElementById('settingsDialog');
    if (settings) { const b = button(copy().about, settings, () => { settings.close(); showAbout(); }); onLangChange(() => { b.textContent = copy().about; }); }
    return;
  }
  const toolbar = el('nav'); toolbar.id = 'demoToolbar'; toolbar.setAttribute('aria-label', copy().settings);
  document.body.append(toolbar);
  const welcome = document.getElementById('welcome');
  toolbar.hidden = !!welcome && !welcome.hidden;
  const render = () => {
    toolbar.replaceChildren(); const c = copy();
    button(c.settings, toolbar, showSettings); button(c.feedback, toolbar, showFeedback).dataset.coach='hud.feedback';
    for (const [id, key] of [['btnMoto', 'callBike'], ['btnLang', 'language'], ['btnSound', 'sound'], ['btnHelp', 'help']]) {
      const b = document.getElementById(id); if (b) { b.title = c[key]; b.setAttribute('aria-label', c[key]); }
    }
    toolbar.setAttribute('aria-label', c.settings);
    document.title = c.brand + ' — ' + (lang==='vi'?'Ghé Hải Phòng, dạo một vòng phố':'Take a walk through Hải Phòng');
  };
  render(); onLangChange(render);
  const firstAbout = () => { try { if (localStorage.getItem('hp3d.demoSeen.v1') !== POLICY_VERSION) showAbout(); } catch { showAbout(); } };
  if (!toolbar.hidden) firstAbout();
  document.addEventListener('phocang:entered', e => { toolbar.hidden = false; if (!e.detail?.identity && !e.detail?.entry2) firstAbout(); });
}

export function renderDemoPage(kind) {
  const root = document.querySelector('main');
  // privacy.html ships one retention summary per language (<details lang="…">).
  const summaries = Object.fromEntries([...root.querySelectorAll('details')].map(node => [node.lang || 'vi', node.cloneNode(true)]));
  const render = () => {
    const retention = summaries[lang] || summaries.vi;
    rememberLanguage(lang); const c = copy(); root.replaceChildren(); document.title = `${c[kind]} — ${c.brand}`;
    button(lang === 'vi' ? 'English' : 'Tiếng Việt', root, () => setLang(lang === 'vi' ? 'en' : 'vi'));
    el('h1', c[kind], root); el('p', c.brand, root);
    if (kind === 'terms' || kind === 'privacy') { if (!PUBLIC_SOLO) el('p', c.updated, root).className = 'demo-updated'; legalText(c, kind, root); }
    else { el('p', c.installBody, root); if (PUBLIC_SOLO) paragraphs(c.privacyBody, root); }
    for (const k of ['terms', 'privacy', 'download']) { const a = el('a', c[k], root); a.href = `${k}.html?lang=${lang}`; }
    if (!PUBLIC_SOLO && retention && kind === 'privacy') root.append(retention);
    const contact = el('a', 'hotro@phocang.app', root); contact.href = 'mailto:hotro@phocang.app';
    const a = el('a', c.play, root); a.href = `index.html?lang=${lang}`;
    a.addEventListener('click', () => { try { sessionStorage.setItem('hp3d.navIntent', String(Date.now())); } catch {} });
  };
  onLangChange(render); setLang(pageLanguage());
}
