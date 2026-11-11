import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {spawnSync} from 'node:child_process';
import {createHash, randomUUID} from 'node:crypto';
import {PAGES_PUBLISH_VERSION, withPagesPublication, preparePagesCandidate, publishPagesCandidate, recoverPagesPublication} from '../../tools/pages_publish.mjs';

const evidence = process.env.NX165_EVIDENCE;
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
function fixture() {
  const root = fs.mkdtempSync(path.join(process.env.NX165_TMP_ROOT || os.tmpdir(), 'nx165-safe-'));
  const out = path.join(root, 'release'), outside = path.join(root, 'outside');
  fs.mkdirSync(outside); fs.writeFileSync(path.join(outside, 'sentinel'), 'outside bytes must survive');
  return {root, out, outside, options: {out, parent: root}, cleanup: () => fs.rmSync(root, {recursive: true, force: true})};
}
function receipt(text, full = true) {
  const r = {sha: 'a'.repeat(40), builtAt: '2026-11-01T00:00:00.000Z', summary: {files: 1, totalBytes: Buffer.byteLength(text)}};
  if (full) r.files = [['index.html', Buffer.byteLength(text)]];
  return r;
}
function legacy(f, text = 'old', full = false) {
  fs.mkdirSync(f.out); fs.writeFileSync(path.join(f.out, 'index.html'), text);
  fs.writeFileSync(f.out + '.build.json', JSON.stringify(receipt(text, full)));
}
function publish(f, text = 'new') {
  return withPagesPublication(f.options, publication => {
    const tmp = preparePagesCandidate(publication);
    fs.writeFileSync(path.join(tmp, 'index.html'), text);
    return publishPagesCandidate({publication, receipt: receipt(text)});
  });
}
function snapshot(root) {
  const rows = [];
  function walk(file, rel) {
    const s = fs.lstatSync(file);
    if (s.isSymbolicLink()) rows.push([rel, 'link', fs.readlinkSync(file)]);
    else if (s.isDirectory()) { rows.push([rel, 'dir']); for (const name of fs.readdirSync(file).sort()) walk(path.join(file, name), rel + '/' + name); }
    else rows.push([rel, 'file', hash(fs.readFileSync(file))]);
  }
  for (const name of fs.readdirSync(root).sort()) walk(path.join(root, name), name);
  return rows;
}
function refuses(f, work, pattern = /Pages publication|không do build_pages tạo/) {
  const before = snapshot(f.root);
  assert.throws(work, pattern);
  assert.deepEqual(snapshot(f.root), before, 'refusal preserves every path, link and byte, including outside sentinels');
}
function retain(name, data) {
  if (!evidence) return;
  fs.mkdirSync(evidence, {recursive: true});
  fs.writeFileSync(path.join(evidence, name + '.json'), JSON.stringify(data, null, 2) + '\n');
}

test('NX165 helper is import-safe and accepts an owned legacy receipt without new keys or historical hashes', () => {
  assert.equal(PAGES_PUBLISH_VERSION, 'pages-publish/1');
  const f = fixture();
  try {
    legacy(f);
    assert.equal(publish(f).out, f.out);
    assert.equal(fs.readFileSync(path.join(f.out, 'index.html'), 'utf8'), 'new');
    const r = JSON.parse(fs.readFileSync(f.out + '.build.json'));
    assert.deepEqual(Object.keys(r), ['sha', 'builtAt', 'summary', 'files']);
    assert.ok(!('treeSha256' in r));
    assert.equal(recoverPagesPublication(f.options).recovered, false);
    const before = snapshot(f.root); recoverPagesPublication(f.options); assert.deepEqual(snapshot(f.root), before);
    // Repeated first/second/third helper publications reuse only terminal state.
    publish(f, 'third'); assert.equal(fs.readFileSync(path.join(f.out, 'index.html'), 'utf8'), 'third');
    retain('legacy-helper', {receipt: r, snapshot: snapshot(f.root)});
  } finally { f.cleanup(); }
});

