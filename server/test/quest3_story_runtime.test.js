import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createDb } from '../src/db/db.js';
import { migrate } from '../src/db/migrate.js';
import { createQuest3Store } from '../src/game/quest3_store.js';
import { createQuest3Engine, loadQuest3Content } from '../src/game/quest3_engine.js';
import { createQuest3World } from '../src/game/quest3_world.js';
import { createQuest3Solo } from '../../js/quest3_solo.js';
import { createStoryPresence, storyIntent, storyTargets } from '../../js/shared/story3.js';
import { questNpcPublicPoints } from '../../js/quest_mapbridge.js';

const memory = () => { const data = new Map(); return { getItem: k => data.get(k) ?? null, setItem: (k, v) => data.set(k, v) }; };
const terminalOption = (definition, nodeId) => definition.nodes.find(n => n.id === nodeId).options[0].id;

test('R4: eighteen reviewed scenes use production world authority, durable dialogue/carry, replay and board fallback', async () => {
  const content = await loadQuest3Content(), db = await createDb({ driver: 'pglite', pgliteDir: 'memory' });
  await migrate(db);
  const account = (await db.one('INSERT INTO accounts DEFAULT VALUES RETURNING id')).id;
  let time = 1800000000000, reqId = 0, gameHour = 10;
  const ids = content.passport.landmarks?.map(x => x.id) ?? [];
  const needed = [...new Set(['station','museum',...content.npcs.npcs.map(n => n.landmarkId), ...content.main.quests.flatMap(q => q.steps.map(s => s.target?.landmarkId).filter(Boolean)), ...ids])];
  const points = needed.map((id, i) => ({ id, landmarkId: id, x: i * 40, z: 0, public: true, reachable: true }));
  const npcPoints = questNpcPublicPoints(content.npcs.npcs, Object.fromEntries(points.map(p => [p.id, p])));
  const s = { accountId: account, state: 'active', corrEpoch: 0, entity: { x: 0, z: 0 }, lastAcceptT: time };
  const world = createQuest3World({ content, points, now: () => time });
  const store = createQuest3Store(db);
  const options = { db, store, content, staging: true, config: { enabled: true, intentRate: 1000 }, now: () => time, resolveTarget: world.resolveTarget };
  let engine = createQuest3Engine(options);
  const context = () => ({ canPlay: true, age: 18, gameHour, position: { ...s.entity }, sessionId: 'story-runtime', questSupported: world.supportsQuest,
    perform: (intent, _tutorial, story) => world.perform(s, intent, story) });
  const position = target => target.npcId ? npcPoints[target.npcId] : points.find(p => p.id === target.landmarkId);
  function arrive(target, dwell = true) {
    const p = position(target); assert.ok(p, JSON.stringify(target));
    time += Math.ceil(Math.hypot(p.x - s.entity.x, p.z - s.entity.z) / 4 * 1000) + 100;
    s.entity = { x: p.x, z: p.z }; s.lastAcceptT = time; world.eventsForState(s);
    let events = [];
    if (dwell) { time += 1100; s.lastAcceptT = time; events = world.eventsForState(s); }
    if (target.npcId) gameHour = content.npcs.npcs.find(n => n.id === target.npcId).hours[0] + 1;
    return events;
  }
  async function command(kind, id, optionId) {
    const state = await engine.state(account, context());
    const intent = { kind, targetId: id, reqId: ++reqId, sessionRevision: state.revision, ...(optionId ? { optionId } : {}) };
    return { state: await engine.command(account, intent, context()), intent };
  }
  try {
    const production = createQuest3Engine({ ...options, staging: false });
    assert.equal((await production.catalog(account, context())).quests[0].id, 'story.1.1');
    await production.close();
    for (const q of content.main.quests.filter(q => /^story\.[1-6]\.[123]$/.test(q.id))) {
      arrive(q.giver);
      let { state } = await command('start', q.id);
      let p = state.progress.find(p => p.questId === q.id);
      assert.equal(p.choices.dialogueDefinition.version, 30);
      const beforeLegacy = state.revision;
      const legacyTalk = world.perform(s, { kind: 'talk', targetId: q.giver.npcId });
      assert.ok(legacyTalk);
      state = await engine.observe(account, legacyTalk, context());
      assert.equal(state.revision, beforeLegacy, 'legacy observed talk cannot bypass the dialogue tree');
      ({ state } = await command('talk', q.giver.npcId));
      assert.equal(state.revision, beforeLegacy, 'legacy NPC-targeted command cannot bypass the story tree');
      assert.equal(state.progress.find(p => p.questId === q.id).stepId, 'conversation');
      for (let safety = 0; p.status === 'active' && safety < 50; safety++) {
        const step = p.choices.definition.steps.find(s => s.id === p.stepId);
        const dialogue = p.choices.dialogue;
        const inDialogue = dialogue?.stepId === step.id && dialogue.nodeId;
        const arrivalEvents = arrive(inDialogue ? dialogue.target : step.target ?? q.giver);
        if (step.kind === 'deliver' && !inDialogue) {
          for (const arrivalEvent of arrivalEvents) await engine.observe(account, arrivalEvent, context());
          const arrived = (await engine.state(account, context())).progress.find(p => p.questId === q.id);
          assert.equal(arrived.stepId, step.id, 'automatic zone entry must not steal the explicit delivery via an alternative');
          assert.ok(arrived.choices.carried);
        }
        if (step.kind === 'wait') gameHour = 18;
        const kind = inDialogue ? 'choice' : step.kind;
        const optionId = inDialogue ? terminalOption(p.choices.dialogueDefinition, dialogue.nodeId) : kind === 'photo' ? 'read_board' : undefined;
        if (step.kind === 'collect' && !inDialogue) {
          s.entity.x += 50;
          await assert.rejects(command(kind, q.id), { code: 'not_eligible' });
          arrive(step.target, false);
          // Correction discards the prior dwell even if the pose returns nearby.
          s.corrEpoch++; world.eventsForState(s);
          await assert.rejects(command(kind, q.id), { code: 'not_eligible' });
          time += 1100; s.lastAcceptT = time; world.eventsForState(s);
        }
        if (kind === 'photo') await assert.rejects(command(kind, q.id), { code: 'not_eligible' });
        const result = await command(kind, q.id, optionId);
        const revision = result.state.revision;
        const replay = await engine.command(account, result.intent, context());
        assert.equal(replay.revision, revision);
        state = result.state; p = state.progress.find(p => p.questId === q.id);
        if (inDialogue && dialogue.nodeId === 'line0') {
          await engine.close(); engine = createQuest3Engine(options);
          const restored = (await engine.state(account, context())).progress.find(p => p.questId === q.id);
          assert.equal(restored.choices.dialogue.nodeId, p.choices.dialogue.nodeId);
        }
      }
      assert.equal(p.status, 'done', q.id);
      await command('claim', q.id);
    }
    const final = await engine.state(account, context());
    assert.equal(final.progress.filter(p => p.status === 'claimed').length, 18);
    assert.equal(final.onboarding.finished, true);
    assert.equal(final.entitlements.filter(e=>e.item_id.startsWith('starter_')).length, 4);
    assert.equal(content.main.quests[0].status, 'live');
    const counted = { ...structuredClone(content.main.quests[0]), id: 'runtime.counter', status: 'live', requires: {}, rewards: {} };
    delete counted.dialogueId;
    counted.steps = ['goto', 'photo', 'wait'].map(kind => ({ id: kind, kind, count: 3, text: { vi: 'Thực hiện ba lần', en: 'Perform three times' }, target: { landmarkId: 'station', radiusM: 4 } }));
    delete counted.steps[2].target;
    counted.steps[2].when = { hourRange: [17, 22] };
    const updatedContent = structuredClone(content); updatedContent.main.quests.push(counted); engine.reload(updatedContent);
    arrive(counted.giver); await command('start', counted.id);
    for (const step of counted.steps) {
      arrive(step.target ?? counted.giver);
      if (step.kind === 'wait') gameHour = 18; // The NPC is closed; public wait still works.
      for (let count = 1; count <= 3; count++) {
        const result = await command(step.kind, counted.id, step.kind === 'photo' ? 'read_board' : undefined);
        const p = result.state.progress.find(p => p.questId === counted.id);
        assert.equal(p.counters[step.id], count, `${step.kind} partial count must be durable`);
        assert.equal(p.eventIds.length, counted.steps.indexOf(step) * 3 + count);
        if (count === 2) {
          await engine.close(); engine = createQuest3Engine(options);
          const restored = (await engine.state(account, context())).progress.find(p => p.questId === counted.id);
          assert.equal(restored.counters[step.id], 2);
          assert.deepEqual(restored.eventIds, p.eventIds);
        }
      }
    }
    assert.equal((await engine.state(account, context())).progress.find(p => p.questId === counted.id).status, 'done');
    const handoff = { ...counted, id: 'runtime.legacy_handoff', steps: [
      { id: 'talk', kind: 'talk', text: { vi: 'Nhận vật', en: 'Receive item' }, target: { ...counted.giver, radiusM: 4 } },
      { id: 'deliver', kind: 'deliver', text: { vi: 'Giao vật', en: 'Deliver item' }, target: { landmarkId: 'museum', radiusM: 4 } },
    ] };
    updatedContent.main.quests.push(handoff); engine.reload(updatedContent);
    arrive(handoff.giver); await command('start', handoff.id);
    const legacyTalk = world.perform(s, { kind: 'talk', targetId: handoff.giver.npcId });
    assert.ok(legacyTalk);
    let legacyState = await engine.observe(account, legacyTalk, context());
    let legacyProgress = legacyState.progress.find(p => p.questId === handoff.id);
    assert.equal(legacyProgress.stepId, 'deliver');
    assert.deepEqual(legacyProgress.choices.carried.from, { npcId: handoff.giver.npcId });
    await engine.close(); engine = createQuest3Engine(options);
    arrive(handoff.steps[1].target);
    legacyState = (await command('deliver', handoff.id)).state;
    legacyProgress = legacyState.progress.find(p => p.questId === handoff.id);
    assert.equal(legacyProgress.status, 'done');
    assert.equal(legacyProgress.choices.carried, null);
  } finally { await engine.close(); await db.close(); }
});

