import test from 'node:test';
import assert from 'node:assert/strict';
import {register} from 'node:module';
import '../net/register.mjs';
import {deferred, flush, installPorts, mountApp, pendingKey, stateFor} from './fixtures/nx277/ports.mjs';

// Keep the app, pending settlement, DOM builder and THREE implementation real.
// Only the audio device, session identity, transport, storage and clock are ports.
register('./fixtures/nx277/loader.mjs', import.meta.url);
const {createQuanApp, registerQuanPhone} = await import('../../js/phone/quan.js');

test('NX277 red witness: late A GET retires before publishing visuals, interior places or A DOM', async t => {
  const ports = installPorts(t), read = deferred();
  const m = mountApp(t, createQuanApp, ports, {get: () => read.promise});
  const tick = [...ports.intervals.values()][0].fn;
  m.setAccount('B'); read.resolve(stateFor('A')); await flush();
  assert.deepEqual(m.interiors, [], 'obsolete GET must not publish interior places');
  assert.equal(m.visuals[0].children.length, 0, 'obsolete GET must not build a stall visual');
  assert.equal(m.target.textContent, '', 'obsolete GET must not render A');
  assert.equal(ports.intervals.size, 0, 'retirement stops the existing timer');
  const cleared = ports.clears.length;
  m.setAccount('A'); tick(); await flush();
  assert.deepEqual(m.reads, ['A'], 'retired mounts never rebind or revive');
  assert.equal(ports.clears.length, cleared, 'retirement cleanup runs once');
});

test('NX277 red witness: a saved button refuses to send an A intent as B', async t => {
  const ports = installPorts(t), m = mountApp(t, createQuanApp, ports); await flush();
  const saved = m.coach('ingredients').onclick, before = m.effects(); ports.writes.length = 0;
  m.setAccount('B'); await saved(); await flush();
  assert.equal(m.commands.length, 0, 'retained onclick must guard before net.quan');
  assert.deepEqual(ports.writes, [], 'retained onclick must guard before saving an intent');
  assert.deepEqual(m.effects(), before);
  assert.equal(m.target.textContent, ''); assert.equal(ports.intervals.size, 0);
});

for (const loss of ['swap', 'absent', 'net']) {
  const change = m => {
    if (loss === 'net') m.ctx.net = {...m.net}; else m.setAccount(loss === 'swap' ? 'B' : null);
  };
  test(`NX277 ${loss}: timer retires even while an uncertain pending request blocks refresh`, async t => {
    const ports = installPorts(t), body = {requestId: 'captured-a', kind: 'cook', quantity: 1};
    ports.data.set(pendingKey('A'), JSON.stringify(body));
    const m = mountApp(t, createQuanApp, ports); await flush();
    const retry = m.button('Retry pending request').onclick, tick = [...ports.intervals.values()][0].fn;
    const before = m.effects(); change(m); tick(); await retry(); await flush();
    assert.equal(m.commands.length, 0); assert.deepEqual(m.reads, ['A']);
    assert.equal(ports.intervals.size, 0); assert.equal(m.target.textContent, '');
    assert.equal(ports.data.get(pendingKey('A')), JSON.stringify(body));
    assert.deepEqual(ports.writes, []); assert.deepEqual(m.effects(), before);
  });

  test(`NX277 ${loss}: retained cook launcher and preparation step have no effects`, async t => {
    const ports = installPorts(t), m = mountApp(t, createQuanApp, ports, {minigame: false}); await flush();
    const launcher = m.coach('cook').onclick; launcher();
    const step = m.coach('prepare').onclick; step();
    const before = m.effects(); change(m); await step(); await launcher(); await flush();
    assert.deepEqual(m.effects(), before); assert.equal(m.commands.length, 0);
    assert.deepEqual(ports.writes, []); assert.equal(m.target.textContent, '');
  });

  test(`NX277 ${loss}: minigame win after close refuses before saving or sending`, async t => {
    const ports = installPorts(t), m = mountApp(t, createQuanApp, ports); await flush();
    m.coach('cook').onclick(); assert.equal(m.closed, 1); assert.equal(m.mini.length, 1);
    const before = m.effects(); change(m); await m.mini[0](true); await m.mini[0](true);
    assert.equal(m.commands.length, 0); assert.deepEqual(ports.writes, []);
    assert.deepEqual(m.effects(), before); assert.equal(m.target.textContent, '');
  });
}

