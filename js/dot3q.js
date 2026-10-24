// Single integration owner: optional quest failure never blocks the world.
import { on, addInteraction } from './gamehooks.js';
import { lang, onLangChange, tx } from './i18n.js';
import { createQuest3Solo } from './quest3_solo.js';
import { createOnboardingPanel } from './ui/onboarding3.js';
import { setQuest3Entitlements, openWardrobe } from './ui/wardrobe.js';
import { TUTORIAL_SIGNALS } from './onboarding3.js';
import { JOB_IDS } from './shared/quest3_catalog.js';

const HINTS_KEY = 'hp3d.quest3.hints';
const copy = (vi, en) => tx({ vi, en });
const button = (host, label, run) => {
  const b = document.createElement('button'); b.type = 'button'; b.textContent = label;
  b.addEventListener('click', run); host.appendChild(b); return b;
};
export function tutorialFromSnapshot(row) {
  if (!row) return { step: 'T0', skipped: [], finished: false };
  if (typeof row.step === 'string' || row.step === null) return row;
  return { step: row.finished ? null : `T${row.step ?? 0}`, skipped: Array.from({ length: 14 }, (_, i) => i).filter(i => (row.skipped ?? 0) & (1 << i)).map(i => `T${i}`), finished: row.finished === true, starterGranted: !!row.starter_granted_at };
}
export async function init(ctx) {
  if (!ctx.quest3Content) throw new Error('quest_content_unavailable');
  const online = !!ctx.net, qnet = ctx.net?.quest3;
  let ready = false, started = false, paused = false, choice = !!ctx.returning;
  let jobOffers = [], jobLoading = false;
  let backup = null, data = null, busy = false, serial = 0, lastStep = null;
  let runS = 0, heldS = 0, yawStart = 0, stampEntered = new Map();
  const host = document.createElement('div'); host.id = 'dot3q-host'; host.hidden = true;
  document.body.appendChild(host);
  const menu = document.createElement('section'); menu.className = 'dot3q-menu'; menu.hidden = true; host.appendChild(menu);
  const notice = document.createElement('p'); notice.setAttribute('role', 'status'); menu.appendChild(notice);
  const actions = document.createElement('div'); menu.appendChild(actions);
  const solo = !online ? createQuest3Solo({ returning: ctx.returning, savedPosition: ctx.returning ? ctx.pState.pos : null,
    onQuota(info) { backup = info.backup; ctx.ui.toast(copy('Chưa lưu được tiến độ. Hãy tải bản lưu.', 'Progress could not be saved. Download a backup.')); } }) : null;
  if (solo?.state.updatedAt) choice = false;
  try { paused = localStorage.getItem(HINTS_KEY) === 'off'; } catch (_) {}
  const tutorial = () => online ? tutorialFromSnapshot(data?.onboarding) : solo.state.onboarding;
  const catalog = () => online ? data?.catalog ?? [] : Object.values(ctx.quest3Content).flatMap(x => x.quests ?? []);
  let book = null;
  async function openBook() {
    try {
      const { createQuestBook } = await import('./ui/questbook3.js');
      if (!book) book = createQuestBook({ host, lang, map2: ctx.questMap2 ?? null, onClose: () => render() });
      if (!online && !ctx.quest3Content.main) {
        const entries = await Promise.all(['main', 'side', 'daily', 'weekly', 'jobs', 'collections'].map(async name => {
          const r = await fetch(`./content/dot3q/${name}.json`, { signal: AbortSignal.timeout(5000) });
          if (!r.ok) throw new Error('quest_content_unavailable');
          return [name, await r.json()];
        }));
        Object.assign(ctx.quest3Content, Object.fromEntries(entries));
      }
      menu.hidden = true; panel.hide(); book.render(bookData(true)); book.show();
      signal('open_passport');
    } catch (_) { unavailable(); }
  }
  const panel = createOnboardingPanel({ host, lang, onShowAll: () => openMenu(), onAction: act });
  const launcher = button(document.getElementById('topRight'), '📖', openMenu); launcher.id = 'btnQuest3';
  const off = [];
  function prefs(value) { paused = value; try { localStorage.setItem(HINTS_KEY, value ? 'off' : 'on'); } catch (_) {} }
  function openMenu() {
    menu.hidden = false; panel.hide(); book?.hide(); renderMenu();
    if (online && qnet?.enabled() && !jobLoading) {
      jobLoading = true;
      qnet.jobs().then(r => { jobOffers = r?.ok ? r.data.jobs ?? [] : []; renderMenu(); }).finally(() => { jobLoading = false; });
    }
  }
  function closeMenu() { menu.hidden = true; render(); }
  async function act(action) {
    if (action.type === 'later') { prefs(true); return; }
    if (busy || online && !qnet?.enabled()) { unavailable(); return; }
    busy = true;
    try {
      if (online) {
        const r = await qnet.intent({ kind: action.type, targetId: action.type === 'skipAll' ? 'tutorial' : action.stepId });
        if (!r?.ok) { unavailable(); return; }
        data = { ...r.data, catalog: data?.catalog };
      } else if (!solo.act(action).ok) return;
      render();
    } finally { busy = false; }
  }
  function unavailable() { ctx.ui.toast(copy('Nhiệm vụ tạm nghỉ', 'Quests temporarily unavailable')); }
  function signal(name) {
    if (online || !started || choice || tutorial().finished) return;
    const t = tutorial();
    const next = TUTORIAL_SIGNALS[t.step]?.[t.signalStep === t.step ? t.signals?.length ?? 0 : 0];
    if (next !== name) return;
    const result = solo.signal({ signal: name, verified: true, eventId: `world:${++serial}:${performance.now()}` });
    if (result.ok) render();
  }
  function renderMenu() {
    actions.replaceChildren();
    notice.textContent = choice ? copy('Bạn muốn thử nhập môn hay vào phố?', 'Try the introduction or enter the city?')
      : online && !qnet?.enabled() ? copy('Nhiệm vụ tạm nghỉ. Bạn vẫn có thể tự do khám phá.', 'Quests temporarily unavailable. You can still explore freely.') : '';
    if (choice) {
      button(actions, copy('Thử nhập môn', 'Try introduction'), () => { choice = false; prefs(false); closeMenu(); });
      button(actions, copy('Vào phố', 'Enter city'), async () => { choice = false; await act({ type: 'skipAll' }); closeMenu(); });
    }
    button(actions, copy('Sổ nhiệm vụ · Xem tất cả', 'Quest book · Show all'), openBook);
    button(actions, copy('Tiếp tục nhập môn', 'Resume introduction'), () => { prefs(false); closeMenu(); });
    button(actions, copy('Tắt gợi ý nhập môn', 'Turn off introduction hints'), () => { prefs(true); closeMenu(); });
    const jobNames = {
      shipper: ['Shipper', 'Courier'], xeom: ['Xe ôm', 'Motorbike taxi'], taxi: ['Taxi', 'Taxi'],
      quancoc: ['Quán cóc', 'Street stall'], guide: ['Hướng dẫn viên', 'Tour guide'],
      photographer: ['Thợ ảnh', 'Photographer'], fisher: ['Ngư dân Đồ Sơn', 'Do Son fisher'], musician: ['Nhạc công đường phố', 'Street musician'],
    };
    for (const id of JOB_IDS) {
      const offer = jobOffers.find(o => o.jobId === id);
      const row = document.createElement('p');
      row.textContent = copy(...jobNames[id]) + (offer?.available ? ` · ${copy('Cấp', 'Level')} ${offer.level}` : ` — ${copy('Sắp mở', 'Coming soon')}`);
      actions.appendChild(row);
      if (offer?.available && offer.offerId) {
        const accepted = offer.status === 'accepted';
        const targets = (offer.route ?? []).map(p => ctx.signs.find(s => s.lm.id === p.landmarkId)?.lm.name).filter(Boolean);
        if (targets.length) { const route = document.createElement('p'); route.textContent = targets.map(x => typeof x === 'string' ? x : x[lang] ?? x.vi).join(' → '); actions.appendChild(route); }
        button(actions, accepted ? copy('Giao việc để máy chủ kiểm tra', 'Submit work for verification') : copy('Nhận việc', 'Accept job'), async () => {
          if (busy) return; busy = true;
          try {
            const r = await (accepted ? qnet.finishJob(offer.offerId) : qnet.acceptJob(offer.offerId));
            if (!r?.ok) { unavailable(); return; }
            await qnet.sync();
            const next = await qnet.jobs(); if (next?.ok) jobOffers = next.data.jobs ?? [];
            renderMenu();
          } finally { busy = false; }
        });
      }
    }
    if (backup) button(actions, copy('Tải bản lưu', 'Download backup'), () => {
      const url = URL.createObjectURL(new Blob([backup], { type: 'application/json' }));
      const a = document.createElement('a'); a.href = url; a.download = 'hai-phong-save.json'; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
    });
    button(actions, copy('Đóng', 'Close'), closeMenu);
  }
  function bookData(all = false) {
    return { catalog: catalog(), progress: online ? data?.progress ?? [] : Object.values(solo.state.quests),
      stamps: online ? data?.stamps ?? [] : solo.state.passport, tutorial: tutorial(), ...(all ? { showAll: true } : {}),
      landmarks: ctx.signs.map(s => s.lm) };
  }
  function render() {
    if (!started) return;
    const t = tutorial();
    if (t.step !== lastStep) { lastStep = t.step; runS = 0; heldS = 0; yawStart = ctx.cam.yaw; }
    book?.render(bookData());
    const items = online ? (data?.entitlements ?? []).map(x => typeof x === 'string' ? x : x.item_id) : solo.state.entitlements;
    const stamps = online ? (data?.stamps ?? []).map(x => typeof x === 'string' ? x : x.landmark_id) : solo.state.passport;
    setQuest3Entitlements(items, stamps);
    panel.render(t, ctx.quest3Content.tutorial);
    if (paused || choice || !menu.hidden || online && !qnet?.enabled()) panel.hide();
    if (t.step === 'T1' && !online && !paused && !choice) {
      button(panel.element, copy('Chọn ngoại hình hiện có', 'Choose an existing look'), () => {
        openWardrobe();
        solo.save({ ...solo.state, onboarding: { ...t, appearancePending: true } });
        signal('appearance_confirm_or_fallback');
      });
    }
  }
  if (online) {
    const sync = async () => {
      if (!qnet.enabled()) { data = null; render(); return; }
      const [state, content] = await Promise.all([qnet.sync(), qnet.catalog()]);
      if (state?.ok && content?.ok) { data = { ...state.data, catalog: content.data.quests }; render(); } else unavailable();
    };
    if (qnet) {
      off.push(qnet.on('quest3Enabled', sync), qnet.on('quest3State', state => { data = { ...state, catalog: data?.catalog }; render(); }));
      if (qnet.enabled()) await sync();
    }
  }
  off.push(on('questTalk', npc => {
    if (online) { qnet?.intent({ kind: 'talk', targetId: npc.id }); return; }
    if (npc.id === 'man_ga' && Math.hypot(ctx.pState.pos.x - npc.x, ctx.pState.pos.z - npc.z) <= 4) signal('talk_man_ga_4m');
    if (npc.id === 'yen_tra') signal('safe_preset_or_talk_yen_tra');
  }));
  off.push(on('emote', () => signal('valid_emote_or_solo_animation')));
  off.push(on('questBoard', lm => {
    if (online) { qnet?.intent({ kind: 'read', targetId: lm.id }); return; }
    const enteredAt = stampEntered.get(lm.id);
    solo.recordStamp({ kind: 'board_read', landmarkId: lm.id }, { position: ctx.pState.pos, enteredAt, now: performance.now(), playLandmarks: ctx.signs.map(s => s.lm) });
    if (lm.id === 'station' && solo.state.passport.includes('station')) signal('valid_station_stamp');
    render();
  }));
  off.push(addInteraction(pos => {
    if (online || !started || tutorial().step !== 'T11' || !solo.state.voucher) return [];
    const npc = ctx.npcs.find(n => n.data.id === 'yen_tra')?.data;
    if (!npc) return [];
    const d = Math.hypot(pos.x - npc.x, pos.z - npc.z);
    return d <= 4 ? [{ kind: 'voucher', label: copy('Dùng phiếu phở', 'Use pho voucher'), d: d - 0.01, run() {
      if (solo.consumeVoucher().ok) signal('consume_voucher_at_generic_pho_stall');
    } }] : [];
  }));
  let sampleS = 0;
  off.push(on('frame', dt => {
    if (!started || online) return;
    // Scalar clocks only; no object allocations on frames without a sampled event.
    sampleS += dt;
    if (sampleS < .1) return;
    const elapsed = sampleS; sampleS = 0;
    const pos = ctx.pState.pos;
    for (const { lm } of ctx.signs) {
      if (Math.hypot(pos.x - lm.x, pos.z - lm.z) <= 4) { if (!stampEntered.has(lm.id)) stampEntered.set(lm.id, performance.now()); }
      else stampEntered.delete(lm.id);
    }
    if (choice || tutorial().finished) return;
    const station = ctx.signs.find(s => s.lm.id === 'station')?.lm;
    if (!station) return;
    const d = Math.hypot(pos.x - station.x, pos.z - station.z);
    switch (tutorial().step) {
      case 'T0': if (d <= 15) signal('spawn_station'); if (d > 15 && d < 70) signal('leave_train_zone'); break;
      case 'T2':
        if (d <= 6) signal('reach_start_line');
        runS = ctx.input.run && (Math.abs(ctx.input.forward ?? 0) + Math.abs(ctx.input.right ?? 0) > 0 || false) ? runS + elapsed : 0;
        if (runS >= 2) signal('run_2s');
        if (d >= 20 && d <= 45) signal('reach_finish_line'); break;
      case 'T3': {
        const delta = Math.atan2(Math.sin(ctx.cam.yaw - yawStart), Math.cos(ctx.cam.yaw - yawStart));
        if (Math.abs(delta) >= Math.PI / 4) signal('camera_yaw_45deg');
        const angle = Math.atan2(station.x - pos.x, station.z - pos.z);
        const error = Math.atan2(Math.sin(-ctx.cam.yaw + Math.PI - angle), Math.cos(-ctx.cam.yaw + Math.PI - angle));
        heldS = d < 50 && Math.abs(error) < .25 ? heldS + elapsed : 0;
        if (heldS >= 1) signal('hold_station_sign_1s'); break;
      }
      case 'T5': if (ctx.pState.sit) signal('sit_valid_bench'); break;
    }
  }));
  onLangChange(() => { launcher.title = copy('Menu nhiệm vụ', 'Quest menu'); book?.setLanguage(lang); panel.setLanguage(lang); render(); if (!menu.hidden) renderMenu(); });
  launcher.title = copy('Menu nhiệm vụ', 'Quest menu'); launcher.setAttribute('aria-label', launcher.title);
  document.addEventListener('keydown', e => { if (e.key === 'Escape') { menu.hidden = true; book?.hide(); render(); } });
  ready = true;
  return Object.freeze({
    start() {
      if (!ready || started) return; started = true; host.hidden = false;
      if (!online && solo.state.onboarding.spawnAtStation && !solo.state.updatedAt) {
        const station = ctx.signs.find(s => s.lm.id === 'station')?.lm;
        if (station) { const point = ctx.world.findFree?.(station.x - 5, station.z + 5, .6, 15) ?? [station.x - 5, station.z + 5]; ctx.place(point[0], point[1], 0); solo.save(solo.state); }
      }
      render(); if (choice) openMenu();
    },
    destroy() { for (const fn of off) if (typeof fn === 'function') fn(); host.remove(); launcher.remove(); },
  });
}
