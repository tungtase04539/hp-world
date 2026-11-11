import fs from 'node:fs';
import {solution} from '../../g4f_fixtures.test.mjs';

const read = name => JSON.parse(fs.readFileSync(new URL('../' + name + '.json', import.meta.url), 'utf8'));

// Reuse the existing constructive, recorded performances without copying or
// changing their fixtures. I1 still builds the task and supplies the scorer.
export function foodFixture(plugin) {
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