test('NX277 an online mount without a captured account never reads, commands, or later binds', async t => {
  const ports = installPorts(t), m = mountApp(t, createQuanApp, ports, {account: null}); await flush();
  m.setAccount('B'); for (const {fn} of [...ports.intervals.values()]) fn(); await flush();
  assert.deepEqual(m.reads, []); assert.deepEqual(m.commands, []); assert.deepEqual(m.interiors, []);
  assert.equal(m.target.textContent, ''); assert.equal(ports.intervals.size, 0); assert.deepEqual(ports.writes, []);
});

for (const result of [{ok: false, error: 'network'}, {ok: false, error: 'stall_far'}]) {
  test(`NX277 late GET ${result.error} cannot notify after an account swap`, async t => {
    const ports = installPorts(t), read = deferred(), m = mountApp(t, createQuanApp, ports, {get: () => read.promise});
    m.setAccount('B'); read.resolve(result); await flush();
    assert.equal(m.target.textContent, ''); assert.equal(ports.intervals.size, 0);
    assert.deepEqual(m.interiors, []); assert.deepEqual(ports.writes, []);
  });
}

async function startAction(m, kind) {
  if (kind === 'open') {
    m.target.querySelector('input').value = 'Test stall'; return m.coach('open').onclick();
  }
  if (kind === 'ingredients') return m.coach('ingredients').onclick();
  if (kind === 'cook') {
    m.coach('cook').onclick(); const next = m.coach('prepare').onclick;
    next(); next(); return next();
  }
  const label = {npc: 'Serve', eat: 'Eat one', close: 'Close stall'}[kind];
  return m.button(label).onclick();
}

for (const [kind, reply] of [
  ['open', {ok: true}], ['ingredients', {ok: true}], ['cook', {ok: true}],
  ['npc', {ok: true}], ['eat', {ok: true}], ['npc', {ok: false, error: 'daily_cap'}],
  ['ingredients', {ok: false, error: 'stall_far'}], ['ingredients', {ok: false, error: 'network'}],
  ['ingredients', {ok: false, error: 'service_unavailable'}],
]) {
  test(`NX277 late ${kind} ${reply.error ?? 'receipt'} has no effects and retains captured pending key`, async t => {
    const ports = installPorts(t), post = deferred();
    const state = stateFor('A', kind === 'open' ? {stall: null} : {food: [{dish_id: 'banh_da_cua', quantity: 1}]});
    const m = mountApp(t, createQuanApp, ports, {get: () => state, post: () => post.promise,
      minigame: false, story: true}); await flush();
    const running = startAction(m, kind); assert.equal(m.commands.length, 1);
    const stored = ports.data.get(pendingKey('A')), before = m.effects();
    assert.equal(JSON.parse(stored).requestId, m.commands[0].body.requestId);
    const bPending = JSON.stringify({requestId: 'distinct-b', kind: 'take'});
    ports.data.set(pendingKey('B'), bPending); ports.writes.length = 0;
    m.setAccount('B'); post.resolve(reply); await running; await flush();
    assert.deepEqual(m.effects(), before, 'no stale sound, story, completion, food, notification or world effects');
    assert.equal(ports.data.get(pendingKey('A')), stored); assert.equal(ports.data.get(pendingKey('B')), bPending);
    assert.deepEqual(ports.writes, [], 'on-definite must guard before removing captured pending storage');
    assert.equal(m.reads.length, 1); assert.equal(m.target.textContent, ''); assert.equal(ports.intervals.size, 0);
  });
}

for (const loss of ['swap', 'absent', 'net']) for (const reply of [{ok: true}, {ok: false, error: 'no_ingredients'}, {ok: false, error: 'network'},
  {ok: false, error: 'service_unavailable'}]) {
  test(`NX277 minigame late ${reply.error ?? 'receipt'} after ${loss} retains A and stays silent`, async t => {
    const ports = installPorts(t), post = deferred(), m = mountApp(t, createQuanApp, ports, {post: () => post.promise});
    await flush(); m.coach('cook').onclick();
    const running = m.mini[0](true); assert.equal(m.commands.length, 1);
    const stored = ports.data.get(pendingKey('A')), before = m.effects(); ports.writes.length = 0;
    if (loss === 'net') m.ctx.net = {...m.net}; else m.setAccount(loss === 'swap' ? 'B' : null);
    post.resolve(reply); await running; await m.mini[0](true);
    assert.equal(m.commands.length, 1); assert.equal(ports.data.get(pendingKey('A')), stored);
    assert.deepEqual(ports.writes, []); assert.deepEqual(m.effects(), before); assert.equal(m.target.textContent, '');
  });
}

