import { freezeData } from '../econ.js';
import { npcId, fromInterimNpc } from '../npc.js';
import { NPC_IDS } from '../../quest3_catalog.js';
import { chapterQuestId, sideQuestId, taskQuestId, dialogueId, storyId, jobId, assertInjectiveIds } from './ids.js';
import { chapterDefinition, musicNightFact } from './chapter_facts.js';
import { landmarkId } from './places.js';

const copy = value => structuredClone(value);
const nextText = () => ({ vi: 'Tiếp', en: 'Continue' });
// Match the existing main-story target radius and story presence checks.
const TARGET_RADIUS_M = 4;
const and = (a, b) => a && b ? { all: [a, b] } : a ?? b;
function profile(tables, id) {
  const row = tables?.npc_index?.rows?.find(row => row.interimId === id || row.id === id);
  if (row) return row;
  const source = tables?.npcs?.find(row => row.id === id);
  return source ? fromInterimNpc(source) : null;
}
export const talkTargets = Object.freeze((tables, interim) => {
  const row = profile(tables, interim);
  const ids = [...new Set((row?.legacyRefs ?? []).filter(ref => ref.kind === 'npc' && NPC_IDS.includes(ref.id)).map(ref => ref.id))];
  if (ids.length) return freezeData(ids);
  const canonical = npcId(interim);
  if (typeof canonical !== 'string') throw new TypeError('invalid_story_npc');
  return freezeData([canonical]);
});

// FNV-1a over UTF-8 bytes of JSON, independent of host encoding.
export const contentVersion = Object.freeze(value => {
  const { version: ignored, ...body } = value;
  let hash = 2166136261;
  const byte = n => { hash = Math.imul(hash ^ n, 16777619) >>> 0; };
  for (const char of JSON.stringify(body)) {
    const n = char.codePointAt(0);
    if (n < 128) byte(n);
    else if (n < 2048) { byte(192 | n >> 6); byte(128 | n & 63); }
    else if (n < 65536) { byte(224 | n >> 12); byte(128 | n >> 6 & 63); byte(128 | n & 63); }
    else { byte(240 | n >> 18); byte(128 | n >> 12 & 63); byte(128 | n >> 6 & 63); byte(128 | n & 63); }
  }
  return 1 + hash % 999999;
});

