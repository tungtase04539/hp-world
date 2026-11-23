await import('../../tests/net/register.mjs');
const {test} = await import('node:test');
const {default: assert} = await import('node:assert/strict');
const {bootTestServer, testConfig} = await import('./helpers/client.mjs');
const {S2C} = await import('../../js/shared/protocol.js');
const {mkdtemp, rm} = await import('node:fs/promises');
const {tmpdir} = await import('node:os');
const {join} = await import('node:path');
const {guest, connectPlayer, post} = await import('./core_util.mjs');
const {createQuest3Store, ledger} = await import('../src/game/quest3_store.js');
const {fixture, tables: jobTables, fleetTables, recording} = await import('../../tests/v2/helpers/g5g_fixture.mjs');
const {createJobs4} = await import('../src/game/jobs4/index.js');
const {createTransportServer} = await import('../src/game/jobs4/transport.js');
const {loadSoCatalog} = await import('../src/game/so.js');
const {nextFestival, maiAt, musicInputs} = await import('../../tests/v2/g13/festival.mjs');
const {jobOfferable} = await import('../../js/shared/v2/jobs/rank.js');
const {chapterZones} = await import('../../js/shared/v2/story/chapter_facts.js');
const {createDom} = await import('../../tests/v2/fixtures/g12_dom.mjs');
const {createV2StoryView} = await import('../../js/v2/story_book.js');
const {default: regions} = await import('../../content/v2/zones_ext.json', {with: {type: 'json'}});
const {pinStoryDialogues} = await import('../../js/shared/story3.js');
const {GAME_DAY_S, V2_CLOCK_EPOCH_MS, realMsUntilGameHour} = await import('../../js/shared/v2/clock.js');
const {convertChapter, contentVersion} = await import('../../js/shared/v2/story/convert.js');
const {loadOriginStory, loadOriginTables} = await import('../src/game/origin.js');
const tables = await loadOriginTables();
const chapters = (await loadOriginStory()).chapters;
const parts = chapters.map(c => convertChapter(c, tables));
const quests = parts.flatMap(c => c.quests), dialogues = parts.flatMap(c => c.dialogues);
const quest = id => quests.find(q => q.id === 'v2story.' + id);
const diagnostic = (t, scene, receipt) => t.diagnostic('CHAPTER_RECEIPT ' + JSON.stringify({authority: 'online', scene, ...receipt}));
async function openHelperScene(t, f, q) {
  const previous = globalThis.document, doc = createDom();
  globalThis.document = doc;
  const requests = [];
  let snapshot = await f.get('/v1/quest3/state');
  const intent = async ({kind, targetId, optionId}) => {
    assert.equal(targetId, q.id);
    const result = await f.intent(q, kind, optionId);
    requests.push({kind, targetId, optionId, status: result.status});
    return {ok: result.status === 200, data: result.body, error: result.body.error};
  };
  const qnet = {intent, state: () => snapshot, sync: async () => ({ok: true, data: await f.get('/v1/quest3/state')}),
    catalog: async () => ({ok: true, data: await f.get('/v1/quest3/catalog')})};
  const view = createV2StoryView({ctx: {signs: [], quest3Content: {dialogues: {dialogues}},
    v2StoryData: {chapters}, dayNight: {hours: 19}, pState: {pos: {x: 0, z: 0}}},
    host: doc.body, qnet, catalog: () => [q], progress: () => snapshot.progress, receive: data => {snapshot = data;},
    refresh() {}, lang: () => 'vi'});
  t.after(() => {view.destroy(); globalThis.document = previous;});
  view.show(q.id);
  return {view, requests, invite: name => view.element.querySelectorAll('button').find(button => button.textContent === 'Mời ' + name).onclick()};
}
async function launch(t, over = {}) {
  const dir = await mkdtemp(join(tmpdir(), 'g13story1-'));
  const opts = {INVITE_REQUIRED: 'false', QUEST3_ENABLED: 'true', TRANSPORT: 'ws', HP_VOICE_ENABLED: 'false', DATA_DIR: dir, ...over};
  const s = await bootTestServer(opts, {config: {...testConfig(opts), v2: {enabled: true}}});
  t.after(async () => {await s.app.stop(); await rm(dir, {recursive: true, force: true});});
  const login = await guest(s, 'ThoCang');
  let {c} = await connectPlayer(s, 'ThoCang', {auth: login});
  t.after(() => c.close());
  await c.op(S2C.SNAPSHOT);
  const reconnect = async () => {
    await c.close();
    ({c} = await connectPlayer(s, 'ThoCang', {auth: login}));
    await c.op(S2C.SNAPSHOT);
  };
  const account = login.account.id, db = s.app.db, store = createQuest3Store(db);
  const origin = s.app.get('v2origin');
  const auth = {authorization: 'Bearer ' + login.accessToken};
  const get = async path => {const r = await fetch(s.game + path, {headers: auth}); assert.equal(r.status, 200, path); return r.json();};
  const cmd = (path, body) => post(s, path, body, auth);
  const row = q => db.one('SELECT status,step_id,counters,event_ids,choices,revision FROM quest_progress WHERE account_id=$1 AND quest_id=$2', [account, q.id]);
  const completePrior = async q => {
    const previous = quests.find(item => item.id === q.requires.questDone);
    if (previous && !await row(previous)) await store.saveProgress(account, {questId: previous.id, version: previous.version, status: 'done',
      stepId: null, counters: {}, eventIds: [], choices: {definition: previous}});
  };
  const resume = async (q, step, extra = {}) => {
    await completePrior(q);
    return store.saveProgress(account, {questId: q.id, version: q.version, status: 'active', stepId: step.id, counters: {}, eventIds: [],
    choices: {definition: q, dialogueDefinitions: pinStoryDialogues(q, dialogues), startedAt: 1, stepStartedAt: s.app.nowMs(), ...extra}});
  };
  const wallet = async () => Number((await db.one('SELECT balance FROM wallet_ledger WHERE account_id=$1 ORDER BY id DESC LIMIT 1',[account]))?.balance ?? 0);
  const fund = amount => db.tx(async q => {
    for (let n = 0; n < amount; n += 1500000) await ledger(q, account, 'chapter_funds_' + n, 'fixture', Math.min(1500000, amount - n));
  });
  const time = at => {s.app.nowMs = () => at;};
  let reqId = 0;
  async function intent(q, kind, optionId, sessionRevision) {
    sessionRevision ??= (await get('/v1/quest3/state')).revision;
    return cmd('/v1/quest3/intent', {kind, targetId: q.id, sessionRevision, reqId: ++reqId, ...(optionId ? {optionId} : {})});
  }
  return {s, db, account, store, origin, get, cmd, row, completePrior, resume, wallet, fund, time, intent, reconnect};
}
async function pay(f, jobId) {
  const offerId = crypto.randomUUID(), wage = 30000, xp = 40;
  await f.store.offerContract(f.account, {offerId, jobId, route: [], expiresAt: new Date(Date.now() + 600000)});
  await f.store.acceptContract(f.account, offerId);
  await f.store.finishContract(f.account, offerId, {expectedRevision: 1, wage, xp, idempotencyKey: 'job:' + offerId});
  return {accountId: f.account, jobId, offerId, amount: wage, xp};
}
test('ch1.s02 refuses a paid jobs3 shift in the same group as the first paid contract', async t => {
  const f = await launch(t);
  await pay(f, 'shipper');
  const q = quest('ch1.s02'), step = q.steps.find(s => s.kind === 'job');
  await f.resume(q, step);
  const paid = await pay(f, 'taxi');
  const state = await f.get('/v1/quest3/state');
  assert.equal(state.v2Facts?.ranks?.taxi, 'hoc_viec');
  assert.ok(state.completedQuests.includes(q.requires.questDone));
  await f.origin.consumeEvent('v2.legacy.jobs3.shift_paid', paid);
  assert.equal((await f.row(q)).step_id, step.id, 'changing from delivery to taxi is still transport');
});

