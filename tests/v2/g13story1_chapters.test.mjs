await import('../net/register.mjs');
const {test} = await import('node:test');
const {registerHooks} = await import('node:module');
const {default: assert} = await import('node:assert/strict');
const {readFileSync} = await import('node:fs');
const {loadTables} = await import('./harness.mjs');
const {createQuest3Solo} = await import('../../js/quest3_solo.js');
const {createSoloOrigin} = await import('../../js/v2/solo/origin.js');
const {createLocalSoloStore} = await import('../../js/v2/solo/store.js');
const {createV2Registry} = await import('../../js/v2/registry.js');
const {createI1Solo} = await import('../../js/v2/integration/solo.js');
const {createI1Content} = await import('../../js/v2/integration/ports.js');
const {createSoloWallet} = await import('../../js/v2/solo/wallet.js');
const {createLegacyBridge} = await import('../../js/v2/solo/migrate.js');
const {createSoloHome, createSoloHomeCostSource} = await import('../../js/v2/solo/home.js');
const {createSoloNeeds} = await import('../../js/v2/solo/needs.js');
const {createSoloShop4} = await import('../../js/v2/solo/shop4.js');
const {createSoloSo} = await import('../../js/v2/solo/so.js');
const {festivalData, maiAt, musicInputs, nextFestival} = await import('./g13/festival.mjs');
const {createSoloStreetHelp} = await import('../../js/v2/solo/street_help.js');
const {jobOfferable} = await import('../../js/shared/v2/jobs/rank.js');
const {createSoloWorld} = await import('../../js/v2/solo/world.js');
const {loadSoCatalog} = await import('../../server/src/game/so.js');
const {createSoloTransportPolicies} = await import('../../js/v2/solo/transport.js');
const {createSoloFleet} = await import('../../js/v2/solo/fleet.js');
const {fixture, fleetTables, recording} = await import('./helpers/g5g_fixture.mjs');
const {dosonEnabled} = await import('../../js/doson_loader.js');
const {extZones} = await import('../../js/shared/v2/zones.js');
const {createDom} = await import('./fixtures/g12_dom.mjs');
const {chapterZones, mealKey} = await import('../../js/shared/v2/story/chapter_facts.js');
const {chapterUnlockNotice, createV2StoryView} = await import('../../js/v2/story_book.js');
const {fromInterim} = await import('../../js/shared/v2/npc80/convert.js');
const {npcStateAt} = await import('../../js/shared/v2/npc_schedule.js');
const {createStoryPresence, pinStoryDialogues} = await import('../../js/shared/story3.js');
const {createSoloJobs4} = await import('../../js/v2/solo/jobs4.js');
const {welderPlugin} = await import('../../js/shared/v2/jobs/port/welder.js');
const {convertChapter, contentVersion} = await import('../../js/shared/v2/story/convert.js');
const {V2_CLOCK_EPOCH_MS, GAME_DAY_S, gameTime, gameHourFloat} = await import('../../js/shared/v2/clock.js');
const read = path => JSON.parse(readFileSync(new URL('../../' + path, import.meta.url)));
const chapters = read('content/v2/origin/story_files.json').chapters.map(read);
const tables = {...loadTables(), foods: read('content/v2/foods.json'), chapters, sides: [], npc_index: read('content/v2/npc_index.json'), origins: read('content/v2/origin/origins.json')};
const parts = chapters.map(c => convertChapter(c, tables));
const quests = parts.flatMap(c => c.quests);
const quest = id => quests.find(q => q.id === 'v2story.' + id);
const start = Math.ceil(V2_CLOCK_EPOCH_MS + (4 + 8 / 24) * GAME_DAY_S * 1000);
const trace = read('tests/v2/fixtures/g3e_traces.json').main.find(row => row.name === 'hoc_viec-1.25');
const ctx = {canPlay: true, age: '18+', accountCreatedAt: start, playedMinutesToday: 0};
const dialogues = parts.flatMap(c => c.dialogues);
const transport = fixture();
const candidates = ['npc.n21_chi_yen', 'npc.n23_co_thoa', 'npc.n24_co_ngan'];
const records = tables.npc_index.rows.filter(r => candidates.includes(r.id)).map(r => fromInterim(read(r.interimFile), r));
const anchors = read('content/v2/npc80/anchors.json'), paths = read('content/v2/npc80/paths.json');
const diagnostic = (t, scene, receipt) => t.diagnostic('CHAPTER_RECEIPT ' + JSON.stringify({authority: 'solo', scene, ...receipt}));
function session(data = new Map(), at = start, profile = 'solo') {
  const storage = {getItem: key => data.get(key) ?? null, setItem: (key, value) => data.set(key, value)};
  const store = createLocalSoloStore({storage}), now = () => at;
  const solo = createQuest3Solo({storage, now});
  const wallet = createSoloWallet({store, tables, now});
  const bridge = createLegacyBridge({storage, store, wallet, now});
  const home = createSoloHome({store, tables, storage, wallet, now});
  const needs = createSoloNeeds({store, tables, wallet, now, playtime: {usedTodayS: () => 600}});
  needs.registerSource('home', createSoloHomeCostSource({tables}));
  const fleet = createSoloFleet({store, wallet, tables: fleetTables, transportLevel: () => 10, now});
  const shop4 = createSoloShop4({store, tables, wallet, now, npcAccountId: profile});
  const npc = {store, accountId: profile, state: () => ({status: 'ready', records, states: records.map(r => npcStateAt(r, anchors, paths,
    {...gameTime(at), hourFloat: gameHourFloat(at)}, {raining: false}))})};
  const jobs4 = createSoloJobs4({store, tables, now, rng: () => trace.seed / 2 ** 32, plugins: [welderPlugin, ...transport.plugins],
    policies: {...createSoloTransportPolicies({wallet, tables, fleetTables, transportTable: transport.table, plugins: transport.plugins}),
      tho_han: {offerContext: () => ({jobsTable: tables.jobs})}}});
  const domains = {jobs4, home, needs, fleet, shop4, npc, wallet: {store, wallet}};
  const origin = createSoloOrigin({getState: () => solo.state, save: solo.save, tables, now, storyContext: () => ({store, solo: name => domains[name]})});
  solo.useV2(origin);
  const progress = q => solo.state.quests[q.id + ':once'];
  function completePrior(q) {
    const previous = quests.find(item => item.id === q.requires.questDone);
    if (!previous || progress(previous)) return;
    const p = {questId: previous.id, version: previous.version, status: 'done', cycle: 'once',
      choices: {definition: previous}, stepId: null, counters: {}, eventIds: []};
    assert.ok(solo.save({...solo.state, quests: {...solo.state.quests, [previous.id + ':once']: p}}).ok);
  }
  function resume(q, step, extra = {}) {
    const p = {questId: q.id, version: q.version, status: 'active', cycle: 'once', stepId: step.id, counters: {}, eventIds: [],
      choices: {definition: q, dialogueDefinitions: pinStoryDialogues(q, dialogues), startedAt: at, stepStartedAt: at, ...extra}};
    completePrior(q);
    assert.ok(solo.save({...solo.state, quests: {...solo.state.quests, [q.id + ':once']: p}}).ok);
  }
  return {data, domains, storage, store, solo, origin, jobs4, wallet, bridge, home, needs, fleet, shop4, now, progress, completePrior, resume, time: ms => {at = ms;}};
}
function settleWage(f, money) {
  const before = f.wallet.balance();
  assert.equal(f.bridge.sync().balance, before + money);
  assert.equal(f.bridge.sync().balance, before + money);
}
function weld(f) {
  const offer = f.jobs4.offers('solo', ctx).find(o => o.jobId === 'tho_han');
  assert.equal(offer.available, true);
  f.jobs4.accept('solo', {taskId: offer.taskId, reqId: 1}, ctx);
  f.time(f.now() + trace.events.at(-1).atMs);
  const paid = f.jobs4.finish('solo', {taskId: offer.taskId, events: trace.events, reqId: 2}, ctx);
  assert.ok(paid.valid && paid.money > 0);
  settleWage(f, paid.money);
  return {accountId: 'solo', shiftId: paid.taskId, jobId: paid.jobId, amount: paid.money, quality: paid.quality, valid: true};
}
test('ch1.s02 refuses a second paid shift in the actual first group, including after reload', () => {
  const f = session();
  assert.ok(f.origin.choose('tai_xe').ok);
  weld(f);
  const q = quest('ch1.s02'), step = q.steps.find(s => s.kind === 'job');
  f.resume(q, step);
  const next = weld(f), s = session(f.data, f.now());
  s.origin.observeBus([q], 'v2.shift.done', next, next.shiftId);
  assert.equal(s.progress(q).stepId, step.id, 'a paid port shift cannot satisfy a different-group step');
});

