await import('../../tests/net/register.mjs');
// AOR T2 a–n. Real PGlite/feature-on boot; direct createChat uses a fake clock.
// h uses fresh targets per report path; j reuses the reporters on a DIFFERENT SAY target
// after REPORT_RATE_MS, avoiding REPORT_DUP_MS without expiring the evidence.
const {test, before, after} = await import('node:test');
const {default: assert} = await import('node:assert/strict');
const {readFileSync} = await import('node:fs');
const {bootTestServer} = await import('./helpers/client.mjs');
const {makeAccount, fakeClock, recordingBus, session} = await import('./helpers/safety.mjs');
const {FEATURES} = await import('../src/main.js');
const {register: registerMatch} = await import('../src/game/match4v4/index.js');
const {createPartyRoute} = await import('../src/game/match4v4/party.js');
const {register: registerDm} = await import('../src/social/dm.js');
const {createChat, POLICY} = await import('../src/chat/index.js');
const {CAPS, CHANNEL, CHAT_CODE, REPORT_CODE} = await import('../../js/shared/protocol.js');
const {decodeS2C} = await import('../../js/shared/codec.js');
const {presetId} = await import('../../js/shared/quickchat.js');

const quick = JSON.parse(readFileSync(new URL('../../content/match4v4/quick.json', import.meta.url)));
const GO = 'Đồng lòng nào!', FREE = 'Mình đang đứng ở bến Tam Bạc, cậu rảnh thì qua nhé';
let app, db, serial = 0;
before(async () => {
  ({app} = await bootTestServer({INVITE_REQUIRED: 'false', HP_VOICE_CREDENTIALS: 'does-not-exist-m4-test.json'}, {
    features: FEATURES.map(([name, mod]) => [name, name === 'game/match4v4'
      ? {register: a => registerMatch(a, {env: {HPW_LT4V4: '1'}, test: true})} : mod]),
  }));
  db = app.db;
});
after(async () => { await app.stop('AOR PARTY'); });

async function fixture({free = false, extra = {}} = {}) {
  const now = fakeClock(Date.now()), bus = recordingBus(), warnings = [], received = [], people = [];
  for (let i = 0; i < 7; i++) {
    const name = `AOR${++serial}#0001`, id = await makeAccount(db, name);
    await db.query("UPDATE accounts SET age_band=$2, created_at=now()-interval '9 days', trust_l1_at=now()-interval '8 days' WHERE id=$1", [id, free ? '18+' : '14-15']);
    people.push(session(id, name, {netId: serial, channel: 1, ageBand: free ? '18+' : '14-15', state: 'active',
      caps: CAPS.SOCIAL1 | CAPS.M4, conn: {}, entity: {netId: serial, x: 0, z: 0, channel: 1},
      trust: {level: 2, caps: {freeSay: free, freeBench: free, freeDm: free, dm: true, readFree: free}},
      ip: `203.0.113.${i + 10}`}));
  }
  const [a, b, opponent, spectator, outsider, limbo, legacy] = people;
  limbo.conn = null; limbo.state = 'limbo'; legacy.caps = CAPS.SOCIAL1;
  let mode = 1, seated = true, result = false, chat;
  const team = [a, b, limbo, legacy];
  const social = {
    blocked(s, r) { return !!(s.blocked?.has(r.accountId) || r.blocked?.has(s.accountId)
      || chat.blocks(s.accountId)?.has(r.accountId) || chat.blocks(r.accountId)?.has(s.accountId)); },
    send(s, bytes) { received.push({s, m: decodeS2C(bytes)}); },
    capsOn: s => !!(s?.conn && (s.caps & CAPS.SOCIAL1)),
    sessionOf: id => people.find(s => s.accountId === id && s.conn && s.state === 'active'),
  };
  const route = createPartyRoute({social, quick, membership: id => seated && !result && team.some(s => s.accountId === id)
    ? {key: 'l1:0', mode, team} : null});
  const svc = {partyCheck: (s, text) => route.check(s, text)};
  chat = createChat({db, now, bus, log: {info() {}, warn: (...args) => warnings.push(args)}, match4v4: () => svc, ...extra});
  await chat.init();
  for (const p of people) await chat.loadAccount(p.accountId);
  // Observe the actual record objects without adding a production inspection API.
  // handle's record phase is synchronous: restore push BEFORE awaiting its promise.
  function handle(s, channel, text, ctx) {
    const push = Array.prototype.push, records = [];
    let pending;
    Array.prototype.push = function (...items) {
      for (const l of items) if (l?.accountId === s.accountId && Number.isInteger(l.ref) && 'action' in l && 'channel' in l) push.call(records, l);
      return push.apply(this, items);
    };
    try { pending = chat.handle(s, channel, text, ctx); }
    finally { Array.prototype.push = push; }
    return pending.then(res => ({res, records}));
  }
  async function send(s = a, text = GO, ctxOverride = null) {
    const rt = route.route(s, {text});
    if (!rt.ok) return {res: rt, records: []};
    const out = await handle(s, CHANNEL.PARTY, text, ctxOverride || rt.ctx);
    if (out.res.ok) route.deliver(s, rt, {text: out.res.deliverText, shadow: out.res.shadow, ref: out.res.ref});
    return {...out, rt};
  }
  async function report(who, target = a, ref = 0) {
    const res = await chat.report(who, target?.accountId ?? null, 2, ref);
    assert.equal(res.code, REPORT_CODE.OK);
    return db.one('SELECT * FROM reports WHERE id=$1', [res.reportId]);
  }
  return {a, b, opponent, spectator, outsider, limbo, legacy, people, team, chat, route, svc, social, now, bus,
    warnings, received, handle, send, report, mode: n => {mode = n;}, seated: v => {seated = v;}, result: v => {result = v;}};
}
function delivered(f, who) { return f.received.filter(r => r.s === who && r.m.channel === CHANNEL.PARTY); }
async function positive(f) {
  const out = await f.send();
  assert.equal(out.res.ok, true, 'server-validated PARTY must pass chat.handle');
  assert.equal(delivered(f, f.b).length, 1, 'u16 teammate actually receives PARTY');
  return out;
}

