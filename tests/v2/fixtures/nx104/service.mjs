import fs from 'node:fs';
import {encodeShot} from '../../../../js/shared/v2/jobs/service/photo_geom.js';
import {fishingCue} from '../../../../js/shared/v2/jobs/service/fishing.js';
import {GAME_DAY_S, V2_CLOCK_EPOCH_MS} from '../../../../js/shared/v2/clock.js';
import {SEARCH_SEEDS, SEARCH_RANKS, searchHumanClocks} from './feasibility.mjs';

const atHour = h => Math.ceil(V2_CLOCK_EPOCH_MS + h / 24 * GAME_DAY_S * 1000);
const event = (kind, payload, atMs, anchor) => ({kind, payload, atMs, reactionMs: atMs - anchor});

function serviceEvents(task) {
  const out = [], add = (kind, payload, atMs, anchor) => out.push(event(kind, payload, atMs, anchor));
  if (task.jobId === 'nghe_si') {
    for (const b of task.stimuli) add('tap', {beatId: b.id, lane: b.lane}, b.targetAtMs, b.scheduledMs);
    add('complete', {}, task.completion.targetAtMs, task.completion.scheduledMs);
  } else if (task.jobId === 'huong_dan') {
    for (const s of task.stops) {
      const p = {stop: s.i, role: task.role};
      add('walk_start', {...p, stimulusId: s.walk.id, pace: 'normal'}, s.walk.startAtMs, s.walk.scheduledMs);
      add('walk_end', {...p, stimulusId: s.walk.id}, s.walk.endAtMs, s.walk.startAtMs);
      add('gather', {...p, stimulusId: s.gather.id}, s.gather.targetAtMs, s.gather.scheduledMs);
      add('stop_done', {...p, stimulusId: s.done.id}, s.done.targetAtMs, s.done.scheduledMs);
    }
  } else if (task.jobId === 'sua_xe') {
    for (const s of task.steps) {
      const p = {stepId: s.id, partId: s.partId}, at = s.targetAtMs;
      if (s.action === 'torque') {
        add('press', p, at, s.scheduledMs);
        add('release', p, at + s.arcCenterDeg / task.torque.rotationDeg * task.torque.rotationMs, s.scheduledMs);
      } else add(s.action, p, at, s.scheduledMs);
    }
  } else if (task.jobId === 'ban_hang_cho') {
    for (const a of task.script) if (a.role === task.role || task.mode === 'solo') {
      out.push({atMs: a.atMs, reactionMs: a.reactionMs, kind: a.kind, payload: structuredClone(a.payload)});
    }
  } else if (task.jobId === 'chup_anh') {
    add('pose', {i: task.brief.poseIndex}, task.poseCue.targetAtMs, task.poseCue.scheduledMs);
    const capture = {version: 1, capturedAtMs: 1000000, width: 640, height: 360,
      photoId: 'nx104-capture', landmarkId: task.checkinId, tags: [], ...structuredClone(task.view)};
    add('shot', encodeShot(capture, 1), out.at(-1).atMs + 1753, out.at(-1).atMs + task.actionDelayMs);
    add('deliver', {s: 1}, task.delivery.targetAtMs, task.delivery.scheduledMs);
  } else if (task.jobId === 'ngu_dan_song') {
    const fish = (kind, payload, at) => {
      const e = event(kind, {...payload, role: task.role}, at, 0);
      e.reactionMs = at - fishingCue(task, e, out); out.push(e);
    };
    for (const r of task.rounds) {
      fish('read_water', {roundId: r.id}, r.read.targetAtMs);
      if (r.gear === 'rod') {
        fish('rod_cast', {roundId: r.id}, r.cast.targetAtMs);
        fish('hook', {roundId: r.id}, r.bite.targetAtMs);
      } else {
        fish('press', {roundId: r.id}, r.hold.targetAtMs);
        const released = r.hold.targetAtMs + Math.round(.78 * task.net.chargeMs);
        fish('release', {roundId: r.id}, released);
        fish('spread', {roundId: r.id}, released + task.net.flightMs);
      }
      fish('retrieve', {roundId: r.id}, r.retrieve.targetAtMs);
    }
    fish('complete', {}, task.completion.targetAtMs);
  }
  return retimeService(out, task);
}

