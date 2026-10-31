// Test offline cho bước NHẬP của tools/ai/box_codex.mjs (patch do container — coi là thù địch — sinh ra).
// node --test tests/ai/box_codex.test.mjs   (không cần Docker, không mạng)
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { execFileSync } from 'child_process';
import { checkPath, importPatch, gzContains, checkEvidence } from '../../tools/ai/box_codex.mjs';
import zlib from 'zlib';

const TMP = [];
test.after(() => { for (const d of TMP) fs.rmSync(d, { recursive: true, force: true }); });
const git = (cwd, ...a) => execFileSync('git', a, { cwd, encoding: 'utf8' }).trim();
function mkRepo() {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'boxtest-')); TMP.push(d);
  git(d, 'init', '-q', '-b', 'main'); git(d, 'config', 'user.name', 't'); git(d, 'config', 'user.email', 't@t'); git(d, 'config', 'core.autocrlf', 'false');
  fs.writeFileSync(path.join(d, 'a.txt'), 'one\ntwo\n'); git(d, 'add', '-A'); git(d, 'commit', '-q', '-m', 'base');
  return { d, base: git(d, 'rev-parse', 'HEAD') };
}
function tryImport(patchText, { tag = 't', commits = 'msg one\0', key = 'sk-test-KEY-123' } = {}) {
  const { d, base } = mkRepo();
  const runDir = fs.mkdtempSync(path.join(os.tmpdir(), 'boxrun-')); TMP.push(runDir); const outDir = path.join(runDir, 'out'); fs.mkdirSync(outDir);
  fs.writeFileSync(path.join(outDir, 'result.patch'), patchText); fs.writeFileSync(path.join(outDir, 'commits.txt'), commits);
  const r = importPatch({ repo: d, baseSha: base, tag, model: 'm', effort: 'max', runDir, outDir, key });
  return { r, d, base };
}
const add = (p, body = 'x\n') => `diff --git a/${p} b/${p}\nnew file mode 100644\nindex 0000000..587be6b\n--- /dev/null\n+++ b/${p}\n@@ -0,0 +1 @@\n+${body}`;

test('checkPath', () => {
  for (const ok of ['a.txt', 'js/lm/x.js', 'tools/ai/box/run.sh', 'docs/hooks.md', 'x/hooks/y.js']) assert.equal(checkPath(ok), null, ok);
  for (const bad of ['.git/config', 'x/.GIT/hooks/a', '.gitmodules', 'sub/.gitattributes', '.claude/settings.json', 'CLAUDE.md', 'x/AGENTS.md', '.vscode/tasks.json',
    '.npmrc', '.mcp.json', 'hooks/pre-commit', '.githooks/x', '.husky/pre-commit', '../x', 'a/../../x', '/etc/passwd', 'C:/x', 'a\\b', 'a.txt:ads', 'nul', 'con.txt',
    'GIT~1/config', 'dir./x', 'x ', 'a//b', 'a\nb']) assert.ok(checkPath(bad), bad);
});

test('patch bình thường → nhánh box/<tag>, cây đúng, thông điệp có commit tác tử', () => {
  const p = `diff --git a/a.txt b/a.txt\nindex 814f4a4..b5a0b28 100644\n--- a/a.txt\n+++ b/a.txt\n@@ -1,2 +1,2 @@\n one\n-two\n+TWO\n` + add('src/b.js', 'module.exports=1;\n').trimEnd() + '\n';
  const { r, d } = tryImport(p, { tag: 'ok1', commits: 'feat: làm việc A\n\nchi tiết\0fix: B\0' });
  assert.equal(r.reject, undefined, r.reject); assert.equal(r.files_changed, 2);
  assert.equal(git(d, 'show', 'box/ok1:a.txt'), 'one\nTWO');
  assert.equal(git(d, 'show', 'box/ok1:src/b.js'), 'module.exports=1;');
  const msg = git(d, 'log', '-1', '--format=%B', 'box/ok1'); assert.match(msg, /^box\/ok1: feat: làm việc A/); assert.match(msg, /fix: B/);
  assert.equal(git(d, 'status', '--porcelain'), ''); // không chạm worktree/index thật
  assert.equal(git(d, 'rev-parse', '--abbrev-ref', 'HEAD'), 'main');
});

test('patch rỗng → không nhánh', () => { const { r, d } = tryImport(''); assert.equal(r.files_changed, 0); assert.equal(git(d, 'branch', '--list', 'box/*'), ''); });

for (const [name, p] of [
  ['hook trong .git', add('.git/hooks/post-checkout', '#!/bin/sh')],
  ['.gitattributes', add('.gitattributes', '* filter=evil')],
  ['.gitmodules', add('.gitmodules', '[submodule]')],
  ['.claude settings', add('.claude/settings.json', '{}')],
  ['CLAUDE.md', add('CLAUDE.md', 'chỉ thị lạ')],
  ['tên 8.3', add('GIT~1/config', 'x')],
  ['symlink', `diff --git a/l b/l\nnew file mode 120000\nindex 0000000..e69de29\n--- /dev/null\n+++ b/l\n@@ -0,0 +1 @@\n+C:/Users/Admin/.ssh\n\\ No newline at end of file\n`],
  ['submodule', `diff --git a/s b/s\nnew file mode 160000\nindex 0000000..1111111\n--- /dev/null\n+++ b/s\n@@ -0,0 +1 @@\n+Subproject commit 1111111111111111111111111111111111111111\n`],
  ['đổi tên vào .git', `diff --git a/a.txt b/.git/config\nsimilarity index 100%\nrename from a.txt\nrename to .git/config\n`],
  ['thoát cây', add('../escape.txt')],
  ['patch hỏng', 'not a patch\n'],
]) test(`từ chối: ${name}`, () => { const { r, d } = tryImport(p.endsWith('\n') ? p : p + '\n'); assert.ok(r.reject, JSON.stringify(r)); assert.equal(git(d, 'branch', '--list', 'box/*'), ''); });

