import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test, { after } from 'node:test';
import { fileURLToPath } from 'node:url';

const script = process.env.PUBLISH_SCRIPT_UNDER_TEST || fileURLToPath(new URL('../../phaseD/publish_bundle.sh', import.meta.url));
const bash = process.platform === 'win32' ? 'C:/Program Files/Git/bin/bash.exe' : 'bash';
const fixtures = [];
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');
const slash = p => p.replace(/\\/g, '/');
function cleanGitEnv() {
  const env = { ...process.env, GIT_TERMINAL_PROMPT: '0', GIT_CONFIG_NOSYSTEM: '1' };
  for (const key of ['GIT_DIR', 'GIT_WORK_TREE', 'GIT_INDEX_FILE', 'GIT_COMMON_DIR', 'GIT_OBJECT_DIRECTORY',
    'GIT_ALTERNATE_OBJECT_DIRECTORIES', 'GIT_NAMESPACE', 'GIT_CONFIG_PARAMETERS', 'GIT_CONFIG_COUNT']) delete env[key];
  return env;
}
const git = (cwd, ...args) => {
  const result = spawnSync('git', ['-C', cwd, ...args], {
    encoding: 'utf8', timeout: 15000, windowsHide: true,
    env: cleanGitEnv(),
  });
  assert.equal(result.status, 0, result.error?.message || result.stderr);
  return result.stdout.trim();
};

function write(root, relative, bytes) {
  const dest = path.join(root, relative);
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.writeFileSync(dest, bytes);
}

// Build a regular USTAR archive so negative cases cannot depend on a host tar's
// handling of duplicate paths, symlinks, or traversal entries.
function tar(entries) {
  const parts = [];
  for (const entry of entries) {
    const bytes = Buffer.from(entry.bytes || '');
    const header = Buffer.alloc(512);
    const text = (value, at, size) => header.write(value, at, size, 'ascii');
    const octal = (value, at, size) => text(value.toString(8).padStart(size - 1, '0') + '\0', at, size);
    text(entry.name, 0, 100);
    octal(0o644, 100, 8);
    octal(0, 108, 8);
    octal(0, 116, 8);
    octal(bytes.length, 124, 12);
    octal(0, 136, 12);
    header.fill(32, 148, 156);
    text(entry.type || '0', 156, 1);
    text(entry.link || '', 157, 100);
    text('ustar\0', 257, 6);
    text('00', 263, 2);
    const checksum = header.reduce((sum, byte) => sum + byte, 0);
    text(checksum.toString(8).padStart(6, '0') + '\0 ', 148, 8);
    parts.push(header, bytes, Buffer.alloc((512 - bytes.length % 512) % 512));
  }
  return Buffer.concat([...parts, Buffer.alloc(1024)]);
}

function glb() {
  const json = Buffer.from(JSON.stringify({ asset: { version: '2.0' } }).padEnd(32, ' '));
  const bytes = Buffer.alloc(20 + json.length);
  bytes.write('glTF');
  bytes.writeUInt32LE(2, 4);
  bytes.writeUInt32LE(bytes.length, 8);
  bytes.writeUInt32LE(json.length, 12);
  bytes.writeUInt32LE(0x4e4f534a, 16);
  json.copy(bytes, 20);
  return bytes;
}