test('T2 a: real receivers only; bounded RAM audience, no position, no chat_log or admin feed', async () => {
  const f = await fixture(), {res, records, rt} = await positive(f), line = records[0];
  assert.equal(f.b.trust.caps.readFree, false);
  assert.deepEqual(rt.ctx.audience, [f.a.accountId, f.b.accountId]);
  assert.deepEqual(line.party, {key: 'l1:0', audience: [f.a.accountId, f.b.accountId]});
  assert.deepEqual([line.channel, line.x, line.z, line.toAccount, line.bench], [2, null, null, null, null]);
  assert.equal(delivered(f, f.b)[0].m.msgRef, res.ref);
  for (const p of [f.opponent, f.spectator, f.outsider, f.limbo, f.legacy]) {
    assert.equal(delivered(f, p).length, 0);
    const row = await f.report(p, f.a, res.ref); assert.equal(row.evidence, false);
  }
  const say = await f.chat.handle(f.b, CHANNEL.SAY, 'Xin chào!'); assert.equal(say.ok, true);
  await f.chat.flush();
  assert.equal(Number((await db.one('SELECT count(*) n FROM chat_log WHERE account_id=$1 AND channel=2', [f.a.accountId])).n), 0);
  assert.equal(Number((await db.one('SELECT count(*) n FROM chat_log WHERE account_id=$1 AND channel=0', [f.b.accountId])).n), 1);
  assert.equal(f.chat.recent().some(l => l.channel === 2 || l.ref === res.ref), false);
  const intersected = await f.send(f.a, 'Hay lắm!', {matchPhrase: true, teamKey: 'l1:0', x: 123, z: 456,
    audience: [f.outsider.accountId, f.b.accountId, f.b.accountId]});
  assert.equal(intersected.res.ok, true);
  assert.deepEqual(intersected.records[0].party.audience, [f.a.accountId, f.b.accountId]);
  assert.deepEqual([intersected.records[0].x, intersected.records[0].z], [null, null]);
});

test('T2 b: route and forged ctx reject free text at every trust level before spending a token', async () => {
  for (const free of [false, true]) {
    const f = await fixture({free}), ctx = {matchPhrase: true, teamKey: 'l1:0', audience: f.team.map(p => p.accountId)};
    assert.equal(f.route.route(f.a, {text: FREE}).code, CHAT_CODE.PRESET_ONLY);
    for (let i = 0; i < 4; i++) assert.equal((await f.chat.handle(f.a, 2, FREE, ctx)).code, CHAT_CODE.PRESET_ONLY);
    assert.equal(f.chat.stats().ring, 0); assert.equal(f.chat.stats().buckets, 0);
    await positive(f);
    assert.equal((await f.send(f.a, 'Hay lắm!')).res.ok, true);
    assert.equal((await f.send(f.a, 'Tin bạn đấy!')).res.ok, true);
    f.now.advance(2000); f.mode(2);
    assert.equal((await f.chat.handle(f.a, 2, GO, ctx)).code, CHAT_CODE.PRESET_ONLY);
    assert.equal((await f.send(f.a, '  Bắt hay quá!  '.normalize('NFD'))).res.ok, true);
  }
});