for (const mode of ['absent-receipt', 'empty-receipt', 'malformed-receipt', 'invalid-date', 'wrong-sha-type', 'wrong-summary-type', 'wrong-files', 'traversing-file', 'absolute-file', 'receipt-without-tree', 'output-marker']) {
  test('NX165 refuses unowned or mismatched output: ' + mode, () => {
    const f = fixture();
    try {
      legacy(f, 'old', true);
      const marker = f.out + '.build.json';
      if (mode === 'absent-receipt') fs.unlinkSync(marker);
      if (mode === 'empty-receipt') fs.writeFileSync(marker, '{}');
      if (mode === 'malformed-receipt') fs.writeFileSync(marker, '{');
      const r = receipt('old');
      if (mode === 'invalid-date') r.builtAt = 12;
      if (mode === 'wrong-sha-type') r.sha = 17;
      if (mode === 'wrong-summary-type') r.summary = [];
      if (mode === 'wrong-files') r.files = [['index.html', 9]];
      if (mode === 'traversing-file') r.files = [['../outside/sentinel', 3]];
      if (mode === 'absolute-file') r.files = [[path.join(f.outside, 'sentinel'), 3]];
      if (['invalid-date', 'wrong-sha-type', 'wrong-summary-type', 'wrong-files', 'traversing-file', 'absolute-file'].includes(mode)) fs.writeFileSync(marker, JSON.stringify(r));
      if (mode === 'receipt-without-tree') fs.rmSync(f.out, {recursive: true});
      if (mode === 'output-marker') fs.writeFileSync(path.join(f.out, '.hpw_pages_tmp'), '{}');
      refuses(f, () => publish(f)); refuses(f, () => recoverPagesPublication(f.options));
    } finally { f.cleanup(); }
  });
}

for (const mode of ['missing', 'empty', 'unknown-version', 'foreign-out', 'bad-op', 'extra-path', 'symlink-marker']) {
  test('NX165 refuses corrupt or unowned tmp markers: ' + mode, () => {
    const f = fixture();
    try {
      legacy(f); fs.mkdirSync(f.out + '.tmp');
      const m = {version: PAGES_PUBLISH_VERSION, out: f.out, opId: randomUUID()};
      if (mode === 'unknown-version') m.version = 'pages-publish/2';
      if (mode === 'foreign-out') m.out = path.join(f.root, 'other');
      if (mode === 'bad-op') m.opId = '../outside';
      if (mode === 'extra-path') m.path = '../outside';
      const file = path.join(f.out + '.tmp', '.hpw_pages_tmp');
      if (mode !== 'missing') fs.writeFileSync(file, mode === 'empty' ? '' : JSON.stringify(m));
      if (mode === 'symlink-marker') { fs.unlinkSync(file); fs.symlinkSync(path.join(f.outside, 'sentinel'), file); }
      refuses(f, () => publish(f)); refuses(f, () => recoverPagesPublication(f.options));
    } finally { f.cleanup(); }
  });
}

for (const mode of ['no-journal', 'malformed', 'version', 'op-id', 'out', 'phase', 'identity', 'extra-path', 'rolled-back-commit', 'cleanup-before-commit', 'prepared-with-installed-new', 'old-moved-with-receipt', 'unowned-entry', 'tree-mismatch', 'receipt-mismatch']) {
  test('NX165 refuses corrupt, contradictory or cross-target journals: ' + mode, () => {
    const f = fixture();
    try {
      publish(f);
      const file = f.out + '.hpwpub/journal.json', j = JSON.parse(fs.readFileSync(file));
      if (mode === 'no-journal') fs.unlinkSync(file);
      else if (mode === 'malformed') fs.writeFileSync(file, '{');
      else {
        if (mode === 'version') j.version = 'pages-publish/99';
        if (mode === 'op-id') j.opId = '../outside';
        if (mode === 'out') j.out = f.outside;
        if (mode === 'phase') j.phase = 'unknown';
        if (mode === 'identity') j.new.treeSha256 = 'f'.repeat(64);
        if (mode === 'extra-path') j.backup = '../outside';
        if (mode === 'rolled-back-commit') j.rolledBack = true;
        if (mode === 'cleanup-before-commit') { j.phase = 'prepared'; j.cleanupStarted = true; }
        if (mode === 'prepared-with-installed-new') { j.phase = 'prepared'; delete j.cleanupStarted; }
        if (mode === 'old-moved-with-receipt') { j.phase = 'old-moved'; delete j.cleanupStarted; }
        fs.writeFileSync(file, JSON.stringify(j));
      }
      if (mode === 'unowned-entry') fs.writeFileSync(f.out + '.hpwpub/keep', 'unowned');
      if (mode === 'tree-mismatch') fs.writeFileSync(path.join(f.out, 'index.html'), 'bad');
      if (mode === 'receipt-mismatch') fs.writeFileSync(f.out + '.build.json', JSON.stringify(receipt('different')));
      refuses(f, () => recoverPagesPublication(f.options)); refuses(f, () => publish(f));
      retain('refusal-' + mode, {snapshot: snapshot(f.root)});
    } finally { f.cleanup(); }
  });
}