test('R4 alternatives honor conditional branches, explicit same-kind targets, graph handoff and pinned targets', async () => {
  const content = await loadQuest3Content();
  const q = { ...structuredClone(content.main.quests[0]), status: 'live', id: 'runtime.branches' };
  delete q.dialogueId;
  const text = { vi: 'Thử nhánh', en: 'Try branch' };
  const station = { landmarkId: 'station', radiusM: 4 }, museum = { landmarkId: 'museum', radiusM: 4 };
  q.steps = [{ id: 'first', kind: 'goto', text, target: station, anyOf: [
    { id: 'museum_day', kind: 'goto', text, target: museum, when: { hourRange: [8, 17] } },
    { id: 'museum_night', kind: 'photo', text, target: museum, when: { hourRange: [17, 22] } },
  ] }];
  const p = { questId: q.id, status: 'active', version: q.version, stepId: 'first', choices: {}, counters: {}, eventIds: [] };
  const ctx = { state: { age: 18 }, now: { gameHour: 10 }, serverAt: 1000 };
  assert.equal(storyIntent(q, p, { kind: 'goto', optionId: 'branch.museum_day' }, [], ctx).target.landmarkId, 'museum');
  assert.equal(storyIntent(q, p, { kind: 'goto', optionId: 'branch.forged' }, [], ctx), null);
  assert.equal(storyIntent(q, p, { kind: 'goto', optionId: 'branch.museum_day' }, [], { ...ctx, now: { gameHour: 19 } }), null);
  assert.equal(storyIntent(q, p, { kind: 'photo', optionId: 'branch.museum_night.read_board' }, [], ctx), null);
  const photo = storyIntent(q, p, { kind: 'photo', optionId: 'branch.museum_night.read_board' }, [], { ...ctx, now: { gameHour: 19 } });
  assert.equal(photo.photoFallback, true); assert.equal(photo.target.landmarkId, 'museum');
  const handoff = { ...q, steps: [{ id: 'first', kind: 'talk', text, nextStepId: 'delivery' }, { id: 'unused', kind: 'goto', text, target: station }, { id: 'delivery', kind: 'deliver', text, target: museum }] };
  const talk = storyIntent(handoff, p, { kind: 'talk' }, [], ctx);
  assert.deepEqual(talk.target, q.giver); assert.deepEqual(talk.choices.carried.from, q.giver); assert.equal(talk.choices.carried.id, `${q.id}:delivery`);
  const pinned = structuredClone(q), revised = structuredClone(q); revised.steps[0].target.radiusM = 25;
  let time = 0;
  const presence = createStoryPresence({ resolveTarget: () => ({ x: 0, z: 0 }), now: () => time });
  const targets = storyTargets([revised, pinned]);
  presence.sample({ x: 0, z: 0 }, targets); time += 1100; presence.sample({ x: 0, z: 0 }, targets);
  assert.equal(presence.verify({ x: 0, z: 0 }, pinned.steps[0].target, true), true);
  const multiCollect = { ...q, steps: [{ id: 'first', kind: 'collect', count: 2, text, target: station }] };
  assert.equal(storyIntent(multiCollect, p, { kind: 'collect' }, [], ctx), null);
});

