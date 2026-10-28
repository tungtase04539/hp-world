// UI3 wheel presentation only. Controller owns chat, modes, history and input.
import { icon } from '../ui3/icon.js';
import { lang, onLangChange } from '../i18n.js';
export const txt = (vi, en) => lang === 'en' ? en : vi;
export const emoteIcons = ['wave','user','interact','laugh','navigate','spark','check','close','lightbulb','smile','heart','spark','star','friends','camera','waves','user','run','play','arrow-up','mic','tea','moon','heart'];
export const quick = [['p1','Chào','Hello','chat-smile'],['p6','Cảm ơn','Thanks','heart'],['e1','Vẫy tay','Wave','wave'],['e4','Cười','Laugh','laugh'],['p13','Đi thôi!','Let’s go!','follow'],['p11','Đợi xíu','Wait','hourglass'],['e15','Chụp ảnh nào','Photo','camera'],['p4','Tạm biệt','Bye','logout-wheel']];
export function decorate(b, name, label) {
  while (b.firstChild) b.removeChild(b.firstChild); b.textContent = '';
  const well = document.createElement('span'); well.className = 'wheelIcon'; well.appendChild(icon(name));
  const text = document.createElement('span'); text.textContent = label.replace(/[\p{Extended_Pictographic}\uFE0F]/gu, '');
  b.appendChild(well); b.appendChild(text); b.setAttribute('aria-label', label);
}
export function chrome(root, all, close) {
  const button = cls => { const b = document.createElement('button'); b.type = 'button'; b.className = cls; return b; };
  const centre = button('wheelCentre'); centre.id = 'wheelAll'; centre.addEventListener('click', all);
  const note = document.createElement('div'); note.className = 'wheelNote';
  const dismiss = button('wheelClose'); dismiss.addEventListener('click', close);
  for (const el of [centre, note, dismiss]) root.appendChild(el);
  root.addEventListener('click', event => { if (event.target === root) close(); });
  root.setAttribute('role', 'dialog'); root.setAttribute('aria-modal', 'true'); root.setAttribute('aria-label', txt('Câu nói nhanh', 'Quick phrases'));
  onLangChange(() => {
    root.setAttribute('aria-label', txt('Câu nói nhanh', 'Quick phrases'));
    decorate(dismiss, 'close', txt('Đóng', 'Close')); updateNote(note);
  });
  return { centre, note, dismiss };
}
export function positionChrome({ centre, note, dismiss }, x, y, radius, height, chat) {
  for (const el of [centre, note, dismiss]) el.style.left = x + 'px';
  centre.style.top = y + 'px'; note.style.top = Math.max(12, y - radius - 116) + 'px'; dismiss.style.top = Math.min(height - 60, y + radius + 78) + 'px';
  note.dataset.chat = String(chat); updateNote(note);
  decorate(dismiss, 'close', txt('Đóng', 'Close'));
}
function updateNote(note) {
  note.textContent = note.dataset.chat === 'true' ? txt('Câu gửi vào kênh đang chọn', 'Phrases use your selected channel') : txt('Cử chỉ của bạn', 'Your gestures');
}
export function drawQuick(ring, items, radius, allowed, send) {
  ring.style.setProperty?.('--wheel-sector', `${360 / items.length}deg`);
  return items.map((it, i) => {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'wheelBtn wheelQuickItem';
    decorate(b, it.glyph, it.label); b.disabled = !allowed(it);
    const a = -Math.PI / 2 + i * Math.PI * 2 / items.length;
    b.style.left = Math.round(radius * Math.cos(a)) + 'px'; b.style.top = Math.round(radius * Math.sin(a)) + 'px';
    b.addEventListener('click', () => send(it)); ring.appendChild(b); return b;
  });
}
export function focusNext(event, controls) {
  const list = controls.filter(b => !b.hidden && !b.disabled);
  const d = event.shiftKey || ['ArrowLeft', 'ArrowUp'].includes(event.key) ? -1 : 1;
  list[(list.indexOf(document.activeElement) + d + list.length) % list.length]?.focus();
}
export function quickAt(dx, dy, n, sectorAt) {
  if (Math.hypot(dx, dy) > 172) return -1;
  const a = Math.PI / n;
  return sectorAt(dx * Math.cos(a) - dy * Math.sin(a), dx * Math.sin(a) + dy * Math.cos(a), n, 66);
}
