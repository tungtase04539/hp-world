// SITE1 (21/11/2026): trang Tải về (download.html) — hướng dẫn thêm vào màn hình chính theo từng nền tảng.
import { en, t, el, icon, mountChrome, withLang } from './chrome.js';
import { PLATFORMS, detectPlatform, UI, GUIDES, FAQ } from './install_data.js';
import { inAppBrowser, chromeIntentUrl } from '../shared/inapp.js';

const L = pair => pair[en ? 1 : 0];
const $ = id => document.getElementById(id);
const P = ''; // download.html nằm ở gốc trang
mountChrome('download');
document.title = t('Tải về · Phố Cảng', 'Install · Phố Cảng');
$('eyebrow').textContent = L(UI.eyebrow);
$('title').textContent = L(UI.title);
$('intro').textContent = L(UI.intro);

// Hình minh hoạ đơn giản (SVG nét theo currentColor, màu theo biến UI3).
const SVGNS = 'http://www.w3.org/2000/svg';
const GLYPHS = {
  share: [['path', 'M8.5 9.5H6.5v10.5h11V9.5h-2'], ['path', 'M12 2.8v11.4'], ['path', 'M8.4 6.4 12 2.8l3.6 3.6']],
  addhome: [['rect', { x: 3.5, y: 3.5, width: 17, height: 17, rx: 4.5 }], ['path', 'M12 8.2v7.6'], ['path', 'M8.2 12h7.6']],
  kebab: [['circle', { cx: 12, cy: 5.5, r: 1.7 }], ['circle', { cx: 12, cy: 12, r: 1.7 }], ['circle', { cx: 12, cy: 18.5, r: 1.7 }]],
  dots: [['circle', { cx: 5.5, cy: 12, r: 1.7 }], ['circle', { cx: 12, cy: 12, r: 1.7 }], ['circle', { cx: 18.5, cy: 12, r: 1.7 }]],
  burger: [['path', 'M4.5 7h15'], ['path', 'M4.5 12h15'], ['path', 'M4.5 17h15']],
  install: [['rect', { x: 3.5, y: 4.5, width: 17, height: 12, rx: 2 }], ['path', 'M9 20.2h6'], ['path', 'M12 7.6v5.2'], ['path', 'M9.6 10.6 12 13l2.4-2.4']],
};
function glyph(name, size = 26) {
  const svg = document.createElementNS(SVGNS, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24'); svg.setAttribute('width', size); svg.setAttribute('height', size); svg.setAttribute('aria-hidden', 'true'); svg.setAttribute('class', 'glyph');
  for (const [tag, attrs] of GLYPHS[name]) {
    const node = document.createElementNS(SVGNS, tag);
    if (typeof attrs === 'string') node.setAttribute('d', attrs); else for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
    if (tag === 'circle') node.setAttribute('class', 'fill');
    svg.append(node);
  }
  return svg;
}
const ART = {
  // Thanh dưới trình duyệt, nút Chia sẻ được tô sáng.
  share: () => el('div', { class: 'mock mock-bar bottom' }, el('span', { class: 'mock-dim', text: '‹' }), el('span', { class: 'mock-dim', text: '›' }), el('span', { class: 'mock-hot' }, glyph('share')), el('span', { class: 'mock-dim' }, glyph('dots', 22))),
  // Một dòng trong bảng Chia sẻ.
  addhome: () => el('div', { class: 'mock mock-sheet' }, el('div', { class: 'mock-row mock-faded', text: t('Sao chép', 'Copy') }),
    el('div', { class: 'mock-row mock-hot-row' }, el('span', { text: t('Thêm vào MH chính', 'Add to Home Screen') }), glyph('addhome', 22)), el('div', { class: 'mock-row mock-faded', text: t('Thêm dấu trang', 'Add Bookmark') })),
  kebab: () => el('div', { class: 'mock mock-bar top' }, el('span', { class: 'mock-url', text: 'phocang.app' }), el('span', { class: 'mock-hot' }, glyph('kebab'))),
  dots: () => el('div', { class: 'mock mock-bar top' }, el('span', { class: 'mock-url', text: t('Ứng dụng nhắn tin', 'Chat app') }), el('span', { class: 'mock-hot' }, glyph('dots'))),
  burger: () => el('div', { class: 'mock mock-bar bottom' }, el('span', { class: 'mock-dim', text: '‹' }), el('span', { class: 'mock-dim', text: '›' }), el('span', { class: 'mock-dim', text: '⌂' }), el('span', { class: 'mock-hot' }, glyph('burger'))),
  pcbar: () => el('div', { class: 'mock mock-bar top wide' }, el('span', { class: 'mock-url', text: 'phocang.app' }), el('span', { class: 'mock-hot' }, glyph('install')), el('span', { class: 'mock-dim' }, glyph('kebab', 22))),
  icon: () => el('div', { class: 'mock mock-home' }, ...[0, 1, 2].map(() => el('span', { class: 'mock-app' })),
    el('span', { class: 'mock-app mine' }, el('img', { src: P + 'assets/brand/icon-192.png', width: 52, height: 52, alt: '' }), el('small', { text: 'Phố Cảng' }))),
};

const root = $('install');
const platform = (() => { const q = new URLSearchParams(location.search).get('os'); return PLATFORMS.includes(q) ? q : detectPlatform(); })();
const app = inAppBrowser(navigator.userAgent);
const homeUrl = new URL(P || './', location.href).href;

// Mở trong ứng dụng nhắn tin: cảnh báo + sao chép liên kết (+ mở Chrome trên Android).
if (app) {
  const box = el('div', { class: 'site-card inapp-warn', role: 'note' }, icon('u3-warning', P, 28), el('p', { text: L(UI.inApp) }));
  const actions = el('div', { class: 'inapp-actions' });
  const copyStatus = el('span', { class: 'site-note', role: 'status' });
  actions.append(el('button', { type: 'button', class: 'site-button secondary', text: L(UI.copy), onclick: async () => {
    try { await navigator.clipboard.writeText(homeUrl); copyStatus.textContent = L(UI.copied); } catch { copyStatus.textContent = homeUrl; }
  } }));
  const intent = platform === 'android' ? chromeIntentUrl(homeUrl) : null;
  if (intent) actions.append(el('a', { class: 'site-button', href: intent, text: L(UI.openChrome) }));
  box.append(actions, copyStatus); root.append(box);
}

// Nút "Cài ngay" khi trình duyệt báo cài được (Chrome/Edge trên Android và máy tính).
const quick = el('div', { class: 'site-card quick-install', hidden: true });
root.append(quick);
let deferred = null;
addEventListener('beforeinstallprompt', event => {
  event.preventDefault(); deferred = event;
  quick.replaceChildren(el('p', { text: L(UI.installReady) }), el('button', { type: 'button', class: 'site-button', onclick: async () => {
    if (!deferred) return; deferred.prompt(); const choice = await deferred.userChoice.catch(() => null); deferred = null;
    if (choice?.outcome === 'accepted') quick.replaceChildren(el('p', { text: L(UI.installed) }));
  } }, icon('u3-download', P), el('span', { text: L(UI.installNow) })));
  quick.hidden = false;
});
addEventListener('appinstalled', () => { quick.hidden = false; quick.replaceChildren(el('p', { text: L(UI.installed) })); });

// Thẻ chọn nền tảng
root.append(el('h2', { class: 'pick-title', text: L(UI.pick) }), el('p', { class: 'site-note', text: L(UI.detected) }));
const tablist = el('div', { class: 'site-tabs', role: 'tablist', 'aria-label': L(UI.pick) });
const panels = el('div');
root.append(tablist, panels);
const TAB_ICON = { ios: 'u3-phone', android: 'u3-phone', pc: 'u3-devices' };
const tabs = {};
for (const key of PLATFORMS) {
  const tab = el('button', { type: 'button', role: 'tab', id: 'tab-' + key, 'aria-controls': 'panel-' + key, 'aria-selected': 'false', tabindex: '-1', onclick: () => select(key) }, icon(TAB_ICON[key], P), el('span', { text: L(UI.tabs[key]) }));
  const panel = el('section', { role: 'tabpanel', id: 'panel-' + key, 'aria-labelledby': 'tab-' + key, hidden: true, class: 'install-panel' });
  for (const step of GUIDES[key]) {
    const card = el('article', { class: 'site-card install-step' });
    const text = el('div', { class: 'install-text' }, el('h3', { text: L(step.title) }));
    const ol = el('ol'); for (const pair of step.steps) ol.append(el('li', { text: L(pair) })); text.append(ol);
    card.append(text, el('figure', { class: 'install-art', 'aria-hidden': 'true' }, ART[step.art]()));
    panel.append(card);
  }
  if (key === 'ios') {
    const notes = el('div', { class: 'site-card install-notes' }, el('h3', { text: t('Ghi chú', 'Notes') }));
    const ul = el('ul'); for (const pair of GUIDES.iosNotes) ul.append(el('li', { text: L(pair) })); notes.append(ul); panel.append(notes);
  }
  tabs[key] = tab; tablist.append(tab); panels.append(panel);
}
function select(key, focus = false) {
  for (const k of PLATFORMS) {
    const on = k === key;
    tabs[k].setAttribute('aria-selected', String(on)); tabs[k].tabIndex = on ? 0 : -1;
    $('panel-' + k).hidden = !on;
  }
  if (focus) tabs[key].focus();
}
tablist.addEventListener('keydown', event => {
  const i = PLATFORMS.findIndex(k => tabs[k].getAttribute('aria-selected') === 'true');
  const move = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
  if (move) { event.preventDefault(); select(PLATFORMS[(i + move + PLATFORMS.length) % PLATFORMS.length], true); }
});
select(platform);

// Hỏi đáp
{
  const card = el('section', { class: 'site-card install-faq' }, el('h2', null, icon('u3-info', P), el('span', { text: L(UI.faq) })));
  for (const pair of FAQ) { const [q, a] = L(pair); card.append(el('details', null, el('summary', { text: q }), el('p', { text: a }))); }
  card.append(el('p', { class: 'install-cta' }, el('a', { class: 'site-button', href: withLang('./'), text: L(UI.play) }),
    el('a', { class: 'site-button secondary', href: withLang('cam-nang/'), text: t('Đọc Cẩm nang', 'Read the guide') })));
  root.append(card);
}
document.documentElement.classList.add('site-ready');