test('NX165 copying a journal and receipt to another target confers no ownership', () => {
  const f = fixture(), other = fixture();
  try {
    publish(f); legacy(other, 'new', true);
    fs.cpSync(f.out + '.hpwpub', other.out + '.hpwpub', {recursive: true});
    refuses(other, () => recoverPagesPublication(other.options), /journal/);
  } finally { f.cleanup(); other.cleanup(); }
});

for (const mode of ['out', 'tmp', 'backup', 'receipt', 'lock', 'nested-output', 'nested-tmp', 'ancestor', 'hardlink']) {
  test('NX165 refuses symlink/reparse or hardlink escapes before changing outside bytes: ' + mode, () => {
    const f = fixture();
    try {
      legacy(f, 'old', true);
      if (mode === 'out') { fs.rmSync(f.out, {recursive: true}); fs.symlinkSync(f.outside, f.out, 'dir'); }
      if (mode === 'tmp') fs.symlinkSync(f.outside, f.out + '.tmp', 'dir');
      if (mode === 'backup') fs.symlinkSync(f.outside, f.out + '.hpwpub', 'dir');
      if (mode === 'receipt') { fs.unlinkSync(f.out + '.build.json'); fs.symlinkSync(path.join(f.outside, 'sentinel'), f.out + '.build.json'); }
      if (mode === 'lock') fs.symlinkSync(path.join(f.outside, 'sentinel'), f.out + '.hpwpub.lock');
      if (mode === 'nested-output') fs.symlinkSync(f.outside, path.join(f.out, 'nested'), 'dir');
      if (mode === 'nested-tmp') {
        fs.mkdirSync(f.out + '.tmp');
        fs.writeFileSync(f.out + '.tmp/.hpw_pages_tmp', JSON.stringify({version: PAGES_PUBLISH_VERSION, out: f.out, opId: randomUUID()}));
        fs.symlinkSync(f.outside, f.out + '.tmp/nested', 'dir');
      }
      if (mode === 'ancestor') {
        const link = path.join(f.root, 'link'); fs.symlinkSync(f.outside, link, 'dir');
        f.options = {out: path.join(link, 'release')};
      }
      if (mode === 'hardlink') { fs.unlinkSync(path.join(f.out, 'index.html')); fs.linkSync(path.join(f.outside, 'sentinel'), path.join(f.out, 'index.html')); }
      refuses(f, () => recoverPagesPublication(f.options)); refuses(f, () => publish(f));
      retain('outside-' + mode, {sentinel: hash(fs.readFileSync(path.join(f.outside, 'sentinel'))), snapshot: snapshot(f.root)});
    } finally { f.cleanup(); }
  });
}

test('NX165 Windows junction containment', {skip: process.platform !== 'win32' && 'junction-specific case requires win32'}, () => {
  const f = fixture();
  try {
    legacy(f); fs.symlinkSync(f.outside, f.out + '.tmp', 'junction');
    refuses(f, () => recoverPagesPublication(f.options)); refuses(f, () => publish(f));
  } finally { f.cleanup(); }
});

