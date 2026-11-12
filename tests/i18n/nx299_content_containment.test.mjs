import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import test from 'node:test';
import { auditContent, scanContentPairs } from '../../tools/check_i18n_content.mjs';

const tool = new URL('../../tools/check_i18n_content.mjs', import.meta.url);
const policyFile = 'tools/i18n_content_allow.json';
const good = { vi: 'Chọn {item}', en: 'Choose {item}' };
const dataURL = source => 'data:text/javascript,' + encodeURIComponent(source);

function writeJSON(root, file, value) {
  const target = path.join(root, file);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, JSON.stringify(value) + '\n');
}

function writePolicy(root, findings = [], exclusions = []) {
  const counts = new Map();
  for (const finding of findings) counts.set(finding.file, (counts.get(finding.file) ?? 0) + 1);
  writeJSON(root, policyFile, { version: 1, exclusions, baseline: { findings,
    perFile: [...counts].sort().map(([file, count]) => ({ file, count })) } });
}

function fixture(t) {
  const scratch = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'nx299-')));
  const owned = fs.lstatSync(scratch);
  t.after(() => {
    const current = fs.lstatSync(scratch);
    assert.ok(current.isDirectory() && !current.isSymbolicLink());
    assert.equal(current.dev, owned.dev);
    assert.equal(current.ino, owned.ino);
    fs.rmSync(scratch, { recursive: true, force: true });
  });
  const root = path.join(scratch, 'root'), outside = path.join(scratch, 'outside');
  fs.mkdirSync(outside);
  writeJSON(root, 'content/a.json', good);
  writePolicy(root);
  writeJSON(outside, 'sentinel.json', good);
  writePolicy(outside);
  return { scratch, root, outside, serial: 0 };
}

// Only this tool's fs import is wrapped. The loader records attempted target
// opens/reads even on the red implementation; it never relies on permissions.
function guardedRun(box, options, { cli = false, redirectOpen } = {}) {
  const traceFile = path.join(box.scratch, `trace-${box.serial++}.json`);
  const wrapper = dataURL(`
    import fs from 'node:fs';
    import path from 'node:path';
    import { fileURLToPath } from 'node:url';
    const state = globalThis.__nx299FS = { outside: [], calls: [] };
    const outside = ${JSON.stringify(box.outside)};
    const redirect = ${JSON.stringify(redirectOpen ?? null)};
    const observed = new Set(['lstatSync', 'openSync', 'fstatSync', 'readFileSync', 'readdirSync', 'closeSync']);
    export default new Proxy(fs, { get(target, key) {
      if (!observed.has(key)) return target[key];
      return (...args) => {
        const raw = args[0] instanceof URL ? fileURLToPath(args[0]) : args[0];
        const file = typeof raw === 'string' ? path.resolve(raw) : raw;
        state.calls.push({ op: key, file, flags: key === 'openSync' ? args[1] : undefined });
        if (['openSync', 'readFileSync', 'readdirSync'].includes(key) && typeof file === 'string') {
          let real;
          try { real = fs.realpathSync(file); } catch {}
          if (real === outside || real?.startsWith(outside + path.sep)) state.outside.push({ op: key, file });
        }
        if (key === 'openSync' && redirect && file === redirect.file) args[0] = redirect.target;
        return target[key](...args);
      };
    } });
  `);
  const loader = dataURL(`
    export function resolve(specifier, context, nextResolve) {
      if (specifier === 'node:fs' && context.parentURL === ${JSON.stringify(tool.href)})
        return { url: ${JSON.stringify(wrapper)}, shortCircuit: true };
      return nextResolve(specifier, context);
    }
  `);
  const preload = dataURL(`
    import fs from 'node:fs';
    import { register } from 'node:module';
    register(${JSON.stringify(loader)}, ${JSON.stringify(tool.href)});
    process.on('exit', () => fs.writeFileSync(${JSON.stringify(traceFile)}, JSON.stringify(globalThis.__nx299FS)));
  `);
  const args = cli
    ? [fileURLToPath(tool), '--root', box.root, '--json', ...options]
    : ['--input-type=module', '--eval', `const { auditContent } = await import(${JSON.stringify(tool.href)}); console.log(JSON.stringify(auditContent(${JSON.stringify({ root: box.root, ...options })})));`];
  const result = spawnSync(process.execPath, ['--import', preload, ...args], {
    cwd: box.root, encoding: 'utf8', timeout: 15000, maxBuffer: 4 * 1024 * 1024,
  });
  assert.ifError(result.error);
  assert.equal(result.signal, null);
  assert.equal(result.stderr, '');
  return { report: JSON.parse(result.stdout), trace: JSON.parse(fs.readFileSync(traceFile, 'utf8')), status: result.status };
}

function rejected(result, file, code = 'SYMLINK') {
  assert.equal(result.report.ok, false, 'selected symlinks must fail before outside target bytes are read');
  assert.ok(result.report.errors.some(error => error.file === file && error.code === code),
    JSON.stringify(result.report.errors));
  assert.deepEqual(result.trace.outside, [], 'the fs loader must observe no escaped target open or read');
}

