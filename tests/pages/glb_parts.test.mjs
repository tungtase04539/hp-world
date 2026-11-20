// tests/pages/glb_parts.test.mjs — GLB quá khổ (> 25 MiB, giới hạn Cloudflare) phát hành dưới dạng <tệp>.part<i> NGUYÊN BYTE
// (tools/build_pages.mjs + tools/asset_urls.mjs) và trình duyệt nối lại (js/glbparts.js). Chạy: node --test tests/pages/
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { parseOversize, parseGlbPartBytes, splitPlan, parseAssetsSha, parseIpRemoved, GLB_PARTS_FILE } from '../../tools/asset_urls.mjs';
import { compileRules, checkOutput, verifyParts, planBuild, buildPages } from '../../tools/build_pages.mjs';
import { GLB_PART_BYTES, glbPartURL, glbPartSize, glbPartCount, glbHeaderLength, joinGlbParts, fetchGlbParts } from '../../js/glbparts.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const MiB = 1024 * 1024;
const MANIFEST = JSON.parse(fs.readFileSync(path.join(ROOT, 'tools/pages_manifest.json'), 'utf8'));
const rules = compileRules(MANIFEST);
const assetsJs = fs.readFileSync(path.join(ROOT, 'js/assets.js'), 'utf8');
const partsJs = fs.readFileSync(path.join(ROOT, GLB_PARTS_FILE), 'utf8');

// GLB giả: header 'glTF' v2 + length + thân byte giả ngẫu nhiên (xác định)
function fakeGlb(len) {
  const b = Buffer.alloc(len);
  let x = 0x12345678;
  for (let i = 12; i < len; i++) { x = (x * 1103515245 + 12345) >>> 0; b[i] = x >>> 24; }
  b.writeUInt32LE(0x46546c67, 0); b.writeUInt32LE(2, 4); b.writeUInt32LE(len, 8);
  return b;
}
const ab = (buf) => buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.length);

test('parseOversize / parseGlbPartBytes đọc đúng mã nguồn; PART client = PART bản dựng, < giới hạn Cloudflare', () => {
  const ov = parseOversize(assetsJs);
  const n2 = [...assetsJs.match(/export const N2_FILES = \[([^\]]+)\]/)[1].matchAll(/'(assets\/n2\/[^']+)'/g)].map(m=>m[1]);
  assert.equal(n2.length,16);
  assert.deepEqual([...ov].sort(), n2.sort());
  assert.equal(parseOversize('const X = 1;'), null);
  assert.deepEqual([...parseOversize("const OVERSIZE = new Set(['assets/a.glb', 'assets/b_c.glb']);")], ['assets/a.glb', 'assets/b_c.glb']);
  assert.equal(parseGlbPartBytes(partsJs), GLB_PART_BYTES, 'build_pages đọc CÙNG hằng số js/glbparts.js export');
  assert.equal(GLB_PART_BYTES, 24 * MiB);
  assert.ok(GLB_PART_BYTES <= rules.limits.maxFileBytes);
  assert.equal(parseGlbPartBytes('export const GLB_PART_BYTES = 1000;'), 1000);
  assert.equal(parseGlbPartBytes('export const GLB_PART_BYTES = 2 * 3 * 4;'), 24);
  assert.equal(parseGlbPartBytes('export const GLB_PART_BYTES = X * 2;'), null, 'biểu thức lạ → null (bản dựng từ chối)');
  assert.equal(parseGlbPartBytes('export const GLB_PART_BYTES = 0;'), null);
  // assets.js thật sự dùng helper và chỉ ở chế độ pages, chỉ cho tên trong OVERSIZE (không có truy vấn)
  assert.match(assetsJs, /import \{ fetchGlbParts \} from '\.\/glbparts\.js';/);
  assert.match(assetsJs, /if \(ASSET_SRC === 'pages' && OVERSIZE\.has\(url\.split\('\?'\)\[0\]\)\) return fetchGlbParts\(url, fetchOne\);/);
});

