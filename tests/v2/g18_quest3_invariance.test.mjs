import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { validateQuest, eligible, advance, chooseDialogue, dialogueNodeAllowed } from '../../js/shared/quest3.js';
import { JOB_IDS, FEATURE_FLAGS } from '../../js/shared/quest3_catalog.js';

export function legacyContent() {
  const dir = new URL('../../content/dot3q/', import.meta.url);
  return Object.fromEntries(fs.readdirSync(dir).filter(f => f.endsWith('.json')).sort()
    .map(f => [f, JSON.parse(fs.readFileSync(new URL(f, dir), 'utf8'))]));
}
export function legacyGrid(quests) {
  return [0, 1, 2].flatMap(mode => [0, 6, 12, 18, 23].flatMap(gameHour => [12, 16, 18].map(age => ({
    state: { age, doneQuests: mode ? quests.map(q => q.id) : [],
      jobLevels: Object.fromEntries(JOB_IDS.map(id => [id, mode === 0 ? 0 : mode === 1 ? 4 : 10])),
      features: Object.fromEntries(FEATURE_FLAGS.map(id => [id, mode === 2])), flags: {} },
    now: { gameHour, utcMs: 1793880000000 },
  }))));
}
export function legacyProbe() {
  const files = legacyContent(), quests = Object.values(files).flatMap(f => f.quests ?? []);
  const grid = legacyGrid(quests);
  return Object.fromEntries(Object.entries(files).map(([file, data]) => [file, {
    quests: (data.quests ?? []).map(q => {
      const contexts = grid.map(ctx => ({ ...ctx, state: { ...ctx.state, doneQuests: ctx.state.doneQuests.filter(id => id !== q.id) } }));
      const context = contexts.find(ctx => eligible(q, ctx.state, ctx.now)) ?? contexts[0];
      return { id: q.id, validation: validateQuest(q), eligible: contexts.map(ctx => eligible(q, ctx.state, ctx.now)),
        alreadyDone: grid.map(ctx => eligible(q, ctx.state, ctx.now)),
        advance: q.steps.map((s, i) => {
          const p = { questId: q.id, version: q.version, status: 'active', stepId: s.id, counters: {}, choices: {}, eventIds: [] };
          return { step: s.id, branches: (s.anyOf ?? [s]).map((b, j) => {
            const event = { kind: b.kind, target: b.target, eventId: `probe.${i}.${j}`, serverAt: 1000 };
            const matching = advance(q, p, event, context);
            return { matching, nonmatching: advance(q, p, { ...event, kind: 'no_match' }, context),
              replay: advance(q, matching.progress, event, context) };
          }) };
        }) };
    }),
    dialogues: (data.dialogues ?? []).map(d => ({ id: d.id, nodes: d.nodes.map(n => ({ id: n.id,
      allowed: grid.map(ctx => dialogueNodeAllowed(n, ctx.state, ctx.now)),
      choices: (n.options ?? []).map(o => ({ id: o.id, results: grid.map(ctx => chooseDialogue(d, n.id, o.id, ctx)) })),
      invalid: chooseDialogue(d, n.id, 'probe_missing', grid[0]),
    })) })),
  }]));
}

if (!process.env.G18_CAPTURE) test('GUARD: all legacy quest3 observations equal the untouched base', () => {
  assert.deepEqual(legacyProbe(), JSON.parse(fs.readFileSync(new URL('./g18/quest3_base.json', import.meta.url), 'utf8')));
});