test('T2 c: members LIVE vs RESULT/nonmember/wrong key; ctx cannot supply membership', async () => {
  const f = await fixture(); await positive(f);
  const n = f.chat.stats().ring, ctx = {matchPhrase: true, teamKey: 'l1:0'};
  assert.equal(f.route.route(f.outsider, {text: GO}).code, CHAT_CODE.NOT_SEATED);
  assert.equal((await f.chat.handle(f.outsider, 2, GO, ctx)).code, CHAT_CODE.CHANNEL);
  assert.equal((await f.chat.handle(f.a, 2, 'Hay lắm!', {...ctx, teamKey: 'other'})).code, CHAT_CODE.CHANNEL);
  assert.equal((await f.chat.handle(f.a, 2, 'Hay lắm!', {...ctx, matchPhrase: 1})).code, CHAT_CODE.CHANNEL);
  f.result(true); assert.equal((await f.send()).res.code, CHAT_CODE.NOT_SEATED);
  assert.equal((await f.chat.handle(f.a, 2, GO, ctx)).code, CHAT_CODE.CHANNEL);
  assert.equal(f.chat.stats().ring, n); assert.equal(delivered(f, f.b).length, 1);
});

test('T2 d: SOCIAL1+M4 and available partyCheck required, missing/throwing service fails closed', async () => {
  const f = await fixture(); await positive(f);
  const ctx = {matchPhrase: true, teamKey: 'l1:0'};
  for (const caps of [0, CAPS.M4, CAPS.SOCIAL1]) {
    f.a.caps = caps; assert.equal((await f.chat.handle(f.a, 2, GO, ctx)).code, CHAT_CODE.CHANNEL);
  }
  f.a.caps = CAPS.SOCIAL1 | CAPS.M4;
  for (const svc of [null, {}, {partyCheck() { throw new Error('unavailable test'); }}]) {
    const warnings = [], c = createChat({match4v4: () => svc, log: {warn: (...x) => warnings.push(x)}});
    assert.equal((await c.handle(f.a, 2, GO, ctx)).code, CHAT_CODE.CHANNEL);
    assert.equal(c.stats().ring, 0); assert.equal(c.stats().buckets, 0);
    if (svc?.partyCheck) assert.equal(warnings.length, 1);
  }
});

test('T2 e: two-way persistent and session blocks remove receivers and report evidence', async () => {
  for (const reverse of [false, true]) for (const ram of [false, true]) {
    const f = await fixture(); await positive(f);
    const [a, b] = reverse ? [f.b, f.a] : [f.a, f.b];
    if (ram) a.blocked = new Set([b.accountId]);
    else assert.equal((await f.chat.setBlock(a.accountId, b.accountId)).ok, true);
    f.now.advance(POLICY.EVIDENCE_MS + 1); const out = await f.send(f.a, 'Ghì chặt nào!'); assert.equal(out.res.ok, true);
    assert.deepEqual(out.records[0].party.audience, [f.a.accountId]);
    assert.equal(delivered(f, f.b).length, 1);
    assert.equal((await f.report(f.b, f.a, out.res.ref)).evidence, false);
  }
});

test('T2 f: mute/ban prevent recording and delivery; shadow records sender alone', async () => {
  for (const kind of ['mute', 'ban', 'shadow']) {
    const f = await fixture(); await positive(f);
    f.now.advance(POLICY.EVIDENCE_MS + 1); // the delivery control must not supply fallback evidence
    await f.chat.sanction({accountId: f.a.accountId, kind, ms: 60000, reason: 'AOR test', source: 'admin'});
    f.now.advance(2100); const out = await f.send(f.a, 'Ghì chặt nào!');
    assert.equal(delivered(f, f.b).length, 1);
    if (kind === 'shadow') {
      assert.equal(out.res.ok, true); assert.equal(out.res.shadow, true);
      assert.deepEqual(out.records[0].party.audience, [f.a.accountId]);
      assert.equal((await f.report(f.b, f.a, out.res.ref)).evidence, false);
    } else {
      assert.equal(out.res.code, CHAT_CODE.MUTED); assert.ok(out.res.retryAfterMs > 0);
      assert.equal(out.res.reason, kind === 'ban' ? 'banned' : 'muted');
      assert.equal(out.records.length, 0); assert.equal(f.chat.stats().ring, 1);
    }
  }
});

