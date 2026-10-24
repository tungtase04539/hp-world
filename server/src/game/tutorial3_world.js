import { randomUUID } from 'node:crypto';
import { createTutorialPractice } from '../../../js/shared/tutorial3_practice.js';
const practices = new WeakMap();
const ACTIONS = new Set(['sample', 'appearance', 'read_sign', 'open_directions', 'pin_guide', 'talk', 'voucher', 'greet', 'passport',
  'answer_slow', 'answer_stop', 'answer_helmet', 'answer_fast', 'answer_go', 'answer_none']);

export function performTutorial3(session, intent, tutorial, world, now, facts = {}) {
  if (!Number.isFinite(now) || !tutorial?.step || intent.targetId !== tutorial.step || !ACTIONS.has(intent.optionId ?? 'sample') || !session?.entity || session.v?.pending ||
      !Number.isFinite(session.lastAcceptT) || now < session.lastAcceptT || now - session.lastAcceptT > 2000 || !Number.isFinite(session.entity.x) || !Number.isFinite(session.entity.z)) return null;
  const station = world?.resolveTarget({ landmarkId: 'station' });
  if (!station?.reachable) return null;
  let practice = practices.get(session);
  if (!practice) { practice = createTutorialPractice(); practices.set(session, practice); }
  const close = id => {
    const p = world.resolveTarget({ npcId: id });
    return p?.reachable === true && Math.hypot(session.entity.x - p.x, session.entity.z - p.z) <= 4;
  };
  const completed = practice.observe(tutorial.step, { now, x: session.entity.x, z: session.entity.z, station,
    epoch: session.corrEpoch, nearGuide: close('man_ga'), nearTea: close('yen_tra'), seated: facts.seated === true,
    emoting: facts.emoting === true, stationStamped: facts.stationStamped === true }, intent.optionId ?? 'sample');
  if (!completed) return { eventId: randomUUID(), accountId: session.accountId, serverAt: Math.floor(now), kind: 'emote', tutorialPending: true };
  return { eventId: randomUUID(), accountId: session.accountId, serverAt: Math.floor(now), kind: 'emote', tutorialStep: tutorial.step, tutorialVerified: true };
}