function flatten(beats, path = '', when) {
  return beats.flatMap((beat, index) => {
    const key = `${path}${index + 1}`;
    if (beat.type === 'if') return [
      ...flatten(beat.then, `${key}.then.`, and(when, { localFlag: storyId(beat.flag) })),
      ...flatten(beat.else ?? [], `${key}.else.`, and(when, { not: { localFlag: storyId(beat.flag) } })),
    ];
    if (beat.type === 'by_origin') return Object.entries(beat.variants).flatMap(([origin, list]) =>
      flatten(list, `${key}.${origin}.`, and(when, { v2Origin: storyId(origin) })));
    if (!['line', 'note', 'choice', 'step'].includes(beat.type)) throw new TypeError('unknown_story_beat');
    return [{ ...beat, key, ...(when ? { when } : {}) }];
  });
}
function makeDialogue(tokens, scene, id, tables, effects) {
  const nodes = [];
  const speaker = interim => interim ? {
    speakerId: talkTargets(tables, interim)[0],
    speakerName: copy(profile(tables, interim)?.name ?? { vi: interim, en: interim }),
  } : { speakerName: { vi: 'Lời kể', en: 'Narration' } };
  const lineNode = (line, when, next) => {
    const id = storyId(line.id);
    const node = { id, ...speaker(line.speaker), text: { vi: line.vi, en: line.en },
      options: [{ id: storyId(`${id}.next`), text: nextText(), ...(next ? { next } : {}) }], ...(when ? { when: copy(when) } : {}) };
    nodes.unshift(node);
    return id;
  };
  let next = null;
  for (const token of [...tokens].reverse()) {
    if (token.type === 'line') next = lineNode(token.line, token.when, next);
    else if (token.type === 'note') next = lineNode({ id: `${scene.id}.note.${token.key}`, ...token.text }, token.when, next);
    else if (token.type === 'choice') {
      const options = [];
      for (const option of [...token.options].reverse()) {
        const id = storyId(option.id), flag = (option.effects ?? []).find(effect => effect.kind === 'flag');
        const to = option.reply ? lineNode(option.reply, token.when, next) : next;
        options.unshift({ id, text: copy(option.text), ...(to ? { next: to } : {}),
          ...(flag ? { effect: { type: 'setLocalFlag', value: storyId(flag.id) } } : {}) });
        if (option.effects?.length) effects[id] = copy(option.effects);
      }
      next = storyId(token.id);
      nodes.unshift({ id: next, ...speaker(null), text: { vi: 'Bạn chọn thế nào?', en: 'What will you choose?' },
        options, ...(token.when ? { when: copy(token.when) } : {}) });
    } else throw new TypeError('action_in_dialogue');
  }
  // An unconditional entry lets quest3 skip any hidden opening lines safely.
  const entry = storyId(`${id}.entry`);
  nodes.unshift({ id: entry, ...speaker(null), text: copy(scene.title),
    options: [{ id: storyId(`${entry}.next`), text: nextText(), ...(next ? { next } : {}) }] });
  const dialogue = { id, entry, nodes };
  return { ...dialogue, version: contentVersion(dialogue) };
}
function destination(near, id) {
  const landmark = landmarkId(near);
  return landmark ? { landmarkId: landmark, radiusM: TARGET_RADIUS_M } : { serviceId: storyId(`v2.unmapped.${id}`), radiusM: TARGET_RADIUS_M };
}
function action(source, scene, id, tables) {
  const near = source.near ?? scene.place?.near;
  const label = {
    go: ['Đi tới', 'Go to'], talk: ['Trò chuyện', 'Talk'], eat: ['Ăn một bữa', 'Have a meal'],
    photo: ['Chụp ảnh theo đề bài', 'Take the requested photo'], job: ['Hoàn thành ca việc', 'Finish a shift'],
    group: ['Hoàn thành ca phối hợp', 'Finish a group shift'], rent: ['Nhận chỗ ở', 'Take a room'],
    buy: ['Mua vật dụng', 'Buy the item'], so: ['Xác nhận mục Sổ', 'Confirm a notebook entry'],
    fish: ['Câu cá', 'Catch a fish'], ride: ['Đi một chuyến', 'Complete a ride'], gift: ['Tặng quà', 'Give a gift'],
    event: ['Giúp việc phố', 'Help at the street event'], wait: ['Chờ', 'Wait'],
  }[source.kind];
  if (!label) throw new TypeError('unknown_story_step');
  const step = { id, kind: source.kind, text: { vi: label[0], en: label[1] } };
  if (source.count !== undefined) step.count = source.count;
  if (['go', 'eat', 'photo'].includes(source.kind)) {
    step.kind = { go: 'goto', eat: 'consume', photo: 'photo' }[source.kind];
    step.target = destination(near, id);
    if (near) step.text = { vi: `${label[0]}: ${near}`, en: `${label[1]}: ${near}` };
    // A landmark/board acknowledgement does not prove the authored photo task.
    if (source.kind === 'photo') {
      step.when = { v2Gate: 'g18.evidence.photo' };
      if (source.subject) step.hint = copy(source.subject);
    }
  } else if (source.kind === 'talk') {
    const targets = talkTargets(tables, source.npc);
    if (targets.length === 1) step.target = { npcId: targets[0], radiusM: TARGET_RADIUS_M };
    else step.anyOf = targets.map((npc, index) => ({ id: storyId(`${id}.npc${index + 1}`), kind: 'talk', text: copy(step.text), target: { npcId: npc, radiusM: TARGET_RADIUS_M } }));
  } else if (source.kind === 'job' || source.kind === 'group') {
    const job = jobId(source.job);
    if (!source.anyJob && !job) throw new TypeError('unmapped_story_job');
    step.kind = 'job';
    step.fact = { ...(source.anyJob ? { anyJob: true } : { jobIds: [job] }),
      ...(source.rank ? { rank: source.rank } : {}), ...(source.players !== undefined ? { players: source.players } : {}) };
  } else if (source.kind === 'rent' || source.kind === 'buy') {
    step.kind = source.kind === 'rent' ? 'own' : 'buy';
    step.fact = { what: source.what };
  } else if (source.kind === 'so') {
    step.kind = 'v2_bus'; step.fact = { bus: 'v2.so.confirmed', category: source.category };
  } else if (scene.id === 'ch6.s05' && source.kind === 'event' && source.event === musicNightFact.event) {
    step.kind = 'v2_bus'; step.fact = musicNightFact;
  } else if (['fish', 'ride', 'gift', 'event'].includes(source.kind)) {
    step.kind = 'v2_bus'; step.fact = { bus: 'none', from: source.kind };
  }
  return step;
}
function sceneQuest(scene, tables, { id, kind, giver, requires, scope, source, rewardEffects = [], pay }) {
  const tokens = flatten(scene.beats), steps = [], dialogues = [], effects = {};
  let pending = [], actionNumber = 0;
  const flush = explicit => {
    const number = dialogues.length + 1;
    const dId = dialogueId(`${scene.id}${number === 1 ? '' : `.part${number}`}`);
    const dialogue = makeDialogue(pending, scene, dId, tables, effects);
    dialogues.push(dialogue); pending = [];
    const step = explicit ?? { id: storyId(`${scene.id}.read${number}`), kind: 'choice', text: copy(scene.title) };
    step.dialogueId = dId;
    for (const branch of step.anyOf ?? []) branch.dialogueId = dId;
    steps.push(step);
  };
  for (const token of tokens) {
    if (token.type !== 'step') { pending.push(token); continue; }
    const step = action(token.step, scene, storyId(`${scene.id}.step${++actionNumber}`), tables);
    if (token.when) step.when = and(step.when, token.when);
    if (step.kind === 'talk') flush(step);
    else { if (pending.length) flush(); steps.push(step); }
  }
  if (pending.length || !steps.length) flush();
  if (rewardEffects.length) {
    // Side rewards attach to an explicit final acknowledgement, never a
    // skipped branch. Adapters settle these effects only with the final claim.
    const token = { type: 'note', key: 'reward', text: { vi: 'Câu chuyện đã khép lại.', en: 'The story is complete.' } };
    pending = [token]; flush();
    const last = dialogues.at(-1).nodes.at(-1).options[0];
    effects[last.id] = copy(rewardEffects);
  }
  const quest = { id, kind, status: 'live', phase: 'personal', title: copy(scene.title), summary: copy(scene.title),
    giver: { npcId: talkTargets(tables, giver)[0] }, requires, repeat: { mode: kind === 'daily' ? 'daily' : 'once' },
    steps, rewards: {}, v2: { source, ...scope, effects, ...(pay ? { pay } : {}) } };
  const definition = source === 'G13b' ? chapterDefinition(quest) : quest;
  return { quests: [{ ...definition, version: contentVersion(definition) }], dialogues };
}
function finish(parts) {
  const result = { quests: parts.flatMap(part => part.quests), dialogues: parts.flatMap(part => part.dialogues) };
  assertInjectiveIds([
    ...result.quests.flatMap(q => [q.id, ...q.steps.flatMap(s => [s.id, ...(s.anyOf ?? []).map(b => b.id)])]),
    ...result.dialogues.flatMap(d => [d.id, ...d.nodes.flatMap(n => [n.id, ...n.options.map(o => o.id)])]),
  ]);
  return freezeData(result);
}
export const convertChapter = Object.freeze((chapter, tables) => {
  if (chapter?.format !== 'hp.v2.interim.story/1') throw new TypeError('invalid_interim_chapter');
  return finish(chapter.scenes.map((scene, index) => sceneQuest(scene, tables, {
    id: chapterQuestId(scene.id), kind: 'main', giver: scene.cast[0], source: 'G13b', scope: { chapter: storyId(chapter.id) },
    requires: index ? { questDone: chapterQuestId(chapter.scenes[index - 1].id) }
      : chapter.origin ? { all: [{ v2Gate: storyId(chapter.id) }, { v2Origin: storyId(chapter.origin) }] } : { v2Gate: storyId(chapter.id) },
  })));
});
export const convertSide = Object.freeze((side, tables) => {
  if (side?.format !== 'hp.v2.interim.side/1') throw new TypeError('invalid_interim_side');
  return finish(side.scenes.map((scene, index) => sceneQuest(scene, tables, {
    id: sideQuestId(scene.id), kind: 'side', giver: side.owner, source: 'G13c', scope: { side: storyId(side.id) },
    requires: index ? { questDone: sideQuestId(side.scenes[index - 1].id) } : { v2Gate: storyId(side.id) },
    rewardEffects: index === side.scenes.length - 1 ? side.reward?.effects ?? [] : [],
  })));
});
export const convertTasks = Object.freeze((file, tables) => {
  if (file?.format !== 'hp.v2.interim.tasks/1') throw new TypeError('invalid_interim_tasks');
  return finish(file.templates.map(task => {
    const lines = phase => (task.lines[phase] ?? []).map(line => ({ type: 'line', line }));
    const beats = [...lines('offer')];
    task.steps.forEach((step, index) => { beats.push({ type: 'step', step }); if (index === 0) beats.push(...lines('progress')); });
    beats.push(...lines('done'));
    const job = jobId(task.steps.find(step => step.kind === 'job' || step.kind === 'group')?.job);
    return sceneQuest({ ...task, beats }, tables, { id: taskQuestId(task.id), kind: 'daily', giver: task.giver,
      source: 'G13c', scope: { task: storyId(task.id) }, requires: { hourRange: [task.hours.from, task.hours.to] },
      pay: { payMinutes: task.payMinutes, rel: task.rel, giver: task.giver, ...(job ? { jobId: job } : {}) } });
  }));
});
