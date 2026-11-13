await import('./net/register.mjs');
const {default: test} = await import('node:test');
const {default: assert} = await import('node:assert/strict');
const fs = await import('node:fs');
const {createHash} = await import('node:crypto');
const {execFileSync} = await import('node:child_process');
const {read, root} = await import('./fixtures/doson_m1c/harness.mjs');
import {gitHas} from './helpers/env_gate.mjs';

test('M1c flag-off leaves boot bytes and the module import boundary intact', () => {
  assert.equal(fs.existsSync(new URL('js/doson.js', root)), true, 'M1c runtime missing');
  assert.equal(fs.existsSync(new URL('js/doson_loader.js', root)), true, 'M1c loader missing');
  // These hashes prove M1c's boot delta, before later independent world/boot work.
  // Keep both sides of its published merge pinned; inspect live imports below.
  const m1c = '1b03aa732954b515303fb628df0e794620528f0a';
  assert.ok(gitHas(m1c + '^1'), 'M1c boot byte proof requires local merge history: ' + m1c);
  for (const [file, expected] of Object.entries(read('boot_hashes.json'))) {
    for (const rev of [m1c + '^1', m1c]) {
      const bytes = execFileSync('git', ['show', `${rev}:${file}`], {cwd: root, timeout: 30000, maxBuffer: 8 * 1024 * 1024});
      assert.equal(createHash('sha256').update(bytes).digest('hex'), expected, `${rev}:${file}`);
    }
  }
  const files = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard', '--', 'js'], {cwd: root, encoding: 'utf8', timeout: 30000}).trim().split('\n');
  const mentions = [...files, 'index.html'].filter(file => /doson(?:_loader)?\.js/.test(fs.readFileSync(new URL(file, root), 'utf8')));
  assert.ok(mentions.every(file => /^js\/doson(?:_loader)?\.js$/.test(file)), mentions.join('\n'));
  const loader = fs.readFileSync(new URL('js/doson_loader.js', root), 'utf8');
  assert.doesNotMatch(loader, /from\s*['"]three|\bdocument\b|\bwindow\b|setInterval\s*\(/);
});

test('M1c Pages ships exactly the two new runtime modules and no corridor data', async () => {
  const {compileRules, selectFiles} = await import('../tools/build_pages.mjs');
  const rules = compileRules(JSON.parse(fs.readFileSync(new URL('tools/pages_manifest.json', root))));
  const newFiles = ['js/doson.js', 'js/doson_loader.js', 'content/doson/manifest.json', 'content/doson/budget.json', 'content/doson/cells/30,30.json.gz'];
  assert.deepEqual(selectFiles(newFiles, rules).files, newFiles.slice(0, 2));
  assert.equal(fs.existsSync(new URL('js/doson.js', root)), true, 'M1c Pages runtime missing');
});
