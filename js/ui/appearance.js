// N1 profile choice lives on this device; online LOOK restores the saved server profile.
import { tx, onLangChange } from '../i18n.js';
import { on } from '../gamehooks.js';

const KEY = 'hp3d.appearance.v1';
const valid = (v) => v === 'male' || v === 'female';

export function initAppearance({ ui, releaseKeys, deferRig = null }) {
  let gender = 'male', chosen = false, ctx = null, pending = null, opener = null, explicitChoice = false, profile = {};
  try {
    const saved = JSON.parse(localStorage.getItem(KEY));
    if (saved && typeof saved === 'object' && !Array.isArray(saved)) profile = saved;
    if (valid(saved?.gender)) { gender = saved.gender; chosen = true; }
  } catch (e) { /* private mode / an older malformed profile */ }

  if (valid(window.__hpEntryGender)) { gender = window.__hpEntryGender; chosen = true; }

  const row = document.createElement('fieldset');
  row.id = 'appearanceChoice';
  row.className = 'appearance-choice';
  const legend = document.createElement('legend');
  row.append(legend);
  const choices = [];
  for (const value of ['male', 'female']) {
    const b = document.createElement('button');
    b.type = 'button';
    b.dataset.gender = value;
    b.addEventListener('click', () => select(value, true));
    row.append(b); choices.push(b);
  }
  document.getElementById('startBtn').before(row);

  const button = document.createElement('button');
  button.id = 'btnAppearance'; button.type = 'button'; button.textContent = '⚙';
  document.getElementById('btnHelp').before(button);
  const modal = document.createElement('div');
  modal.className = 'appearance-modal hidden';
  modal.setAttribute('role', 'dialog'); modal.setAttribute('aria-modal', 'true');
  const card = document.createElement('div'); card.className = 'appearance-card';
  const heading = document.createElement('h3'); heading.id = 'appearanceHeading';
  modal.setAttribute('aria-labelledby', heading.id);
  const note = document.createElement('p');
  const close = document.createElement('button'); close.type = 'button';
  const modalChoices = row.cloneNode(true);
  modalChoices.removeAttribute('id');
  modalChoices.querySelectorAll('button').forEach((b) => {
    b.addEventListener('click', () => { select(b.dataset.gender, true); closeModal(); });
    choices.push(b);
  });
  card.append(heading, note, modalChoices, close); modal.append(card); document.body.append(modal);
  const hint = document.createElement('p');
  hint.id = 'appearanceHint'; hint.className = 'appearance-hint';
  legend.after(hint);
  function closeModal() { modal.classList.add('hidden'); opener?.focus(); }
  button.addEventListener('click', () => {
    opener = button; releaseKeys(); modal.classList.remove('hidden');
    modalChoices.querySelector('button').focus();
  });
  close.addEventListener('click', closeModal);
  modal.addEventListener('keydown', (e) => {
    if (e.key !== 'Tab') return;
    const focusable = [...modal.querySelectorAll('button')];
    const first = focusable[0], last = focusable.at(-1);
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  });
  ui.registerModal({ blocking: true, isOpen: () => !modal.classList.contains('hidden'), close: closeModal });

  function render() {
    const title = tx({ vi: 'Chọn nhân vật', en: 'Choose your character' });
    legend.textContent = title; modalChoices.querySelector('legend').textContent = title;
    hint.textContent = tx({ vi: 'Chọn một nhân vật để vào phố', en: 'Choose a character to enter the city' });
    hint.hidden = chosen || !matchMedia('(pointer:coarse) and (max-width:700px)').matches;
    if (hint.hidden) row.removeAttribute('aria-describedby');
    else row.setAttribute('aria-describedby', hint.id);
    heading.textContent = tx({ vi: 'Cài đặt nhân vật', en: 'Character settings' });
    button.title = heading.textContent; button.setAttribute('aria-label', heading.textContent);
    note.textContent = tx({ vi: 'Có thể đổi nhân vật bất cứ lúc nào. Lựa chọn được lưu vào hồ sơ.', en: 'Change your character at any time. Your choice is saved to your profile.' });
    close.textContent = tx({ vi: 'Đóng', en: 'Close' });
    for (const b of choices) {
      b.textContent = b.dataset.gender === 'male' ? tx({ vi: 'Nam', en: 'Male' }) : tx({ vi: 'Nữ', en: 'Female' });
      b.setAttribute('aria-pressed', String(chosen && b.dataset.gender === gender));
    }
  }
  function select(value, send) {
    if (!valid(value)) return;
    gender = value; chosen = true;
    if (send) explicitChoice = true;
    profile = { ...profile, gender };
    try { localStorage.setItem(KEY, JSON.stringify(profile)); } catch (e) { /* usable for this session */ }
    if (ctx) {
      ctx.pState.gender = gender;
      ctx.player.setGender(gender);
      ctx.player.setHelmetProfile?.(profile);
      if (send) ctx.getNet()?.setGender?.(gender);
    }
    render();
    if (pending) { const resume = pending; pending = null; resume(); }
  }
  // deferRig (TIER <= 1 entry card, hotfix phone-D): Nam/Nữ toggles do not reload the player body; the committed
  // choice (Chơi) does, so at most one lite body is parsed while the city builds.
  on('appearance', (a) => { if (!valid(a?.gender) || (!a.commit && deferRig?.())) return; select(a.gender, false); });
  onLangChange(render); render();
  return {
    get gender() { return gender; },
    bind(c) {
      ctx = c; ctx.pState.gender = gender; ctx.player.setGender(gender); ctx.player.setHelmetProfile?.(profile);
      if (explicitChoice) ctx.getNet()?.setGender?.(gender);
    },
    ensureChosen(resume) {
      if (chosen) return true;
      pending = resume;
      row.scrollIntoView({ block: 'nearest' }); choices[0].focus();
      ui.toast(tx({ vi: 'Chọn Nam hoặc Nữ để bắt đầu.', en: 'Choose Male or Female to begin.' }));
      return false;
    },
  };
}