test('R4 solo persists eighteen scenes and pinned branching, rejects forged range, permits only explicit wait skip', async () => {
  const content = await loadQuest3Content(), storage = memory();
  let time = 1800000000000, pos = { x: 0, z: 0 };
  const targets = new Map();
  for (const q of content.main.quests) for (const target of [q.giver, ...q.steps.flatMap(s => [s.target, ...(s.anyOf ?? []).map(b => b.target)])].filter(Boolean)) {
    const id = target.npcId ?? target.landmarkId; if (!targets.has(id)) targets.set(id, { x: targets.size * 30, z: 0 });
  }
  const resolveTarget = target => targets.get(target?.npcId ?? target?.landmarkId);
  const presence = createStoryPresence({ resolveTarget, now: () => time });
  let solo = createQuest3Solo({ storage, now: () => time });
  const context = { gameHour: 10, dialogues: content.dialogues.dialogues, presence, resolveTarget, npcOpen: () => true };
  function arrive(target) {
    const point = resolveTarget(target); time += Math.hypot(point.x - pos.x, point.z - pos.z) / 4 * 1000 + 2000; pos = { ...point };
    presence.sample(pos, [target]); time += 1100; presence.sample(pos, [target]); context.position = pos;
  }
  for (const raw of content.main.quests.filter(q => /^story\.[1-6]\.[123]$/.test(q.id))) {
    const q = { ...raw, status: 'live' };
    assert.equal(solo.startQuest(q, context).ok, true, q.id);
    let p = Object.values(solo.state.quests).find(p => p.questId === q.id);
    for (let safety = 0; p.status === 'active' && safety < 50; safety++) {
      const step = p.choices.definition.steps.find(s => s.id === p.stepId), d = p.choices.dialogue;
      const inDialogue = d?.stepId === step.id && d.nodeId;
      const target = inDialogue ? d.target : step.target ?? q.giver;
      arrive(target);
      const kind = inDialogue ? 'choice' : step.kind;
      const optionId = inDialogue ? terminalOption(p.choices.dialogueDefinition, d.nodeId) : kind === 'photo' ? 'read_board' : undefined;
      if (kind === 'wait') {
        context.gameHour = 3;
        assert.equal(solo.performStory(q, { kind }, context).ok, false);
        context.gameHour = 18;
      }
      if (kind === 'collect') {
        assert.equal(solo.performStory(q, { kind }, { ...context, position: { x: pos.x + 100, z: 0 } }).ok, false);
      }
      const result = solo.performStory(q, { kind, optionId }, context);
      assert.equal(result.ok, true, `${q.id}:${step.id}:${d?.nodeId}:${result.reason}`);
      assert.deepEqual(solo.state.storyPosition, pos);
      const saved = solo.exportSave(); solo = createQuest3Solo({ storage, now: () => time });
      assert.equal(solo.exportSave(), saved);
      assert.deepEqual(solo.state.storyPosition, pos);
      p = Object.values(solo.state.quests).find(p => p.questId === q.id);
    }
    assert.equal(p.status, 'done', q.id);
    assert.equal(solo.claimQuest(q).ok, true);
    assert.equal(solo.claimQuest(q).ok, false);
  }
  assert.equal(Object.values(solo.state.quests).filter(p => p.status === 'claimed').length, 18);
});

