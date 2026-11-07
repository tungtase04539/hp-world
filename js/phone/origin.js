import {mountI1Phone} from '../v2/phone/lifecycle.js';
import {fmtMoney} from '../ui/v2kit.js';
import {phoneMoneyText} from '../v2/phone/kit.js';
import { originRow, bonusGroups } from '../shared/v2/story/origins.js';

// Verbatim D1 §11.2, not a second economy/job rule table. Missing O1–O6 and
// family glyphs deliberately render as a plain bg-deep panel.
const DETAILS = {
  sinh_vien: ['Minh', 'Hướng dẫn viên / chụp ảnh', 'Máy ảnh cũ', 'Khoa, Anh Phúc, Bác Trực'],
  dan_chai: ['Chú Lộc', 'Ngư dân sông', 'Cần câu tre + 10 mồi', 'Cô Hoà, Bác Hải, Bảo'],
  van_phong: ['Chị Hồng', 'Bán hàng chợ / cà phê', 'Xe đạp', 'Anh Quang, Bà Quỳnh, Chị Lan'],
  tho_cang: ['Chú Thắng', 'Bốc xếp', 'Găng tay + mũ bảo hộ', 'Anh Mạnh, Chị Duyên, Bác Bảy'],
  bep_que: ['Cô Nụ', 'Phụ bếp / bánh đa cua', 'Bộ dao bếp', 'Cô Ba, Chị Nga, Cô Kim'],
  tai_xe: ['Chú Lâm', 'Xe ôm / giao hàng', '3 ngày thuê xe máy miễn phí', 'Chị Bình, Anh Hiền, Anh Đạt'],
};
const ITEMS_EN = { sinh_vien: 'Old camera', dan_chai: 'Bamboo rod + 10 bait', van_phong: 'Bicycle', tho_cang: 'Gloves + hardhat', bep_que: 'Kitchen knife roll', tai_xe: '3 real days of free motorbike rental' };
const GROUPS = { port: { vi: 'Cảng', en: 'Port' }, food: { vi: 'Ẩm thực', en: 'Food' }, transport: { vi: 'Vận tải', en: 'Transport' }, service: { vi: 'Dịch vụ', en: 'Service' } };
const text = (value, lang) => value?.[lang] ?? value?.vi ?? '';
export const confirmNeeded = legacy => legacy === true;
export function pickerLayout(viewport = {}) {
  const w = viewport.width ?? viewport.w ?? 0, h = viewport.height ?? viewport.h ?? 0;
  return w >= 920 && h >= 640 ? 'dialog' : h >= w ? 'carousel' : 'grid';
}
export function pickerModel({ origins, economy, jobs, legacy = false, lang = 'vi' }) {
  const en = lang === 'en', tables = { origins, economy, jobs };
  const labels = en ? ['Mentor', 'Start at', 'Suggested jobs', 'Bring along', 'Already know', 'Bonus'] : ['Người dẫn', 'Bắt đầu ở', 'Nghề gợi ý', 'Đồ mang theo', 'Đã quen', 'Ưu đãi'];
  return { role: 'radiogroup', confirmNeeded: confirmNeeded(legacy),
    title: en ? (legacy ? 'You were here before — tell your story' : 'How did you come to Hải Phòng?') : legacy ? 'Bạn ở phố từ trước — kể lại chuyện của mình nhé' : 'Bạn đến Hải Phòng thế nào?',
    sub: (en ? 'Choose an origin. Every job stays open to everyone, with the same starting money: ' : 'Chọn một xuất thân. Mọi nghề vẫn mở cho mọi người, tiền khởi đầu như nhau: ') +
      fmtMoney(economy.origins[0].startMoney,lang) + '.' + (legacy ? (en ? ' You keep everything you already have.' : ' Không mất gì đã có.') : ''),
    cards: economy.origins.map(economic => {
      const row = originRow(tables, economic.id), detail = DETAILS[row.id], name = text(row.name, lang);
      const groups = bonusGroups(tables, row.id).map(id => text(GROUPS[id], lang)).join(en ? ' and ' : ' và ');
      const pct = new Intl.NumberFormat(en ? 'en-US' : 'vi-VN').format(economy.origin.xpBonus * 100), hours = economy.origin.firstPlayedHours;
      const bonus = en ? `+${pct} % job experience in ${groups} for the first ${hours} played hours` :
        `+${pct} % kinh nghiệm nhóm${bonusGroups(tables, row.id).length > 1 ? '' : ' nghề'} ${groups} trong ${hours} giờ chơi đầu`;
      const values = [detail[0], text(row.startPlace, lang), en ? row.suggestedJobs.map(id => text(jobs.rows.find(j => j.id === id)?.name, lang)).join(' / ') : detail[1], en ? ITEMS_EN[row.id] : detail[2], detail[3], bonus];
      return { id: row.id, role: 'radio', name, mentor: detail[0], hook: text(row.hook, lang), rows: labels.map((label, i) => ({ label, value: values[i] })),
        confirm: en ? `Start as ${name}` : `Bắt đầu với ${name}`,
        confirmation: { title: en ? `Choose ${name}? You can choose only once.` : `Chọn ${name}? Chỉ chọn một lần.`, accept: en ? 'Choose' : 'Chọn', review: en ? 'Review' : 'Xem lại' } };
    }) };
}

