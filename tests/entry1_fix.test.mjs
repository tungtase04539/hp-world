await import('./net/register.mjs');
const { test } = await import('node:test');
const assert = (await import('node:assert/strict')).default;
const fs = await import('node:fs');
const { parse, walk } = await import('../tools/gfx/patch_audit.mjs');
const { makeStorage } = await import('./net/dom_stub.mjs');
globals();
const { enterIdentity, resumeIdentity } = await import('../js/entry.js');
const { createEntryMachine } = await import('../js/entry_v2_machine.js');
const { entryName } = await import('../js/shared/entry-name.js');
const { readEntryV2 } = await import('../js/entry_flag.js');
const { entryError } = await import('../js/ui3/outgame.js');
const { releaseText } = await import('../tools/build_pages.mjs');
const { dispatchRead } = await import('./fixtures/entry1or/dispatch_input.mjs');

const account = { id: 'entryfix-saved', displayName: 'An Cảng', gender: 'female' };
const identity = { access_token: 'entryfix-fixture', user: { id: account.id } };
function context(refresh, sdkSession = identity) {
  const calls = { refresh: 0, sdk: 0, exchange: 0, anonymous: 0 };
  return { calls, session: {
    hasAccount: true, account,
    async refresh() { calls.refresh++; return refresh; },
    async exchangeIdentity() { calls.exchange++; return { ok: true, account }; },
  }, client: { auth: {
    async getSession() { calls.sdk++; return { data: { session: sdkSession } }; },
    signInAnonymously() { calls.anonymous++; assert.fail('returning account must not create a guest'); },
  } } };
}
function globals() {
  globalThis.localStorage = makeStorage(); globalThis.sessionStorage = makeStorage();
  globalThis.location = { search: '?server=http://127.0.0.1:9804', pathname: '/', origin: 'http://localhost' };
  globalThis.history = { replaceState() {} };
  globalThis.document = { createElement() { throw new Error('unexpected legacy registration form'); } };
}

for (const error of ['supabase_auth_required', 'unauthorized', 'terms_required']) {
  test(`ENTRYFIX1 flag OFF restores release-1 refresh rejection (${error}), without SDK exchange or registration`, async () => {
    for (const sdkSession of [null, identity, { access_token: 'other-fixture', user: { id: 'another-player' } }]) {
      globals(); assert.equal(readEntryV2({ storage: sessionStorage }), false);
      const ctx = context({ ok: false, error, status: error === 'unauthorized' ? 401 : 403 }, sdkSession);
      const saved = JSON.stringify({ fixture: { account } }); localStorage.setItem('hp3d.mp.v1', saved);
      await assert.rejects(enterIdentity(ctx), { message: error });
      assert.deepEqual(ctx.calls, { refresh: 1, sdk: 0, exchange: 0, anonymous: 0 });
      assert.equal(localStorage.getItem('hp3d.mp.v1'), saved);
      assert.equal(localStorage.getItem('hp3d.appearance.v1'), null);
    }
  });
}
test('ENTRYFIX1 flag OFF successful refresh remembers the existing character without inspecting the SDK', async () => {
  globals(); const ctx = context({ ok: true, account });
  assert.equal(await enterIdentity(ctx), true);
  assert.deepEqual(ctx.calls, { refresh: 1, sdk: 0, exchange: 0, anonymous: 0 });
  assert.deepEqual(JSON.parse(localStorage.getItem('hp3d.appearance.v1')), { gender: 'female' });
});
test('ENTRYFIX1 flag ON retains explicit lost-session/switch states and same-identity recovery', async () => {
  for (const sdkSession of [null, { user: { id: 'another-player' } }, identity]) {
    globals(); assert.equal(readEntryV2({ search: '?entry2=1', storage: sessionStorage }), true);
    const ctx = context({ ok: false, error: 'unauthorized', status: 401 }, sdkSession);
    let entered = 0;
    const machine = createEntryMachine({ account, storage: sessionStorage,
      loadContext: async () => ({ ctx, kind: 'online' }), resume: resumeIdentity,
      requestEnter: () => entered++, timers: { setTimeout: () => 1, clearTimeout() {} },
    });
    await machine.open(); machine.ready(); machine.arm();
    assert.equal(machine.snapshot.account.id, account.id);
    if (sdkSession === identity) {
      assert.equal(machine.snapshot.state, 'entering'); assert.equal(entered, 1); assert.equal(ctx.calls.exchange, 1);
    } else {
      assert.equal(machine.snapshot.state, 'building+form'); assert.equal(machine.snapshot.lost, true);
      assert.equal(machine.snapshot.returningCard, false); assert.equal(entered, 0); assert.equal(ctx.calls.exchange, 0);
      await machine.switchPlayer(); assert.equal(machine.snapshot.state, 'switch-confirm');
    }
    assert.equal(ctx.calls.anonymous, 0); machine.dispose();
  }
});

