import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const read = file => fs.readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');

test('online settings hydration keeps Phone-B text scale and reduce-motion choices', () => {
  const source = read('js/ui/platform.js');
  const match = source.match(/function applySettings\(v\)\{[\s\S]*?\n\}/);
  assert.ok(match, 'applySettings remains a small, testable boundary');
  const cam = {};
  const root = { style: { values: {}, setProperty(name, value) { this.values[name] = value; } }, dataset: {} };
  const context = {
    localStorage: { getItem: () => JSON.stringify({ textScale: 1.4, reduceMotion: true }) },
    document: { documentElement: root },
    ctx: { cam },
    setBindings() {}, setLargeText: value => { context.large = value; },
  };
  const apply = vm.runInNewContext(`let settings;${match[0]};applySettings`, context);
  apply({ keys: {}, cameraSensitivity: 1, invertCamera: false, textScale: 1, reduceMotion: false, colorVision: 'normal', largeSubtitles: false });
  assert.equal(cam.reduceMotion, true);
  assert.equal(root.style.values['--pc-size-text-scale'], '1.4');
  assert.equal(root.dataset.pcMotion, 'reduce');
  assert.equal(context.large, true);
});

test('landing-page theme input wins first account hydration and is saved', async () => {
  const source = read('js/ui3/theme.js');
  const listeners = {}, storage = new Map(), dataset = {};
  const window = {
    addEventListener(type, fn) { (listeners[type] ||= new Set()).add(fn); },
    removeEventListener(type, fn) { listeners[type]?.delete(fn); },
    dispatchEvent(event) { for (const fn of listeners[event.type] || []) fn(event); },
  };
  const context = {
    window, document: { documentElement: { dataset } },
    localStorage: { getItem: key => storage.get(key) ?? null, setItem: (key, value) => storage.set(key, value) },
    matchMedia: () => ({ matches: false, addEventListener() {} }),
    CustomEvent: class { constructor(type, init) { this.type = type; this.detail = init.detail; } },
    Date, setInterval() {},
  };
  vm.runInNewContext(source, context);
  const api = context.window.hp3dTheme;
  api.setMode('day'); // landing page, before platform.init/connectAccount
  let posted;
  const adapter = api.connectAccount({ load: async () => ({ uiTheme: 'night', textScale: 1 }), save: async value => { posted = value; } });
  await adapter.loaded;
  assert.equal(api.getMode(), 'day');
  assert.equal(posted.uiTheme, 'day');
  adapter.dispose();
});

test('minimap palette refresh invalidates tiles only when a CSS token changes', () => {
  const source = read('js/map2/render.js');
  assert.match(source, /let colors, paletteKey=''/);
  assert.match(source, /if\(colors&&key===paletteKey\)return colors;/);
  assert.equal((source.match(/cache\.clear\(\)/g) || []).length, 1);
  assert.match(source, /const names=\['bg'[\s\S]*'label-line'\]/);
  const keySource = source.match(/const names=\[[\s\S]*?'label-line'\]/)?.[0] || '';
  assert.doesNotMatch(keySource, /phase|dusk|source|tier/);
});

test('rollback removes forward uiTheme JSON before the previous image starts', () => {
  const source = read('phaseD/rel/prod_rollback.ps1');
  const stop = source.indexOf("Invoke-ProdCompose @('stop','auth-worker','storage-worker','game')");
  const sql = source.indexOf("UPDATE game.settings SET value = value - 'uiTheme' WHERE value ? 'uiTheme'");
  const up = source.indexOf("Invoke-ProdCompose @('up','--detach','--no-build','--force-recreate'");
  assert.ok(stop >= 0 && sql > stop && up > sql, 'admin cleanup is ordered between stop and old-image up');
  assert.match(source, /DB_ADMIN_URL_FILE/);
});