for (const loss of ['absent', 'net']) {
  test(`NX277 a deferred GET is discarded after ${loss} ownership loss`, async t => {
    const ports = installPorts(t), read = deferred(), m = mountApp(t, createQuanApp, ports, {get: () => read.promise});
    if (loss === 'net') m.ctx.net = {...m.net}; else m.setAccount(null);
    read.resolve(stateFor('A')); await flush();
    assert.equal(m.target.textContent, ''); assert.deepEqual(m.interiors, []);
    assert.equal(m.visuals[0].children.length, 0); assert.equal(ports.intervals.size, 0);
  });
}

test('NX277 saved header and menu callbacks retire before navigation or detached DOM changes', async t => {
  const ports = installPorts(t), m = mountApp(t, createQuanApp, ports, {get: () => stateFor('A', {stall: null})});
  await flush(); const select = m.target.querySelector('select'), change = select.onchange;
  const story = select.parentNode.parentNode.querySelectorAll('p')[0], text = story.textContent;
  const directions = m.headers[0].action.onClick; m.setAccount('B'); select.value = 'nem_cua_be';
  change(); await directions(); await flush();
  assert.equal(story.textContent, text); assert.deepEqual(m.apps, []); assert.deepEqual(m.commands, []);
  assert.equal(m.target.textContent, ''); assert.equal(ports.intervals.size, 0);
});

test('NX277 same-account win after unmount saves and sends once, cues, signals and notifies without refreshing', async t => {
  const ports = installPorts(t), post = deferred(), m = mountApp(t, createQuanApp, ports, {post: () => post.promise});
  await flush(); const tick = [...ports.intervals.values()][0].fn, before = m.effects();
  m.coach('cook').onclick(); const win = m.mini[0];
  await win(false); assert.equal(m.commands.length, 0);
  const running = win(true), duplicate = win(true); assert.equal(m.commands.length, 1);
  assert.deepEqual(JSON.parse(ports.data.get(pendingKey('A'))), m.commands[0].body);
  assert.equal(m.commands[0].account, 'A'); assert.equal(m.commands[0].body.kind, 'cook');
  post.resolve({ok: true}); await running; await duplicate; await win(true); tick(); await flush();
  assert.equal(m.commands.length, 1); assert.equal(ports.data.has(pendingKey('A')), false);
  assert.deepEqual(globalThis.__nx277Audio, ['quest.complete']); assert.deepEqual(m.signals, ['quan:cooked']);
  assert.equal(m.notices.length, 1); assert.match(m.notices[0].body, /ready/);
  assert.deepEqual(m.interiors, before.interiors); assert.deepEqual(m.effects().visuals, before.visuals);
  assert.equal(m.reads.length, 1); assert.equal(m.target.textContent, ''); assert.equal(ports.intervals.size, 0);
});

test('NX277 same-account unmount suppresses a late read and retained view controls', async t => {
  const ports = installPorts(t), read = deferred(), m = mountApp(t, createQuanApp, ports, {get: () => read.promise});
  const tick = [...ports.intervals.values()][0].fn; m.app.unmount(); tick(); read.resolve(stateFor()); await flush();
  assert.deepEqual(m.reads, ['A']); assert.equal(m.target.textContent, ''); assert.deepEqual(m.interiors, []);
  const live = mountApp(t, createQuanApp, ports); await flush(); const saved = live.coach('ingredients').onclick;
  live.app.unmount(); await saved(); await flush(); assert.equal(live.commands.length, 0); assert.deepEqual(ports.writes, []);
});

for (const reply of [{ok: true}, {ok: false, error: 'stall_far'}]) {
  test(`NX277 checks ownership after ${reply.ok ? 'refresh' : 'submit'} returns across a microtask`, async t => {
    const ports = installPorts(t), m = mountApp(t, createQuanApp, ports, {post: () => reply}); await flush();
    const header = m.ctx.shell.setHeader;
    m.ctx.shell.setHeader = value => { header(value); queueMicrotask(() => m.setAccount('B')); };
    await m.coach('ingredients').onclick(); await flush();
    assert.equal(m.commands.length, 1); assert.equal(m.commands[0].account, 'A');
    assert.equal(m.target.textContent, '', 'the async return must retire the just-obsoleted view');
    assert.equal(ports.intervals.size, 0);
  });
}