const legacyQuest = (q, change) => {
  const pinned = structuredClone(q);
  change(pinned);
  pinned.version = contentVersion(pinned);
  return pinned;
};
function finishStory(f, q, pick) {
  const presence = createStoryPresence({now: f.now, resolveTarget: () => ({x: 0, z: 0})});
  const c = {dialogues, position: {x: 0, z: 0}, npcOpen: () => true, presence, gameHour: 10};
  for (let i = 0; i < 180 && f.progress(q).status === 'active'; i++) {
    const p = f.progress(q), step = q.steps.find(s => s.id === p.stepId);
    if (!step || !['goto', 'talk', 'choice'].includes(step.kind)) return;
    const branch = step.anyOf?.[0] ?? step;
    const d = p.choices.dialogue?.stepId === step.id && p.choices.dialogue.nodeId && p.choices.dialogue;
    const options = d && p.choices.dialogueDefinition.nodes.find(n => n.id === d.nodeId).options;
    const optionId = options ? (options.find(o => o.id === pick) ?? options[0]).id : branch !== step ? 'branch.' + branch.id : undefined;
    const target = d?.target ?? branch.target ?? q.giver;
    presence.sample(c.position, [target]);
    f.time(f.now() + 1050);
    const result = f.solo.performStory(q, {kind: d ? 'choice' : branch.kind, optionId}, c);
    assert.ok(result.ok, step.id + '/' + result.reason);
  }
}
function drive(f, job = 'xe_om') {
  const context = {...ctx, ...transport.ctx}, offer = f.jobs4.offers('solo', context).find(o => o.jobId === job);
  assert.ok(offer.available, JSON.stringify(offer));
  f.jobs4.accept('solo', {taskId: offer.taskId, reqId: 4}, context);
  const events = recording(offer.task);
  f.time(f.now() + Math.ceil(events.at(-1).atMs) + 1);
  context.position = events.findLast(e => e.kind === 'tel').payload;
  const body = {taskId: offer.taskId, events, reqId: 5};
  const paid = f.jobs4.finish('solo', body, context);
  assert.ok(paid.valid && paid.money > 0, JSON.stringify(paid));
  assert.equal(f.jobs4.finish('solo', body, context).replay, true);
  settleWage(f, paid.money);
  return paid;
}
function fund(f, target) {
  for (let i = 0; f.wallet.balance() < target; i++) assert.ok(f.wallet.credit('chapter_fixture_' + i,
    Math.min(1500000, target - f.wallet.balance()), 'fixture').ok);
}
function claim(t, f, q) {
  assert.equal(f.progress(q).status, 'done', q.id);
  const count = owner => Object.values(owner.solo.state.quests).filter(p => p.questId === q.id && p.status === 'claimed').length;
  const before = f.solo.state.wallet, balance = f.wallet.balance(), claims = [count(f)];
  assert.ok(f.solo.claimQuest(q).ok);
  claims.push(count(f));
  const fresh = session(f.data, f.now());
  assert.equal(fresh.progress(q).status, 'claimed');
  assert.equal(fresh.solo.claimQuest(q).ok, false);
  assert.equal(fresh.solo.state.wallet, before);
  claims.push(count(fresh));
  assert.deepEqual(claims, [0, 1, 1]);
  assert.equal(fresh.wallet.balance(), balance);
  return {claims, claimBalance: [balance, fresh.wallet.balance()], questWallet: [before, fresh.solo.state.wallet]};
}
test('six origin room steps accept a committed G7 room lease; G10 charges only the fourth played day', t => {
  const origins = chapters.filter(c => c.chapter === 0);
  assert.equal(origins.length, 6);
  for (const chapter of origins) {
    const f = session(), q = quest(chapter.id + '.s03'), step = q.steps.find(s => s.kind === 'own');
    assert.ok(f.origin.choose(chapter.origin).ok);
    const previous = quest(chapter.id + '.s02');
    f.resume(previous, previous.steps.at(-1));
    finishStory(f, previous);
    assert.ok(f.solo.startQuest(q, {dialogues}).ok);
    finishStory(f, q);
    assert.equal(f.progress(q).stepId, step.id);
    assert.equal(f.home.state().active, 'ward_bed');
    assert.equal(f.origin.advanceFacts([q]).length, 0);
    assert.equal(f.solo.claimQuest(q).ok, false);
    const body = {action: 'rent', houseId: 'room', requestId: crypto.randomUUID()}, before = f.wallet.balance();
    const room = f.home.act(body);
    assert.equal(room.ok, true);
    assert.deepEqual(f.home.act(body), room);
    const s = session(f.data, f.now());
    assert.equal(s.wallet.balance(), before);
    assert.equal(s.origin.advanceFacts([q]).length, 1);
    assert.equal(s.origin.advanceFacts([q]).length, 0);
    const balances = [before];
    for (let day = 0; day < 4; day++) {
      s.time(start + day * 86400000);
      const once = s.needs.runDailyCosts();
      assert.deepEqual(s.needs.runDailyCosts(), once);
      balances.push(s.wallet.balance());
    }
    const price = tables.houses.rows.find(h => h.id === 'room').rentPerPlayedDay;
    assert.deepEqual(balances, [before, before, before, before, before - price]);
    assert.equal(s.home.state().homes.filter(h => h.houseId === 'room').length, 1);
    const meal = q.steps.find(s => s.kind === 'consume'), mealPrice = 15000;
    assert.equal(s.progress(q).stepId, meal.id);
    const presence = createStoryPresence({now: s.now, resolveTarget: target => target.landmarkId === meal.target.landmarkId ? {x: 1, z: 2} : null});
    const mealCtx = {position: {x: 40, z: 2}, presence};
    assert.equal(s.origin.eatMeal(q.id, 'banh_da_cua', mealCtx).ok, false);
    mealCtx.position = {x: 1, z: 2};
    presence.sample(mealCtx.position, [meal.target]);
    const mealBefore = s.wallet.balance();
    assert.equal(s.solo.performStory(q, {kind: 'consume'}, mealCtx).ok, false);
    assert.equal(s.progress(q).stepId, meal.id);
    assert.ok(s.origin.eatMeal(q.id, 'banh_da_cua', mealCtx).ok);
    const after = session(f.data, s.now());
    assert.ok(after.origin.eatMeal(q.id, 'banh_da_cua', mealCtx).replay);
    assert.equal(after.wallet.balance(), mealBefore - mealPrice);
    assert.equal(after.store.get('v2needs:solo:receipt:' + mealKey(q, meal)).intent.id, 'banh_da_cua');
    finishStory(after, q);
    diagnostic(t, q.id, {balances, leases: [0, 1, 1], meal: [mealBefore, after.wallet.balance()], ...claim(t, after, q)});
  }
});
test('historic Ch0 apartment progress waits for G7 rent and retains the completed dialogue', t => {
  const f = session(), q = legacyQuest(quest('ch0_sinh_vien.s03'), pin => {pin.steps.find(s => s.kind === 'own').fact.what = 'room';});
  const step = q.steps.find(s => s.kind === 'own'), key = q.id + ':once';
  f.storage.setItem('hp3d.home.solo.v1', JSON.stringify({items: [], layout: [], revision: 1}));
  assert.equal(f.home.state().active, 'apartment');
  f.resume(q, step);
  const old = f.progress(q), choices = {...old.choices, dialogue: {nodeId: null, selected: []}};
  assert.ok(f.solo.save({...f.solo.state, quests: {...f.solo.state.quests, [key]: {...old, status: 'done', stepId: null, choices}}}).ok);
  assert.equal(createQuest3Solo({storage: f.storage, now: f.now}).claimQuest(q).ok, false);
  const reloaded = session(f.data, f.now()), before = reloaded.wallet.balance();
  reloaded.origin.advanceFacts([q]);
  assert.equal(reloaded.solo.claimQuest(q).ok, false);
  const body = {action: 'rent', houseId: 'room', requestId: crypto.randomUUID()};
  assert.ok(reloaded.home.act(body).ok); assert.ok(reloaded.home.act(body).ok);
  reloaded.origin.advanceFacts([q]);
  assert.deepEqual(reloaded.progress(q).choices.dialogue, choices.dialogue);
  assert.equal(reloaded.wallet.balance(), before);
  diagnostic(t, q.id, {historicApartment: true, leases: [0, 1, 1], ...claim(t, reloaded, q)});
});
test('fresh student plays Ch0 then visits three G16 landmarks and changes job group in Ch1', async t => {
  const f = session(), opening = chapters.find(c => c.id === 'ch0_sinh_vien');
  assert.ok(f.origin.choose(opening.origin).ok);
  for (const scene of opening.scenes) {
    const q = quest(scene.id);
    assert.ok(f.solo.startQuest(q, {dialogues}).ok);
    finishStory(f, q);
    const step = q.steps.find(s => s.id === f.progress(q).stepId);
    if (step?.kind === 'job') {
      weld(f);
      assert.equal(f.origin.advanceFacts([q]).length, 1);
      finishStory(f, q);
    } else if (step?.kind === 'own') {
      assert.ok(f.home.act({action: 'rent', houseId: 'room', requestId: crypto.randomUUID()}).ok);
      f.origin.advanceFacts([q]);
      const meal = q.steps.find(s => s.kind === 'consume'), position = {x: 1, z: 2};
      const presence = createStoryPresence({now: f.now, resolveTarget: target => target.landmarkId === meal.target.landmarkId ? position : null});
      presence.sample(position, [meal.target]);
      assert.ok(f.origin.eatMeal(q.id, 'banh_mi_que', {position, presence}).ok);
      finishStory(f, q);
    }
    diagnostic(t, q.id, {newPlayer: true, origin: opening.origin, ...claim(t, f, q)});
  }
  assert.equal(session(f.data, f.now()).origin.v2State().v2Gates.ch1, true);
  const catalog = loadSoCatalog();
  let position;
  const so = createSoloSo({store: f.store, now: f.now, catalog, position: () => position});
  f.domains.so = so;
  t.after(() => so.dispose());
  for (const q of [quest('ch1.s01'), quest('ch1.s02')]) {
    assert.ok(f.solo.startQuest(q, {dialogues}).ok);
    finishStory(f, q);
    const step = q.steps.find(s => s.id === f.progress(q).stepId);
    if (step?.kind === 'v2_bus') {
      const places = Object.values(catalog.places).filter(p => p.kind === 'landmark' && !p.waiting).slice(0, 3);
      const ids = places.map(p => p.id);
      assert.equal(ids.length, 3);
      assert.ok((await so.command({action: 'import', ids, requestId: crypto.randomUUID()})).ok);
      f.origin.advanceFacts([q]);
      assert.equal(f.progress(q).counters[step.id] ?? 0, 0);
      for (const [i, place] of places.entries()) {
        position = place;
        const visit = {action: 'visit', entryId: place.id, requestId: crypto.randomUUID()};
        assert.ok((await so.command(visit)).ok);
        assert.ok((await so.command(visit)).ok);
        f.origin.advanceFacts([q]);
        assert.equal(f.progress(q).counters[step.id], i + 1);
      }
      finishStory(f, q);
      assert.equal(f.progress(q).stepId, q.steps.find(s => s.kind === 'job').id);
      const paid = drive(f);
      assert.equal(f.origin.advanceFacts([q]).length, 1);
      finishStory(f, q);
      diagnostic(t, q.id, {newPlayer: true, landmarks: ids, second: paid.jobId, wage: paid.money, ...claim(t, f, q)});
    } else claim(t, f, q);
  }
});