function fixture({ collision = false, mutation, assetBytes = glb(), tag = 'TESTBUNDLE', manifestPatch = {}, bundlePaths } = {}) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'hpw-publish-test-'));
  fixtures.push(root);
  const repo = path.join(root, 'laptop');
  const mac = path.join(root, 'mac');
  const origin = path.join(root, 'origin.git');
  const work = path.join(root, 'work');
  fs.mkdirSync(repo);
  git(repo, 'init', '-q', '--initial-branch=dot3');
  git(repo, 'config', 'user.name', 'Publish fixture');
  git(repo, 'config', 'user.email', 'publish-fixture@example.invalid');
  const paths = bundlePaths || (tag === 'NQOCQ2'
    ? ['assets', 'assets_lite'].flatMap(kind => ['hs', 'hsw', 'cn', 'le'].flatMap(outfit =>
      ['male', 'female'].map(gender => `${kind}/n2/nq_${outfit}_${gender}.glb`)))
    : ['assets/n2/fixture.glb', 'assets_lite/n2/fixture.glb']);
  write(repo, 'existing.txt', 'Preserve the previous asset tree.\n');
  if (collision) write(repo, paths[0], glb());
  git(repo, 'add', '.');
  git(repo, 'commit', '-qm', 'Published seed');
  const old = git(repo, 'rev-parse', 'HEAD');
  git(repo, 'branch', 'assets-storage', old);
  write(repo, 'js/assets.js', `export const ASSETS_SHA = '${old}';\n`);
  write(repo, 'docs/TESTBUNDLE_REPORT.md', 'Fixture accepted.\nSTATUS: GO\n');
  write(repo, 'server/.fixture', 'Keep the server directory in checker worktrees.\n');
  write(repo, 'tools/check_assets.mjs', `import fs from 'node:fs';
const source=fs.readFileSync('js/assets.js','utf8');
const pin=source.match(/[0-9a-f]{40}/)[0];
console.log('CHECK_ASSETS_PIN '+pin);
if(process.env.PUBLISH_FIXTURE_FAIL_CHECK==='1'&&pin!==process.env.PUBLISH_FIXTURE_OLD){console.error('fixture rejects proposed pin');process.exit(7)}
console.log('==> ĐỦ');
`);
  git(repo, 'add', '.');
  git(repo, 'commit', '-qm', 'Code baseline');
  git(repo, 'branch', 'noibo');
  git(root, 'clone', '-q', '--bare', repo, origin);
  git(repo, 'remote', 'add', 'origin', slash(origin));
  git(root, 'clone', '-q', '--no-hardlinks', repo, mac);
  git(mac, 'branch', 'noibo', 'origin/noibo');
  git(mac, 'branch', 'assets-storage', 'origin/assets-storage');
  fs.mkdirSync(path.join(mac, 'node_modules'));
  fs.mkdirSync(path.join(mac, 'server/node_modules'), { recursive: true });
  write(work, 'phaseD/final_gate.log', `ASSETS_PUBLISHED SEED ${old} parent=${old} files=2 tar_sha256=${'0'.repeat(64)} 2026-11-14T00:00:00Z (fixture)\n`);
  const files = paths.map(p => ({ path: p, bytes: assetBytes.length, sha256: sha256(assetBytes) }));
  const manifestBytes = Buffer.from(JSON.stringify({ schema: tag === 'NQOCQ2' ? 'hp.nqocq2-bundle/1' : 'hp.fixture-bundle/1', expectedParent: old, files, ...manifestPatch }) + '\n');
  const manifest = path.join(root, `${tag}_MANIFEST.json`);
  fs.writeFileSync(manifest, manifestBytes);
  let entries = [{ name: path.basename(manifest), bytes: manifestBytes }, ...files.map(f => ({ name: f.path, bytes: assetBytes }))];
  if (mutation) entries = mutation(entries);
  const archive = path.join(root, 'fixture.tar');
  fs.writeFileSync(archive, tar(entries));
  fs.writeFileSync(archive + '.sha256', `${sha256(fs.readFileSync(archive))}  fixture.tar\n`);
  if (tag === 'NQOCQ2') write(work, 'jobs-out/NQOCQ2F/OWNER_APPROVAL.json', JSON.stringify({
    schema: 'hp.owner-visual-approval/1', tag: 'NQOCQ2F', decision: 'approved', ownerWords: 'Duyệt hết',
    candidateTarSha256: sha256(fs.readFileSync(archive)),
  }) + '\n');
  const ssh = path.join(root, 'ssh-fixture.sh');
  if (process.platform === 'win32') {
    // Mac uses ordinary symlinks. Windows fixture hosts can create junctions
    // without SeCreateSymbolicLinkPrivilege; Bash also unlinks these with rm.
    write(root, 'fixture-bin/ln', `#!/usr/bin/env bash
set -euo pipefail
[[ "$#" == 3 && "$1" == -s ]] || exit 92
node - "$2" "$3" <<'NODE'
const fs=require('fs');fs.symlinkSync(process.argv[2],process.argv[3],'junction');
NODE
`);
    fs.chmodSync(path.join(root, 'fixture-bin/ln'), 0o755);
  }
  fs.writeFileSync(ssh, `#!/usr/bin/env bash
set -euo pipefail
if [[ -n "$PUBLISH_FIXTURE_BIN" ]]; then
  fixture_bin="$PUBLISH_FIXTURE_BIN"
  if command -v cygpath >/dev/null; then fixture_bin=$(cygpath -u "$fixture_bin"); fi
  export PATH="$fixture_bin:$PATH"
fi
while [[ "$#" -gt 0 && "$1" == -* ]]; do
  if [[ "$1" == -o ]]; then shift 2; else shift; fi
done
[[ "$1" == hp-mac ]] || exit 91
shift
exec bash -c "$*"
`);
  fs.chmodSync(ssh, 0o755);
  const env = {
    ...cleanGitEnv(),
    PUBLISH_REPO: slash(repo), PUBLISH_WORK: slash(work), PUBLISH_SSH: slash(ssh),
    PUBLISH_MAC_REPO: slash(mac), PUBLISH_VPS_WAIT_SECONDS: '0',
    PUBLISH_FIXTURE_OLD: old, GIT_TERMINAL_PROMPT: '0', GIT_CONFIG_NOSYSTEM: '1',
    PUBLISH_FIXTURE_BIN: process.platform === 'win32' ? slash(path.join(root, 'fixture-bin')) : '',
    ...(process.platform === 'win32' ? { MSYS: 'winsymlinks:nativestrict' } : {}),
  };
  delete env.GIT_INDEX_FILE;
  delete env.GIT_DIR;
  delete env.GIT_WORK_TREE;
  delete env.NODE_TEST_CONTEXT;
  return { root, repo, mac, work, old, archive, manifest, env, paths, tag };
}

