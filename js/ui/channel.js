// js/ui/channel.js — D2-8: nhãn "Kênh N" cạnh biểu tượng kết nối, thẻ "đang vãn" + nút "Về Kênh 1".
// Chỉ nạp khi online (js/dot2.js). MÁY CHỦ là trọng tài: module chỉ HIỂN THỊ EVENT CHANNEL (16); máy chủ cũ không
// gửi event đó → không dựng gì. DOM dựng LƯỜI, không chạm document lúc nạp (test node import thẳng được).
import { t, tf, onLangChange } from '../i18n.js';
import { CHANNEL_REASON, ACTION_RESULT } from '../shared/protocol.js';

const R = CHANNEL_REASON;
const num = (v, d) => { const n = Math.floor(Number(v)); return Number.isFinite(n) && n >= 1 ? n : d; };

// Dữ liệu THUẦN cho nhãn/thẻ (test node không cần DOM). id 1 = Kênh chính → KHÔNG hiện nhãn (§D2-8).
export function channelView(state) {
  const s = state && typeof state === 'object' ? state : {};
  const id = num(s.id, 1), open = num(s.open, 1);
  const reason = Number.isFinite(Number(s.reason)) ? Number(s.reason) | 0 : 0;
  const overflow = reason === R.OVERFLOW, draining = reason === R.DRAINING;
  return {
    id, open, reason, overflow, draining,
    visible: id !== 1,
    label: id !== 1 ? tf('chanLabel', { N: id }) : '',
    toast: overflow ? tf('chanOverflow', { N: id }) : '',
    drainText: draining ? tf('chanDraining', { N: id }) : '',
    backLabel: draining ? t('chanBackMain') : '',
  };
}

// Dòng bạn bè: kênh > 0 = bạn đang ở kênh khác mình → nhãn + nút "Theo bạn"; 0 = cùng kênh/không rõ → không hiện.
export function friendChannelView(channel) {
  const ch = Math.floor(Number(channel));
  return ch > 0
    ? { show: true, channel: ch, text: tf('chanFriendAt', { N: ch }), label: t('chanFollow') }
    : { show: false, channel: 0, text: '', label: '' };
}

let ctx0 = null, S = null, last = null, hud = null, card = null, cardTxt = null, cardBtn = null, busy = false;
const dom = () => { try { return typeof document !== 'undefined' ? document : null; } catch (e) { return null; } };
function mk(tag, cls, id) {
  const d = dom(); if (!d || typeof d.createElement !== 'function') return null;
  const e = d.createElement(tag); if (cls) e.className = cls; if (id) e.id = id; return e;
}
function chatOf() { try { return ctx0 && ctx0.net && ctx0.net.chat ? ctx0.net.chat() : null; } catch (e) { return null; } }
function tst(txt) { try { if (ctx0 && ctx0.ui && ctx0.ui.toast) ctx0.ui.toast(txt, 6000); } catch (e) { } }
function sys(txt) { try { const c = chatOf(); if (c) c.system(txt, 'system'); } catch (e) { } }

function render(v) {
  const d = dom();
  if (d && v.visible) {
    if (!hud) {
      hud = mk('span', 'chanHud hidden', 'chanLabel');
      const tr = typeof d.getElementById === 'function' ? d.getElementById('topRight') : null;
      const pill = typeof d.getElementById === 'function' ? d.getElementById('netStatus') : null;
      if (!hud || !tr) { hud = null; } else {
        if (pill && typeof pill.insertAdjacentElement === 'function') pill.insertAdjacentElement('afterend', hud);
        else tr.appendChild(hud);
      }
    }
    if (hud) { hud.textContent = v.label; hud.classList.remove('hidden'); }
  } else if (hud) { hud.textContent = ''; hud.classList.add('hidden'); }
  renderCard(v);
}

function renderCard(v) {
  if (!v.draining) { if (card) card.classList.add('hidden'); return; }
  const d = dom();
  if (!d || !d.body) return;
  if (!card) {
    card = mk('div', 'chanCard hidden', 'chanCard');
    cardTxt = mk('div', 'chanCardTxt');
    cardBtn = mk('button', 'chanCardBtn', 'chanBackMain');
    if (!card || !cardTxt || !cardBtn) { card = cardTxt = cardBtn = null; return; }
    card.setAttribute('role', 'status');
    cardBtn.type = 'button';
    cardBtn.addEventListener('click', back);
    card.append(cardTxt, cardBtn);
    d.body.appendChild(card);
  }
  cardTxt.textContent = v.drainText;
  cardBtn.textContent = t('chanBackMain');
  card.classList.remove('hidden');
}

// Nút "Về Kênh 1": chỉ gửi YÊU CẦU; máy chủ trả mã rồi gửi EVENT CHANNEL (MOVE) → thẻ tự ẩn, channel.js báo "đã sang".
async function back() {
  if (busy || !S || typeof S.backToMain !== 'function') return;
  busy = true;
  try {
    const code = await S.backToMain();
    if (code === ACTION_RESULT.OK || code === ACTION_RESULT.ALREADY) { if (card) card.classList.add('hidden'); }
  } catch (e) { } finally { busy = false; }
}

function onChannel(p) {
  try {
    if (!p || typeof p !== 'object') return;
    const v = channelView(p);
    const prev = last;
    last = { id: v.id, open: v.open, reason: v.reason };
    render(v);
    if (!prev) { if (v.toast) { tst(v.toast); sys(v.toast); } return; }   // lần đầu: lý do lúc vào (JOIN/OVERFLOW/MEET)
    if (prev.id === v.id) return;                    // chỉ đổi số kênh mở / DRAINING: không báo "đã sang"
    if (v.reason === R.FOLLOW || v.reason === R.MOVE) tst(tf('chanMoved', { N: v.id }));
    else if (v.toast) { tst(v.toast); sys(v.toast); }
  } catch (e) { }
}

onLangChange(() => { try { if (last) render(channelView(last)); } catch (e) { } });

export function init(ctx) {
  try {
    if (ctx0 || !ctx) return;
    ctx0 = ctx;
    S = ctx.net && ctx.net.social ? ctx.net.social : null;
    if (S && typeof S.on === 'function') S.on('channel', onChannel);
  } catch (e) { ctx0 = null; }
}