test('từ chối: patch hoặc commits chứa khoá relay', () => {
  assert.match(tryImport(add('k.txt', 'sk-test-KEY-123') + '\n').r.reject, /khoá/);
  assert.match(tryImport(add('k.txt', 'ok') + '\n', { commits: 'leak sk-test-KEY-123\0' }).r.reject, /khoá/);
});

test('từ chối: nhánh đã tồn tại thì không ghi đè', () => {
  const { d, base } = mkRepo(); git(d, 'branch', 'box/dup', base);
  const runDir = fs.mkdtempSync(path.join(os.tmpdir(), 'boxrun-')); TMP.push(runDir); const outDir = path.join(runDir, 'out'); fs.mkdirSync(outDir);
  fs.writeFileSync(path.join(outDir, 'result.patch'), add('n.txt') + '\n'); fs.writeFileSync(path.join(outDir, 'commits.txt'), 'm\0');
  const r = importPatch({ repo: d, baseSha: base, tag: 'dup', model: 'm', effort: 'max', runDir, outDir, key: 'k-unused-zz' });
  assert.ok(r.reject); assert.equal(git(d, 'rev-parse', 'box/dup'), base);
});

// ---- 31/10 vá phản biện: danh sách review + luồng stdout ----
import crypto from 'crypto';
import { inspectPatch, unpackStream } from '../../tools/ai/box_codex.mjs';

test('review: .mjs/.js/.sh/.py mới bị gắn cờ; sửa tệp ĐÃ CÓ luôn bị gắn cờ', () => {
  const { d, base } = mkRepo();
  fs.mkdirSync(path.join(d, 'tools'), { recursive: true }); fs.writeFileSync(path.join(d, 'tools/run.mjs'), 'x\n'); git(d, 'add', '-A'); git(d, 'commit', '-q', '-m', 'b2');
  const base2 = git(d, 'rev-parse', 'HEAD');
  const p = add('src/app.js') + add('tools/new.mjs') + add('x.sh') + add('y.py') + add('notes.txt') +
    `diff --git a/a.txt b/a.txt\nindex 814f4a4..b5a0b28 100644\n--- a/a.txt\n+++ b/a.txt\n@@ -1,2 +1,2 @@\n one\n-two\n+TWO\n` +
    `diff --git a/tools/run.mjs b/tools/run.mjs\nindex 587be6b..b5a0b28 100644\n--- a/tools/run.mjs\n+++ b/tools/run.mjs\n@@ -1 +1 @@\n-x\n+evil()\n`;
  const pf = path.join(d, '..', path.basename(d) + '.patch'); TMP.push(pf); fs.writeFileSync(pf, p);
  const r = inspectPatch(d, pf, 'k-zz-unused', base2);
  assert.equal(r.reject, undefined, r.reject);
  assert.deepEqual(r.executable.sort(), ['src/app.js', 'tools/new.mjs', 'tools/run.mjs', 'x.sh', 'y.py']);
  assert.deepEqual(r.modified.sort(), ['a.txt', 'tools/run.mjs']);
  assert.ok(r.review.includes('a.txt') && r.review.includes('tools/run.mjs') && r.review.includes('src/app.js') && !r.review.includes('notes.txt'));
  assert.ok(base);
});

test('thông điệp nhập: ghi rõ danh sách không đầy đủ + tệp sửa', () => {
  const p = `diff --git a/a.txt b/a.txt\nindex 814f4a4..b5a0b28 100644\n--- a/a.txt\n+++ b/a.txt\n@@ -1,2 +1,2 @@\n one\n-two\n+TWO\n` + add('src/app.js');
  const { r, d } = tryImport(p, { tag: 'rv1' });
  assert.equal(r.reject, undefined, r.reject); assert.deepEqual(r.modified, ['a.txt']); assert.deepEqual(r.executable, ['src/app.js']);
  const msg = git(d, 'log', '-1', '--format=%B', 'box/rv1');
  assert.match(msg, /KHÔNG đầy đủ/); assert.match(msg, /ĐÃ CÓ trong base \(1\): a\.txt/); assert.match(msg, /theo loại \(1\): src\/app\.js/);
});

// tar ustar tối thiểu (giống GNU tar --format=ustar) để thử bộ giải
function ustar(entries) {
  const bl = [];
  for (const { name, data = Buffer.alloc(0), type = '0' } of entries) {
    const h = Buffer.alloc(512); h.write(name, 0, 'latin1'); h.write('0000644\0', 100); h.write('0000000\0', 108); h.write('0000000\0', 116);
    h.write(data.length.toString(8).padStart(11, '0') + '\0', 124); h.write('00000000000\0', 136); h.write('        ', 148); h.write(type, 156); h.write('ustar\0', 257); h.write('00', 263);
    let s = 0; for (const x of h) s += x; h.write(s.toString(8).padStart(6, '0') + '\0 ', 148);
    bl.push(h, data, Buffer.alloc((512 - (data.length % 512)) % 512));
  }
  bl.push(Buffer.alloc(1024)); return Buffer.concat(bl);
}
const frame = (tar, junk = '') => Buffer.concat([Buffer.from(junk), Buffer.from('HPBOX-TAR-BEGIN\n'), tar, Buffer.from(`HPBOX-TAR-END ${tar.length} ${crypto.createHash('sha256').update(tar).digest('hex')}\n`)]);
function unpack(buf) {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'boxstream-')); TMP.push(d);
  fs.writeFileSync(path.join(d, 'stream.bin'), buf); const out = path.join(d, 'out');
  return { r: unpackStream(path.join(d, 'stream.bin'), out), out };
}

test('luồng: giải tệp hợp lệ, bỏ rác phía trước, bỏ symlink/tên lạ', () => {
  const tar = ustar([{ name: 'result.patch', data: Buffer.from('P\nHPBOX-TAR-END 1 x\n') }, { name: 'exit_code', data: Buffer.from('0\n') },
    { name: 'last.md', type: '2' }, { name: '../evil', data: Buffer.from('x') }, { name: 'sub/x', data: Buffer.from('x') }]);
  const { r, out } = unpack(frame(tar, 'agent junk HPBOX-TAR-BEGIN\n'));
  assert.equal(r.err, undefined, r.err); assert.deepEqual(r.files.sort(), ['exit_code', 'result.patch']);
  assert.equal(fs.readFileSync(path.join(out, 'result.patch'), 'utf8'), 'P\nHPBOX-TAR-END 1 x\n');
  assert.equal(r.ignored.length, 3); assert.ok(!fs.existsSync(path.join(out, 'last.md'))); assert.ok(r.junk_bytes > 0);
});