test('T2 g: PARTY and SAY share burst, duplicate window and slow mode', async () => {
  const f = await fixture({free: true}); await positive(f);
  assert.equal((await f.chat.handle(f.a, 0, 'mình đi dạo quanh sân')).ok, true);
  assert.equal((await f.send(f.a, 'Hay lắm!')).res.ok, true);
  assert.equal((await f.chat.handle(f.a, 0, 'hôm nay trời đẹp')).code, CHAT_CODE.RATE);
  f.now.advance(2100); assert.equal((await f.send()).res.code, CHAT_CODE.DUPLICATE);
  f.now.advance(30000); assert.equal((await f.send()).res.ok, true);
  const slow = await fixture(); slow.a.playSeconds = 120; await positive(slow);
  assert.equal((await slow.send(slow.a, 'Hay lắm!')).res.code, CHAT_CODE.SLOW_MODE);
  slow.now.advance(5000); assert.equal((await slow.send(slow.a, 'Hay lắm!')).res.ok, true);
});

test('T2 h: teammate REPORT with ref, targetNetId zero, and no ref preserves evidence without counting', async () => {
  for (const path of ['ref', 'zero', 'noRef']) {
    const f = await fixture(), {res} = await positive(f);
    f.seated(false); // membership/key no longer matters to the audience recorded at send time
    const row = await f.report(f.b, path === 'zero' ? null : f.a, path === 'noRef' ? 0 : res.ref);
    assert.equal(row.target_id, f.a.accountId); assert.equal(row.evidence, true); assert.equal(row.counts, false);
    const l = row.context.find(l => l.ref === res.ref); assert.equal(l.channel, 2);
    assert.equal(l.mark, path === 'noRef' ? undefined : true);
  }
});

test('T2 i: opponent/spectator/outsider cannot use PARTY ref or see its context', async () => {
  const f = await fixture(), {res} = await positive(f);
  assert.equal((await f.report(f.b, f.a, res.ref)).evidence, true);
  for (const p of [f.opponent, f.spectator, f.outsider]) {
    const row = await f.report(p, f.a, res.ref); assert.equal(row.evidence, false);
    assert.equal(row.context.some(l => l.channel === 2 || l.ref === res.ref), false);
    f.now.advance(POLICY.REPORT_RATE_MS + 1);
    assert.equal((await f.chat.report(p, null, 2, res.ref)).code, REPORT_CODE.UNKNOWN_TARGET);
  }
});

test('T2 j: three trusted teammates cannot auto-sanction PARTY; same reporters mute a different SAY target', async () => {
  const f = await fixture({free: true});
  f.limbo.conn = {}; f.limbo.state = 'active'; f.legacy.caps |= CAPS.M4;
  const out = await positive(f), reps = [f.b, f.limbo, f.legacy];
  for (const p of reps) {
    const row = await f.report(p, f.a, out.res.ref);
    assert.equal(row.evidence, true); assert.equal(row.counts, false); assert.equal(row.reporter_trusted, true);
  }
  assert.equal(Number((await db.one('SELECT count(*) n FROM sanctions WHERE account_id=$1', [f.a.accountId])).n), 0);
  f.now.advance(POLICY.REPORT_RATE_MS + 1);
  const say = await f.chat.handle(f.opponent, 0, FREE); assert.equal(say.ok, true);
  for (const p of reps) { const row = await f.report(p, f.opponent, say.ref); assert.equal(row.counts, true); }
  assert.equal(f.chat.isMuted(f.opponent.accountId), true);
  assert.equal(f.bus.of('sanction').at(-1).seconds, 600);
});

test('T2 k: forged matchPhrase cannot bypass preset gate on SAY/BENCH/DM; other channel numbers stay closed', async () => {
  const f = await fixture(), ctx = {matchPhrase: true, teamKey: 'l1:0'};
  assert.equal(presetId(FREE), 0);
  for (const ch of [CHANNEL.SAY, CHANNEL.BENCH, CHANNEL.DM])
    assert.equal((await f.chat.handle(f.a, ch, FREE, ctx)).code, CHAT_CODE.PRESET_ONLY);
  for (const ch of [CHANNEL.SYSTEM, CHANNEL.DM_SELF, 99]) assert.equal((await f.chat.handle(f.a, ch, GO, ctx)).code, CHAT_CODE.CHANNEL);
  assert.equal(f.chat.handleRateLimited(f.a, CHANNEL.PARTY, 'tôi muốn chết').code, CHAT_CODE.CHANNEL);
  await positive(f);
});

