// Server map/action adapter. Only accepted STATEs establish presence; intents
// select catalog objects and never supply position, duration or completion facts.
import { questNpcPublicPoints } from '../../../js/quest_mapbridge.js';
import { story2ScenePoint } from '../../../js/shared/story2.js';
import { TOUR_STEP_KINDS, isTourStep } from '../../../js/shared/tour_steps.js';
import { tourSceneAnchor } from '../../../js/shared/tour_anchors.js';
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { LM, LM_FACE } from '../../../js/mapdata.js';
import { inPlayDisc, landOk } from '../../../js/shared/move.js';
import { PASSPORT_IDS } from '../../../js/shared/quest3_catalog.js';
import { loadQuest3Content } from './quest3_engine.js';
import { v2On, registerOrigin, loadOriginTables, loadOriginStory } from './origin.js';
import { convertChapter, convertSide, convertTasks, contentVersion } from '../../../js/shared/v2/story/convert.js';
import { LEGACY_SIDE_ARC } from '../../../js/shared/v2/story/side_arcs.js';
import { fromInterim } from '../../../js/shared/v2/npc80/convert.js';
import { createStreetShelter } from '../../../js/shared/v2/npc80/shelter.js';
import { gameTime, gameHourFloat } from '../../../js/shared/v2/clock.js';
import { resolveStoryNpcTarget } from '../../../js/shared/v2/story/npc_targets.js';

const canonicalNpc = id => typeof id === 'string' && /^npc\.n\d{2}_[a-z0-9_]+$/.test(id);
const questsIn = content => Object.values(content).flatMap(part => part?.quests ?? []);
const targetsIn = q => [q.giver, ...(q.steps ?? []).flatMap(step => [step, ...(step.anyOf ?? [])].map(branch => branch.target))].filter(Boolean);
let npcSourcePromise;
function loadNpcTargets() {
  return npcSourcePromise ??= (async () => {
    const json = async file => JSON.parse(await readFile(new URL('../../../' + file, import.meta.url), 'utf8'));
    const [index, anchors, paths, events, world_v2] = await Promise.all(['content/v2/npc_index.json', 'content/v2/npc80/anchors.json', 'content/v2/npc80/paths.json', 'content/v2/events.json', 'content/v2/world_v2.json'].map(json));
    const records = await Promise.all(index.rows.map(async row => {
      const record = fromInterim(await json(row.interimFile), row);
      if (record.error) throw new Error('story_npc_content_invalid');
      return record;
    }));
    return { records, anchors, paths, shelter: createStreetShelter({ events, world_v2 }) };
  })().catch(() => null);
}

function projectStoryNpcs(content, source) {
  const rows = content.npcs?.npcs ?? [], present = new Set(rows.map(row => row.id)), added = [];
  for (const id of new Set(questsIn(content).filter(q => q.v2).flatMap(targetsIn).map(target => target.npcId).filter(canonicalNpc))) {
    if (present.has(id)) continue;
    const record = source?.records.find(record => record.id === id), hourRanges = [];
    for (const block of record?.schedule ?? []) if (block.activity !== 'sleep') {
      const last = hourRanges.at(-1);
      if (last && block.from <= last[1]) last[1] = Math.max(last[1], block.to);
      else hourRanges.push([block.from, block.to]);
    }
    if (hourRanges.length) added.push({ id, hourRanges, canonical: true });
  }
  if (added.length) content.npcs = { ...content.npcs, npcs: [...rows, ...added] };
}

