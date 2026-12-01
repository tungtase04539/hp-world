import { cdeImage } from './cde_art.js';
// D3-6 quest book. The integration package owns the menu button and passes a host element.
// This module is inert until createQuestBook is called; solo never imports js/net/*.
import { VI, EN } from '../i18n_dot3q.js';
import { questMarker } from '../quest_mapbridge.js';
import { PASSPORT_IDS } from '../shared/quest3_catalog.js';
import { storyPlayable } from '../shared/story3.js';
export { storyPlayable };

const TABS = Object.freeze(['story', 'jobs', 'daily', 'passport', 'collection']);
const TAB_KINDS = Object.freeze({ story: ['main', 'side'], jobs: ['job'], daily: ['daily', 'weekly'], passport: [], collection: ['collection', 'achievement', 'season'] });
const text = (x, lang) => typeof x === 'string' ? x : x?.[lang] ?? x?.vi ?? '';
const dictionary = lang => lang === 'en' ? EN : VI;

function currentCycle(q, now) {
  const day = new Date(now + 7 * 3600000);
  if (q.repeat?.mode === 'daily') return day.toISOString().slice(0, 10);
  if (q.repeat?.mode === 'weekly') {
    day.setUTCDate(day.getUTCDate() - (day.getUTCDay() + 6) % 7);
    return `week:${day.toISOString().slice(0, 10)}`;
  }
  if (q.repeat?.mode === 'cooldown') return `cooldown:${Math.floor(now / Math.max(1000, (q.repeat.cooldownS ?? 86400) * 1000))}`;
  return 'once';
}

export function questBookModel({ catalog = [], progress = [], stamps = [], tab = 'story', filter = 'active', trackedId = null, tutorial = null, showAll = false, staging = false, landmarks = [], now = Date.now() } = {}) {
  const known = new Map();
  for (const p of Array.isArray(progress) ? progress : []) {
    if (!p?.questId) continue;
    const key = `${p.questId}:${p.cycle ?? 'once'}`;
    const prior = known.get(key);
    if (!prior || Date.parse(p.updatedAt) > Date.parse(prior.updatedAt)) known.set(key, p);
  }
  const visible = (Array.isArray(catalog) ? catalog : []).filter(q => q && (q.status === 'live' || (staging && q.status === 'reviewed')));
  const accessible = showAll || tutorial?.finished || tutorial?.skipped?.length > 0;
  const step = Number(String(tutorial?.step ?? 'T13').replace('T', ''));
  const unlocked = accessible || !Number.isInteger(step) ? TABS : TABS.filter(t => (t === 'story' || t === 'daily' ? step >= 4 : t === 'jobs' ? step >= 9 : t === 'passport' ? step >= 12 : true));
  const selected = unlocked.includes(tab) ? tab : unlocked[0] ?? 'story';
  const stampSet = new Set((Array.isArray(stamps) ? stamps : []).map(x => typeof x === 'string' ? x : x.landmark_id));
  const landmarkNames = new Map((Array.isArray(landmarks) ? landmarks : []).map(x => [x.id, x.name]));
  const rows = selected === 'passport'
    ? PASSPORT_IDS.map(id => ({ id, title: landmarkNames.get(id), stamp: stampSet.has(id) }))
    : visible.filter(q => TAB_KINDS[selected]?.includes(q.kind)).map(q => ({ ...q, progress: known.get(`${q.id}:${currentCycle(q, now)}`) ?? null }));
  const filtered = rows.filter(q => selected === 'passport' ? (filter === 'done' ? q.stamp : !q.stamp)
    : filter === 'done' ? ['done', 'claimed'].includes(q.progress?.status) : !['done', 'claimed'].includes(q.progress?.status));
  return { tabs: unlocked, tab: selected, rows: filtered, trackedId: filtered.some(q => q.id === trackedId) ? trackedId : null, showAll: !!showAll };
}

function element(tag, cls, label) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (label !== undefined) e.textContent = label;
  return e;
}

