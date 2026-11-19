// PLAYDATA1 (20/11/2026, owner decision): no dialog asks about play data. Entering the city accepts the Terms,
// which state the recording and its purpose; accounts created from this version start with it on, everyone can
// switch it off in Feedback -> Data settings, and accounts that existed before keep whatever they had.
// The shipped js/demo_feedback.js runs here against a DOM stand-in and a recorded fake of the demo API.
await import('./net/register.mjs');
const { default: test } = await import('node:test');
const { default: assert } = await import('node:assert/strict');
const { readFileSync } = await import('node:fs');
const { withTestDOM, turn, deferred } = await import('../tools/qa/i1d_test_support.mjs');
const { parse } = await import('../tools/gfx/patch_audit.mjs');
const { Vector3, Scene } = await import('three');
const { PLAY_DATA_KEY, playDataDecision, playDataState, markNewPlayData, readPlayData, writePlayData } = await import('../js/play_data.js');
const { COPY } = await import('../js/demo_content_online.js');
const { POLICY_VERSION } = await import('../js/shared/policy.js');
const { createEntryMachine } = await import('../js/entry_v2_machine.js');

const read = file => readFileSync(new URL('../' + file, import.meta.url), 'utf8');
const url = new URL('../js/demo_feedback.js', import.meta.url), source = read('js/demo_feedback.js');
// Same isolation as tests/nq/nqpolish1_feedback.test.mjs: every import is the real module except the frame hook.
const imports = source.match(/^import .*;$/gm).filter(line => !line.includes("from './gamehooks.js'"));
const dependencies = await import('data:text/javascript,' + encodeURIComponent(imports.join('\n').replace(/from '([^']+)'/g, (_, p) => "from '" + new URL(p, url).href + "'")
  + '\nexport {' + imports.map(line => line.match(/import \{([^}]+)\}/)?.[1] ?? line.match(/import (\w+)/)[1]).join(',') + '};'));