test('old ch1 pin skips offers and accepts a G5 shift outside the actual first group', async t => {
  const f = session(), first = weld(f), original = quest('ch1.s02');
  const q = legacyQuest(original, q => {delete q.steps.find(s => s.kind === 'job').fact.chapterShift;});
  const step = q.steps.find(s => s.kind === 'job');
  f.time(f.now() + 1); f.resume(q, step);
  const ctx2 = {...ctx, ...transport.ctx};
  assert.ok(f.jobs4.offers('solo', ctx2).find(o => o.jobId === 'xe_om').available);
  assert.equal(f.origin.advanceFacts([q]).length, 0);
  const paid = drive(f), resumed = session(f.data, f.now());
  assert.equal(resumed.origin.advanceFacts([original]).length, 1);
  assert.equal(resumed.progress(q).version, q.version);
  finishStory(resumed, q);
  diagnostic(t, q.id, {first: first.jobId, second: paid.jobId, wage: paid.money, ...claim(t, resumed, q)});
});
for (const wasValid of [false, true]) test('historic Ch1 claim checks the original settled receipt, valid = ' + wasValid, t => {
  const f = session(), q = legacyQuest(quest('ch1.s02'), q => {delete q.steps.find(s => s.kind === 'job').fact.chapterShift;});
  weld(f);
  const step = q.steps.find(s => s.kind === 'job');
  f.resume(q, step);
  const oldReceipt = wasValid ? drive(f).taskId : weld(f).shiftId;
  const eventId = 'bus:v2.shift.done:' + oldReceipt, key = q.id + ':once', p = f.progress(q);
  assert.ok(f.solo.save({...f.solo.state, quests: {...f.solo.state.quests, [key]: {...p, status: 'done', stepId: null,
    counters: {[step.id]: 1}, choices: {...p.choices, stepStartedAt: f.now() + 1}, eventIds: [eventId]}}}).ok);
  const s = session(f.data, f.now() + 2);
  s.origin.advanceFacts([q]);
  if (!wasValid) {
    assert.equal(s.solo.claimQuest(q).ok, false);
    assert.equal(s.solo.startQuest(quest('ch1.s03'), {dialogues}).ok, false);
    drive(s);
    s.origin.advanceFacts([q]);
  }
  const proof = s.progress(q).choices.chapterShiftReceipt;
  assert.equal(proof === eventId, wasValid);
  assert.equal(s.progress(q).eventIds.filter(id => id === proof).length, 1);
  diagnostic(t, q.id, {historicDone: true, wasValid, ...claim(t, s, q)});
});
for (const owned of [false, true]) test('ch2.s02 finishes a real worker shift, initially owned = ' + owned, t => {
  const f = session(), original = quest('ch2.s02');
  const q = owned ? original : legacyQuest(original, pin => {delete pin.steps.find(s => s.kind === 'job').fact.chapterShift;});
  const step = q.steps.find(s => s.kind === 'job');
  fund(f, 1800000);
  const before = f.wallet.balance(), purchase = {action: 'buy', kind: 'motorbike', requestId: 'chapter_vehicle'};
  const buy = () => {
    assert.ok(f.fleet.transact({action: 'licence', requestId: 'chapter_licence'}).ok);
    const bought = f.fleet.transact(purchase);
    assert.ok(bought.ok, bought.code);
    assert.deepEqual(f.fleet.transact(purchase), bought);
  };
  if (owned) buy();
  if (owned) {
    f.completePrior(q);
    assert.ok(f.solo.startQuest(q, {dialogues}).ok);
    finishStory(f, q);
  } else f.resume(q, step);
  const initialCount = f.fleet.state().vehicles.length, initialBalance = f.wallet.balance();
  const rental = drive(f, 'taxi');
  assert.equal(f.origin.advanceFacts([q]).length, 0);
  const jobs = f.store.get('v2.jobs4.account.solo');
  f.store.set('v2.jobs4.account.solo', {...jobs, xp: {...jobs.xp, xe_om: 800}});
  if (!owned) {
    const offer = f.jobs4.offers('solo', {...ctx, ...transport.ctx}).find(o => o.jobId === 'xe_om');
    assert.equal(offer.available, false); buy();
    f.time(f.now() + 21 * 60000);
  }
  const paid = drive(f), cashAfter = f.wallet.balance(), s = session(f.data, f.now());
  assert.equal(s.fleet.state().vehicles.length, 1);
  assert.equal(s.origin.advanceFacts([q]).length, 1);
  assert.equal(s.origin.advanceFacts([q]).length, 0);
  finishStory(s, q);
  assert.equal(s.wallet.balance(), cashAfter);
  diagnostic(t, q.id, {owned, balances: [before, initialBalance, cashAfter, s.wallet.balance()], vehicles: [initialCount, 1, 1],
    rentalWage: rental.money, ownWage: paid.money, ...claim(t, s, q)});
});
test('ch2 reports the first licence decision from the fleet registered by the solo phone', async t => {
  const {tables: prepared} = await createI1Content({fetch: async url => new Response(readFileSync(new URL(url)))}).preflight();
  const f = session(), registry = createV2Registry().init({v2: {buildFlag: true}});
  const origin = createSoloOrigin({getState: () => f.solo.state, save: f.solo.save, tables, now: f.now, registry});
  f.solo.useV2(origin);
  const game = {pState: {pos: {x: 0, z: 0}}, net: {hudIdentity: () => ({playerId: 'applicant'})}, v2Origin: origin};
  const integrated = await createI1Solo({game, registry, tables: prepared, storage: f.storage, now: f.now});
  t.after(() => integrated.dispose());
  assert.equal(registry.solo('origin').store, integrated.store);
  const {store, wallet} = integrated, fleet = registry.solo('fleet');
  const policies = createSoloTransportPolicies({wallet, tables, fleetTables, transportTable: transport.table, plugins: transport.plugins});
  const jobs = createSoloJobs4({store, tables, now: f.now, rng: () => 0.5, plugins: transport.plugins, policies});
  assert.equal(registry.registerSolo('jobs4', jobs), true);
  const shop = registry.solo('shop4'), helper = candidates[1];
  store.set('npc80:solo', {state: {npcs: {[helper]: {points: 260}}}});
  assert.deepEqual(shop.state().helperCandidates, []);
  store.set('npc80:applicant', {state: {npcs: {[helper]: {points: 260}}}});
  assert.deepEqual(shop.state().helperCandidates, [helper]);
  assert.ok(f.solo.save({...f.solo.state, jobs: {xeom: {xp: 10500, level: 10}}}).ok);
  assert.equal(fleet.state().licenceEligible, true, 'old save with a level-10 transport job');
  const setXp = xp => store.set('v2.jobs4.account.solo', {tasks: [], xp, serial: 0});
  const q = quest('ch2.s02'), step = q.steps.find(s => s.kind === 'job');
  f.resume(q, step);
  assert.ok(wallet.credit('ch2_integrated_funds', 1500000, 'fixture').ok);
  const balance = wallet.balance(), licence = {action: 'licence', requestId: 'chapter_first_licence'};
  setXp({xe_tai: 10499, xe_om: 800, tho_han: 10500});
  assert.equal(fleet.state().transportLevel, 9);
  assert.equal(fleet.transact(licence).code, 'licence_rank_required');
  assert.equal(wallet.balance(), balance);
  setXp({xe_tai: 10500, xe_om: 800});
  assert.equal(origin.facts().ranks.xe_tai, 'tho_ca');
  const initial = fleet.state();
  assert.equal(initial.transportLevel, 10);
  assert.equal(initial.licenceEligible, true);
  assert.equal(initial.licencePrice, tables.fleet.licencePrice);
  const granted = fleet.transact(licence);
  assert.equal(granted.ok, true);
  assert.deepEqual(fleet.transact(licence), granted);
  assert.equal(wallet.balance(), balance - initial.licencePrice);
  const licensedBalance = wallet.balance(), purchase = {action: 'buy', kind: 'motorbike', requestId: 'chapter_first_bike'};
  const bought = fleet.transact(purchase);
  assert.ok(bought.ok, bought.code);
  assert.deepEqual(fleet.transact(purchase), bought);
  const paidBalance = wallet.balance();
  assert.equal(origin.advanceFacts([q]).length, 0);
  const shift = drive(f);
  assert.equal(origin.advanceFacts([q]).length, 1);
  finishStory(f, q);
  diagnostic(t, q.id, {provider: 'I1 registered fleet', numericLevels: [9, 10], rank: 'tho_ca',
    licencePrice: initial.licencePrice, vehicles: [0, fleet.state().vehicles.length],
    balances: [balance, licensedBalance, paidBalance, wallet.balance()], ownWage: shift.money, ...claim(t, f, q)});
});
test('ch2 keeps an owned cargo tricycle when G5 supplies the vehicle for the shift', t => {
  const f = session(), q = quest('ch2.s02'), step = q.steps.find(s => s.kind === 'job');
  fund(f, 2000000);
  assert.ok(f.fleet.transact({action: 'licence', requestId: 'trike_licence'}).ok);
  assert.ok(f.fleet.transact({action: 'buy', kind: 'ba_gac', requestId: 'own_trike'}).ok);
  f.resume(q, step);
  const before = f.wallet.balance(), paid = drive(f, 'xe_tai');
  assert.equal(f.origin.advanceFacts([q]).length, 0);
  assert.deepEqual(f.fleet.state().vehicles.map(v => v.kind), ['ba_gac']);
  assert.equal(f.progress(q).stepId, step.id);
  assert.equal(f.solo.claimQuest(q).ok, false);
  const view = sceneView(t, f, 'vi');
  view.view.show(q.id);
  assert.ok(view.button(read('content/v2/story/unlock_copy.json').actions.tricycle.vi));
  assert.ok(f.fleet.transact({action: 'buy', kind: 'motorbike', requestId: 'trike_next_bike'}).ok);
  const jobs = f.store.get('v2.jobs4.account.solo');
  f.store.set('v2.jobs4.account.solo', {...jobs, xp: {...jobs.xp, xe_om: 800}});
  f.time(f.now() + 21 * 60000);
  const bikeShift = drive(f);
  assert.equal(f.origin.advanceFacts([q]).length, 1);
  finishStory(f, q);
  assert.deepEqual(f.fleet.state().vehicles.map(v => v.kind), ['ba_gac', 'motorbike']);
  diagnostic(t, q.id, {initialVehicle: 'ba_gac', jobProvided: 'xe_tai', truckWage: paid.money, workerShift: bikeShift.money,
    balances: [before, f.wallet.balance()], vehicles: [1, 2], ...claim(t, f, q)});
});
test('ch3 and ch4 gates read the active profile, scored shifts and transport rank', t => {
  const f = session(new Map(), start, 'matrix_profile');
  const snapshot = () => {const {ch3, ch4} = f.origin.v2State().v2Gates; return [ch3, ch4];};
  assert.deepEqual(snapshot(), [false, false]);
  const npcs = Object.fromEntries(candidates.map(id => [id, {points: 260}]));
  f.store.set('npc80:matrix_profile', {state: {npcs}});
  const tasks = Array.from({length: 10}, (_, i) => ({taskId: 'matrix.' + i, status: 'done', result: {valid: true, quality: 1}}));
  const saved = (count, xp) => f.store.set('v2.jobs4.account.solo', {tasks: tasks.slice(0, count), xp});
  saved(9, {xe_om: 800, giao_hang: 800});
  assert.deepEqual(snapshot(), [false, false]);
  saved(10, {xe_om: 800, giao_hang: 800});
  assert.deepEqual(snapshot(), [true, false]);
  saved(10, {xe_om: 800, phu_bep: 800});
  assert.deepEqual(snapshot(), [true, true]);
  diagnostic(t, 'ch3/ch4', {qualityShifts: [9, 10], relationships: 3, workerGroups: [1, 2], gates: snapshot()});
});
for (const legacy of [false, true]) test('ch5 preference, refusal and alternate hire, historical done = ' + legacy, async t => {
  const f = session(), original = quest('ch5.s03'), id = 'ch5.s03.c1.', npc = candidates[1];
  const q = legacy ? legacyQuest(original, pin => pin.steps.pop()) : original;
  const choice = q.steps.find(step => dialogues.find(d => d.id === step.dialogueId)?.nodes.some(n => n.id === 'ch5.s03.c1'));
  if (legacy) f.resume(q, choice);
  else {
    f.completePrior(q);
    assert.ok(f.solo.startQuest(q, {dialogues}).ok);
  }
  finishStory(f, q, id + 'a');
  assert.equal(f.progress(q).choices.preferredHelper, candidates[0]);
  assert.equal(f.progress(q).stepId, original.steps.at(-1).id);
  if (legacy) {
    const row = f.progress(q);
    // Saved by G18 before shop4 invitations existed. G18 kept the choice in dialogue history.
    const choices = {...row.choices, dialogue: {selected: [{nodeId: 'ch5.s03.c1', optionId: id + 'a'}]}};
    delete choices.preferredHelper;
    assert.ok(f.solo.save({...f.solo.state, quests: {...f.solo.state.quests, [q.id + ':once']: {...row, status: 'done', stepId: null, choices}}}).ok);
  }
  const next = quest('ch5.s04');
  assert.equal(f.solo.startQuest(next, {dialogues}).ok, false);
  const s = session(f.data, start), lot = tables.shops.lots.find(l => l.kind === 'stall').id;
  const evening = Math.ceil(V2_CLOCK_EPOCH_MS + (4 + 19 / 24) * GAME_DAY_S * 1000);
  const points = n => s.store.set('npc80:solo', {state: {npcs: {[candidates[0]]: {points: 260}, [npc]: {points: n}}}});
  s.time(evening); points(260); assert.equal(s.origin.hireHelper(id + 'b').ok, false);
  fund(s, 45000000);
  const command = (kind, more = {}) => {const r = s.shop4.command({kind, requestId: crypto.randomUUID(), ...more}); assert.ok(r.ok, r.code);};
  for (let i = 0; i < 3; i++) command('upgrade');
  command('claim', {lotId: lot, hold: 'rent'});
  assert.equal(s.origin.hireHelper(id + 'b').ok, false);
  command('helpers', {lotId: lot, count: 1});
  const before = s.wallet.balance();
  points(260);
  const other = session(new Map(s.data), s.now(), 'separate_profile');
  assert.equal(other.origin.hireHelper(id + 'b').ok, false);
  assert.deepEqual(other.shop4.state().places.find(l => l.id === lot).helperNpcIds, []);
  const relationships = other.store.get('npc80:solo');
  other.store.set('npc80:separate_profile', relationships);
  relationships.state.npcs[npc].points = 259;
  other.store.set('npc80:solo', relationships);
  const profileHire = other.origin.hireHelper(id + 'b');
  assert.ok(profileHire.ok, profileHire.code);
  assert.ok(other.origin.hireHelper(id + 'b').ok);
  const signed = other.store.get('story.ch5.s03.hire:separate_profile');
  assert.equal(signed.npcId, npc);
  assert.equal(other.store.get('shop4.receipt.' + signed.requestId).npcAccountId, 'separate_profile');
  const reopened = session(other.data, other.now(), 'separate_profile');
  assert.deepEqual(reopened.shop4.state().places.find(l => l.id === lot).helperNpcIds, [npc]);
  const sharedCommand = {kind: 'helpers', lotId: lot, count: 1, requestId: crypto.randomUUID()};
  assert.deepEqual(reopened.shop4.command(sharedCommand).state.places.find(l => l.id === lot).helperNpcIds, [npc]);
  // Both kinds of receipt can predate raw stock. Rebuild the visible lot on replay.
  const signedIntent = other.store.get('shop4.receipt.' + signed.requestId).intent;
  for (const intent of [signedIntent, sharedCommand]) {
    const key = 'shop4.receipt.' + intent.requestId, receipt = other.store.get(key);
    delete receipt.result.state.places.find(l => l.id === lot).ingredients;
    other.store.set(key, receipt);
    const replay = reopened.shop4.command(intent).state.places.find(l => l.id === lot);
    assert.equal(replay.ingredients, 0);
    assert.deepEqual(replay.helperNpcIds, [npc]);
    assert.deepEqual(other.store.get(key), receipt);
  }
  const defaultShop = session(other.data, other.now()).shop4;
  assert.deepEqual(defaultShop.state().places.find(l => l.id === lot).helperNpcIds, []);
  assert.deepEqual(defaultShop.command(sharedCommand).state.places.find(l => l.id === lot).helperNpcIds, []);
  assert.equal(defaultShop.command(signedIntent).code, 'idempotency_conflict');
  assert.equal(other.store.get('story.ch5.s03.hire'), undefined);
  diagnostic(t, q.id, {profile: 'separate_profile', profilePoints: 260, defaultPoints: 259,
    hired: signed.npcId, ...claim(t, reopened, q)});
  points(259); assert.equal(s.origin.hireHelper(id + 'b').ok, false);
  points(260); s.time(start); assert.equal(s.origin.hireHelper(id + 'b').ok, false);
  s.time(evening); assert.equal(s.origin.hireHelper(id + 'a').ok, false);
  assert.equal(s.solo.claimQuest(q).ok, false);
  const h = sceneView(t, s, 'vi');
  h.view.show(q.id);
  assert.equal(h.view.element.dataset.status, 'active');
  assert.match(h.view.element.textContent, /Bạn đã chọn Chị Yến/);
  assert.equal(h.button('Hoàn tất cảnh'), undefined);
  await h.button('Mời Cô Thoa').onclick();
  assert.equal(s.progress(q).status, 'done');
  if (!legacy) assert.equal(s.progress(q).choices.preferredHelper, candidates[0]);
  assert.deepEqual(s.shop4.state().places.find(l => l.id === lot).helperNpcIds, [npc]);
  assert.ok(s.origin.hireHelper(id + 'b').ok);
  assert.equal(s.wallet.balance(), before);
  assert.ok(s.solo.startQuest(next, {dialogues}).ok);
  diagnostic(t, q.id, {legacy, preferred: candidates[0], hired: npc, points: [259, 260], helpers: [0, 1, 1],
    balances: [before, s.wallet.balance()], ...claim(t, s, q)});
});
for (const ready of [false, true]) test('ch6 confirms G15 music and follows local world release ' + ready, t => {
  const registry = read('content/v2/zones_ext.json'), chapter = chapters.find(c => c.id === 'ch6');
  const q = quest(chapter.scenes.at(-1).id), step = q.steps.find(s => s.kind === 'v2_bus');
  const f = session(new Map(), start, 'festival_profile');
  const old = legacyQuest(q, pin => {pin.steps.find(s => s.id === step.id).fact = {bus: 'none', from: 'event'};});
  const scene = ready ? old : q;
  const worldTables = {...tables, world_v2: {...festivalData.tables.world_v2, regionFlags: {doson: ready}}};
  const world = createSoloWorld({tables: worldTables, store: f.store, wallet: f.wallet, nowMs: f.now, player: {pos: () => maiAt(f.now())}});
  f.domains.world = {store: f.store, ...world};
  f.completePrior(scene);
  assert.ok(f.solo.startQuest(scene, {dialogues}).ok);
  finishStory(f, scene);
  assert.equal(f.progress(scene).stepId, step.id);
  assert.equal(f.origin.advanceFacts([scene]).length, 0);
  assert.equal(f.solo.claimQuest(scene).ok, false);
  const {at, row} = nextFestival(f.now());
  const help = accountId => createSoloStreetHelp({store: f.store, accountId, current: () => true, data: festivalData,
    now: f.now, position: () => maiAt(f.now()), weather: () => false});
  f.time(at);
  const elsewhere = help('solo'), owner = help('festival_profile');
  const begin = producer => producer.start({occurrenceId: row.id, requestId: crypto.randomUUID()});
  const started = begin(owner), foreign = begin(elsewhere);
  assert.ok(started.ok, started.code);
  assert.equal(started.task.jobId, 'nghe_si');
  const submit = (producer, task) => producer.submit({helpId: task.helpId, requestId: crypto.randomUUID(), events: musicInputs(task.task)});
  assert.equal(submit(owner, started).ok, false);
  f.time(at + started.task.durationMs);
  assert.ok(submit(elsewhere, foreign).ok);
  assert.equal(f.origin.advanceFacts([scene]).length, 0, 'foreign and pending work give no credit');
  const result = submit(owner, started);
  assert.ok(result.ok, result.code);
  assert.ok(submit(owner, started).replayed);
  assert.equal(f.origin.advanceFacts([scene]).length, 1);
  assert.equal(f.origin.advanceFacts([scene]).length, 0);
  finishStory(f, scene);
  const claimed = claim(t, f, scene);
  assert.deepEqual(f.origin.chapterZones(), [], 'earlier chapter scenes are missing');
  const history = {...f.solo.state.quests};
  for (const earlier of chapter.scenes.slice(0, -2)) {
    const prior = quest(earlier.id);
    history[prior.id + ':once'] = {questId: prior.id, version: prior.version, cycle: 'once',
      status: 'done', stepId: null, counters: {}, eventIds: [], choices: {definition: prior}};
  }
  assert.ok(f.solo.save({...f.solo.state, quests: history}).ok);
  assert.deepEqual(f.origin.chapterZones(), ready ? ['DS'] : []);
  assert.equal(dosonEnabled('?doson=1'), true);
  assert.deepEqual(chapterZones(['ch6'], registry, {flags: {doson: true}, zoneIds: ['unknown']}), []);
  assert.deepEqual(chapterUnlockNotice(chapter, {}, {}, 'vi', ['unknown']).zones, []);
  assert.equal(jobOfferable(tables, {jobId: 'ngu_dan_bien', flags: world.regionAccess().flags}), false);
  diagnostic(t, q.id, {ready, legacy: ready, occurrence: row.id, helpId: result.receipt.helpId, event: result.receipt.eventType,
    zones: f.origin.chapterZones(), sea: false, ...claimed});
});