// Capability describes the loaded graph, independent of today's moving point
// or sleep block. Meeting reachability is checked at the actual instant below.
function validNpcSource(record, { anchors, paths } = {}) {
  const blocks = record?.schedule, config = anchors?.npcs?.[record?.id], routes = paths?.npcBlocks?.[record?.id];
  const speed = ['xe_om', 'giao_hang', 'taxi', 'xe_tai'].includes(record?.jobLink) ? paths?.rideSpeed : paths?.walkSpeed;
  if (!Array.isArray(blocks) || !blocks.length || !blocks.some(b => b && b.activity !== 'sleep') || !Number.isFinite(speed) || speed <= 0) return false;
  return blocks.every((block, i) => block && typeof block.activity === 'string' && Number.isFinite(block.from) && Number.isFinite(block.to) && block.from >= 0 && block.to <= 24 && block.from < block.to &&
    ['dry', 'wet'].every(weather => {
      const id = config?.blocks?.[i]?.[weather], anchor = anchors?.points?.[id], route = paths?.routes?.[routes?.[weather]?.[i]];
      return anchor && [anchor.x, anchor.z, anchor.face].every(Number.isFinite) && route?.to === id &&
        Number.isFinite(route.length) && route.length >= 0 && Array.isArray(route.points) && route.points.length > 0 &&
        route.points.every(p => Array.isArray(p) && p.length === 2 && p.every(Number.isFinite)) &&
        Array.isArray(route.cum) && route.cum.length === route.points.length && route.cum[0] === 0 && route.cum.at(-1) === route.length &&
        route.cum.every((n, j) => Number.isFinite(n) && (j === 0 || n >= route.cum[j - 1]));
    }));
}

// Only register()'s resolved v2 branch calls this loader. Legacy JSON and the
// disabled quest3Content object are never changed by conversion or import.
export async function loadV2StoryContent(base) {
  const [tables, source] = await Promise.all([loadOriginTables(), loadOriginStory()]);
  const converted = { main: source.chapters.map(row => convertChapter(row, tables)),
    side: source.sides.map(row => convertSide(row, tables)), daily: source.tasks.map(row => convertTasks(row, tables)) };
  const content = structuredClone(base);
  for (const [name, parts] of Object.entries(converted)) {
    content[name].quests.push(...parts.flatMap(part => part.quests));
    content.dialogues.dialogues.push(...parts.flatMap(part => part.dialogues));
  }
  content.v2 = { version: contentVersion(source), chapters: source.chapters, sides: source.sides,
    tasks: source.tasks, sideArcs: [LEGACY_SIDE_ARC] };
  return content;
}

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