// Pose samples enter the production world adapter; HTTP commands still have
// to satisfy its target, dwell, schedule, dialogue, and revision checks.
async function finishNarrative(f, q, chosen) {
  const world = f.s.app.get('quest3World'), session = f.s.app.get('sessions').byAccount.get(f.account);
  let revision;
  for (let i = 0; i < 120; i++) {
    const p = await f.row(q), step = q.steps.find(s => s.id === p.step_id);
    if (p.status !== 'active' || !['talk','choice','goto'].includes(step?.kind)) return;
    const d = p.choices.dialogue?.stepId === step.id && p.choices.dialogue.nodeId && p.choices.dialogue;
    const branch = step.anyOf?.[0] ?? step;
    const options = d && p.choices.dialogueDefinition.nodes.find(n => n.id === d.nodeId).options;
    const optionId = options ? (options.find(o => o.id === chosen) ?? options[0]).id : branch !== step ? 'branch.' + branch.id : undefined;
    const target = d?.target ?? branch.target ?? q.giver;
    const point = world.resolveTarget(target);
    assert.ok(point, step.id + '/' + JSON.stringify(target));
    Object.assign(session.entity, {x: point.x, z: point.z});
    session.lastAcceptT = f.s.app.nowMs(); world.eventsForState(session);
    f.time(f.s.app.nowMs() + 1100); session.lastAcceptT = f.s.app.nowMs(); world.eventsForState(session);
    const response = await f.intent(q, d ? 'choice' : branch.kind, optionId, revision);
    assert.equal(response.status, 200, JSON.stringify({step: step.id, error: response.body?.error}));
    revision = response.body.revision;
  }
  assert.fail('dialogue did not terminate');
}
async function claim(f, q) {
  assert.equal((await f.row(q)).status, 'done');
  const count = async () => Number((await f.db.one(`SELECT count(*) n FROM quest_progress WHERE account_id=$1
    AND quest_id=$2 AND status='claimed' AND claimed_at IS NOT NULL`, [f.account, q.id])).n);
  const claims = [await count()];
  const before = await f.wallet(), state = await f.get('/v1/quest3/state');
  const body = {kind: 'claim', targetId: q.id, sessionRevision: state.revision, reqId: 65000};
  assert.equal((await f.cmd('/v1/quest3/intent', body)).status, 200);
  claims.push(await count());
  assert.equal((await f.cmd('/v1/quest3/intent', body)).status, 200);
  assert.equal((await f.row(q)).status, 'claimed');
  assert.equal((await f.intent(q, 'claim')).status, 403);
  claims.push(await count());
  assert.deepEqual(claims, [0, 1, 1]);
  assert.equal(await f.wallet(), before);
  return {claims, claimBalance: [before, await f.wallet()]};
}
test('ch1 counts a paid different group from this account only, then claims via Quest3 HTTP', async t => {
  const f = await launch(t);
  assert.equal((await f.cmd('/v1/origin/choose', {origin: 'tho_cang', reqId: 1})).status, 200);
  await pay(f, 'shipper');
  const q = structuredClone(quest('ch1.s02')), step = q.steps.find(s => s.kind === 'job');
  delete step.fact.chapterShift;
  q.version = contentVersion(q);
  await f.resume(q, step);
  await f.store.offerContract(f.account, {offerId: crypto.randomUUID(), jobId: 'guide', route: [], expiresAt: new Date(Date.now() + 600000)});
  await f.get('/v1/quest3/state');
  assert.equal((await f.row(q)).step_id, step.id);
  const other = await guest(f.s, 'KhachBien');
  await pay({...f, account: other.account.id}, 'quancoc');
  await f.get('/v1/quest3/state'); assert.equal((await f.row(q)).step_id, step.id);
  await pay(f, 'quancoc');
  await f.reconnect();
  await f.get('/v1/quest3/state');
  assert.notEqual((await f.row(q)).step_id, step.id);
  f.time(Math.ceil(f.s.app.nowMs() + realMsUntilGameHour(f.s.app.nowMs(), 10)));
  await finishNarrative(f, q);
  diagnostic(t, q.id, {groups: ['transport', 'food'], ...await claim(f, q)});
});
function atTarget(f, target) {
  const world = f.s.app.get('quest3World'), point = world.resolveTarget(target);
  assert.ok(point, JSON.stringify(target));
  const player = f.s.app.get('sessions').byAccount.get(f.account);
  Object.assign(player.entity, {x: point.x, z: point.z});
  player.lastAcceptT = f.s.app.nowMs();
  world.eventsForState(player);
}
for (const wasValid of [false, true]) test('historic Ch1 HTTP claim checks the original settled receipt, valid = ' + wasValid, async t => {
  const f = await launch(t), q = structuredClone(quest('ch1.s02')), step = q.steps.find(s => s.kind === 'job');
  delete step.fact.chapterShift; q.version = contentVersion(q);
  await pay(f, 'shipper'); await f.resume(q, step);
  const oldReceipt = await pay(f, wasValid ? 'quancoc' : 'taxi');
  const id = 'bus:v2.legacy.jobs3.shift_paid:' + oldReceipt.offerId, p = await f.row(q);
  await f.store.saveProgress(f.account, {questId: q.id, version: q.version, status: 'done', stepId: null,
    counters: {[step.id]: 1}, eventIds: [id], choices: {...p.choices, stepStartedAt: f.s.app.nowMs()}}, {expectedRevision: Number(p.revision)});
  await f.reconnect();
  const state = await f.get('/v1/quest3/state');
  assert.equal(state.completedQuests.includes(q.id), wasValid);
  if (!wasValid) {
    assert.equal((await f.intent(q, 'claim')).status, 403);
    await pay(f, 'quancoc');
    await f.get('/v1/quest3/state');
  }
  const row = await f.row(q), proof = row.choices.chapterShiftReceipt;
  assert.equal(proof === id, wasValid);
  assert.equal(row.event_ids.filter(e => e === proof).length, 1);
  diagnostic(t, q.id, {historicDone: true, wasValid, ...await claim(f, q)});
});
function transportEngine(f) {
  const spec = fixture(), bundle = createTransportServer({tables: jobTables, fleetTables, transportTable: spec.table, ...spec.ports});
  const context = {...spec.ctx, canPlay: true, age: '18+', accountCreatedAt: Date.now() - 7*86400000, playedMinutesToday: 0, jobIdleMs: 0};
  const jobs = createJobs4({db: f.db, tables: jobTables, ...bundle, now: () => f.s.app.nowMs(),
    authority: {context: () => context}, playtime: {usedTodayS: () => 0}});
  const drive = async offer => {
    await jobs.accept(f.account, {taskId: offer.taskId, reqId: 2}, context);
    const events = recording(offer.task);
    f.time(f.s.app.nowMs() + Math.ceil(events.at(-1).atMs) + 1);
    context.position = events.findLast(e => e.kind === 'tel').payload;
    const body = {taskId: offer.taskId, events, reqId: 3}, result = await jobs.finish(f.account, body, context);
    assert.ok(result.valid && result.money > 0, JSON.stringify(result));
    assert.equal((await jobs.finish(f.account, body, context)).replay, true);
    context.position = {x: 0, z: 0};
    return result.money;
  };
  return {jobs, context, drive};
}
test('new student plays Ch0 then visits three G16 landmarks and changes job group in Ch1', async t => {
  const f = await launch(t), opening = chapters.find(c => c.id === 'ch0_sinh_vien');
  const morning = Date.now() - 2 * GAME_DAY_S * 1000;
  const day = at => Math.ceil(at + realMsUntilGameHour(at, 10));
  f.time(day(morning));
  assert.equal((await f.cmd('/v1/origin/choose', {origin: opening.origin, reqId: 1})).status, 200);
  for (const scene of opening.scenes) {
    const q = quest(scene.id);
    atTarget(f, q.giver);
    const started = await f.intent(q, 'start');
    assert.equal(started.status, 200, q.id + '/' + started.body.error);
    await finishNarrative(f, q);
    const p = await f.row(q), step = q.steps.find(s => s.id === p.step_id);
    if (step?.kind === 'job') {
      await pay(f, 'quancoc');
      f.time(day(Date.now()));
      await f.get('/v1/quest3/state');
      await finishNarrative(f, q);
    } else if (step?.kind === 'own') {
      assert.equal((await f.cmd('/v1/homes/v2/act', {action: 'rent', houseId: 'room', requestId: crypto.randomUUID()})).status, 200);
      await f.get('/v1/quest3/state');
      atTarget(f, q.steps.find(s => s.kind === 'consume').target);
      assert.equal((await f.intent(q, 'meal', 'banh_mi_que')).status, 200);
      await finishNarrative(f, q);
    }
    const result = await claim(f, q);
    diagnostic(t, q.id, {newPlayer: true, origin: opening.origin, ...result});
    await f.reconnect();
  }
  assert.equal((await f.get('/v1/quest3/state')).v2Gates.ch1, true);
  for (const q of [quest('ch1.s01'), quest('ch1.s02')]) {
    f.time(day(f.s.app.nowMs()));
    atTarget(f, q.giver);
    const result = await f.intent(q, 'start');
    assert.equal(result.status, 200, q.id + '/' + result.body.error);
    await finishNarrative(f, q);
    const p = await f.row(q), step = q.steps.find(s => s.id === p.step_id);
    if (step?.kind === 'v2_bus') {
      const places = Object.values(loadSoCatalog().places).filter(p => p.kind === 'landmark' && !p.waiting).slice(0, 3);
      const ids = places.map(place => place.id);
      assert.equal(ids.length, 3);
      const seen = await f.cmd('/v1/so', {action: 'import', ids, requestId: crypto.randomUUID()});
      assert.equal(seen.status, 200, seen.body.error);
      await f.get('/v1/quest3/state');
      assert.equal((await f.row(q)).counters[step.id] ?? 0, 0);
      for (const [i, place] of places.entries()) {
        const session = f.s.app.get('sessions').byAccount.get(f.account);
        Object.assign(session.entity, {x: place.x, z: place.z});
        session.lastAcceptT = f.s.app.nowMs();
        const body = {action: 'visit', entryId: place.id, requestId: crypto.randomUUID()};
        const visit = await f.cmd('/v1/so', body);
        assert.equal(visit.status, 200, place.id + '/' + visit.body.error);
        assert.equal((await f.cmd('/v1/so', body)).status, 200);
        await f.get('/v1/quest3/state');
        assert.equal((await f.row(q)).counters[step.id], i + 1);
      }
      await finishNarrative(f, q);
      assert.equal((await f.row(q)).step_id, q.steps.find(s => s.kind === 'job').id);
      const {jobs, context, drive} = transportEngine(f);
      const offer = (await jobs.offers(f.account, context)).find(o => o.jobId === 'xe_om');
      const wage = await drive(offer);
      await f.reconnect();
      await f.get('/v1/quest3/state');
      f.time(day(f.s.app.nowMs()));
      await finishNarrative(f, q);
      diagnostic(t, q.id, {newPlayer: true, landmarks: ids, groups: ['food', 'transport'], wage, ...await claim(f, q)});
    } else await claim(f, q);
  }
});

