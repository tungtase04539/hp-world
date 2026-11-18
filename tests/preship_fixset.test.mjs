import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { setFlagsFromString } from 'node:v8';

const read = file => fs.readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');
const rollbackPath = 'phaseD/rel/prod_rollback.ps1';
const readRollback = () => {
  assert.ok(fs.existsSync(new URL(`../${rollbackPath}`, import.meta.url)),
    `Missing tracked rollback script: ${rollbackPath}; restore it from Git before running this test.`);
  return read(rollbackPath);
};
const powershell = process.platform === 'win32' ? 'powershell.exe' : 'pwsh';
const powershellProbe = spawnSync(powershell, ['-NoProfile', '-NonInteractive', '-Command', 'exit 0'], { encoding: 'utf8', windowsHide: true, timeout: 20000 });
const powershellSkip = powershellProbe.error?.code === 'ENOENT'
  ? `PowerShell (${powershell}) is unavailable; run the stubbed recovery checks on a host with PowerShell.` : false;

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
  context.localStorage.getItem = () => JSON.stringify({ textScale: 1.2, reduceMotion: false });
  apply({ textScale: 1.5, reduceMotion: true });
  assert.equal(cam.reduceMotion, false, 'an explicit local false wins over account true');
  assert.equal(root.style.values['--pc-size-text-scale'], '1.2');
  context.localStorage.getItem = () => '{invalid';
  apply({ textScale: 1.3, reduceMotion: true });
  assert.equal(root.style.values['--pc-size-text-scale'], '1.3');
  assert.equal(cam.reduceMotion, true);
});

