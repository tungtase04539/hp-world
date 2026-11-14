// Local stadium seating: the server's numbered bench claims stay with bench.js.
import { addInteraction, addPose, on } from '../gamehooks.js';
import { t } from '../i18n.js';
import { createStandFirstPerson } from './stand_first_person.js';

const HIP = 0.86, SEAT_HEIGHT = 0.42, RADIUS = 1, HEIGHT_TOL = 0.6;

export function init(ctx) {
  if (!ctx?.pState) return;
  let seated = null, expected = null;
  const firstPerson = createStandFirstPerson(ctx);
  const rows = () => ctx.world?.lmProc?.seats;
  const indoor = () => ctx.interior?.active || ctx.home?.active;
  const moved = () => expected && Math.hypot(ctx.pState.pos.x - expected.x, ctx.pState.pos.z - expected.z, ctx.pState.pos.y - expected.y) > .05;
  const available = row => Object.values(rows() || {}).some(list => Array.isArray(list) && list.includes(row));

  function stand(relocated = moved()) {
    firstPerson.clear();
    const had = seated;
    seated = null; expected = null;
    if (!had) return;
    // A teleport/respawn already chose its destination. Ordinary standing puts
    // the root back on the tread before on-foot physics resumes.
    if (!relocated && !ctx.pState.mounted) {
      ctx.pState.pos.y = had.row.y;
      ctx.pState.vy = 0; ctx.pState.onGround = true;
    }
    ctx.pState.sit = false;
    ctx.player?.sit?.(false);
  }

  function refresh() {
    if (!seated) return;
    const displaced = moved();
    if (displaced || ctx.pState.mounted || ctx.pState.ride || indoor() || !available(seated.row) ||
        Math.hypot(ctx.input?.forward || 0, ctx.input?.right || 0) > .05 || ctx.input?.jump) stand(displaced);
  }

  function nearest(pos) {
    if (!pos || ctx.pState.mounted || ctx.pState.ride || ctx.pState.sit || indoor()) return null;
    let best = null, distance = RADIUS;
    // Project onto each descriptor, then round to the nearest sampled slot.
    // This visits rows, rather than rebuilding thousands of slots each frame.
    for (const list of Object.values(rows() || {})) {
      if (!Array.isArray(list)) continue;
      for (const row of list) {
        if (Math.abs(row.y - pos.y) > HEIGHT_TOL || !(row.pitch > 0)) continue;
        const dx = row.b[0] - row.a[0], dz = row.b[1] - row.a[1], length = Math.hypot(dx, dz);
        const along = length ? ((pos.x - row.a[0]) * dx + (pos.z - row.a[1]) * dz) / length : 0;
        const slot = Math.max(0, Math.min(Math.floor((length + 1e-8) / row.pitch), Math.round(along / row.pitch)));
        const f = length ? slot * row.pitch / length : 0, x = row.a[0] + dx * f, z = row.a[1] + dz * f;
        const d = Math.hypot(x - pos.x, z - pos.z);
        if (d <= distance) { distance = d; best = { row, slot, x, z, d }; }
      }
    }
    return best;
  }

  const offInteraction = addInteraction((pos, current) => {
    if (current && current !== ctx) return null;
    refresh();
    if (seated) return [{ kind: 'stand-seat-up', label: t('ctxStand'), d: 0, run: () => stand() }];
    const slot = nearest(pos);
    return slot ? [{ kind: 'stand-seat', label: t('ctxSit'), d: slot.d, run: () => {
      // Recheck stale prompts: a late build, mount or relocation may have
      // changed the nearest free slot since the prompt was drawn.
      if (seated) return;
      const now = nearest(ctx.pState.pos);
      if (!now || now.row !== slot.row || now.slot !== slot.slot) return;
      seated = now; expected = { ...ctx.pState.pos };
    } }] : null;
  });
  const offPose = addPose(current => {
    if (current && current !== ctx) return null;
    refresh();
    if (!seated) return null;
    const pose = { x: seated.x, z: seated.z, y: seated.row.y + SEAT_HEIGHT - HIP, yaw: seated.row.yaw, sit: true };
    expected = pose;
    return pose;
  });
  const offFrame = on('frame', (_dt, _time, current) => {
    if (current && current !== ctx) return;
    refresh();
    // main has applied the accepted pose and animated the rig by this point.
    if (seated && ctx.pState.sit) firstPerson.setSeat(seated);
  });
  const offMount = on('mount', vehicle => { if (vehicle) stand(moved()); });
  // Home adopts the indoor renderer without emitting interior:entered, and
  // main bypasses the outdoor frame/pose hooks until it is left. Its existing
  // resident signal is emitted even when the guide is paused.
  const offHome = on('resident:signal', event => {
    if (seated && event === 'home:entered' && ctx.home?.active) stand(moved());
  });
  // Interior rendering bypasses the outdoor frame/pose hooks.
  const entered = () => stand(moved());
  globalThis.window?.addEventListener?.('hp3d:interior:entered', entered);
  return () => {
    stand(moved()); offInteraction(); offPose(); offFrame(); offMount(); offHome();
    firstPerson.dispose();
    globalThis.window?.removeEventListener?.('hp3d:interior:entered', entered);
  };
}
