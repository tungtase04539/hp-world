import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

test('NX90 cold imports account for legacy metadata; disabled API, construction and registration perform no IO or timers', () => {
  // Isolate builtin instrumentation from the test runner and other fixtures.
  const probe = String.raw`
    import assert from 'node:assert/strict';
    import fs from 'node:fs';
    import fsp from 'node:fs/promises';
    import timers from 'node:timers';
    import timerPromises from 'node:timers/promises';
    import { syncBuiltinESMExports } from 'node:module';
    const calls = [];
    const metadataReads = [];
    const packageFile = ${JSON.stringify(fileURLToPath(new URL('../package.json', import.meta.url)))};
    let importing = true;
    const deny = name => () => { calls.push(name); throw Error('unexpected_work:' + name); };
    const moduleRead = (name, read) => (...args) => {
      const file = String(args[0]);
      // chat/util -> config has one existing package-version read at import.
      // Account for it explicitly; it is forbidden after module evaluation.
      if (importing && file === packageFile && /server\/src\/config\.js:/.test(new Error().stack) &&
        ['fs.readFileSync','fs.openSync'].includes(name)) {
        if (name === 'fs.readFileSync') metadataReads.push('server/package.json');
        return read(...args);
      }
      if (importing && /\.(?:mjs|js)$/.test(file) && !file.includes('/content/') &&
        /node:internal\/modules\/esm\/load/.test(new Error().stack)) return read(...args);
      return deny(name)();
    };
    fs.readFileSync = moduleRead('fs.readFileSync', fs.readFileSync.bind(fs));
    fs.openSync = moduleRead('fs.openSync', fs.openSync.bind(fs));
    for (const name of ['readdirSync','statSync','accessSync','writeFileSync',
      'readFile','readdir','open','stat','access','writeFile','watch']) fs[name] = deny('fs.' + name);
    for (const name of ['readdir','open','stat','access','writeFile','watch']) fsp[name] = deny('fsp.' + name);
    // Node's ESM loader must read its own JavaScript files. Authored content reads
    // and fact-directory discovery are application IO; those remain forbidden.
    fsp.readFile = moduleRead('fsp.readFile', fsp.readFile.bind(fsp));
    for (const name of ['setTimeout','setInterval','setImmediate']) {
      globalThis[name] = deny('global.' + name); timers[name] = deny('timers.' + name);
      timerPromises[name] = deny('timerPromises.' + name);
    }
    syncBuiltinESMExports();
    const { createNpcCompletions, drainNpcCompletions } = await import(${JSON.stringify(new URL('../src/game/v2/npc_completions.js', import.meta.url).href)});
    const { register } = await import(${JSON.stringify(new URL('../src/api/npc.js', import.meta.url).href)});
    importing = false;
    assert.deepEqual(metadataReads, ['server/package.json']);
    const id = 'abcdefab-cdef-4abc-8def-abcdefabcdef';
    const db = new Proxy({}, { get: (_target, key) => deny('db.' + String(key)) });
    const offHost = config => new Proxy({ config }, { get(target, key) {
      if (key === 'config') return target.config;
      return deny('offHost.' + String(key))();
    } });
    process.env.V2_ENABLED = '1';
    register(offHost({ v2: { enabled: false } }));
    register(offHost({ v2: { enabled: true } }), { enabled: false });
    process.env.V2_ENABLED = '0'; register(offHost({}));
    delete process.env.V2_ENABLED; register(offHost({}));
    const facade = createNpcCompletions({ db, getNpcRel: deny('getNpcRel'), content: deny('content'),
      now: deny('now'), factsDir: new URL('file:///nx90-nonexistent-fact-directory/'),
      context: new Proxy({}, { ownKeys: deny('context') }), log: { warn: deny('log') } });
    assert.ok(Object.isFrozen(facade));
    const stopped = facade.stop(); assert.equal(facade.stop(), stopped); await stopped;
    assert.equal((await drainNpcCompletions(db, id)).processed, 0);
    const routes = [], stops = [], services = new Map();
    const registration = register({ db, config: { v2: { enabled: true } },
      nowMs: deny('app.nowMs'), get: deny('app.get'), onStop: fn => stops.push(fn),
      provide: (name, service) => services.set(name, service),
      http: { get: route => routes.push('GET ' + route), post: route => routes.push('POST ' + route) }
    }, { get content() { return deny('opts.content')(); } });
    assert.deepEqual(routes, ['GET /v1/npc', 'POST /v1/npc/talk', 'POST /v1/npc/gift']);
    assert.equal(services.size, 1); assert.ok(services.has('npcRel')); assert.equal(stops.length, 1);
    const stopping = registration.stop(); assert.equal(stops[0](), stopping); await stopping;
    assert.deepEqual(calls, []);
    // Positive controls establish that the application IO/timer guards are armed.
    assert.throws(() => fs.readFileSync('content/forbidden.json'), /unexpected_work:fs.readFileSync/);
    assert.throws(() => fsp.readdir('/nx90-nonexistent-fact-directory/'), /unexpected_work:fsp.readdir/);
    assert.throws(() => globalThis.setTimeout(() => {}, 1), /unexpected_work:global.setTimeout/);
    process.stdout.write('NX90_INERT application_io=0 timers=0 content_getters=0 raw_service_calls=0 legacy_metadata_reads=1\n');
  `;
  const result = spawnSync(process.execPath, ['--input-type=module', '-e', probe], { encoding: 'utf8', timeout: 30000, maxBuffer: 1024 * 1024 });
  assert.ifError(result.error);
  assert.equal(result.status, 0, result.stderr + result.stdout);
  assert.match(result.stdout, /NX90_INERT application_io=0 timers=0 content_getters=0 raw_service_calls=0/);
});
