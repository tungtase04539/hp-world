await import('./net/register.mjs');
const { default: test } = await import('node:test');
const { default: assert } = await import('node:assert/strict');
const fs = await import('node:fs');
const path = await import('node:path');
const { pathToFileURL, fileURLToPath } = await import('node:url');
const root = process.env.UPDATE1_ROOT || fileURLToPath(new URL('../', import.meta.url));
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const moduleFile = path.join(root, 'js/ui3/update_notice.js');

test('UPDATE1 running clients install a build watcher before the original version fetch', () => {
  assert.match(read('js/demo_diagnostics.js'), /installUpdateNotice\(\{onBaseline:/, 'base has no running-client update watcher');
  assert.ok(fs.existsSync(moduleFile));
  const main = read('js/main.js');
  assert.ok(main.indexOf('installDemoDiagnostics(body') < main.indexOf("fetch('version.json'"));
  assert.equal(main.split('\n').length - 1, 1798);
});

if (fs.existsSync(moduleFile)) {
  const { createUpdateNotice, UPDATE_TIMING: T, UPDATE_COPY, isModuleLoadFailure, isUpdateDevHost, updateNoticeBusy, installUpdateNotice } = await import(pathToFileURL(moduleFile));
  function fixture(options = {}) {
    let time = 0, serial = 0, sha = 'a'.repeat(40), busy = false, entered = true, online = true, status = 200, error = false;
    const timers = new Map(), calls = [], shown = [], hidden = [], baselines = [];
    const later = (fn, delay) => { const id = ++serial; timers.set(id, { fn, at: time + delay }); return id; };
    const controller = createUpdateNotice({
      request: async () => { calls.push(time); if (error) throw Error('offline fixture'); return { ok: status === 200, status, json: async () => ({ sha }) }; },
      show: mode => { if (!controller.state.visible || shown.at(-1)?.mode !== mode) shown.push({ mode, at: time }); },
      hide: () => hidden.push(time), onBaseline: value => baselines.push(value), busy: () => busy, entered: () => entered,
      online: () => online, now: () => time, later, cancel: id => timers.delete(id), ...options,
    });
    return { controller, calls, shown, hidden, baselines, timers,
      set(values) { ({ sha = sha, busy = busy, entered = entered, online = online, status = status, error = error } = values); },
      async advance(ms) {
        const end = time + ms;
        for (;;) {
          const next = [...timers].sort((a, b) => a[1].at - b[1].at)[0];
          if (!next || next[1].at > end) break;
          time = next[1].at; timers.delete(next[0]); await next[1].fn();
        }
        time = end;
      },
    };
  }
  test('same SHA is silent, changed SHA shows one notice and never replaces baseline', async () => {
    const f = fixture(); await f.controller.check(); await f.advance(T.poll);
    assert.equal(f.shown.length, 0); assert.equal(f.calls.length, 2);
    f.set({ sha: 'b'.repeat(40) }); await f.advance(T.poll);
    await f.advance(T.poll * 2);
    assert.equal(f.shown.length, 1); assert.equal(f.shown[0].mode, 'available');
    assert.deepEqual(f.baselines, ['a'.repeat(40)]); assert.equal(f.controller.state.baseline, 'a'.repeat(40));
  });
  test('dismissal throttles all reminders including repeated failures for fifteen minutes', async () => {
    const f = fixture(); await f.controller.check(); f.set({ sha: 'b'.repeat(40) }); await f.controller.check();
    f.controller.dismiss(); assert.equal(f.controller.state.visible, false);
    f.controller.rejection(new TypeError('Failed to fetch dynamically imported module: /feature.js'));
    await f.advance(T.dismiss - 1); assert.equal(f.shown.length, 1);
    await f.advance(1); assert.equal(f.shown.length, 2); assert.equal(f.shown[1].mode, 'failed');
  });
  test('landing, hidden tabs, blocking activities and input defer and hide the notice', async () => {
    const f = fixture(); f.set({ entered: false }); await f.controller.check();
    f.set({ sha: 'b'.repeat(40) }); await f.controller.check(); assert.equal(f.shown.length, 0);
    f.set({ entered: true, busy: true }); f.controller.refresh(); assert.equal(f.shown.length, 0);
    f.set({ busy: false }); f.controller.refresh(); assert.equal(f.shown.length, 1);
    f.set({ busy: true }); f.controller.refresh(); assert.equal(f.controller.state.visible, false);
    f.set({ busy: false }); f.controller.visibility(true); assert.equal(f.controller.state.visible, false);
    await f.advance(T.hidden - 1); f.controller.visibility(false); assert.equal(f.calls.length, 2);
    f.controller.visibility(true); await f.advance(T.hidden); f.controller.visibility(false);
    assert.equal(f.calls.length, 3); assert.equal(f.controller.state.visible, true);
  });
  test('module-load failure shows the recovery copy immediately even if the version GET fails', async () => {
    for (const message of ['Failed to fetch dynamically imported module', 'error loading dynamically imported module', 'Importing a module script failed']) {
      const f = fixture(); await f.controller.check(); f.set({ error: true });
      assert.equal(f.controller.rejection(new TypeError(message)), true);
      assert.equal(f.shown[0].mode, 'failed'); assert.equal(f.calls.length, 2);
    }
    assert.equal(isModuleLoadFailure(new Error('ordinary game error')), false);
    const f = fixture(); assert.equal(f.controller.rejection('ordinary game error'), false); assert.equal(f.calls.length, 0);
    assert.doesNotMatch(read('js/ui3/update_notice.js'), /preventDefault\(|stopImmediatePropagation\(/);
    assert.match(read('js/demo_diagnostics.js'), /addEventListener\('unhandledrejection',error\)/);
  });
  test('five failures back off to ten minutes; offline stops GETs and online recovers', async () => {
    const f = fixture(); await f.controller.check(); f.set({ error: true });
    await f.advance(T.poll * 5); assert.equal(f.controller.state.failures, 5);
    const count = f.calls.length; await f.advance(T.backoff - 1); assert.equal(f.calls.length, count);
    await f.advance(1); assert.equal(f.calls.length, count + 1);
    f.set({ online: false }); f.controller.connection(); await f.advance(T.backoff * 2); assert.equal(f.calls.length, count + 1);
    f.controller.visibility(true); await f.advance(T.hidden); f.controller.visibility(false); assert.equal(f.calls.length, count + 1);
    f.set({ online: true, error: false }); f.controller.connection(); await f.controller.check();
    assert.equal(f.controller.state.failures, 0); const resumed = f.calls.length;
    await f.advance(T.poll); assert.equal(f.calls.length, resumed + 1);
  });
  test('missing version disables development; malformed versions retry without changing the baseline', async () => {
    for (const status of [404, 410]) {
      const f = fixture(); f.set({ status }); await f.controller.check(); await f.advance(T.backoff);
      assert.equal(f.controller.state.stopped, true); assert.equal(f.calls.length, 1);
      assert.equal(f.controller.rejection('Importing a module script failed'), false);
    }
    const f = fixture(); await f.controller.check(); f.set({ sha: '<bad version>' }); await f.controller.check();
    assert.equal(f.controller.state.failures, 1); assert.equal(f.shown.length, 0);
    for (const host of ['localhost', '127.0.0.1', '[::1]', 'demo.localhost', 'dev.local', 'dev.test', '']) assert.equal(isUpdateDevHost(host), true);
    assert.equal(isUpdateDevHost('game.example.org'), false);
    const previous = globalThis.window;
    let calls = 0;
    try {
      globalThis.window = { document: { body: {} }, location: { hostname: 'localhost', search: '' }, fetch() { calls++; } };
      assert.equal(installUpdateNotice(), null); assert.equal(calls, 0);
    } finally { globalThis.window = previous; }
  });
  test('concurrent wakeups share one request and stopped requests cannot display stale results', async () => {
    let release, calls = 0;
    const f = fixture({ request: () => { calls++; return new Promise(resolve => { release = resolve; }); } });
    const first = f.controller.check(); f.controller.check(); f.controller.connection(); assert.equal(calls, 1);
    f.controller.stop(); release({ ok: true, json: async () => ({ sha: 'c'.repeat(40) }) }); await first;
    assert.equal(f.controller.state.baseline, null); assert.equal(f.timers.size, 0);
  });
  test('DOM busy detection covers focus, chat, dialogs, portrait/disconnect gates, minigames, and hidden ancestors', () => {
    const doc = { activeElement: { matches: () => false }, querySelectorAll: () => [] };
    assert.equal(updateNoticeBusy(doc), false);
    doc.activeElement.matches = selector => selector.includes('textarea'); assert.equal(updateNoticeBusy(doc), true);
    doc.activeElement.matches = () => false;
    let selected = '';
    doc.querySelectorAll = selector => { selected = selector; return [{ getClientRects: () => [{}], closest: () => null }]; };
    assert.equal(updateNoticeBusy(doc), true);
    for (const selector of ['dialog[open]', '#minigame', '#rotateHint', '#mpOver', '#mpGone', '#chatBox.open', '[data-nq-classphoto]']) assert.ok(selected.includes(selector));
    doc.querySelectorAll = () => [{ getClientRects: () => [{}], closest: () => ({ hidden: true }) }]; assert.equal(updateNoticeBusy(doc), false);
  });
  test('bilingual accessible toast and all changed runtime files pass the dist text gate', async () => {
    assert.equal(UPDATE_COPY.available.vi, 'Có bản cập nhật mới. Tải lại để chơi bản mới nhất.');
    assert.equal(UPDATE_COPY.failed.vi, 'Có bản cập nhật mới. Tải lại để tiếp tục.');
    for (const pair of Object.values(UPDATE_COPY)) { assert.ok(pair.vi); assert.ok(pair.en); }
    const source = read('js/ui3/update_notice.js'), css = read('css/ui3/components.css');
    assert.match(source, /markBootNavigation\(\); loc.reload\(\)/); assert.match(source, /aria-live', 'polite'/);
    assert.match(source, /hp3d:world-started/); assert.match(css, /min-width:44px;min-height:44px/);
    assert.match(css, /\.update1-notice\{position:fixed/); assert.match(css, /\.update1-notice[^\n]+transition:none/);
    assert.match(css, /@media\(max-width:600px\)\{\.update1-notice\{top:calc\(6px/, 'TOAST-TOP: owner 19/11 — phone notices sit at the top edge, never mid-screen');
    const { compileRules, releaseText, checkContent } = await import('../tools/build_pages.mjs');
    const rules = compileRules(JSON.parse(read('tools/pages_manifest.json')));
    for (const file of ['js/ui3/update_notice.js', 'js/demo_diagnostics.js', 'css/ui3/components.css']) {
      const text = read(file);
      assert.deepEqual(checkContent(file, releaseText(file, text).check, rules, text).errors, [], file);
    }
  });
}