test('explicit content symlink is rejected before the outside sentinel is opened', t => {
  const box = fixture(t);
  fs.symlinkSync(path.join(box.outside, 'sentinel.json'), path.join(box.root, 'content/link.json'));
  rejected(guardedRun(box, { files: ['content/link.json'] }), 'content/link.json');
});

test('full and scoped scans reject direct, intermediate, dangling and loop links in both modes', t => {
  for (const kind of ['direct', 'intermediate', 'content-root', 'dangling', 'loop', 'in-root']) {
    const box = fixture(t);
    let boundary = 'content/link.json', selected = boundary;
    if (kind === 'intermediate') {
      boundary = 'content/linked';
      selected = boundary + '/sentinel.json';
      fs.symlinkSync(box.outside, path.join(box.root, boundary), 'dir');
    } else if (kind === 'content-root') {
      boundary = 'content';
      selected = 'content/sentinel.json';
      fs.rmSync(path.join(box.root, 'content'), { recursive: true });
      fs.symlinkSync(box.outside, path.join(box.root, boundary), 'dir');
    } else {
      const target = kind === 'dangling' ? path.join(box.outside, 'absent.json')
        : kind === 'loop' ? 'link.json'
        : kind === 'in-root' ? 'a.json' : path.join(box.outside, 'sentinel.json');
      fs.symlinkSync(target, path.join(box.root, boundary));
    }
    for (const ci of [false, true]) {
      const full = guardedRun(box, { ci });
      const scoped = guardedRun(box, { ci, files: [selected] });
      rejected(full, boundary);
      rejected(scoped, boundary);
      assert.deepEqual(full.report.errors, scoped.report.errors, kind);
      if (ci) {
        assert.equal(full.report.comparison, null);
        assert.equal(scoped.report.comparison, null);
      }
    }
  }
});

test('policy files and their ancestor directories reject outside, dangling and loop links', t => {
  for (const kind of ['file', 'directory', 'dangling', 'loop', 'in-root']) {
    const box = fixture(t);
    const policy = path.join(box.root, policyFile);
    if (kind === 'directory') {
      fs.rmSync(path.join(box.root, 'tools'), { recursive: true });
      fs.symlinkSync(path.join(box.outside, 'tools'), path.join(box.root, 'tools'), 'dir');
    } else {
      fs.unlinkSync(policy);
      if (kind === 'in-root') writePolicy(path.join(box.root, 'local'));
      fs.symlinkSync(kind === 'loop' ? path.basename(policyFile)
        : kind === 'dangling' ? path.join(box.outside, 'absent.json')
        : kind === 'in-root' ? path.join(box.root, 'local', policyFile)
        : path.join(box.outside, policyFile), policy);
    }
    for (const ci of [false, true]) {
      for (const files of [undefined, ['content/a.json']]) {
        const result = guardedRun(box, { ci, files });
        assert.equal(result.report.ok, false);
        assert.equal(result.report.errors[0].code, 'INVALID_POLICY');
        assert.equal(result.report.errors[0].name, 'ContentPolicyError');
        assert.match(result.report.errors[0].message, /symlink/i);
        assert.deepEqual(result.trace.outside, []);
        assert.equal(result.report.comparison, null);
      }
    }
  }
});

test('a rejected link cannot turn recorded debt into a repaired baseline finding', t => {
  const box = fixture(t), file = 'content/link.json';
  writePolicy(box.root, scanContentPairs({ vi: 'Chọn' }, { file }));
  fs.symlinkSync(path.join(box.outside, 'sentinel.json'), path.join(box.root, file));
  for (const files of [undefined, [file]]) {
    const result = guardedRun(box, { ci: true, files });
    rejected(result, file);
    assert.equal(result.report.comparison, null, 'unreadable content is not evidence of a fix');
  }
});

test('selected directories and non-directory ancestors produce structured errors without reads', t => {
  const box = fixture(t);
  fs.mkdirSync(path.join(box.root, 'content/directory.json'));
  writeJSON(box.root, 'content/parent.json', good);
  for (const file of ['content/directory.json', 'content/parent.json/child.json']) {
    const result = guardedRun(box, { files: [file] });
    assert.equal(result.report.ok, false);
    assert.equal(result.report.errors[0].code, 'READ_ERROR');
    assert.equal(result.report.errors[0].name, 'ContentFileError');
    assert.equal(result.report.inventory[0].errors, 1);
    assert.ok(!result.trace.calls.some(call => ['openSync', 'readFileSync'].includes(call.op) && call.file === path.join(box.root, file)));
  }
});

