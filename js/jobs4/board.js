import { freezeData } from '../shared/v2/econ.js';

export const TEXT = freezeData({
  accept: {vi: 'Nhận ca', en: 'Accept shift'}, active: {vi: 'Tiếp tục ca', en: 'Continue shift'},
  locked: {vi: 'Chưa mở', en: 'Locked'},
  sea_closed: {vi: 'Vùng biển chưa mở', en: 'Sea area is not open'},
  shift_closed: {vi: 'Chưa đúng giờ hoặc bậc nghề', en: 'Outside your shift hours or rank'},
  plugin_unavailable: {vi: 'Nghề này sắp mở', en: 'This job is coming soon'},
  hoc_viec: {vi: 'Học việc', en: 'Apprentice'}, tho: {vi: 'Thợ', en: 'Worker'},
  tho_ca: {vi: 'Thợ cả', en: 'Foreperson'}, chu: {vi: 'Chủ', en: 'Owner'},
});
export function boardModel(offers = [], ranks = {}) {
  return freezeData(offers.map(offer => {
    const progress = Array.isArray(ranks) ? ranks.find(r => r.jobId === offer.jobId) : ranks[offer.jobId];
    return {jobId: offer.jobId, taskId: offer.taskId ?? null, name: offer.name ?? {vi: offer.jobId, en: offer.jobId},
      rank: progress?.rank ?? offer.rank, level: progress?.level ?? offer.level ?? 1, xp: progress?.xp ?? offer.xp ?? 0,
      available: offer.available === true, reason: offer.reason ?? null, active: offer.status === 'accepted'};
  }));
}
let nextReasonId = 0;
export function renderJobOffers(root, model, {lang = 'vi', onAccept = () => {}} = {}) {
  root.replaceChildren();
  for (const row of model) {
    const card = document.createElement('section'), title = document.createElement('h3'), info = document.createElement('p');
    title.textContent = row.name[lang] ?? row.name.vi;
    info.className = 'jobs4-progress';
    info.textContent = `${TEXT[row.rank]?.[lang] ?? row.rank} · ${row.level} · ${row.xp} XP`;
    const button = document.createElement('button'); button.type = 'button';
    button.className = 'u3-button u3-button-primary jobs4-primary';
    button.textContent = !row.available ? TEXT.locked[lang] : row.active ? TEXT.active[lang] : TEXT.accept[lang];
    button.disabled = !row.available; button.onclick = () => onAccept(row.taskId);
    card.append(title, info, button);
    if (!row.available) {
      const reason = document.createElement('p'); reason.className = 'jobs4-reason';
      reason.id = `jobs4-reason-${++nextReasonId}`;
      button.setAttribute('aria-describedby', reason.id);
      reason.textContent = TEXT[row.reason]?.[lang] ?? TEXT.plugin_unavailable[lang];
      card.append(reason);
    }
    root.append(card);
  }
}