test('splitPlan: khoảng liền nhau, phần cuối là phần còn lại, đúng N = ceil(size/PART)', () => {
  const P = 24 * MiB;
  const lechan = 30883596;   // assets/lechan.glb ở ASSETS_SHA 8b8e42c
  const s = splitPlan('assets/lechan.glb', lechan, P);
  assert.deepEqual(s.map((x) => [x.path, x.start, x.end, x.size]), [
    ['assets/lechan.glb.part0', 0, P, P],
    ['assets/lechan.glb.part1', P, lechan, lechan - P],
  ]);
  assert.equal(splitPlan('a.glb', 23544132, P).length, 1, 'quanhoa 22,5 MiB → 1 phần (part0) — client luôn tải part0');
  assert.deepEqual(splitPlan('a.glb', 2 * P, P).map((x) => x.size), [P, P], 'chia hết: không có phần rỗng');
  assert.deepEqual(splitPlan('a.glb', 2 * P + 1, P).map((x) => x.size), [P, P, 1]);
  for (const n of [1, 12, P - 1, P, P + 1, 3 * P + 7]) {
    const parts = splitPlan('a.glb', n, P);
    assert.equal(parts.reduce((a, x) => a + x.size, 0), n);
    assert.equal(parts.length, glbPartCount(n, P), 'cùng N với client');
    parts.forEach((x, i) => assert.equal(x.size, glbPartSize(n, P, i), 'cùng cỡ phần với client'));
  }
  assert.throws(() => splitPlan('a.glb', 0, P));
  assert.throws(() => splitPlan('a.glb', 10, 0));
});

test('verifyParts: tổng = blob, magic glTF, header length = cỡ; từ chối phần quá cỡ / thiếu / blob không phải GLB', () => {
  const P = 1000;
  const b = fakeGlb(2500);
  assert.deepEqual(verifyParts(b, splitPlan('x.glb', b.length, P), 25 * MiB), []);
  assert.ok(verifyParts(b, splitPlan('x.glb', b.length, P), 999).some((e) => /> 999/.test(e)));
  assert.ok(verifyParts(b, splitPlan('x.glb', b.length, P).slice(0, 2), 25 * MiB).some((e) => /tổng/.test(e)));
  const notGlb = Buffer.from(b); notGlb.write('JUNK', 0);
  assert.ok(verifyParts(notGlb, splitPlan('x.glb', b.length, P), 25 * MiB).some((e) => /magic/.test(e)));
  const badLen = Buffer.from(b); badLen.writeUInt32LE(9999, 8);
  assert.ok(verifyParts(badLen, splitPlan('x.glb', b.length, P), 25 * MiB).some((e) => /header/.test(e)));
});

test('checkOutput: tệp KHÔNG phải OVERSIZE > 25 MiB vẫn bị từ chối; các phần ≤ 25 MiB qua', () => {
  assert.match(checkOutput([{ path: 'assets/nhatho.glb', size: 25 * MiB + 1 }], rules)[0], /MiB/);
  assert.deepEqual(checkOutput([{ path: 'assets/lechan.glb.part0', size: 24 * MiB }, { path: 'assets/lechan.glb.part1', size: 5 * MiB }], rules), []);
});