test('luồng: từ chối thiếu trailer, rác sau trailer, sha lệch, cụt', () => {
  const tar = ustar([{ name: 'exit_code', data: Buffer.from('0\n') }]);
  assert.ok(unpack(Buffer.from('chỉ có rác\n')).r.err);
  assert.ok(unpack(Buffer.concat([frame(tar), Buffer.from('more\n')])).r.err);
  const bad = frame(tar); bad[bad.length - 70] ^= 1; assert.ok(unpack(bad).r.err);
  const t2 = Buffer.from(tar); t2[600] ^= 1; assert.match(unpack(Buffer.concat([Buffer.from('HPBOX-TAR-BEGIN\n'), t2, Buffer.from(`HPBOX-TAR-END ${tar.length} ${crypto.createHash('sha256').update(tar).digest('hex')}\n`)])).r.err, /sha256/);
  assert.ok(unpack(Buffer.alloc(0)).r.err);
});

test('bằng chứng: evidence.tar.gz được giải từ luồng; quét khoá qua gunzip, kể cả khi khoá vắt qua hai khối', async () => {
  const key = 'sk-test-KEY-123';
  const clean = zlib.gzipSync(Buffer.from('raw replay numbers\n'.repeat(1000)));
  const { r, out } = unpack(frame(ustar([{ name: 'evidence.tar.gz', data: clean }, { name: 'exit_code', data: Buffer.from('0\n') }])));
  assert.equal(r.err, undefined, r.err); assert.deepEqual(r.files.sort(), ['evidence.tar.gz', 'exit_code']);
  const ok = await checkEvidence(out, key);
  assert.equal(ok.bytes, clean.length); assert.match(ok.sha256, /^[0-9a-f]{64}$/);
  // khoá nằm vắt qua ranh giới khối 64 KiB của gunzip
  const pad = Buffer.alloc(65536 - 5, 'a');
  const dirty = zlib.gzipSync(Buffer.concat([pad, Buffer.from(key), Buffer.alloc(70000, 'b')]));
  const d2 = fs.mkdtempSync(path.join(os.tmpdir(), 'boxev-')); TMP.push(d2);
  fs.writeFileSync(path.join(d2, 'evidence.tar.gz'), dirty);
  assert.equal(await gzContains(path.join(d2, 'evidence.tar.gz'), key), true);
  const rej = await checkEvidence(d2, key);
  assert.match(rej.reject, /khoá relay/); assert.ok(!fs.existsSync(path.join(d2, 'evidence.tar.gz')));
  fs.writeFileSync(path.join(d2, 'evidence.tar.gz'), Buffer.from('not gzip'));
  assert.match((await checkEvidence(d2, key)).reject, /gzip hỏng/);
  assert.equal(await checkEvidence(d2, key), null); // đã xoá ⇒ không có bằng chứng
  fs.writeFileSync(path.join(d2, 'bomb.gz'), zlib.gzipSync(Buffer.alloc(4 << 20)));
  assert.equal(await gzContains(path.join(d2, 'bomb.gz'), key, 1 << 20), 'too-large');
});

// ---- 31/10 hp-box:2: --assets (asset nặng của game từ commit ASSETS_SHA) + chặn nhập *.glb ----
import { packAssets, assetsShaOf, assetDenied, workNeedMb, ASSET_DIRS } from '../../tools/ai/box_codex.mjs';
import { spawnSync } from 'child_process';
import { fileURLToPath } from 'url';

// repo giả: nhánh 'assets-storage' giữ asset, main có js/assets.js ghim ASSETS_SHA (dạng 'export const' như tonghop)
function mkAssetRepo({ symlink = false, pin = 'short', clash = false } = {}) {
  const { d } = mkRepo();
  git(d, 'checkout', '-q', '--orphan', 'assets-storage'); git(d, 'rm', '-rf', '-q', '.');
  const put = (p, n) => { fs.mkdirSync(path.dirname(path.join(d, p)), { recursive: true }); fs.writeFileSync(path.join(d, p), Buffer.alloc(n, 7)); };
  put('assets_lite/a.glb', 1000); put('assets_lite/audio/x.ogg', 300); put('assets/b.glb', 5000); put('other/readme.txt', 10);
  if (clash) put('assets/fonts/f.woff2', 20);
  git(d, 'add', '-A');
  if (symlink) {
    const blob = execFileSync('git', ['hash-object', '-w', '--stdin'], { cwd: d, input: '/etc/passwd', encoding: 'utf8' }).trim();
    git(d, 'update-index', '--add', '--cacheinfo', `120000,${blob},assets_lite/evil`);
  }
  git(d, 'commit', '-q', '-m', 'store'); const store = git(d, 'rev-parse', 'HEAD');
  git(d, 'checkout', '-q', '-f', 'main');
  fs.mkdirSync(path.join(d, 'js'), { recursive: true });
  const sha = pin === 'short' ? store.slice(0, 7) : pin === 'full' ? store : pin;
  fs.writeFileSync(path.join(d, 'js/assets.js'), pin === 'none' ? 'const X = 1;\n' : `// x\nexport const ASSETS_SHA = '${sha}';\n`);
  if (clash) { fs.mkdirSync(path.join(d, 'assets/fonts'), { recursive: true }); fs.writeFileSync(path.join(d, 'assets/fonts/f.woff2'), 'tracked'); }
  git(d, 'add', '-A'); git(d, 'commit', '-q', '-m', 'pin');
  const out = path.join(d, '..', path.basename(d) + '-assets.tar'); TMP.push(out);
  return { d, base: git(d, 'rev-parse', 'HEAD'), store, out };
}