test('NX165 rejects root, ancestors, traversal and targets outside the supplied parent', () => {
  const f = fixture();
  try {
    for (const options of [
      {out: path.parse(f.root).root}, {out: process.cwd()}, {out: path.dirname(process.cwd())},
      {out: f.root, protectPaths: [f.out]}, {out: f.root + '/nested/../release'},
      {out: path.join(f.outside, 'release'), parent: f.root}, {out: f.root, parent: f.root},
    ]) refuses(f, () => recoverPagesPublication(options));
  } finally { f.cleanup(); }
});

for (const mode of ['live', 'foreign', 'uncertain', 'malformed', 'invalid-pid']) {
  test('NX165 never steals live, foreign-host or uncertain locks: ' + mode, () => {
    const f = fixture(), kill = process.kill;
    try {
      const value = {pid: process.pid, hostname: os.hostname(), opId: randomUUID()};
      if (mode === 'foreign') value.hostname += '-foreign';
      if (mode === 'invalid-pid') value.pid = -1;
      fs.writeFileSync(f.out + '.hpwpub.lock', mode === 'malformed' ? '{' : JSON.stringify(value));
      if (mode === 'uncertain') process.kill = (pid, signal) => { if (pid === value.pid && signal === 0) throw Object.assign(Error('uncertain'), {code: 'EPERM'}); return kill(pid, signal); };
      refuses(f, () => recoverPagesPublication(f.options)); refuses(f, () => publish(f));
    } finally { process.kill = kill; f.cleanup(); }
  });
}

test('NX165 same-host ESRCH lock takeover is atomic and revalidates ownership', () => {
  const f = fixture(), rename = fs.renameSync;
  try {
    const child = spawnSync(process.execPath, ['-e', 'process.stdout.write(String(process.pid))'], {encoding: 'utf8', timeout: 5_000});
    assert.equal(child.status, 0); const pid = Number(child.stdout); assert.ok(pid > 0);
    const dead = {pid, hostname: os.hostname(), opId: randomUUID()};
    fs.writeFileSync(f.out + '.hpwpub.lock', JSON.stringify(dead));
    assert.equal(recoverPagesPublication(f.options).recovered, false); assert.ok(!fs.existsSync(f.out + '.hpwpub.lock'));
    fs.writeFileSync(f.out + '.hpwpub.lock', JSON.stringify(dead));
    const live = {pid: process.pid, hostname: os.hostname(), opId: randomUUID()};
    fs.renameSync = function(from, to) {
      if (from === f.out + '.hpwpub.lock' && String(to).startsWith(from + '.stale.')) fs.writeFileSync(from, JSON.stringify(live));
      return rename.call(this, from, to);
    };
    assert.throws(() => recoverPagesPublication(f.options), /ownership changed/);
    assert.deepEqual(JSON.parse(fs.readFileSync(f.out + '.hpwpub.lock')), live);
    assert.equal(fs.readFileSync(path.join(f.outside, 'sentinel'), 'utf8'), 'outside bytes must survive');
    assert.ok(!fs.readdirSync(f.root).some(n => n.includes('.stale.')));
    retain('lock-takeover', {deadPid: pid, ownershipRevalidated: true, sentinel: hash(fs.readFileSync(path.join(f.outside, 'sentinel')))});
  } finally { fs.renameSync = rename; f.cleanup(); }
});

