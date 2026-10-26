import { randomUUID } from 'node:crypto';
import { MODE } from '../../../js/shared/constants.js';
import { STORY_RIDES } from '../../../js/shared/story30.js';
import {TOUR_RIDES} from '../../../js/shared/tour_rides.js';

const fail = (message, status = 409) => { throw Object.assign(new Error(message), { status, code: message }); };
const close = (a, b) => a && b && Math.hypot(a.x - b.x, a.z - b.z) <= 4;
const currentStep = state => state?.onboarding && !state.onboarding.finished ? `T${state.onboarding.step}` : null;
const receipt = ride => ride ? { rideId: ride.id, stepId: ride.stepId, status: ride.completedAt === undefined ? 'active' : 'completed',
  startedAt: ride.startedAt, durationMs: 75000, origin: { ...ride.from }, destination: { ...ride.to },
  ...(ride.completedAt === undefined ? {} : { completedAt: ride.completedAt, skipped: ride.skipped }) } : { status: 'idle' };

// Session-owned receipts survive the existing transient reconnect window, never a new session.
// No positions, durations, quest events, or rewards are accepted from the caller.
export function createTutorial3Ride({ sessionOf, state, resolveTarget, move, now = Date.now } = {}) {
  const queues = new WeakMap();
  const rates = new WeakMap();
  const queued = new WeakMap();
  function active(s) {
    const ride = s?.tutorial3Ride;
    if (!ride) return false;
    if (now() - ride.startedAt > 105000 || ride.epoch !== s.corrEpoch || !close(s.entity, ride.from)) {
      s.tutorial3Ride = null; s.tutorial3Rides?.delete(ride.stepId); return false;
    }
    return true;
  }
  async function execute(account, body, ctx, s) {
    if (!body || Array.isArray(body) || Object.keys(body).some(k => !['action', 'stepId', 'rideId'].includes(k)) ||
        !['start', 'finish', 'skip', 'status', 'cancel'].includes(body.action) || !['T11', 'T13', ...Object.keys(STORY_RIDES),...Object.keys(TOUR_RIDES)].includes(body.stepId) ||
        body.rideId !== undefined && (typeof body.rideId !== 'string' || body.rideId.length > 64)) fail('bad_request', 400);
    const live = () => sessionOf(account) === s && s.state === 'active' && s.conn && ctx?.sessionId === s.id && ctx?.canPlay === true;
    if (!live()) fail('ride_unavailable');
    const existing = s.tutorial3Rides?.get(body.stepId);
    if (body.action === 'cancel') {
      if (!existing || existing.id !== body.rideId) fail('ride_mismatch');
      if (existing.completedAt !== undefined) return receipt(existing);
      if (s.tutorial3Ride === existing) s.tutorial3Ride = null;
      s.tutorial3Rides.delete(body.stepId);
      return { status: 'cancelled', rideId: existing.id, stepId: existing.stepId };
    }
    active(s);
    const snapshot = await state(account, ctx);
    if (!live()) fail('ride_unavailable');
    const rides = s.tutorial3Rides ??= new Map();
    const route = STORY_RIDES[body.stepId], tour=TOUR_RIDES[body.stepId];
    const chapter = route && (body.stepId.startsWith('V2_') ? Number(body.stepId.slice(3))+1 : Number(body.stepId.slice(4)));
    const intro = body.stepId === 'S30_1';
    const permitted = () => tour ? snapshot.progress?.some(p=>p.questId===tour.quest&&p.version>32&&p.status==='active') : intro ? !(snapshot.completedQuests??[]).some(id=>/^story\.1\./.test(id))&&!snapshot.progress?.some(p=>/^story\.1\./.test(p.questId)&&['active','done','claimed'].includes(p.status)) : route ? (snapshot.claimedQuests??snapshot.progress?.filter(p=>p.status==='claimed').map(p=>p.questId) ?? []).includes(`story.${chapter-1}.3`)
      && !snapshot.progress?.some(p=>p.questId===`story.${chapter}.${body.stepId.startsWith('V2_')?2:1}`&&['done','claimed'].includes(p.status)) : currentStep(snapshot) === body.stepId;
    let previous = rides.get(body.stepId);
    // Intro pickup is the accepted server WALK pose; the client supplies no pin.
    const from = tour ? {...tour.from,reachable:true} : intro ? {...(previous?.from??s.entity),reachable:true} : resolveTarget(route ? {npcId:route[0]} : body.stepId === 'T11' ? { landmarkId: 'postoffice' } : { npcId: 'yen_tra' });
    const to = tour ? {...tour.to,reachable:true} : resolveTarget(route ? {npcId:route[1]} : body.stepId === 'T11' ? { npcId: 'yen_tra' } : { landmarkId: 'station' });
    if (previous && previous.completedAt === undefined &&
        (previous.epoch !== s.corrEpoch || !permitted() || !close(s.entity, from))) {
      if (s.tutorial3Ride === previous) s.tutorial3Ride = null;
      rides.delete(body.stepId); previous = null;
      if (body.action === 'finish' || body.action === 'skip') fail('ride_mismatch');
    }
    if (body.action === 'status') return receipt(previous);
    if (previous && previous.completedAt !== undefined) {
      if (body.action !== 'start' && body.rideId !== previous.id) fail('ride_mismatch');
      return receipt(previous);
    }
    if (!permitted()) fail('ride_wrong_step');
    const t = now();
    if (!from?.reachable || !to?.reachable || !close(s.entity, from) || s.entity.mode !== MODE.WALK) fail('ride_wrong_origin');
    // RESUME/CAPS may precede the next accepted WALK. Keep the receipt while
    // the client waits for fresh state; all authority checks still run on retry.
    if (s.v?.pending || !Number.isFinite(s.lastAcceptT) || t < s.lastAcceptT || t - s.lastAcceptT > 2000) fail('ride_state_pending');
    if (body.action === 'start') {
      if (previous) return receipt(previous);
      if (s.tutorial3Ride || rides.size >= 6) fail('ride_busy');
      const ride = { id: randomUUID(), stepId: body.stepId, startedAt: t, from: { x: s.entity.x, z: s.entity.z }, to: { x: to.x, z: to.z }, epoch: s.corrEpoch };
      rides.set(body.stepId, ride); s.tutorial3Ride = ride;
      return receipt(ride);
    }
    if (!previous || body.rideId !== previous.id || previous !== s.tutorial3Ride || previous.epoch !== s.corrEpoch) fail('ride_mismatch');
    if (body.action === 'finish' && t - previous.startedAt < 75000) fail('ride_too_soon');
    // Synchronous commit after all awaits; concurrent duplicate requests cannot move twice.
    move(s, previous.to);
    previous.completedAt = t; previous.skipped = body.action === 'skip'; s.tutorial3Ride = null;
    return receipt(previous);
  }
  return { active, request(account, body, ctx) {
    const s = sessionOf(account);
    if (!s) return Promise.reject(Object.assign(new Error('ride_unavailable'), { status: 409, code: 'ride_unavailable' }));
    const t = now();
    let rate = rates.get(s);
    if (!rate || t - rate.at >= 1000) { rate = { at: t, count: 0 }; rates.set(s, rate); }
    if (++rate.count > 10) return Promise.reject(Object.assign(new Error('rate_limited'), { status: 429, code: 'rate_limited' }));
    if ((queued.get(s) ?? 0) >= 10) return Promise.reject(Object.assign(new Error('rate_limited'), { status: 429, code: 'rate_limited' }));
    queued.set(s, (queued.get(s) ?? 0) + 1);
    const work = (queues.get(s) ?? Promise.resolve()).catch(() => {}).then(() => execute(account, body, ctx, s));
    queues.set(s, work);
    return work.finally(() => { queued.set(s, queued.get(s) - 1); if (queues.get(s) === work) queues.delete(s); });
  } };
}