for (const uncertain of ['network', 'offline', 'service_unavailable', 'account_changed', 'throw']) {
  test(`NX277 current ${uncertain} retries the captured request until a definite result`, async t => {
    const ports = installPorts(t), body = {requestId: `recover-${uncertain}`, kind: 'ingredients', quantity: 5};
    ports.data.set(pendingKey('A'), JSON.stringify(body)); let attempts = 0;
    const m = mountApp(t, createQuanApp, ports, {post: () => {
      if (++attempts > 1) return {ok: false, error: 'stall_far'};
      if (uncertain === 'throw') throw Error('transport interrupted');
      return {ok: false, error: uncertain};
    }}); await flush();
    await m.button('Retry pending request').onclick(); await flush();
    assert.equal(ports.data.get(pendingKey('A')), JSON.stringify(body));
    await m.button('Retry pending request').onclick(); await flush();
    assert.equal(ports.data.has(pendingKey('A')), false); assert.deepEqual(m.commands.map(c => c.body), [body, body]);
    assert.equal(ports.writes.filter(([op]) => op === 'remove').length, 1);
    assert.deepEqual(m.signals, []); assert.deepEqual(globalThis.__nx277Audio, []);
  });
}

for (const error of ['service_unavailable', 'no_ingredients', 'throw']) {
  test(`NX277 current minigame ${error} uses pending settlement rules and recoverable storage`, async t => {
    const ports = installPorts(t), m = mountApp(t, createQuanApp, ports, {post: () => {
      if (error === 'throw') throw Error('lost reply'); return {ok: false, error};
    }}); await flush(); m.coach('cook').onclick(); await m.mini[0](true);
    assert.equal(m.commands.length, 1); assert.equal(m.notices.length, 1);
    assert.deepEqual(m.signals, []); assert.deepEqual(globalThis.__nx277Audio, []);
    if (error === 'no_ingredients') assert.equal(ports.data.has(pendingKey('A')), false);
    else {
      const saved = ports.data.get(pendingKey('A'));
      assert.deepEqual(JSON.parse(saved), m.commands[0].body);
      const recovery = mountApp(t, createQuanApp, ports); await flush();
      await recovery.button('Retry pending request').onclick(); await flush();
      assert.deepEqual(recovery.commands[0].body, m.commands[0].body);
      assert.equal(ports.data.has(pendingKey('A')), false); assert.deepEqual(recovery.signals, ['quan:cooked']);
    }
  });
}

for (const minigame of [false, true]) {
  test(`NX277 ${minigame ? 'minigame' : 'button'} settlement never deletes a newer mount request`, async t => {
    const ports = installPorts(t), post = deferred(), m = mountApp(t, createQuanApp, ports, {post: () => post.promise});
    await flush(); let running;
    if (minigame) { m.coach('cook').onclick(); running = m.mini[0](true); }
    else running = m.coach('ingredients').onclick();
    const other = JSON.stringify({requestId: 'newer-same-account', kind: 'take'});
    ports.data.set(pendingKey('A'), other); ports.writes.length = 0;
    post.resolve({ok: true}); await running; await flush();
    assert.equal(ports.data.get(pendingKey('A')), other);
    assert.equal(ports.writes.filter(([op]) => op === 'remove').length, 0);
  });
}

test('NX277 a closed minigame cannot overwrite another current mount pending request', async t => {
  const ports = installPorts(t), m = mountApp(t, createQuanApp, ports); await flush(); m.coach('cook').onclick();
  const other = JSON.stringify({requestId: 'newer-same-account', kind: 'take'});
  ports.data.set(pendingKey('A'), other); ports.writes.length = 0;
  await m.mini[0](true); assert.equal(m.commands.length, 0);
  assert.equal(ports.data.get(pendingKey('A')), other); assert.deepEqual(ports.writes, []);
});

test('NX277 fresh B mount sends a distinct request while late A cannot clear, notify or replace B', async t => {
  const ports = installPorts(t), a = deferred(), b = deferred(); let account = 'A';
  const m = mountApp(t, createQuanApp, ports, {post: () => account === 'A' ? a.promise : b.promise}); await flush();
  const old = m.coach('ingredients').onclick(), savedA = ports.data.get(pendingKey('A'));
  m.setAccount('B'); account = 'B'; m.app.mount(m.target, m.ctx); await flush();
  assert.match(m.target.textContent, /Stall B/);
  const fresh = m.coach('ingredients').onclick(), savedB = ports.data.get(pendingKey('B'));
  assert.notEqual(JSON.parse(savedA).requestId, JSON.parse(savedB).requestId);
  const before = m.effects(); a.resolve({ok: true}); await old; await flush();
  assert.equal(ports.data.get(pendingKey('A')), savedA); assert.equal(ports.data.get(pendingKey('B')), savedB);
  assert.match(m.target.textContent, /Stall B/); assert.deepEqual(m.effects(), before);
  b.resolve({ok: true}); await fresh; await flush();
  assert.equal(ports.data.has(pendingKey('B')), false); assert.equal(ports.data.get(pendingKey('A')), savedA);
  assert.deepEqual(m.commands.map(c => c.account), ['A', 'B']);
  assert.deepEqual(ports.events.map(([, type]) => type), ['hp3d:quan:ingredients']);
});