function invoke(f, { dry = true, env = {}, count = f.paths.length } = {}) {
  const timer = process.platform === 'win32' ? 'C:/Program Files/Git/usr/bin/timeout.exe' : 'timeout';
  const budget = f.tag === 'NQOCQ2' ? 420 : 180;
  const result = spawnSync(timer, ['--kill-after=5s', `${budget}s`, bash, script, ...(dry ? ['--dry'] : []), f.tag, slash(f.archive), slash(f.manifest), String(count)], {
    cwd: f.root, env: { ...f.env, ...env }, encoding: 'utf8', timeout: (budget + 15) * 1000,
    killSignal: 'SIGTERM', maxBuffer: 4 << 20, windowsHide: true,
  });
  if (result.status !== 0) {
    const publishRoot = path.join(f.work, `jobs-out/${f.tag}/publish`);
    if (fs.existsSync(publishRoot)) for (const run of fs.readdirSync(publishRoot).filter(name => name.startsWith('run-'))) {
      for (const name of ['mac_check_assets.log', 'mac_cleanup.log', 'mac_rollback.log']) {
        const log = path.join(publishRoot, run, name);
        if (fs.existsSync(log)) result.stderr += `\nFIXTURE ${name}:\n${fs.readFileSync(log, 'utf8').slice(-3000)}`;
      }
    }
  }
  return result;
}

function unchanged(f) {
  assert.equal(git(f.repo, 'rev-parse', 'refs/heads/assets-storage'), f.old);
  assert.equal(git(f.mac, 'rev-parse', 'refs/heads/assets-storage'), f.old);
  assert.equal(git(f.repo, 'branch', '--show-current'), 'dot3');
  assert.equal(fs.readFileSync(path.join(f.work, 'phaseD/final_gate.log'), 'utf8').split('\n').some(line => line.startsWith(`ASSETS_PUBLISHED ${f.tag} `)), false);
}