for (const chapter of chapters.filter(c => c.chapter === 0)) test(chapter.id + ' rents one room, eats at the authored place, and claims once', async t => {
  const f = await launch(t), q = quest(chapter.id + '.s03');
  const step = q.steps.find(s => s.kind === 'own'), meal = q.steps.find(s => s.kind === 'consume');
  assert.equal((await f.cmd('/v1/origin/choose', {origin: chapter.origin, reqId: 1})).status, 200);
  const previous = quest(chapter.id + '.s02');
  await f.store.saveProgress(f.account, {questId: previous.id, version: previous.version, status: 'done', stepId: null,
    choices: {definition: previous}, counters: {}, eventIds: []});
  f.time(Math.ceil(f.s.app.nowMs() + realMsUntilGameHour(f.s.app.nowMs(), 10)));
  atTarget(f, q.giver);
  const started = await f.intent(q, 'start');
  assert.equal(started.status, 200, started.body.error);
  await finishNarrative(f, q);
  const leaseCount = async () => Number((await f.db.one("SELECT count(*) n FROM game.v2_home_owned WHERE account_id=$1 AND house_id='room' AND hold='rent'", [f.account])).n);
  const body = {action: 'rent', houseId: 'room', requestId: crypto.randomUUID()};
  const other = await guest(f.s, 'PhongBen'), {c} = await connectPlayer(f.s, 'PhongBen', {auth: other});
  try {
    await c.op(S2C.SNAPSHOT);
    assert.equal((await post(f.s, '/v1/homes/v2/act', body, {authorization: 'Bearer ' + other.accessToken})).status, 200);
  } finally {await c.close();}
  await f.get('/v1/quest3/state');
  assert.equal(await leaseCount(), 0);
  assert.equal((await f.row(q)).step_id, step.id);
  const before = await f.wallet();
  assert.equal((await f.cmd('/v1/homes/v2/act', body)).status, 200);
  await f.reconnect();
  assert.equal((await f.cmd('/v1/homes/v2/act', body)).status, 200);
  await f.get('/v1/quest3/state');
  assert.equal((await f.row(q)).counters[step.id], 1);
  assert.equal(await leaseCount(), 1);
  assert.equal(await f.wallet(), before);
  const foodId = 'banh_da_cua', order = () => f.intent(q, 'meal', foodId);
  atTarget(f, {landmarkId: 'lake'});
  assert.equal((await order()).status, 403);
  atTarget(f, meal.target);
  if (before < 15000) assert.equal((await order()).body.error, 'insufficient_funds');
  await f.fund(80000);
  const playtime = f.s.app.get('playtime'), today = f.s.app.nowMs(), costs = f.s.app.get('dailyCosts'), rentBefore = await f.wallet(), balances = [rentBefore];
  let seconds = 599;
  f.s.app.replace('playtime', {...playtime, usedTodayS: () => seconds});
  assert.deepEqual(await costs.run(f.account, today), {charge: [], short: []});
  seconds = 600;
  for (let i = 0; i < 4; i++) {
    const day = today + i * 86400000, charge = await costs.run(f.account, day);
    assert.deepEqual(await costs.run(f.account, day), charge);
    balances.push(await f.wallet());
  }
  assert.deepEqual(balances, [rentBefore, rentBefore, rentBefore, rentBefore, rentBefore - jobTables.houses.rows.find(h => h.id === 'room').rentPerPlayedDay]);
  const mealBefore = await f.wallet();
  assert.equal((await f.intent(q, 'claim')).status, 403);
  atTarget(f, meal.target);
  const eaten = await order();
  assert.equal(eaten.status, 200, eaten.body.error);
  assert.equal((await order()).status, 200);
  assert.equal(await f.wallet(), mealBefore - 15000);
  assert.equal((await f.row(q)).counters[meal.id], 1);
  const needs = await f.db.one("SELECT intent FROM v2_needs_receipts WHERE account_id=$1 AND key=$2", [f.account, 'meal:' + q.id + ':' + meal.id]);
  assert.equal(needs.intent.id, foodId);
  await finishNarrative(f, q);
  diagnostic(t, q.id, {balances, leases: [0, 1, await leaseCount()], meal: [mealBefore, await f.wallet()], ...await claim(f, q)});
});
test('historic Ch0 completion waits for a room lease from the same account', async t => {
  const f = await launch(t), q = structuredClone(quest('ch0_sinh_vien.s03'));
  const step = q.steps.find(s => s.kind === 'own');
  step.fact.what = 'room'; q.version = contentVersion(q);
  await f.completePrior(q);
  const dialogue = {nodeId: null, selected: []};
  await f.store.saveProgress(f.account, {questId: q.id, version: q.version, cycle: 'once', status: 'done',
    stepId: null, choices: {definition: q, dialogue}, counters: {[step.id]: 1}, eventIds: []});
  await f.reconnect();
  assert.equal((await f.intent(q, 'claim')).status, 403);
  const before = await f.wallet(), body = {action: 'rent', houseId: 'room', requestId: crypto.randomUUID()};
  assert.equal((await f.cmd('/v1/homes/v2/act', body)).status, 200);
  assert.equal((await f.cmd('/v1/homes/v2/act', body)).status, 200);
  assert.equal((await f.cmd('/v1/homes/v2/act', {action: 'move_out_rental', requestId: crypto.randomUUID()})).status, 200);
  assert.equal(await f.db.one("SELECT 1 FROM game.v2_home_owned WHERE account_id=$1 AND house_id='room'", [f.account]), null);
  await f.get('/v1/quest3/state');
  assert.deepEqual((await f.row(q)).choices.dialogue, dialogue);
  assert.equal((await f.row(q)).choices.chapterLeaseReceipt, 'home:' + body.requestId);
  assert.equal(await f.wallet(), before);
  diagnostic(t, q.id, {historicRoom: true, movedOut: true, leaseRequests: [0, 1, 1], ...await claim(f, q)});
});
for (const owned of [true, false]) test('ch2 uses G9 purchase and a scored G5 task, initially owned = ' + owned, async t => {
  const f = await launch(t), q = structuredClone(quest('ch2.s02')), step = q.steps.find(s => s.kind === 'job');
  f.time(Math.ceil(f.s.app.nowMs() + realMsUntilGameHour(f.s.app.nowMs(), 8)));
  const {jobs, context, drive} = transportEngine(f);
  await f.fund(2500000);
  const count = async () => Number((await f.db.one('SELECT count(*) n FROM v2_fleet_vehicles WHERE account_id=$1', [f.account])).n);
  const licenceRank = account => f.db.query("INSERT INTO v2_job_xp(account_id,job_id,xp,level) VALUES($1,'xe_tai',10500,10) ON CONFLICT(account_id,job_id) DO UPDATE SET xp=10500,level=10", [account]);
  const buy = async () => {
    const purchase = {action: 'buy', kind: 'motorbike', requestId: 'chapter_bike'};
    const lic = await f.cmd('/v1/fleet', {action: 'licence', requestId: 'chapter_licence'}); assert.equal(lic.status, 200, lic.body.error);
    const first = await f.cmd('/v1/fleet', purchase); assert.equal(first.status, 200, first.body.error);
    assert.deepEqual((await f.cmd('/v1/fleet', purchase)).body, first.body);
  };
  if (owned) {await licenceRank(f.account); await buy();}
  const initial = await count(), balances = [await f.wallet()];
  if (owned) {
    await f.completePrior(q); atTarget(f, q.giver);
    assert.equal((await f.intent(q, 'start')).status, 200);
    await finishNarrative(f, q);
  } else {
    delete step.fact.chapterShift; q.version = contentVersion(q);
    await f.resume(q, step);
  }
  const rental = await drive((await jobs.offers(f.account, context)).find(o => o.jobId === 'taxi'));
  await f.get('/v1/quest3/state'); assert.equal((await f.row(q)).step_id, step.id);
  await f.db.query("INSERT INTO v2_job_xp(account_id,job_id,xp,level) VALUES($1,'xe_om',800,4) ON CONFLICT(account_id,job_id) DO UPDATE SET xp=800,level=4", [f.account]);
  if (!owned) {
    const wrong = await guest(f.s, 'XeBen');
    assert.equal(await count(), 0);
    assert.equal((await f.cmd('/v1/fleet', {action: 'licence', requestId: 'chapter_too_early'})).body.error, 'licence_rank_required');
    await licenceRank(wrong.account.id);
    await f.db.tx(tx => ledger(tx, wrong.account.id, 'bike_funds', 'fixture', 1500000));
    await f.s.app.get('fleet').transact(wrong.account.id, {action: 'licence', requestId: 'other_licence'});
    await f.s.app.get('fleet').transact(wrong.account.id, {action: 'buy', kind: 'motorbike', requestId: 'other_bike'});
    assert.equal((await jobs.offers(f.account, context)).find(o => o.jobId === 'xe_om').available, false);
    await licenceRank(f.account); await buy(); f.time(f.s.app.nowMs() + 21*60000);
  }
  const offer = (await jobs.offers(f.account, context)).find(o => o.jobId === 'xe_om');
  assert.equal(offer.available, true, JSON.stringify(offer));
  await f.get('/v1/quest3/state'); assert.equal((await f.row(q)).step_id, step.id);
  const wage = await drive(offer); balances.push(await f.wallet());
  await f.reconnect(); await f.get('/v1/quest3/state');
  assert.equal((await f.row(q)).counters[step.id], 1);
  assert.equal(await count(), 1);
  await finishNarrative(f, q);
  diagnostic(t, q.id, {owned, vehicles: [initial, 1, await count()], balances, wage, rental, ...await claim(f, q)});
});
test('ch2 distinguishes the G5 supplied truck from a matching vehicle owned by this account', async t => {
  const f = await launch(t), q = quest('ch2.s02'), step = q.steps.find(s => s.kind === 'job');
  await f.fund(2500000);
  await f.db.query("INSERT INTO v2_job_xp(account_id,job_id,xp,level) VALUES($1,'taxi',10500,10)", [f.account]);
  const fleet = body => f.cmd('/v1/fleet', body);
  assert.equal((await fleet({action: 'licence', requestId: 'trike_licence'})).status, 200);
  assert.equal((await fleet({action: 'buy', kind: 'ba_gac', requestId: 'own_trike'})).status, 200);
  await f.resume(q, step);
  const before = await f.wallet(), {jobs, context, drive} = transportEngine(f);
  const wage = await drive((await jobs.offers(f.account, context)).find(o => o.jobId === 'xe_tai'));
  await f.get('/v1/quest3/state');
  assert.equal((await f.row(q)).step_id, step.id);
  assert.equal((await f.intent(q, 'claim')).status, 403);
  const holdings = await f.db.query('SELECT kind FROM v2_fleet_vehicles WHERE account_id=$1', [f.account]);
  assert.deepEqual(holdings.rows.map(v => v.kind), ['ba_gac']);
  const after = await f.wallet();
  assert.equal(after - before, wage);
  assert.equal((await fleet({action: 'buy', kind: 'motorbike', requestId: 'trike_next_bike'})).status, 200);
  await f.db.query("INSERT INTO v2_job_xp(account_id,job_id,xp,level) VALUES($1,'xe_om',800,4) ON CONFLICT(account_id,job_id) DO UPDATE SET xp=800,level=4", [f.account]);
  f.time(Math.ceil(f.s.app.nowMs() + realMsUntilGameHour(f.s.app.nowMs(), 8)));
  const bikeWage = await drive((await jobs.offers(f.account, context)).find(o => o.jobId === 'xe_om'));
  await f.get('/v1/quest3/state');
  await finishNarrative(f, q);
  diagnostic(t, q.id, {initialVehicle: 'ba_gac', jobProvided: 'xe_tai', truckWage: wage,
    workerShift: bikeWage, balances: [before, after, await f.wallet()], vehicles: [1, 2], ...await claim(f, q)});
});
test('ch3 and ch4 HTTP gates read the account relationships, scored shifts and distinct groups', async t => {
  const f = await launch(t);
  const snapshot = async () => {const {ch3, ch4} = (await f.get('/v1/quest3/state')).v2Gates; return [ch3, ch4];};
  assert.deepEqual(await snapshot(), [false, false]);
  for (const npc of ['npc.n21_chi_yen', 'npc.n23_co_thoa', 'npc.n24_co_ngan']) {
    await f.db.query('INSERT INTO v2_npc_rel(account_id,npc_id,points) VALUES($1,$2,260)', [f.account, npc]);
  }
  const job = id => f.db.query(`INSERT INTO v2_job_xp(account_id,job_id,xp,level) VALUES($1,$2,800,4)
    ON CONFLICT(account_id,job_id) DO UPDATE SET xp=800,level=4`, [f.account, id]);
  await job('xe_om'); await job('giao_hang');
  const shifts = (first, last) => f.db.query(`INSERT INTO v2_jobs4_task(account_id,task_id,job_id,rank,seed,task,status,valid,quality,expires_at,min_duration_s)
    SELECT $1,'j4:'||gen_random_uuid(),'xe_om','tho','matrix','{}','done',true,1,now(),0 FROM generate_series($2::int,$3::int) i`, [f.account, first, last]);
  await shifts(1, 9);
  assert.deepEqual(await snapshot(), [false, false]);
  await shifts(10, 10);
  assert.deepEqual(await snapshot(), [true, false]);
  await job('phu_bep');
  assert.deepEqual(await snapshot(), [true, true]);
  diagnostic(t, 'ch3/ch4', {qualityShifts: [9, 10], relationships: 3, workerGroups: [1, 2], gates: await snapshot()});
});
for (const legacy of [false, true]) test('ch5 HTTP commits one eligible alternate, historical done = ' + legacy, async t => {
  const f = await launch(t), q = structuredClone(quest('ch5.s03')), prefix = 'ch5.s03.c1.', npc = 'npc.n23_co_thoa';
  const invite = option => f.intent(q, 'hire', prefix + option);
  const hireCount = async () => Number((await f.db.one("SELECT count(*) n FROM v2_shop4_commands WHERE account_id=$1 AND intent->>'kind'='helper_npcs'", [f.account])).n);
  const choice = q.steps.find(s => dialogues.find(d => d.id === s.dialogueId)?.nodes.some(n => n.id === 'ch5.s03.c1'));
  if (legacy) { q.steps.pop(); q.version = contentVersion(q); }
  f.time(Math.ceil(f.s.app.nowMs() + realMsUntilGameHour(f.s.app.nowMs(), 10)));
  if (legacy) {
    await f.resume(q, choice);
    const p = await f.row(q);
    await f.store.saveProgress(f.account, {questId: q.id, version: q.version, status: 'done', stepId: null,
      counters: p.counters, eventIds: p.event_ids, choices: {...p.choices, v2Effects: [{optionId: prefix + 'a',
        effects: q.v2.effects[prefix + 'a'], status: 'pending'}]}}, {expectedRevision: Number(p.revision)});
    await f.reconnect();
  } else {
    await f.completePrior(q); atTarget(f, q.giver);
    assert.equal((await f.intent(q, 'start')).status, 200);
    await finishNarrative(f, q, prefix + 'a');
    assert.equal((await f.row(q)).choices.preferredHelper, 'npc.n21_chi_yen');
  }
  const next = quest('ch5.s04');
  assert.equal((await f.get('/v1/quest3/state')).completedQuests.includes(q.id), false);
  atTarget(f, next.giver);
  assert.equal((await f.intent(next, 'start')).status, 403);
  const now = f.s.app.nowMs(), evening = Math.ceil(now + realMsUntilGameHour(now, 19));
  f.time(evening);
  const rel = points => f.db.query('INSERT INTO v2_npc_rel(account_id,npc_id,points) VALUES($1,$2,$3) ON CONFLICT(account_id,npc_id) DO UPDATE SET points=$3', [f.account, npc, points]);
  await rel(260); assert.equal((await invite('b')).status, 409);
  await f.fund(45000000);
  const shop = (kind, more = {}) => f.cmd('/v1/shop4/command', {kind, requestId: crypto.randomUUID(), ...more});
  for (let i = 0; i < 3; i++) assert.equal((await shop('upgrade')).status, 200);
  const lot = jobTables.shops.lots.find(l => l.kind === 'stall').id;
  assert.equal((await shop('claim', {lotId: lot, hold: 'rent'})).status, 200);
  assert.equal((await invite('b')).status, 409);
  assert.equal((await shop('helpers', {lotId: lot, count: 1})).status, 200);
  const before = await f.wallet();
  const ui = await openHelperScene(t, f, q);
  await rel(259); await ui.invite('Cô Thoa');
  assert.equal(ui.requests.at(-1).status, 409);
  assert.match(ui.view.element.textContent, /Cửa hàng chưa xác nhận quan hệ Tri kỷ/);
  await rel(260); f.time(now); assert.equal((await invite('b')).body.error, 'helper_unavailable');
  f.time(evening); assert.equal((await invite('a')).body.error, 'helper_unavailable');
  assert.equal(await hireCount(), 0); assert.equal((await f.intent(q, 'claim')).status, 403);
  await ui.invite('Cô Thoa');
  assert.deepEqual(ui.requests.at(-1), {kind: 'hire', targetId: q.id, optionId: prefix + 'b', status: 200});
  await f.reconnect(); assert.equal((await invite('b')).status, 200);
  const saved = await f.row(q);
  const preference = saved.choices.preferredHelper ?? (saved.choices.v2Effects[0].optionId === prefix + 'a' ? 'npc.n21_chi_yen' : null);
  assert.equal(preference, 'npc.n21_chi_yen'); assert.equal(saved.choices.chapterHire.npcId, npc);
  assert.deepEqual((await f.get('/v1/shop4')).places.find(l => l.id === lot).helperNpcIds, [npc]);
  assert.equal(await hireCount(), 1); assert.equal(await f.wallet(), before);
  f.time(Math.ceil(f.s.app.nowMs() + realMsUntilGameHour(f.s.app.nowMs(), 10)));
  atTarget(f, next.giver);
  assert.equal((await f.intent(next, 'start')).status, 200);
  diagnostic(t, q.id, {legacy, points: [259, 260], preferred: preference, hired: npc,
    contracts: [0, 1, await hireCount()], balances: [before, await f.wallet()], ...await claim(f, q)});
});
for (const ready of [false, true]) test('ch6 release flag ' + ready + ' uses registered server configuration and durable completion', async t => {
  const f = await launch(t, {QUEST3_DOSON_READY: String(ready)}), c = chapters.find(ch => ch.id === 'ch6');
  const q = quest(c.scenes.at(-1).id), world = f.s.app.get('quest3World');
  const authority = await f.s.app.get('quest3Authority').context(f.account);
  assert.equal(authority.features.QUEST3_DOSON_READY, ready);
  const releaseFlags = {doson: authority.features.QUEST3_DOSON_READY};
  if (!ready) {
    const registered = regions.zones.find(zone => zone.flag === 'doson');
    assert.deepEqual(chapterZones(['ch6'], regions, {flags: {doson: true}, zoneIds: [registered.id]}, releaseFlags), [],
      'even reported world access cannot open a region disabled in the launcher');
  }
  assert.equal(world.supportsQuest(q), true);
  const state = () => f.get('/v1/quest3/state?doson=1');
  assert.deepEqual((await state()).v2ChapterZones, []);
  await f.completePrior(q);
  f.time(Math.ceil(f.s.app.nowMs() + realMsUntilGameHour(f.s.app.nowMs(), 18)));
  atTarget(f, q.giver);
  const entry = await f.intent(q, 'start');
  assert.equal(entry.status, 200, JSON.stringify(entry.body));
  await finishNarrative(f, q);
  const step = q.steps.find(s => s.kind === 'v2_bus');
  assert.equal((await f.row(q)).step_id, step.id);
  const {at, row} = nextFestival(f.s.app.nowMs());
  const player = f.s.app.get('sessions').byAccount.get(f.account);
  function atMai(time) {
    f.time(time);
    const rain = f.s.app.get('worldclock').weather(time).intensity > .15, pos = maiAt(time, rain);
    Object.assign(player.entity, {x: pos.x, z: pos.z});
    player.lastAcceptT = time;
  }
  atMai(at);
  const reserved = await f.cmd('/v1/street-help/start', {occurrenceId: row.id, requestId: crypto.randomUUID()});
  assert.equal(reserved.status, 200, JSON.stringify(reserved.body));
  const task = reserved.body.task;
  assert.equal(task.jobId, 'nghe_si');
  assert.equal((await f.intent(q, 'claim')).status, 403);
  const submit = {helpId: reserved.body.helpId, requestId: crypto.randomUUID(), events: musicInputs(task)};
  assert.equal((await f.cmd('/v1/street-help/submit', submit)).status, 409);
  assert.equal((await f.row(q)).step_id, step.id);
  atMai(at + task.durationMs);
  const result = await f.cmd('/v1/street-help/submit', submit);
  assert.equal(result.status, 200, JSON.stringify(result.body));
  assert.equal((await f.cmd('/v1/street-help/submit', submit)).body.replayed, true);
  await f.reconnect(); await state();
  assert.equal((await f.row(q)).counters[step.id], 1);
  f.time(Math.ceil(f.s.app.nowMs() + realMsUntilGameHour(f.s.app.nowMs(), 18)));
  await finishNarrative(f, q);
  const claimed = await claim(f, q);
  assert.deepEqual((await state()).v2ChapterZones, [], 'missing earlier scenes');
  for (const scene of c.scenes.slice(0, -2)) {
    const prior = quest(scene.id);
    await f.store.saveProgress(f.account, {questId: prior.id, version: prior.version, status: 'done', stepId: null, choices: {definition: prior}, counters: {}, eventIds: []});
  }
  const zones = (await state()).v2ChapterZones;
  const owner = f.s.app.get('worldV2');
  const access = await f.db.tx(tx => owner.regionAccess?.(tx, f.account));
  assert.deepEqual(access.zoneIds, ready ? ['DS'] : []);
  assert.deepEqual(zones, ready ? ['DS'] : []);
  assert.equal(jobOfferable(tables, {jobId: 'ngu_dan_bien', flags: access.flags}), false);
  await f.reconnect(); assert.deepEqual((await state()).v2ChapterZones, zones);
  diagnostic(t, q.id, {ready, occurrence: row.id, helpId: result.body.receipt.helpId, event: result.body.receipt.eventType, zones, sea: false, ...claimed});
});

test('historic online festival progress past the music step still claims once', async t => {
  const f = await launch(t), q = structuredClone(quest('ch6.s05'));
  q.steps.find(s => s.kind === 'v2_bus').fact = {bus: 'none', from: 'event'};
  q.version = contentVersion(q);
  await f.resume(q, q.steps.at(-1));
  f.time(Math.ceil(f.s.app.nowMs() + realMsUntilGameHour(f.s.app.nowMs(), 18)));
  await finishNarrative(f, q);
  diagnostic(t, q.id, {historicAfterFestival: true, ...await claim(f, q)});
});
