import fs from 'node:fs';
import {solution} from '../../g4f_fixtures.test.mjs';
import {SEARCH_SEEDS, SEARCH_RANKS, searchHumanClocks} from './feasibility.mjs';

const read = name => JSON.parse(fs.readFileSync(new URL('../' + name + '.json', import.meta.url), 'utf8'));

// Reuse the existing constructive, recorded performances without copying or
// changing their fixtures. I1 still builds the task and supplies the scorer.
function recordedFoodFixture(plugin) {
  if (['phu_bep', 'nem_cua_be', 'ca_phe'].includes(plugin.id)) {
    const seed = 104, rank = plugin.id === 'phu_bep' ? 'tho' : 'hoc_viec';
    const context = {weather: {kind: 'clear'}, ...(plugin.id === 'phu_bep' ? {role: 'bung'} : {})};
    const task = plugin.makeTask(seed, rank, context), fullHumanEvents = solution(task);
    const retime = events => events.map(e => ({...e,
      reactionMs: e.atMs - task.cues.find(c => c.id === e.payload.cueId).visibleAtMs}));
    let events = fullHumanEvents;
    // A valid, low-grade partial preparation: grounds, tamp press/release,
    // then bloom press. No invented idle/completion actions or event padding.
    // Keep the full recipe as a separate positive control.
    if (plugin.id === 'ca_phe') {
      events = retime(fullHumanEvents.slice(0, 4).map((e, i) => ({...e,
        atMs: i === 3 ? plugin.minDurationS(task) * 1000 + 600 : e.atMs})));
    }
    return {seed, rank, context, task, events, fullHumanEvents, retime,
      source: 'tests/v2/g4f_fixtures.test.mjs:solution (read-only builder)',
      reactionKinds: ['tray', 'table', 'serve', 'paper', 'handoff', 'grounds'],
      affine: plugin.id === 'phu_bep' ? {start: 34360, step: 33220} :
        plugin.id === 'nem_cua_be' ? {start: 214480, step: 120} :
          {start: task.cues[0].visibleAtMs + 120, step: 74000}};
  }
  const source = {
    phu_bep: 'g4c_phu_bep', tra_da: 'g4c_tra_da',
    banh_da_cua: 'g4d_banh_da_cua', banh_mi_que: 'g4d_banh_mi_que',
    nem_cua_be: 'g4e_nem_cua_be', ca_phe: 'g4e_ca_phe',
  }[plugin.id];
  const data = read(source);
  const f = Array.isArray(data.cases) ? data.cases.find(c => c.name === 'perfect') :
    data.cases?.perfect ?? data.perfect;
  const seed = f.seed ?? f.task.seed, rank = f.rank ?? f.task.rank;
  const context = {...f.ctx, weather: {key: f.ctx?.weather ?? 'clear'}};
  const task = plugin.makeTask(seed, rank, context);
  if (task.ok === false) throw Error('NX104 food task: ' + JSON.stringify(task));
  return {seed, rank, context, task, events: structuredClone(f.events),
    source: `tests/v2/fixtures/${source}.json:perfect`,
    reactionKinds: ['hold', 'heat', 'place', 'pound', 'ratio', 'grounds', 'serve', 'topping'],
    ...(plugin.id === 'banh_mi_que' ? {affine: {start: 99640, step: 120}} : {}),
    retime(events) {
      return events.map(e => ({...e, reactionMs: e.atMs - task.cues.find(c => c.id === e.payload.cueId).visibleAtMs}));
    }};
}

function teaCandidate(plugin, seed, rank, weather, shape) {
  const context = {mode: 'shift', gameHour: 12, weather: {key: weather}}, task = plugin.makeTask(seed, rank, context);
  const retime = events => events.map(e => ({...e,
    reactionMs: e.atMs - task.cues.find(c => c.id === e.payload.cueId).visibleAtMs}));
  let events = solution(task);
  if (shape === 'no_ice') events = events.filter(e => e.kind !== 'ice');
  if (shape === 'partial_orders') events = events.filter(e => e.payload.orderId === task.orders.at(-1).id);
  if (shape === 'cancel') {
    const pour = task.params.plan.find(s => s.op === 'pour');
    const i = events.findIndex(e => e.kind === 'hold' && e.payload.cueId === pour.cueId), original = events[i];
    // A real cancelled pour, then a smaller successful pour. Stay in the same
    // persisted cue/deadline; cancellation changes readyAt, not the deadline.
    events.splice(i, 1, {...original, atMs: pour.visibleAtMs + 120},
      {...original, kind: 'cancel', atMs: pour.visibleAtMs + 400},
      {...original, atMs: pour.visibleAtMs + 1000});
  }
  if (shape === 'retry') {
    const pour = task.params.plan.find(s => s.op === 'pour');
    const i = events.findIndex(e => e.kind === 'hold' && e.payload.cueId === pour.cueId), original = events[i];
    const holdMs = Math.ceil(task.params.pourFullMs * task.params.spillAbove) + 36;
    const retryAt = original.atMs + holdMs + task.params.leadMs;
    const delay = retryAt - original.atMs + task.params.leadMs;
    events = events.map((e, j) => j >= i && e.payload.orderId === pour.orderId ? {...e, atMs: e.atMs + delay} : e);
    events.splice(i, 0, original, {...original, kind: 'release', atMs: original.atMs + holdMs},
      {...original, kind: 'retry', atMs: retryAt});
  }
  return {seed, rank, context, task, events: retime(events), retime,
    reactionKinds: ['hold', 'ice', 'serve', 'reply', 'collect', 'prep_done'],
    searchVariant: weather, shape};
}

const teaSearch = new WeakMap();
export function foodFixture(plugin, tables) {
  if (plugin.id !== 'tra_da') return recordedFoodFixture(plugin);
  if (!teaSearch.has(plugin)) {
    function* candidates() {
      for (const seed of SEARCH_SEEDS) for (const rank of SEARCH_RANKS) for (const weather of ['clear', 'heat']) {
        for (const shape of ['complete', 'no_ice', 'partial_orders', 'cancel', 'retry']) {
          yield teaCandidate(plugin, seed, rank, weather, shape);
        }
      }
    }
    const search = searchHumanClocks(plugin, tables, candidates());
    // g4c_tra_da perfect records seed 173 / tho_ca. Retain it for human controls
    // when every ordinary candidate fails and the separate all-seed proof holds.
    const chosen = search.selected ?? recordedFoodFixture(plugin);
    teaSearch.set(plugin, {...chosen, clockSearch: search.evidence});
  }
  return teaSearch.get(plugin);
}
