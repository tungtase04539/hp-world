// SITE1 (21/11/2026): trang Nhật ký phát triển (/nhat-ky/) — dữ liệu ở js/site/devlog_data.js.
import { en, t, el, icon, mountChrome, withLang } from './chrome.js';
import { GROUPS, TAGS, WEEK, ENTRIES } from './devlog_data.js';

const L = pair => pair[en ? 1 : 0];
const $ = id => document.getElementById(id);
mountChrome('devlog');
document.title = t('Nhật ký phát triển · Phố Cảng', 'Updates · Phố Cảng');
$('eyebrow').textContent = t('Nhật ký phát triển', 'Development diary');
$('title').textContent = t('Phố Cảng có gì mới?', 'What is new in Phố Cảng?');
$('intro').textContent = t('Ghi ngắn những gì vừa đổi trong phố. Không kể hết đâu — vào phố tự tìm mới vui.',
  'Short notes on what changed in the city. We do not tell everything; finding it yourself is half the fun.');

export function formatDate(iso, english = en) {
  const [y, m, d] = iso.split('-').map(Number);
  return english ? new Date(Date.UTC(y, m - 1, d)).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })
    : `${String(d).padStart(2, '0')}/${String(m).padStart(2, '0')}/${y}`;
}

// Tuần này ở Phố Cảng
{
  const box = $('week');
  box.append(el('h2', null, icon('u3-calendar'), el('span', { text: t('Tuần này ở Phố Cảng', 'This week in Phố Cảng') })));
  const grid = el('div', { class: 'week-grid' });
  for (const [key, label, cls] of [['done', t('Vừa xong', 'Just done'), 'green'], ['doing', t('Đang làm', 'In progress'), 'sun'], ['next', t('Sắp tới', 'Coming up'), 'teal']]) {
    const col = el('div', { class: 'week-col' }, el('span', { class: 'site-chip ' + cls, text: label }));
    const ul = el('ul'); for (const pair of WEEK[key]) ul.append(el('li', { text: L(pair) }));
    grid.append(col); col.append(ul);
  }
  box.append(grid);
}

// Bộ lọc thẻ + dòng thời gian
const used = [...new Set(ENTRIES.flatMap(e => e.tags))];
const filters = $('filters');
let active = 'all';
const fromHash = decodeURIComponent((location.hash.match(/^#tag-(.+)$/) || [])[1] || '');
if (used.includes(fromHash)) active = fromHash;
const button = (key, label) => el('button', { type: 'button', 'data-tag': key, 'aria-pressed': String(key === active), text: label, onclick: () => select(key) });
filters.append(button('all', t('Tất cả', 'All')), ...used.map(key => button(key, L(TAGS[key]))));

const list = $('timeline');
for (const entry of ENTRIES) {
  const item = el('li', { class: 'log-entry', 'data-tags': entry.tags.join(' '), id: 'd-' + entry.date });
  item.append(el('time', { datetime: entry.date, text: formatDate(entry.date) }), el('h2', { text: L(entry.title) }));
  for (const group of ['new', 'smooth', 'fixed']) {
    const rows = entry.items.filter(([g]) => g === group);
    if (!rows.length) continue;
    const block = el('div', { class: 'log-group ' + group }, el('span', { class: 'log-label', text: L(GROUPS[group]) }));
    const ul = el('ul'); for (const [, pair] of rows) ul.append(el('li', { text: L(pair) }));
    block.append(ul); item.append(block);
  }
  item.append(el('p', { class: 'log-tags' }, ...entry.tags.map(tag => el('span', { class: 'site-chip', text: '#' + L(TAGS[tag]) }))));
  list.append(item);
}

function select(key) {
  active = key;
  for (const b of filters.querySelectorAll('button')) b.setAttribute('aria-pressed', String(b.dataset.tag === key));
  let shown = 0;
  for (const item of list.children) { const hit = key === 'all' || item.dataset.tags.split(' ').includes(key); item.hidden = !hit; if (hit) shown++; }
  $('count').textContent = t(`${shown} cập nhật`, `${shown} update${shown === 1 ? '' : 's'}`);
  try { history.replaceState(null, '', key === 'all' ? location.pathname + location.search : '#tag-' + key); } catch { /* sandboxed */ }
}
select(active);

// Bạn báo – chúng tôi sửa
{
  const strip = $('report');
  strip.append(icon('u3-lightbulb', '../', 28),
    el('div', null, el('strong', { text: t('Bạn báo — chúng tôi sửa', 'You report, we fix') }),
      el('p', { text: t('Nhiều dòng “Đã sửa” ở trên bắt đầu từ một lời nhắn của người chơi. Thấy gì lạ hay có ý hay, kể cho chúng tôi nghe.',
        'Many “Fixed” lines above began as a note from a player. Seen something odd or have an idea? Tell us.') })),
    el('a', { class: 'site-button', href: withLang('../gop-y/'), text: t('Gửi góp ý', 'Send an idea') }));
}
document.documentElement.classList.add('site-ready');
