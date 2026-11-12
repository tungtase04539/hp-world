// Lazy scene adapter. Existing kit geometry includes driver, pillion and plain helmets.
// The real online entity remains at the verified pickup until the server transfers it.
import * as THREE from 'three';
import { on } from '../gamehooks.js';
import { tx } from '../i18n.js';
import { releaseKeys } from '../input.js';
import { motorbikeGeometry, kitMaterial, optWord, OPT } from '../models_kit.js';
import { rideDefinition, rideRoute, ridePoint } from '../shared/tutorial3_ride.js';

const tr = (vi, en) => tx({ vi, en });
export async function offerRide(options) {
  if (document.querySelector('[data-tutorial-ride]')) return;
  const { ctx } = options;
  const points = { station: ctx.signs.find(s => s.lm.id === 'station')?.lm,
    postoffice: ctx.signs.find(s => s.lm.id === 'postoffice')?.lm, tea: ctx.questEntries?.find(n => n.id === 'yen_tra') };
  try {
    if (!await startTutorialRide({ ...options, points })) ctx.ui.toast(tr('Đến điểm đón: Bưu điện ở T11, bàn Yến ở T13.', 'Pickup: Post Office at T11, Yen’s desk at T13.'));
  } catch (_) { ctx.ui.toast(tr('Chuyến xe tạm nghỉ. Bạn có thể đi bộ hoặc thử lại.', 'Ride unavailable. You can walk or try again.')); }
}
export async function startTutorialRide({ ctx, qnet, solo, step, points }) {
  const def = rideDefinition(step, points);
  if (!def || Math.hypot(ctx.pState.pos.x - def.from.x, ctx.pState.pos.z - def.from.z) > 4 || ctx.pState.mounted || ctx.pState.sit) return false;
  const tour = step.startsWith('TOUR_') ? (await fetch('content/tour/rides.json').then(r=>{if(!r.ok)throw Error('catalog');return r.json();})).rides[step] : null;
  const route = rideRoute(def.from, def.to);
  let receipt = null;
  if (qnet) {
    const r = await qnet.ride('start', step);
    if (!r?.ok) return false;
    if (r.data.status === 'completed') return true;
    if (r.data.status !== 'active') return false;
    receipt = r.data;
    // The scene travels only visually; heartbeats stay at the server's pickup.
    if (receipt.origin) ctx.place(receipt.origin.x, receipt.origin.z, ctx.pState.yaw);
  }
  const geometry = motorbikeGeometry('scooter', { rider: 'ride' });
  geometry.setAttribute('aOpt', new THREE.InstancedBufferAttribute(new Float32Array([optWord([OPT.PILLION], 17)]), 1));
  geometry.setAttribute('aShirt', new THREE.InstancedBufferAttribute(new Float32Array([.25, .4, .65]), 3));
  geometry.setAttribute('aShirt2', new THREE.InstancedBufferAttribute(new Float32Array([.8, .55, .3]), 3));
  const mesh = new THREE.InstancedMesh(geometry, kitMaterial({ name: 'veh', shirts: true, std: ctx.tier >= 2 }), 1);
  mesh.userData.noCull = true;
  mesh.userData.dyn = true;
  mesh.setColorAt(0, new THREE.Color(0x33495b));
  mesh.setMatrixAt(0, new THREE.Matrix4()); mesh.frustumCulled = false;
  ctx.scene.add(mesh);
  const panel = document.createElement('section'); panel.className = 'dot3q-menu';
  panel.dataset.tutorialRide = 'active';
  ctx.tutorialRide = true;
  Object.assign(panel.style, { position: 'fixed', zIndex: '1000', top: 'auto', transform: 'none', margin: '0', bottom: 'max(20px, env(safe-area-inset-bottom))', left: '10%', width: '80%', maxWidth: 'none', boxSizing: 'border-box', maxHeight: '35vh' });
  const line = document.createElement('p'), status = document.createElement('p'), skip = document.createElement('button');
  skip.textContent = tr('Bỏ qua cảnh chở · tới đích', 'Skip ride scene · arrive');
  panel.append(line, status, skip); document.body.append(panel);
  const onboarding = document.querySelector('.dot3q-onboarding'), oldVisibility = onboarding?.style.visibility;
  if (onboarding) onboarding.style.visibility = 'hidden';
  const hud = [...document.querySelectorAll('#touchControls,#minimap,#questPanel,#topRight,#banner,#toast')].map(el => [el, el.style.visibility]);
  for (const [el] of hud) el.style.visibility = 'hidden';
  const hidden = [];
  // A protected scripted scene has no traffic collision participants. Restore exact visibility on exit.
  ctx.scene.traverse(o => { if (o.name.startsWith('traffic_') && o.visible) { hidden.push(o); o.visible = false; } });
  const playerVisible = ctx.player.group.visible;
  ctx.player.group.visible = false;
  releaseKeys();
  const block = e => {
    if (panel.contains(e.target) && !e.type.startsWith('key')) return;
    if (e.type === 'keydown' && panel.contains(e.target) && ['Enter', 'Space'].includes(e.code)) skip.click();
    if (e.code !== 'Tab') e.preventDefault();
    e.stopImmediatePropagation();
  };
  for (const type of ['keydown', 'keyup', 'pointerdown', 'pointermove', 'wheel']) window.addEventListener(type, block, true);
  // Keep skip usable despite the scene's input shield.
  skip.addEventListener('click', () => finish('skip'));
  const started = performance.now(), duration = receipt?.durationMs ?? def.durationMs;
  let done = false, busy = false, shot = -1, retryAt = 0, requestedAction = null;
  const p = {}, camera = new THREE.Vector3(), target = new THREE.Vector3();
  ridePoint(route, 0, p);
  camera.set(p.x - p.tx * 7 - p.tz * 3, ctx.surfaceY(p.x, p.z, 2.11) + 4.2, p.z - p.tz * 7 + p.tx * 3);
  target.set(p.x, ctx.surfaceY(p.x, p.z, 2.11) + 1.2, p.z);
  const lines = step.startsWith('V2_') ? [['',''],['',''],['','']] : step.startsWith('S30_') ? [
    ['Mũ cài rồi nhé. Ngắm phố đi.', 'Helmet fastened. Enjoy the view.'],
    ['Ngồi chắc nhé, tới đoạn rẽ rồi.', 'Hold on, there’s a turn here.'],
    ['Tới nơi mình dừng rồi xuống.', 'Wait till we stop before getting off.'],
  ] : [
    ['Lên xe nhé, mũ cài gọn rồi. Mình đi thong thả, bạn ngắm phố.', 'Helmet fastened? Hop on. We’ll take it easy while you enjoy the streets.'],
    ['Xe ôm chở từng khách, gọn lắm. Đường đông thì cứ chậm, mình không vội.', 'A motorbike taxi carries one passenger. In busy streets we slow down; no rush.'],
    ['Phố Cảng nhiều ngả hay lắm. Tới nơi mình dừng gọn rồi mới xuống nhé.', 'There’s plenty to see around the port city. We’ll stop safely before you step off.'],
  ];
  const cleanup = () => {
    if (done) return; done = true; ctx.tutorialRide = false; offCamera(); offFrame(); clearTimeout(deadline);
    for (const type of ['keydown', 'keyup', 'pointerdown', 'pointermove', 'wheel']) window.removeEventListener(type, block, true);
    for (const o of hidden) o.visible = true;
    ctx.player.group.visible = playerVisible;
    if (onboarding) onboarding.style.visibility = oldVisibility;
    for (const [el, visibility] of hud) el.style.visibility = visibility;
    ctx.scene.remove(mesh); geometry.dispose(); panel.remove(); releaseKeys();
  };
  async function finish(action) {
    if (busy || done || performance.now() < retryAt) return; busy = true;
    requestedAction ??= action;
    try {
      if (qnet) {
        const r = await qnet.ride(requestedAction, step, receipt.rideId);
        // A dropped response may already have committed. Replay the same receipt
        // after CAPS/transport recovery; the server moves it at most once.
        if (!r?.ok && (!r?.status || r.status >= 500 || r.status === 429 || r.error === 'ride_unavailable' || r.error === 'ride_too_soon' || r.error === 'ride_state_pending')) {
          retryAt = performance.now() + 1000;
          return;
        }
        if (!r?.ok || r.data.status !== 'completed') throw new Error('ride_unavailable');
        // Only CORRECT from the authoritative server moves the real online player.
      } else {
        ctx.place(def.to.x, def.to.z, 0);
        solo.save({ ...solo.state, [step.startsWith('S30_')||step.startsWith('V2_')||step.startsWith('TOUR_')?'storyPosition':'tutorialPosition']: { x: def.to.x, z: def.to.z }, tutorialRides: { ...solo.state.tutorialRides, [step]: { durationMs: performance.now() - started, skipped: action === 'skip' } } });
      }
      cleanup();
      if(step.startsWith('TOUR_'))window.dispatchEvent(new CustomEvent('hp3d:tour-ride-done',{detail:{id:step,skipped:action==='skip'}}));
    } catch (_) {
      if (qnet) qnet.ride('cancel', step, receipt.rideId).catch(() => {});
      cleanup(); ctx.ui.toast(tr('Chưa nối được máy chủ. Bạn vẫn ở điểm đón; có thể thử lại.', 'Connection unavailable. You remain at the pickup and can try again.'));
    } finally { busy = false; }
  }
  const offCamera = on('camera', cam => { if (!done) { cam.position.copy(camera); cam.lookAt(target); } });
  const offFrame = on('frame', () => {
    const elapsed = Math.min(duration, performance.now() - started), index = Math.min(2, Math.floor(elapsed / (duration / 3)));
    if (index !== shot) { shot = index; if(!tour)line.textContent = tr(...lines[index]); }
    if(tour){const cue=tour.subtitles.filter(s=>s.at*1000<=elapsed).at(-1);line.textContent=tr(tour.driver.vi,tour.driver.en)+(cue?': '+tr(cue.text.vi,cue.text.en):'');}
    // Three scenic shots with explicit time cuts keep visual speed at 8m/s on long real streets.
    const span = Math.min(route.length / 3, duration / 3000 * 8), local = elapsed >= duration ? 1 : (elapsed % (duration / 3)) / (duration / 3);
    const base = index === 0 ? 0 : index === 1 ? (route.length - span) / 2 : route.length - span;
    ridePoint(route, (base + local * span) / route.length, p);
    const y = ctx.surfaceY(p.x, p.z, 2.11);
    mesh.position.set(p.x, y, p.z); mesh.rotation.y = Math.atan2(p.tx, p.tz);
    mesh.updateMatrixWorld(true);
    camera.set(p.x - p.tx * 7 - p.tz * 3, y + 4.2, p.z - p.tz * 7 + p.tx * 3);
    target.set(p.x + p.tx * 5, y + 1.2, p.z + p.tz * 5);
    status.textContent = tr('Chuyến hướng dẫn · lược cảnh qua phố · không tính lương', 'Introductory trip · scenic time cuts · no job pay');
    if (requestedAction || elapsed >= duration) finish(requestedAction ?? 'finish');
  });
  // Network timeouts cannot trap the player in a camera/input override.
  const deadline = setTimeout(() => { if (qnet) qnet.ride('cancel', step, receipt.rideId).catch(() => {}); cleanup(); ctx.ui.toast(tr('Cảnh chở đã dừng. Hãy thử lại ở điểm đón.', 'Ride scene ended. Try again at the pickup.')); }, duration + 15000);
  return true;
}
