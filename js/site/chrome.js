// SITE1 (21/11/2026): khung chung của các trang ngoài (cẩm nang, nhật ký, góp ý, tải về):
// ngôn ngữ (?lang=vi|en, nhớ lựa chọn như trang đầu), nhãn thanh trên + chân trang, đánh dấu trang đang xem.
// Không import gì nặng: chỉ dùng bộ ngôn ngữ của js/ui3/outgame.js.
import { CHAT_APP } from './names.js';
import { pageLanguage, rememberLanguage } from '../ui3/outgame.js';

export const lang = pageLanguage();
rememberLanguage(lang);
export const en = lang === 'en';
export const t = (vi, english) => (en ? english : vi);
export { GROUP_URL } from './names.js';

const LABELS = {
  vi: { guide: 'Cẩm nang', devlog: 'Nhật ký', ideas: 'Góp ý', download: 'Tải về', group: `Nhóm ${CHAT_APP}`, play: 'Vào phố',
    privacy: 'Quyền riêng tư', terms: 'Điều khoản', home: 'Trang đầu', nav: 'Các trang', age: '© Phố Cảng · Từ 16 tuổi', skip: 'Bỏ qua thanh điều hướng' },
  en: { guide: 'Guide', devlog: 'Updates', ideas: 'Ideas', download: 'Install', group: `${CHAT_APP} group`, play: 'Enter the city',
    privacy: 'Privacy', terms: 'Terms', home: 'Home', nav: 'Pages', age: '© Phố Cảng · Ages 16+', skip: 'Skip navigation' },
};

// Liên kết nội bộ giữ ?lang=en để người đọc tiếng Anh không bị trả về tiếng Việt.
export function withLang(href) {
  if (!en || !href || /^(https?:|mailto:|#)/.test(href)) return href;
  const [base, hash = ''] = href.split('#');
  return base + (base.includes('?') ? '&' : '?') + 'lang=en' + (hash ? '#' + hash : '');
}

export function mountChrome(page, doc = document) {
  doc.documentElement.lang = lang;
  const labels = LABELS[lang];
  for (const el of doc.querySelectorAll('[data-s]')) {
    const text = labels[el.dataset.s];
    if (text) el.textContent = text;
  }
  for (const el of doc.querySelectorAll('[data-s-label]')) el.setAttribute('aria-label', labels[el.dataset.sLabel] || '');
  for (const a of doc.querySelectorAll('a[data-s],a[data-lang-keep]')) {
    const href = a.getAttribute('href');
    if (href && !a.dataset.langDone) { a.setAttribute('href', withLang(href)); a.dataset.langDone = '1'; }
    if (a.dataset.s === page && a.closest('.site-nav')) a.setAttribute('aria-current', 'page');
  }
  const toggle = doc.getElementById('siteLang');
  if (toggle) {
    toggle.textContent = en ? 'Tiếng Việt' : 'English';
    toggle.lang = en ? 'vi' : 'en';
    toggle.href = (en ? '?lang=vi' : '?lang=en') + (location.hash || '');
  }
}

// Tạo phần tử nhanh (textContent: không bao giờ chèn HTML từ dữ liệu).
export function el(tag, attrs, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs || {})) {
    if (value == null || value === false) continue;
    if (key === 'class') node.className = value;
    else if (key === 'text') node.textContent = value;
    else if (key.startsWith('on')) node.addEventListener(key.slice(2), value);
    else node.setAttribute(key, value === true ? '' : value);
  }
  for (const child of children.flat()) if (child != null && child !== false) node.append(child);
  return node;
}

// Biểu tượng từ sprite UI3 (assets/ui3/icons.svg).
export function icon(name, prefix = '../', size = 22) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('aria-hidden', 'true'); svg.setAttribute('width', size); svg.setAttribute('height', size); svg.setAttribute('class', 'site-icon');
  const use = document.createElementNS('http://www.w3.org/2000/svg', 'use');
  use.setAttribute('href', `${prefix}assets/ui3/icons.svg#${name}`);
  svg.append(use);
  return svg;
}

// Bỏ dấu tiếng Việt để tìm kiếm không phân biệt dấu.
export const fold = s => String(s).normalize('NFD').toLowerCase().replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd');