test('NQOCQ2 owner approval publishes exactly sixteen files using the private Mac baseline', { timeout: 900000 }, () => {
  const f = fixture({ tag: 'NQOCQ2' });
  const baseline = git(f.repo, 'rev-parse', 'noibo');
  git(f.mac, 'update-ref', 'refs/laptop/noibo', baseline);
  git(f.mac, 'update-ref', 'refs/heads/noibo', f.old, baseline);
  const env = { PUBLISH_MAC_CHECK_REF: 'refs/laptop/noibo' };
  const before = fs.readFileSync(path.join(f.work, 'phaseD/final_gate.log'), 'utf8');
  const dry = invoke(f, { env });
  assert.equal(dry.status, 0, dry.error?.message || dry.stdout + dry.stderr);
  assert.match(dry.stdout, /OWNER_APPROVAL_OK NQOCQ2/);
  assert.match(dry.stdout, /DRY_RUN_OK NQOCQ2 .*files=16/);
  unchanged(f);
  const result = invoke(f, { dry: false, env });
  assert.equal(result.status, 0, result.error?.message || result.stdout + result.stderr);
  const next = git(f.repo, 'rev-parse', 'refs/heads/assets-storage');
  assert.equal(git(f.mac, 'rev-parse', 'refs/heads/assets-storage'), next);
  assert.equal(git(f.mac, 'rev-parse', 'noibo'), f.old);
  assert.equal(git(f.mac, 'rev-parse', 'refs/laptop/noibo'), baseline);
  assert.equal(git(f.repo, 'rev-parse', `${next}^`), f.old);
  assert.deepEqual(git(f.repo, 'diff', '--name-status', f.old, next).split('\n').sort(), f.paths.map(p => `A\t${p}`).sort());
  const log = fs.readFileSync(path.join(f.work, 'phaseD/final_gate.log'), 'utf8');
  assert.ok(log.startsWith(before));
  const lines = log.slice(before.length).trimEnd().split('\n');
  assert.equal(lines.length, 1);
  assert.match(lines[0], new RegExp(`^ASSETS_PUBLISHED NQOCQ2 ${next} parent=${f.old} files=16 tar_sha256=${sha256(fs.readFileSync(f.archive))} \\d{4}-\\d{2}-\\d{2}T\\d{2}:\\d{2}:\\d{2}Z \\(owner approved 14/11 "Duyệt hết"\\)$`));
  const published = path.join(f.work, 'jobs-out/NQOCQ2/publish');
  const receipt = JSON.parse(fs.readFileSync(path.join(published, 'PUBLISHED.json')));
  assert.equal(receipt.assetsSha, next);
  assert.equal(receipt.parent, f.old);
  assert.equal(receipt.files, 16);
  assert.equal(receipt.manifestSha256, sha256(fs.readFileSync(f.manifest)));
  assert.deepEqual(fs.readFileSync(path.join(published, 'OWNER_APPROVAL.json')), fs.readFileSync(path.join(f.work, 'jobs-out/NQOCQ2F/OWNER_APPROVAL.json')));
  const retry = invoke(f, { dry: false, env });
  assert.notEqual(retry.status, 0);
  assert.equal(fs.readFileSync(path.join(f.work, 'phaseD/final_gate.log'), 'utf8'), log);
});

test('NQOCQ2 rejects missing or mismatched approval and preserves generic bundle checks', { timeout: 500000 }, async t => {
  for (const [name, change, reason, options = {}] of [
    ['missing approval', (f, file) => fs.unlinkSync(file), /OWNER_APPROVAL/],
    ['rejected decision', (f, file) => { const a = JSON.parse(fs.readFileSync(file)); a.decision = 'rejected'; fs.writeFileSync(file, JSON.stringify(a)); }, /owner approval/i],
    ['different approved tar', (f, file) => { const a = JSON.parse(fs.readFileSync(file)); a.candidateTarSha256 = '0'.repeat(64); fs.writeFileSync(file, JSON.stringify(a)); }, /owner approval/i],
    ['wrong count', () => {}, /exactly 16/, { count: 12 }],
    ['parent mismatch', () => {}, /expectedParent/, { manifestPatch: { expectedParent: '0'.repeat(40) } }],
    ['wrong schema', () => {}, /schema/, { manifestPatch: { schema: 'hp.fixture-bundle/1' } }],
    ['parent path collision', () => {}, /collision/, { collision: true }],
    ['unexpected paired names', () => {}, /exact 16-file set/, { bundlePaths: ['assets', 'assets_lite'].flatMap(kind => ['hs', 'hsw', 'cn', 'other'].flatMap(outfit => ['male', 'female'].map(gender => `${kind}/n2/nq_${outfit}_${gender}.glb`))) }],
  ]) {
    await t.test(name, () => {
      const f = fixture({ tag: 'NQOCQ2', ...options });
      change(f, path.join(f.work, 'jobs-out/NQOCQ2F/OWNER_APPROVAL.json'));
      const result = invoke(f, options.count ? { count: options.count } : {});
      assert.notEqual(result.status, 0, result.stdout + result.stderr);
      assert.match(result.stdout + result.stderr, reason);
      unchanged(f);
    });
  }
});

test('dry run verifies additions while preserving both refs and the success log', { timeout: 200000 }, () => {
  const f = fixture();
  const result = invoke(f);
  assert.equal(result.status, 0, result.error?.message || result.stdout + result.stderr);
  assert.match(result.stdout, /DRY/i);
  unchanged(f);
});