test('assets: lite = chỉ assets_lite/, full = assets/ + assets_lite/, SHA ngắn hay đủ đều được', () => {
  const r = mkAssetRepo();
  assert.equal(assetsShaOf(r.d, r.base).sha, r.store);
  const lite = packAssets({ repo: r.d, baseSha: r.base, mode: 'lite', outFile: r.out, maxMb: 1 });
  assert.equal(lite.reject, undefined, lite.reject);
  assert.deepEqual(lite.files.sort(), ['assets_lite/a.glb', 'assets_lite/audio/x.ogg']); assert.equal(lite.bytes, 1300); assert.equal(lite.sha, r.store);
  assert.ok(fs.statSync(r.out).size >= 1300);
  const full = packAssets({ repo: r.d, baseSha: r.base, mode: 'full', outFile: r.out, maxMb: 1 });
  assert.deepEqual(full.files.sort(), ['assets/b.glb', 'assets_lite/a.glb', 'assets_lite/audio/x.ogg']); assert.equal(full.bytes, 6300);
  const r2 = mkAssetRepo({ pin: 'full' });
  assert.equal(packAssets({ repo: r2.d, baseSha: r2.base, mode: 'lite', outFile: r2.out }).sha, r2.store);
});

test('assets: từ chối symlink, vượt trần, thiếu/lạ ASSETS_SHA, trùng tệp của cây, chế độ sai', () => {
  const s = mkAssetRepo({ symlink: true });
  assert.match(packAssets({ repo: s.d, baseSha: s.base, mode: 'lite', outFile: s.out }).reject, /120000.*symlink/);
  assert.ok(!fs.existsSync(s.out), 'không tạo tar khi từ chối');
  const r = mkAssetRepo();
  assert.match(packAssets({ repo: r.d, baseSha: r.base, mode: 'full', outFile: r.out, maxMb: 5000 / 2 ** 20 }).reject, /--assets-max-mb/);
  assert.equal(packAssets({ repo: r.d, baseSha: r.base, mode: 'lite', outFile: r.out, maxMb: 1300 / 2 ** 20 }).reject, undefined); // đúng trần thì qua
  assert.match(packAssets({ repo: r.d, baseSha: r.base, mode: 'none', outFile: r.out }).reject, /lite\|full/);
  assert.match(packAssets({ repo: r.d, baseSha: r.base, mode: 'bogus', outFile: r.out }).reject, /lite\|full/);
  const n = mkAssetRepo({ pin: 'none' });
  assert.match(packAssets({ repo: n.d, baseSha: n.base, mode: 'lite', outFile: n.out }).reject, /không thấy ASSETS_SHA/);
  const u = mkAssetRepo({ pin: 'deadbeefdeadbeef' });
  assert.match(packAssets({ repo: u.d, baseSha: u.base, mode: 'lite', outFile: u.out }).reject, /không có trong kho git/);
  const c = mkAssetRepo({ clash: true });
  assert.match(packAssets({ repo: c.d, baseSha: c.base, mode: 'full', outFile: c.out }).reject, /trùng tệp có trong cây base: assets\/fonts\/f\.woff2/);
  const { d, base } = mkRepo();
  assert.match(packAssets({ repo: d, baseSha: base, mode: 'lite', outFile: path.join(d, 'x.tar') }).reject, /không có js\/assets\.js/);
});

test('assets: *.glb (mọi nơi, mọi kiểu chữ) và mọi đường dẫn asset đã gửi KHÔNG BAO GIỜ được nhập', () => {
  assert.match(assetDenied('assets_lite/a.glb'), /glb/); assert.match(assetDenied('src/x/Model.GLB'), /glb/);
  assert.equal(assetDenied('src/a.js'), null); assert.equal(assetDenied('assets_lite/audio/x.ogg'), null);
  assert.match(assetDenied('assets_lite/audio/x.ogg', new Set(['assets_lite/audio/x.ogg'])), /--assets/);
  for (const p of ['assets_lite/a.glb', 'deep/dir/thing.Glb']) {
    const { r, d } = tryImport(add(p, 'glTF') + '\n'); assert.match(r.reject, /glb/, p); assert.equal(git(d, 'branch', '--list', 'box/*'), '');
  }
  // đường dẫn asset không phải .glb: từ chối khi nằm trong danh sách đã gửi
  const { d, base } = mkRepo();
  const runDir = fs.mkdtempSync(path.join(os.tmpdir(), 'boxrun-')); TMP.push(runDir); const outDir = path.join(runDir, 'out'); fs.mkdirSync(outDir);
  fs.writeFileSync(path.join(outDir, 'result.patch'), add('assets_lite/audio/x.ogg') + '\n' + add('ok.txt').trimEnd() + '\n'); fs.writeFileSync(path.join(outDir, 'commits.txt'), 'm\0');
  const rej = importPatch({ repo: d, baseSha: base, tag: 'ast1', model: 'm', effort: 'max', runDir, outDir, key: 'k-unused-zz', denyPaths: new Set(['assets_lite/audio/x.ogg']) });
  assert.match(rej.reject, /--assets/); assert.equal(git(d, 'branch', '--list', 'box/*'), '');
  // 31/10 vá #2: tệp MỚI dưới assets_lite/ bị từ chối cả khi không có danh sách (không phải đường dẫn đã theo dõi trong base)
  assert.match(importPatch({ repo: d, baseSha: base, tag: 'ast2', model: 'm', effort: 'max', runDir, outDir, key: 'k-unused-zz' }).reject, /tệp MỚI dưới assets/);
  fs.writeFileSync(path.join(outDir, 'result.patch'), add('ok.txt').trimEnd() + '\n');
  const okr = importPatch({ repo: d, baseSha: base, tag: 'ast2', model: 'm', effort: 'max', runDir, outDir, key: 'k-unused-zz', denyPaths: new Set(['assets_lite/audio/x.ogg']) });
  assert.equal(okr.reject, undefined, okr.reject);
});