// Execute the production copy table and name-error DOM assignment. Keep this
// probe bounded to the affected renderer; no browser or competing auth flow.
const cardSource = fs.readFileSync('js/entry_v2.js', 'utf8');
const cardAst = parse(cardSource);
const open = cardAst.body.find(n => n.type === 'ExportNamedDeclaration' && n.declaration?.id?.name === 'openEntry').declaration;
const copyInit = open.body.body.flatMap(n => n.declarations || []).find(n => n.id.name === 'copy').init;
const nameAssignments = [];
walk(open, node => {
  if (node.type === 'AssignmentExpression' && node.left.object?.name === 'nameError' && node.left.property?.name === 'textContent') nameAssignments.push(node);
});
assert.equal(nameAssignments.length, 1);
function nameMessage(snapshot, lang) {
  const say = (vi, en) => lang === 'en' ? en : vi;
  const copy = Function('say', 'return (' + cardSource.slice(copyInit.start, copyInit.end) + ');')(say);
  const nameError = { textContent: '' };
  Function('s', 'nameError', 'say', 'copy', 'entryError', 'lang', cardSource.slice(nameAssignments[0].start, nameAssignments[0].end))(snapshot, nameError, say, copy, entryError, lang);
  return nameError.textContent;
}
function registration(result) {
  let exchanges = 0, anonymous = 0;
  const ctx = { options: { policyVersion: 'fixture' }, session: { hasAccount: false,
    exchangeIdentity: async () => { exchanges++; return result; },
  }, client: { auth: {
    getSession: async () => ({ data: { session: identity } }),
    signInAnonymously: () => { anonymous++; assert.fail('fixture already has an identity'); },
  } } };
  const machine = createEntryMachine({ loadContext: async () => ({ ctx, kind: 'online' }),
    now: () => new Date('2026-11-17T00:00:00Z'), timers: { setTimeout: () => 1, clearTimeout() {} },
  });
  return { machine, get exchanges() { return exchanges; }, get anonymous() { return anonymous; } };
}
const expected = {
  taken: [/có người dùng|đã có người dùng/, /name is taken/i],
  length: [/3.*16/, /3.*16/],
  chars: [/ký tự không hợp lệ/, /invalid characters/i],
  forbidden: [/không phù hợp|giả danh/, /inappropriate|impersonat/i],
  invalid: [/3.*16/, /3.*16/],
};
function checkMessage(snapshot, category) {
  assert.equal(snapshot.field, 'name');
  for (const [index, lang] of ['vi', 'en'].entries()) {
    const message = nameMessage(snapshot, lang); assert.match(message, expected[category][index]);
    if (category !== 'taken') assert.doesNotMatch(message, /có người dùng|name is taken/i);
    assert.equal(nameMessage({ ...snapshot, field: '' }, lang), '');
  }
}
for (const [nickname, reason, category] of [
  ['An', 'length', 'length'], ['An Cảng Hải Phượng Sông', 'length', 'length'],
  ['An🙂', 'chars', 'chars'], ['Admin', 'reserved', 'forbidden'], ['Taylor Swift', 'impersonation', 'forbidden'],
]) {
  test(`ENTRYFIX1 V2 client ${reason}: render the validator reason in VI/EN before exchange (${nickname})`, async () => {
    assert.equal(entryName(nickname).reason, reason);
    const f = registration({ ok: true, account }); await f.machine.open();
    await f.machine.submit({ nickname, birthYear: 2000, trusted: true });
    assert.equal(f.exchanges, 0); assert.equal(f.machine.snapshot.name, nickname);
    checkMessage(f.machine.snapshot, category); f.machine.dispose();
  });
}
for (const [error, reason, category] of [
  ['nick_taken', undefined, 'taken'], ['nick_invalid', 'length', 'length'],
  ['nickname_invalid', 'chars', 'chars'], ['invalid_nickname', 'profanity', 'forbidden'],
  ...['reserved', 'brand', 'contact', 'personal', 'impersonation'].map(reason => ['nickname_invalid', reason, 'forbidden']),
  ['nick_invalid', undefined, 'invalid'], ['nickname_invalid', 'future-reason', 'invalid'],
]) {
  test(`ENTRYFIX1 V2 server ${error}/${reason || 'unspecified'}: specific inline copy in VI/EN`, async () => {
    const f = registration({ ok: false, error, reason }); await f.machine.open();
    await f.machine.submit({ nickname: 'An Cảng', birthYear: 2000, trusted: true });
    assert.equal(f.exchanges, 1); assert.equal(f.anonymous, 0); assert.equal(f.machine.snapshot.error, error);
    assert.equal(f.machine.snapshot.name, 'An Cảng'); checkMessage(f.machine.snapshot, category); f.machine.dispose();
  });
}