test('historic solo festival progress past the music step still claims once', t => {
  const f = session(), q = legacyQuest(quest('ch6.s05'), pin => {
    pin.steps.find(s => s.kind === 'v2_bus').fact = {bus: 'none', from: 'event'};
  });
  f.resume(q, q.steps.at(-1)); finishStory(f, q);
  diagnostic(t, q.id, {historicAfterFestival: true, ...claim(t, f, q)});
});

function sceneView(t, f, lang, qnet = null) {
  const doc = createDom(), before = globalThis.document;
  globalThis.document = doc;
  const ctx = {signs: [], quest3Content: {dialogues: {dialogues}}, v2StoryData: {chapters}, dayNight: {hours: 10}, pState: {pos: {x: 0, z: 0}}};
  const view = createV2StoryView({ctx, host: doc.body, solo: qnet ? null : f.solo, qnet, catalog: () => quests,
    progress: () => Object.values(f.solo.state.quests), origin: () => f.origin, receive() {}, refresh() {}, lang: () => lang});
  t.after(() => {view.destroy(); globalThis.document = before;});
  return {view, button: label => view.element.querySelectorAll('button').find(b => b.textContent === label)};
}

test('two distinct paid transport jobs still have the same first group', t => {
  const f = session(), q = quest('ch1.s02'), step = q.steps.find(s => s.kind === 'job');
  assert.ok(f.origin.choose('bep_que').ok);
  const first = drive(f, 'taxi');
  f.resume(q, step);
  const second = drive(f, 'xe_om');
  f.origin.advanceFacts([q]);
  assert.equal(f.progress(q).stepId, step.id);
  assert.equal(f.solo.claimQuest(q).ok, false);
  diagnostic(t, q.id, {first: first.jobId, second: second.jobId, wages: [first.money, second.money], claims: [0, 0]});
});