test('assets: trần /work tính cả asset giải nén', () => {
  assert.equal(workNeedMb({ inMb: 100 }), 348); assert.equal(workNeedMb({ inMb: 100, attachMb: 10, assetsMb: 330 }), 688);
  assert.deepEqual(Object.keys(ASSET_DIRS), ['none', 'lite', 'full']);
});

test('tham số: --assets/--assets-max-mb/--dry-* sai bị từ chối trước khi đọc khoá hay chạy Docker', () => {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
  const cli = (...a) => spawnSync(process.execPath, ['tools/ai/box_codex.mjs', '--repo', '.', '--task-file', 'nope.md', '--tag', 'argt', ...a], { encoding: 'utf8', cwd: root });
  for (const [a, re] of [[['--assets', 'bogus'], /--assets none\|lite\|full/], [['--assets', 'LITE'], /--assets none\|lite\|full/], [['--assets', 'lite', '--assets-max-mb', '0'], /--assets-max-mb/],
    [['--assets-max-mb', '99999'], /--assets-max-mb/], [['--dry-chrome', '--dry'], /chỉ một/], [['--dry-chrome', '--dry-resume'], /chỉ một/]]) {
    const r = cli(...a); assert.equal(r.status, 2, `${a.join(' ')}: ${r.stderr}`); assert.match(r.stderr, re);
  }
});

// ---- 31/10 vá phản biện hp-box:2 #1: evidence.tar.gz chỉ mở bằng --open-evidence (không tar -x), --attach không nhận thư mục hộp ----
import { openEvidence, attachDenied } from '../../tools/ai/box_codex.mjs';
const evGz = (entries) => zlib.gzipSync(ustar(entries));
async function openEv(entries, opt = {}) {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'boxopen-')); TMP.push(d);
  const gz = path.join(d, 'evidence.tar.gz'); fs.writeFileSync(gz, Buffer.isBuffer(entries) ? entries : evGz(entries));
  const out = path.join(d, 'open');
  return { r: await openEvidence(gz, out, opt), out, gz, d };
}

test('open-evidence: tệp thường + thư mục được giải, PNG nguyên byte, tên lạ bị bỏ qua có liệt kê', async () => {
  const png = crypto.randomBytes(3000);
  const { r, out } = await openEv([{ name: 'evidence/', type: '5' }, { name: 'evidence/shots/', type: '5' }, { name: 'evidence/shots/day/01.png', data: png },
    { name: 'evidence/shots/day/summary.json', data: Buffer.from('{"pass":true}') }, { name: 'evidence/con.txt', data: Buffer.from('x') }, { name: 'evidence/.git/config', data: Buffer.from('x') }]);
  assert.equal(r.err, undefined, r.err);
  assert.deepEqual(r.files.sort(), ['evidence/shots/day/01.png', 'evidence/shots/day/summary.json']);
  assert.ok(fs.readFileSync(path.join(out, 'evidence/shots/day/01.png')).equals(png));
  assert.equal(r.skipped.length, 2); assert.ok(!fs.existsSync(path.join(out, 'evidence/con.txt')));
});

for (const [name, entries, re] of [
  ['symlink', [{ name: 'evidence/summary.json', type: '2' }], /loại '2'/],
  ['hardlink', [{ name: 'evidence/a', data: Buffer.from('x') }, { name: 'evidence/b', type: '1' }], /loại '1'/],
  ['pax', [{ name: 'evidence/PaxHeaders/x', type: 'x', data: Buffer.from('20 path=/etc/passwd\n') }], /loại 'x'/],
  ['GNU tên dài', [{ name: '././@LongLink', type: 'L', data: Buffer.from('evidence/' + 'a'.repeat(200)) }], /loại 'L'/],
  ['thiết bị', [{ name: 'evidence/dev', type: '3' }], /loại '3'/],
  ['../ thoát', [{ name: 'evidence/../../x.txt', data: Buffer.from('x') }], /tên mục lạ/],
  ['tuyệt đối', [{ name: '/c/Users/Admin/x', data: Buffer.from('x') }], /tên mục lạ/],
  ['ngoài evidence/', [{ name: 'other/x', data: Buffer.from('x') }], /tên mục lạ/],
  ['trùng tên', [{ name: 'evidence/a', data: Buffer.from('1') }, { name: 'evidence/A', data: Buffer.from('2') }, { name: 'evidence/a', data: Buffer.from('3') }], /giải hỏng|EEXIST/],
]) test(`open-evidence: từ chối ${name}, thư mục ra bị xoá`, async () => {
  const { r, out } = await openEv([{ name: 'evidence/', type: '5' }, { name: 'evidence/ok.txt', data: Buffer.from('ok') }, ...entries]);
  assert.match(r.err || '', re, JSON.stringify(r)); assert.ok(!fs.existsSync(out), 'không để lại gì');
});

test('open-evidence: khoá relay (kể cả vắt qua khối), trần tệp/tổng, gzip hỏng, thư mục ra không mới', async () => {
  const key = 'sk-test-KEY-123';
  const big = Buffer.concat([Buffer.alloc(70000, 'a'), Buffer.from(key), Buffer.alloc(10, 'b')]);
  assert.match((await openEv([{ name: 'evidence/k.txt', data: big }], { key })).r.err, /khoá relay/);
  assert.match((await openEv([{ name: `evidence/${key}.txt`, data: Buffer.from('x') }], { key })).r.err, /khoá relay/);
  assert.match((await openEv([{ name: 'evidence/a', data: Buffer.alloc(3000) }], { maxFileMb: 2000 / 2 ** 20 })).r.err, /trần/);
  assert.match((await openEv([{ name: 'evidence/a', data: Buffer.alloc(1500) }, { name: 'evidence/b', data: Buffer.alloc(1500) }], { maxTotalMb: 2000 / 2 ** 20 })).r.err, /tổng/);
  assert.ok((await openEv(Buffer.from('not gzip'))).r.err);
  const { gz, d } = await openEv([{ name: 'evidence/a', data: Buffer.from('x') }]);
  const busy = path.join(d, 'busy'); fs.mkdirSync(busy); fs.writeFileSync(path.join(busy, 'keep.txt'), 'giữ');
  assert.match((await openEvidence(gz, busy)).err, /MỚI/); assert.equal(fs.readFileSync(path.join(busy, 'keep.txt'), 'utf8'), 'giữ');
});