test('theme reloads read account settings without reapplying camera or input settings', async () => {
  const source = read('js/ui/platform.js').slice(read('js/ui/platform.js').indexOf('export function init(game)'));
  let applied = 0, adapter, retry, calls = 0;
  const net = { online: false };
  const init = vm.runInNewContext(`let mounted=false,ctx;${source.replace('export ', '')};init`, {
    shell() {}, call: async () => { if (++calls === 1) throw Error('temporary connection failure'); return { value: { uiTheme: 'auto' } }; },
    applySettings() { applied++; }, refresh() {}, setInterval(fn, ms) { if (ms === 1000) retry = fn; }, clearInterval() {},
    window: { hp3dTheme: { connectAccount(value) { adapter = value; } } },
  });
  init({ net });
  assert.equal(applied, 0, 'worldReady before live does not lose account hydration');
  net.online = true;
  await retry();
  assert.equal(applied, 0, 'a failed first read remains eligible for retry');
  await retry();
  await retry();
  await adapter.load();
  await adapter.load();
  assert.equal(applied, 1, 'hydrate once, then theme persistence uses a read-only loader');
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

test('minimap palette refresh preserves cached tiles for phase/source/tier and clears on changed tokens', () => {
  const source = read('js/map2/render.js');
  const boundary = source.slice(source.indexOf('let colors, paletteKey='), source.indexOf('const DISTRICTS'));
  // HOTFIX K (18/11, c0004a455): refreshPalette clears through clearTiles(), which first shrinks every evicted tile
  // canvas to 0×0. Run the real two helper lines with the boundary instead of a stand-in.
  const helpers = source.slice(source.indexOf('const freeTile = '), source.indexOf('const bounds = '));
  assert.match(helpers, /^const freeTile = .*\nconst clearTiles = .*\n$/, 'exactly the two tile-release helpers');
  const cache = new Map(), tokens = new Map();
  const refresh = vm.runInNewContext(helpers + boundary.replace('export ', '') + ';refreshPalette', {
    cache, document: { documentElement: {} },
    getComputedStyle: () => ({ getPropertyValue: name => tokens.get(name) || '16px' }),
  });
  const initial = refresh();
  const tile = { width: 512, height: 512 };
  cache.set('visible-tile', tile);
  assert.equal(refresh(), initial);
  assert.equal(refresh(), initial);
  assert.equal(cache.size, 1, 'no-op events keep the exact cached tile');
  assert.deepEqual(tile, { width: 512, height: 512 }, 'a kept tile keeps its canvas memory');
  tokens.set('--map-water', 'changed-theme-token');
  assert.notEqual(refresh(), initial);
  assert.equal(cache.size, 0);
  assert.deepEqual(tile, { width: 0, height: 0 }, 'a cleared tile returns its canvas memory at once');
});

test('rollback removes forward uiTheme JSON before the previous image starts', () => {
  const source = readRollback();
  const tunnel = source.indexOf("Invoke-ProdCompose @('stop','cloudflared')");
  const stop = source.indexOf("Invoke-ProdCompose @('stop','auth-worker','storage-worker','game')");
  const sql = source.indexOf("UPDATE game.settings SET value = value - 'uiTheme' WHERE value ? 'uiTheme'");
  const up = source.indexOf("Invoke-ProdCompose @('up','--detach','--no-build','--force-recreate'");
  assert.ok(tunnel >= 0 && sql > tunnel && stop > sql && up > stop, 'cleanup uses the still-running game, with ingress closed');
  assert.match(source, /Invoke-ProdCompose @\('exec','-T','game','node','--input-type=module','-e',\$removeUiTheme\)/);
  assert.match(source, /urlFile:process.env.DB_URL_FILE,caFile:process.env.DB_CA_FILE/);
  assert.doesNotMatch(source, /DB_ADMIN_URL_FILE|Invoke-Checked node|Push-Location/);
});

test('rollback SQL on PostgreSQL preserves unrelated JSONB and permits app-role cleanup twice', async () => {
  const match = readRollback().match(/UPDATE game\.settings SET value = value - 'uiTheme' WHERE value \? 'uiTheme'/);
  assert.ok(match, 'rollback must contain the app-role JSONB cleanup SQL');
  const sql = match[0];
  setFlagsFromString('--no-wasm-tier-up --no-wasm-async-compilation --wasm-num-compilation-tasks=1 --no-wasm-lazy-compilation --no-wasm-code-gc');
  const { createDb } = await import('../server/src/db/db.js');
  const db = await createDb({ driver: 'pglite' });
  try {
    await db.exec('CREATE SCHEMA game; CREATE TABLE game.settings(account_id integer PRIMARY KEY, value jsonb NOT NULL); CREATE ROLE rollback_app; GRANT USAGE ON SCHEMA game TO rollback_app; GRANT SELECT, UPDATE ON game.settings TO rollback_app;');
    const before = [{ uiTheme: 'night', textScale: 1.4, reduceMotion: true, keys: { forward: 'KeyW' } }, { textScale: 1.2, reduceMotion: false }, {}];
    for (let i = 0; i < before.length; i++) await db.query('INSERT INTO game.settings VALUES($1,$2)', [i, JSON.stringify(before[i])]);
    await db.exec('SET ROLE rollback_app');
    assert.equal((await db.query(sql)).rowCount, 1);
    assert.deepEqual((await db.query('SELECT value FROM game.settings ORDER BY account_id')).rows.map(r => r.value), before.map(({ uiTheme, ...rest }) => rest));
    assert.equal((await db.query(sql)).rowCount, 0, 'cleanup is idempotent');
  } finally { await db.close(); }
});

for (const cleanupFails of [false, true]) test(`rollback executes recovery in order when cleanup ${cleanupFails ? 'fails' : 'succeeds'} (all production calls stubbed)`, { skip: powershellSkip }, () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hp-fixset-rollback-'));
  try {
    fs.writeFileSync(path.join(dir, 'prod_rollback.ps1'), readRollback());
    fs.writeFileSync(path.join(dir, 'release-state.json'), JSON.stringify({ image: 'test-only:new', releaseSha: 'new', previousImage: 'test-only:old', previousBuild: 'test-only' }));
    fs.writeFileSync(path.join(dir, 'prod_common.ps1'), `
$ErrorActionPreference='Stop'
$script:ProdRoot=$PSScriptRoot
function Open-ProdContext { param($Repo,$Execute) }
function Close-ProdContext { Write-Output 'TRACE:close' }
function Set-ReleaseImage { param($Image,$Build) }
function Invoke-Checked { param($Program,$Arguments) }
function Invoke-ProdCompose {
 param([string[]]$ComposeArguments)
 Write-Output ('TRACE:'+($ComposeArguments[0..([Math]::Min(3,$ComposeArguments.Length-1))] -join ','))
 if ($ComposeArguments[0] -eq 'exec') {
  if ($ComposeArguments[-1] -notmatch 'process.env.DB_URL_FILE') { throw 'Wrong container connection' }
  ${cleanupFails ? "throw 'simulated SQL failure'" : ''}
 }
}
function Wait-PrivateHealth { Write-Output 'TRACE:private-health' }
function Wait-PublicHealth { param($Build) Write-Output 'TRACE:public-health' }
function Stop-ProdService { param($Service) throw 'Unexpected emergency stop' }
`);
    const result = spawnSync(powershell, ['-NoProfile', '-NonInteractive', '-File', path.join(dir, 'prod_rollback.ps1'), '-ExecuteProduction'], { encoding: 'utf8', windowsHide: true, timeout: 20000 });
    assert.equal(result.status, 0, result.error?.message || result.stdout + result.stderr);
    const trace = result.stdout;
    const steps = ['TRACE:stop,cloudflared', 'TRACE:exec,-T,game,node', 'TRACE:stop,auth-worker,storage-worker,game', 'TRACE:up,--detach,--no-build,--force-recreate', 'TRACE:private-health', 'TRACE:up,--detach,--no-build,cloudflared', 'TRACE:public-health', 'TRACE:close'];
    let previous = -1;
    for (const step of steps) { const at = trace.indexOf(step); assert.ok(at > previous, trace); previous = at; }
    if (cleanupFails) assert.match(trace, /Could not remove uiTheme[\s\S]*Continuing rollback/);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});