test('NX165 an in-use old directory fails before any old byte or receipt is removed', () => {
  const f = fixture(), rename = fs.renameSync, rm = fs.rmSync; let attempts = 0, removals = 0;
  try {
    legacy(f); const before = snapshot(f.out), receiptBefore = fs.readFileSync(f.out + '.build.json');
    fs.renameSync = function(from, to) {
      if (from === f.out && to === f.out + '.hpwpub/old') { attempts++; throw Object.assign(Error('sharing'), {code: 'EPERM'}); }
      return rename.call(this, from, to);
    };
    fs.rmSync = function(file, ...args) { if (file === f.out || file === f.out + '.hpwpub/old') removals++; return rm.call(this, file, ...args); };
    assert.throws(() => publish(f), /sharing/);
    assert.equal(attempts, process.platform === 'win32' ? 6 : 1); assert.equal(removals, 0);
    assert.deepEqual(snapshot(f.out), before); assert.deepEqual(fs.readFileSync(f.out + '.build.json'), receiptBefore);
    fs.renameSync = rename; recoverPagesPublication(f.options);
    assert.deepEqual(snapshot(f.out), before);
    retain('in-use-old', {attempts, removals, tree: before, receipt: hash(receiptBefore)});
  } finally { fs.renameSync = rename; fs.rmSync = rm; f.cleanup(); }
});

test('NX165 a lock owner becoming uncertain during takeover is restored and refused', () => {
  const f = fixture(), kill = process.kill; let probes = 0;
  try {
    const pid = 2147483000;
    fs.writeFileSync(f.out + '.hpwpub.lock', JSON.stringify({pid, hostname: os.hostname(), opId: randomUUID()}));
    process.kill = (p, signal) => {
      if (p === pid && signal === 0) throw Object.assign(Error('owner probe'), {code: ++probes === 1 ? 'ESRCH' : 'EPERM'});
      return kill(p, signal);
    };
    refuses(f, () => recoverPagesPublication(f.options), /uncertain lock owner/);
    assert.equal(probes, 2);
  } finally { process.kill = kill; f.cleanup(); }
});

test('NX165 a fresh helper import performs no filesystem mutation', () => {
  const f = fixture();
  try {
    const url = new URL('../../tools/pages_publish.mjs', import.meta.url).href;
    const code = `import fs from 'node:fs';for(const k of ['writeFileSync','renameSync','rmSync','unlinkSync','mkdirSync'])fs[k]=()=>{throw Error('import mutation '+k)};const m=await import(${JSON.stringify(url)});process.stdout.write(m.PAGES_PUBLISH_VERSION);`;
    const before = snapshot(f.root);
    const result = spawnSync(process.execPath, ['--input-type=module', '-e', code], {cwd: f.root, encoding: 'utf8', timeout: 5_000});
    assert.equal(result.status, 0, result.stderr); assert.equal(result.stdout, PAGES_PUBLISH_VERSION);
    assert.deepEqual(snapshot(f.root), before);
  } finally { f.cleanup(); }
});

test('NX165 standalone publication uses the same locked candidate and recovery protocol', () => {
  const f = fixture();
  try {
    legacy(f);
    withPagesPublication(f.options, publication => {
      const tmp = preparePagesCandidate(publication); fs.writeFileSync(path.join(tmp, 'index.html'), 'new');
    });
    assert.equal(publishPagesCandidate({...f.options, receipt: receipt('new')}).out, f.out);
    assert.equal(fs.readFileSync(path.join(f.out, 'index.html'), 'utf8'), 'new');
    const before = snapshot(f.root); recoverPagesPublication(f.options); assert.deepEqual(snapshot(f.root), before);
  } finally { f.cleanup(); }
});

test('NX165 standalone relative out resolves to the same canonical target', () => {
  const f = fixture();
  try {
    legacy(f);
    withPagesPublication(f.options, publication => {
      const tmp = preparePagesCandidate(publication); fs.writeFileSync(path.join(tmp, 'index.html'), 'new');
    });
    const url = new URL('../../tools/pages_publish.mjs', import.meta.url).href;
    const code = `import {publishPagesCandidate} from ${JSON.stringify(url)};const r=publishPagesCandidate({out:'./release',receipt:${JSON.stringify(receipt('new'))}});process.stdout.write(r.out);`;
    const result = spawnSync(process.execPath, ['--input-type=module', '-e', code], {cwd: f.root, encoding: 'utf8', timeout: 5_000});
    assert.equal(result.status, 0, result.stderr); assert.equal(result.stdout, f.out);
    assert.equal(fs.readFileSync(path.join(f.out, 'index.html'), 'utf8'), 'new');
    recoverPagesPublication(f.options);
  } finally { f.cleanup(); }
});