const node = (tag, parent, value, cls) => { const el = document.createElement(tag); if (value != null) el.textContent = phoneMoneyText(value); if (cls) el.className = cls; parent?.append(el); return el; };
const button = (parent, label, run) => { const el = node('button', parent, label, 'pc-btn v2-origin-button'); el.type = 'button'; el.onclick = run; return el; };
export function mount(host, ctx = {}, params = {}) {
  return mountI1Phone(host,ctx,params,{app:'origin',title:ctx.lang==='en'?'Origin':'Xuất thân',async initialize(view){
  host=view.content;
  if (!document.getElementById('g18b-origin-style')) { const css = node('link'); css.id = 'g18b-origin-style'; css.rel = 'stylesheet'; css.href = new URL('../../css/v2/origin.css', import.meta.url).href; document.head.append(css); }
  const game = ctx.game ?? ctx, lang = ctx.lang ?? 'vi', en = lang === 'en', previous = document.activeElement;
  let alive = true, origin = view.adapter('origin') ?? params.origin ?? game.v2Origin, tables = params.tables ?? game.v2StoryData?.tables ?? view.readyClient?.content?.story?.tables, selected = 0, busy = false, root, mode;
  function stop(e) { e.stopPropagation(); }
  function readOnly(state) {
    host.replaceChildren();
    const model = pickerModel({ ...tables, legacy: state.legacyAccount, lang }), card = model.cards.find(c => c.id === state.origin);
    root = node('section', host, null, 'pc-kit pc-card v2-origin-readonly'); root.setAttribute('role', 'status');
    view.card('LockedNote',{reason:en?'Your origin has already been chosen.':'Bạn đã chọn xuất thân.'},root);
    node('p', root, card ? (en ? `Origin: ${card.name} · mentor ${card.mentor}` : `Xuất thân: ${card.name} · người dẫn ${card.mentor}`) : (en ? 'Origin is unavailable on this server.' : 'Xuất thân chưa mở trên máy chủ này.'));
    if (params.onChosen && state.origin) button(root, en ? 'Continue' : 'Tiếp tục', () => params.onChosen(state, { conflict: true }));
  }
  function render() {
    if (!alive||!view.current()) return;
    const state = origin.state();
    if (state?.origin || state?.available === false) { readOnly(state); return; }
    const model = pickerModel({ ...tables, legacy: params.legacy ?? state?.legacyAccount, lang });
    mode = pickerLayout({ width: window.innerWidth, height: window.innerHeight });
    host.replaceChildren(); root = node('section', host, null, 'pc-kit v2-origin'); root.dataset.layout = mode;
    root.setAttribute('role', 'dialog'); root.setAttribute('aria-modal', 'true'); root.setAttribute('aria-labelledby', 'v2-origin-title');
    for (const type of ['keydown', 'keyup', 'pointerdown', 'pointerup', 'click', 'wheel']) root.addEventListener(type, stop);
    node('h2', root, model.title).id = 'v2-origin-title'; node('p', root, model.sub, 'v2-origin-sub');
    const body = node('div', root, null, 'v2-origin-body'), choices = node('div', body, null, 'v2-origin-choices'); choices.setAttribute('role', model.role); choices.setAttribute('aria-label', model.title);
    const detail = node('aside', body, null, 'v2-origin-detail'), radios = [], dots = [];
    const fillDetails = (parent, card) => { const dl = node('dl', parent); for (const row of card.rows) { node('dt', dl, row.label); node('dd', dl, row.value); } };
    model.cards.forEach((card, i) => {
      const el = node('div', choices, null, 'pc-card v2-origin-card'); radios.push(el); el.dataset.origin = card.id;
      el.setAttribute('role', card.role); el.setAttribute('aria-label', card.name); el.tabIndex = i === selected ? 0 : -1;
      const art=node('div', el, null, 'v2-origin-art');art.setAttribute('aria-hidden', 'true');art.append(view.kit.glyph('d1-app-xuat-than',{size:48}));
      const scroll = node('div', el, null, 'v2-origin-card-copy'); node('h3', scroll, card.name); node('p', scroll, card.hook, 'v2-origin-hook');
      if (mode === 'carousel') fillDetails(scroll, card);
      el.onclick = () => update(i, true);
    });
    const nav = node('div', root, null, 'v2-origin-dots');
    const counter = node('p', nav); counter.setAttribute('aria-live', 'polite');
    if (mode === 'carousel') model.cards.forEach((card, i) => { const dot = button(nav, '', () => update(i, true, true)); dot.setAttribute('aria-label', `${i + 1} / ${model.cards.length} · ${card.name}`); node('span', dot); dots.push(dot); });
    const footer = node('footer', root, null, 'v2-origin-footer'), notice = node('p', footer); notice.setAttribute('role', 'status');
    const confirm = button(footer, '', () => {
      if (busy) return;
      const card = model.cards[selected];
      if (model.confirmNeeded) {
        const dialog = node('section', root, null, 'pc-card v2-origin-confirm'); dialog.setAttribute('role', 'alertdialog'); dialog.setAttribute('aria-modal', 'true');
        node('p', dialog, card.confirmation.title).id = 'v2-origin-confirm-title'; dialog.setAttribute('aria-labelledby', 'v2-origin-confirm-title');
        const accept = button(dialog, card.confirmation.accept, () => choose(card)); button(dialog, card.confirmation.review, () => { dialog.remove(); confirm.focus(); }); accept.focus();
      } else choose(card);
    });
    async function choose(card) {
      if (busy || !alive||!view.current()) return; busy = true; confirm.disabled = true; notice.textContent = en ? 'Saving…' : 'Đang lưu…';
      root.querySelectorAll('.v2-origin-confirm button').forEach(b => { b.disabled = true; });
      try {
        const result = await origin.choose(card.id);
        if (!alive||!view.current()) return;
        if (!result.ok) throw new Error('origin_choose_failed');
        if (result.conflict) { readOnly(result.data); return; }
        if (params.onChosen) await params.onChosen(result.data, result); else readOnly(result.data);
      } catch (_) {
        if (alive&&view.current()) { root.querySelector('.v2-origin-confirm')?.remove(); notice.textContent = en ? 'Could not save. Please try again.' : 'Chưa lưu được. Bạn thử lại nhé.'; confirm.disabled = false; }
      } finally { busy = false; }
    }
    function update(index, focus = false, scroll = false) {
      selected = (index + model.cards.length) % model.cards.length;
      radios.forEach((el, i) => { el.setAttribute('aria-checked', String(i === selected)); el.tabIndex = i === selected ? 0 : -1; });
      dots.forEach((el, i) => el.setAttribute('aria-current', String(i === selected)));
      counter.textContent = `${selected + 1} / ${model.cards.length}`;
      detail.replaceChildren(); node('h3', detail, model.cards[selected].name); fillDetails(detail, model.cards[selected]);
      confirm.textContent = model.cards[selected].confirm;
      if (focus) radios[selected].focus({ preventScroll: true });
      if (scroll || focus && mode === 'carousel') choices.scrollTo({ left: radios[selected].offsetLeft - radios[0].offsetLeft, behavior: 'instant' });
    }
    choices.addEventListener('keydown', e => {
      const delta = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: mode === 'carousel' ? -1 : -3, ArrowDown: mode === 'carousel' ? 1 : 3 }[e.key];
      if (delta || e.key === 'Home' || e.key === 'End') { e.preventDefault(); update(e.key === 'Home' ? 0 : e.key === 'End' ? model.cards.length - 1 : selected + delta, true); }
      if (e.key === ' ' || e.key === 'Enter') e.preventDefault();
    });
    if (mode === 'carousel') choices.addEventListener('scroll', () => {
      const width = radios[1].offsetLeft - radios[0].offsetLeft;
      if (width) update(Math.round(choices.scrollLeft / width));
    }, { passive: true });
    root.addEventListener('keydown', e => {
      if (e.key !== 'Tab') return;
      const dialog = root.querySelector('.v2-origin-confirm') ?? root;
      const controls = [...dialog.querySelectorAll('button:not(:disabled), [tabindex="0"]')].filter(el => el.getClientRects().length);
      if (e.shiftKey && document.activeElement === controls[0]) { e.preventDefault(); controls.at(-1)?.focus(); }
      else if (!e.shiftKey && document.activeElement === controls.at(-1)) { e.preventDefault(); controls[0]?.focus(); }
    });
    update(selected, false, true); radios[selected].focus({ preventScroll: true });
  }
  function resize() { if (alive && origin && mode !== pickerLayout({ width: window.innerWidth, height: window.innerHeight })) render(); }
  window.addEventListener('resize', resize);
  view.own(()=>{alive=false;window.removeEventListener('resize',resize);root?.remove();if(previous?.isConnected)previous.focus?.();});
  try {
      if (!origin || !tables) { if(view.integrated)throw Error('origin_unavailable');await game.prepareV2Story?.();if(!view.current())return;origin = game.v2Origin; tables = game.v2StoryData?.tables; }
      if (!origin || !tables) throw new Error('origin_unavailable');
      if(!view.current())return;
      if (!params.preloaded && !ctx.solo) { const result = await origin.refresh?.(); if (result && !result.ok && result.status !== 404) throw new Error('origin_unavailable'); }
      render();
  } catch (error) {if(view.current())view.error(error);}
  }});
}