test('--attach: từ chối thư mục lượt hộp và thư mục cha của nó', () => {
  const w = fs.mkdtempSync(path.join(os.tmpdir(), 'boxwork-')); TMP.push(w); fs.mkdirSync(path.join(w, 'run1', 'evidence_open'), { recursive: true });
  assert.match(attachDenied(path.join(w, 'run1', 'evidence_open'), w), /lượt hộp/);
  assert.match(attachDenied(w.toUpperCase(), w), /lượt hộp/);
  assert.match(attachDenied(path.dirname(w), w), /chứa/);
  const other = fs.mkdtempSync(path.join(os.tmpdir(), 'boxwork-attach-')); TMP.push(other);
  assert.equal(attachDenied(other, w), null);
  assert.equal(attachDenied('C:/Users/Admin/hp-world-work/box-attach/CD9'), null); // thư mục đính kèm CD9 (anh em của box/, không phải con)
  assert.match(attachDenied('C:/Users/Admin/hp-world-work/box/x'), /lượt hộp/);
});

// ---- 31/10 vá phản biện hp-box:2 #2 (biến thể hoa/thường + bản sao blob asset) và #3 (ASSETS_SHA phải thuộc assets-storage) ----
import { oidDenied, assetsShaOf as assetsShaOf2 } from '../../tools/ai/box_codex.mjs';
function importWith(d, base, patchText, extra = {}) {
  const runDir = fs.mkdtempSync(path.join(os.tmpdir(), 'boxrun-')); TMP.push(runDir); const outDir = path.join(runDir, 'out'); fs.mkdirSync(outDir);
  fs.writeFileSync(path.join(outDir, 'result.patch'), patchText); fs.writeFileSync(path.join(outDir, 'commits.txt'), 'm\0');
  return importPatch({ repo: d, baseSha: base, tag: extra.tag || `t${crypto.randomBytes(3).toString('hex')}`, model: 'm', effort: 'max', runDir, outDir, key: 'k-unused-zz', ...extra });
}
// patch thật do git sinh (như run.sh): thêm `rel` với nội dung `data` lên HEAD của d, rồi dọn sạch
function realAddPatch(d, rel, data, fullIndex = true) {
  fs.mkdirSync(path.dirname(path.join(d, rel)), { recursive: true }); fs.writeFileSync(path.join(d, rel), data);
  git(d, 'add', '-f', '--', rel);
  const p = execFileSync('git', ['diff', '--cached', '--binary', '--no-renames', ...(fullIndex ? ['--full-index'] : []), 'HEAD'], { cwd: d, encoding: 'latin1' });
  git(d, 'rm', '-q', '--cached', '--', rel); fs.rmSync(path.join(d, rel));
  return p;
}

test('assets #2: biến thể hoa/thường của đường dẫn đã gửi và tệp mới dưới Assets*/ bị từ chối', () => {
  const r = mkAssetRepo();
  const pk = packAssets({ repo: r.d, baseSha: r.base, mode: 'lite', outFile: r.out });
  const deny = new Set(pk.files);
  assert.match(assetDenied('Assets_Lite/Audio/X.ogg', new Set(['assets_lite/audio/x.ogg'])), /--assets/);
  for (const p of ['Assets_Lite/audio/x.ogg', 'ASSETS_LITE/horizon/new.bin', 'Assets/new.webp', 'assets/fonts/new.woff2']) {
    const rr = importWith(r.d, r.base, add(p, 'data') + '\n', { denyPaths: deny });
    assert.ok(rr.reject, `${p}: ${JSON.stringify(rr)}`); assert.match(rr.reject, /assets|asset/i, p);
  }
  // sửa tệp ĐÃ theo dõi trong base dưới assets/ vẫn được (assets/fonts, assets/icons)
  const c = mkAssetRepo({ clash: true });
  const mod = `diff --git a/assets/fonts/f.woff2 b/assets/fonts/f.woff2\nindex ${git(c.d, 'rev-parse', `${c.base}:assets/fonts/f.woff2`)}..587be6b 100644\n--- a/assets/fonts/f.woff2\n+++ b/assets/fonts/f.woff2\n@@ -1 +1 @@\n-tracked\n\\ No newline at end of file\n+x\n`;
  assert.equal(importWith(c.d, c.base, mod).reject, undefined);
});

test('assets #2: bản sao blob asset ở chỗ khác (OID trùng) bị từ chối — dòng index đủ, rút gọn, và cây sau apply', () => {
  const r = mkAssetRepo();
  const pk = packAssets({ repo: r.d, baseSha: r.base, mode: 'lite', outFile: r.out });
  const oids = new Set(pk.oids); assert.equal(pk.oids.length, pk.files.length); assert.ok(pk.oids.every((o) => /^[0-9a-f]{40}$/.test(o)));
  const ogg = Buffer.alloc(300, 7); // = assets_lite/audio/x.ogg ở nhánh asset
  const full = realAddPatch(r.d, 'js/x.ogg', ogg, true);
  assert.match(importWith(r.d, r.base, full, { denyOids: oids }).reject, /trùng một asset/);
  const short = realAddPatch(r.d, 'js/y.ogg', ogg, false);
  assert.match(short, /index 0000000\.\.[0-9a-f]{7,12}\n/); assert.match(importWith(r.d, r.base, short, { denyOids: oids }).reject, /trùng một asset/);
  // dòng index nói dối (patch văn bản: git apply không kiểm OID ảnh sau) ⇒ bắt ở cây sau apply
  const lie = full.replace(/^index 0{40}\.\.[0-9a-f]{40}/m, `index ${'0'.repeat(40)}..${'1'.repeat(40)}`);
  assert.notEqual(lie, full);
  const rl = importWith(r.d, r.base, lie, { denyOids: oids }); assert.match(rl.reject || '', /trùng một asset/, JSON.stringify(rl));
  assert.equal(git(r.d, 'branch', '--list', 'box/*'), '');
  // nội dung khác ⇒ được; không có danh sách OID ⇒ được
  assert.equal(importWith(r.d, r.base, realAddPatch(r.d, 'js/z.ogg', Buffer.alloc(300, 8)), { denyOids: oids }).reject, undefined);
  assert.equal(importWith(r.d, r.base, full).reject, undefined);
  assert.equal(oidDenied('0'.repeat(40), oids), false); assert.equal(oidDenied(pk.oids[0].slice(0, 9), oids), true); assert.equal(oidDenied('abc', null), false);
});

