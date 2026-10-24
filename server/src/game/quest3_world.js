// Server map/action adapter. Only accepted STATEs establish presence; intents
// select catalog objects and never supply position, duration or completion facts.
import { questNpcPublicPoints } from '../../../js/quest_mapbridge.js';
import { randomUUID } from 'node:crypto';
import { LM, LM_FACE } from '../../../js/mapdata.js';
import { inPlayDisc, landOk } from '../../../js/shared/move.js';
import { PASSPORT_IDS } from '../../../js/shared/quest3_catalog.js';
import { loadQuest3Content } from './quest3_engine.js';

// The public signs used by landmarks.js. Keep this thin adapter until map2
// supplies a shared point API; no landmark/world geometry is modified here.
export function quest3PublicPoints(isFree = () => true) {
  const offset = (id, x, z) => [LM[id][0] + x, LM[id][1] + z];
  const face = (id, d) => offset(id, LM_FACE[id][0] * d, LM_FACE[id][1] * d);
  const positions = {
    station: offset('station', 42, 8), opera: offset('opera', 40, 45),
    quanhoa: offset('quanhoa', 25, 14), lechan: offset('lechan', 20, 20),
    lake: offset('lake', 0, 68), market: offset('market', 85, 0),
    cathedral: face('cathedral', 27), postoffice: face('postoffice', 24),
    museum: face('museum', 22), bridge: [-36, -915], port: offset('port', -340, 130),
    dennghe: face('dennghe', 22), dinhhk: face('dinhhk', 22), chuahang: face('chuahang', 25),
  };
  return PASSPORT_IDS.map(id => {
    // Default procedural landmarks may move a sign away from the raw footprint.
    // Measured against buildLandmarkSigns on this map revision (Wave E browser probe).
    const effective = { cathedral: [-129.406, -324], museum: [87.45, -470.61],
      dennghe: [-146.275818710069, 300.5892335870732], dinhhk: [270, 1264] };
    const [x, z] = effective[id] ?? positions[id];
    return Object.freeze({ id, landmarkId: id, x, z, public: true,
      reachable: inPlayDisc(x, z) && landOk(x, z) && isFree(x, z) });
  });
}

export function createQuest3World({ content, points, now = Date.now, sessions } = {}) {
  const byId = new Map(points.map(p => [p.id, p]));
  const npcPoints = questNpcPublicPoints(content.npcs?.npcs, Object.fromEntries(points.map(p => [p.id, p])));
  const records = new WeakMap();
  const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  const record = s => {
    let r = records.get(s);
    if (!r) { r = { epoch: s.corrEpoch, near: new Map(), visits: [], emitted: new Set() }; records.set(s, r); }
    if (r.epoch !== s.corrEpoch) { r.epoch = s.corrEpoch; r.near.clear(); r.visits = []; r.emitted.clear(); }
    return r;
  };
  const targetPoint = target => {
    if (!target || Object.keys(target).filter(k => ['landmarkId', 'npcId', 'zoneId', 'serviceId'].includes(k)).length !== 1) return null;
    const point = target.npcId ? npcPoints[target.npcId] : byId.get(target.landmarkId);
    return point?.reachable ? point : null;
  };
  const event = (s, kind, target, extra = {}) => ({ eventId: randomUUID(), accountId: s.accountId,
    serverAt: now(), kind, target, ...extra });
  function eventsForState(s) {
    const r = record(s), t = now(), result = [];
    if (s.v?.pending || !s.entity || !Number.isFinite(s.lastAcceptT) || t - s.lastAcceptT > 2000) return result;
    for (const p of points) {
      if (!p.reachable || distance(s.entity, p) > 4) { r.near.delete(p.id); r.emitted.delete(p.id); continue; }
      if (!r.near.has(p.id)) r.near.set(p.id, t);
      if (t - r.near.get(p.id) < 1000 || r.emitted.has(p.id)) continue;
      r.emitted.add(p.id);
      r.visits.push({ id: p.id, at: t, enteredAt: r.near.get(p.id), epoch: s.corrEpoch });
      r.visits = r.visits.filter(v => t - v.at <= 600000).slice(-256);
      result.push(event(s, 'enter_zone', { landmarkId: p.id }, { dwellMs: t - r.near.get(p.id) }));
    }
    return result;
  }
  function perform(s, intent) {
    if (!s.entity || s.v?.pending || !Number.isFinite(s.lastAcceptT) || now() - s.lastAcceptT > 2000) return null;
    const r = record(s);
    const target = intent.kind === 'talk' ? { npcId: intent.targetId } : { landmarkId: intent.targetId };
    const p = targetPoint(target);
    if (!p || distance(s.entity, p) > 4) return null;
    // Talk schedule is checked again by the engine against the server clock.
    if (intent.kind === 'talk') return event(s, 'talk_npc', target);
    if (intent.kind === 'read' && r.near.has(p.id) && now() - r.near.get(p.id) >= 1000)
      return event(s, 'interact_service', target, { readBoard: true, enteredAt: r.near.get(p.id) });
    // STATE contains avatar yaw, not camera yaw. It cannot prove a photo pose.
    return null;
  }
  function planJob(_account, { jobId }) {
    // These loops are fully evidenced by ordered public pickup/tour stops.
    // Other jobs require their own verified crafting/rhythm/seat adapters.
    const ids = jobId === 'shipper' ? ['station', 'postoffice'] : jobId === 'guide' ? ['opera', 'quanhoa', 'lechan'] : null;
    if (!ids) return null;
    const route = ids.map(id => byId.get(id));
    if (route.some(p => !p?.reachable)) return null;
    return { route: route.map(p => ({ ...p })), routeDistanceM: route.slice(1).reduce((n, p, i) => n + distance(route[i], p), 0) };
  }
  function verifyJob(account, contract) {
    const s = sessions()?.byAccount.get(account);
    if (!s?.entity || s.state !== 'active' || s.v?.pending) return null;
    const r = record(s), start = new Date(contract.accepted_at).getTime();
    const plan = planJob(account, { jobId: contract.job_id });
    if (!plan || !Array.isArray(contract.route) || contract.route.length !== plan.route.length) return null;
    let previous = start;
    for (let i = 0; i < plan.route.length; i++) {
      const p = plan.route[i], pinned = contract.route[i];
      if (p.landmarkId !== pinned.landmarkId || p.x !== pinned.x || p.z !== pinned.z) return null;
      const visit = r.visits.find(v => v.id === p.id && v.enteredAt >= previous && v.epoch === s.corrEpoch);
      if (!visit) return null;
      previous = visit.at;
    }
    if (distance(s.entity, plan.route.at(-1)) > 4) return null;
    return { verified: true, afkMs: Math.max(0, now() - s.lastActiveMs), corrected: false, teleported: false };
  }
  return Object.freeze({ resolveTarget: targetPoint, eventsForState, perform, planJob, verifyJob,
    verifiedContext: () => ({}) });
}

export async function register(app) {
  const content = app.has('quest3Content') ? app.get('quest3Content') : await loadQuest3Content();
  if (!app.has('quest3Content')) app.provide('quest3Content', content);
  // Existing signs are the official public interaction anchors. The coarse
  // building footprint index overlaps four signs; it is not a sign validator.
  const points = quest3PublicPoints();
  app.provide('quest3World', createQuest3World({ content, points, now: () => app.nowMs(),
    sessions: () => app.has('sessions') ? app.get('sessions') : null }));
}
