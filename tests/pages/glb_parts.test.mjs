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
  assert.deepEqual([...ov].sort(), ['assets/baotang.glb', 'assets/lechan.glb', 'assets/quanhoa.glb']);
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

test('client: glbPartURL giữ truy vấn ?v=; nối các phần TRÙNG TỪNG BYTE; phần thiếu / sai cỡ / sai magic → lỗi', async () => {
  assert.equal(glbPartURL('assets/lechan.glb?v=8b8e42c', 0), 'assets/lechan.glb.part0?v=8b8e42c');
  assert.equal(glbPartURL('assets/lechan.glb', 3), 'assets/lechan.glb.part3');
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
  assert.throws(() => joinGlbParts(parts.slice(0, 2), P), /3/);
  assert.throws(() => joinGlbParts([parts[0], parts[1], parts[2].slice(1)], P), /phần 2/);
  assert.throws(() => joinGlbParts([new ArrayBuffer(4)], P), /ngắn/);
  assert.throws(() => joinGlbParts([new ArrayBuffer(16)], P), /magic/);
  // fetchGlbParts qua một fetchFn giả (như Worker): tải part0 trước, rồi các phần còn lại; 404 → reject
  const served = new Map(splitPlan('assets/x.glb', 2500, P).map((x) => [x.path + '?v=abc', ab(b.subarray(x.start, x.end))]));
  const asked = [];
  const fetchFn = async (u) => { asked.push(u); if (!served.has(u)) throw new Error('HTTP 404'); return served.get(u).slice(0); };
  const got = await fetchGlbParts('assets/x.glb?v=abc', fetchFn, P);
  assert.ok(Buffer.from(got).equals(b));
  assert.deepEqual(asked, ['assets/x.glb.part0?v=abc', 'assets/x.glb.part1?v=abc', 'assets/x.glb.part2?v=abc']);
  served.delete('assets/x.glb.part2?v=abc');
  await assert.rejects(fetchGlbParts('assets/x.glb?v=abc', fetchFn, P), /404/);
  await assert.rejects(fetchGlbParts('assets/nothing.glb?v=abc', fetchFn, P), /404/);
});

test('sw.js: các phần GLB (.glb.part<i>?v=<SHA>) là tệp nặng bất biến — cache-first như GLB nguyên tệp', () => {
  const sw = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
  // eslint-disable-next-line no-new-func
  const HEAVY = new Function(sw.match(/^const HEAVY = .*$/m)[0] + '\nreturn HEAVY;')();
  const imm = /\/\\\.glb\(\\\.part\\d\+\)\?\\\?v=\[0-9a-f\]\{7,40\}\$\/i/;
  assert.match(sw, imm);
  for (const u of ['https://h.example/assets/lechan.glb.part0?v=8b8e42c', 'https://h.example/assets/lechan.glb.part12?v=8b8e42c', 'https://h.example/assets/ga.glb?v=8b8e42c', 'https://h.example/assets/ga.glb']) assert.ok(HEAVY.test(u), u);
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
  const lc = p.split.find((s) => s.path === 'assets/lechan.glb');
  assert.ok(lc, 'lechan (đã bỏ khỏi IP_REMOVED 22/10) được chia phần');
  assert.deepEqual(lc.parts.map(([x]) => x), ['assets/lechan.glb.part0', 'assets/lechan.glb.part1']);
  assert.equal(lc.parts.reduce((a, [, n]) => a + n, 0), lc.bytes);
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