export function retimeService(events, task) {
  let previous = -1, holding = null, walking = null;
  const out = [];
  for (const original of events) {
    const e = structuredClone(original), p = e.payload;
    let anchor;
    if (task.jobId === 'nghe_si') anchor = (e.kind === 'tap' ? task.stimuli.find(b => b.id === p.beatId) : task.completion).scheduledMs;
    if (task.jobId === 'huong_dan') {
      const s = task.stops[p.stop];
      const cue = {walk_start: s.walk, walk_end: s.walk, gather: s.gather, stop_done: s.done}[e.kind];
      anchor = e.kind === 'walk_end' ? walking : cue.scheduledMs;
      if (e.kind === 'walk_start') walking = e.atMs;
    }
    if (task.jobId === 'sua_xe') {
      const s = task.steps.find(s => s.id === p.stepId);
      anchor = e.kind === 'release' ? holding : Math.max(s.scheduledMs, previous < 0 ? 0 : previous + task.retryDelayMs);
      if (e.kind === 'press') holding = anchor;
    }
    if (task.jobId === 'chup_anh') anchor = e.kind === 'deliver' ? task.delivery.scheduledMs :
      previous < 0 ? task.poseCue.scheduledMs : previous + task.actionDelayMs;
    if (task.jobId === 'ban_hang_cho') {
      const c = task.customers.find(c => c.id === p.customerId);
      const base = e.kind === 'place' ? task.slots[p.slot].scheduledMs : e.kind === 'complete' ? task.completion.scheduledMs :
        c[e.kind === 'greet' ? 'arrivalMs' : ['offer', 'deal'].includes(e.kind) ? 'offerMs' :
          e.kind === 'scale' ? 'scaleMs' : e.kind === 'weigh' ? 'weighMs' : 'wrapMs'];
      anchor = Math.max(base, previous < 0 ? 0 : previous + task.retryDelayMs);
    }
    if (task.jobId === 'ngu_dan_song') anchor = fishingCue(task, e, out);
    e.reactionMs = e.atMs - anchor;
    out.push(e); previous = e.atMs;
  }
  return out;
}

function makeServiceFixture(plugin, options = {}) {
  const seed = options.seed ?? (plugin.id === 'ngu_dan_song' ? 6 : 104);
  const rank = options.rank ?? (plugin.id === 'ngu_dan_song' ? 'tho_ca' : 'hoc_viec');
  let context = {gameHour: 12, now: atHour(10), soUnlocked: [], weather: {kind: 'clear', rain: false}};
  context = {...context, ...options.context};
  if (plugin.id === 'ngu_dan_song') {
    const f = JSON.parse(fs.readFileSync(new URL('../g6e_contexts.json', import.meta.url), 'utf8'));
    context = {...context, now: atHour(23), pullers: 4, role: 'keo_luoi_1',
      position: f.spots.tam_bac, weather: {...f.weather, kind: 'clear'}};
  }
  const task = plugin.makeTask(seed, rank, context);
  if (task.ok === false) throw Error('NX104 service task: ' + JSON.stringify(task));
  let events, affine;
  if (plugin.id === 'nghe_si') {
    // Missed beats lower quality; three real late taps plus completion remain
    // a legal performance. These are neither dummy actions nor telemetry.
    events = retimeService([...task.stimuli.slice(-3).map(b => ({atMs: b.targetAtMs,
      kind: 'tap', payload: {beatId: b.id, lane: b.lane}})),
      {atMs: 245000, kind: 'complete', payload: {}}], task);
    affine = {start: 223784, step: 7500};
  } else if (plugin.id === 'ngu_dan_song') {
    const beat = task.pulls.find(b => b.id === 'pull_17');
    events = retimeService([
      {atMs: 2000, kind: 'read_water', payload: {roundId: 'night', role: task.role}},
      {atMs: beat.targetAtMs, kind: 'pull', payload: {beatId: beat.id, lane: beat.lane, role: task.role}},
      {atMs: 241200, kind: 'retrieve_net', payload: {role: task.role}},
      {atMs: 362000, kind: 'complete', payload: {role: task.role}},
    ], task);
    affine = {start: 920, step: 121000};
  } else events = serviceEvents(task);
  if (options.shape === 'mandatory') events = retimeService(events.filter(e => e.kind !== 'gather'), task);
  return {seed, rank, context, task, events, affine, source: 'NX104 task-owned cues and geometry',
    reactionKinds: ['tap', 'pose', 'walk_start', 'gather', 'diagnose', 'place', 'read_water', 'press'],
    retime: events => retimeService(events, task)};
}

const guideSearch = new WeakMap();
export function serviceFixture(plugin, tables) {
  if (plugin.id !== 'huong_dan') return makeServiceFixture(plugin);
  if (!guideSearch.has(plugin)) {
    function* candidates() {
      for (const seed of SEARCH_SEEDS) for (const rank of SEARCH_RANKS) for (const hour of [12, 21]) {
        for (const shape of ['mandatory', 'gather']) {
          yield {...makeServiceFixture(plugin, {seed, rank, context: {gameHour: hour}, shape}),
            searchVariant: hour === 12 ? 'day' : 'night', shape};
        }
      }
    }
    const search = searchHumanClocks(plugin, tables, candidates());
    // Keep the reviewed seed 104 human when no ordinary affine clock exists.
    // The universal route proof, not failure on this seed, authorizes Work B.
    const chosen = search.selected ?? makeServiceFixture(plugin, {seed: 104, rank: 'hoc_viec'});
    guideSearch.set(plugin, {...chosen, clockSearch: search.evidence});
  }
  return guideSearch.get(plugin);
}