test('path collision and unsafe archive members fail before publication', { timeout: 300000 }, async t => {
  const cases = [
    ['collision', { collision: true }, /collision|exists|existing/i],
    ['traversal', { mutation: entries => [...entries, { name: '../escape.glb', bytes: glb() }] }, /path|unsafe|traversal/i],
    ['symlink', { mutation: entries => entries.map((e, i) => i === 1 ? { name: e.name, type: '2', link: '../target' } : e) }, /link|type|regular/i],
    ['duplicate', { mutation: entries => [...entries, entries[1]] }, /duplicate/i],
    ['extra file', { mutation: entries => [...entries, { name: 'extra.txt', bytes: 'extra' }] }, /extra|unexpected|file set|archive.*set/i],
    ['GLB hash mismatch', { mutation: entries => entries.map((e, i) => i === 1 ? { ...e, bytes: Buffer.alloc(glb().length) } : e) }, /hash|sha256|digest/i],
    ['GLB magic', { assetBytes: Buffer.alloc(glb().length) }, /magic|glb|gltf/i],
    ['GLB high-bit magic', { assetBytes: (() => { const b = glb(); for (let i = 0; i < 4; i++) b[i] |= 128; return b; })() }, /magic|glb|gltf/i],
    ['GLB duplicate JSON', { assetBytes: (() => {
      const chunk = Buffer.alloc(12); chunk.writeUInt32LE(4); chunk.writeUInt32LE(0x4e4f534a, 4); chunk.write('{}  ', 8);
      const b = Buffer.concat([glb(), chunk]); b.writeUInt32LE(b.length, 8); return b;
    })() }, /duplicate|chunk|glb|gltf/i],
  ];
  for (const [name, options, reason] of cases) {
    await t.test(name, () => {
      const f = fixture(options);
      const result = invoke(f);
      assert.notEqual(result.status, 0, result.stdout + result.stderr);
      assert.match(result.stdout + result.stderr, reason);
      unchanged(f);
      assert.equal(fs.existsSync(path.join(f.root, 'escape.glb')), false);
    });
  }
});

test('checksum mismatch and already published tag refuse without ref mutation', { timeout: 200000 }, async t => {
  await t.test('checksum', () => {
    const f = fixture();
    fs.appendFileSync(f.archive, Buffer.from('changed'));
    const result = invoke(f);
    assert.notEqual(result.status, 0, result.stdout + result.stderr);
    assert.match(result.stdout + result.stderr, /checksum|sha256|hash/i);
    unchanged(f);
  });
  await t.test('duplicate tag', () => {
    const f = fixture();
    const log = path.join(f.work, 'phaseD/final_gate.log');
    fs.appendFileSync(log, `ASSETS_PUBLISHED TESTBUNDLE ${f.old} (already published)\n`);
    const before = fs.readFileSync(log, 'utf8');
    const result = invoke(f, { dry: false });
    assert.notEqual(result.status, 0, result.stdout + result.stderr);
    assert.match(result.stdout + result.stderr, /already|duplicate|published/i);
    assert.equal(fs.readFileSync(log, 'utf8'), before);
    assert.equal(git(f.repo, 'rev-parse', 'refs/heads/assets-storage'), f.old);
    assert.equal(git(f.mac, 'rev-parse', 'refs/heads/assets-storage'), f.old);
  });
});

test('Mac parent drift stops before the laptop ref changes', { timeout: 200000 }, () => {
  const f = fixture();
  const other = git(f.mac, 'rev-parse', 'noibo');
  git(f.mac, 'update-ref', 'refs/heads/assets-storage', other, f.old);
  const result = invoke(f, { dry: false });
  assert.notEqual(result.status, 0, result.stdout + result.stderr);
  assert.match(result.stdout + result.stderr, /Mac|parent|moved|tip/i);
  assert.equal(git(f.repo, 'rev-parse', 'refs/heads/assets-storage'), f.old);
  assert.equal(git(f.mac, 'rev-parse', 'refs/heads/assets-storage'), other);
  assert.doesNotMatch(fs.readFileSync(path.join(f.work, 'phaseD/final_gate.log'), 'utf8'), /^ASSETS_PUBLISHED TESTBUNDLE /m);
});