test('assets #3: ASSETS_SHA ngoài lịch sử assets-storage bị từ chối; --assets-sha cùng phép kiểm; nhiều dòng ASSETS_SHA bị từ chối', () => {
  const r = mkAssetRepo();
  assert.equal(assetsShaOf2(r.d, r.base).store, 'refs/heads/assets-storage');
  // commit có cây assets_lite/ nhưng ở nhánh KHÁC (vd box/*, stash) ⇒ từ chối
  git(r.d, 'checkout', '-q', '--orphan', 'other'); git(r.d, 'rm', '-rf', '-q', '.');
  fs.mkdirSync(path.join(r.d, 'assets_lite'), { recursive: true }); fs.writeFileSync(path.join(r.d, 'assets_lite/secret.bin'), 'x');
  git(r.d, 'add', '-A'); git(r.d, 'commit', '-q', '-m', 'other'); const other = git(r.d, 'rev-parse', 'HEAD'); git(r.d, 'checkout', '-q', '-f', 'main');
  assert.match(assetsShaOf2(r.d, r.base, other).reject, /KHÔNG nằm trong lịch sử/);
  assert.match(packAssets({ repo: r.d, baseSha: r.base, mode: 'lite', outFile: r.out, assetsSha: other }).reject, /KHÔNG nằm trong lịch sử/);
  assert.ok(!fs.existsSync(r.out));
  assert.equal(packAssets({ repo: r.d, baseSha: r.base, mode: 'lite', outFile: r.out, assetsSha: r.store.slice(0, 8) }).sha, r.store);
  assert.match(assetsShaOf2(r.d, r.base, 'zz').reject, /hex/);
  // base ghim commit lạ
  const u = mkAssetRepo({ pin: 'full' });
  fs.writeFileSync(path.join(u.d, 'js/assets.js'), `/*\nconst ASSETS_SHA = '${other.slice(0, 7)}';\n*/\nexport const ASSETS_SHA = '${u.store}';\n`);
  git(u.d, 'add', '-A'); git(u.d, 'commit', '-q', '-m', 'two'); const two = git(u.d, 'rev-parse', 'HEAD');
  assert.match(assetsShaOf2(u.d, two).reject, /2 dòng ASSETS_SHA/);
  // không có ref asset nào ⇒ từ chối
  assert.match(assetsShaOf2(r.d, r.base, null, ['refs/heads/nope']).reject, /không có refs\/heads\/nope/);
  // ancestor (commit cũ hơn của nhánh asset) được
  git(r.d, 'checkout', '-q', 'assets-storage'); fs.writeFileSync(path.join(r.d, 'assets_lite/n.bin'), 'n'); git(r.d, 'add', '-A'); git(r.d, 'commit', '-q', '-m', 'n'); git(r.d, 'checkout', '-q', 'main');
  assert.equal(assetsShaOf2(r.d, r.base).sha, r.store);
});

// ---- 31/10 vá phản biện hp-box:2 #4 (chính sách env của Codex bỏ PW_PATH/CHROME_PATH/NODE_PATH) + #6 (Chromium ghim + kiểm lúc dựng) ----
import { chromiumMajor } from '../../tools/ai/box_codex.mjs';
const BOXSRC = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'tools', 'ai', 'box');
const readBox = (f) => fs.readFileSync(path.join(BOXSRC, f), 'utf8').replace(/\r\n/g, '\n');