for (const online of [false, true]) test('chapter invitations use localized buttons and existing phone routes, online = ' + online, async t => {
  const f = session(), copy = read('content/v2/story/unlock_copy.json').actions;
  const phoneCalls = [], virtual = 'g13story1:phone-' + online;
  globalThis.g13story1OpenPhone = app => phoneCalls.push(app);
  const hook = registerHooks({
    resolve(name, context, next) {
      return name === '../phone/registry.js' && context.parentURL?.endsWith('/v2/story_book.js')
        ? {url: virtual, shortCircuit: true} : next(name, context);
    },
    load(url, context, next) {
      return url === virtual ? {format: 'module', shortCircuit: true,
        source: 'export const openPhone = app => globalThis.g13story1OpenPhone(app); export const onPhone = () => () => {};'} : next(url, context);
    },
  });
  t.after(() => {hook.deregister(); delete globalThis.g13story1OpenPhone;});
  const net = online ? {state: () => ({v2Facts: f.origin.facts(), v2ChapterZones: []})} : null;
  const q = quest('ch2.s02');
  for (const language of ['vi', 'en']) {
    const h = sceneView(t, f, language, net);
    for (const [scene, kind, label, app] of [['ch0_sinh_vien.s03', 'own', 'room', 'house'],
      ['ch1.s02', 'job', 'different_group', 'jobs4'], ['ch2.s02', 'job', 'fleet', 'fleet']]) {
      const q = quest(scene); f.resume(q, q.steps.find(s => s.kind === kind)); h.view.show(q.id);
      await h.button(copy[label][language]).onclick();
      assert.equal(phoneCalls.at(-1), app);
    }
  }
  fund(f, 1800000);
  assert.ok(f.fleet.transact({action: 'licence', requestId: 'invite_licence'}).ok);
  assert.ok(f.fleet.transact({action: 'buy', kind: 'motorbike', requestId: 'invite_purchase'}).ok);
  const h = sceneView(t, f, 'en', net); h.view.show(q.id);
  assert.equal(h.button(copy.fleet.en), undefined);
  await h.button(copy.owned_vehicle.en).onclick();
  assert.equal(phoneCalls.at(-1), 'jobs4');
  assert.equal(f.fleet.state().vehicles.length, 1);
});
