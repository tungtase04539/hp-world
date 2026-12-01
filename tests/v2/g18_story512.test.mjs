import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import { eligible, chooseDialogue, dialogueNodeAllowed } from '../../js/shared/quest3.js';
import { STORY2_FLAG_PAIRS } from '../../js/shared/story2.js';
import { pinStoryDialogues } from '../../js/shared/story3.js';

export function story512Probe() {
  const read = name => JSON.parse(fs.readFileSync(new URL(`../../content/dot3q/${name}.json`, import.meta.url), 'utf8'));
  const quests = read('main').quests, allDialogues = read('dialogues').dialogues;
  const dialogues = Object.values(Object.assign({}, ...quests.map(q => pinStoryDialogues(q, allDialogues))));
  assert.equal(quests.length, 18);
  assert.equal(STORY2_FLAG_PAIRS.length, 9);
  return Array.from({ length: 2 ** STORY2_FLAG_PAIRS.length }, (_, bits) => {
    const flags = Object.fromEntries(STORY2_FLAG_PAIRS.flatMap((pair, i) => pair.map((id, j) => [id, j === ((bits >> i) & 1)])));
    const observations = [0, 7, 12, 18, 23].map(gameHour => {
      const now = { gameHour, utcMs: 1793880000000 };
      const state = { flags, age: 18, doneQuests: quests.map(q => q.id) };
      return { eligible: quests.map(q => eligible(q, { ...state, doneQuests: state.doneQuests.filter(id => id !== q.id) }, now)),
        dialogues: dialogues.map(d => d.nodes.map(n => [dialogueNodeAllowed(n, state, now),
          ...(n.options ?? []).map(o => chooseDialogue(d, n.id, o.id, { state, now }))])) };
    });
    return createHash('sha256').update(JSON.stringify(observations)).digest('hex');
  });
}

if (!process.env.G18_CAPTURE) test('GUARD: all 512 old story flag states preserve their base digest', () => {
  assert.deepEqual(story512Probe(), JSON.parse(fs.readFileSync(new URL('./g18/story512_base.json', import.meta.url), 'utf8')));
});
