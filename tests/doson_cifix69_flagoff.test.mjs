await import('./net/register.mjs');
const {default: test} = await import('node:test');
const {default: assert} = await import('node:assert/strict');
const {readFileSync} = await import('node:fs');
const {createHash} = await import('node:crypto');

// Run the existing guard verbatim, with separate historical and working bytes.
const source = readFileSync(new URL('./doson_flagoff.test.mjs', import.meta.url), 'utf8');
const start = source.indexOf("test('M1c flag-off leaves boot bytes and the module import boundary intact', () => {");
assert.ok(start >= 0, 'M1c boot/import guard must remain present');
const bodyStart = source.indexOf('\n', start) + 1;
const end = source.indexOf('\n});', bodyStart);
assert.ok(end > bodyStart, 'M1c boot/import guard must remain complete');
const guard = new Function('assert', 'fs', 'createHash', 'execFileSync', 'read', 'root', 'gitHas', source.slice(bodyStart, end));
const bootFiles = ['js/mapdata.js', 'index.html', 'js/main.js', 'js/world.js', 'js/traffic.js'];
const merge = '1b03aa732954b515303fb628df0e794620528f0a';
const root = new URL('file:///cifix69-fixture/');
const hash = bytes => createHash('sha256').update(bytes).digest('hex');

function fixture() {
  const boot = new Map(bootFiles.map(file => [file, Buffer.from(`// original ${file}\n`)]));
  const history = new Map([merge + '^1', merge].map(rev => [rev, new Map(boot)]));
  const working = new Map([...boot, ['js/doson.js', Buffer.from('export const runtime = true;\n')],
    ['js/doson_loader.js', Buffer.from('export const loader = true;\n')]]);
  const hashes = Object.fromEntries([...boot].map(([file, bytes]) => [file, hash(bytes)]));
  const fileOf = url => decodeURIComponent(url.pathname.slice(root.pathname.length));
  const fs = {
    existsSync: url => working.has(fileOf(url)),
    readFileSync(url, encoding) {
      const bytes = working.get(fileOf(url));
      assert.ok(bytes, 'unexpected working read: ' + url);
      return encoding ? bytes.toString(encoding) : bytes;
    },
  };
  const execFileSync = (command, args, options) => {
    assert.equal(command, 'git'); assert.equal(options.cwd, root);
    if (args[0] === 'ls-files') return [...working.keys()].filter(file => file.startsWith('js/')).join('\n');
    assert.equal(args[0], 'show', 'unexpected Git operation');
    const [rev, file] = args[1].split(':');
    assert.ok(history.has(rev), 'M1c history must use its immutable merge');
    assert.ok(history.get(rev).has(file), 'unexpected historical path: ' + file);
    return history.get(rev).get(file);
  };
  const read = name => { assert.equal(name, 'boot_hashes.json'); return hashes; };
  return {working, history, run: () => guard(assert, fs, createHash, execFileSync, read, root, rev => history.has(rev))};
}

test('CIFIX69 M1c guard accepts later school and boot changes without repinning its byte proof', () => {
  const f = fixture(); f.run();
  f.working.set('js/world.js', Buffer.from('// SCHOOLS2011:begin legacy\nif (SCHOOLS_ON) scene.remove(legacy);\n// SCHOOLS2011:end\n'));
  assert.doesNotThrow(f.run, 'SC07R legacy cleanup is outside the M1c byte proof');
  f.working.set('js/main.js', Buffer.from('const advertise = () => v2Online(gameCtx);\n'));
  assert.doesNotThrow(f.run, 'independent SC07R/V2 boot changes are outside the M1c byte proof');
});

test('CIFIX69 M1c guard still checks all five original hashes before and after its merge', () => {
  const f = fixture();
  for (const files of f.history.values()) for (const file of bootFiles) {
    const original = files.get(file);
    files.set(file, Buffer.concat([original, Buffer.from('// unexpected M1c boot edit\n')]));
    assert.throws(f.run, error => error.code === 'ERR_ASSERTION' && error.message.includes(file), file);
    files.set(file, original);
  }
  f.run();
  f.history.delete(merge + '^1');
  assert.throws(f.run, /M1c boot byte proof requires local merge history/, 'missing history must fail, never skip');
});

test('CIFIX69 M1c guard rejects current boot and bridge references to either runtime module', () => {
  const f = fixture();
  for (const file of [...bootFiles, 'js/bridge.js']) for (const module of ['doson.js', 'doson_loader.js']) {
    const original = f.working.get(file);
    const forms = file.endsWith('.html') ? [`<script type="module" src="./js/${module}"></script>`]
      : [`import './${module}';`, `void import('./${module}');`];
    for (const form of forms) {
      f.working.set(file, Buffer.from(form));
      assert.throws(f.run, error => error.code === 'ERR_ASSERTION' && error.operator === '==' && error.message.includes(file), file + ': ' + form);
    }
    if (original) f.working.set(file, original); else f.working.delete(file);
  }
  f.run();
});

test('CIFIX69 M1c guard retains the loader dependency, DOM and timer prohibitions', () => {
  const f = fixture(), file = 'js/doson_loader.js', original = f.working.get(file);
  for (const added of ["import * as THREE from 'three';", 'document.createElement("div");', 'window.location;', 'setInterval(() => {}, 1000);']) {
    f.working.set(file, Buffer.concat([original, Buffer.from(added)]));
    assert.throws(f.run, {code: 'ERR_ASSERTION'}, added);
  }
  f.working.set(file, original); f.run();
});