export function createQuest3World({ content, points, now = Date.now, sessions, npcTargets } = {}) {
  const byId = new Map(points.map(p => [p.id, p]));
  const npcPoints = questNpcPublicPoints(content.npcs?.npcs, Object.fromEntries(points.map(p => [p.id, p])));
  const sceneEntries=(content.npcs?.npcs??[]).flatMap(npc=>Object.keys(npc.sceneAnchors??{}).map(questId=>({npcId:npc.id,questId})));
  const canonicalDwell = new Set(questsIn(content).flatMap(q => (q.steps ?? []).flatMap(step => [step, ...(step.anyOf ?? [])]
    .filter(branch => ['collect', 'deliver', 'photo', 'wait', 'goto'].includes(branch.kind))
    .map(branch => (branch.target ?? (branch.kind === 'wait' ? q.giver : null))?.npcId))).filter(canonicalNpc));
  const capableNpcs = new Set((Array.isArray(npcTargets?.records) ? npcTargets.records : [])
    .filter(record => validNpcSource(record, npcTargets)).map(record => record.id));
  const clockReady = () => typeof npcTargets?.raining === 'function' && typeof npcTargets?.clockReady === 'function' && npcTargets.clockReady() === true;
  const records = new WeakMap();
  const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  const record = s => {
    let r = records.get(s);
    if (!r) { r = { epoch: s.corrEpoch, near: new Map(), visits: [], emitted: new Set(), work: new Map() }; records.set(s, r); }
    if (r.epoch !== s.corrEpoch) { r.epoch = s.corrEpoch; r.near.clear(); r.visits = []; r.emitted.clear(); r.work.clear(); }
    return r;
  };
  const scheduledPoint = (target, at, meeting = true) => {
    if (!clockReady()) return null;
    const raining = npcTargets.raining?.(at);
    if (typeof raining !== 'boolean') return null;
    const p = resolveStoryNpcTarget(target, { records: npcTargets.records, anchors: npcTargets.anchors, paths: npcTargets.paths,
      time: { ...gameTime(at), hourFloat: gameHourFloat(at) }, raining, shelter: npcTargets.shelter });
    if (!meeting) return p; // Carry time uses position alone, including a sleeping source.
    return p?.talkable && inPlayDisc(p.x, p.z) && landOk(p.x, p.z)
      ? Object.freeze({ id: p.id, x: p.x, z: p.z, reachable: true, public: false }) : null;
  };
  const fresh = (s, at) => !!s?.entity && !s.v?.pending && Number.isFinite(s.lastAcceptT) && at >= s.lastAcceptT && at - s.lastAcceptT <= 2000;
  const targetPoint = (target,ctx,at = now()) => {
    if (typeof target?.npcId === 'string' && target.npcId.startsWith('npc.')) {
      // Engine start calls near(), without perform(). Resolve its session here
      // so a stale pose or pending correction cannot start a canonical scene.
      if (ctx?.sessionId !== undefined) {
        const s = Array.from(sessions?.()?.byAccount?.values() ?? []).find(s => s.id === ctx.sessionId);
        if (s?.state !== 'active' || !fresh(s, at)) return null;
      }
      return scheduledPoint(target, at);
    }
    const scene = /^story_v2_([1-6])_([1-3])$/.exec(target?.zoneId ?? '');
    if (scene) return story2ScenePoint(`story.${scene[1]}.${scene[2]}`);
    if (!target || Object.keys(target).filter(k => ['landmarkId', 'npcId', 'zoneId', 'serviceId'].includes(k)).length !== 1) return null;
    const anchor=target.npcId&&tourSceneAnchor(content.npcs?.npcs,target.npcId,ctx?.storyQuest?.id);
    if(anchor)return inPlayDisc(anchor.x,anchor.z)&&landOk(anchor.x,anchor.z)?anchor:null;
    const point = target.npcId ? npcPoints[target.npcId] : byId.get(target.landmarkId);
    return point?.reachable ? point : null;
  };
  const event = (s, kind, target, extra = {}) => ({ eventId: randomUUID(), accountId: s.accountId,
    serverAt: Math.floor(now()), kind, target, ...extra });
  function eventsForState(s) {
    const r = record(s), t = now(), result = [];
    if (!fresh(s, t)) return result;
    if (Number.isFinite(r.lastSample) && t - r.lastSample > 2000) { r.near.clear(); r.emitted.clear(); }
    r.lastSample = t;
    for (const [id, p] of Object.entries(npcPoints)) {
      const key = `npc:${id}`;
      if (!p.reachable || distance(s.entity, p) > 4) r.near.delete(key);
      else if (!r.near.has(key)) r.near.set(key, t);
    }
    for (const id of canonicalDwell) {
      const p = targetPoint({ npcId: id }, undefined, t), key = `npc:${id}`;
      if (!p || distance(s.entity, p) > 4) r.near.delete(key);
      else if (!r.near.has(key)) r.near.set(key, t);
    }
    for(const {npcId,questId} of sceneEntries){
      const p=targetPoint({npcId},{storyQuest:{id:questId}}),key=`npc:${npcId}:${questId}`;
      if(!p||distance(s.entity,p)>4)r.near.delete(key);else if(!r.near.has(key))r.near.set(key,t);
    }
    for (const p of points) {
      if (!p.reachable || distance(s.entity, p) > 4) { r.near.delete(p.id); r.emitted.delete(p.id); continue; }
      if (!r.near.has(p.id)) r.near.set(p.id, t);
      if (t - r.near.get(p.id) < 1000 || r.emitted.has(p.id)) continue;
      r.emitted.add(p.id);
      r.visits.push({ id: p.id, at: t, enteredAt: r.near.get(p.id), epoch: s.corrEpoch });
      r.visits = r.visits.filter(v => t - v.at <= 1200000).slice(-256);
      result.push(event(s, 'enter_zone', { landmarkId: p.id }, { dwellMs: t - r.near.get(p.id) }));
    }
    return result;
  }
  function perform(s, intent, story) {
    const at = now();
    if (!fresh(s, at)) return null;
    const r = record(s);
    if (story) {
      const { action, progress, quest } = story;
      const step = quest?.steps.find(t => t.id === progress?.stepId);
      if (!step || progress.status !== 'active' || quest.id !== intent.targetId) return null;
      // Local feature acknowledgements carry no attested gameplay fact. A
      // position gate is enforced only when explicitly authored on that step.
      if((isTourStep(action.branch)||quest.version>32&&action.branch?.marker==='tour.message')&&!action.target)return event(s,'story_action',undefined,{storyVerified:true});
      const sceneContext={storyQuest:quest};
      const p = targetPoint(action.target,sceneContext,at);
      if (!p || distance(s.entity, p) > 4) return null;
      if (!action.dialogueOnly && ['collect', 'deliver', 'photo', 'wait', 'goto'].includes(action.kind)) {
        // Landmark dwell is measured only from accepted movement samples.
        const scene=action.target.npcId&&tourSceneAnchor(content.npcs?.npcs,action.target.npcId,quest.id);
        const anchor = action.target.landmarkId ?? `npc:${action.target.npcId}${scene?':'+quest.id:''}`;
        if (!r.near.has(anchor) || at - r.near.get(anchor) < 1000) return null;
      }
      if (action.kind === 'deliver') {
        const carried = progress.choices?.carried, from = canonicalNpc(carried?.from?.npcId)
          ? scheduledPoint(carried.from, at, false) : targetPoint(carried?.from,sceneContext,at);
        if (!carried || !from || !Number.isFinite(carried.at) || at - carried.at < distance(from, p) / 17.6 * 1000) return null;
      }
      // Camera telemetry is not attested by STATE. Photo means the explicit
      // player-selected board-reading fallback, never a camera attestation.
      if (action.kind === 'photo' && action.photoFallback !== true) return null;
      return event(s, 'story_action', action.target, { storyVerified: true });
    }
    const target = intent.kind === 'talk' ? { npcId: intent.targetId } : { landmarkId: intent.targetId };
    const p = targetPoint(target,undefined,at);
    if (!p || distance(s.entity, p) > 4) return null;
    // Talk schedule is checked again by the engine against the server clock.
    if (intent.kind === 'talk') return event(s, 'talk_npc', target);
    if (intent.kind === 'read' && r.near.has(p.id) && now() - r.near.get(p.id) >= 1000)
      return event(s, 'interact_service', target, { readBoard: true, enteredAt: r.near.get(p.id) });
    // STATE contains avatar yaw, not camera yaw. It cannot prove a photo pose.
    return null;
  }
  function planJob(_account, { jobId, level = 1 }) {
    // Seat and region capabilities stay closed until their independent adapters ship.
    const routes = { shipper: ['station', 'postoffice'], guide: ['opera', 'quanhoa', 'lechan'],
      quancoc: ['market', 'quanhoa'], photographer: ['opera'], musician: ['quanhoa'] };
    let ids = routes[jobId];
    if (!ids) return null;
    if (jobId === 'photographer' && level >= 5) ids = level >= 10 ? ['opera', 'lechan', 'lake'] : ['opera', 'lechan'];
    if (jobId === 'musician' && level >= 5) ids = level >= 10 ? ['quanhoa', 'opera', 'lechan'] : ['quanhoa', 'opera'];
    const route = ids.map(id => byId.get(id));
    if (route.some(p => !p?.reachable || p.public !== true)) return null;
    const work = jobId === 'quancoc' ? ['prepare', 'serve'] : jobId === 'photographer' ? ['frame'] : jobId === 'musician' ? ['beat'] : [];
    return { route: route.map((p, i) => ({ ...p, work: jobId === 'quancoc' ? [work[i]] : work })),
      routeDistanceM: route.slice(1).reduce((n, p, i) => n + distance(route[i], p), 0) };
  }
  function beginJob(account, contract) {
    const s = sessions?.()?.byAccount.get(account);
    if (!s || contract?.status !== 'accepted') return;
    const first = contract.route?.[0]?.landmarkId;
    if (!first || !byId.has(first)) return;
    const r = record(s);
    // A pre-acceptance visit cannot prove pickup. Re-arm the first anchor;
    // only subsequent accepted STATEs and a new full dwell establish work.
    r.near.delete(first); r.emitted.delete(first);
    r.visits = r.visits.filter(visit => visit.id !== first);
  }
  function performJob(account, contract, intent) {
    const s = sessions?.()?.byAccount.get(account), t = now();
    if (!s?.entity || s.state !== 'active' || s.v?.pending || !Number.isFinite(s.lastAcceptT) || t - s.lastAcceptT > 2000) return null;
    const r = record(s), start = new Date(contract.accepted_at).getTime();
    const level = Number(contract.route?.[0]?.pay?.variant?.match(/l(\d+)$/)?.[1] ?? 1);
    const plan = planJob(account, { jobId: contract.job_id, level });
    if (!plan || !Number.isFinite(start) || start > t) return null;
    let w = r.work.get(contract.offer_id);
    if (!w) {
      for (const [id, old] of r.work) if (old.expiresAt <= t) r.work.delete(id);
      if (r.work.size >= 64) r.work.delete(r.work.keys().next().value);
      w = { expiresAt: new Date(contract.expires_at ?? t + 600000).getTime(), index: 0, beat: 0, at: 0, start, epoch: s.corrEpoch, seen: new Map() }; r.work.set(contract.offer_id, w); }
    if (w.start !== start || w.epoch !== s.corrEpoch) return null;
    if (w.seen.has(intent.reqId)) return w.seen.get(intent.reqId);
    const p = plan.route[w.index];
    if (!p || !p.work.includes(intent.action) || distance(s.entity, p) > 4) return null;
    const visit = r.visits.find(v => v.id === p.id && v.enteredAt >= start && v.epoch === s.corrEpoch);
    if (!visit) return null;
    if (contract.job_id === 'quancoc') {
      // Preparation and NPC service are separate timed stages; no P2P sale.
      if (t - (w.at || visit.at) < 3000) return null;
    } else if (contract.job_id === 'photographer') {
      // Framing is an intention, checked against server position and catalog target.
      // This metadata does not claim to attest the physical client camera.
      const landmark = LM[p.landmarkId];
      if (!landmark || !Number.isFinite(intent.yaw)) return null;
      const bearing = Math.atan2(landmark[0] - s.entity.x, landmark[1] - s.entity.z);
      const delta = Math.atan2(Math.sin(intent.yaw - bearing), Math.cos(intent.yaw - bearing));
      if (Math.abs(delta) > 35 * Math.PI / 180) return null;
    } else if (contract.job_id === 'musician') {
      // 31 taps over 60 seconds. Server time, never client elapsed time.
      if (w.beat && (t - w.at < 2000 || t - w.at > 3000)) { w.beat = 0; w.at = 0; return null; }
      w.beat++;
      if (w.beat < 31) {
        w.at = t;
        const result = { step: w.index, beats: w.beat, complete: false };
        w.seen.set(intent.reqId, result); return result;
      }
      w.beat = 0;
    }
    w.at = t; w.index++;
    const result = { step: w.index, complete: w.index === plan.route.length };
    w.seen.set(intent.reqId, result);
    return result;
  }
  function verifyJob(account, contract) {
    const s = sessions()?.byAccount.get(account);
    if (!s?.entity || s.state !== 'active' || s.v?.pending) return null;
    const r = record(s), start = new Date(contract.accepted_at).getTime();
    const level = Number(contract.route?.[0]?.pay?.variant?.match(/l(\d+)$/)?.[1] ?? 1);
    const plan = planJob(account, { jobId: contract.job_id, level });
    if (!plan || !Array.isArray(contract.route) || contract.route.length !== plan.route.length) return null;
    let previous = start;
    for (let i = 0; i < plan.route.length; i++) {
      const p = plan.route[i], pinned = contract.route[i];
      if (p.landmarkId !== pinned.landmarkId || p.x !== pinned.x || p.z !== pinned.z) return null;
      const visit = r.visits.find(v => v.id === p.id && v.enteredAt >= previous && v.epoch === s.corrEpoch);
      if (!visit) return null;
      previous = visit.at;
    }
    if (distance(s.entity, plan.route.at(-1)) > 4 || now() - s.lastAcceptT > 2000) return null;
    if (plan.route.some(p => p.work.length) && r.work.get(contract.offer_id)?.index !== plan.route.length) return null;
    return { verified: true, afkMs: Math.max(0, now() - s.lastActiveMs), corrected: false, teleported: false };
  }
  function supportsQuest(q) {
    // Advertise only definitions for which this production adapter can emit
    // every required fact. New evidence adapters must opt in when implemented.
    const supportsTarget = target => canonicalNpc(target?.npcId)
      ? clockReady() && capableNpcs.has(target.npcId) && Object.keys(target).every(key => ['npcId', 'radiusM'].includes(key)) &&
        (target.radiusM === undefined || Number.isFinite(target.radiusM) && target.radiusM > 0)
      : !!targetPoint(target);
    if (canonicalNpc(q?.giver?.npcId) && !supportsTarget(q.giver)) return false;
    const supported = (branch, parent) => content.v2 && q.v2 && !branch.target && branch.fact &&
      ['job', 'buy', 'own', 'job_rank', 'npc_level', 'quality_streak', 'v2_bus'].includes(branch.kind) &&
      !(branch.kind === 'job' && branch.fact.players > 1) && !(branch.kind === 'v2_bus' && branch.fact.bus === 'none') ||
      ['talk', 'goto', 'interact', 'collect', 'deliver', 'photo', 'choice', 'wait', ...TOUR_STEP_KINDS].includes(branch.kind) &&
      !(branch.kind === 'collect' && (parent.count ?? 1) > 1) && supportsTarget(branch.target ?? q.giver);
    return Array.isArray(q?.steps) && q.steps.every(step => [step, ...(step.anyOf ?? [])].some(branch => supported(branch, step)));
  }
  return Object.freeze({ resolveTarget: targetPoint, eventsForState, perform, planJob, beginJob, performJob, verifyJob, supportsQuest,
    verifiedContext: () => ({}) });
}