test('NX277 current story cook, wait and daily cap signals preserve story.5.2 behavior', async t => {
  const ports = installPorts(t), m = mountApp(t, createQuanApp, ports,
    {story: true, post: body => body.kind === 'npc' ? {ok: false, error: 'daily_cap'} : {ok: true}});
  await flush(); await startAction(m, 'cook'); await flush();
  assert.equal(m.mini.length, 0); assert.ok(m.game.tourSaleReadyAt > Date.now());
  assert.deepEqual(m.signals, ['quan:cooked']);
  await m.button('Serve').onclick(); assert.equal(m.commands.length, 1);
  m.game.tourSaleReadyAt = 0; await m.button('Serve').onclick(); await flush();
  assert.equal(m.game.tourQuanCapped, true);
  assert.deepEqual(ports.events.at(-1), ['window', 'hp3d:quan:sale', {capped: true}]);
});

test('NX277 solo handlers preserve open, ingredients, cook, sale, pack, eat, close and local funds', async t => {
  const ports = installPorts(t), m = mountApp(t, createQuanApp, ports, {solo: true, minigame: false}); await flush();
  await startAction(m, 'open'); await flush(); await startAction(m, 'ingredients'); await flush();
  await startAction(m, 'cook'); await flush(); await startAction(m, 'npc'); await flush();
  await startAction(m, 'cook'); await flush(); await m.button('Pack one').onclick(); await flush();
  await startAction(m, 'eat'); await flush(); await startAction(m, 'close'); await flush();
  const solo = JSON.parse(ports.data.get('hp3d.quan.solo.v1'));
  assert.equal(solo.stall.open, false); assert.equal(solo.stall.ingredients, 3); assert.equal(solo.stall.stock, 0);
  assert.equal(solo.food.banh_da_cua, 0); assert.ok(solo.balance > 147500); assert.ok(solo.earned > 0);
  assert.deepEqual(m.commands, []); assert.deepEqual(m.reads, []); assert.equal(m.completedFood, 1);
  assert.equal([...ports.data.keys()].some(key => key.startsWith('hp3d.quan.pending.v1:')), false);
  assert.deepEqual(m.signals, ['quan:opened', 'quan:cooked', 'quan:cooked']);
});

test('NX277 restaurant rental, entry and nearby buying keep their existing command shapes', async t => {
  const {interiorPlaces} = await import('../../js/shared/interior.js');
  const place = interiorPlaces()[0]; assert.ok(place);
  const ports = installPorts(t), rental = mountApp(t, createQuanApp, ports, {get: () => stateFor('A', {stall: null})});
  await flush(); rental.game.interior.places.push(place); rental.target.querySelector('input').value = 'Test stall';
  await rental.button('Rent indoor shop').onclick(); await flush();
  const {requestId, ...body} = rental.commands[0].body;
  assert.equal(typeof requestId, 'string');
  assert.deepEqual(body, {kind: 'open', name: 'Test stall', dishId: 'banh_da_cua',
    mode: place.kind === 'mall' ? 'mall' : 'indoor', facade: place.id});
  const indoor = {...stateFor('A').stall, mode: 'indoor', facade: place.id};
  const nearby = {...indoor, account_id: 'seller', name: 'Nearby stall', stock: 1};
  const m = mountApp(t, createQuanApp, ports, {get: () => stateFor('A', {stall: indoor, nearby: [nearby]})});
  await flush(); const enter = m.button('Enter indoor shop').onclick;
  enter(); m.button('Enter stall').onclick();
  assert.deepEqual(m.entries.map(entry => [entry.id, entry.owner]), [['quan:A', 'A'], ['quan:seller', 'seller']]);
  await m.button('Buy one').onclick(); await flush();
  assert.equal(m.commands[0].body.kind, 'buy'); assert.equal(m.commands[0].body.sellerId, 'seller');
  assert.equal(m.commands[0].body.quantity, 1);
  m.setAccount('B'); enter(); assert.equal(m.entries.length, 2);
});

test('NX277 public registration keeps the existing app contract', () => {
  let app; registerQuanPhone(value => { app = value; });
  assert.equal(app.id, 'quan'); assert.equal(app.solo, true); assert.equal(typeof app.mount, 'function');
  assert.equal(typeof app.unmount, 'function'); assert.equal(app.onBack(), false);
});