test('Mac checker failure rolls both changed refs back and leaves no publication line', { timeout: 200000 }, () => {
  const f = fixture();
  const result = invoke(f, { dry: false, env: { PUBLISH_FIXTURE_FAIL_CHECK: '1' } });
  assert.notEqual(result.status, 0, result.stdout + result.stderr);
  assert.match(result.stdout + result.stderr, /rollback|restor/i);
  const publishRoot = path.join(f.work, 'jobs-out/TESTBUNDLE/publish');
  const runs = fs.readdirSync(publishRoot).filter(name => name.startsWith('run-'));
  assert.equal(runs.length, 1);
  assert.match(fs.readFileSync(path.join(publishRoot, runs[0], 'mac_check_assets.log'), 'utf8'), /fixture rejects proposed pin/);
  unchanged(f);
});

test('successful publication preserves parent tree and logs exactly once', { timeout: 200000 }, () => {
  const f = fixture();
  const result = invoke(f, { dry: false });
  assert.equal(result.status, 0, result.error?.message || result.stdout + result.stderr);
  const next = git(f.repo, 'rev-parse', 'refs/heads/assets-storage');
  assert.notEqual(next, f.old);
  assert.equal(git(f.mac, 'rev-parse', 'refs/heads/assets-storage'), next);
  assert.equal(git(f.repo, 'rev-parse', `${next}^`), f.old);
  assert.deepEqual(git(f.repo, 'diff', '--name-status', f.old, next).split('\n').sort(), f.paths.map(p => `A\t${p}`).sort());
  const log = path.join(f.work, 'phaseD/final_gate.log');
  const before = fs.readFileSync(log, 'utf8');
  assert.equal(before.split('\n').filter(line => line.startsWith('ASSETS_PUBLISHED TESTBUNDLE ')).length, 1);
  assert.match(before, new RegExp(`ASSETS_PUBLISHED TESTBUNDLE ${next} parent=${f.old} files=2 tar_sha256=[0-9a-f]{64}`));
  assert.match(before, /GitHub origin CHƯA đẩy\)/);
  const duplicate = invoke(f, { dry: false });
  assert.notEqual(duplicate.status, 0);
  assert.equal(fs.readFileSync(log, 'utf8'), before);
});

test('a durable publication record survives loss of the append acknowledgment', { timeout: 200000 }, () => {
  const f = fixture();
  const preload = path.join(f.root, 'fail-final-fsync.cjs');
  fs.writeFileSync(preload, `const fs=require('fs'),path=require('path');
const opened=new Map(),open=fs.openSync,sync=fs.fsyncSync;
fs.openSync=function(file,...args){const fd=open.call(this,file,...args);opened.set(fd,String(file).split(path.sep).join('/'));return fd};
fs.fsyncSync=function(fd){sync.call(this,fd);if(opened.get(fd)?.endsWith('/phaseD/final_gate.log')&&!fs.existsSync(path.join(__dirname,'fsync-injected'))){fs.writeFileSync(path.join(__dirname,'fsync-injected'),'once');throw Object.assign(new Error('fixture lost append acknowledgment'),{code:'EIO'})}};
`);
  const result = invoke(f, { dry: false, env: { NODE_OPTIONS: `--require=${slash(preload)}` } });
  assert.equal(result.status, 0, result.error?.message || result.stdout + result.stderr);
  const next = git(f.repo, 'rev-parse', 'refs/heads/assets-storage');
  assert.notEqual(next, f.old);
  assert.equal(git(f.mac, 'rev-parse', 'refs/heads/assets-storage'), next);
  const lines = fs.readFileSync(path.join(f.work, 'phaseD/final_gate.log'), 'utf8').split('\n');
  assert.equal(lines.filter(line => line.startsWith(`ASSETS_PUBLISHED TESTBUNDLE ${next} `)).length, 1);
  assert.match(result.stdout + result.stderr, /recover|committ|record/i);
});

after(() => {
  for (const fixtureRoot of fixtures) {
    const resolved = path.resolve(fixtureRoot);
    assert.equal(path.dirname(resolved).toLowerCase(), path.resolve(os.tmpdir()).toLowerCase());
    assert.ok(path.basename(resolved).startsWith('hpw-publish-test-'));
    fs.rmSync(resolved, { recursive: true, force: true, maxRetries: 3, retryDelay: 100 });
  }
});