test('regular files use a no-follow descriptor, verify its type and always close it', t => {
  const box = fixture(t), file = path.join(box.root, 'content/a.json');
  const normal = guardedRun(box, { files: ['content/a.json'] });
  assert.equal(normal.report.ok, true);
  const calls = normal.trace.calls, opened = calls.findIndex(call => call.op === 'openSync' && call.file === file);
  assert.ok(opened >= 0, 'JSON must be opened explicitly');
  if (typeof fs.constants.O_NOFOLLOW === 'number')
    assert.ok(calls[opened].flags & fs.constants.O_NOFOLLOW, 'final open must not follow a symlink');
  for (const component of ['content', 'content/a.json'])
    assert.ok(calls.slice(0, opened).some(call => call.op === 'lstatSync' && call.file === path.join(box.root, component)));
  const checked = calls.findIndex((call, index) => index > opened && call.op === 'fstatSync');
  const read = calls.findIndex((call, index) => index > opened && call.op === 'readFileSync');
  assert.ok(checked > opened && read > checked);
  assert.equal(typeof calls[read].file, 'number', 'read bytes from the checked descriptor');
  assert.ok(calls.slice(read + 1).some(call => call.op === 'closeSync' && call.file === calls[read].file));
  const redirected = guardedRun(box, { files: ['content/a.json'] }, {
    redirectOpen: { file, target: path.join(box.root, 'content') },
  });
  assert.equal(redirected.report.ok, false);
  assert.equal(redirected.report.errors[0].code, 'READ_ERROR');
  const afterOpen = redirected.trace.calls.slice(redirected.trace.calls.findIndex(call => call.op === 'openSync' && call.file === file) + 1);
  assert.ok(afterOpen.some(call => call.op === 'fstatSync'));
  assert.ok(afterOpen.some(call => call.op === 'closeSync'));
  assert.ok(!afterOpen.some(call => call.op === 'readFileSync'));
});

test('canonical root aliases preserve ordinary selection, ordering, counters and exclusions', t => {
  const box = fixture(t), alias = path.join(box.scratch, 'alias');
  fs.symlinkSync(box.root, alias, 'dir');
  writeJSON(box.root, 'content/z.json', good);
  writeJSON(box.root, 'content/v2/look_kit.json', { vi: 'Chọn' });
  writePolicy(box.root, [], [{ file: 'content/v2/look_kit.json', reason: 'Reviewed authoring labels' }]);
  for (const ci of [false, true]) {
    const full = auditContent({ root: box.root, ci });
    assert.equal(full.ok, true);
    assert.deepEqual(auditContent({ root: alias, ci }), full);
    assert.deepEqual([full.files, full.scannedFiles, full.excludedFiles], [3, 2, 1]);
    assert.deepEqual(full.inventory.map(row => row.file), ['content/a.json', 'content/v2/look_kit.json', 'content/z.json']);
    assert.equal(full.inventory[1].excludedCount, 1);
    const files = ['content/z.json', './content\\a.json', 'content/a.json'];
    const selected = auditContent({ root: alias, files, ci });
    assert.equal(selected.ok, true);
    assert.deepEqual(selected.inventory.map(row => row.file), ['content/a.json', 'content/z.json']);
    assert.deepEqual([selected.files, selected.scannedFiles, selected.excludedFiles], [2, 2, 0]);
    assert.deepEqual(selected, auditContent({ root: box.root, files, ci }));
  }
  fs.unlinkSync(path.join(box.root, policyFile));
  assert.equal(auditContent({ root: alias, files: ['content/a.json'] }).ok, true);
  assert.equal(auditContent({ root: alias, ci: true }).errors[0].code, 'INVALID_POLICY');
});

test('real CLI keeps strict, CI, explicit selection and malformed options contained', t => {
  const box = fixture(t);
  for (const args of [[], ['--ci'], ['--files', './content/a.json,content/a.json'], ['--ci', '--files', 'content/a.json']]) {
    const result = guardedRun(box, args, { cli: true });
    assert.equal(result.status, 0);
    assert.equal(result.report.ok, true);
    assert.deepEqual(result.trace.outside, []);
  }
  fs.symlinkSync(path.join(box.outside, 'sentinel.json'), path.join(box.root, 'content/link.json'));
  for (const args of [[], ['--ci'], ['--files', 'content/link.json'], ['--ci', '--files', 'content/link.json'], ['--capture-baseline']]) {
    const before = fs.readFileSync(path.join(box.root, policyFile), 'utf8');
    const result = guardedRun(box, args, { cli: true });
    assert.equal(result.status, 1);
    rejected(result, 'content/link.json');
    assert.equal(fs.readFileSync(path.join(box.root, policyFile), 'utf8'), before);
  }
  for (const args of [['--files'], ['--files', ''], ['--files', '../outside/sentinel.json'], ['--files', 'content/a.json/../a.json'],
    ['--files', fileURLToPath(pathToFileURL(path.join(box.outside, 'sentinel.json')))], ['--files', 'content/a.txt'],
    ['--unknown'], ['--ci', '--ci'], ['--root'], ['--ci', '--capture-baseline'], ['--capture-baseline', '--files', 'content/a.json']]) {
    const result = guardedRun(box, args, { cli: true });
    assert.equal(result.status, 1);
    assert.equal(result.report.ok, false);
    assert.equal(result.report.errors[0].code, 'INVALID_OPTIONS');
    assert.deepEqual(result.trace?.outside ?? [], []);
  }
});