test('NX165 journal hashes complete multi-chunk binary bytes, relative paths and empty directories', () => {
  const f = fixture();
  try {
    legacy(f);
    const bytes = Buffer.alloc(3 * 64 * 1024 + 19);
    for (let i = 0; i < bytes.length; i++) bytes[i] = ((i * 17) ^ (i >>> 9) ^ (i >>> 16)) & 255;
    const text = 'synthetic publication\n';
    const r = {sha: 'b'.repeat(40), builtAt: '2026-11-01T00:00:00.000Z', summary: {files: 2, totalBytes: Buffer.byteLength(text) + bytes.length},
      files: [['index.html', Buffer.byteLength(text)], ['nested/payload.bin', bytes.length]]};
    withPagesPublication(f.options, publication => {
      const tmp = preparePagesCandidate(publication);
      fs.mkdirSync(path.join(tmp, 'empty')); fs.mkdirSync(path.join(tmp, 'nested'));
      fs.writeFileSync(path.join(tmp, 'index.html'), text); fs.writeFileSync(path.join(tmp, 'nested/payload.bin'), bytes);
      publishPagesCandidate({publication, receipt: r});
    });
    const j = JSON.parse(fs.readFileSync(f.out + '.hpwpub/journal.json'));
    const expected = hash(JSON.stringify([['empty/', null], ['index.html', hash(text)], ['nested/', null], ['nested/payload.bin', hash(bytes)]]));
    assert.equal(j.new.treeSha256, expected);
    assert.equal(j.new.receiptSha256, hash(fs.readFileSync(f.out + '.build.json')));
    assert.deepEqual(fs.readFileSync(path.join(f.out, 'nested/payload.bin')), bytes);
    const before = snapshot(f.root); recoverPagesPublication(f.options); assert.deepEqual(snapshot(f.root), before);
    retain('multi-chunk-identity', {tree: expected, receipt: j.new.receiptSha256, bytes: bytes.length, emptyDirectoryRetained: true});
  } finally { f.cleanup(); }
});

test('NX165 a nested backup publisher cannot take live old recovery material', () => {
  const f = fixture(), rename = fs.renameSync; let reached = false, before, after;
  try {
    legacy(f, 'old', true);
    fs.renameSync = function(from, to) {
      const result = rename.call(this, from, to);
      if (from === f.out + '.build.json' && to === f.out + '.hpwpub/old.build.json') {
        reached = true; before = snapshot(f.root);
        const nestedOut = f.out + '.hpwpub/old';
        const nested = {...f, out: nestedOut, options: {out: nestedOut, parent: path.dirname(nestedOut)}};
        assert.throws(() => publish(nested, 'foreign replacement'), /nested publication/);
        after = snapshot(f.root); assert.deepEqual(after, before, 'a second target preserves the outer live backup and receipt');
      }
      return result;
    };
    publish(f);
    assert.ok(reached); assert.equal(fs.readFileSync(path.join(f.out, 'index.html'), 'utf8'), 'new');
    recoverPagesPublication(f.options);
  } finally {
    retain('nested-backup-publication', {reached, before, after, final: snapshot(f.root)});
    fs.renameSync = rename; f.cleanup();
  }
});

test('NX165 refuses nested targets in published trees, reserved tmp/backup parents and an active first target', () => {
  const f = fixture();
  try {
    publish(f);
    for (const out of [path.join(f.out, 'inner'), f.out + '.hpwpub/inner', f.out + '.tmp/inner']) {
      refuses(f, () => withPagesPublication({out}, () => assert.fail('nested publisher acquired a lease')), /nested publication/);
    }
    const other = path.join(f.root, 'first');
    withPagesPublication({out: other}, () => {
      refuses(f, () => withPagesPublication({out: path.join(other, 'inner')}, () => assert.fail('nested first publisher acquired a lease')), /nested publication/);
      assert.ok(!fs.existsSync(other), 'refusal creates no ancestor output while its publisher holds exclusion');
    });
  } finally { f.cleanup(); }
});
