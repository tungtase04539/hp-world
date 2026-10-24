import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { chooseDialogue, validateQuest } from '../js/shared/quest3.js';

const read = name => JSON.parse(fs.readFileSync(new URL(`../content/dot3q/${name}.json`, import.meta.url), 'utf8'));
const quests = read('main').quests.filter(q => /^story\.[123]\.[123]$/.test(q.id));
const dialogues = read('dialogues').dialogues;

test('story: nine reviewed scenes retain the persisted event contract', () => {
  const npcs = ['man_ga', 'nghiem_buu', 'thao_hoa', 'loc_ho', 'truc_so', 'truc_so', 'truc_so', 'loc_ho', 'man_ga'];
  const kinds = ['collect', 'photo', 'deliver', 'photo', 'collect', 'deliver', 'collect', 'photo', 'goto'];
  const landmarks = ['station', 'postoffice', 'quanhoa', 'lake', 'market', 'museum', 'dennghe', 'opera', 'opera'];
  assert.equal(quests.length, 9);
  quests.forEach((q, i) => {
    assert.equal(q.status, 'reviewed');
    assert.equal(q.version, i===0||i===7?4:3); // D4 adds desk notes, bounded waits and physical comparison errands.
    assert.deepEqual(validateQuest(q).errors, []);
    assert.equal(q.giver.npcId, npcs[i]);
    assert.equal(q.dialogueId, `dialogue.${Math.floor(i / 3) + 1}_${i % 3 + 1}`);
    assert.deepEqual(q.steps.filter(s=>!s.id.startsWith('d4_')).map(s => s.id), i === 7 ? ['opening', 'evening', 'search', 'closing'] : ['opening', 'search', 'closing']);
    assert.equal(q.steps.filter(s=>s.id.startsWith('d4_')).length,i<5?1:0);
    const search = q.steps.find(s => s.id === 'search');
    assert.equal(search.kind, kinds[i]);
    assert.deepEqual(search.target, { landmarkId: landmarks[i], radiusM: 25 });
    for (const s of [q.steps[0], q.steps.at(-1)]) {
      assert.equal(s.kind, 'talk');
      assert.deepEqual(s.target, { npcId: npcs[i], radiusM: 4 });
    }
    assert.deepEqual(q.rewards, {});
  });
});

test('story: every branch runs through the dialogue reducer without granting rewards', () => {
  for (const q of quests) {
    const d = dialogues.find(d => d.id === q.dialogueId);
    const nodes = new Map(d.nodes.map(n => [n.id, n]));
    const seen = new Set();
    function walk(id, ancestors = new Set()) {
      assert.ok(!ancestors.has(id), `${d.id}: cycle at ${id}`);
      seen.add(id);
      const n = nodes.get(id);
      assert.ok(n);
      for (const text of [n.text, ...n.options.map(o => o.text)]) {
        for (const lang of ['vi', 'en']) {
          assert.ok(text[lang]?.trim());
          assert.ok(text[lang].length <= 120, `${d.id}/${id}/${lang}: mobile line too long`);
        }
      }
      for (const o of n.options) {
        const result = chooseDialogue(d, id, o.id);
        assert.ok(result, `${d.id}/${id}/${o.id}`);
        assert.equal(result.effect, null);
        if (result.next) walk(result.next, new Set([...ancestors, id]));
      }
    }
    walk(d.entry);
    assert.equal(seen.size, nodes.size);
    for (const id of ['start', 'reveal']) {
      const opts = nodes.get(id).options.slice(0, 2);
      assert.notEqual(opts[0].next, opts[1].next);
      for (const lang of ['vi', 'en']) assert.notEqual(nodes.get(opts[0].next).text[lang], nodes.get(opts[1].next).text[lang]);
    }
    assert.notEqual(nodes.get('start').text.vi, q.summary.vi);
    assert.ok(nodes.get('start').options.some(o => o.next === 'midway'));
    assert.ok(nodes.get('midway').options.some(o => !o.next));
  }
});

test('story: a full opening and return has eighteen turns for every perspective pair', () => {
  for (const q of quests) {
    const d = dialogues.find(d => d.id === q.dialogueId);
    function play(choices) {
      let id = d.entry, turns = 0;
      for (const choice of choices) {
        turns += 2; // one NPC line followed by one player line
        id = chooseDialogue(d, id, choice)?.next;
      }
      assert.equal(id, null);
      return turns;
    }
    for (const first of [['ask_object', 'compare'], ['ask_person', 'listen']]) {
      const opening = play([...first, 'take_task', 'leave']);
      for (const second of [['perspective_a', 'reflect_a'], ['perspective_b', 'reflect_b'], ...(q.id === 'story.3.3' ? [['write_pages', 'reflect_c']] : [])]) {
        assert.equal(opening + play(['report', ...second, 'carry_on', 'thanks']), 18);
      }
    }
  }
});

test('story: five original characters have bilingual biographies and three final writing choices', () => {
  for (const id of new Set(quests.map(q => q.giver.npcId))) {
    const npc = read('npcs').npcs.find(n => n.id === id);
    assert.ok(Number.isInteger(npc.age) && npc.age >= 18);
    assert.ok(npc.bio.vi && npc.bio.en);
  }
  const final = dialogues.find(d => d.id === 'dialogue.3_3').nodes.find(n => n.id === 'reveal');
  assert.equal(final.options.length, 3);
  for (const o of final.options) {
    assert.match(o.text.vi, /^Ghi: /);
    assert.match(o.text.en, /^Write: /);
  }
});
