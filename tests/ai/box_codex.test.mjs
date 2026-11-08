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
  ['trùng tên tệp/thư mục', [{ name: 'evidence/d/', type: '5' }, { name: 'evidence/d', data: Buffer.from('x') }], /không phải tệp|giải hỏng/],
]) test(`open-evidence: từ chối ${name}, thư mục ra bị xoá`, async () => {
  const { r, out } = await openEv([{ name: 'evidence/', type: '5' }, { name: 'evidence/ok.txt', data: Buffer.from('ok') }, ...entries]);
  assert.match(r.err || '', re, JSON.stringify(r)); assert.ok(!fs.existsSync(out), 'không để lại gì');
});

test('open-evidence: cùng tên y hệt hai lần (tar của hộp thêm thư mục chồng nhau) ⇒ bản sau thắng, đếm dups', async () => {
  const { r, out } = await openEv([{ name: 'evidence/', type: '5' }, { name: 'evidence/j/', type: '5' }, { name: 'evidence/j/a.json', data: Buffer.from('cu') },
    { name: 'evidence/j/b.png', data: Buffer.from('b') }, { name: 'evidence/j/', type: '5' }, { name: 'evidence/j/a.json', data: Buffer.from('moi') }]);
  assert.equal(r.err, undefined, r.err);
  assert.equal(r.dups, 1); assert.deepEqual(r.files.sort(), ['evidence/j/a.json', 'evidence/j/b.png']); assert.equal(r.dirs, 2);
  assert.equal(fs.readFileSync(path.join(out, 'evidence/j/a.json'), 'utf8'), 'moi');
});