export async function register(app) {
  let content = app.has('quest3Content') ? app.get('quest3Content') : await loadQuest3Content();
  const enabled = v2On(app), source = enabled ? await loadNpcTargets() : null;
  if (enabled && !content.v2) {
    try {
      const converted = await loadV2StoryContent(content);
      converted.npcs = content.npcs; // Preserve the existing legacy row objects.
      if (app.has('quest3Content')) Object.assign(content, converted);
      else content = converted;
    } catch (error) {
      // The NPC index is also an origin/story dependency. Losing that file
      // must leave the legacy world available with canonical meetings closed.
      if (source) throw error;
    }
  }
  if (enabled) projectStoryNpcs(content, source);
  if (!app.has('quest3Content')) app.provide('quest3Content', content);
  // Existing signs are the official public interaction anchors. The coarse
  // building footprint index overlaps four signs; it is not a sign validator.
  const points = quest3PublicPoints();
  if (!app.has('quest3World')) app.provide('quest3World', createQuest3World({ content, points, now: () => app.nowMs(),
    sessions: () => app.has('sessions') ? app.get('sessions') : null,
    npcTargets: source ? { ...source,
      clockReady: () => app.has('worldclock') && app.get('worldclock').phoActive?.() === true && typeof app.get('worldclock').weather === 'function',
      raining: at => app.get('worldclock').weather(at).intensity > .15 } : undefined }));
  if (enabled) {
    try { await registerOrigin(app); }
    catch (error) { if (source) throw error; }
  }
}
