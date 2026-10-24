import { createTutorialPractice } from '../shared/tutorial3_practice.js';
import { TUTORIAL_SIGNALS } from '../onboarding3.js';
import { tx } from '../i18n.js';
const tr = (vi, en) => tx({ vi, en });
export function createPracticeUI({ ctx, solo, online, qnet, tutorial, render, openBook, openMenu }) {
  const practice = createTutorialPractice();
  let rideModule;
  const loadRide = () => rideModule ??= import('./tutorial3_ride.js').catch(e => { rideModule = null; throw e; });
  let pending = false, elapsed = 0, emoteAt = -Infinity;
  const station = ctx.signs.find(s => s.lm.id === 'station')?.lm;
  const nearNpc = id => {
    const n = ctx.questEntries?.find(n => n.id === id);
    return n && Math.hypot(ctx.pState.pos.x - n.x, ctx.pState.pos.z - n.z) <= 4;
  };
  function complete() {
    const t = tutorial();
    for (const signal of TUTORIAL_SIGNALS[t.step] ?? []) solo.signal({ signal, verified: true, eventId: `practice:${t.step}:${signal}:${Date.now()}` });
    solo.save({ ...solo.state, tutorialPosition: { x: ctx.pState.pos.x, z: ctx.pState.pos.z } });
    render();
  }
  async function submit(action = 'sample') {
    if (pending || ctx.tutorialRide || tutorial().finished || !station) return;
    const t = tutorial();
    if (online) {
      if (!qnet?.enabled()) return;
      pending = true;
      try { const r = await qnet.intent({ kind: 'tutorial', targetId: t.step, optionId: action }); if (!r?.ok && r?.error === 'stale_revision') await qnet.sync(); }
      finally { pending = false; }
      return;
    }
    const now = performance.now(), pos = ctx.pState.pos;
    const passed = practice.observe(t.step, { now, x: pos.x, z: pos.z, epoch: 0, station, nearGuide: nearNpc('man_ga'), nearTea: nearNpc('yen_tra'),
      seated: !!ctx.pState.sit, emoting: now - emoteAt < 5000, stationStamped: solo.state.passport.includes('station') }, action);
    if (passed) { if (t.step === 'T1') solo.save({ ...solo.state, onboarding: { ...solo.state.onboarding, appearancePending: true } }); if (t.step === 'T11') solo.consumeVoucher(); complete(); }
  }
  function control(panel, label, action, run) {
    const b = document.createElement('button'); b.type = 'button'; b.textContent = label; b.dataset.practiceAction = action;
    b.onclick = () => { run?.(); if (!['orders', 'courier'].includes(action)) submit(action); }; panel.appendChild(b);
  }
  function controls(panel) {
    const t = tutorial(), step = t.step;
    if (!step || t.finished) return;
    if (step === 'T10' && !rideModule) loadRide().catch(() => {});
    const note = document.createElement('p'); note.className = 'dot3q-hint';
    const notes = {
      T2: ['Từ biển ga, chạy 25 m phía Đông.', 'From the station sign, run 25 m east.'],
      T3: ['Dự phòng: đọc bảng ga hai lần, cách 1 giây.', 'Alternative: read the station sign twice, one second apart.'],
      T4: ['Chỉ đường dự phòng: bàn tin cách biển ga 6 m Đông, 4 m Nam.', 'Public directions: desk 6 m east, 4 m south of station sign.'],
      T5: ['Chào tại bàn tin, rồi ngồi ghế đá gần ga.', 'Greet at the desk, then sit on the station bench.'],
      T7: ['Đi bộ dắt xe dự phòng: biển ga → 24 m Đông.', 'Walking alternative: station sign → 24 m east.'],
      T8: ['Đi bộ dự phòng qua mốc Đông/Nam (m): 0/0 → 12/8 → 24/0 → 12/−8 → 0/0 → 24/0. Quiz sau cùng; thử lại miễn phí.', 'Walking alternative, east/south (m): 0/0 → 12/8 → 24/0 → 12/−8 → 0/0 → 24/0. Then quiz; free retries.'],
      T9: ['Đi bộ dự phòng: biển ga → 24 m Đông → 32 m Đông, dừng.', 'Walking alternative: station sign → 24 m east → 32 m east, stop.'],
      T10: ['Lấy kiện ở ga, giao Bưu điện. Lương chỉ khi giao thật.', 'Collect at station, deliver at Post Office. Pay for real delivery.'],
      T11: ['Dùng phiếu tại bàn Yến ở Hồ Tam Bạc.', 'Use voucher at Yen’s Tam Bac Lake desk.'],
      T13: ['Đọc bảng ga đóng dấu, rồi mở hộ chiếu.', 'Read station sign for stamp, then open passport.'],
    };
    if (notes[step]) { note.textContent = tr(...notes[step]); panel.appendChild(note); }
    const add = (vi, en, action, run) => control(panel, tr(vi, en), action, run);
    if (step === 'T1') add('Giữ ngoại hình hiện có', 'Keep current look', 'appearance');
    if (step === 'T3') add('Đọc bảng ga', 'Read station sign', 'read_sign');
    if (step === 'T4') {
      add('Mở bảng chỉ đường', 'Open public directions', 'open_directions');
      add('Đặt dấu bàn tin Cô Mận', 'Pin Man’s information desk', 'pin_guide');
    }
    if (step === 'T5') add('Chào Cô Mận', 'Greet Man', 'talk');
    if (step === 'T8') {
      const quiz = document.createElement('p'); quiz.textContent = tr('1. Qua chỗ đông: chậm hay nhanh? 2. Trước vạch: dừng hay đi tiếp? 3. Đi xe máy: đội mũ hay không?', '1. Crowded street: slow or fast? 2. Before the line: stop or go? 3. Motorbike: helmet or none?'); panel.appendChild(quiz);
      for (const [vi, en, id] of [['Đi chậm','Slow','slow'],['Đi nhanh','Fast','fast'],['Dừng','Stop','stop'],['Đi tiếp','Go','go'],['Đội mũ','Helmet','helmet'],['Không đội','None','none']]) add(vi,en,`answer_${id}`);
    }
    if (step === 'T10') {
      if (online) add('Mở đơn Shipper', 'Open courier orders', 'orders', openMenu);
      else add('Nhận / giao đơn Shipper', 'Accept / deliver courier order', 'courier', localCourier);
    }
    if (step === 'T11' || step === 'T13') {
      control(panel, tr('Đi xe ôm', 'Ride'), 'ride', async () => {
        if (pending) return;
        pending = true;
        try {
          await (await loadRide()).offerRide({ ctx, qnet: online ? qnet : null, solo, step });
        }
        finally { pending = false; }
      });
    }
    if (step === 'T11') add('Dùng phiếu phở', 'Use pho voucher', 'voucher');
    if (step === 'T12') add('Chúc bạn một ngày vui!', 'Have a lovely day!', 'greet');
    if (step === 'T13') add('Mở hộ chiếu', 'Open passport', 'passport', openBook);
  }
  function localCourier() {
    const pos = ctx.pState.pos, now = Date.now();
    const drop = ctx.signs.find(s => s.lm.id === 'postoffice')?.lm;
    if (!drop) return;
    const job = solo.state.tutorialCourier;
    if (!job) { solo.save({ ...solo.state, tutorialCourier: { acceptedAt: now, pickedAt: null, paid: false } }); ctx.ui.toast(tr('Đã nhận đơn. Đến ga lấy kiện.', 'Order accepted. Collect at the station.')); return; }
    if (job.paid) return;
    if (!job.pickedAt && Math.hypot(pos.x-station.x,pos.z-station.z) <= 4) {
      solo.save({ ...solo.state, tutorialCourier: { ...job, pickedAt: now } }); ctx.ui.toast(tr('Đã lấy kiện. Giao tại Bưu điện.', 'Collected. Deliver at the Post Office.')); return;
    }
    const minimum = Math.max(180000, Math.hypot(drop.x-station.x,drop.z-station.z)/17.6*1000);
    if (job.pickedAt && now-job.pickedAt >= minimum && Math.hypot(pos.x-drop.x,pos.z-drop.z) <= 4) {
      const result = solo.save({ ...solo.state, wallet: solo.state.wallet+30000, tutorialCourier: { ...job, paid:true, completedAt:now } });
      if (result.ok) complete();
    } else ctx.ui.toast(tr('Mang kiện đến Bưu điện sau ít nhất 3 phút làm việc.', 'Carry the parcel to the Post Office after at least 3 minutes of work.'));
  }
  return { controls, submit, emote() { emoteAt = performance.now(); submit(); },
    tick(dt) { elapsed += dt; if (elapsed < .5) return; elapsed = 0; submit(); },
  };
}