const initWithHooks = on => new Function('deps', 'on', 'const {' + Object.keys(dependencies).join(',') + '}=deps;'
  + source.replace(/^import .*;\n/gm, '').replaceAll('export ', '').replace(/import\('([^']+)'/g, (_, p) => "import('" + new URL(p, url).href + "'") + ';return initDemoFeedback;')(dependencies, on);

const settle = async () => { for (let i = 0; i < 6; i++) await turn(); };
// A device (its storage) and a server row outlive one play session, like the real ones.
const world = ({ key = null, enabled = false, account = 'acc-1' } = {}) => ({ key, account, server: { enabled }, fail: {}, hold: {}, calls: [] });
async function session(w, run) {
  return withTestDOM(async ({ doc, storage }) => {
    const oldSearch = location.search; location.search = '?nq2011=0';
    if (w.key !== null) storage.setItem(PLAY_DATA_KEY, w.key);
    let frame;
    const net = { online: true, economyAccountId: () => w.account, demo(path, method = 'GET', body) {
      const name = method + ' ' + path;
      w.calls.push(body && path === 'consent' ? name + ' ' + JSON.stringify(body) : name);
      const answer = () => {
        if (w.fail[name]) return { ok: false, error: 'network' };
        if (name === 'POST consent') { w.server.enabled = body.enabled; return { ok: true, enabled: body.enabled }; }
        if (name === 'GET consent') return { ok: true, enabled: w.server.enabled };
        if (name === 'DELETE data') { w.server.enabled = false; return { ok: true }; }
        if (name === 'POST events') return w.server.enabled ? { ok: true } : { ok: false, error: 'consent_required' };
        return { ok: true };
      };
      return w.hold[name] ? w.hold[name].promise.then(answer) : Promise.resolve(answer());
    } };
    const ctx = { net, pState: { pos: new Vector3(0, 2, 0) }, cam: { yaw: 0 }, scene: new Scene() };
    const api = initWithHooks((event, fn) => { if (event === 'frame') frame = fn; return () => {}; })(ctx);
    const panel = () => doc.getElementById('demoFeedbackDialog');
    const press = async text => {
      const node = panel().querySelectorAll('button').find(b => b.textContent === text);
      assert.ok(node, 'button: ' + text); node.click(); await settle();
    };
    const openSettings = async () => { doc.getElementById('demoFeedbackButton').click(); await settle(); await press('Cài đặt dữ liệu / Xoá dữ liệu'); };
    try {
      await api.nqReady;
      await run({ api, doc, storage, panel, press, openSettings, step: async dt => { frame(dt); await settle(); }, stored: () => storage.getItem(PLAY_DATA_KEY) });
    } finally { w.key = storage.getItem(PLAY_DATA_KEY); location.search = oldSearch; }
  });
}
const posts = w => w.calls.filter(c => c.startsWith('POST consent'));
const gets = w => w.calls.filter(c => c === 'GET consent');

// ---- (a) nothing opens the dialog except a button the player presses --------------------------------------
test('PLAYDATA1 (a) the frame loop never opens the data dialog; settings() is reached only from click handlers', () => {
  const ast = parse(source), uses = [], seen = new Set();
  (function visit(node, trail) {
    if (!node || typeof node !== 'object') return;
    if (Array.isArray(node)) { for (const child of node) visit(child, trail); return; }
    // A shorthand property lists the same identifier as key and value: count each source position once.
    if (node.type === 'Identifier' && node.name === 'settings' && !seen.has(node.start)) { seen.add(node.start); uses.push(trail.slice()); }
    const next = node.type ? [...trail, node] : trail;
    for (const [key, value] of Object.entries(node)) if (key !== 'loc' && value && typeof value === 'object') visit(value, next);
  })(ast, []);
  const text = node => source.slice(node.start, node.end);
  const kinds = uses.map(trail => {
    const parent = trail.at(-1);
    if (parent.type === 'FunctionDeclaration') return 'declaration';
    if (parent.type === 'Property') return 'export';
    if (parent.type === 'CallExpression' && parent.callee.name === 'button') return 'button';
    if (parent.type === 'CallExpression' && parent.callee.name === 'settings') {
      const listener = trail.findLast(n => n.type === 'CallExpression' && text(n.callee).startsWith('document.addEventListener'));
      return listener && listener.arguments[0].value === 'hp:play-data-settings' ? 'listener' : 'call';
    }
    return 'other:' + parent.type;
  }).sort();
  assert.deepEqual(kinds, ['button', 'declaration', 'export', 'listener']);
  // The one event that leads there is dispatched from a button in the Demo settings dialog, nowhere else.
  const senders = ['js/demo.js', 'js/demo_feedback.js', 'js/entry.js', 'js/entry_v2.js', 'js/main.js', 'js/net/net.js', 'js/ui/game-hud.js']
    .filter(file => /CustomEvent\('hp:play-data-settings'\)/.test(read(file)));
  assert.deepEqual(senders, ['js/demo.js']);
  assert.ok(read('js/demo.js').includes("button(c.playData, d, () => { d.close(); document.dispatchEvent(new CustomEvent('hp:play-data-settings')); })"));
  const frame = source.slice(source.indexOf("on('frame',dt => {"), source.indexOf("for(const type of ['job','quest','trade','stuck'])"));
  assert.ok(frame.includes('syncPlayData().then(ok => { if(!ok) ready=false; })'), 'call site uses the silent sync');
  assert.doesNotMatch(frame, /settings|showModal\(\)[^;]*;[^\n]*consent/);
  const sync = source.slice(source.indexOf('async function syncPlayData()'), source.indexOf('  function survey()'));
  assert.ok(sync.includes('playDataDecision({key:playDataState(readPlayData(),net.economyAccountId?.()),enabled:r.enabled===true})'));
  assert.doesNotMatch(sync, /settings\(|showModal|panel\./);
  // The older registration dialog asks for the Terms only: no analytics checkbox is left.
  const demo = read('js/demo.js');
  assert.match(demo, /const accept = checkbox\(c\.accept\);/);
  assert.equal((demo.match(/checkbox\(/g) || []).length, 2, 'the helper and its single use');
});

// ---- (b) the rule ------------------------------------------------------------------------------------------
test('PLAYDATA1 (b) decision table and stored value', () => {
  assert.deepEqual(playDataDecision({ key: 'new', enabled: false }), { collect: false, enable: true, store: null });
  assert.deepEqual(playDataDecision({ key: 'new', enabled: true }), { collect: true, enable: false, store: 'on' });
  for (const key of [null, undefined, 'on', 'off', 'new:acc-1', 'anything']) {
    assert.deepEqual(playDataDecision({ key, enabled: false }), { collect: false, enable: false, store: null }, String(key));
    assert.deepEqual(playDataDecision({ key, enabled: true }), { collect: true, enable: false, store: null }, String(key));
  }
  assert.equal(PLAY_DATA_KEY, 'hp3d.playData.v2');
  assert.equal(playDataState('new:acc-1', 'acc-1'), 'new');
  assert.equal(playDataState('new:acc-1', 'acc-2'), null, 'a mark left by another account on the device');
  for (const id of [null, undefined, '']) assert.equal(playDataState('new:', id), null);
  assert.equal(playDataState('new', 'acc-1'), null);
  assert.equal(playDataState('on', 'acc-2'), 'on'); assert.equal(playDataState('off', null), 'off'); assert.equal(playDataState(null, 'acc-1'), null);
  const data = new Map(), storage = { getItem: k => data.get(k) ?? null, setItem: (k, v) => data.set(k, String(v)) };
  assert.equal(markNewPlayData(null, storage), false); assert.equal(markNewPlayData('', storage), false); assert.equal(data.size, 0);
  assert.equal(markNewPlayData('acc-1', storage), true); assert.equal(readPlayData(storage), 'new:acc-1');
  assert.equal(markNewPlayData('acc-1', storage), false);
  assert.equal(markNewPlayData('acc-2', storage), true, 'an unfinished mark of another account is replaced'); assert.equal(readPlayData(storage), 'new:acc-2');
  for (const choice of ['on', 'off']) { writePlayData(choice, storage); assert.equal(markNewPlayData('acc-3', storage), false); assert.equal(readPlayData(storage), choice); }
  const broken = { getItem() { throw Error('blocked'); }, setItem() { throw Error('blocked'); } };
  assert.equal(readPlayData(broken), null); assert.equal(writePlayData('on', broken), false); assert.equal(markNewPlayData('acc-1', broken), false);
});

test('PLAYDATA1 (b) new account + server off: one silent POST enabled:true, then on; no dialog', async () => {
  const w = world({ key: 'new:acc-1' });
  await session(w, async ({ api, panel, step, stored }) => {
    await step(0.1);
    assert.deepEqual(w.calls, ['GET consent', 'POST consent {"enabled":true}']);
    assert.equal(stored(), 'on'); assert.equal(api.queue.enabled, true); assert.equal(!!panel().open, false);
    await step(31); await step(31);
    assert.equal(posts(w).length, 1); assert.equal(gets(w).length, 1); assert.equal(!!panel().open, false);
  });
  assert.equal(w.server.enabled, true);
});

test('PLAYDATA1 (b) account from before this version (no value) + server off: no POST, no dialog, stays off', async () => {
  const w = world();
  await session(w, async ({ api, panel, step, stored }) => {
    await step(0.1); await step(31);
    assert.deepEqual(w.calls, ['GET consent']);
    assert.equal(stored(), null); assert.equal(api.queue.enabled, false); assert.equal(!!panel().open, false);
  });
  await session(w, async ({ panel, step }) => { await step(0.1); assert.equal(posts(w).length, 0); assert.equal(!!panel().open, false); });
  assert.equal(w.server.enabled, false);
});

test('PLAYDATA1 (b) off, on, or a mark of another account + server off: no POST, no dialog', async () => {
  for (const key of ['off', 'on', 'new:someone-else', 'new']) {
    const w = world({ key });
    await session(w, async ({ api, panel, step, stored }) => {
      await step(0.1);
      assert.deepEqual(w.calls, ['GET consent'], key);
      assert.equal(stored(), key); assert.equal(api.queue.enabled, false); assert.equal(!!panel().open, false);
    });
  }
});

test('PLAYDATA1 (b) server already on: collection resumes without a request; an earlier agreement is kept', async () => {
  const before = world({ enabled: true });
  await session(before, async ({ api, panel, step, stored }) => {
    await step(0.1);
    assert.deepEqual(before.calls, ['GET consent']); assert.equal(api.queue.enabled, true); assert.equal(stored(), null); assert.equal(!!panel().open, false);
  });
  const fresh = world({ key: 'new:acc-1', enabled: true });
  await session(fresh, async ({ step, stored }) => { await step(0.1); assert.deepEqual(fresh.calls, ['GET consent']); assert.equal(stored(), 'on'); });
});

test('PLAYDATA1 (b) failed silent switch-on is not retried in the session and is retried in the next one', async () => {
  const w = world({ key: 'new:acc-1' }); w.fail['POST consent'] = true;
  await session(w, async ({ api, panel, step, stored }) => {
    await step(0.1); await step(31); await step(31);
    assert.equal(posts(w).length, 1); assert.equal(gets(w).length, 1);
    assert.equal(stored(), 'new:acc-1'); assert.equal(api.queue.enabled, false); assert.equal(!!panel().open, false);
  });
  w.fail = {};
  await session(w, async ({ api, step, stored }) => { await step(0.1); assert.equal(posts(w).length, 2); assert.equal(stored(), 'on'); assert.equal(api.queue.enabled, true); });
});

test('PLAYDATA1 (b) an unreadable answer is asked again after 30 seconds, still without a dialog', async () => {
  const w = world({ key: 'new:acc-1' }); w.fail['GET consent'] = true;
  await session(w, async ({ panel, step, stored }) => {
    await step(0.1); await step(10);
    assert.deepEqual(w.calls, ['GET consent']); assert.equal(stored(), 'new:acc-1');
    w.fail = {}; await step(25);
    assert.deepEqual(w.calls, ['GET consent', 'GET consent', 'POST consent {"enabled":true}']);
    assert.equal(stored(), 'on'); assert.equal(!!panel().open, false);
  });
});

test('PLAYDATA1 (b) the player switches off: remembered as off, sessions gone, never switched on again', async () => {
  const w = world({ key: 'new:acc-1' });
  await session(w, async ({ api, panel, press, openSettings, step, stored }) => {
    await step(0.1); assert.equal(stored(), 'on');
    await openSettings();
    assert.equal(panel().open, true); assert.match(panel().textContent, /Hiện đang bật\./);
    await press('Tắt');
    assert.equal(posts(w).at(-1), 'POST consent {"enabled":false}');
    assert.equal(stored(), 'off'); assert.equal(api.queue.enabled, false); assert.match(panel().textContent, /Đã lưu lựa chọn\. Hiện đang tắt\./);
  });
  assert.equal(w.server.enabled, false);
  const sent = w.calls.length;
  await session(w, async ({ api, panel, step, stored }) => {
    await step(0.1); await step(31);
    assert.deepEqual(w.calls.slice(sent), ['GET consent']);
    assert.equal(stored(), 'off'); assert.equal(api.queue.enabled, false); assert.equal(!!panel().open, false);
  });
});

test('PLAYDATA1 (b) off is remembered even when the server could not be reached; on is remembered only once saved', async () => {
  const w = world({ key: 'new:acc-1' });
  await session(w, async ({ api, panel, press, openSettings, step, stored }) => {
    await step(0.1); await openSettings();
    w.fail['POST consent'] = true; await press('Tắt');
    assert.equal(stored(), 'off'); assert.equal(api.queue.enabled, false); assert.match(panel().textContent, /Chưa lưu được trên máy chủ/);
    await press('Bật');
    assert.equal(stored(), 'off', 'a failed switch-on leaves the last saved choice'); assert.equal(api.queue.enabled, false);
    w.fail = {}; await press('Bật');
    assert.equal(stored(), 'on'); assert.equal(api.queue.enabled, true); assert.match(panel().textContent, /Hiện đang bật\./);
  });
});

test('PLAYDATA1 (b) an account from before can switch on by hand; deleting the data switches off for good', async () => {
  const w = world();
  await session(w, async ({ api, panel, press, openSettings, step, stored }) => {
    await step(0.1); await openSettings();
    assert.match(panel().textContent, /Hiện đang tắt\./);
    await press('Bật');
    assert.equal(stored(), 'on'); assert.equal(api.queue.enabled, true);
    await press('Xoá dữ liệu đã ghi của tôi');
    assert.equal(w.calls.at(-1), 'DELETE data');
    assert.equal(stored(), 'off'); assert.equal(api.queue.enabled, false); assert.match(panel().textContent, /Đã xoá\. Hiện đang tắt\./);
  });
  const sent = w.calls.length;
  await session(w, async ({ step }) => { await step(0.1); assert.deepEqual(w.calls.slice(sent), ['GET consent']); });
});

test('PLAYDATA1 (b) a choice made while the silent switch-on is in flight wins', async () => {
  const w = world({ key: 'new:acc-1' }); w.hold['POST consent'] = deferred();
  await session(w, async ({ api, press, openSettings, step, stored }) => {
    await step(0.1);
    assert.deepEqual(w.calls, ['GET consent', 'POST consent {"enabled":true}']);
    const silent = w.hold['POST consent']; delete w.hold['POST consent'];
    await openSettings(); await press('Tắt');
    assert.equal(stored(), 'off'); assert.equal(w.server.enabled, false);
    // The silent request lands AFTER the choice (the fake applies it now), so the server row is on again ...
    silent.resolve(); await settle();
    assert.equal(stored(), 'off', 'the late answer of the silent request must not overwrite the choice');
    assert.equal(api.queue.enabled, false);
    // ... and the client says "off" once more, so the row ends off as the player asked.
    assert.deepEqual(posts(w), ['POST consent {"enabled":true}', 'POST consent {"enabled":false}', 'POST consent {"enabled":false}']);
    assert.equal(w.server.enabled, false);
  });
  const sent = w.calls.length;
  await session(w, async ({ api, step }) => { await step(0.1); assert.deepEqual(w.calls.slice(sent), ['GET consent']); assert.equal(api.queue.enabled, false); });
  // A choice of "on" during the same window needs no second request.
  const on = world({ key: 'new:acc-1' }); on.hold['POST consent'] = deferred();
  await session(on, async ({ api, press, openSettings, step, stored }) => {
    await step(0.1);
    const silent = on.hold['POST consent']; delete on.hold['POST consent'];
    await openSettings(); await press('Bật'); silent.resolve(); await settle();
    assert.deepEqual(posts(on), ['POST consent {"enabled":true}', 'POST consent {"enabled":true}']);
    assert.equal(stored(), 'on'); assert.equal(api.queue.enabled, true);
  });
});

test('PLAYDATA1 (b) the Demo settings button opens the same dialog, and only when pressed', async () => {
  const w = world();
  await session(w, async ({ doc, panel, step }) => {
    await step(0.1); assert.equal(!!panel().open, false);
    doc.dispatchEvent(new Event('hp:play-data-settings')); await settle();
    assert.equal(panel().open, true); assert.match(panel().textContent, /Dữ liệu chơi: bạn quyết định/);
  });
});

// ---- entry flows: only an account the server has just created is marked -------------------------------------
function entry({ account = null, identity = null, callback, resume } = {}) {
  const made = []; let stored = account, live = identity, signups = 0;
  const session = { get hasAccount() { return !!stored; }, get account() { return stored; }, forget() { stored = null; },
    exchangeIdentity: async (_token, body) => { stored = { id: live?.user?.id || 'acc-x', displayName: body?.nickname || 'An Cảng' }; return { ok: true, account: stored }; } };
  const auth = { getSession: async () => ({ data: { session: live } }),
    signInAnonymously: async () => { signups++; live = { access_token: 'fixture', user: { id: 'acc-new-' + signups, is_anonymous: true } }; return { data: { session: live } }; },
    signOut: async () => { live = null; return {}; } };
  const ctx = { session, client: { auth }, options: { enabled: true, policyVersion: 'policy-fixture' } };
  const machine = createEntryMachine({ account, loadContext: async () => ({ ctx, kind: 'online' }), captchaToken: async () => 'fixture-captcha',
    resume: resume || (async () => ({ status: 'ok', account: stored })), callback: callback || (async () => ({ status: 'form' })),
    timers: { setTimeout: () => 1, clearTimeout() {} }, storage: { getItem: () => null, setItem() {} }, now: () => new Date('2026-11-20T00:00:00Z'),
    newAccount: created => made.push(created?.id) });
  return { machine, made, submit: () => machine.submit({ nickname: 'An Cảng', birthYear: 2000, trusted: true }) };
}
test('PLAYDATA1 entry card: a fresh registration is marked; returning, terms, lost-session and legacy paths are not', async () => {
  const fresh = entry(); await fresh.machine.open(); await fresh.submit();
  assert.deepEqual(fresh.made, ['acc-new-1']);
  const returning = entry({ account: { id: 'old' }, identity: { access_token: 't', user: { id: 'old', is_anonymous: true } } });
  await returning.machine.open(); assert.equal(returning.machine.snapshot.state, 'returning'); assert.deepEqual(returning.made, []);
  const terms = entry({ account: { id: 'old' }, identity: { access_token: 't', user: { id: 'old' } }, resume: async () => ({ status: 'terms_required', account: { id: 'old' } }) });
  await terms.machine.open(); assert.equal(terms.machine.snapshot.state, 'returning-terms'); await terms.submit(); assert.deepEqual(terms.made, []);
  // An identity that already existed in the browser may belong to an existing account: without proof, no mark.
  const leftover = entry({ identity: { access_token: 't', user: { id: 'maybe-old', is_anonymous: true } } });
  await leftover.machine.open(); await leftover.submit(); assert.deepEqual(leftover.made, []);
  const lost = entry({ account: { id: 'old' }, identity: { access_token: 't', user: { id: 'other', is_anonymous: true } }, resume: async () => ({ status: 'lost', account: { id: 'old' } }) });
  await lost.machine.open(); await lost.submit(); assert.deepEqual(lost.made, []);
  // Sign-in callback: the server answers age_blocked to an exchange without a declaration only when no account exists.
  const signedIn = { access_token: 't', user: { id: 'idp-user', is_anonymous: false } };
  const none = entry({ identity: signedIn, callback: async () => ({ status: 'form', error: 'age_blocked' }) });
  await none.machine.open({ reason: 'callback' }); await none.submit(); assert.deepEqual(none.made, ['idp-user']);
  const legacy = entry({ identity: signedIn, callback: async () => ({ status: 'form', error: 'terms_required' }) });
  await legacy.machine.open({ reason: 'callback' }); await legacy.submit(); assert.deepEqual(legacy.made, []);
  const existing = entry({ identity: signedIn, callback: async () => ({ status: 'entered', account: { id: 'idp-user' } }) });
  await existing.machine.open({ reason: 'callback' }); await existing.submit(); assert.deepEqual(existing.made, []);
  // Switching player forgets the proof; the next anonymous identity is a new registration again.
  const switched = entry({ account: { id: 'old' }, identity: { access_token: 't', user: { id: 'old', is_anonymous: true } }, resume: async () => ({ status: 'offline', account: { id: 'old' } }) });
  await switched.machine.open(); await switched.machine.switchPlayer(); await switched.machine.confirmSwitch(); await switched.submit();
  assert.deepEqual(switched.made, ['acc-new-1']);
});

test('PLAYDATA1 both entry screens mark through the same helper, at the registration success only', () => {
  const card = read('js/entry_v2.js'), machine = read('js/entry_v2_machine.js'), legacy = read('js/entry.js');
  assert.ok(card.includes('newAccount: created => markNewPlayData(created?.id),'));
  assert.equal((machine.match(/deps\.newAccount\?\.\(/g) || []).length, 1);
  assert.ok(machine.includes("if (!r.ok) throw Object.assign(new Error(r.error), { reason: r.reason });\n        if (freshIdentity || noAccountProbe) deps.newAccount?.(r.account);"));
  assert.equal((legacy.match(/markNewPlayData\(/g) || []).length, 1);
  assert.ok(legacy.includes("        if (!r.ok) throw new Error(r.error);\n        if (callback.error !== 'terms_required') markNewPlayData(r.account?.id);"));
  for (const file of ['js/entry.js', 'js/entry_v2.js', 'js/demo_feedback.js']) assert.match(read(file), /from '\.\/play_data\.js';/, file);
  assert.doesNotMatch(read('js/play_data.js'), /^import /m, 'the entry screen loads this before the world exists');
  // The server compares the terms version with its own fixed constant, so the client constant is not bumped.
  assert.equal(POLICY_VERSION, 'demo-2026-10-25');
  assert.match(read('server/src/api/supabase.js'), /b\.policyVersion !== POLICY_VERSION \|\| b\.acceptTerms !== true/);
});

// ---- (c) the sentences ---------------------------------------------------------------------------------------
const TAIL = { vi: ', gồm việc ghi dữ liệu chơi để phát triển ứng dụng (tắt được trong Góp ý → Cài đặt dữ liệu).',
  en: ', including recording play data to develop the app (you can turn it off in Feedback → Data settings).' };
test('PLAYDATA1 (c) entry card sentence, new and returning, Vietnamese and English', () => {
  const card = read('js/entry_v2.js');
  let fn = null;
  (function find(node) {
    if (!node || typeof node !== 'object' || fn) return;
    if (node.type === 'FunctionDeclaration' && node.id.name === 'consentText') { fn = node; return; }
    for (const [key, value] of Object.entries(node)) if (key !== 'loc' && value && typeof value === 'object') find(value);
  })(parse(card));
  const sentence = (lang, returning) => {
    const parts = [], say = (vi, en) => lang === 'en' ? en : vi;
    const el = (tag, cls, text) => ({ tag, cls, textContent: text ?? '' });
    const consent = { replaceChildren(...nodes) { parts.length = 0; parts.push(...nodes); }, append(...nodes) { parts.push(...nodes); } };
    Function('consent', 'el', 'say', 'document', 'lang', card.slice(fn.start, fn.end) + ';return consentText;')(consent, el, say, { createTextNode: text => ({ textContent: text }) }, lang)(returning);
    return { text: parts.map(p => p.textContent).join(''), links: parts.filter(p => p.tag === 'a').map(a => [a.href, a.textContent, a.target, a.rel]) };
  };
  assert.equal(sentence('vi', false).text, 'Từ 16 tuổi. Bấm Chơi là bạn đồng ý Điều khoản và Quyền riêng tư' + TAIL.vi);
  assert.equal(sentence('vi', true).text, 'Từ 16 tuổi. Bấm Vào là bạn đồng ý Điều khoản và Quyền riêng tư' + TAIL.vi);
  assert.equal(sentence('en', false).text, 'Ages 16+. By playing, you agree to the Terms and Privacy policy' + TAIL.en);
  assert.equal(sentence('en', true).text, 'Ages 16+. By entering, you agree to the Terms and Privacy policy' + TAIL.en);
  assert.deepEqual(sentence('vi', false).links, [['terms.html?lang=vi', 'Điều khoản', '_blank', 'noopener'], ['privacy.html?lang=vi', 'Quyền riêng tư', '_blank', 'noopener']]);
  assert.deepEqual(sentence('en', true).links, [['terms.html?lang=en', 'Terms', '_blank', 'noopener'], ['privacy.html?lang=en', 'Privacy policy', '_blank', 'noopener']]);
  // The line may wrap and is never clipped; the type size is the one it had (12px/16px).
  const css = read('css/ui3/entry_v2.css');
  assert.ok(css.includes('#entryV2 .entry-hint,#entryV2 .entry-consent{font:400 12px/16px var(--font-ui);color:var(--ink-2)}'));
  for (const rule of css.match(/[^{}\n]*\.entry-consent[^{]*\{[^}]*\}/g)) assert.doesNotMatch(rule, /nowrap|overflow|text-overflow|max-height|line-clamp/, rule);
  assert.match(css, /#entryV2 \.entry-card\{[^}]*max-height:calc\(var\(--entry-height,100dvh\) - 40px\);overflow-y:auto/);
  // The older entry dialog (the one the public site opens while entry2 is off) carries the same sentence beside its checkbox.
  const legacy = read('js/entry.js');
  assert.ok(legacy.includes("${say('Tôi đồng ý','I agree to the')} <a href=\"terms.html?lang=${lang}\" target=\"_blank\" rel=\"noopener\">${say('Điều khoản','Terms')}</a> ${say('và','and')} <a href=\"privacy.html?lang=${lang}\" target=\"_blank\" rel=\"noopener\">${both('Quyền riêng tư','Privacy policy')}</a>${both('" + TAIL.vi + "','" + TAIL.en + "')}</span></label>"));
  assert.ok(legacy.includes("const both = (vi, english) => lang === 'en' ? english : vi;"));
});

const MODAL = {
  vi: ['Dữ liệu chơi: bạn quyết định', 'Phố Cảng ghi vị trí nhân vật mỗi 15 giây và các sự kiện nghề, nhiệm vụ, mua bán, kẹt đường để phát triển và cải thiện ứng dụng. Giữ 30 ngày; không ghi chat hay giọng nói. Tắt sẽ xoá phiên đã ghi và dừng ngay; bạn vẫn chơi bình thường. Đổi lại bất cứ lúc nào tại Góp ý → Cài đặt dữ liệu.',
    'Hiện đang bật.', 'Hiện đang tắt.', 'Bật', 'Tắt', 'Xoá dữ liệu đã ghi của tôi'],
  en: ['Play data: your choice', 'Phố Cảng records your character’s position every 15 seconds and job, quest, trade and stuck events to develop and improve the app. Kept 30 days; no chat or voice. Turning it off deletes recorded sessions and stops at once; you can keep playing. Change it anytime in Feedback → Data settings.',
    'Currently on.', 'Currently off.', 'Turn on', 'Turn off', 'Delete my recorded data'],
};
test('PLAYDATA1 (c) data dialog: heading, body, status and the three buttons in both languages', async () => {
  MODAL.vi.forEach((vi, index) => assert.ok(source.includes("copy('" + vi + "','" + MODAL.en[index] + "')"), vi));
  const w = world();
  await session(w, async ({ panel, openSettings, step }) => {
    await step(0.1); await openSettings();
    const nodes = tag => panel().querySelectorAll(tag).map(n => n.textContent);
    assert.deepEqual(nodes('h2'), [MODAL.vi[0]]);
    assert.equal(nodes('p')[0], MODAL.vi[1]);
    assert.ok(nodes('p').includes(MODAL.vi[3]));
    assert.deepEqual(nodes('button'), ['Bật', 'Tắt', 'Xoá dữ liệu đã ghi của tôi', 'Đóng']);
  });
});

const NEW_LEGAL = {
  vi: {
    summary: 'chúng mình chỉ thu những gì cần để ứng dụng chạy được, để giữ an toàn cho người chơi và để phát triển ứng dụng.',
    p11: 'Dữ liệu chơi để phát triển ứng dụng (mặc định bật, tắt được): từ khi bạn bấm Chơi, ứng dụng ghi vị trí nhân vật mỗi 15 giây và các sự kiện nghề, nhiệm vụ, mua bán, kẹt đường để nhóm phát triển xem lại phiên chơi, tìm lỗi và cải thiện ứng dụng. Đây không phải quay màn hình và không gồm chat hay giọng nói; dữ liệu giữ 30 ngày, không bán và không dùng cho quảng cáo. Bạn tắt bất cứ lúc nào trong Góp ý → Cài đặt dữ liệu: phiên đã ghi bị xoá, việc ghi dừng ngay và bạn vẫn chơi bình thường. Tài khoản tạo trước ngày 20/11/2026 giữ nguyên lựa chọn đã có.',
    retention: 'phiên dữ liệu chơi',
    device: 'lựa chọn về dữ liệu chơi (hp3d.playData.v2)',
    rights: 'Bạn có thể tắt việc ghi dữ liệu chơi bất cứ lúc nào trong Góp ý → Cài đặt dữ liệu.',
    basis: 'Việc ghi dữ liệu chơi để phát triển ứng dụng (mục 2) nằm trong sự đồng ý đó; bạn có thể rút riêng phần này bất cứ lúc nào trong Góp ý → Cài đặt dữ liệu mà không ảnh hưởng tới việc chơi.',
    terms: 'Vào chơi cũng có nghĩa là bạn đồng ý để ứng dụng ghi dữ liệu chơi nêu ở trang Quyền riêng tư nhằm phát triển và cải thiện ứng dụng; phần này bạn tắt được bất cứ lúc nào trong Góp ý → Cài đặt dữ liệu.',
  },
  en: {
    summary: 'we collect only what the app needs to run, to keep players safe and to develop the app.',
    p11: 'Play data for developing the app (on by default, can be turned off): from the moment you press Play, the app records your character’s position every 15 seconds and job, quest, trade and stuck events so the development team can review play sessions, find bugs and improve the app. This is not screen recording and includes no chat or voice; the data is kept for 30 days, is not sold and is not used for advertising. You can turn it off at any time in Feedback → Data settings: recorded sessions are deleted, recording stops at once and you can keep playing as usual. Accounts created before 20 November 2026 keep the choice they already had.',
    retention: 'play-data sessions',
    device: 'your play-data choice (hp3d.playData.v2)',
    rights: 'You can turn play-data recording off at any time in Feedback → Data settings.',
    basis: 'Recording play data to develop the app (section 2) is part of that consent; you can withdraw this part on its own at any time in Feedback → Data settings without affecting play.',
    terms: 'Playing also means you agree that the app records the play data described on the Privacy page in order to develop and improve the app; you can turn this part off at any time in Feedback → Data settings.',
  },
};
const paragraph = (language, kind, section, index) => COPY[language][kind + 'Sections'][section - 1].p[index - 1];
test('PLAYDATA1 (c) Terms and Privacy state the recording, its purpose and the switch; the date moved', () => {
  for (const language of ['vi', 'en']) {
    const copy = NEW_LEGAL[language];
    assert.ok(paragraph(language, 'privacy', 1, 2).includes(copy.summary), language + ' summary');
    assert.equal(paragraph(language, 'privacy', 2, 11), copy.p11, language + ' p11');
    assert.ok(paragraph(language, 'privacy', 6, 4).includes(copy.retention), language + ' retention');
    assert.ok(paragraph(language, 'privacy', 7, 1).includes(copy.device), language + ' device');
    assert.ok(paragraph(language, 'privacy', 8, 5).startsWith(copy.rights), language + ' rights');
    assert.ok(paragraph(language, 'privacy', 11, 1).endsWith(copy.basis), language + ' basis');
    assert.ok(paragraph(language, 'terms', 1, 2).endsWith(copy.terms), language + ' terms');
  }
  // Sentences that did not need to change are still there.
  assert.ok(paragraph('vi', 'privacy', 11, 1).startsWith('Việc tạo tài khoản và xử lý dữ liệu cần thiết dựa trên sự đồng ý chủ động của bạn khi bấm Chơi sau khi đã đọc hai trang Điều khoản và Quyền riêng tư; nếu từ chối, tài khoản không được tạo. '));
  assert.ok(paragraph('vi', 'terms', 1, 2).startsWith('Khi tạo tài khoản và vào chơi, bạn đồng ý với Điều khoản này và xác nhận đã đọc trang Quyền riêng tư. Nếu không đồng ý, bạn vui lòng không tạo tài khoản. '));
  assert.equal(COPY.vi.updated, 'Cập nhật lần cuối: 20/11/2026'); assert.equal(COPY.en.updated, 'Last updated: 20 November 2026');
  for (const file of ['terms.html', 'privacy.html']) assert.ok(read(file).includes('<p>Cập nhật lần cuối: 20/11/2026 · Last updated: 20 November 2026</p>'), file);
  const page = read('privacy.html');
  assert.ok(page.includes('phiên dữ liệu chơi và bằng chứng mic kèm báo cáo: 30 ngày. Tắt ghi dữ liệu chơi sẽ xoá các phiên đã ghi.'));
  assert.ok(page.includes('play-data sessions and voice evidence attached to a report: 30 days. Turning play-data recording off deletes recorded sessions.'));
  assert.equal(COPY.vi.playData, 'Cài đặt dữ liệu chơi'); assert.equal(COPY.en.playData, 'Play data settings');
});

test('PLAYDATA1 (c) nothing still presents the recording as a separate opt-in', () => {
  const OLD = /đồng ý riêng|separate consent|separately consented|số liệu chi tiết|detailed analytics|detailed data|dữ liệu chi tiết|phiên chi tiết|detailed sessions|mặc định tắt|off by default|dữ liệu D2|D2 data|Đồng ý bật|Không đồng ý \/ Tắt|Decline \/ Disable/iu;
  const strings = value => typeof value === 'string' ? [value] : value && typeof value === 'object' ? Object.values(value).flatMap(strings) : [];
  for (const language of ['vi', 'en']) for (const text of strings(COPY[language])) assert.doesNotMatch(text, OLD);
  for (const file of ['js/demo_feedback.js', 'js/demo.js', 'js/demo_content_online.js', 'js/entry.js', 'js/entry_v2.js', 'js/play_data.js', 'terms.html', 'privacy.html', 'tools/qa/ld_guide_browser.mjs']) assert.doesNotMatch(read(file), OLD, file);
  // Both entry screens name the Privacy page; the old link label ("necessary data processing") is gone from them.
  for (const file of ['js/entry.js', 'js/entry_v2.js']) assert.doesNotMatch(read(file), /xử lý dữ liệu cần thiết|necessary data processing/, file);
  const faq = JSON.parse(read('content/platform/demo_day.json')).entries.find(entry => entry.id === 'faq.metrics_consent');
  for (const language of ['vi', 'en']) assert.doesNotMatch(faq[language], OLD, 'faq.' + language);
  assert.match(faq.vi, /bật sẵn/); assert.match(faq.en, /on by default/);
  for (const language of ['vi', 'en']) for (const key of ['analytics', 'withdraw', 'withdrawn']) assert.equal(key in COPY[language], false, key);
});

// ---- (d) wording ---------------------------------------------------------------------------------------------
test('PLAYDATA1 (d) the Vietnamese copy written for this change never says "game" or "trò chơi"', () => {
  const faq = JSON.parse(read('content/platform/demo_day.json')).entries.find(entry => entry.id === 'faq.metrics_consent').vi;
  const written = [
    'Bấm Chơi là bạn đồng ý ', 'Bấm Vào là bạn đồng ý ', 'Quyền riêng tư', TAIL.vi, ...MODAL.vi, ...Object.values(NEW_LEGAL.vi), COPY.vi.playData,
    'phiên dữ liệu chơi và bằng chứng mic kèm báo cáo: 30 ngày. Tắt ghi dữ liệu chơi sẽ xoá các phiên đã ghi.', faq,
  ];
  const shipped = ['js/entry_v2.js', 'js/entry.js', 'js/demo_feedback.js', 'js/demo_content_online.js', 'privacy.html', 'content/platform/demo_day.json'].map(read).join('\n');
  for (const text of written) {
    assert.ok(shipped.includes(text), 'shipped: ' + text.slice(0, 40));
    assert.doesNotMatch(text, /game|trò chơi/iu, text.slice(0, 60));
  }
});