export function createQuestBook({ host, map2 = null, onTrack = () => {}, onAction = () => {}, onClose = () => {}, lang = 'vi' } = {}) {
  if (!host || typeof document === 'undefined') return null;
  const shell = element('section', 'dot3q-book pc-kit pc-panel pc-glass');
  shell.setAttribute('role', 'dialog');
  shell.setAttribute('aria-modal', 'false');
  shell.hidden = true;
  host.appendChild(shell);
  let currentLang = lang, data = {}, tab = 'story', filter = 'active', trackedId = null, showAll = false;
  function render() {
    const d = dictionary(currentLang), model = questBookModel({ ...data, tab, filter, trackedId, showAll });
    tab = model.tab;
    shell.replaceChildren();
    const head = element('header', 'dot3q-book-head');
    head.appendChild(element('h2', '', d.questBook));
    const close = element('button', 'dot3q-icon-button', '×'); close.type = 'button'; close.setAttribute('aria-label', currentLang === 'en' ? 'Close quest book' : 'Đóng sổ nhiệm vụ'); close.addEventListener('click', () => { shell.hidden = true; onClose(); }); head.appendChild(close);
    shell.appendChild(head);
    const nav = element('nav', 'dot3q-tabs'); nav.setAttribute('aria-label', d.questBook);
    for (const id of model.tabs) {
      const b = element('button', id === tab ? 'dot3q-tab is-active' : 'dot3q-tab', d[id]); b.type = 'button'; b.setAttribute('aria-pressed', String(id === tab));
      b.addEventListener('click', () => { tab = id; render(); }); nav.appendChild(b);
    }
    shell.appendChild(nav);
    const tools = element('div', 'dot3q-tools');
    for (const id of ['active', 'done']) {
      const b = element('button', filter === id ? 'dot3q-filter is-active' : 'dot3q-filter', d[id]); b.type = 'button'; b.setAttribute('aria-pressed', String(filter === id));
      b.addEventListener('click', () => { filter = id; render(); }); tools.appendChild(b);
    }
    const all = element('button', 'dot3q-show-all', d.showAll); all.type = 'button'; all.setAttribute('aria-pressed', String(showAll));
    all.addEventListener('click', () => { showAll = !showAll; render(); }); tools.appendChild(all);
    shell.appendChild(tools);
    const list = element('div', 'dot3q-quest-list'); list.setAttribute('role', 'list');
    for (const q of model.rows) {
      const card = element('article', 'dot3q-quest-card pc-card'); card.setAttribute('role', 'listitem');
      const artwork = q.stamp === true ? cdeImage('stamp', q.id) : q.kind === 'job' ? cdeImage('job', q.jobId || q.target?.jobId) : null;
      if (artwork) card.appendChild(artwork);
      else if (['achievement','season'].includes(q.kind)) {
        const art = element('img'); art.src = 'assets/uikit/art/achievement-64.webp'; art.alt = ''; art.loading = 'lazy'; card.appendChild(art);
      }
      const top = element('div', 'dot3q-quest-top'); top.appendChild(element('h3', '', q.stamp !== undefined ? text(q.title, currentLang) || q.id : text(q.title, currentLang)));
      const status = q.stamp !== undefined ? (q.stamp ? d.done : d.active) : ['done', 'claimed'].includes(q.progress?.status) ? d.done : d.active;
      top.appendChild(element('span', 'dot3q-status', status)); card.appendChild(top);
      if (q.stamp === undefined) {
        card.appendChild(element('p', '', text(q.summary, currentLang)));
        const step = q.steps?.find(s => s.id === q.progress?.stepId) ?? q.steps?.[0];
        if (step) card.appendChild(element('p', 'dot3q-step', text(step.text, currentLang)));
        const action = q.progress?.status === 'done' ? 'claim' : !q.progress || q.progress.status === 'locked' ? 'start' : storyPlayable(q) ? 'play' : null;
        if (action) {
          const b = element('button', 'dot3q-track pc-btn', currentLang === 'en' ? (action === 'claim' ? 'Claim reward' : action === 'play' ? 'Continue' : 'Accept quest') : (action === 'claim' ? 'Nhận thưởng' : action === 'play' ? 'Làm tiếp' : 'Nhận nhiệm vụ'));
          b.type = 'button'; b.addEventListener('click', () => onAction(action, q)); card.appendChild(b);
        }
        const target = step?.target?.landmarkId;
        const publicPoint = target && questMarker(map2, target);
        if (publicPoint && !['done', 'claimed'].includes(q.progress?.status)) {
          const b = element('button', 'dot3q-track', trackedId === q.id ? `✓ ${d.track}` : d.track); b.type = 'button';
          b.setAttribute('aria-pressed', String(trackedId === q.id));
          b.addEventListener('click', () => { trackedId = q.id; onTrack({ questId: q.id, landmarkId: target, point: publicPoint }); render(); }); card.appendChild(b);
        }
      }
      list.appendChild(card);
    }
    if (!model.rows.length) list.appendChild(element('p', 'dot3q-empty', currentLang === 'en' ? 'No entries here yet.' : 'Chưa có mục nào ở đây.'));
    shell.appendChild(list);
  }
  render();
  return Object.freeze({
    show() { shell.hidden = false; render(); }, hide() { shell.hidden = true; },
    render(next = {}) { data = next; if (typeof next.showAll === 'boolean') showAll = next.showAll; render(); },
    setLanguage(next) { currentLang = next === 'en' ? 'en' : 'vi'; render(); },
    destroy() { shell.remove(); },
    get element() { return shell; },
  });
}

// Loaded with the book, outside the introduction's JavaScript budget.
export async function questAction(kind, q, { qnet, solo, gameHour }) {
  if (qnet) {
    const result = await qnet.intent({ kind, targetId: q.id });
    if (!result?.ok) throw new Error('quest_unavailable');
    return result.data;
  }
  await solo.enableQuests();
  const result = kind === 'start' ? solo.startQuest(q, { gameHour: Math.floor(gameHour) }) : solo.claimQuest(q);
  if (!result.ok) throw new Error('quest_unavailable');
  return null;
}

export function downloadSave(backup) {
  const url = URL.createObjectURL(new Blob([backup], { type: 'application/json' }));
  const a = document.createElement('a'); a.href = url; a.download = 'hai-phong-save.json'; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