test('T2 l: erasure removes teammate from recorded audience and removes sender lines', async () => {
  const f = await fixture(), {res, records} = await positive(f), line = records[0];
  assert.equal((await f.report(f.b, f.a, res.ref)).evidence, true);
  f.chat.eraseAccount(f.b.accountId);
  assert.deepEqual(line.party.audience, [f.a.accountId]);
  assert.equal((await f.chat.context(f.a.accountId, res.ref, f.b.accountId)).some(l => l.channel === 2), false);
  assert.equal(f.chat.eraseAccount(f.a.accountId), 1); assert.equal(f.chat.stats().ring, 0);
  assert.deepEqual(await f.chat.context(f.a.accountId, res.ref, f.a.accountId), []);
});

test('T2 m: lobby SAY evidence wins over a later PARTY tap without chatRef; context contains both', async () => {
  const f = await fixture({free: true});
  assert.equal(!!f.a.inMatch4v4, false); assert.equal(!!f.b.inMatch4v4, false);
  const say = await f.chat.handle(f.a, 0, FREE); assert.equal(say.ok, true); assert.equal(presetId(say.deliverText), 0);
  f.now.advance(2100); const {res} = await positive(f);
  const row = await f.report(f.b);
  assert.equal(row.evidence, true); assert.equal(row.counts, true, 'a positive PARTY tap must not launder SAY evidence');
  assert.ok(row.context.some(l => l.ref === say.ref && l.channel === 0));
  assert.ok(row.context.some(l => l.ref === res.ref && l.channel === 2));
});

test('T2 n: in-match friend DM is refused before recording, self-harm keeps support; lobby/after leave deliver', async () => {
  const f = await fixture({free: true}), channels = new Map();
  const friends = {fnoOf: () => 1, byFno: () => ({via: 'code'}), prefsOf: () => ({showOnline: true})};
  const services = {friends, trust: {switch: () => true}, chat: f.chat};
  registerDm({log: {child: () => ({warn() {}})}, has: k => k in services, get: k => services[k]},
    {...f.social, onAction() {}, onChannel: (ch, rt) => channels.set(ch, rt)});
  const dm = channels.get(CHANNEL.DM); f.a.dmTo = f.b.accountId;
  async function send(text) {
    const rt = dm.route(f.a, {isPreset: presetId(text) > 0}); assert.equal(rt.ok, true);
    const out = await f.handle(f.a, CHANNEL.DM, text, rt.ctx);
    if (out.res.ok) dm.deliver(f.a, rt, {text: out.res.deliverText, ref: out.res.ref});
    return out;
  }
  f.a.inMatch4v4 = 123;
  const refused = await send(FREE); assert.equal(refused.res.code, CHAT_CODE.CHANNEL);
  assert.equal(refused.records.length, 0); assert.equal(f.received.length, 0); assert.equal(f.chat.stats().buckets, 0);
  for (const ch of [CHANNEL.SAY, CHANNEL.BENCH]) assert.equal((await f.chat.handle(f.a, ch, FREE, {})).code, CHAT_CODE.CHANNEL);
  const harm = await send('tôi muốn chết'); assert.equal(harm.res.support, true); assert.equal(harm.res.code, CHAT_CODE.CHANNEL);
  // Join the asynchronous owner flag via its actual row, not just the support boolean.
  for (let i = 0; i < 100; i++) {
    if (await db.one("SELECT id FROM reports WHERE target_id=$1 AND source='filter'", [f.a.accountId])) break;
    await new Promise(r => setTimeout(r, 10));
  }
  assert.ok(await db.one("SELECT id FROM reports WHERE target_id=$1 AND source='filter'", [f.a.accountId]));
  f.a.inMatch4v4 = 0; // flag cleared by LEAVE_MATCH; real worker path pinned in m4_gateway
  assert.equal((await send(FREE)).res.ok, true);
  assert.equal(f.received.filter(r => r.s === f.b && r.m.channel === CHANNEL.DM).length, 1);
  f.now.advance(31000); assert.equal((await send('mình đang đi dạo quanh sân')).res.ok, true);
  assert.equal(f.received.filter(r => r.s === f.b && r.m.channel === CHANNEL.DM).length, 2);
});
