import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import * as registry from '../../server/src/game/v2/registry.js';
import {v2bus} from '../../server/src/game/v2/bus.js';

function host(config = {}) {
  const calls = [], stops = [], provided = new Map();
  return {
    config, calls, stops, provided,
    provide(name, value) { calls.push(['provide', name]); provided.set(name, value); },
    onStop(fn) { calls.push(['onStop']); stops.push(fn); },
    stop() { for (const fn of stops.slice().reverse()) fn(); },
  };
}
async function temporary(run) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hp-g0c-'));
  fs.writeFileSync(path.join(dir, 'package.json'), '{"type":"module"}');
  try { return await run(dir); }
  finally { fs.rmSync(dir, {recursive: true, force: true}); }
}
const write = (dir, file, source) => fs.writeFileSync(path.join(dir, file), source);
const adapter = 'export async function register(app, ctx) { await app.feature(ctx); }';

test('G0c disabled registry never reads paths or imports feature files', async () => {
  const saved = process.env.V2_ENABLED;
  const marker = '__hpG0cDisabledImport';
  const previous = Object.getOwnPropertyDescriptor(globalThis, marker);
  try {
    await temporary(async dir => {
      write(dir, 'a.js', `globalThis.${marker}++; throw Error('disabled_import');`);
      globalThis[marker] = 0;
      for (const mode of ['unset', 'opts', 'config']) {
        if (mode === 'unset') delete process.env.V2_ENABLED;
        else process.env.V2_ENABLED = 'true';
        const app = host(mode === 'config' ? {v2: {enabled: false}} : {});
        Object.defineProperty(app, 'paths', {get() { throw Error('disabled_paths'); }});
        try {
          assert.equal(await registry.register(app, {featuresDir: dir, ...(mode === 'opts' ? {enabled: false} : {})}), undefined);
          assert.deepEqual(app.calls, []);
          assert.equal(globalThis[marker], 0);
        } finally { app.stop(); }
      }
    });
  } finally {
    if (saved === undefined) delete process.env.V2_ENABLED;
    else process.env.V2_ENABLED = saved;
    if (previous) Object.defineProperty(globalThis, marker, previous);
    else delete globalThis[marker];
  }
});

test('G0c enabled legacy fake host without paths only provides bus and stop', async () => {
  const app = host();
  try {
    assert.equal(registry.v2FeatureDir({}), null);
    assert.equal(registry.v2FeatureDir({paths: {serverRoot: 1}}), null);
    assert.equal(await registry.register(app, {enabled: true}), undefined);
    assert.deepEqual(app.calls, [['provide', 'v2bus'], ['onStop']]);
    assert.equal(app.provided.get('v2bus'), v2bus);
  } finally { app.stop(); }
  assert.equal(v2bus.size(), 0);
});

test('G0c directory filters files, sorts names and freezes feature context after registry stop', async () => {
  await temporary(async dir => {
    for (const file of ['b_two.js', 'a_one.js']) write(dir, file, adapter);
    for (const file of ['README.md', 'Bad-Name.js', 'x.test.js']) write(dir, file, "throw Error('ignored_import');");
    fs.mkdirSync(path.join(dir, 'c_dir'));
    const app = host(), names = [];
    app.feature = async ctx => {
      assert.ok(Object.isFrozen(ctx));
      assert.deepEqual(Object.keys(ctx), ['name', 'enabled', 'bus']);
      assert.equal(ctx.enabled, true);
      assert.equal(ctx.bus, v2bus);
      assert.deepEqual(app.calls.slice(0, 2), [['provide', 'v2bus'], ['onStop']]);
      assert.equal(app.stops.length, 1);
      names.push(ctx.name); app.calls.push(['feature', ctx.name]);
    };
    try {
      await registry.register(app, {enabled: true, featuresDir: dir});
      assert.deepEqual(names, ['a_one', 'b_two']);
      assert.deepEqual(app.calls, [['provide', 'v2bus'], ['onStop'], ['feature', 'a_one'], ['feature', 'b_two']]);
      names.length = 0;
      const loaded = await registry.loadV2Features(app, {dir});
      assert.ok(Object.isFrozen(loaded));
      assert.deepEqual(loaded, ['a_one', 'b_two']);
      assert.deepEqual(names, loaded);
    } finally { app.stop(); }
  });
});

test('G0c invalid exports and thrown registration release the singleton for a fresh host', async () => {
  for (const failing of ['a_one', 'b_two']) await temporary(async dir => {
    write(dir, failing + '.js', failing === 'a_one' ? 'export const other = true;' :
      "export const original = new Error('feature_original'); export function register() { throw original; }");
    const original = failing === 'b_two' ? (await import(pathToFileURL(path.join(dir, 'b_two.js')).href)).original : undefined;
    const app = host();
    try {
      await assert.rejects(registry.register(app, {enabled: true, featuresDir: dir}), asyncError => {
        assert.equal(asyncError.message, `v2_feature_${failing === 'a_one' ? 'invalid' : 'failed'}:${failing}`);
        if (failing === 'b_two') assert.equal(asyncError.cause, original);
        return true;
      });
      assert.equal(v2bus.size(), 0);
      const fresh = host();
      try {
        await registry.register(fresh, {enabled: true});
        assert.deepEqual(fresh.calls, [['provide', 'v2bus'], ['onStop']]);
        app.stop();
        assert.ok(v2bus.size() > 0, 'stale cleanup must preserve the fresh binding');
      } finally { fresh.stop(); }
    } finally { app.stop(); }
    assert.equal(v2bus.size(), 0);
  });
});