test('ENTRYFIX1 release gate accepts later non-auth includes and still rejects authentication/token/bound/doc drift', () => {
  const source = fs.readFileSync('tests/entry1_release.test.mjs', 'utf8');
  const ast = parse(source), callbacks = [];
  walk(ast, n => {
    if (n.type === 'CallExpression' && n.callee.name === 'test' && /ENTRY1OR .*exact full phrases with measured bounds/.test(n.arguments[0]?.value)) callbacks.push(n.arguments[1]);
  });
  assert.equal(callbacks.length, 1);
  const paths = ['css/ui3/entry_v2.css', 'js/brand.js', 'js/entry.js', 'js/entry_v2.js', 'js/entry_v2_machine.js'];
  const read = p => fs.readFileSync(p, 'utf8');
  const phrases = s => {
    const values = [];
    walk(parse(s), (n, parent) => {
      if (parent?.type === 'NewExpression' && parent.callee?.name === 'Error') return;
      if (n.type === 'Literal' && typeof n.value === 'string' && /google/i.test(n.value) && /\s/.test(n.value)) values.push(n.value);
    });
    return values.sort();
  };
  const replay = Function('assert', 'manifest', 'baseRead', 'paths', 'read', 'phrases', 'releaseText', 'return (' + source.slice(callbacks[0].start, callbacks[0].end) + ')();');
  const manifest = JSON.parse(read('tools/pages_manifest.json'));
  const run = m => replay(assert, m, dispatchRead, paths, read, phrases, releaseText);
  run(manifest);
  const later = structuredClone(manifest); later.include.push('content/future_entryfix/*.json'); run(later);
  for (const mutate of [
    m => m.authenticationAllowed[0].tokens.push({ text: 'unreviewed-auth', maxHits: 1 }),
    m => m.authenticationAllowed.find(r => r.path === 'js/entry_v2.js').tokens[0].text = 'unreviewed-auth',
    m => m.authenticationAllowed.find(r => r.path === 'js/entry_v2.js').tokens[0].maxHits++,
    m => m._authenticationAllowedDoc += ' unreviewed',
  ]) {
    const changed = structuredClone(manifest); mutate(changed);
    assert.throws(() => run(changed), { code: 'ERR_ASSERTION' });
  }
});