test('client: glbPartURL giữ truy vấn ?v= + ghi cỡ phần &p=; nối các phần TRÙNG TỪNG BYTE; phần thiếu / sai cỡ / sai magic → lỗi', async () => {
  assert.equal(glbPartURL('assets/lechan.glb?v=8b8e42c', 0), 'assets/lechan.glb.part0?v=8b8e42c&p=' + GLB_PART_BYTES);
  assert.equal(glbPartURL('assets/lechan.glb', 3, 1000), 'assets/lechan.glb.part3?p=1000');
  // LUẬT (phản biện w22 A): khoá cache của một phần = SHA × cỡ phần. Cùng SHA, đổi GLB_PART_BYTES → URL part0 KHÁC
  // (_headers immutable 1 năm + sw.js cache-first không thể trả part0 cỡ cũ cho client mới).
  assert.notEqual(glbPartURL('assets/lechan.glb?v=8b8e42c', 0, 24 * MiB), glbPartURL('assets/lechan.glb?v=8b8e42c', 0, 20 * MiB));
  const P = 1000;
  for (const len of [12, 999, 1000, 1001, 2500, 3000]) {
    const b = fakeGlb(len);
    const parts = splitPlan('x.glb', len, P).map((x) => ab(b.subarray(x.start, x.end)));
    const j = joinGlbParts(parts, P);
    assert.ok(Buffer.from(j).equals(b), `nối ${len} byte`);
    assert.equal(glbHeaderLength(parts[0]), len);
  }
  const b = fakeGlb(2500);
  const parts = splitPlan('x.glb', 2500, P).map((x) => ab(b.subarray(x.start, x.end)));
  // lỗi DỮ LIỆU mang err.permanent (assets.js bỏ cuộc ngay, không tải lại 24 MiB vô ích)
  const perm = (re) => (e) => re.test(e.message) && e.permanent === true;
  assert.throws(() => joinGlbParts(parts.slice(0, 2), P), perm(/3/));
  assert.throws(() => joinGlbParts([parts[0], parts[1], parts[2].slice(1)], P), perm(/phần 2/));
  assert.throws(() => joinGlbParts([new ArrayBuffer(4)], P), perm(/ngắn/));
  assert.throws(() => joinGlbParts([new ArrayBuffer(16)], P), perm(/magic/));
  // part0 cỡ CŨ (bản cache trước khi đổi PART): sai cỡ → permanent
  assert.throws(() => joinGlbParts([ab(b.subarray(0, 1200)), ab(b.subarray(1200, 2400)), ab(b.subarray(2400))], P), perm(/phần 0/));
  // fetchGlbParts qua một fetchFn giả (như Worker): tải part0 trước, rồi các phần còn lại; 404 → reject (KHÔNG permanent)
  const served = new Map(splitPlan('assets/x.glb', 2500, P).map((x) => [x.path + '?v=abc&p=' + P, ab(b.subarray(x.start, x.end))]));
  const asked = [];
  const fetchFn = async (u) => { asked.push(u); if (!served.has(u)) throw new Error('HTTP 404'); return served.get(u).slice(0); };
  const got = await fetchGlbParts('assets/x.glb?v=abc', fetchFn, P);
  assert.ok(Buffer.from(got).equals(b));
  assert.deepEqual(asked, [0, 1, 2].map((i) => `assets/x.glb.part${i}?v=abc&p=${P}`));
  served.delete('assets/x.glb.part2?v=abc&p=' + P);
  await assert.rejects(fetchGlbParts('assets/x.glb?v=abc', fetchFn, P), (e) => /404/.test(e.message) && !e.permanent);
  await assert.rejects(fetchGlbParts('assets/nothing.glb?v=abc', fetchFn, P), /404/);
});