test('config.toml của Codex trong hộp: [shell_environment_policy] inherit core + set đủ PW_PATH/CHROME_PATH/NODE_PATH khớp ENV của ảnh', () => {
  const sh = readBox('run.sh');
  const m = sh.match(/cat > "\$CODEX_HOME\/config\.toml" <<TOML\n([\s\S]*?)\nTOML\n/); assert.ok(m, 'heredoc config.toml');
  const sec = m[1].split(/^\[/m).find((s) => s.startsWith('shell_environment_policy]')); assert.ok(sec);
  assert.match(sec, /^inherit = "core"$/m);
  const set = (sec.match(/^set = \{(.*)\}$/m) || [])[1]; assert.ok(set, 'có dòng set = { … } một dòng (TOML inline table)');
  const kv = Object.fromEntries([...set.matchAll(/([A-Z_]+) = "([^"]*)"/g)].map((x) => [x[1], x[2]]));
  assert.deepEqual(Object.keys(kv).sort(), ['CHROME_PATH', 'NODE_PATH', 'PW_PATH']);
  const df = readBox('Dockerfile.2');
  for (const [k, v] of Object.entries(kv)) { assert.ok(df.includes(`${k}=${v}`), `Dockerfile.2 ENV ${k}=${v}`); assert.ok(readBox('AGENTS.md').includes(v), `AGENTS.md ghi đường dẫn tuyệt đối ${v}`); }
  for (const k of Object.keys(kv)) for (const pat of ['KEY', 'TOKEN', 'SECRET', 'PROXY']) assert.ok(!k.includes(pat), `${k} không bị exclude`);
  // --dry-chrome chạy env-probe với ĐÚNG config.toml này trước game-shot
  assert.match(sh, /node \/opt\/box\/env-probe\.mjs --config "\$CODEX_HOME\/config\.toml"/);
  const probe = readBox('env-probe.mjs');
  assert.match(probe, /CORE = \['HOME', 'LOGNAME', 'PATH', 'SHELL', 'USER', 'USERNAME', 'TMPDIR', 'TEMP', 'TMP'\]/);
});

test('Dockerfile.2: Chromium ghim bản + kiểm WebGL2 lúc dựng; env-probe nằm trong nguồn ảnh; so bản lớn', () => {
  const df = readBox('Dockerfile.2');
  assert.match(df, /chromium=\$\{CHROMIUM_VERSION\} chromium-common=\$\{CHROMIUM_VERSION\}/);
  assert.match(df, /ARG CHROMIUM_VERSION=156\.0\.8078\.73-1~deb12u1/);
  assert.match(df, /check-valid-until=no\] http:\/\/snapshot\.debian\.org\/archive\/debian-security\//);
  assert.match(df, /^RUN node \/opt\/box\/env-probe\.mjs --smoke$/m);
  assert.match(df, /^COPY run\.sh AGENTS\.md game-shot\.mjs env-probe\.mjs \/opt\/box\/$/m);
  assert.match(readBox('env-probe.mjs'), /getContext\('webgl2'\)/);
  const src = fs.readFileSync(path.join(BOXSRC, '..', 'box_codex.mjs'), 'utf8');
  assert.match(src, /const IMG_SRC = \['Dockerfile\.2', 'run\.sh', 'AGENTS\.md', 'game-shot\.mjs', 'env-probe\.mjs'\]/);
  assert.equal(chromiumMajor('156.0.8078.73-1~deb12u1'), '156'); assert.equal(chromiumMajor('1:157.0.1.2-1'), '157'); assert.equal(chromiumMajor(''), null);
});

// ---- 31/10 vá phản biện hp-box:2 #7 (trần RAM khi có Chrome), #8 (GLB bỏ cuộc), #9 (--time < 01:00), #10 (--dry-chrome mặc định lite) ----
import { memGate, CHROME_RESERVE_MB, TMP_HOME_MB } from '../../tools/ai/box_codex.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const cliRun = (...a) => spawnSync(process.execPath, ['tools/ai/box_codex.mjs', '--repo', '.', '--task-file', 'nope.md', '--tag', 'argt', ...a], { encoding: 'utf8', cwd: ROOT });

test('#7 memGate: có asset thì --memory ≥ /work cần + 2 GiB + dự trữ Chrome; lệnh CD9 đang chờ qua cổng', () => {
  assert.equal(TMP_HOME_MB, 2048); assert.deepEqual(CHROME_RESERVE_MB, { none: 0, lite: 2048, full: 4096 });
  // TRAFFIC-CD9: --memory 8g --assets lite, relg 86a1055e --exclude audit + attach CD9 ⇒ /work cần 850 MB (đo bằng --gate-only)
  assert.equal(memGate({ memMb: 8192, need: 850, assetsMode: 'lite' }), null);
  assert.equal(memGate({ memMb: 4096, need: 5000, assetsMode: 'none' }), null); // không asset ⇒ không Chrome ⇒ chỉ trần /work cũ
  assert.match(memGate({ memMb: 4096, need: 779, assetsMode: 'lite' }), /--memory 4096 MB < 4875 MB.*--memory 5g/); // smoke cũ 4g nay phải ≥ 5g
  assert.match(memGate({ memMb: 6144, need: 1900, assetsMode: 'full' }), /--assets full.*< 8044 MB.*--memory 8g/);
  assert.equal(memGate({ memMb: 10240, need: 1900, assetsMode: 'full' }), null);
});

test('#7/#10 CLI: --dry-chrome mặc định --assets lite (cổng RAM tính Chrome), --assets none bị từ chối; cổng RAM sớm trước khi đọc khoá', () => {
  for (const [a, re] of [[['--dry-chrome', '--memory', '3g'], /--assets lite: --memory 3072 MB/], [['--dry-chrome', '--assets', 'none'], /--dry-chrome cần --assets lite\|full/],
    [['--assets', 'full', '--memory', '6g'], /--assets full: --memory 6144 MB < 6272 MB/], [['--assets', 'lite', '--memory', '4g'], /--memory 4096 MB < 4224 MB/]]) {
    const r = cliRun(...a); assert.equal(r.status, 2, `${a.join(' ')}: ${r.stderr}`); assert.match(r.stderr, re);
  }
});

test('#9 game-shot: --time luôn ra time=H:MM (0:30 không thành 0.500 = trưa)', () => {
  const src = fs.readFileSync(path.join(ROOT, 'tools/ai/box/game-shot.mjs'), 'utf8');
  const fn = src.match(/^function timeParam\(frac\) \{.*\}$/m); assert.ok(fn, 'có timeParam');
  const timeParam = new Function(`${fn[0]}; return timeParam;`)();
  assert.equal(timeParam(0.5 / 24), '0:30'); assert.equal(timeParam(10 / 24), '10:00'); assert.equal(timeParam(21.5 / 24), '21:30');
  assert.equal(timeParam(0), '0:00'); assert.equal(timeParam((23 + 59.9 / 60) / 24), '0:00'); assert.equal(timeParam(0.85), '20:24');
  assert.match(src, /extra\.push\(`time=\$\{timeParam\(TIME_FRAC\)\}`/);
  assert.doesNotMatch(src, /toFixed\(3\)\}`, 'timefreeze/);
});

test('#7/#8 game-shot: chặn service worker; GLB mà lần tải cuối trong __hp.assetFetchLog() lỗi ⇒ trượt', () => {
  const src = fs.readFileSync(path.join(ROOT, 'tools/ai/box/game-shot.mjs'), 'utf8');
  assert.match(src, /browser\.newContext\(\{ viewport: \{ width: W, height: H \}, deviceScaleFactor: 1, serviceWorkers: 'block' \}\)/);
  assert.match(src, /hp\.assetFetchLog\(\)/); assert.match(src, /last\.set\(String\(e\.url\), e\)/);
  assert.match(src, /!\(S\.assetFetch && \(S\.assetFetch\.error \|\| S\.assetFetch\.failedCount > 0\)\)/);
  assert.match(fs.readFileSync(path.join(ROOT, 'tools/ai/box/AGENTS.md'), 'utf8'), /serviceWorkers: 'block'/);
});