test('G0c explicit feature lists override directories and validate all entries', async () => {
  await temporary(async dir => {
    write(dir, 'a_one.js', "throw Error('explicit_list_must_win');");
    const app = host(), seen = [];
    const module = {async register(got, ctx) {
      assert.equal(got, app); assert.ok(Object.isFrozen(ctx));
      assert.equal(ctx.enabled, true); assert.equal(ctx.bus, v2bus); seen.push(ctx.name);
    }};
    try {
      await registry.register(app, {enabled: true, featuresDir: dir, features: [['probe', module]]});
      assert.deepEqual(seen, ['probe']);
      const empty = await registry.loadV2Features(app, {dir, features: []});
      assert.deepEqual(empty, []); assert.ok(Object.isFrozen(empty));
      for (const features of [null, {}, [['probe', module], ['probe', module]], [['Bad-Name', module]],
        [['', module]], [['a'.repeat(42), module]], [['probe', {}]], [['probe', null]], [['probe', module, 1]], [null]]) {
        await assert.rejects(registry.loadV2Features(app, {features}), /v2_feature_invalid:/);
      }
      assert.deepEqual(seen, ['probe'], 'an invalid list must not partially register');
    } finally { app.stop(); }
    const emptyApp = host();
    try { await registry.register(emptyApp, {enabled: true, featuresDir: dir, features: []}); }
    finally { emptyApp.stop(); }
  });
});

test('G0c discovers the serverRoot directory and tolerates a missing directory', async () => {
  await temporary(async root => {
    const dir = path.join(root, 'src', 'game', 'v2', 'features');
    fs.mkdirSync(dir, {recursive: true}); write(dir, 'a_one.js', adapter);
    const app = host(), seen = [];
    app.paths = {serverRoot: root}; app.feature = ctx => seen.push(ctx.name);
    try {
      assert.equal(registry.v2FeatureDir(app), dir);
      await registry.register(app, {enabled: true});
      assert.deepEqual(seen, ['a_one']);
    } finally { app.stop(); }
    const missing = host();
    try {
      await registry.register(missing, {enabled: true, featuresDir: path.join(root, 'missing')});
      assert.deepEqual(missing.calls, [['provide', 'v2bus'], ['onStop']]);
    } finally { missing.stop(); }
  });
});

test('G0c loader accepts paths and file URLs, returns frozen names and propagates filesystem errors', async () => {
  await temporary(async dir => {
    write(dir, 'a_one.js', adapter);
    const app = host(); app.feature = () => {};
    try {
      for (const value of [dir, pathToFileURL(dir), pathToFileURL(dir).href]) {
        const loaded = await registry.loadV2Features(app, {dir: value});
        assert.deepEqual(loaded, ['a_one']); assert.ok(Object.isFrozen(loaded));
      }
      for (const value of [null, undefined, path.join(dir, 'missing')]) {
        const loaded = await registry.loadV2Features(app, {dir: value});
        assert.deepEqual(loaded, []); assert.ok(Object.isFrozen(loaded));
      }
      await assert.rejects(registry.loadV2Features(app, {dir: path.join(dir, 'a_one.js')}), {code: 'ENOTDIR'});
      assert.equal(registry.V2_FEATURE_FILE.test('a'.repeat(41) + '.js'), true);
      assert.equal(registry.V2_FEATURE_FILE.test('a'.repeat(42) + '.js'), false);
    } finally { app.stop(); }
  });
});

test('G0c daily job cap sources and street-task quest key agree with the shared contract', () => {
  const contract = fs.readFileSync(new URL('../../docs/v2/CONTRACTS.md', import.meta.url), 'utf8');
  const sources = contract.match(/^JOB_DAILY_CAP_SOURCES: (.+)$/m);
  const questKey = contract.match(/^JOB_DAILY_CAP_QUEST_KEY: (.+)$/m);
  assert.ok(sources, 'missing JOB_DAILY_CAP_SOURCES contract');
  assert.ok(questKey, 'missing JOB_DAILY_CAP_QUEST_KEY contract');
  assert.equal(questKey[1], 'quest:<accountId>:v2vp.%');
  const source = fs.readFileSync(new URL('../../server/src/game/quest3_engine.js', import.meta.url), 'utf8');
  const list = source.match(/source IN \(([^)]+)\) OR source='quest' AND idempotency_key LIKE \$4/);
  assert.ok(list, 'street-task cap SQL must retain its quest receipt filter');
  assert.deepEqual(new Set([...list[1].matchAll(/'([^']+)'/g)].map(match => match[1])), new Set(sources[1].split(/,\s*/)));
  assert.ok(source.includes('`quest:${account}:v2vp.%`'));
});