test('R4 generic collect→deliver, no-dialogue handoff, explicit choice and untargeted skippable wait survive reload', async () => {
  const content = await loadQuest3Content(), storage = memory();
  let time = 1800000000000, position = { x: 0, z: 0 };
  const resolveTarget = target => target?.landmarkId === 'museum' ? { x: 80, z: 0 } : { x: 0, z: 0 };
  const presence = createStoryPresence({ resolveTarget, now: () => time });
  let solo = createQuest3Solo({ storage, now: () => time });
  const context = { position, presence, resolveTarget, npcOpen: () => true, gameHour: 3, dialogues: content.dialogues.dialogues };
  const base = { ...structuredClone(content.main.quests[0]), id: 'runtime.generic', status: 'live', dialogueId: undefined };
  delete base.dialogueId;
  const localized = { vi: 'Thử thao tác', en: 'Try interaction' };
  const target = { landmarkId: 'station', radiusM: 4 }, destination = { landmarkId: 'museum', radiusM: 4 };
  base.steps = [{ id: 'pickup', kind: 'collect', text: localized, target }, { id: 'delivery', kind: 'deliver', text: localized, target: destination },
    { id: 'time', kind: 'wait', text: localized, when: { hourRange: [17, 22] }, skippable: true }];
  assert.equal(solo.startQuest(base, context).ok, true);
  presence.sample(position, [target]); time += 1001; presence.sample(position, [target]);
  assert.equal(solo.performStory(base, { kind: 'collect' }, context).ok, true);
  solo = createQuest3Solo({ storage, now: () => time });
  const carried = Object.values(solo.state.quests)[0].choices.carried;
  assert.equal(carried.questId, base.id); assert.deepEqual(carried.from, target);
  position = { x: 80, z: 0 }; context.position = position; time += 21000;
  presence.sample(position, [destination]); time += 1001; presence.sample(position, [destination]);
  assert.equal(solo.performStory(base, { kind: 'deliver' }, context).ok, true);
  assert.equal(Object.values(solo.state.quests)[0].choices.carried, null);
  assert.equal(solo.performStory(base, { kind: 'deliver' }, context).ok, false);
  position = { x: 0, z: 0 }; context.position = position;
  presence.sample(position, [base.giver]); time += 1001; presence.sample(position, [base.giver]);
  context.npcOpen = () => false;
  assert.equal(solo.performStory(base, { kind: 'wait' }, context).ok, false);
  assert.equal(solo.performStory(base, { kind: 'wait', optionId: 'skip_wait' }, context).ok, true);
  assert.equal(Object.values(solo.state.quests)[0].choices.lastAction.skippedWait, true);
  context.npcOpen = () => true;

  const handoff = { ...base, id: 'runtime.handoff', steps: [{ id: 'talk', kind: 'talk', text: localized, target: { npcId: 'man_ga', radiusM: 4 } }, { id: 'delivery', kind: 'deliver', text: localized, target: destination }] };
  assert.equal(solo.startQuest(handoff, context).ok, true);
  assert.equal(solo.performStory(handoff, { kind: 'talk' }, context).ok, true);
  assert.equal(Object.values(solo.state.quests).find(p => p.questId === handoff.id).choices.carried.questId, handoff.id);

  const choice = { ...base, id: 'runtime.choice', dialogueId: 'dialogue.1_1', steps: [{ id: 'choose', kind: 'choice', text: localized, target: { npcId: 'man_ga', radiusM: 4 } }] };
  assert.equal(solo.startQuest(choice, context).ok, true);
  assert.equal(solo.performStory(choice, { kind: 'choice' }, context).ok, true);
  assert.equal(solo.performStory(choice, { kind: 'choice', optionId: 'forged_reward' }, context).ok, false);
  let p = Object.values(solo.state.quests).find(p => p.questId === choice.id);
  for (let i = 0; p.status === 'active' && i < 20; i++) {
    const optionId = terminalOption(p.choices.dialogueDefinition, p.choices.dialogue.nodeId);
    assert.equal(solo.performStory(choice, { kind: 'choice', optionId }, context).ok, true);
    solo = createQuest3Solo({ storage, now: () => time }); p = Object.values(solo.state.quests).find(p => p.questId === choice.id);
  }
  assert.equal(p.status, 'done'); assert.equal(solo.state.wallet, 150000);
});
