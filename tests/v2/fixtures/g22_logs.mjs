// Synthetic calibration only; real recordings belong to the later playtest.
import { seededRandom } from '../harness.mjs';
import { dummyPlugin } from './dummy_plugin.mjs';
import { eventsHash } from '../../../js/shared/v2/jobs/score_util.js';
const gaussian = rng => Math.sqrt(-2 * Math.log(1 - rng())) * Math.cos(2 * Math.PI * rng());
const rounded = x => Math.round(x * 1000) / 1000;
export function generateLogs(tables, {seed = 220061, humans = 300, bots = 50} = {}) {
  const rng = seededRandom(seed), floor = tables.jobs.validation.minReactionMs;
  function human(index) {
    const task = dummyPlugin.makeTask(index + 1, 'hoc_viec'), mu = 200 + rng() * 100, sigma = 20 + rng() * 25, tau = 50 + rng() * 100;
    let at = 0;
    const events = Array.from({length: 64}, (_, i) => {
      // Cue spacing follows the task target and stage, with multiplicative noise.
      if (i) at += rng() < .05 ? 30000 + rng() * 30000 : (3000 + ((i * 11 + task.target * 7) % 23) * 1000) * Math.exp(.25 * gaussian(rng));
      let reaction;
      do { reaction = mu + sigma * gaussian(rng) - tau * Math.log(1 - rng()); } while (reaction < floor + 5);
      return {atMs: rounded(at), reactionMs: rounded(reaction), value: task.target};
    });
    const scale = Math.max(1, dummyPlugin.minDurationS(task) * 1000 / events.at(-1).atMs);
    for (const e of events) e.atMs = rounded(e.atMs * scale);
    return {task, events, elapsedS: rounded(events.at(-1).atMs / 1000 + 1 + rng() * 7)};
  }
  const humanLogs = Array.from({length: humans}, (_, i) => human(i));
  const families = Object.fromEntries(['B1','B2','B3','B4','B5'].map(k => [k, []]));
  for (let i = 0; i < bots; i++) {
    for (const family of ['B1','B2','B3','B5']) {
      const row = human(1000 + i), start = row.events.at(-1).atMs;
      if (family === 'B1') {
        let at = 0;
        for (const e of row.events) { e.atMs = rounded(at); e.reactionMs = 260; at += 7500 + (rng() * 2 - 1) * 10; }
      }
      if (family === 'B2') for (const e of row.events) e.reactionMs = rounded(floor + 1 + rng() * 39);
      if (family === 'B3') for (const e of row.events) e.reactionMs = rounded(270 + gaussian(rng) * 6);
      if (family === 'B5') for (const e of row.events) e.atMs = rounded(e.atMs * 400000 / start);
      row.elapsedS = family === 'B5' ? 240 : rounded(row.events.at(-1).atMs / 1000 + 4);
      families[family].push(row);
    }
    const row = structuredClone(humanLogs[i % humanLogs.length]);
    families.B4.push({...row, rows: [0,1,2].map(j => ({accountId: `replay-${i}-${j}`, taskId: `task-${i}-${j}`, eventsHash: eventsHash(row.events)}))});
  }
  return {human: humanLogs, ...families};
}
export function snapshotLogs(tables) {
  const all = generateLogs(tables);
  return JSON.stringify(Object.fromEntries(Object.entries(all).map(([key, rows]) => [key, rows.slice(0, key === 'human' ? 40 : 10)])), null, 2) + '\n';
}