test('assets.js: tải hỏng thử lại CÓ GIỚI HẠN + giãn cách, lỗi dữ liệu bỏ cuộc ngay, \'failed\' không chặn lite/busy', () => {
  const onFail = assetsJs.match(/\nfunction onFail\(d, err\) \{[\s\S]*?\n\}\r?\n/)[0];
  assert.match(assetsJs, /const ASSET_MAX_TRIES = [2-5];/);
  assert.match(onFail, /err\.permanent/);
  assert.match(onFail, /d\.state = 'failed'/);
  assert.match(onFail, /setTimeout\(/, 'thử lại sau một khoảng chờ, không ngay lập tức');
  // vòng lặp cũ: hết nhánh lite là 'idle' rồi pump() ngay → preload hỏng khởi động lại tức thì (~20 lần/s)
  const tail = onFail.slice(onFail.indexOf('d.fails = (d.fails || 0) + 1'));
  assert.ok(tail.length > 30 && !/d\.state = 'idle';\s*(report\(\);\s*)?pump\(\)/.test(tail));
  assert.match(assetsJs, /function pumpLite\(\) \{\r?\n.*d\.state !== 'done' && d\.state !== 'failed'/);
  assert.match(assetsJs, /export function assetsBusy\(\) \{[^\n]*_retrying > 0/);
  // chỉ 'idle' được khởi động lại (pump + updateAssets) → 'retry'/'failed' không bị nhặt
  assert.match(assetsJs, /REGISTRY\.find\(\(d\) => d\.preload && d\.state === 'idle'\)/);
});

test('sw.js: các phần GLB (.glb.part<i>?v=<SHA>) là tệp nặng bất biến — cache-first như GLB nguyên tệp', () => {
  const sw = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
  // eslint-disable-next-line no-new-func
  const HEAVY = new Function(sw.match(/^const HEAVY = .*$/m)[0] + '\nreturn HEAVY;')();
  // regex cache-first cùng origin (dòng `self.location.origin && /…/i.test(req.url)`) — thử bằng URL thật client sinh ra
  // eslint-disable-next-line no-new-func
  const IMM = new Function('return ' + sw.match(/self\.location\.origin && (\/.+\/i)\.test\(req\.url\)/)[1])();
  const sha = '8b8e42c';
  for (const u of [glbPartURL(`https://h.example/assets/lechan.glb?v=${sha}`, 0), glbPartURL(`https://h.example/assets/lechan.glb?v=${sha}`, 12, 1000), `https://h.example/assets/ga.glb?v=${sha}`]) assert.ok(IMM.test(u), 'bất biến: ' + u);
  for (const u of [`https://h.example/assets/lechan.glb.part0?v=${sha}`, 'https://h.example/assets/ga.glb', `https://h.example/assets/ga.glb?v=${sha}&p=1`, 'https://h.example/assets/lechan.glb.part0?v=main&p=1']) assert.ok(!IMM.test(u), 'không cache-first: ' + u);
  for (const u of [glbPartURL('https://h.example/assets/lechan.glb?v=8b8e42c', 0), 'https://h.example/assets/lechan.glb.part12?v=8b8e42c', 'https://h.example/assets/ga.glb?v=8b8e42c', 'https://h.example/assets/ga.glb']) assert.ok(HEAVY.test(u), u);
  for (const u of ['https://h.example/js/glbparts.js', 'https://h.example/assets/x.glb.partial.js']) assert.ok(!HEAVY.test(u), u);
});

let haveAssets = false;
try { execFileSync('git', ['-C', ROOT, 'cat-file', '-e', parseAssetsSha(assetsJs) + '^{commit}']); haveAssets = true; } catch (e) { }

test('kế hoạch dựng từ HEAD: bản gốc OVERSIZE được phát hành = các phần (không còn tệp nguyên), lite nguyên tệp, mọi tệp ≤ 25 MiB', { skip: !haveAssets && 'thiếu ASSETS_SHA' }, () => {
  const p = planBuild({ repo: ROOT, commit: 'HEAD', manifest: MANIFEST });
  assert.deepEqual(p.errors, []);
  const paths = new Set(p.plan.map((e) => e.path));
  const ov = parseOversize(assetsJs), ip = parseIpRemoved(assetsJs);
  assert.equal(p.partBytes, GLB_PART_BYTES);
  for (const u of ov) {
    assert.ok(!paths.has(u), `bản gốc nguyên tệp không được phát hành: ${u}`);
    if (ip.has(u)) { assert.ok(!paths.has(u + '.part0'), `IP_REMOVED không phát hành phần nào: ${u}`); continue; }
    assert.ok(paths.has(u + '.part0'), `${u}.part0`);
    assert.ok(paths.has(u.replace(/^assets\//, 'assets_lite/')), 'lite nguyên tệp');
    assert.ok(![...paths].some((x) => x.startsWith(u.replace(/^assets\//, 'assets_lite/') + '.part')), 'lite không chia');
  }
  const lc = p.plan.find((e) => e.path === 'assets/lechan.glb');
  assert.ok(lc, 'A20: lechan phát hành nguyên tệp');
  assert.ok(lc.size <= GLB_PART_BYTES, 'A20: lechan ≤ 24 MiB');
  assert.ok(!p.split.some((s) => s.path === lc.path), 'lechan không chia phần');
  for (const s of p.split) assert.equal(s.parts.reduce((a, [, n]) => a + n, 0), s.bytes);
  for (const e of p.plan) assert.ok(e.size <= 25 * MiB, `${e.path} ${e.size}`);
});

test('buildPages với một repo git tạm: chia phần đúng byte, sha256 khớp, marker liệt kê phần', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hp-split-'));
  try {
    const repo = path.join(dir, 'r');
    const g = (...a) => execFileSync('git', ['-C', repo, ...a], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
    fs.mkdirSync(repo);
    execFileSync('git', ['init', '-q', repo]);
    g('config', 'user.email', 't@example.invalid'); g('config', 'user.name', 't'); g('config', 'core.autocrlf', 'false');
    // nhánh asset: big.glb 2,5 phần (PART nhỏ 1000 byte trong commit thử) + lite
    const big = fakeGlb(2500);
    fs.mkdirSync(path.join(repo, 'assets')); fs.mkdirSync(path.join(repo, 'assets_lite'));
    fs.writeFileSync(path.join(repo, 'assets/big.glb'), big);
    fs.writeFileSync(path.join(repo, 'assets_lite/big.glb'), fakeGlb(300));
    fs.writeFileSync(path.join(repo, 'assets/small.glb'), fakeGlb(200));
    fs.writeFileSync(path.join(repo, 'assets_lite/small.glb'), fakeGlb(100));
    g('add', '-A'); g('commit', '-qm', 'assets');
    const aSha = g('rev-parse', '--short=7', 'HEAD');
    g('rm', '-rq', 'assets', 'assets_lite');
    fs.mkdirSync(path.join(repo, 'js'));
    fs.writeFileSync(path.join(repo, 'index.html'), '<!DOCTYPE html><html><head><title>t</title></head><body><script type="module" src="js/main.js"></script></body></html>\n');
    fs.writeFileSync(path.join(repo, 'js/main.js'), "import './assets.js';\nimport './world.js';\nimport './vehicles.js';\n");
    fs.writeFileSync(path.join(repo, 'js/world.js'), "export const W = ['assets/big.glb', 'assets/small.glb'];\n");
    fs.writeFileSync(path.join(repo, 'js/vehicles.js'), 'export const V = 1;\n');
    fs.writeFileSync(path.join(repo, 'js/glbparts.js'), 'export const GLB_PART_BYTES = 1000;\n');
    fs.writeFileSync(path.join(repo, 'js/assets.js'), [
      "import { fetchGlbParts } from './glbparts.js';",
      `const ASSETS_SHA = '${aSha}';`,
      "const OVERSIZE = new Set(['assets/big.glb']);",
      "export const IP_REMOVED = new Set([].map((n) => 'assets/' + n + '.glb'));",
      "export const U = [fetchGlbParts, OVERSIZE, ASSETS_SHA];", ''].join('\n'));
    g('add', '-A'); g('commit', '-qm', 'code');
    const manifest = { include: [{ glob: 'index.html' }, { glob: 'js/**/*.js' }] };
    const out = path.join(dir, 'dist');
    const r = buildPages({ repo, commit: 'HEAD', out, manifest });
    assert.deepEqual(r.split.map((s) => s.path), ['assets/big.glb']);
    const files = fs.readdirSync(path.join(out, 'assets')).sort();
    assert.deepEqual(files, ['big.glb.part0', 'big.glb.part1', 'big.glb.part2', 'small.glb']);
    const sizes = files.slice(0, 3).map((f) => fs.statSync(path.join(out, 'assets', f)).size);
    assert.deepEqual(sizes, [1000, 1000, 500]);
    const joined = Buffer.concat(files.slice(0, 3).map((f) => fs.readFileSync(path.join(out, 'assets', f))));
    assert.ok(joined.equals(big), 'nối các phần = bản gốc từng byte');
    assert.ok(fs.readFileSync(path.join(out, 'assets_lite/big.glb')).length === 300, 'lite nguyên tệp');
    const marker = JSON.parse(fs.readFileSync(out + '.build.json', 'utf8'));
    assert.equal(marker.partBytes, 1000);
    assert.deepEqual(marker.split[0].parts, [['assets/big.glb.part0', 1000], ['assets/big.glb.part1', 1000], ['assets/big.glb.part2', 500]]);
    assert.match(marker.split[0].sha256, /^[0-9a-f]{64}$/);
    assert.ok(!marker.files.some(([f]) => f === 'assets/big.glb'));
    // client nối các phần đã ghi = bản gốc
    const got = joinGlbParts(files.slice(0, 3).map((f) => ab(fs.readFileSync(path.join(out, 'assets', f)))), 1000);
    assert.ok(Buffer.from(got).equals(big));
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

// NX106 keeps the original small-part tests and real-storage guard unchanged.
// This bounded fixture exercises the real 24 MiB part / 25 MiB output boundary.
import { createHash } from 'node:crypto';

test('NX106 real-size committed GLB consumer: exact 24 MiB parts, 25 MiB boundary and refused negatives', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hp-nx106-parts-'));
  const repo = path.join(dir, 'r'), out = path.join(dir, 'dist');
  fs.mkdirSync(repo);
  const git = (...args) => execFileSync('git', ['-C', repo, ...args], {
    encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], timeout: 120000,
    env: { ...process.env, GIT_AUTHOR_DATE: '2000-01-01T00:00:00Z', GIT_COMMITTER_DATE: '2000-01-01T00:00:00Z' },
  }).trim();
  const write = (file, data) => {
    const dst = path.join(repo, file); fs.mkdirSync(path.dirname(dst), { recursive: true }); fs.writeFileSync(dst, data);
  };
  const commit = message => { git('add', '-A'); git('commit', '-qm', message); return git('rev-parse', 'HEAD'); };
  try {
    git('init', '-q', '--initial-branch=fixture');
    git('config', 'user.email', 'fixture@example.invalid'); git('config', 'user.name', 'fixture');
    git('config', 'core.autocrlf', 'false');
    const big = fakeGlb(25 * MiB + 1), lite = fakeGlb(300), small = fakeGlb(200);
    const expectedHash = createHash('sha256').update(big).digest('hex');
    for (const root of ['assets', 'assets_lite']) {
      write(`${root}/big.glb`, root === 'assets' ? big : lite);
      for (const name of ['small', 'removed', 'blocked']) write(`${root}/${name}.glb`, small);
    }
    const storageSha = commit('fixture storage');
    // Prepare the missing-lite negative with the same immutable full blob.
    git('rm', '-q', 'assets_lite/small.glb');
    const missingLiteSha = commit('fixture missing lite');
    git('rm', '-rq', 'assets', 'assets_lite');
    write('index.html', '<!doctype html><script type="module" src="js/main.js"></script>\n');
    const main = "import './assets.js'; import './world.js'; import './vehicles.js'; import './lm/registry.js';\n";
    write('js/main.js', main);
    write('js/world.js', "export const W = ['assets/big.glb', 'assets/small.glb', 'assets/removed.glb', 'assets/blocked.glb'];\n");
    write('js/vehicles.js', 'export const V = [];\n');
    write('js/glbparts.js', 'export const GLB_PART_BYTES = 24 * 1024 * 1024;\n');
    write('js/lm/registry.js', 'export const LM_REPLACES = {};\n');
    const assetSource = (pin, oversize = true) => `import './glbparts.js';\nconst ASSETS_SHA = '${pin}';\nconst OVERSIZE = new Set([${oversize ? "'assets/big.glb'" : ''}]);\nexport const IP_REMOVED = new Set(['removed'].map((n) => 'assets/' + n + '.glb'));\nexport const U = [ASSETS_SHA, OVERSIZE];\n`;
    const manifest = { include: [{ glob: 'index.html' }, { glob: 'js/**/*.js' }] };
    write('js/assets.js', assetSource(storageSha));
    write('tools/pages_manifest.json', JSON.stringify(manifest));
    write('tools/release_ban.json', JSON.stringify({ ids: ['blocked'], fromIpRemoved: true, fromLmReplaces: true, pending: { blocked: 'fixture' } }));
    const codeSha = commit('fixture code');
    // An uncommitted pin, source edge and file must not affect HEAD or output.
    write('js/assets.js', 'invalid uncommitted pin\n');
    write('js/main.js', "import './uncommitted-missing.js';\n");
    write('js/uncommitted.js', 'export const U = true;\n');
    const p = planBuild({ repo, commit: 'HEAD' });
    assert.deepEqual(p.errors, []);
    assert.equal(p.sha, codeSha); assert.equal(p.assetsSha, storageSha); assert.equal(p.partBytes, GLB_PART_BYTES);
    assert.equal(GLB_PART_BYTES, 24 * MiB); assert.equal(p.rules.limits.maxFileBytes, 25 * MiB);
    assert.deepEqual(p.split.map(s => [s.path, s.bytes, s.parts]), [['assets/big.glb', big.length,
      [['assets/big.glb.part0', 24 * MiB], ['assets/big.glb.part1', MiB + 1]]]]);
    const paths = new Set(p.plan.map(e => e.path));
    for (const name of ['removed', 'blocked']) for (const root of ['assets', 'assets_lite'])
      assert.ok(![...paths].some(p => p.startsWith(`${root}/${name}.glb`)), 'IP_REMOVED and release bans include parts and twins');
    assert.ok(p.skippedIp.includes('assets/removed.glb'));
    assert.ok(p.skippedRelease.includes('assets/blocked.glb'));
    assert.ok(!paths.has('assets/big.glb')); assert.ok(paths.has('assets_lite/big.glb'));
    assert.ok(paths.has('assets/small.glb') && paths.has('assets_lite/small.glb'));
    assert.ok(!paths.has('js/uncommitted.js')); assert.deepEqual(p.unreferenced, []);
    assert.ok(p.plan.every(e => e.size <= 25 * MiB));
    const result = buildPages({ repo, commit: 'HEAD', out });
    assert.equal(result.sha, codeSha);
    assert.ok(fs.readFileSync(path.join(out, 'assets_lite/big.glb')).equals(lite));
    assert.ok(fs.readFileSync(path.join(out, 'assets/small.glb')).equals(small));
    const files = ['assets/big.glb.part0', 'assets/big.glb.part1'];
    const hash = createHash('sha256');
    for (const [i, file] of files.entries()) {
      const bytes = fs.readFileSync(path.join(out, file)); hash.update(bytes);
      assert.equal(bytes.length, i === 0 ? 24 * MiB : MiB + 1);
      assert.ok(bytes.equals(big.subarray(i * GLB_PART_BYTES, Math.min(big.length, (i + 1) * GLB_PART_BYTES))));
    }
    assert.equal(hash.digest('hex'), expectedHash);
    assert.ok(Buffer.from(joinGlbParts(files.map(f => ab(fs.readFileSync(path.join(out, f)))), GLB_PART_BYTES)).equals(big));
    const marker = JSON.parse(fs.readFileSync(out + '.build.json'));
    assert.equal(marker.sha, codeSha); assert.equal(marker.assetsSha, storageSha);
    assert.equal(marker.partBytes, 24 * MiB); assert.equal(marker.split[0].sha256, expectedHash);
    assert.deepEqual(marker.split[0].parts, p.split[0].parts);
    assert.ok(!marker.files.some(([f]) => f === 'assets/big.glb' || f === 'js/uncommitted.js'));
    assert.match(fs.readFileSync(path.join(out, '_headers'), 'utf8'), /X-Robots-Tag: noindex, nofollow/);
    assert.equal(fs.readFileSync(path.join(out, 'robots.txt'), 'utf8'), 'User-agent: facebookexternalhit\nUser-agent: Facebot\nUser-agent: Twitterbot\nUser-agent: TelegramBot\nUser-agent: Discordbot\nUser-agent: WhatsApp\nUser-agent: LinkedInBot\nUser-agent: Slackbot\nUser-agent: ZaloBot\nUser-agent: Zalo\nAllow: /\n\nUser-agent: *\nDisallow: /\n');
    assert.equal(JSON.parse(fs.readFileSync(path.join(out, 'version.json'))).sha, codeSha);
    const parts = splitPlan('assets/big.glb', big.length, GLB_PART_BYTES);
    assert.deepEqual(verifyParts(big, parts, 25 * MiB), []);
    assert.ok(verifyParts(big, parts.slice(0, 1), 25 * MiB).some(e => /tổng/.test(e)));
    assert.ok(verifyParts(big.subarray(0, big.length - 1), parts, 25 * MiB).some(e => /header|tổng/.test(e)));
    big.write('JUNK', 0);
    assert.ok(verifyParts(big, parts, 25 * MiB).some(e => /magic/.test(e)));
    assert.throws(() => joinGlbParts([ab(big.subarray(0, GLB_PART_BYTES)), ab(big.subarray(GLB_PART_BYTES))], GLB_PART_BYTES), /magic/);
    big.writeUInt32LE(0x46546c67, 0);
    big.writeUInt32LE(big.length + 1, 8);
    assert.ok(verifyParts(big, parts, 25 * MiB).some(e => /header/.test(e)));
    big.writeUInt32LE(big.length, 8);
    assert.throws(() => joinGlbParts([ab(big.subarray(0, GLB_PART_BYTES))], GLB_PART_BYTES), /2/);
    assert.throws(() => joinGlbParts([ab(big.subarray(0, GLB_PART_BYTES)), ab(big.subarray(GLB_PART_BYTES, big.length - 1))], GLB_PART_BYTES), /phần 1/);
    assert.deepEqual(checkOutput([{ path: 'assets/limit.glb', size: 25 * MiB }], rules), []);
    assert.match(checkOutput([{ path: 'assets/limit.glb', size: big.length }], rules).join('\n'), /MiB/);
    // Restore committed source before independent refusal cases. No valid build
    // can be replaced by any failed plan; compare the published marker each time.
    git('restore', '--', 'js/assets.js', 'js/main.js'); fs.rmSync(path.join(repo, 'js/uncommitted.js'));
    const originalMarker = fs.readFileSync(out + '.build.json');
    const refuse = pattern => {
      const bad = planBuild({ repo, commit: 'HEAD' }); assert.match(bad.errors.join('\n'), pattern);
      assert.throws(() => buildPages({ repo, commit: 'HEAD', out }), pattern);
      assert.ok(fs.readFileSync(out + '.build.json').equals(originalMarker));
    };
    write('js/assets.js', assetSource(storageSha, false)); commit('fixture unlisted oversize');
    refuse(/big\.glb.*MiB/);
    write('js/assets.js', assetSource(missingLiteSha)); commit('fixture pin missing lite');
    refuse(/assets_lite\/small\.glb thiếu/);
    write('js/assets.js', assetSource('0000000000000000000000000000000000000000')); commit('fixture missing pin');
    refuse(/ASSETS_SHA.*không có ở local/);
    write('js/assets.js', assetSource(storageSha)); write('js/main.js', main + "import './missing.js';\n"); commit('fixture missing code edge');
    refuse(/missing\.js.*không có trong bản dựng/);
    write('js/main.js', main); write('audit/fixture.json', '{}');
    write('tools/pages_manifest.json', JSON.stringify({ include: [...manifest.include, { glob: 'audit/**' }] })); commit('fixture denied include');
    refuse(/audit\/fixture\.json.*bị CẤM/);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});