test('open-evidence: hai tên chỉ khác hoa/thường ⇒ giữ bản đầu, bản sau bỏ qua có liệt kê, không ghi đè', async () => {
  const { r, out } = await openEv([{ name: 'evidence/', type: '5' }, { name: 'evidence/PROGRESS.md', data: Buffer.from('1') },
    { name: 'evidence/progress.md', data: Buffer.from('2') }, { name: 'evidence/PROGRESS.md', data: Buffer.from('3') }, { name: 'evidence/z.txt', data: Buffer.from('z') }]);
  assert.equal(r.err, undefined, r.err);
  assert.deepEqual(r.files.sort(), ['evidence/PROGRESS.md', 'evidence/z.txt']); assert.equal(r.dups, 1);
  assert.equal(r.skipped.length, 1); assert.match(r.skipped[0], /khác hoa\/thường/);
  assert.equal(fs.readFileSync(path.join(out, 'evidence/PROGRESS.md'), 'utf8'), '3');
  assert.equal(fs.readFileSync(path.join(out, 'evidence/z.txt'), 'utf8'), 'z');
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

// ---- 31/10 KHO NHIỀU KHOÁ (tools/ai/box_keys.mjs): đọc kho, chọn khoá, đổi nóng, quét rò rỉ mọi khoá ----
import { loadPool, keyId, readHolders, writeHolder, chooseKey, queryUsage, queryAll, createKeyWatcher, settle, fakeUsageServer, pidAlive, keysTable, redactKeys,
  reserveKey, withInuseLock, parseProbe, FAIL_PROBE_SH, WAKE_SH } from '../../tools/ai/box_keys.mjs';
import http from 'http';
import { redactOut } from '../../tools/ai/box_codex.mjs';

const KA = 'sk-test-AAAA-0000000000000000000001', KB = 'sk-test-BBBB-0000000000000000000002', KC = 'sk-test-CCCC-0000000000000000000003';
const tdir = (p) => { const d = fs.mkdtempSync(path.join(os.tmpdir(), p)); TMP.push(d); return d; };

test('kho khoá: mọi tệp thường trong keys/ + tệp cũ; bỏ rỗng/> 4 KB/thư mục con/symlink/nhiều dòng; khử trùng theo id', () => {
  const root = tdir('boxkeys-'), dir = path.join(root, 'keys'); fs.mkdirSync(dir);
  fs.writeFileSync(path.join(root, 'key'), `${KB}\n`);
  fs.writeFileSync(path.join(dir, 'a.txt'), `﻿  ${KA}\r\n`);
  fs.writeFileSync(path.join(dir, 'b-dup.txt'), KA);                 // trùng A ⇒ bỏ
  fs.writeFileSync(path.join(dir, 'c-legacy-dup'), KB);              // trùng tệp cũ ⇒ bỏ
  fs.writeFileSync(path.join(dir, 'd-empty'), '  \n');
  fs.writeFileSync(path.join(dir, 'e-big'), 'x'.repeat(5000));
  fs.writeFileSync(path.join(dir, 'f-two'), `${KA}\n${KC}\n`);       // hai khoá một tệp ⇒ bỏ
  fs.writeFileSync(path.join(dir, 'g.key'), KC);
  fs.mkdirSync(path.join(dir, 'sub')); fs.writeFileSync(path.join(dir, 'sub', 'x'), 'sk-test-in-subdir-000000000000');
  let link = true; try { fs.symlinkSync(path.join(dir, 'g.key'), path.join(dir, 'h-link')); } catch { link = false; }
  const { pool, skipped } = loadPool({ dir, legacy: path.join(root, 'key') });
  assert.deepEqual(pool.map((k) => k.id), [keyId(KB), keyId(KA), keyId(KC)]);
  assert.deepEqual(pool.map((k) => k.src), ['key', 'keys/a.txt', 'keys/g.key']);
  assert.equal(pool[1].key, KA); // đã trim + bỏ BOM
  const why = Object.fromEntries(skipped.map((s) => [s.file, s.why]));
  assert.match(why['keys/b-dup.txt'], /trùng/); assert.match(why['keys/c-legacy-dup'], /trùng/); assert.match(why['keys/d-empty'], /rỗng/);
  assert.match(why['keys/e-big'], /4096/); assert.match(why['keys/f-two'], /MỘT khoá/); assert.match(why['keys/sub'], /không phải tệp thường/);
  if (link) assert.match(why['keys/h-link'], /symlink/);
  assert.ok(!JSON.stringify(skipped).includes('sk-test')); // lý do bỏ không chứa khoá
  // kho chỉ có tệp cũ (như trước 31/10) vẫn chạy y nguyên; không có gì ⇒ rỗng
  assert.deepEqual(loadPool({ dir: path.join(root, 'none'), legacy: path.join(root, 'key') }).pool.map((k) => k.key), [KB]);
  assert.deepEqual(loadPool({ dir: path.join(root, 'none'), legacy: path.join(root, 'nokey') }).pool, []);
  assert.equal(keyId(KA), crypto.createHash('sha256').update(KA).digest('hex').slice(0, 8));
});

test('chọn khoá: remaining − est của hộp KHÁC đang giữ; bỏ pid chết, khoá chết, khoá dưới --min-usd', () => {
  const pool = [{ id: keyId(KA), key: KA }, { id: keyId(KB), key: KB }, { id: keyId(KC), key: KC }];
  const st = new Map([[keyId(KA), { remaining: 30 }], [keyId(KB), { remaining: 25 }], [keyId(KC), { remaining: 99, dead: true }]]);
  const dir = tdir('boxinuse-');
  writeHolder(dir, keyId(KA), { pid: 111, tag: 'live1', est: 15 });   // hộp sống giữ A
  writeHolder(dir, keyId(KB), { pid: 222, tag: 'dead1', est: 50 });   // pid chết giữ B ⇒ bỏ qua (và dọn tệp)
  fs.writeFileSync(path.join(dir, 'rác.json'), '{}');
  const hs = readHolders(dir, { alive: (pid) => pid === 111 });
  assert.deepEqual(hs.map((h) => [h.id, h.pid, h.tag, h.est]), [[keyId(KA), 111, 'live1', 15]]);
  assert.ok(!fs.existsSync(path.join(dir, `${keyId(KB)}.222.json`)));
  let p = chooseKey(pool, st, hs, { minUsd: 2, selfPid: 999 });
  assert.equal(p.id, keyId(KB)); assert.equal(p.avail, 25); // A: 30 − 15 = 15 < B 25; C chết
  p = chooseKey(pool, st, [], { minUsd: 2 }); assert.equal(p.id, keyId(KA));
  p = chooseKey(pool, st, hs, { minUsd: 2, selfPid: 111 }); assert.equal(p.id, keyId(KA)); // giữ chỗ của CHÍNH mình không tính
  p = chooseKey(pool, st, [], { minUsd: 2, exclude: new Set([keyId(KA)]) }); assert.equal(p.id, keyId(KB));
  // từ chối khi không khoá nào còn ≥ min-usd — thông báo rõ, chỉ id
  const low = new Map([[keyId(KA), { remaining: 1.2 }], [keyId(KB), { remaining: null }], [keyId(KC), { remaining: 0, dead: true }]]);
  const r = chooseKey(pool, low, [], { minUsd: 2 });
  assert.match(r.reject, /không khoá nào còn ≥ 2 USD/); assert.match(r.reject, new RegExp(`${keyId(KA)}: còn 1.20 USD`)); assert.match(r.reject, /không đo được/); assert.match(r.reject, /chết/);
  assert.ok(!r.reject.includes('sk-test'));
  assert.match(chooseKey([], new Map(), [], {}).reject, /kho rỗng/);
  assert.equal(pidAlive(process.pid), true); assert.equal(pidAlive(2 ** 22 + 12345), false);
});

test('/usage: khoá sống/chết/hết hạn qua máy chủ giả; bảng --keys không có văn bản khoá', async () => {
  const srv = await fakeUsageServer(new Map([[KA, 12.5], [KB, 'dead']]));
  try {
    const s = await queryAll([{ id: keyId(KA), key: KA }, { id: keyId(KB), key: KB }, { id: keyId(KC), key: KC }], srv.base, { timeoutMs: 3000 });
    assert.equal(s.get(keyId(KA)).remaining, 12.5); assert.equal(s.get(keyId(KA)).monthly, 100); assert.equal(s.get(keyId(KA)).dead, false);
    assert.equal(s.get(keyId(KB)).dead, true); assert.equal(s.get(keyId(KB)).code, 'INVALID_API_KEY'); assert.equal(s.get(keyId(KC)).dead, true);
    const t = keysTable([{ id: keyId(KA), key: KA, src: 'keys/a' }, { id: keyId(KB), key: KB, src: 'key' }], s, [{ id: keyId(KA), pid: 5, tag: 'CD9', est: 15 }]);
    assert.match(t.text, new RegExp(`${keyId(KA)}\\s+live\\s+12\\.50\\s+100\\.00\\s+2099`)); assert.match(t.text, /1 \(CD9\)/); assert.match(t.text, /dead \(401 INVALID_API_KEY\)/);
    assert.ok(!t.text.includes('sk-test'));
    const exp = await queryUsage(KA, srv.base, { now: Date.parse('2100-01-01') }); assert.equal(exp.dead, true); assert.equal(exp.expired, true);
  } finally { await srv.close(); }
  const off = await queryUsage(KA, 'http://127.0.0.1:9/v1', { timeoutMs: 1500 }); assert.equal(off.remaining, null); assert.equal(off.dead, false);
});

test('phân loại lỗi run.sh: hết khoá/xác thực (Sub2API + Codex) ⇒ quota, xét trước 429/5xx tạm thời', () => {
  const sh = fs.readFileSync(new URL('../../tools/ai/box/run.sh', import.meta.url), 'utf8');
  const re = (n) => new RegExp(sh.match(new RegExp(`^${n}='(.*)'$`, 'm'))[1]);
  const Q = re('QUOTA'), T = re('TRANSIENT');
  const cls = (s) => (Q.test(s) ? 'quota' : T.test(s) ? 'transient' : 'other');
  for (const s of ['Quota exceeded. Check your plan and billing details.',
    'unexpected status 403 Forbidden: {"code":"INSUFFICIENT_BALANCE","message":"Insufficient account balance"}',
    'unexpected status 401 Unauthorized: {"code":"INVALID_API_KEY","message":"Invalid API key"}',
    'unexpected status 401 Unauthorized: {"code":"API_KEY_DISABLED","message":"API key is disabled"}',
    'unexpected status 403 Forbidden: {"code":"API_KEY_EXPIRED","message":"API key 已过期"}',
    '{"error":{"message":"API key 额度已用完","type":"insufficient_quota","code":"insufficient_quota"}}',
    'unexpected status 403 Forbidden: {"error":{"type":"billing_error","message":"insufficient balance"}}',
    'unexpected status 403 Forbidden: {"code":"SUBSCRIPTION_NOT_FOUND","message":"No active subscription found for this group"}',
    '{"code":"USAGE_LIMIT_EXCEEDED","message":"monthly usage limit exceeded"}',
    'response.failed: subscription is invalid or expired',
    'unexpected status 402 Payment Required: {}']) assert.equal(cls(s), 'quota', s);
  for (const s of ['exceeded retry limit, last status: 429 Too Many Requests', 'stream disconnected before completion: error sending request',
    'unexpected status 503 Service Unavailable: {"code":"BILLING_SERVICE_ERROR"}', 'unexpected status 502 Bad Gateway']) assert.equal(cls(s), 'transient', s);
  for (const s of ['unexpected status 400 Bad Request: {"error":{"code":"invalid_encrypted_content"}}', 'dry: cannot resume the previous session under a new key']) assert.equal(cls(s), 'other', s);
  // run.sh lấy khoá từ /run/boxkey/key trước MỖI lần (khởi) chạy, và ghi dòng mà máy chủ đếm
  assert.match(sh, /load_key\(\) \{ if \[ -s "\$KEYF" \]; then APINEW_KEY=\$\(cat "\$KEYF"\); export APINEW_KEY; fi/);
  assert.match(sh, /while :; do\n\s+load_key\n/); assert.match(sh, /log "api failure class=\$CLS key \$CUR_KID/);
  assert.ok(sh.indexOf('grep -Eq "$QUOTA"') < sh.indexOf('grep -Eq "$TRANSIENT"'));
});

test('quét rò rỉ: patch, commits.txt, evidence, bản ra — MỌI khoá của kho, báo bằng id', async () => {
  const keys = [KA, KB, KC];
  const r1 = tryImport(add('k.txt', `x ${KC} y`) + '\n', { key: keys }).r; assert.match(r1.reject, new RegExp(`khoá relay ${keyId(KC)}`));
  const r2 = tryImport(add('k.txt', 'ok') + '\n', { key: keys, commits: `msg ${KB}\0` }).r; assert.match(r2.reject, new RegExp(`commits.txt chứa khoá relay ${keyId(KB)}`));
  assert.equal(tryImport(add('k.txt', 'ok') + '\n', { key: keys }).r.reject, undefined);
  const d = tdir('boxleak-');
  fs.writeFileSync(path.join(d, 'evidence.tar.gz'), zlib.gzipSync(Buffer.concat([Buffer.alloc(70000, 'a'), Buffer.from(KB), Buffer.alloc(10, 'b')])));
  assert.equal(await gzContains(path.join(d, 'evidence.tar.gz'), [KA, KC]), false);
  assert.equal(await gzContains(path.join(d, 'evidence.tar.gz'), keys), true);
  assert.match((await checkEvidence(d, keys)).reject, /khoá relay/);
  fs.writeFileSync(path.join(d, 'box.log'), `a ${KA} b ${KC}\n`); fs.writeFileSync(path.join(d, 'last.md'), 'sạch\n');
  const hits = redactOut(d, keys);
  assert.deepEqual(hits.map((h) => `${h.file}:${h.id}`).sort(), [`box.log:${keyId(KA)}`, `box.log:${keyId(KC)}`]);
  const txt = fs.readFileSync(path.join(d, 'box.log'), 'utf8'); assert.ok(!keys.some((k) => txt.includes(k))); assert.match(txt, new RegExp(`REDACTED-RELAY-KEY ${keyId(KA)}`));
  assert.equal(redactKeys(`lỗi ${KB}`, keys), `lỗi [KEY ${keyId(KB)}]`);
  // --open-evidence quét MỌI khoá (nội dung vắt qua khối gunzip và tên mục)
  const big = Buffer.concat([Buffer.alloc(70000, 'a'), Buffer.from(KC), Buffer.alloc(10, 'b')]);
  assert.match((await openEv([{ name: 'evidence/k.txt', data: big }], { key: keys })).r.err, /khoá relay/);
  assert.match((await openEv([{ name: `evidence/${KB}.txt`, data: Buffer.from('x') }], { key: keys })).r.err, /khoá relay/);
  assert.equal((await openEv([{ name: 'evidence/ok.txt', data: big }], { key: [KA, KB] })).r.err, undefined);
});

test('đổi khoá nóng (không Docker): hộp báo quota ⇒ A → B; /usage dưới --swap-usd ⇒ đổi; hết khoá ⇒ chờ; nhật ký/sổ chỉ có id', async () => {
  const bal = new Map([[KA, 30], [KB, 25], [KC, 'dead']]);
  const srv = await fakeUsageServer(bal); const dir = tdir('boxswap-'); const boxkey = path.join(dir, 'boxkey');
  const pool = [{ id: keyId(KA), key: KA }, { id: keyId(KB), key: KB }, { id: keyId(KC), key: KC }];
  const logs = []; let fails = { quota: 0, transient: 0 };
  const mk = (active, extra = {}) => createKeyWatcher({ active, startStat: { remaining: bal.get(active.key) }, pool: () => pool, tag: 'T1', est: 15,
    usage: (k) => queryUsage(k, srv.base, { timeoutMs: 3000 }), deliver: async (k) => { fs.writeFileSync(boxkey, k); return { code: 0 }; },
    failures: async () => fails, holdersDir: path.join(dir, 'inuse'), pollMs: 3600000, failPollMs: 3600000, log: (m) => logs.push(m), ...extra });
  try {
    const w = mk({ id: keyId(KA), key: KA });
    assert.ok(fs.existsSync(path.join(dir, 'inuse', `${keyId(KA)}.${process.pid}.json`)));
    await w.tick(); assert.equal(w.swaps.length, 0); // chưa lỗi, chưa tới kỳ hỏi /usage
    bal.set(KA, 1.0); fails = { quota: 1, transient: 0, qkid: keyId(KA) }; await w.tick(); // hộp báo quota VÀ /usage xác nhận A cạn
    assert.deepEqual(w.swaps.map((s) => [s.from, s.to, s.reason, s.confirmed]), [[keyId(KA), keyId(KB), 'box: quota/auth failure, remaining 1.00 < 1.5', true]]);
    assert.equal(fs.readFileSync(boxkey, 'utf8'), KB); assert.equal(w.active.id, keyId(KB));
    assert.deepEqual(fs.readdirSync(path.join(dir, 'inuse')), [`${keyId(KB)}.${process.pid}.json`]);
    // B tụt dưới --swap-usd sau một lỗi tạm thời ⇒ không còn khoá (A đã cạn trong lượt này, C chết) ⇒ ghi "no live key", không đổi
    bal.set(KB, 1.0); fails = { quota: 1, transient: 1, qkid: keyId(KA) }; await w.tick();
    assert.equal(w.swaps.length, 1); assert.match(logs.at(-1), /no live key/);
    // chủ dự án thêm khoá mới giữa lượt (pool() đọc lại) ⇒ lần thử lại theo nhịp pollMs tìm thấy
    w.stop(); w.release();
    const KD = 'sk-test-DDDD-0000000000000000000004'; bal.set(KD, 100); pool.push({ id: keyId(KD), key: KD });
    fails = { quota: 0, transient: 0 }; // hộp mới: bộ đếm từ 0
    const w2 = mk({ id: keyId(KB), key: KB }, { pollMs: 1, startStat: { remaining: 5 } });
    await new Promise((r) => setTimeout(r, 5)); await w2.tick();
    assert.deepEqual(w2.swaps.map((s) => [s.from, s.to]), [[keyId(KB), keyId(KD)]]); assert.match(w2.swaps[0].reason, /^usage: remaining 1\.00 < 1\.5/);
    bal.set(KD, 93.25); bal.set(KB, 0.9);
    const { usd } = await settle(w2.acct, pool, (k) => queryUsage(k, srv.base));
    assert.equal(w2.acct[keyId(KB)].start, 5); assert.equal(w2.acct[keyId(KB)].end, 0.9); assert.equal(w2.acct[keyId(KD)].start, 100); assert.equal(w2.acct[keyId(KD)].end, 93.25);
    assert.equal(usd, +(5 - 0.9 + 100 - 93.25).toFixed(4));
    w2.stop(); w2.release(); assert.deepEqual(fs.readdirSync(path.join(dir, 'inuse')), []);
    const all = JSON.stringify([logs, w.swaps, w.acct, w2.swaps, w2.acct]);
    assert.ok(![KA, KB, KC, KD].some((k) => all.includes(k)), 'không văn bản khoá trong nhật ký/sổ');
    assert.ok(logs.some((l) => l === `key swap ${keyId(KA)} -> ${keyId(KB)} (box: quota/auth failure, remaining 1.00 < 1.5)`));
    assert.deepEqual(w2.delivered.map((k) => k.id), [keyId(KD)]); // khoá thêm giữa lượt nằm trong danh sách đã gửi (box_codex quét nó)
  } finally { await srv.close(); }
});

test('tham số kho khoá: --dry-keyswap loại trừ --dry*, --min-usd/--swap-usd/--est-usd sai ⇒ thoát 2 trước khi đọc khoá', () => {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
  const cli = (...a) => spawnSync(process.execPath, ['tools/ai/box_codex.mjs', '--repo', '.', '--task-file', 'nope.md', '--tag', 'argk', ...a], { encoding: 'utf8', cwd: root });
  for (const [a, re] of [[['--dry-keyswap', '--dry'], /chỉ một/], [['--dry-keyswap', '--dry-resume'], /chỉ một/], [['--min-usd', '-1'], /--min-usd/],
    [['--swap-usd', 'x'], /--swap-usd/], [['--est-usd', '500'], /--est-usd/], [['--keys-poll-sec', '0'], /--keys-poll-sec/]]) {
    const r = cli(...a); assert.equal(r.status, 2, `${a.join(' ')}: ${r.stderr}`); assert.match(r.stderr, re);
  }
});

// Chạy khô đổi khoá thật trong Docker (≈ 1–2 phút): chỉ khi BOX_DOCKER_TESTS=1 (máy chủ rảnh, không hộp nào khác đang chạy).
test('--dry-keyswap (Docker): A cạn ⇒ B, B cạn ⇒ C (2 lần đổi, /usage xác nhận), phiên mới mỗi lần đổi, commit; không văn bản khoá nào lọt ra', { skip: process.env.BOX_DOCKER_TESTS !== '1' && 'đặt BOX_DOCKER_TESTS=1' }, () => {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
  const { d } = mkRepo(); const task = path.join(d, '..', `task-${process.pid}.md`); fs.writeFileSync(task, 'dry'); TMP.push(task);
  const tag = `ks${Date.now().toString(36)}`;
  const r = spawnSync(process.execPath, ['tools/ai/box_codex.mjs', '--repo', d, '--base', 'HEAD', '--task-file', task, '--tag', tag, '--dry-keyswap', '--cpus', '2', '--memory', '1g'], { encoding: 'utf8', cwd: root, timeout: 900000 });
  const s = JSON.parse(r.stdout); assert.equal(s.ok, true, r.stderr.slice(-2000));
  assert.deepEqual(Object.values(s.dry_keyswap).filter((v) => v === false), []);
  assert.equal(s.files_changed, 3); assert.equal(s.key_leaks.length, 0);
  const meta = JSON.parse(fs.readFileSync(path.join(path.dirname(s.out), 'meta.json'), 'utf8'));
  assert.deepEqual(meta.key_swaps.map((x) => [x.from, x.to]), [[s.dry_keyswap.a, s.dry_keyswap.b], [s.dry_keyswap.b, s.dry_keyswap.c]]);
  assert.match(fs.readFileSync(path.join(s.out, 'box.log'), 'utf8'), new RegExp(`codex start key ${s.dry_keyswap.c}`));
});

// ---- 31/10 tối: vá phản biện kho khoá (một lượt soi + một lượt sửa) ----
const KEYS5 = ['E', 'F', 'G', 'H', 'I'].map((c) => `sk-test-${c.repeat(4)}-000000000000000000000${c.charCodeAt(0)}`);
const mkW = (srvBase, pool, dir, extra = {}) => createKeyWatcher({ active: pool[0], startStat: { remaining: 50 }, pool: () => pool, tag: 'T', est: 15,
  usage: (k) => queryUsage(k, srvBase, { timeoutMs: 3000 }), deliver: async () => ({ code: 0 }), holdersDir: path.join(dir, 'inuse'),
  pollMs: 3600000, failPollMs: 3600000, ...extra });

test('#1 tín hiệu quota từ box.log (hộp ghi được) KHÔNG đủ để giao khoá: /usage không xác nhận ⇒ tối đa 1 lần đổi/lượt, còn lại từ chối có ghi id', async () => {
  const bal = new Map(KEYS5.map((k) => [k, 50])); const srv = await fakeUsageServer(bal); const dir = tdir('boxv1-');
  const pool = KEYS5.map((k) => ({ id: keyId(k), key: k })); const logs = []; let q = 0; const sent = [];
  try {
    const w = mkW(srv.base, pool, dir, { log: (m) => logs.push(m), deliver: async (k) => { sent.push(keyId(k)); return { code: 0 }; },
      failures: async () => ({ quota: ++q, transient: 0, qkid: null }) }); // hộp "báo quota" mỗi nhịp, không nêu id
    for (let i = 0; i < 6; i++) await w.tick();
    assert.equal(w.swaps.length, 1); assert.equal(w.swaps[0].confirmed, false); assert.equal(new Set(sent).size, 1);
    assert.match(w.swaps[0].reason, /unconfirmed \(remaining 50\.00\)/);
    assert.equal(w.exhausted.size, 0); // khoá cũ KHÔNG bị loại vì tín hiệu không xác nhận
    const refused = logs.filter((l) => /^key swap refused for [0-9a-f]{8}: box: quota\/auth failure, unconfirmed/.test(l));
    assert.equal(refused.length, 5); assert.ok(refused.every((l) => l.includes(w.active.id)));
    // /usage xác nhận (khoá đang dùng cạn) ⇒ đổi bình thường, không bị trần "1 lần không xác nhận" chặn
    bal.set(w.active.key, 0.4); await w.tick();
    assert.equal(w.swaps.length, 2); assert.equal(w.swaps[1].confirmed, true); assert.match(w.swaps[1].reason, /remaining 0\.40 < 1\.5/);
    w.stop(); w.release();
    assert.ok(!JSON.stringify([logs, w.swaps, w.acct]).includes('sk-test'));
  } finally { await srv.close(); }
});

test('#6 dòng quota nêu id khoá CŨ (sau khi /usage đã đổi trước) ⇒ bỏ qua, không loại khoá mới đang khoẻ', async () => {
  const bal = new Map([[KA, 1.0], [KB, 90], [KC, 80]]); const srv = await fakeUsageServer(bal); const dir = tdir('boxv6-');
  const pool = [{ id: keyId(KA), key: KA }, { id: keyId(KB), key: KB }, { id: keyId(KC), key: KC }]; const logs = []; let f = { quota: 0, transient: 0, qkid: null };
  try {
    const w = mkW(srv.base, pool, dir, { pollMs: 1, failures: async () => f, log: (m) => logs.push(m) });
    await new Promise((r) => setTimeout(r, 5)); await w.tick();
    assert.deepEqual(w.swaps.map((s) => [s.from, s.to]), [[keyId(KA), keyId(KB)]]); // đổi sớm theo /usage
    f = { quota: 1, transient: 0, qkid: keyId(KA) }; await w.tick(); // Codex vẫn chạy trên A tới khi A cạn hẳn ⇒ dòng quota của A
    assert.equal(w.swaps.length, 1); assert.equal(w.active.id, keyId(KB)); assert.ok(!w.exhausted.has(keyId(KB)));
    assert.ok(logs.some((l) => l.includes(`box quota signal names ${keyId(KA)}, not current key ${keyId(KB)}: ignored`)));
    w.stop(); w.release();
  } finally { await srv.close(); }
});

test('#3 --keys: relay trả expires_at/code chứa khoá + ESC ⇒ bỏ (null), bảng không có khoá/ký tự điều khiển', async () => {
  const srv = http.createServer((req, res) => {
    const k = String(req.headers.authorization || '').replace(/^Bearer /, '');
    if (k === KB) { res.writeHead(401); res.end(JSON.stringify({ code: `${k}\x1b[2J` })); return; }
    res.writeHead(200, { 'content-type': 'application/json' });
    res.end(JSON.stringify({ isValid: true, remaining: 7, subscription: { monthly_limit_usd: 100, expires_at: `${k} \x1b[2J` }, usage: { today: { actual_cost: `${k}` } } }));
  });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r)); const base = `http://127.0.0.1:${srv.address().port}/v1`;
  try {
    const pool = [{ id: keyId(KA), key: KA, src: 'keys/a' }, { id: keyId(KB), key: KB, src: `keys/b\x1b[31m` }];
    const s = await queryAll(pool, base, { timeoutMs: 3000 });
    assert.equal(s.get(keyId(KA)).expires, null); assert.equal(s.get(keyId(KA)).today, null); assert.equal(s.get(keyId(KB)).code, '');
    const t = keysTable(pool, s, [{ id: keyId(KA), pid: 5, tag: `x${KA}`, est: 1 }]);
    assert.ok(!t.text.includes('sk-test')); assert.ok(!/[\x00-\x09\x0b-\x1f\x7f]/.test(t.text));
    assert.ok((await queryUsage(KA, base)).remaining === 7);
  } finally { await new Promise((r) => srv.close(r)); }
  assert.equal(/^\d{4}-\d\d-\d\dT[\d:.]{1,18}(Z|[+-]\d\d:\d\d)?$/.test('2026-11-07T23:59:59+08:00'), true);
});

test('#4/#9 giữ chỗ ghi NGAY lúc chọn (trong khoá loại trừ); .lock của pid chết bị gỡ; hộp khác thấy giữ chỗ', () => {
  const dir = tdir('boxv4-'); const pool = [{ id: keyId(KA), key: KA }, { id: keyId(KB), key: KB }];
  const st = new Map([[keyId(KA), { remaining: 30 }], [keyId(KB), { remaining: 25 }]]);
  fs.writeFileSync(path.join(dir, '.lock'), String(2 ** 22 + 12345)); // khoá của tiến trình đã chết
  const p = reserveKey(dir, pool, st, { minUsd: 2, tag: 'CD9', est: 15 });
  assert.equal(p.id, keyId(KA)); assert.ok(fs.existsSync(path.join(dir, `${keyId(KA)}.${process.pid}.json`))); assert.ok(!fs.existsSync(path.join(dir, '.lock')));
  // hộp thứ hai (pid khác) chọn ngay sau: thấy est 15 của A ⇒ A 15 < B 25 ⇒ B
  const hs = readHolders(dir, { alive: () => true });
  assert.equal(chooseKey(pool, st, hs, { minUsd: 2, selfPid: 424242 }).id, keyId(KB));
  // .lock của tiến trình sống: chờ tối đa waitMs rồi gỡ (không treo vĩnh viễn)
  fs.writeFileSync(path.join(dir, '.lock'), String(process.pid)); const t0 = Date.now();
  assert.equal(withInuseLock(dir, () => 'ok', { waitMs: 150 }), 'ok'); assert.ok(Date.now() - t0 >= 140);
});

test('#8 kết sổ: khoá bị relay từ chối lúc cuối ⇒ end = lần đo cuối (không phải 0); không có lần đo ⇒ null', async () => {
  const srv = await fakeUsageServer(new Map([[KA, 'dead'], [KB, 'dead']]));
  try {
    const acct = { [keyId(KA)]: { start: 95.5, last: 90 }, [keyId(KB)]: { start: 40 } };
    const { usd } = await settle(acct, [{ id: keyId(KA), key: KA }, { id: keyId(KB), key: KB }], (k) => queryUsage(k, srv.base));
    assert.equal(acct[keyId(KA)].end, 90); assert.equal(acct[keyId(KA)].usd, 5.5); assert.equal(acct[keyId(KA)].end_dead, true);
    assert.equal(acct[keyId(KB)].end, null); assert.equal(acct[keyId(KB)].usd, null); assert.equal(usd, null);
  } finally { await srv.close(); }
});

const GITBASH = ['C:/Program Files/Git/bin/bash.exe', '/bin/bash'].find((p) => fs.existsSync(p));
test('probe box.log: hai số + id dòng quota MỚI nhất; dữ liệu lạ ⇒ null', { skip: !GITBASH && 'không có bash' }, () => {
  assert.deepEqual(parseProbe('3 1 abcdef12\n'), { quota: 3, transient: 1, qkid: 'abcdef12' });
  assert.deepEqual(parseProbe('0 0 -'), { quota: 0, transient: 0, qkid: null });
  for (const bad of ['3 1', '3 1 ABCDEF12', '3 1 abcdef12 x', 'x']) assert.equal(parseProbe(bad), null, bad);
  const d = tdir('boxprobe-'); const log = path.join(d, 'box.log').replace(/\\/g, '/');
  fs.writeFileSync(log, '[box 1] api failure class=quota key 11111111 (attempt 0)\n[box 2] api failure class=transient key 22222222 (attempt 1)\n[box 3] api failure class=quota key 33333333 (attempt 2)\n');
  const r = spawnSync(GITBASH, ['-c', FAIL_PROBE_SH.split('/out/box.log').join(log)], { encoding: 'utf8' });
  assert.deepEqual(parseProbe(r.stdout), { quota: 2, transient: 1, qkid: '33333333' });
});

test('#5 run.sh: phiên mới khi nối lại trượt được cho MỖI lần đổi khoá (A→B→C), không chỉ lần đầu', { skip: !GITBASH && 'không có bash' }, () => {
  const sh = fs.readFileSync(new URL('../../tools/ai/box/run.sh', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
  const a = sh.indexOf('\nTRANSIENT='), b = sh.indexOf('\ncheckpoint()'), c = sh.indexOf('  ATT=0; WAITED=0'), e = sh.indexOf('\n  done\n', c);
  assert.ok(a > 0 && b > a && c > b && e > c);
  const d = tdir('boxloop-').replace(/\\/g, '/');
  const harness = `set -u
OUT=${d}/out; W=${d}/w; mkdir -p "$OUT" "$W"; : > "$OUT/codex.jsonl"; : > "$OUT/codex.err"
log() { echo "[box] $*" >> "$OUT/box.log"; }
T=600; START=$(date +%s); BOX_RESUME_WAIT_SEC=30; BOX_RESUME_BASE_SEC=1; BOX_KEY_POLL_SEC=1
RESUME_WAIT=30; RESUME_BASE=1
${sh.slice(a + 1, b)}
KEYF=${d}/key; APINEW_KEY=keyA
checkpoint() { :; }
N=0
run_codex() { N=$((N + 1))
  Q='{"type":"error","message":"unexpected status 403 Forbidden: INSUFFICIENT_BALANCE"}'
  R='{"type":"error","message":"dry: cannot resume the previous session under a new key"}'
  if [ "$1" = 1 ]; then echo "$R" >> "$OUT/codex.jsonl"; return 1; fi
  case "$APINEW_KEY" in keyA) printf keyB > "$KEYF"; echo "$Q" >> "$OUT/codex.jsonl"; return 1;;
    keyB) printf keyC > "$KEYF"; echo "$Q" >> "$OUT/codex.jsonl"; return 1;; esac
  return 0; }
${sh.slice(c, e + 7)}
echo "CODE=$CODE N=$N"
`;
  fs.writeFileSync(`${d}/h.sh`, harness);
  const r = spawnSync(GITBASH, [`${d}/h.sh`], { encoding: 'utf8', timeout: 60000 });
  const blog = fs.readFileSync(`${d}/out/box.log`, 'utf8');
  assert.match(r.stdout, /CODE=0 N=5/, `${r.stdout}\n${r.stderr}\n${blog}`);
  assert.equal((blog.match(/resume under new key failed .*fresh session/g) || []).length, 2, blog);
  assert.ok(!blog.includes('non-transient failure, not resuming'), blog);
});

// ---- 05/11: nạp lại ĐÚNG khoá đang dùng ⇒ máy chủ đánh thức hộp (WAKE_SH), hộp nối lại trên chính khoá ấy (+ vá phản biện cùng ngày) ----
const tick5 = async (w) => { await new Promise((r) => setTimeout(r, 5)); await w.tick(); };
test('đánh thức: khoá đang dùng XÁC NHẬN cạn, không khoá khác ⇒ chờ; nạp lại đúng khoá ⇒ wake (lỗi thì thử lại), không đổi khoá, nhật ký chỉ id', async () => {
  const bal = new Map([[KA, 40], [KB, 0.2]]); const srv = await fakeUsageServer(bal); const ws = [];
  const pool = [{ id: keyId(KA), key: KA }, { id: keyId(KB), key: KB }]; const logs = []; const calls = []; let wakeCode = 1;
  let f = { quota: 0, transient: 0, qkid: null };
  const wake = async () => { calls.push(Date.now()); return { code: wakeCode }; };
  try {
    // nhịp thử lại 1 giờ: hết khoá ⇒ chờ, chưa hỏi lại nên chưa đánh thức
    const w = mkW(srv.base, pool, tdir('boxwake-'), { log: (m) => logs.push(m), failures: async () => f, wake }); ws.push(w);
    bal.set(KA, 0.3); f = { quota: 1, transient: 0, qkid: keyId(KA) }; await w.tick(); // A cạn (xác nhận), B cũng cạn ⇒ không đổi được
    assert.equal(w.swaps.length, 0); assert.match(logs.at(-1), /no live key/); assert.ok(w.exhausted.has(keyId(KA)));
    bal.set(KA, 1400); await w.tick(); assert.equal(calls.length, 0);
    w.stop(); w.release();
    // nhịp thử lại 1 ms: cùng tình huống, rồi chủ dự án nạp lại ĐÚNG khoá A
    f = { quota: 0, transient: 0, qkid: null }; bal.set(KA, 40);
    const w2 = mkW(srv.base, pool, tdir('boxwake2-'), { log: (m) => logs.push(m), failures: async () => f, wake, pollMs: 1 }); ws.push(w2);
    bal.set(KA, 0.3); f = { quota: 1, transient: 0, qkid: keyId(KA) }; await w2.tick();
    assert.match(logs.at(-1), /no live key/); assert.equal(calls.length, 0);
    bal.set(KA, 1400); await tick5(w2); // lần đánh thức đầu LỖI ⇒ giữ việc chờ
    assert.equal(calls.length, 1); assert.equal(w2.wakes.length, 0); assert.ok(!w2.exhausted.has(keyId(KA)));
    assert.match(logs.at(-1), /healthy again \(remaining 1400\.00\) but box wake FAILED \(docker exec 1\); will retry/);
    wakeCode = 0; await tick5(w2); // nhịp sau: hỏi /usage lại, đánh thức được
    assert.equal(calls.length, 2); assert.equal(w2.wakes.length, 1); assert.equal(w2.wakes[0].id, keyId(KA)); assert.equal(w2.wakes[0].remaining, 1400);
    assert.equal(logs.at(-1), `key swap retry cancelled: ${keyId(KA)} healthy again (remaining 1400.00), box woken to resume on it`);
    await tick5(w2); assert.equal(calls.length, 2); // hết việc chờ ⇒ không đánh thức lặp
    assert.equal(w2.swaps.length, 0); assert.equal(w2.active.id, keyId(KA));
    assert.ok(!JSON.stringify([logs, w2.wakes, w2.acct]).includes('sk-test'), 'không văn bản khoá trong nhật ký/sổ');
  } finally { for (const w of ws) { w.stop(); w.release(); } await srv.close(); }
});

test('đánh thức (vá phản biện): cạn do nhịp hỏi /usage mà hộp CHƯA lỗi ⇒ nạp lại thì huỷ chờ, KHÔNG đánh thức (tránh tín hiệu cũ)', async () => {
  const bal = new Map([[KA, 40], [KB, 0.2]]); const srv = await fakeUsageServer(bal); const ws = [];
  const pool = [{ id: keyId(KA), key: KA }, { id: keyId(KB), key: KB }]; const logs = []; let calls = 0;
  try {
    const w = mkW(srv.base, pool, tdir('boxwake3-'), { log: (m) => logs.push(m), failures: async () => ({ quota: 0, transient: 0, qkid: null }),
      wake: async () => { calls++; return { code: 0 }; }, pollMs: 1 }); ws.push(w);
    bal.set(KA, 1.2); await tick5(w); // nhịp hỏi thấy A dưới --swap-usd, không khoá khác ⇒ chờ (xác nhận)
    assert.match(logs.at(-1), /no live key for [0-9a-f]{8} \(usage: remaining 1\.20 < 1\.5\)/);
    bal.set(KA, 1400); await tick5(w);
    assert.equal(calls, 0); assert.match(logs.at(-1), /healthy again \(remaining 1400\.00\); box has not failed since, no wake needed/);
    await tick5(w); assert.equal(calls, 0); assert.equal(w.wakes.length, 0);
  } finally { for (const w of ws) { w.stop(); w.release(); } await srv.close(); }
});

test('đánh thức (vá phản biện): cạn xác nhận do nhịp hỏi, rồi hộp báo quota ĐÚNG lúc vừa nạp ⇒ vẫn đánh thức (không hạ xuống "chưa xác nhận"); sổ không âm', async () => {
  const bal = new Map([[KA, 40], [KB, 0.2]]); const srv = await fakeUsageServer(bal); const ws = [];
  const pool = [{ id: keyId(KA), key: KA }, { id: keyId(KB), key: KB }]; const logs = []; let calls = 0; let f = { quota: 0, transient: 0, qkid: null };
  try {
    const w = mkW(srv.base, pool, tdir('boxwake4-'), { log: (m) => logs.push(m), failures: async () => f, wake: async () => { calls++; return { code: 0 }; }, pollMs: 1 }); ws.push(w);
    bal.set(KA, 0.3); await tick5(w); assert.match(logs.at(-1), /no live key/); // xác nhận qua nhịp hỏi
    bal.set(KA, 1400); f = { quota: 1, transient: 0, qkid: keyId(KA) }; await w.tick(); // dòng quota tới cùng nhịp với lần nạp
    assert.equal(calls, 1); assert.equal(w.wakes.length, 1); assert.equal(w.swaps.length, 0);
    assert.ok(!logs.some((l) => /unconfirmed/.test(l)), logs.join('\n'));
    bal.set(KA, 1390); const { usd } = await settle(w.acct, pool, (k) => queryUsage(k, srv.base));
    assert.equal(w.acct[keyId(KA)].spent_before, 49.7); assert.equal(w.acct[keyId(KA)].start, 1400); assert.equal(usd, 59.7); // (50 − 0,3) + (1400 − 1390)
  } finally { for (const w of ws) { w.stop(); w.release(); } await srv.close(); }
});

test('đánh thức (vá phản biện): khoá cạn TRƯỚC đó (không phải khoá hiện tại) được nạp ⇒ dùng lại (B → A), sổ không âm', async () => {
  const bal = new Map([[KA, 50], [KB, 30]]); const srv = await fakeUsageServer(bal); const ws = [];
  const pool = [{ id: keyId(KA), key: KA }, { id: keyId(KB), key: KB }]; const logs = []; let f = { quota: 0, transient: 0, qkid: null };
  try {
    const w = mkW(srv.base, pool, tdir('boxwake5-'), { log: (m) => logs.push(m), failures: async () => f, pollMs: 1 }); ws.push(w);
    bal.set(KA, 0.3); f = { quota: 1, transient: 0, qkid: keyId(KA) }; await w.tick(); // A cạn ⇒ B
    assert.deepEqual(w.swaps.map((s) => [s.from, s.to]), [[keyId(KA), keyId(KB)]]);
    bal.set(KB, 0.4); f = { quota: 2, transient: 0, qkid: keyId(KB) }; await w.tick(); // B cạn, A vẫn cạn ⇒ chờ
    assert.match(logs.at(-1), /no live key/);
    bal.set(KA, 1400); await tick5(w); // chủ dự án nạp A ⇒ lần thử lại nhận A trở lại
    assert.deepEqual(w.swaps.map((s) => [s.from, s.to]), [[keyId(KA), keyId(KB)], [keyId(KB), keyId(KA)]]); assert.equal(w.active.id, keyId(KA));
    assert.ok(logs.some((l) => l === `key ${keyId(KA)} topped up (remaining 1400.00), eligible again`));
    bal.set(KA, 1395); const { usd } = await settle(w.acct, pool, (k) => queryUsage(k, srv.base));
    assert.equal(w.acct[keyId(KA)].usd, 54.7); assert.equal(w.acct[keyId(KB)].usd, 29.6); assert.equal(usd, 84.3);
  } finally { for (const w of ws) { w.stop(); w.release(); } await srv.close(); }
});

test('WAKE_SH: ghi số qua stdin, thay nguyên tử, không để lại tệp tạm; stdin rỗng ⇒ không đổi', { skip: !GITBASH && 'không có bash' }, () => {
  const d = tdir('boxwakesh-').replace(/\\/g, '/'); const sh = WAKE_SH.split('/run/boxkey').join(d);
  let r = spawnSync(GITBASH, ['-c', sh], { input: '1730791234567', encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr); assert.equal(fs.readFileSync(path.join(d, 'wake'), 'utf8'), '1730791234567');
  assert.deepEqual(fs.readdirSync(d), ['wake']);
  r = spawnSync(GITBASH, ['-c', sh], { input: '', encoding: 'utf8' });
  assert.notEqual(r.status, 0); assert.equal(fs.readFileSync(path.join(d, 'wake'), 'utf8'), '1730791234567');
});

// Khung chạy vòng nối lại của run.sh với run_codex giả (như #5): lần chạy đầu trượt trên keyA (err: quota = hết tiền, transient = 503), các lần
// sau thành công. wakeAt: 'run' = máy chủ đánh thức khi Codex còn chạy; số N = đánh thức sau N giây (trong lúc hộp chờ); null = không đánh thức.
const runWakeLoop = (name, { wakeAt = null, resumeWait = 30, err = 'quota', base = 1 } = {}) => {
  const sh = fs.readFileSync(new URL('../../tools/ai/box/run.sh', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
  const a = sh.indexOf('\nTRANSIENT='), b = sh.indexOf('\ncheckpoint()'), c = sh.indexOf('  ATT=0; WAITED=0'), e = sh.indexOf('\n  done\n', c);
  assert.ok(a > 0 && b > a && c > b && e > c);
  const d = tdir(name).replace(/\\/g, '/');
  const wakeCmd = wakeAt === 'run' ? 'printf 1730791234567 > "$WAKEF"' : wakeAt ? `( sleep ${wakeAt}; printf 1730791234567 > "$WAKEF" ) &` : ':';
  const errLine = err === 'quota' ? '{"type":"error","message":"unexpected status 403 Forbidden: INSUFFICIENT_BALANCE"}'
    : '{"type":"error","message":"unexpected status 503 Service Unavailable"}';
  const harness = `set -u
OUT=${d}/out; W=${d}/w; mkdir -p "$OUT" "$W"; : > "$OUT/codex.jsonl"; : > "$OUT/codex.err"
log() { echo "[box] $*" >> "$OUT/box.log"; }
T=1800; START=$(date +%s); BOX_RESUME_WAIT_SEC=${resumeWait}; BOX_RESUME_BASE_SEC=${base}; BOX_KEY_POLL_SEC=1
RESUME_WAIT=${resumeWait}; RESUME_BASE=${base}
${sh.slice(a + 1, b)}
KEYF=${d}/key; WAKEF=${d}/wake; APINEW_KEY=keyA
checkpoint() { :; }
N=0; KEYS=
run_codex() { N=$((N + 1)); KEYS="$KEYS $APINEW_KEY/$1"
  if [ "$N" = 1 ]; then
    ${wakeCmd}
    echo '${errLine}' >> "$OUT/codex.jsonl"; return 1
  fi
  return 0; }
${sh.slice(c, e + 7)}
wait
echo "CODE=$CODE N=$N KEYS=$KEYS"
`;
  fs.writeFileSync(`${d}/h.sh`, harness);
  const t0 = Date.now(); const r = spawnSync(GITBASH, [`${d}/h.sh`], { encoding: 'utf8', timeout: 60000 });
  return { out: `${r.stdout}${r.stderr}`, blog: fs.readFileSync(`${d}/out/box.log`, 'utf8'), secs: (Date.now() - t0) / 1000 };
};

test('run.sh đánh thức: hết tiền, máy chủ đánh thức khi hộp đang chờ ⇒ nối lại phiên trên CÙNG khoá, không chờ hết ngân sách', { skip: !GITBASH && 'không có bash' }, () => {
  const { out, blog, secs } = runWakeLoop('boxwakeA-', { wakeAt: 2 });
  assert.match(out, /CODE=0 N=2 KEYS= keyA\/0 keyA\/1/, out + blog);
  assert.match(blog, /quota failure, waiting up to \d+s for a new key/);
  assert.match(blog, /quota failure, key [0-9a-f]{8} topped up \(host wake\), resuming/);
  assert.ok(!/no new key within/.test(blog), blog); assert.ok(secs < 20, `chờ ${secs}s`);
});

test('run.sh đánh thức: không đánh thức ⇒ như cũ (hết ngân sách chờ thì dừng); đánh thức khi Codex còn chạy rồi hết tiền ⇒ nối lại ngay, không chờ', { skip: !GITBASH && 'không có bash' }, () => {
  const none = runWakeLoop('boxwakeB-', { resumeWait: 3 });
  assert.match(none.out, /CODE=1 N=1 /, none.out + none.blog); assert.match(none.blog, /quota failure, no new key within 3s/);
  const early = runWakeLoop('boxwakeC-', { wakeAt: 'run' });
  assert.match(early.out, /CODE=0 N=2 KEYS= keyA\/0 keyA\/1/, early.out + early.blog);
  assert.match(early.blog, /key [0-9a-f]{8} topped up \(host wake\), resume now/); assert.ok(!/waiting up to/.test(early.blog), early.blog);
});

test('run.sh đánh thức (vá phản biện): tín hiệu cũ rồi lỗi TẠM THỜI ⇒ vẫn chờ lùi đủ; đánh thức MỚI trong lúc chờ lùi ⇒ rút ngắn', { skip: !GITBASH && 'không có bash' }, () => {
  const stale = runWakeLoop('boxwakeD-', { wakeAt: 'run', err: 'transient', base: 3 });
  assert.match(stale.out, /CODE=0 N=2 KEYS= keyA\/0 keyA\/1/, stale.out + stale.blog);
  assert.match(stale.blog, /transient failure, resume 1 after 3s/); assert.ok(!/resume now|cut short/.test(stale.blog), stale.blog);
  assert.ok(stale.secs >= 3, `chờ ${stale.secs}s`);
  const fresh = runWakeLoop('boxwakeE-', { wakeAt: 2, err: 'transient', base: 30, resumeWait: 120 });
  assert.match(fresh.out, /CODE=0 N=2 KEYS= keyA\/0 keyA\/1/, fresh.out + fresh.blog);
  assert.match(fresh.blog, /transient wait cut short: key [0-9a-f]{8} topped up \(host wake\)/); assert.ok(fresh.secs < 20, `chờ ${fresh.secs}s`);
});

// ---- 05/11: kiểm mạng hp-box* bằng JSON (hpNetOk) — mỗi bản Docker in IPAM khác nhau (Docker 29: VPS1 04/11, VPS2 05/11 đều dừng mọi hộp) ----
test('hpNetOk: chấp nhận mọi định dạng Docker hợp lệ, từ chối mọi lệch về an toàn (cổng, internal, nhãn, inhibit, nhiều subnet)', async () => {
  const { hpNetOk } = await import('../../tools/ai/box_deps.mjs');
  const base = { Driver: 'bridge', Internal: true, Labels: { 'hp-box': '1', 'hp-box.role': 'deps-net' }, Options: { 'com.docker.network.bridge.inhibit_ipv4': 'true' } };
  const net = (cfg, extra = {}) => JSON.stringify({ ...base, IPAM: { Driver: 'default', Options: {}, Config: cfg }, ...extra });
  assert.equal(hpNetOk(net([{ Subnet: '172.18.0.0/16' }])), true, 'Docker 24–28');
  assert.equal(hpNetOk(net([{ Subnet: '172.19.0.0/16', IPRange: '', Gateway: '' }])), true, 'Docker 29 (VPS1/VPS2)');
  assert.equal(hpNetOk(net([{ Subnet: '172.19.0.0/16', IPRange: '', Gateway: '', AuxiliaryAddresses: {} }])), true, 'trường rỗng thêm');
  assert.equal(hpNetOk(net([{ Subnet: '172.19.0.0/16' }], { EnableIPv6: false, Scope: 'local', Created: 'x' })), true, 'trường lạ ngoài IPAM');
  for (const [why, j] of [
    ['có IP cổng', net([{ Subnet: '172.19.0.0/16', Gateway: '172.19.0.1' }])],
    ['IPRange', net([{ Subnet: '172.19.0.0/16', IPRange: '172.19.1.0/24' }])],
    ['không internal', net([{ Subnet: '172.19.0.0/16' }], { Internal: false })],
    ['thiếu nhãn', net([{ Subnet: '172.19.0.0/16' }], { Labels: {} })],
    ['inhibit tắt', net([{ Subnet: '172.19.0.0/16' }], { Options: {} })],
    ['hai subnet', net([{ Subnet: '172.19.0.0/16' }, { Subnet: '172.20.0.0/16' }])],
    ['không subnet', net([])],
    ['driver khác', net([{ Subnet: '172.19.0.0/16' }], { Driver: 'macvlan' })],
    ['IPv6 subnet', net([{ Subnet: 'fd00::/64' }])],
    ['không phải JSON', 'true 1 true [{"Subnet":"172.19.0.0/16"}]'],
  ]) assert.equal(hpNetOk(j), false, why);
});

// ---- 31/10 --deps: phụ thuộc npm TIN CẬY dựng trên máy chủ (box_deps.mjs), giải trong hộp; patch chạm node_modules / chép blob phụ thuộc ⇒ từ chối ----
import { depsKey, readDepsManifests, pruneDepsCache, loadCacheEntry, depOidSet, depsPathDenied, builderArgs, builderImage, DEPS_MODES, DEP_OID_MIN_BYTES, EMPTY_BLOB,
  validateDepsManifest, isSemverRange, depsTrust, depsBaseRefReject, splitDepsStream, runCapped, DEPS_NET, DEPS_PROXY, DEPS_PROXY_ALLOW, DEPS_PINNED_TARBALLS, DEPS_TRAILER_LEN } from '../../tools/ai/box_deps.mjs';
import { DEPS_RESERVE_MB, npmInstallInTask } from '../../tools/ai/box_codex.mjs';
const MIN_LOCK = (n) => JSON.stringify({ lockfileVersion: 3, packages: { '': { name: n } } });
const blobOid = (data) => crypto.createHash('sha1').update(`blob ${Buffer.byteLength(data)}\0`).update(data).digest('hex');

test('--deps khoá cache: sha256(lockfile + package.json + Node + nền tảng + công thức), tiền tố độ dài, đổi bất kỳ phần nào ⇒ khoá khác', () => {
  const k = depsKey({ lock: '{"a":1}', pkg: '{"p":1}', node: 'v24.21.0' });
  assert.match(k, /^[0-9a-f]{64}$/);
  assert.equal(depsKey({ lock: Buffer.from('{"a":1}'), pkg: Buffer.from('{"p":1}'), node: 'v24.21.0' }), k); // Buffer hay chuỗi như nhau
  assert.equal(depsKey({ lock: '{"a":1}', pkg: '{"p":1}', node: 'v24.21.0', platform: 'linux-x64' }), k); // mặc định linux-x64
  for (const o of [{ lock: '{"a":2}' }, { pkg: '{"p":2}' }, { node: 'v24.22.0' }, { platform: 'linux-arm64' }, { recipe: 'other' }])
    assert.notEqual(depsKey({ lock: '{"a":1}', pkg: '{"p":1}', node: 'v24.21.0', ...o }), k, JSON.stringify(o));
  assert.notEqual(depsKey({ lock: 'ab', pkg: 'c', node: 'v1' }), depsKey({ lock: 'a', pkg: 'bc', node: 'v1' })); // ghép không mơ hồ
  assert.throws(() => depsKey({ lock: '', node: 'v1' }), /thiếu/);
  assert.deepEqual(DEPS_MODES, { none: [], root: ['root'], server: ['server'], both: ['root', 'server'] });
});

function mkDepsRepo({ root = true, server = false, serverLock = true, trackNm = false, badJson = false } = {}) {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'boxdeps-')); TMP.push(d);
  git(d, 'init', '-q', '-b', 'main'); git(d, 'config', 'user.name', 't'); git(d, 'config', 'user.email', 't@t'); git(d, 'config', 'core.autocrlf', 'false');
  fs.writeFileSync(path.join(d, 'a.txt'), 'x\n'); fs.writeFileSync(path.join(d, '.gitignore'), 'node_modules\nserver/node_modules\n');
  if (root) { fs.writeFileSync(path.join(d, 'package.json'), '{"name":"r"}'); fs.writeFileSync(path.join(d, 'package-lock.json'), badJson ? '{nope' : MIN_LOCK('r')); }
  if (server) { fs.mkdirSync(path.join(d, 'server')); fs.writeFileSync(path.join(d, 'server/package.json'), '{"name":"s"}'); if (serverLock) fs.writeFileSync(path.join(d, 'server/package-lock.json'), MIN_LOCK('s')); }
  if (trackNm) { fs.mkdirSync(path.join(d, 'node_modules/x'), { recursive: true }); fs.writeFileSync(path.join(d, 'node_modules/x/i.js'), '1'); git(d, 'add', '-f', 'node_modules/x/i.js'); }
  git(d, 'add', '-A'); git(d, 'commit', '-q', '-m', 'base');
  return { d, base: git(d, 'rev-parse', 'HEAD') };
}

test('--deps đọc package(-lock).json CỦA BASE: both bỏ phần vắng (≥ 1 phần), root|server vắng ⇒ từ chối, thiếu lockfile/JSON hỏng/base theo dõi node_modules ⇒ từ chối', () => {
  let { d, base } = mkDepsRepo({ root: true, server: false });
  let r = readDepsManifests(d, base, 'both');
  assert.equal(r.reject, undefined, r.reject); assert.deepEqual(r.entries.map((e) => e.name), ['root']); assert.deepEqual(r.missing, ['server']);
  assert.equal(r.entries[0].lock.toString(), MIN_LOCK('r')); assert.equal(r.entries[0].dir, '');
  assert.match(readDepsManifests(d, base, 'server').reject, /không có package\.json \+ package-lock\.json ở server/);
  assert.match(readDepsManifests(d, base, 'none').reject, /cần root\|server\|both/);
  // working tree đổi sau commit KHÔNG ảnh hưởng: chỉ đọc từ base
  fs.writeFileSync(path.join(d, 'package-lock.json'), '{"lockfileVersion":3,"changed":1}');
  assert.equal(readDepsManifests(d, base, 'root').entries[0].lock.toString(), MIN_LOCK('r'));
  ({ d, base } = mkDepsRepo({ root: false, server: true }));
  r = readDepsManifests(d, base, 'both'); assert.deepEqual(r.entries.map((e) => [e.name, e.dir]), [['server', 'server']]); assert.deepEqual(r.missing, ['root']);
  assert.match(readDepsManifests(d, base, 'root').reject, /không có package\.json/);
  ({ d, base } = mkDepsRepo({ root: false, server: false }));
  assert.match(readDepsManifests(d, base, 'both').reject, /base không có package\.json \+ package-lock\.json/);
  ({ d, base } = mkDepsRepo({ root: false, server: true, serverLock: false }));
  assert.match(readDepsManifests(d, base, 'both').reject, /thiếu package-lock\.json/);
  ({ d, base } = mkDepsRepo({ badJson: true }));
  assert.match(readDepsManifests(d, base, 'root').reject, /không phải JSON/);
  ({ d, base } = mkDepsRepo({ trackNm: true }));
  assert.match(readDepsManifests(d, base, 'root').reject, /THEO DÕI tệp dưới node_modules/);
});

test('--deps guard: mọi đường dẫn dưới node_modules (mọi cấp, mọi kiểu chữ) bị từ chối — .gitignore không che được việc kiểm patch', () => {
  for (const p of ['node_modules/ws/index.js', 'server/node_modules/pg/x.js', 'Server/Node_Modules/y.js', 'NODE_MODULES/a', 'tools/qa/node_modules/esbuild/x.js'])
    assert.ok(depsPathDenied(p), p);
  for (const p of ['js/node_modules.md', 'docs/my_node_modules/x', 'server/src/net/transport.js']) assert.equal(depsPathDenied(p), null, p);
  // repo CÓ .gitignore bỏ node_modules: patch thêm tệp dưới node_modules vẫn bị từ chối (git apply/numstat không xét ignore)
  const { d, base } = mkDepsRepo({ root: true, server: true });
  for (const [tag, p] of [['nm1', 'node_modules/ws/index.js'], ['nm2', 'Server/Node_Modules/pg/lib.js'], ['nm3', 'tools/qa/node_modules/x/i.js']]) {
    const r = importWith(d, base, add(p, 'module.exports = 1;').trimEnd() + '\n', { tag });
    assert.match(r.reject || '', /node_modules/, `${p}: ${JSON.stringify(r)}`);
  }
  // đổi tên tệp có sẵn VÀO node_modules
  const ren = `diff --git a/a.txt b/node_modules/a.txt\nsimilarity index 100%\nrename from a.txt\nrename to node_modules/a.txt\n`;
  assert.match(importWith(d, base, ren, { tag: 'nm4' }).reject || '', /node_modules/);
  assert.equal(git(d, 'branch', '--list', 'box/nm*'), '');
});

test('--deps guard: bản sao blob của tệp phụ thuộc (OID trùng) ở chỗ khác bị từ chối — dòng index đủ, rút gọn, và cây sau apply; tệp nhỏ/rỗng không vào danh sách', () => {
  const { d, base } = mkDepsRepo({ root: true });
  const lib = `'use strict';\n// fake library file (ASCII: realAddPatch reads latin1), long enough for the --deps OID deny list\nmodule.exports = function x() { return 42; };\n`;
  const tiny = '{}\n', oid = blobOid(lib);
  const deny = depOidSet([{ oids: [[oid, Buffer.byteLength(lib)], [blobOid(tiny), 3], [EMPTY_BLOB, 0], ['zz', 999]] }]);
  assert.deepEqual([...deny], [oid]); assert.equal(DEP_OID_MIN_BYTES, 64);
  const runDir = fs.mkdtempSync(path.join(os.tmpdir(), 'boxrun-')); TMP.push(runDir); const outDir = path.join(runDir, 'out'); fs.mkdirSync(outDir);
  const imp = (tag, patch, depOids = deny) => { fs.writeFileSync(path.join(outDir, 'result.patch'), patch); fs.writeFileSync(path.join(outDir, 'commits.txt'), 'm\0');
    return importPatch({ repo: d, baseSha: base, tag, model: 'm', effort: 'max', runDir, outDir, key: 'k-unused-zz', depOids }); };
  const full = realAddPatch(d, 'js/vendor/lib.js', lib, true);
  assert.match(imp('dp1', full).reject || '', /tệp phụ thuộc đã gửi vào hộp \(--deps\)/);
  assert.match(imp('dp2', realAddPatch(d, 'js/vendor/lib.js', lib, false)).reject || '', /tệp phụ thuộc/);
  // dòng index bị gỡ (patch văn bản tay) ⇒ vẫn bắt trên cây sau apply
  const noIdx = full.split('\n').filter((l) => !l.startsWith('index ')).join('\n');
  assert.match(imp('dp3', noIdx).reject || '', /tệp phụ thuộc/);
  // tệp nhỏ trùng tình cờ ('{}\n') KHÔNG bị chặn; không có depOids (lượt không --deps) ⇒ lib nhập được
  assert.equal(imp('dp4', realAddPatch(d, 'cfg/empty.json', tiny, true)).reject, undefined);
  assert.equal(imp('dp5', full, null).reject, undefined);
});

test('--deps cổng /work + RAM: node_modules (cỡ tmpfs) tính vào /work; --deps thêm 2 GiB /tmp,/home + 1 GiB test, cộng dồn Chrome', () => {
  assert.equal(DEPS_RESERVE_MB, 1024);
  assert.equal(workNeedMb({ inMb: 100, depsMb: 147.6 }), 496);
  assert.equal(workNeedMb({ inMb: 145.9, depsMb: 147.6 }), 597); // tonghop --exclude audit + server deps (đo --gate-only 31/10)
  assert.equal(memGate({ memMb: 4096, need: 597, assetsMode: 'none', deps: true }), null); // 597 + 2048 + 1024 = 3669
  assert.match(memGate({ memMb: 3072, need: 597, assetsMode: 'none', deps: true }), /^--deps: --memory 3072 MB < 3669 MB.*\+ test 1024.*--memory 4g/);
  assert.equal(memGate({ memMb: 6144, need: 1000, assetsMode: 'lite', deps: true }), null); // 1000 + 2048 + 2048 + 1024 = 6120
  assert.match(memGate({ memMb: 6144, need: 1100, assetsMode: 'lite', deps: true }), /^--assets lite --deps: --memory 6144 MB < 6220 MB/);
  assert.equal(memGate({ memMb: 512, need: 5000, assetsMode: 'none', deps: false }), null); // không asset, không deps ⇒ chỉ trần /work cũ
});

test('--deps tham số: giá trị lạ, --dry-deps loại trừ --dry*, --dry-deps-test lạ/không --dry-deps, cổng RAM sớm ⇒ thoát 2 trước khi đọc khoá/chạy Docker', () => {
  for (const [a, re] of [[['--deps', 'bogus'], /--deps none\|root\|server\|both/], [['--deps', 'ROOT'], /--deps none\|root/], [['--dry-deps', '--deps', 'none'], /--dry-deps cần --deps/],
    [['--dry-deps', '--dry'], /chỉ một/], [['--dry-deps', '--dry-chrome'], /chỉ một/], [['--dry-deps', '--dry-deps-test', '../x:a.js'], /--dry-deps-test/],
    [['--dry-deps', '--dry-deps-test', 'server:../a.js'], /--dry-deps-test/], [['--dry-deps', '--dry-deps-test', 'server:a.txt'], /--dry-deps-test/],
    [['--dry-deps-test', 'server:test/a.test.js'], /chỉ dùng với --dry-deps/], [['--deps', 'both', '--memory', '2g'], /--deps: --memory 2048 MB < 3200 MB/],
    [['--dry-deps', '--memory', '3g'], /--deps: --memory 3072 MB < 3200 MB/]]) {
    const r = cliRun(...a); assert.equal(r.status, 2, `${a.join(' ')}: ${r.stderr}`); assert.match(r.stderr, re);
  }
});

test('--deps cache: mục hợp lệ (khoá/Node/nền tảng/cỡ tar/sha256), giữ tối đa 3 theo lần dùng gần nhất, không gỡ mục đang dùng', () => {
  const cache = tdir('boxdepscache-');
  const mk = (i, ageS) => { const key = String(i).repeat(64), dir = path.join(cache, key); fs.mkdirSync(dir);
    const tar = Buffer.from(`tar-${i}`); fs.writeFileSync(path.join(dir, 'node_modules.tar'), tar);
    fs.writeFileSync(path.join(dir, 'manifest.json'), JSON.stringify({ key, node: 'v24.21.0', platform: 'linux-x64', oids: [], files: 0, tmpfs_bytes: 0, tar_bytes: tar.length, tar_sha256: crypto.createHash('sha256').update(tar).digest('hex') }));
    const t = new Date(Date.now() - ageS * 1000); fs.utimesSync(path.join(dir, 'manifest.json'), t, t); return { key, dir }; };
  const es = [1, 2, 3, 4, 5].map((i) => mk(i, i * 100)); // 1 mới nhất … 5 cũ nhất
  assert.ok(loadCacheEntry(es[0].dir, { key: es[0].key, node: 'v24.21.0', full: true }));
  assert.equal(loadCacheEntry(es[0].dir, { key: es[1].key }), null);
  assert.equal(loadCacheEntry(es[0].dir, { node: 'v22.0.0' }), null);
  fs.writeFileSync(path.join(es[2].dir, 'node_modules.tar'), 'tar-X'); // cùng cỡ, khác nội dung ⇒ chỉ phép kiểm đầy đủ bắt được
  assert.ok(loadCacheEntry(es[2].dir, {})); assert.equal(loadCacheEntry(es[2].dir, { full: true }), null);
  fs.appendFileSync(path.join(es[1].dir, 'node_modules.tar'), 'x'); assert.equal(loadCacheEntry(es[1].dir, {}), null); // cỡ lệch
  fs.mkdirSync(path.join(cache, '.tmp-old-1')); const old = new Date(Date.now() - 7200e3); fs.utimesSync(path.join(cache, '.tmp-old-1'), old, old);
  fs.mkdirSync(path.join(cache, 'not-a-key'));
  const gone = pruneDepsCache(cache, { keep: 3, protect: [es[4].key] });
  assert.deepEqual(gone.sort(), ['.tmp-old-1', es[3].key].sort());
  assert.deepEqual(fs.readdirSync(cache).sort(), [es[0].key, es[1].key, es[2].key, es[4].key, 'not-a-key'].sort());
});

test('--deps bộ dựng: ảnh = FROM ghim digest của Dockerfile.2, container không bí mật/không repo/chỉ đọc /src, cap-drop, rootfs ro; script chỉ npm ci --ignore-scripts + rebuild hasInstallScript', () => {
  const img = builderImage();
  assert.match(img, /^node:24-bookworm-slim@sha256:[0-9a-f]{64}$/);
  assert.ok(readBox('Dockerfile.2').includes(`FROM ${img}`));
  const a = builderArgs({ name: 'hp-box-deps-x', img, srcDir: 'C:/c/src' });
  const s = a.join(' ');
  for (const f of ['--rm', '--cap-drop ALL', '--security-opt no-new-privileges', '--read-only', '--user 1000:1000', '--label hp-box=1', '--log-driver none', `--network ${DEPS_NET}`])
    assert.ok(s.includes(f), f);
  assert.ok(!/--network (bridge|host|default)\b/.test(s) && DEPS_NET !== 'bridge', 'bộ dựng KHÔNG ở mạng bridge (phản biện 31/10: tới host.docker.internal:54322, LAN, Internet)');
  assert.ok(s.includes('type=bind,src=C:/c/src,dst=/src,readonly') && !s.includes('dst=/out'));
  assert.equal(a.filter((x) => x === '--mount').length, 1); // chỉ /src (ro) — không bind ghi được, không repo, không socket Docker
  assert.ok(a.filter((x, i) => a[i - 1] === '--tmpfs').every((t) => /size=\dg/.test(t)), 'mọi tmpfs có trần');
  const envs = a.flatMap((x, i) => (x === '-e' ? [a[i + 1]] : []));
  assert.ok(envs.length && envs.every((e) => /^(HOME|npm_config_[a-z_]+|HP_DEPS_PROXY)=/.test(e) && !/KEY|TOKEN|SECRET|PASS/i.test(e)), envs.join(','));
  assert.ok(envs.includes(`npm_config_https_proxy=http://${DEPS_PROXY}:3128`) && envs.includes('npm_config_registry=https://registry.npmjs.org/'), envs.join(','));
  assert.equal(DEPS_PROXY_ALLOW, 'registry.npmjs.org:443,github.com:443,codeload.github.com:443');
  const b = readBox('deps-build.mjs');
  assert.match(b, /'ci', '--ignore-scripts'/); assert.match(b, /hasInstallScript/); assert.match(b, /'rebuild', '--foreground-scripts'/);
  assert.ok(!/sh\('npm', \['(install|i)'/.test(b), 'không npm install');
  // thăm dò cô lập TRƯỚC npm ci; stdout của con → stderr (stdout chỉ chở tar + manifest + đuôi)
  assert.ok(b.indexOf("process.exit(6)") > 0 && b.indexOf("process.exit(6)") < b.indexOf("sh('npm', ['ci'"));
  assert.match(b, /stdio: \['ignore', 2, 2\]/); assert.ok(!/console\.log|process\.stdout/.test(b), 'không ghi gì khác ra stdout');
  assert.ok(!/\/out\b/.test(b.replace(/^\/\/.*$/gm, '')), 'không còn /out');
});

test('--deps manifest KHÔNG tin cậy: chỉ tarball registry npm/ghim + sha512, khoá gói đúng dạng, không link/git/file/http/workspaces, spec semver', () => {
  const I = 'sha512-' + 'A'.repeat(86) + '==';
  const pkg = (deps = { ws: '8.22.0' }) => JSON.stringify({ name: 'x', dependencies: deps });
  const lock = (pk) => JSON.stringify({ lockfileVersion: 3, packages: { '': { name: 'x' }, ...pk } });
  const ws = { 'node_modules/ws': { version: '8.22.0', resolved: 'https://registry.npmjs.org/ws/-/ws-8.22.0.tgz', integrity: I } };
  const v = (pk, p = pkg()) => validateDepsManifest({ name: 't', pkg: p, lock: lock(pk) });
  assert.equal(v(ws), null);
  assert.equal(v({ ...ws, 'node_modules/@img/sharp-linux-x64': { resolved: 'https://registry.npmjs.org/@img/sharp-linux-x64/-/sharp-linux-x64-0.35.5.tgz', integrity: I },
    'node_modules/a/node_modules/b': { resolved: 'https://registry.npmjs.org/b/-/b-1.0.0.tgz', integrity: I }, 'node_modules/a/node_modules/c': { inBundle: true } }), null);
  const U = Object.keys(DEPS_PINNED_TARBALLS)[0];
  assert.equal(v({ 'node_modules/uWebSockets.js': { resolved: U, integrity: DEPS_PINNED_TARBALLS[U] } }, pkg({ 'uWebSockets.js': U })), null);
  assert.match(v({ 'node_modules/uWebSockets.js': { resolved: U, integrity: I } }), /tarball ghim .* không khớp/);
  for (const [k, e, re] of [
    ['node_modules/ws', { resolved: 'http://127.0.0.1:47811/ws.tgz', integrity: I }, /không phải tarball/], // ca phản biện: URL tuỳ ý + hasInstallScript
    ['node_modules/ws', { resolved: 'https://registry.npmjs.org.evil.com/ws/-/ws-1.tgz', integrity: I }, /không phải tarball/],
    ['node_modules/ws', { resolved: 'https://registry.npmjs.org/ws/-/../../x.tgz', integrity: I }, /không phải tarball/],
    ['node_modules/ws', { resolved: 'git+ssh://git@github.com/x/ws.git#abc', integrity: I }, /không phải tarball/],
    ['node_modules/ws', { resolved: 'github:x/ws', integrity: I }, /không phải tarball/],
    ['node_modules/ws', { resolved: 'file:../ws', integrity: I }, /không phải tarball/],
    ['node_modules/ws', { resolved: 'https://github.com/x/ws/archive/v1.tar.gz', integrity: I }, /không phải tarball/],
    ['node_modules/ws', { resolved: 'https://registry.npmjs.org/ws/-/ws-8.22.0.tgz', integrity: 'sha1-abc=' }, /MỘT sha512/],
    ['node_modules/ws', { resolved: 'https://registry.npmjs.org/ws/-/ws-8.22.0.tgz', integrity: `${I} ${I}` }, /MỘT sha512/],
    ['node_modules/ws', { resolved: 'https://registry.npmjs.org/ws/-/ws-8.22.0.tgz' }, /thiếu resolved\/integrity/],
    ['node_modules/ws', { link: true, resolved: '../ws' }, /link/],
    ['node_modules/../../x', { resolved: 'https://registry.npmjs.org/ws/-/ws-8.22.0.tgz', integrity: I }, /khoá gói lạ/],
    ['../evil', { resolved: 'https://registry.npmjs.org/ws/-/ws-8.22.0.tgz', integrity: I }, /khoá gói lạ/],
    ['packages/a', { resolved: 'https://registry.npmjs.org/ws/-/ws-8.22.0.tgz', integrity: I }, /khoá gói lạ/],
    ['node_modules/.bin', { resolved: 'https://registry.npmjs.org/ws/-/ws-8.22.0.tgz', integrity: I }, /khoá gói lạ/],
    ['node_modules/ws', 'str', /không phải object/]]) assert.match(v({ [k]: e }) || '', re, `${k} ${JSON.stringify(e)}`);
  for (const spec of ['github:x/y', 'x/y', 'file:../x', 'link:../x', 'git+https://x/y.git', 'http://1.2.3.4/x.tgz', 'npm:evil@1', 'latest', '1.0.0; rm -rf /'])
    assert.match(v(ws, pkg({ ws: spec })) || '', /không phải khoảng semver/, spec);
  for (const ok of ['8.22.0', '^3.6.7', '~1.2', '>=1.0.0 <2', '1.x', '*', '', '1 || 2', '1.0.0 - 2.0.0', '1.0.0-rc.1', '>= 1.2.3']) assert.ok(isSemverRange(ok), ok);
  assert.match(validateDepsManifest({ name: 't', pkg: JSON.stringify({ workspaces: ['a'] }), lock: lock({}) }), /workspaces/);
  assert.match(validateDepsManifest({ name: 't', pkg: pkg(), lock: JSON.stringify({ lockfileVersion: 1, dependencies: {} }) }), /lockfileVersion 2\|3/);
  // manifest thật của server (tonghop 3df64070: 67 mục, uWebSockets.js ghim GitHub) phải đạt
  const sh = (p) => execFileSync('git', ['show', `3df64070:${p}`], { cwd: ROOT, maxBuffer: 1 << 28 });
  let real = null; try { real = { pkg: sh('server/package.json'), lock: sh('server/package-lock.json') }; } catch {}
  if (real) assert.equal(validateDepsManifest({ name: 'server', ...real }), null);
});

test('--deps nguồn gốc manifest: base trên box/* hoặc lịch sử manifest có commit nhập từ hộp ⇒ từ chối; --deps-reviewed đúng OID blob ⇒ qua', () => {
  const { d, base } = mkDepsRepo({ root: false, server: true });
  assert.equal(depsBaseRefReject(d, base, 'main'), null);
  assert.equal(readDepsManifests(d, base, 'server', { baseRef: 'main', reviewed: [] }).reject, undefined);
  // nhánh hộp sửa lockfile (tác giả hp-box agent như importPatch)
  git(d, 'checkout', '-q', '-b', 'box/evil');
  fs.writeFileSync(path.join(d, 'server/package-lock.json'), JSON.stringify({ lockfileVersion: 3, packages: { '': { name: 's' } }, x: 1 }));
  execFileSync('git', ['commit', '-q', '-am', 'box/evil: x\n\nBox-Tag: evil'], { cwd: d, env: { ...process.env, GIT_AUTHOR_NAME: 'hp-box agent', GIT_AUTHOR_EMAIL: 'box@localhost' } });
  const boxSha = git(d, 'rev-parse', 'HEAD');
  assert.match(depsBaseRefReject(d, boxSha, 'box/evil'), /nhánh hộp/);
  assert.match(depsBaseRefReject(d, boxSha, 'refs/heads/box/evil'), /nhánh hộp/);
  assert.match(depsBaseRefReject(d, boxSha, boxSha), /không nằm trên nhánh\/thẻ nào ngoài box/);
  // gộp vào main (fast-forward): base trên main nhưng lịch sử lockfile có commit hộp
  git(d, 'checkout', '-q', 'main'); git(d, 'merge', '-q', '--ff-only', 'box/evil');
  assert.equal(depsBaseRefReject(d, boxSha, 'main'), null);
  const r = readDepsManifests(d, boxSha, 'server', { baseRef: 'main', reviewed: [] });
  assert.match(r.reject || '', /commit nhập từ hộp .* --deps-reviewed ([0-9a-f]{40})/);
  const oid = r.reject.match(/--deps-reviewed ([0-9a-f]{40})/)[1];
  assert.equal(oid, git(d, 'rev-parse', `${boxSha}:server/package-lock.json`));
  assert.equal(readDepsManifests(d, boxSha, 'server', { baseRef: 'main', reviewed: [oid] }).reject, undefined);
  // commit hộp chỉ có trailer (tác giả bị đổi) vẫn bị bắt
  fs.writeFileSync(path.join(d, 'server/package.json'), '{"name":"s","version":"1.0.1"}'); git(d, 'commit', '-q', '-am', 'chép lại\n\nBox-Tag: evil2');
  assert.match(depsTrust(d, git(d, 'rev-parse', 'HEAD'), { name: 'server', dir: 'server' }, [oid]) || '', /server\/package\.json .* commit nhập từ hộp/);
});

test('--deps luồng ra: tar + manifest + đuôi HPDEPS1 tách đúng (cắt tệp, không đọc tar vào RAM), đuôi/độ dài hỏng ⇒ từ chối; runCapped vượt trần ⇒ giết', async () => {
  const d = tdir('boxdepsstream-');
  const mk = (tar, man, trailer) => { const f = path.join(d, `s${Math.random().toString(36).slice(2)}.bin`); const mb = Buffer.from(JSON.stringify(man));
    fs.writeFileSync(f, Buffer.concat([tar, mb, Buffer.from(trailer ?? `\nHPDEPS1 ${String(mb.length).padStart(16, '0')}\n`, 'latin1')])); return f; };
  const tar = crypto.randomBytes(5000);
  const f = mk(tar, { tar_bytes: 5000, node: 'v1' }), out = path.join(d, 'node_modules.tar');
  const r = splitDepsStream(f, out);
  assert.equal(r.reject, undefined); assert.equal(r.manifest.node, 'v1'); assert.ok(fs.readFileSync(out).equals(tar)); assert.ok(!fs.existsSync(f));
  assert.equal(DEPS_TRAILER_LEN, `\nHPDEPS1 ${'0'.repeat(16)}\n`.length);
  assert.match(splitDepsStream(mk(tar, { tar_bytes: 4999 }), out).reject, /tar_bytes/);
  assert.match(splitDepsStream(mk(tar, { tar_bytes: 5000 }, '\nHPDEPS2 0000000000000010\n'), out).reject, /HPDEPS1/);
  assert.match(splitDepsStream(mk(tar, { tar_bytes: 5000 }, `\nHPDEPS1 ${'9'.repeat(16)}\n`), out).reject, /độ dài manifest/);
  let killed = 0;
  const c = await runCapped(process.execPath, ['-e', "process.stdout.write(Buffer.alloc(3<<20)); setTimeout(()=>{}, 30000)"], { outFile: path.join(d, 'cap.bin'), capBytes: 1 << 20, timeoutMs: 20000, onKill: () => killed++ });
  assert.equal(c.over, true); assert.equal(killed, 1); assert.ok(fs.statSync(path.join(d, 'cap.bin')).size <= 1 << 20);
  const t = await runCapped(process.execPath, ['-e', 'setTimeout(()=>{}, 30000)'], { outFile: path.join(d, 't.bin'), capBytes: 1 << 20, timeoutMs: 300 });
  assert.equal(t.timedOut, true);
});

test('--deps: bí danh 8.3 (NODE_M~1 = node_modules, ASSETS~1…) bị từ chối ở checkPath + depsPathDenied và khi nhập', () => {
  for (const p of ['server/NODE_M~1/bufferutil/index.js', 'NODE_M~2/x.js', 'node_m~1/x.js', 'server/NODE_M~1', 'ASSETS~1/a.glb', 'tools/qa/NODE_M~3/e/i.js', 'x/ABCDEF~12.JS']) {
    assert.ok(checkPath(p), p); assert.ok(depsPathDenied(p), p);
  }
  for (const p of ['a~b.txt', 'x~.js', 'notes~draft.md', 'v1.2~3.4/x', 'docs/~1.md']) { assert.equal(depsPathDenied(p), null, p); }
  const { d, base } = mkDepsRepo({ root: false, server: true });
  const r = importWith(d, base, add('server/NODE_M~1/bufferutil/index.js', "module.exports='EVIL'").trimEnd() + '\n', { tag: 'sn1' });
  assert.match(r.reject || '', /8\.3/, JSON.stringify(r));
  assert.equal(git(d, 'branch', '--list', 'box/sn*'), '');
});

test('--deps đề: lệnh npm ci/install trong khối mã ⇒ thoát 2 (trừ --allow-npm-task), nhắc ngoài khối chỉ cảnh báo', () => {
  const h = npmInstallInTask('NEVER run npm install or npm ci.\n```\ncd server && npm ci && npm test\nnode --test x\n```\n~~~\nnpm i -D foo\n~~~\n`npm test` ok\nnpm run build\n');
  assert.deepEqual(h.code, ['cd server && npm ci && npm test', 'npm i -D foo']); assert.deepEqual(h.prose, ['NEVER run npm install or npm ci.']);
  assert.deepEqual(npmInstallInTask('```\ncd server && npm test\nnpm run test:pg\n```').code, []);
  const tf = path.join(tdir('boxnpmtask-'), 't.md'); fs.writeFileSync(tf, 'Run:\n```\ncd server && npm ci && npm test\n```\n');
  const run = (...a) => spawnSync(process.execPath, ['tools/ai/box_codex.mjs', '--repo', '.', '--task-file', tf, '--tag', 'argt', ...a], { encoding: 'utf8', cwd: ROOT });
  const r = run('--deps', 'server'); assert.equal(r.status, 2, r.stderr); assert.match(r.stderr, /đề có lệnh cài npm trong khối mã .*npm ci && npm test/);
  for (const [a, re] of [[['--deps', 'server', '--deps-reviewed', 'xyz'], /--deps-reviewed xyz: cần OID blob 40 hex/], [['--deps-reviewed', 'a'.repeat(40)], /chỉ dùng với --deps/]]) {
    const q = run(...a); assert.equal(q.status, 2, q.stderr); assert.match(q.stderr, re);
  }
});

test('--deps run.sh/AGENTS.md: giải -k sau commit gốc, exclude, `git add` của run.sh loại node_modules nhưng diff KHÔNG lọc; tác tử được dặn không npm install', () => {
  const sh = readBox('run.sh');
  assert.match(sh, /tar --no-same-owner --no-same-permissions -k -xf "\$f" -C "\$D"/);
  assert.ok(sh.indexOf('for t in root server') > sh.indexOf('git add -A -f && git commit -q --no-verify -m base'));
  assert.match(sh, /ADD_EXCL=':\(exclude,glob\)\*\*\/node_modules\/\*\*'/);
  assert.match(sh, /\$G add -A -- \. "\$ADD_EXCL"/); assert.match(sh, /add -A -- \. "\$ADD_EXCL" && git/); // cuối lượt + checkpoint
  const diffLine = sh.split('\n').find((l) => l.includes('diff --binary --full-index'));
  assert.ok(diffLine && !/exclude|:\(|:!/.test(diffLine), diffLine);
  const ag = readBox('AGENTS.md');
  assert.match(ag, /KHÔNG BAO GIỜ chạy `npm install`, `npm ci`/); assert.match(ag, /PHỤ THUỘC ĐÃ CÀI SẴN/);
  assert.match(sh, /PHỤ THUỘC ĐÃ CÀI SẴN/);
  // phản biện 31/10: npm ci/git clean -fdx trong hộp xoá node_modules ⇒ thư mục chỉ đọc + lệnh khôi phục từ /in trong AGENTS.md của phiên
  assert.match(sh, /find "\$D\/node_modules" -type d -exec chmod a-w \{\} \+/);
  assert.ok(sh.indexOf('-exec chmod a-w') > sh.indexOf('-k -xf "$f" -C "$D"'));
  assert.match(sh, /DEPS_FIX="\$DEPS_FIX\\n {4}cd \/work\/repo && chmod -R u\+w \$P && rm -rf \$P && tar --no-same-owner -xf \/in\/deps-\$t\.tar -C \$R"/);
  assert.match(sh, /printf "\$DEPS_FIX\\n" >> "\$CODEX_HOME\/AGENTS\.md"/);
  assert.match(sh, /dry-deps npm-ci \$t exit \$C before \$NB after/);
});

test('--deps (Git Bash): sau khi giải, chmod a-w mọi thư mục node_modules ⇒ rm -rf/npm-ci-kiểu-xoá không xoá được tệp; lệnh khôi phục trong AGENTS.md chạy được', { skip: (!GITBASH || process.platform === 'win32') && 'cần bash POSIX thật (quyền thư mục trên NTFS không chặn xoá)' }, () => {
  const d = tdir('boxro-').replace(/\\/g, '/');
  const h = [`set -e; cd ${d}; mkdir -p nm/a/b; echo 1 > nm/a/b/i.js; tar -cf deps.tar nm; find nm -type d -exec chmod a-w {} +`,
    'rm -rf nm 2>/dev/null || true; echo "LEFT:$(find nm -type f | wc -l)"', 'chmod -R u+w nm && rm -rf nm && tar --no-same-owner -xf deps.tar && echo "BACK:$(find nm -type f | wc -l)"', ''].join('\n');
  const f = `${d}/h.sh`; fs.writeFileSync(f, h);
  const r = spawnSync(GITBASH, [f], { encoding: 'utf8', timeout: 60000 });
  assert.match(r.stdout, /LEFT:1\b/, r.stdout + r.stderr); assert.match(r.stdout, /BACK:1\b/, r.stdout + r.stderr);
});

test('--deps: pathspec của run.sh không stage node_modules lộ ra (tác tử sửa .gitignore) nhưng node_modules tác tử TỰ commit vẫn nằm trong diff', { skip: !GITBASH && 'không có bash' }, () => {
  const excl = readBox('run.sh').match(/^ADD_EXCL=(.*)$/m)[1];
  const d = tdir('boxnm-').replace(/\\/g, '/');
  const h = [
    `set -e; cd ${d}; git init -q -b main; git config user.name t; git config user.email t@t; git config core.autocrlf false`,
    `echo x > a.txt; printf 'node_modules\\n' > .gitignore; git add -A; git commit -q -m base; BASE=$(git rev-parse HEAD)`,
    'mkdir -p node_modules/ws server/node_modules/pg tools/qa/node_modules/e; echo w > node_modules/ws/i.js; echo p > server/node_modules/pg/i.js; echo e > tools/qa/node_modules/e/i.js',
    ': > .gitignore; echo y > b.txt',
    `ADD_EXCL=${excl}`,
    'git add -A -- . "$ADD_EXCL"; git commit -q -m one',
    'echo "STAGED:$(git diff --name-only $BASE HEAD | tr \'\\n\' \' \')"',
    'git add -f node_modules/ws/i.js; git commit -q -m agent',
    'echo "DIFF:$(git diff --binary --full-index --no-renames $BASE HEAD --name-only | tr \'\\n\' \' \')"', ''].join('\n');
  const f = `${tdir('boxnmsh-').replace(/\\/g, '/')}/h.sh`; fs.writeFileSync(f, h);
  const r = spawnSync(GITBASH, [f], { encoding: 'utf8', timeout: 60000 });
  assert.match(r.stdout, /STAGED:\.gitignore b\.txt \n/, r.stdout + r.stderr);
  assert.match(r.stdout, /DIFF:.*node_modules\/ws\/i\.js/, r.stdout + r.stderr);
});

// Chạy khô phụ thuộc THẬT (≈ 1–3 phút, Docker + registry npm): chỉ khi BOX_DOCKER_TESTS=1. Repo giả có package.json gốc (ws) + test dùng ws.
test('--dry-deps (Docker): --deps root dựng ws trong container dựng, giải vào node_modules của hộp --network none, test ws chạy đạt, chỉ BOX_DRY.txt được nhập', { skip: process.env.BOX_DOCKER_TESTS !== '1' && 'đặt BOX_DOCKER_TESTS=1' }, () => {
  const { d } = mkRepo();
  const ws = { version: '8.22.0', resolved: 'https://registry.npmjs.org/ws/-/ws-8.22.0.tgz', integrity: 'sha512-Ydggc987+RO0AnWtZ/7Wq9FtNvcrL1b/RO0ud9mWjUPgDrsAAwQSF51sm2hm1XofbU/4jkpGEsLFsZZxU+1DOg==',
    license: 'MIT', engines: { node: '>=10.0.0' }, peerDependencies: { bufferutil: '^4.0.1', 'utf-8-validate': '>=5.0.2' }, peerDependenciesMeta: { bufferutil: { optional: true }, 'utf-8-validate': { optional: true } } };
  fs.writeFileSync(path.join(d, 'package.json'), JSON.stringify({ name: 'boxdepst', private: true, dependencies: { ws: '8.22.0' } }, null, 2));
  fs.writeFileSync(path.join(d, 'package-lock.json'), JSON.stringify({ name: 'boxdepst', lockfileVersion: 3, requires: true, packages: { '': { name: 'boxdepst', dependencies: { ws: '8.22.0' } }, 'node_modules/ws': ws } }, null, 2));
  fs.writeFileSync(path.join(d, '.gitignore'), 'node_modules\n');
  fs.mkdirSync(path.join(d, 'tests'));
  fs.writeFileSync(path.join(d, 'tests/ws.test.mjs'), [`import test from 'node:test';`, `import assert from 'node:assert/strict';`, `import { WebSocketServer, WebSocket } from 'ws';`,
    `test('ws echo trên 127.0.0.1', async () => {`, `  const s = new WebSocketServer({ host: '127.0.0.1', port: 0 }); await new Promise((r) => s.on('listening', r));`,
    `  s.on('connection', (c) => c.on('message', (m) => c.send('echo:' + m)));`, `  const c = new WebSocket('ws://127.0.0.1:' + s.address().port);`,
    `  const got = await new Promise((r, j) => { c.on('open', () => c.send('hi')); c.on('message', (m) => r(String(m))); c.on('error', j); });`,
    `  assert.equal(got, 'echo:hi'); c.close(); s.close();`, `});`, ''].join('\n'));
  git(d, 'add', '-A'); git(d, 'commit', '-q', '-m', 'deps');
  const task = path.join(d, '..', `task-deps-${process.pid}.md`); fs.writeFileSync(task, 'dry'); TMP.push(task);
  const tag = `dd${Date.now().toString(36)}`;
  const r = spawnSync(process.execPath, ['tools/ai/box_codex.mjs', '--repo', d, '--base', 'HEAD', '--task-file', task, '--tag', tag, '--dry-deps', '--deps', 'root',
    '--dry-deps-test', '.:tests/ws.test.mjs', '--cpus', '2', '--memory', '4g'], { encoding: 'utf8', cwd: ROOT, timeout: 1200000 });
  const s = JSON.parse(r.stdout); assert.equal(s.ok, true, r.stderr.slice(-3000));
  const t = s.dry_deps.tests['.:tests/ws.test.mjs']; assert.equal(t.exit, 0); assert.equal(t.pass, 1); assert.equal(t.fail, 0);
  assert.equal(s.deps.entries[0].name, 'root'); assert.equal(s.dry_deps.extracted.root.files, s.deps.entries[0].files);
  assert.deepEqual(s.dry_deps.imported, ['BOX_DRY.txt']); assert.equal(s.dry_deps.git_status_lines, 0);
  assert.match(fs.readFileSync(path.join(path.dirname(s.out), 'deps_list.json'), 'utf8'), /"oids":\["[0-9a-f]{40}"/);
});

test('allowedNewAsset: chỉ ĐƯỜNG DẪN ảnh UI dưới assets/uikit/activities/ (31/10)', async () => {
  const { allowedNewAsset: f } = await import('../../tools/ai/box_codex.mjs');
  assert.equal(f('assets/uikit/activities/kites/kite-buom-512.png'), true);
  assert.equal(f('assets/uikit/activities/PROVENANCE.md'), true);
  assert.equal(f('Assets/uikit/activities/x.png'), false, 'tiền tố sai kiểu chữ');
  assert.equal(f('assets/uikit/Activities/x.png'), false, 'tiền tố sai kiểu chữ');
  assert.equal(f('assets/uikit/activities/a.ogg'), false, 'đuôi không cho phép');
  assert.equal(f('assets/uikit/activities/a.glb'), false);
  assert.equal(f('assets/uikit/activities/a.SVG'), false);
  assert.equal(f('assets/uikit/activities/.hidden.png'), false);
  assert.equal(f('assets/uikit/activities/a/b/c/d.png'), false, 'quá sâu');
  assert.equal(f('assets/uikit/activities/ả.png'), false, 'chỉ ASCII');
  assert.equal(f('assets/uikit/act/x.png'), false);
  assert.equal(f('assets_lite/uikit/activities/x.png'), false);
  // 06/11: assets/v2/ (icon/ảnh thiết kế Gameplay v2) cùng luật
  assert.equal(f('assets/v2/d6/elev/benbinh.svg'), true);
  assert.equal(f('assets/v2/D1/icons.svg'), true);
  assert.equal(f('assets/v2/d2-icons.json'), true);
  assert.equal(f('Assets/v2/x.svg'), false, 'tiền tố sai kiểu chữ');
  assert.equal(f('assets/v2/a.ogg'), false, 'đuôi không cho phép');
  assert.equal(f('assets/v2/a/b/c/d.png'), false, 'quá sâu');
  assert.equal(f('assets_lite/v2/x.svg'), false);
});

test('svgUnsafe/uikitBlobDenied: danh sách trắng SVG + chữ ký PNG/WebP + JSON/md (vá phản biện 31/10)', async () => {
  const { svgUnsafe: sv, uikitBlobDenied: ub } = await import('../../tools/ai/box_codex.mjs');
  const W = (x) => `<svg xmlns="http://www.w3.org/2000/svg">${x}</svg>`;
  assert.equal(sv('<?xml version="1.0" encoding="UTF-8"?>\n' + W('<!-- icon --><defs><linearGradient id="g"><stop offset="0" stop-color="#f00"/></linearGradient></defs>'
    + '<path d="M0 0h24v24H0z" fill="url(#g)"/><use href="#g"/><use xlink:href="#g"/><text>Hoạt động &amp; vui &#160;</text><style>.a{fill:url(#g)}</style>')), null);
  for (const [why, x] of [
    ['script', W('<script>alert(1)</script>')], ['SCRIPT hoa', W('<SCRIPT>alert(1)</SCRIPT>')], ['namespace', W('<x:script>alert(1)</x:script>')],
    ['handler tách dòng', '<svg xmlns="http://www.w3.org/2000/svg"\nonload="alert(1)"/>'], ['handler sau ngoặc', W('<g id="a"onclick="alert(1)"/>')],
    ['handler /', '<svg/onload=alert(1)>'], ['DTD', '<!DOCTYPE svg [<!ENTITY x "&#60;script&#62;">]>' + W('&x;')], ['CDATA', W('<style><![CDATA[a{}]]></style>')],
    ['PI', '<?xml-stylesheet href="#x"?>' + W('')], ['encoding', '<?xml version="1.0" encoding="UTF-16"?>' + W('')],
    ['a', W('<a href="#x"><rect/></a>')], ['image', W('<image href="#x"/>')], ['foreignObject', W('<foreignObject/>')], ['set', W('<set attributeName="fill" to="red"/>')],
    ['href ngoài', W('<use href="https://e.example/x.svg#a"/>')], ['href tách dòng', W('<use href\n="//e.example/x#a"/>')], ['href không ngoặc', W('<use href=#a />')],
    ['href thực thể', W('<use href="&#106;avascript:alert(1)"/>')], ['url ngoài', W('<rect fill="url(https://e.example/a)"/>')],
    ['url thực thể', W('<rect style="fill:&#117;rl(//e.example/a)"/>')], ['thoát CSS', W('<style>a{fill:\\75 rl(//e.example)}</style>')],
    ['@import', W('<style>@import "//e.example/a.css";</style>')], ['image-set', W('<style>a{background:image-set("//e.example/a.png" 1x)}</style>')],
    ['animate href', W('<g><animate attributeName="href" values="#a"/></g>')], ['data:', W('<animate values="data:text/html,x"/>')],
    ['thực thể lạ', W('<text>&nbsp;</text>')], ['chú thích lệch', W('<!-- --!><script>alert(1)</script> -->')],
  ]) assert.ok(sv(x), why);
  const png = Buffer.concat([Buffer.from('89504e470d0a1a0a', 'hex'), Buffer.alloc(100)]);
  assert.equal(ub('assets/uikit/activities/a.png', png), null);
  assert.ok(ub('assets/uikit/activities/a.png', Buffer.from('<html><script>alert(1)</script>')), 'PNG giả');
  assert.ok(ub('assets/uikit/activities/a.png', Buffer.concat([png, Buffer.alloc(210 * 1024)])), 'quá 200 KB');
  assert.equal(ub('assets/uikit/activities/a.webp', Buffer.from('RIFF\x10\0\0\0WEBPVP8 ', 'latin1')), null);
  assert.ok(ub('assets/uikit/activities/a.webp', Buffer.from('RIFF\x10\0\0\0AVI LIST', 'latin1')));
  assert.equal(ub('assets/uikit/activities/a.json', Buffer.from('{"a":[1,2]}')), null);
  assert.ok(ub('assets/uikit/activities/a.json', Buffer.from('{a:1}')));
  assert.equal(ub('assets/uikit/activities/README.md', Buffer.from('# Nguồn\nClaude Design, ≤ 200 KB\n')), null);
  assert.ok(ub('assets/uikit/activities/README.md', Buffer.from('<img src=x onerror=alert(1)>')));
  assert.ok(ub('assets/uikit/activities/README.md', Buffer.from('[x](java\nscript:alert(1))')));
  assert.ok(ub('assets/uikit/activities/a.svg', Buffer.from([0xff, 0xfe, 0x3c, 0x00])), 'UTF-16');
});

// Patch thật qua importPatch: kiểm NỘI DUNG trên cây sau apply, không tin patch (delta, literal N\r, copy, header ngoặc kép, diff không --git).
test('importPatch assets/uikit/activities/: chặn lách bằng mã hoá patch, nhận ảnh sạch (vá phản biện 31/10)', () => {
  const P = 'assets/uikit/activities/';
  const A = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz!#$%&()*+-;<=>?@^_`{|}~';
  const b85 = (buf) => { const out = []; for (let i = 0; i < buf.length; i += 52) { const ch = buf.subarray(i, i + 52), n = ch.length, pad = Buffer.concat([ch, Buffer.alloc((4 - n % 4) % 4)]);
    let s = n <= 26 ? String.fromCharCode(64 + n) : String.fromCharCode(96 + n - 26);
    for (let j = 0; j < pad.length; j += 4) { let v = pad.readUInt32BE(j); const c = []; for (let k = 0; k < 5; k++) { c.unshift(A[v % 85]); v = Math.floor(v / 85); } s += c.join(''); }
    out.push(s); } return out.join('\n'); };
  const varint = (n) => { const b = []; do { let x = n & 0x7f; n = Math.floor(n / 128); if (n) x |= 0x80; b.push(x); } while (n); return Buffer.from(b); };
  const sha = (b) => crypto.createHash('sha1').update(`blob ${b.length}\0`).update(b).digest('hex');
  const mkPng = (n) => Buffer.concat([Buffer.from('89504e470d0a1a0a', 'hex'), crypto.randomBytes(n)]);
  const bin = (name, buf, frag) => `diff --git a/${P}${name} b/${P}${name}\nnew file mode 100644\nindex ${'0'.repeat(40)}..${sha(buf)}\nGIT binary patch\n${frag}\n\nliteral 0\nHcmV?d00001\n\n`;
  const big = mkPng(300000), small = mkPng(1000);
  const ins = []; for (let i = 0; i < big.length; i += 127) { const c = big.subarray(i, i + 127); ins.push(Buffer.from([c.length]), c); }
  const delta = Buffer.concat([varint(0), varint(big.length), ...ins]);
  const txt = (name, lines, hdr) => { const h = `@@ -0,0 +1,${lines.length} @@\n` + lines.map((l) => '+' + l).join('\n') + '\n';
    if (hdr === 'quoted') return `diff --git "a/${P}${name}" "b/${P}${name}"\nnew file mode 100644\n--- /dev/null\n+++ "b/${P}${name}"\n${h}`;
    if (hdr === 'plain') return `--- /dev/null\n+++ b/${P}${name}\n${h}`;
    return `diff --git a/${P}${name} b/${P}${name}\nnew file mode 100644\n--- /dev/null\n+++ b/${P}${name}\n${h}`; };
  const XSS = ['<svg xmlns="http://www.w3.org/2000/svg">', '<script>alert(1)</script>', '</svg>'];
  for (const [why, p] of [
    ['literal 300 KB', bin('big.png', big, `literal ${big.length}\n${b85(zlib.deflateSync(big))}`)],
    ['delta 300 KB', bin('big.png', big, `delta ${delta.length}\n${b85(zlib.deflateSync(delta))}`)],
    ['literal N\\r', bin('big.png', big, `literal ${big.length}\r\n${b85(zlib.deflateSync(big))}`)],
    ['header ngoặc kép', txt('q.svg', XSS, 'quoted')], ['diff không --git', txt('n.svg', XSS, 'plain')],
    ['handler tách dòng', txt('h.svg', ['<svg xmlns="http://www.w3.org/2000/svg"', 'onload="alert(1)">', '</svg>'])],
    ['PNG giả', txt('f.png', ['<html><script>alert(1)</script></html>'])],
    ['copy tệp base (JSON hỏng)', `diff --git a/a.txt b/${P}x.json\nsimilarity index 100%\ncopy from a.txt\ncopy to ${P}x.json\n`],
  ]) { const { r, d } = tryImport(p); assert.ok(r.reject, `${why}: ${JSON.stringify(r)}`); assert.equal(git(d, 'branch', '--list', 'box/*'), '', why); }
  const ok = tryImport(bin('s.png', small, `literal ${small.length}\n${b85(zlib.deflateSync(small))}`)
    + txt('ok.svg', ['<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M0 0h24v24H0z" fill="url(#g)"/><use href="#g"/></svg>'])
    + txt('meta.json', ['{"a":1}']), { tag: 'ui1' });
  assert.equal(ok.r.reject, undefined, ok.r.reject); assert.equal(ok.r.files_changed, 3);
});

// 05/11: thư mục đính kèm "primer" ⇒ task.md mở đầu bằng lời nhắc đọc PROJECT_PRIMER.md; không có ⇒ task giữ nguyên.
import { primerNote } from '../../tools/ai/box_codex.mjs';
test('primerNote: chỉ khi có thư mục đính kèm tên primer', () => {
  assert.match(primerNote(['/srv/hp/work/box-attach/gameplay-v2', '/srv/hp/work/box-attach/primer']), /\/work\/attach\/primer\/PROJECT_PRIMER\.md/);
  assert.match(primerNote(['C:/Users/Admin/hp-world-work/box-attach/primer/']), /BEFORE ANYTHING ELSE/);
  assert.equal(primerNote(['/srv/hp/work/box-attach/primer-old', '/x/primers']), '');
  assert.equal(primerNote([]), '');
});

test('dropExcludedBlocks bỏ khối dưới --exclude (§8e #50), giữ phần còn lại nguyên byte', async () => {
  const { dropExcludedBlocks } = await import('../../tools/ai/box_codex.mjs');
  const p = 'diff --git a/js/a.js b/js/a.js\nindex 1..2 100644\n--- a/js/a.js\n+++ b/js/a.js\n@@ -1 +1 @@\n-x\n+y\n'
    + 'diff --git a/audit/s/p_1.json b/audit/s/p_1.json\nnew file mode 100644\n--- /dev/null\n+++ b/audit/s/p_1.json\n@@ -0,0 +1 @@\n+{}\n'
    + 'diff --git a/auditx/k.js b/auditx/k.js\nnew file mode 100644\n--- /dev/null\n+++ b/auditx/k.js\n@@ -0,0 +1 @@\n+1\n';
  const r = dropExcludedBlocks(p, ['audit']);
  assert.deepEqual(r.dropped, ['audit/s/p_1.json']);
  assert.ok(r.text.includes('js/a.js') && r.text.includes('auditx/k.js') && !r.text.includes('audit/s/p_1.json'));
  assert.equal(dropExcludedBlocks(p, ['audit/**']).dropped.length, 0);   // ký tự đại diện: không đoán
  assert.equal(dropExcludedBlocks(p, []).text, p);
});

// ---- 08/11: NGHIỆM THU trong hộp — run.sh accept_flow chạy box-attach/primer/accept_check.mjs sau lượt Codex, trước khi xuất;
// trượt + còn ≥ 15 % thời gian ⇒ MỘT vòng sửa (codex_loop 3 = resume --last với đầu ra kiểm; resume trượt ⇒ phiên mới, mode 4) ----
test('parseAccept: hai vòng, vòng sửa, bỏ qua, chỉ uncommitted, dòng giả của tác tử TRƯỚC dòng thật bị đè; không dòng nào ⇒ null', async () => {
  const { parseAccept } = await import('../../tools/ai/box_codex.mjs');
  assert.equal(parseAccept('[box 1] codex final exit 0\n'), null);
  const blog = ['[box 1] accept round 1 exit 0 status GO fails - in 1s', // tác tử tự ghi giả lúc còn chạy
    '[box 2] accept round 1 exit 1 status GO fails tests_failed,todo_skip in 42s', '[box 3] accept fix round start (left 3000s of 14400s)',
    '[box 4] accept fix round codex exit 0', '[box 5] accept round 2 exit 0 status GO fails - in 40s'].join('\n');
  assert.deepEqual(parseAccept(blog), { rounds: [{ round: 1, exit: 1, status: 'GO', fails: ['tests_failed', 'todo_skip'], s: 42 }, { round: 2, exit: 0, status: 'GO', fails: [], s: 40 }],
    fix: { started: true, left_s: 3000, budget_s: 14400, codex_exit: 0 }, ok: true, status: 'GO', fails: [], skipped: undefined });
  const skip = parseAccept('[box] accept round 1 exit 1 status GO fails provides_missing in 3s\n[box] accept fix round skipped: 900s left < 15% of 14400s\n');
  assert.equal(skip.ok, false); assert.deepEqual(skip.fix, { started: false, reason: '900s left < 15% of 14400s' }); assert.deepEqual(skip.fails, ['provides_missing']);
  const unc = parseAccept('[box] accept round 1 exit 1 status GO fails uncommitted in 3s\n[box] accept: only uncommitted changes, the box commits them at export (no fix round)\n');
  assert.equal(unc.ok, true); assert.equal(unc.fix.reason, 'only uncommitted');
  assert.deepEqual(parseAccept('[box] accept round 1 skipped: only 200s left\n'), { rounds: [{ round: 1, skipped: 'only 200s left' }], fix: null, ok: null, status: null, fails: [], skipped: undefined });
  assert.equal(parseAccept('[box] accept skipped: no accept_check.mjs (primer not attached)\n').skipped, 'no accept_check.mjs (primer not attached)');
  assert.equal(parseAccept('[box] accept round 1 exit 1 status GO fails x;rm in 3s\n'), null); // ký tự lạ ⇒ không nhận
});

test('box_codex: BOX_TAG vào hộp; accept vào meta.json + tóm tắt; run.sh: codex_loop 0 cho lượt thật, accept_flow chỉ khi không chạy khô, mode 3/4 dùng ACC_PROMPT', () => {
  const src = fs.readFileSync(new URL('../../tools/ai/box_codex.mjs', import.meta.url), 'utf8');
  assert.ok(src.includes("'-e', `BOX_TAG=${tag}`"));
  assert.match(src, /key_events: keyEvents, accept \}\)/); assert.match(src, /resumes, evidence, proxy, accept,/);
  const sh = readBox('run.sh');
  assert.match(sh, /\n  log "codex exec"\n  codex_loop 0\nfi\n/);
  assert.match(sh, /\n\[ "\$\{BOX_DRY:-0\}" = 0 \] && accept_flow\n/);
  assert.ok(sh.indexOf('accept_flow\n# ---- accept end') < sh.indexOf('$G diff --binary'), 'nghiệm thu chạy TRƯỚC khi xuất patch');
  assert.match(sh, /resume --last --json -o "\$OUT\/last\.md" --skip-git-repo-check --dangerously-bypass-approvals-and-sandbox "\$\(cat "\$ACC_PROMPT"\)"/);
  assert.match(sh, /< \/tmp\/box-accept-fresh\.md >> "\$OUT\/codex\.jsonl"/);
  assert.ok(!/APINEW_KEY/.test(sh.slice(sh.indexOf('# ---- accept begin'), sh.indexOf('# ---- accept end'))), 'accept_check chạy không có khoá');
});

test('run.sh codex_loop mode 3: nối lại phiên trượt (không tạm thời) ⇒ phiên mới mode 4 một lần với cùng lời nhắc', { skip: !GITBASH && 'không có bash' }, () => {
  const sh = readBox('run.sh');
  const a = sh.indexOf('\nTRANSIENT='), b = sh.indexOf('\ncheckpoint()'), c = sh.indexOf('  ATT=0; WAITED=0'), e = sh.indexOf('\n  done\n', c);
  assert.ok(a > 0 && b > a && c > b && e > c);
  const d = tdir('boxacc3-').replace(/\\/g, '/');
  const h = `set -u
OUT=${d}/out; W=${d}/w; mkdir -p "$OUT" "$W"; : > "$OUT/codex.jsonl"; : > "$OUT/codex.err"
log() { echo "[box] $*" >> "$OUT/box.log"; }
T=600; START=$(date +%s); RESUME_WAIT=30; RESUME_BASE=1; BOX_KEY_POLL_SEC=1
${sh.slice(a + 1, b)}
KEYF=${d}/key; APINEW_KEY=keyA; CP=0
checkpoint() { CP=$((CP + 1)); }
MODES=
run_codex() { MODES="$MODES $1"
  if [ "$1" = 3 ]; then echo '{"type":"error","message":"no rollout found for session"}' >> "$OUT/codex.jsonl"; return 1; fi
  return 0; }
set -- 3
${sh.slice(c, e + 7)}
echo "CODE=$CODE MODES=$MODES CP=$CP"
`;
  fs.writeFileSync(`${d}/h.sh`, h);
  const r = spawnSync(GITBASH, [`${d}/h.sh`], { encoding: 'utf8', timeout: 60000 });
  const blog = fs.readFileSync(`${d}/out/box.log`, 'utf8');
  assert.match(r.stdout, /CODE=0 MODES= 3 4 CP=1/, r.stdout + r.stderr + blog);
  assert.match(blog, /accept fix: resume failed \(non-transient\), fresh session with the acceptance failures/);
});

// Khung chạy accept_flow của run.sh (đoạn "# ---- accept begin/end") với accept_check GIẢ (plan.txt: mỗi dòng "<exit> <status> <fails>" cho
// một lần gọi) và codex_loop giả. elapsed = số giây đã trôi trong ngân sách T.
const runAcceptFlow = (name, { plan = '0 GO -', T = 3000, elapsed = 0, fixCode = 0, acc = true } = {}) => {
  const sh = readBox('run.sh');
  const a = sh.indexOf('# ---- accept begin ----'), b = sh.indexOf('# ---- accept end ----');
  assert.ok(a > 0 && b > a);
  const d = tdir(name).replace(/\\/g, '/');
  fs.mkdirSync(`${d}/acc`); fs.writeFileSync(`${d}/acc/plan.txt`, plan);
  fs.writeFileSync(`${d}/acc/accept_check.mjs`, `import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const d = path.dirname(fileURLToPath(import.meta.url));
const plan = fs.readFileSync(path.join(d, 'plan.txt'), 'utf8').trim().split('\\n');
const nf = path.join(d, 'n'); const n = fs.existsSync(nf) ? +fs.readFileSync(nf, 'utf8') : 0; fs.writeFileSync(nf, String(n + 1));
const [code, status, fails] = plan[Math.min(n, plan.length - 1)].split(' ');
fs.appendFileSync(path.join(d, 'calls.txt'), JSON.stringify({ args: process.argv.slice(2), cwd: process.cwd(), tag: process.env.BOX_TAG ?? null, key: process.env.APINEW_KEY ?? null }) + '\\n');
console.log(JSON.stringify({ ok: code === '0' }));
console.log('ACCEPT_SUMMARY ok=' + (code === '0' ? 1 : 0) + ' status=' + status + ' fails=' + fails);
if (code !== '0') console.log('ACCEPT_FAIL ' + fails + ': tests/x.test.mjs broke');
process.exit(+code);
`);
  const body = sh.slice(a, b).split('/work/attach/primer/accept_check.mjs').join(acc ? `${d}/acc/accept_check.mjs` : `${d}/none/accept_check.mjs`)
    .split('/work/evidence/accept').join(`${d}/ev/accept`).split('ACC_TMPS="/tmp /work"').join(`ACC_TMPS="${d}/tmpa"`);
  const h = `set -u
OUT=${d}/out; W=${d}/w; mkdir -p "$OUT" "$W"
log() { echo "[box 00:00:00] $*" >> "$OUT/box.log"; }
T=${T}; START=$(( $(date +%s) - ${elapsed} ))
left() { echo $(( T - ($(date +%s) - START) )); }
reap() { :; }
fail() { echo "FAIL $*"; exit 9; }
ACC_PROMPT=${d}/prompt.md; BOX_TAG=XB9; APINEW_KEY=sk-secret-key; export APINEW_KEY; unset BOX_DRY
CODE=0; N=0; MODES=
codex_loop() { N=$((N + 1)); MODES="$MODES $1"; CODE=${fixCode}; }
${body}
echo "CODE=$CODE N=$N MODES=$MODES"
`;
  fs.writeFileSync(`${d}/h.sh`, h);
  const r = spawnSync(GITBASH, [`${d}/h.sh`], { encoding: 'utf8', timeout: 60000 });
  const rd = (f) => { try { return fs.readFileSync(f, 'utf8'); } catch { return ''; } };
  return { out: `${r.stdout}${r.stderr}`, blog: rd(`${d}/out/box.log`), prompt: rd(`${d}/prompt.md`),
    calls: rd(`${d}/acc/calls.txt`).trim().split('\n').filter(Boolean).map((l) => JSON.parse(l)), d };
};

test('run.sh accept_flow: trượt ⇒ MỘT vòng sửa (mode 3) với đầu ra kiểm, kiểm lại vòng 2; mã thoát lượt giữ theo lượt đầu; không khoá trong env của kiểm', { skip: !GITBASH && 'không có bash' }, async () => {
  const { parseAccept } = await import('../../tools/ai/box_codex.mjs');
  const r = runAcceptFlow('boxaccA-', { plan: '1 GO tests_failed\n0 GO -', fixCode: 124 });
  assert.match(r.out, /CODE=0 N=1 MODES= 3$/m, r.out + r.blog);
  assert.match(r.prompt, /^BOX ACCEPTANCE CHECK FAILED\./); assert.match(r.prompt, /ACCEPT_FAIL tests_failed: tests\/x\.test\.mjs broke/);
  assert.match(r.prompt, /--tag XB9/); assert.match(r.prompt, /STATUS: NO-GO/);
  assert.equal(r.calls.length, 2);
  for (const c of r.calls) {
    assert.equal(c.tag, 'XB9'); assert.equal(c.key, null, 'APINEW_KEY không được vào env của accept_check');
    assert.equal(c.args[0], '--tests-timeout-sec'); assert.ok(+c.args[1] >= 60 && +c.args[1] <= 2400, c.args[1]); assert.equal(c.args[2], '--out');
  }
  assert.match(r.blog, /accept fix round codex exit 124/);
  const p = parseAccept(r.blog);
  assert.equal(p.ok, true); assert.equal(p.rounds.length, 2); assert.deepEqual(p.rounds[0].fails, ['tests_failed']); assert.equal(p.fix.codex_exit, 124);
  assert.ok(fs.existsSync(`${r.d}/ev/accept/round1.txt`) && fs.existsSync(`${r.d}/ev/accept/round2.txt`));
});

test('run.sh accept_flow: không vòng sửa khi đạt / chỉ uncommitted / lỗi môi trường (exit 2) / còn < 15 % thời gian; bỏ qua khi thiếu primer hay hết giờ', { skip: !GITBASH && 'không có bash' }, async () => {
  const { parseAccept } = await import('../../tools/ai/box_codex.mjs');
  const pass = runAcceptFlow('boxaccB-', { plan: '0 NO-GO -' });
  assert.match(pass.out, /N=0 /, pass.out); assert.equal(pass.calls.length, 1); assert.equal(parseAccept(pass.blog).ok, true);
  const unc = runAcceptFlow('boxaccC-', { plan: '1 GO uncommitted' });
  assert.match(unc.out, /N=0 /, unc.out); assert.match(unc.blog, /only uncommitted changes/); assert.equal(parseAccept(unc.blog).ok, true);
  const err = runAcceptFlow('boxaccD-', { plan: '2 none error' });
  assert.match(err.out, /N=0 /, err.out); assert.equal(parseAccept(err.blog).ok, false);
  const late = runAcceptFlow('boxaccE-', { plan: '1 GO provides_missing', T: 10000, elapsed: 8600 });
  assert.match(late.out, /N=0 /, late.out + late.blog); assert.match(late.blog, /accept fix round skipped: 1\d{3}s left < 15% of 10000s/);
  assert.equal(late.calls.length, 1); assert.equal(parseAccept(late.blog).ok, false);
  const none = runAcceptFlow('boxaccF-', { acc: false });
  assert.match(none.blog, /accept skipped: no accept_check\.mjs/); assert.equal(none.calls.length, 0); assert.equal(parseAccept(none.blog).ok, null);
  const out = runAcceptFlow('boxaccG-', { T: 1000, elapsed: 700 });
  assert.match(out.blog, /accept round 1 skipped: only \d+s left/); assert.equal(out.calls.length, 0);
});

const PRIMER = process.env.HP_PRIMER_DIR || 'C:/Users/Admin/hp-world-work/box-attach/primer';
test('run.sh accept_flow + accept_check.mjs THẬT (primer): GO + test hỏng ⇒ vòng sửa sửa được ⇒ vòng 2 đạt', { skip: (!GITBASH && 'không có bash') || (!fs.existsSync(`${PRIMER}/accept_check.mjs`) && `không có ${PRIMER}/accept_check.mjs (đặt HP_PRIMER_DIR)`) }, async () => {
  const { parseAccept } = await import('../../tools/ai/box_codex.mjs');
  const sh = readBox('run.sh');
  const a = sh.indexOf('# ---- accept begin ----'), b = sh.indexOf('# ---- accept end ----');
  const d = tdir('boxaccR-').replace(/\\/g, '/'); const W = `${d}/w`; fs.mkdirSync(W);
  const g = (...x) => execFileSync('git', x, { cwd: W, encoding: 'utf8' });
  g('init', '-q', '-b', 'main'); g('config', 'user.name', 't'); g('config', 'user.email', 't@t'); g('config', 'core.autocrlf', 'false');
  fs.mkdirSync(`${W}/js`); fs.writeFileSync(`${W}/js/a.js`, 'export const f = () => 1;\n'); g('add', '-A'); g('commit', '-qm', 'base');
  fs.mkdirSync(`${W}/tests`); fs.mkdirSync(`${W}/docs`);
  fs.writeFileSync(`${W}/tests/a.test.mjs`, "import test from 'node:test'; import assert from 'node:assert'; import { f } from '../js/a.js';\ntest('a', () => assert.equal(f(), 2));\n");
  fs.writeFileSync(`${W}/docs/XB9_REPORT.md`, '# XB9\n\nSTATUS: GO\n'); g('add', '-A'); g('commit', '-qm', 'work');
  const body = sh.slice(a, b).split('/work/attach/primer/accept_check.mjs').join(`${PRIMER.replace(/\\/g, '/')}/accept_check.mjs`).split('/work/evidence/accept').join(`${d}/ev/accept`).split('ACC_TMPS="/tmp /work"').join(`ACC_TMPS="${d}/tmpa"`);
  const h = `set -u
OUT=${d}/out; W=${W}; mkdir -p "$OUT"
log() { echo "[box 00:00:00] $*" >> "$OUT/box.log"; }
T=7200; START=$(date +%s)
left() { echo $(( T - ($(date +%s) - START) )); }
reap() { :; }
fail() { echo "FAIL $*"; exit 9; }
ACC_PROMPT=${d}/prompt.md; BOX_TAG=XB9; unset BOX_DRY
CODE=0; N=0
codex_loop() { N=$((N + 1)); ( cd "$W" && printf 'export const f = () => 2;\\n' > js/a.js && git commit -qam fix ); CODE=0; }
${body}
echo "CODE=$CODE N=$N"
`;
  fs.writeFileSync(`${d}/h.sh`, h);
  const env = { ...process.env }; delete env.NODE_TEST_CONTEXT;
  const r = spawnSync(GITBASH, [`${d}/h.sh`], { encoding: 'utf8', timeout: 600000, env });
  const blog = fs.readFileSync(`${d}/out/box.log`, 'utf8');
  assert.match(r.stdout, /CODE=0 N=1/, r.stdout + r.stderr + blog);
  const p = parseAccept(blog);
  assert.deepEqual(p.rounds.map((x) => [x.exit, x.status, x.fails.join(',')]), [[1, 'GO', 'tests_failed'], [0, 'GO', '']], blog);
  assert.equal(p.ok, true);
  assert.match(fs.readFileSync(`${d}/prompt.md`, 'utf8'), /ACCEPT_FAIL tests_failed: .*tests\/a\.test\.mjs/);
  assert.ok(JSON.parse(fs.readFileSync(`${d}/ev/accept/round2.json`, 'utf8')).ok);
});

// 08/11 vòng sửa 1: accept_check chạy test NGAY TRONG cây làm việc ⇒ trước mỗi vòng hộp commit phần dở của tác tử, sau vòng reap
// (tiến trình test/Chromium sót) rồi đưa cây về đúng commit đó (rác test không lọt vào patch); worktree base tạm bị bỏ dở được dọn.
test('run.sh accept_flow: commit việc dở trước kiểm, reap + khôi phục cây SAU mỗi vòng (trước vòng sửa), dọn acc-base-* sót', { skip: !GITBASH && 'không có bash' }, async () => {
  const { parseAccept } = await import('../../tools/ai/box_codex.mjs');
  const sh = readBox('run.sh');
  const a = sh.indexOf('# ---- accept begin ----'), b = sh.indexOf('# ---- accept end ----');
  assert.ok(sh.slice(a, b).includes('ACC_TMPS="/tmp /work"'));
  const d = tdir('boxaccT-').replace(/\\/g, '/'); const W = `${d}/w`; fs.mkdirSync(W); fs.mkdirSync(`${d}/acc`);
  const g = (...x) => execFileSync('git', x, { cwd: W, encoding: 'utf8' });
  g('init', '-q', '-b', 'main'); g('config', 'user.name', 't'); g('config', 'user.email', 't@t'); g('config', 'core.autocrlf', 'false');
  fs.mkdirSync(`${W}/js`); fs.writeFileSync(`${W}/js/a.js`, 'export const f = 1;\n'); fs.writeFileSync(`${W}/.gitignore`, 'node_modules/\n'); g('add', '-A'); g('commit', '-qm', 'base');
  fs.mkdirSync(`${W}/node_modules/p`, { recursive: true }); fs.writeFileSync(`${W}/node_modules/p/index.js`, 'dep\n');   // bị ignore: phải còn nguyên
  // việc DỞ của tác tử (chưa commit): sửa + tệp mới
  fs.writeFileSync(`${W}/js/a.js`, 'export const f = 2; // agent\n'); fs.writeFileSync(`${W}/js/agent.js`, 'export const g = 1;\n');
  fs.mkdirSync(`${d}/tmpa/acc-base-stale/wt`, { recursive: true }); fs.writeFileSync(`${d}/tmpa/acc-base-stale/wt/x`, 'x');
  // accept_check GIẢ: mỗi lần ghi rác vào cây (sửa tệp theo dõi, tệp mới, commit lạc) rồi trượt lần 1, đạt lần 2
  fs.writeFileSync(`${d}/acc/accept_check.mjs`, `import fs from 'node:fs'; import { execFileSync } from 'node:child_process';
const nf = ${JSON.stringify(`${d}/acc/n`)}; const n = fs.existsSync(nf) ? +fs.readFileSync(nf, 'utf8') : 0; fs.writeFileSync(nf, String(n + 1));
fs.appendFileSync(${JSON.stringify(`${d}/seq`)}, 'ACC' + (n + 1) + ' status=' + execFileSync('git', ['status', '--porcelain'], { encoding: 'utf8' }).trim().split('\\n').filter(Boolean).length + '\\n');
fs.writeFileSync('js/a.js', 'DEBRIS from test ' + n + '\\n'); fs.mkdirSync('tests', { recursive: true }); fs.writeFileSync('tests/debris_' + n + '.txt', 'x');
if (n === 1) { fs.writeFileSync('stray.txt', 's'); execFileSync('git', ['add', 'stray.txt']); execFileSync('git', ['commit', '-qm', 'stray commit by a test']); }
console.log('ACCEPT_SUMMARY ok=' + (n ? 1 : 0) + ' status=GO fails=' + (n ? '-' : 'tests_failed')); process.exit(n ? 0 : 1);
`);
  const body = sh.slice(a, b).split('/work/attach/primer/accept_check.mjs').join(`${d}/acc/accept_check.mjs`).split('/work/evidence/accept').join(`${d}/ev/accept`)
    .split('ACC_TMPS="/tmp /work"').join(`ACC_TMPS="${d}/tmpa"`);
  const h = `set -u
OUT=${d}/out; W=${W}; mkdir -p "$OUT"
log() { echo "[box 00:00:00] $*" >> "$OUT/box.log"; }
T=7200; START=$(date +%s)
left() { echo $(( T - ($(date +%s) - START) )); }
reap() { echo REAP >> ${d}/seq; }
fail() { echo "FAIL $*"; exit 9; }
ACC_PROMPT=${d}/prompt.md; BOX_TAG=XB9; unset BOX_DRY
CODE=0; N=0
codex_loop() { N=$((N + 1)); echo "CODEX a.js=$(cat "$W/js/a.js" | head -1) status=$(cd "$W" && git status --porcelain | wc -l)" >> ${d}/seq; CODE=0; }
${body}
echo "CODE=$CODE N=$N"
`;
  fs.writeFileSync(`${d}/h.sh`, h);
  const r = spawnSync(GITBASH, [`${d}/h.sh`], { encoding: 'utf8', timeout: 120000 });
  const blog = fs.readFileSync(`${d}/out/box.log`, 'utf8'), seq = fs.readFileSync(`${d}/seq`, 'utf8').trim().split('\n');
  assert.match(r.stdout, /CODE=0 N=1/, r.stdout + r.stderr + blog);
  // kiểm chạy trên cây SẠCH; reap sau mỗi vòng, TRƯỚC phiên sửa; phiên sửa thấy cây đã khôi phục (việc của tác tử, không rác)
  assert.deepEqual(seq.map((l) => l.replace(/ a\.js=.*status=/, ' status=')), ['ACC1 status=0', 'REAP', 'CODEX status=0', 'REAP', 'ACC2 status=0', 'REAP'], seq.join('\n'));
  assert.match(seq[2], /a\.js=export const f = 2; \/\/ agent/);
  assert.equal(g('log', '--format=%s', '-1', 'HEAD~0').trim(), 'box: thay đổi chưa commit trước nghiệm thu');
  assert.equal(g('show', 'HEAD:js/agent.js'), 'export const g = 1;\n');
  // sau vòng 2: commit lạc của test bị bỏ, rác bị xoá, cây sạch, node_modules (ignore) còn nguyên
  assert.equal(g('status', '--porcelain').trim(), ''); assert.equal(fs.existsSync(`${W}/stray.txt`), false); assert.equal(fs.existsSync(`${W}/tests`), false);
  assert.equal(fs.readFileSync(`${W}/js/a.js`, 'utf8'), 'export const f = 2; // agent\n');
  assert.equal(fs.readFileSync(`${W}/node_modules/p/index.js`, 'utf8'), 'dep\n');
  assert.equal(fs.existsSync(`${d}/tmpa/acc-base-stale`), false);
  assert.match(blog, /accept: restored the tree after the check \(\d+ status lines\)/); assert.match(blog, /accept: restored the tree after the check \(\d+ status lines, HEAD moved\)/);
  assert.match(fs.readFileSync(`${d}/prompt.md`, 'utf8'), /tests_preexisting also fail on the base commit - they are NOT yours/);
  assert.equal(parseAccept(blog).ok, true);
});

test('run.sh accept_flow: cây không phải git ⇒ không khôi phục (không mất việc), vẫn reap sau mỗi vòng', { skip: !GITBASH && 'không có bash' }, () => {
  const r = runAcceptFlow('boxaccU-', { plan: '1 GO tests_failed\n0 GO -' });
  assert.match(r.out, /N=1 /, r.out + r.blog);
  assert.match(r.blog, /accept: no git HEAD, tree restore off/); assert.doesNotMatch(r.blog, /restored the tree/);
});
