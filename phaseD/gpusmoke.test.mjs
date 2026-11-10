// gpusmoke.test.mjs — thử gpusmoke.mjs không cần GPU/Chrome: lọc kích hoạt, đọc log/tệp việc, cờ ?gfx2, init script WebGL (GL giả),
// phân loại + trừ lỗi base, đọc JSON, xuất cây nhánh + asset hard-link trên kho git TẠM, bản vá + việc làm tiếp (redo.mjs thật và
// đường dự phòng) trên cây hp-world-work giả. Chạy: node --test gpusmoke.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import * as G from './gpusmoke.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url)).replace(/\\/g, '/');
const REAL_REDO = `${HERE}/box/redo.mjs`;
const made = [];
test.after(() => { for (const d of made) fs.rmSync(d, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); });
const tmp = (p) => { const d = fs.mkdtempSync(path.join(os.tmpdir(), p)).replace(/\\/g, '/'); made.push(d); return d; };
const sh = (cwd, ...args) => { const r = spawnSync('git', ['-C', cwd, '-c', 'user.name=t', '-c', 'user.email=t@t', '-c', 'core.autocrlf=false', ...args], { encoding: 'utf8' }); if (r.status !== 0) throw new Error(`git ${args.join(' ')}: ${r.stderr}`); return r.stdout.trim(); };
const write = (f, s) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, s); };

// ------------------------------------------------------------ log / tệp việc / lọc
test('parseDoneEvents: chỉ rc 0|1, offset theo byte, bỏ dòng dở', () => {
  const pre = 'STALL ờ tiếng Việt\n';
  const txt = `${pre}BOXQ_DONE 280-XB8c1FF rc=0  17:59 (vps)\nBOXQ_DONE 004b-XB10bB rc=1  12:15 (vps2)\nBOXQ_DONE 09-X rc=2 1:00\nBOXQ_DONE 09-PART rc=0`;
  const { events, consumed } = G.parseDoneEvents(Buffer.from(txt), 100);
  assert.deepEqual(events.map((e) => [e.file, e.rc, e.tag]), [['280-XB8c1FF', 0, 'XB8c1FF'], ['004b-XB10bB', 1, 'XB10bB']]);
  assert.equal(events[0].offset, 100 + Buffer.byteLength(pre));
  assert.equal(Buffer.from(txt).subarray(events[1].offset - 100).toString().startsWith('BOXQ_DONE 004b-XB10bB'), true);
  assert.equal(consumed, Buffer.from(txt).lastIndexOf(0x0a) + 1);   // dòng cuối chưa có \n: để lượt sau
});
test('tag/ARGS/log của việc hộp', () => {
  assert.equal(G.tagOfFile('266b-E5bF'), 'E5bF'); assert.equal(G.tagOfFile('09-XB10bFUFU'), 'XB10bFUFU');
  const job = 'NEED_MB=7168\nCPUS=4\nARGS=(--repo C:/r --base noibo --task-file C:/w/phaseD/jobs/X.md --tag X --model gpt-6.1-sol --attach C:/w/box-attach/X-in --attach C:/w/box-attach/primer)\n# chú thích\n';
  const a = G.parseJobArgs(job);
  assert.equal(a.base, 'noibo'); assert.equal(a.taskFile, 'C:/w/phaseD/jobs/X.md'); assert.equal(a.tag, 'X'); assert.equal(a.model, 'gpt-6.1-sol');
  assert.deepEqual(a.attach, ['C:/w/box-attach/X-in', 'C:/w/box-attach/primer']);
  assert.equal(G.baseShaFromLog('{\n "base": "f581b8d87d34d074eac5c716eb22202ede3ba750",\n "base": "aaaa"'), 'f581b8d87d34d074eac5c716eb22202ede3ba750');
  assert.equal(G.baseShaFromLog('"base": "noibo"'), null);
  assert.equal(G.branchFromLog('"branch": null'), null); assert.equal(G.branchFromLog('"branch": "box/X"'), 'box/X'); assert.equal(G.branchFromLog('{}'), undefined);
});
test('lọc tệp thấy được trong game', () => {
  for (const p of ['js/gfx/kits/runtime.js', 'css/hud.css', 'index.html', 'content/gfx/look.json', 'lib/three.module.js', 'shaders/water.glsl', 'js/x.frag'])
    assert.equal(G.isGameVisible(p), true, p);
  for (const p of ['docs/XB2c_REPORT.md', 'tools/qa/shoot.mjs', 'tests/gfx_kits.test.mjs', 'server/src/x.js', 'tools/shaders/a.glsl', 'docs/shaders/a.frag', 'KNOWLEDGE.md', 'jsx/a.js', 'audit/x.png', 'phaseD/x.js'])
    assert.equal(G.isGameVisible(p), false, p);
  assert.deepEqual(G.gameFiles(['docs/a.md', 'js/a.js', 'tools/b.mjs']), ['js/a.js']);
});
test('cờ ?gfx2 từ đặc tả + ma trận cấu hình + URL', () => {
  const spec = 'Run with `?gfx2=kits` at TIER 3 and `&gfx2=1`; also gfx2=kits again, gfx2=0 (off), gfx2=street,veg. and trees.gfx2=api, gfx2=bogus, gfx2street=nowires';
  const known = G.knownGfx2("export const GFX2_NAMES = Object.freeze(['core','grade','kits','street','veg']);");
  assert.deepEqual(known, ['core', 'grade', 'kits', 'street', 'veg']);
  assert.deepEqual(G.gfx2Flags([spec], 4, known), ['kits', '1', 'street,veg']);
  assert.deepEqual(G.gfx2Flags([spec], 4, null), ['kits', '1', 'street,veg', 'bogus']);
  assert.deepEqual(G.gfx2Flags([spec], 2, known), ['kits', '1']);
  const m = G.matrix(['kits', 'street,veg'], [3, 1]);
  assert.deepEqual(m.map((c) => c.id), ['t3-default', 't1-default', 't3-gfx2-kits', 't1-gfx2-kits', 't3-gfx2-street+veg', 't1-gfx2-street+veg']);
  assert.equal(G.buildUrl(5555, m[2]), 'http://127.0.0.1:5555/index.html?qa=1&qaTier=3&time=10:00&timefreeze=1&gfx2=kits');
  assert.equal(G.buildUrl(5555, m[1]), 'http://127.0.0.1:5555/index.html?qa=1&qaTier=1&time=10:00&timefreeze=1');
});
test('tệp bật + tham số dòng lệnh', () => {
  assert.equal(G.parseEnabled(''), null); assert.equal(G.parseEnabled('yes'), null);
  assert.deepEqual(G.parseEnabled('laptop\n'), { mode: 'laptop', slot: 'igpu' });
  assert.deepEqual(G.parseEnabled('Laptop dgpu'), { mode: 'laptop', slot: 'dgpu' });
  assert.deepEqual(G.parseEnabled('mac'), { mode: 'mac', slot: 'igpu' });
  assert.deepEqual(G.parseCli(['--once', 'XB2c', '--no-redo', '--gpu-wait-sec', '120', '--gpu', 'dgpu']), { once: 'XB2c', noRedo: true, gpuWaitMs: 120000, gpu: 'dgpu' });
  assert.throws(() => G.parseCli(['--once']), /thiếu giá trị/);
  assert.throws(() => G.parseCli(['--once', 'a;b']), /tag lạ/);
  assert.throws(() => G.parseCli(['--bogus']), /tham số lạ/);
});

// ------------------------------------------------------------ init script trong trang (GL giả)
function fakeWindow() {
  const store = {}, listeners = {};
  class GL {}
  GL.prototype.linkProgram = function (p) { p.linked = true; };
  GL.prototype.getProgramParameter = function (p, n) { if (p.deleted) return null; if (n === 0x8B82) return p.ok; if (n === 0x8B89) return p.attribs.length; return 0; };
  GL.prototype.getActiveAttrib = function (p, i) { return p.attribs[i]; };
  GL.prototype.getProgramInfoLog = function (p) { return p.log || ''; };
  GL.prototype.getAttachedShaders = function () { return [{ log: 'ERROR: 0:12: kitGlow' }]; };
  GL.prototype.getShaderInfoLog = function (s) { return s.log; };
  GL.prototype.getShaderParameter = function (s, n) { return n === 0x8B81 ? s.ok : 0; };
  GL.prototype.deleteProgram = function (p) { p.deleted = true; };
  GL.prototype.getExtension = function (n) { const gl = this; return n === 'WEBGL_lose_context' ? { loseContext() { gl.canvas.l.webglcontextlost(); } } : null; };
  class Canvas { constructor() { this.l = {}; } getContext() { return {}; } addEventListener(t, f) { this.l[t] = f; } }
  const w = { WebGLRenderingContext: GL, WebGL2RenderingContext: class extends GL {}, HTMLCanvasElement: Canvas,
    localStorage: { setItem: (k, v) => { store[k] = v; } }, addEventListener: (t, f) => { listeners[t] = f; } };
  return { w, store, listeners, GL, Canvas };
}
const vec = (name) => ({ name, type: 0x8B52, size: 1 });
test('init script: link hỏng, > 16 vị trí attribute, xoá trước khi quét, mất context, sự kiện vào game', () => {
  const { w, store, listeners, GL, Canvas } = fakeWindow();
  new Function('window', G.initScript(G.config()))(w);   // đúng chuỗi gửi cho Chrome (toString tự đủ)
  assert.ok(w.__gpusmoke);
  assert.deepEqual(JSON.parse(store['hp3d.appearance.v1']), { gender: 'male' });
  const gl = new w.WebGL2RenderingContext();
  const bad = { ok: false, attribs: [], log: 'Too many attributes (kitGlow)' };
  gl.linkProgram(bad); assert.equal(gl.getProgramParameter(bad, 0x8B82), false);   // three.js checkShaderErrors
  const instanced = { ok: true, attribs: [{ name: 'instanceMatrix', type: 0x8B5C, size: 1 }, ...Array.from({ length: 13 }, (_, i) => vec(`a${i}`)), { name: 'gl_VertexID', type: 0x1404, size: 1 }] };
  const fits = { ok: true, attribs: [{ name: 'instanceMatrix', type: 0x8B5C, size: 1 }, ...Array.from({ length: 12 }, (_, i) => vec(`b${i}`))] };
  const dying = { ok: true, attribs: [{ name: 'bones', type: 0x8B5C, size: 5 }] };   // mat4[5] = 20
  for (const p of [instanced, fits, dying]) gl.linkProgram(p);
  gl.deleteProgram(dying);   // bị xoá trước khi quét vẫn phải được kiểm
  const cv = new Canvas(); cv.getContext('webgl2'); cv.l.webglcontextlost();   // GPU reset: ghi
  const cv2 = new Canvas(); cv2.getContext('webgl'); const gl2 = new w.WebGLRenderingContext(); gl2.canvas = cv2;
  gl2.getExtension('WEBGL_lose_context').loseContext();   // trang tự xin mất context (forceContextLoss / canvas thăm dò): bỏ qua
  listeners['hp3d:world-started']();
  const r = w.__gpusmoke.sweep();
  const kinds = r.events.map((e) => e.kind);
  assert.equal(kinds.filter((k) => k === 'shader-link').length, 1);
  assert.match(r.events.find((e) => e.kind === 'shader-link').msg, /Too many attributes \(kitGlow\)[\s\S]*ERROR: 0:12/);
  const budget = r.events.filter((e) => e.kind === 'attrib-budget').map((e) => e.msg);
  assert.equal(budget.length, 2);
  assert.match(budget[0], /uses 20 vertex attribute locations > 16.*bonesx20/);   // xoá trước ⇒ ghi trước
  assert.match(budget[1], /uses 17 vertex attribute locations > 16.*instanceMatrixx4/);
  assert.equal(kinds.filter((k) => k === 'context-lost').length, 1); assert.equal(r.lost, 1);
  assert.equal(r.maxLocs, 20); assert.equal(r.programs, 4); assert.ok(r.started > 0);
  // quét lại không ghi trùng; init chạy lần 2 (khung con) không bọc chồng
  new Function('window', G.initScript(G.config()))(w);
  assert.equal(w.__gpusmoke.sweep().events.length, r.events.length);
  assert.equal(GL.prototype.__gpusmoke, true);
});

// ------------------------------------------------------------ phân loại / kết luận / JSON
test('collectErrors: phân loại, bỏ nhiễu, gộp trùng', () => {
  const errs = G.collectErrors([
    { kind: 'console', msg: 'THREE.WebGLProgram: Shader Error 0 - VALIDATE_STATUS false' },
    { kind: 'console', msg: 'Failed to load resource: the server responded with a status of 404 (File not found)' },
    { kind: 'console', msg: "WebSocket connection to 'ws://127.0.0.1:8787/' failed" },
    { kind: 'shader-link', msg: 'LINK_STATUS false: Too many attributes (kitGlow)' },
    { kind: 'pageerror', msg: "TypeError: Cannot read properties of undefined (reading 'x') @ at f (http://127.0.0.1:51234/js/a.js:10:5)" },
    { kind: 'pageerror', msg: "TypeError: Cannot read properties of undefined (reading 'x') @ at f (http://127.0.0.1:60000/js/a.js:10:5)" },
    { kind: 'http', msg: '404 /assets_lite/x.glb' },
  ]);
  assert.deepEqual(errs.map((e) => e.kind), ['shader', 'attribs', 'pageerror', 'http']);
  assert.equal(errs.find((e) => e.kind === 'pageerror').count, 2);
  assert.doesNotMatch(errs.find((e) => e.kind === 'pageerror').msg, /127\.0\.0\.1/);
});
const run = (id, errors, startedMs = 1000, extra = {}) => ({ id, startedMs, renderer: 'ANGLE (NVIDIA GeForce RTX 4060 Laptop GPU Direct3D11)', errors: G.collectErrors(errors), ...extra });
test('finalize: trừ lỗi base, pass/fail/error', () => {
  const runs = [run('t3-default', [{ kind: 'http', msg: '404 /a.glb' }, { kind: 'pageerror', msg: 'TypeError: boom' }]), run('t1-default', [{ kind: 'pageerror', msg: 'TypeError: boom' }])];
  const base = [run('t3-default', [{ kind: 'http', msg: '404 /a.glb' }]), run('t1-default', [])];
  const f = G.finalize(runs, base);
  assert.equal(f.verdict, 'fail'); assert.equal(f.errorCount, 1);
  assert.deepEqual(f.errors[0].configs, ['t3-default', 't1-default']);
  assert.equal(runs[0].preexisting.length, 1);
  assert.equal(G.finalize([run('t3-default', [{ kind: 'http', msg: '404 /a.glb' }])], [run('t3-default', [{ kind: 'http', msg: '404 /a.glb' }])]).verdict, 'pass');
  const st = (id) => run(id, [{ kind: 'start-timeout', msg: 'game did not reach the started state within 120 s' }], null);
  assert.equal(G.finalize([st('t3-default')], [st('t3-default')]).verdict, 'error');   // base cũng không vào ⇒ không kết luận
  assert.equal(G.finalize([st('t3-default')]).verdict, 'fail');
  assert.match(G.finalize([run('t3-default', [], 1000, { renderer: 'ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device))' })]).reason, /not a real GPU/);
  // cấu hình hỏng vì khung thử: không có lỗi thật ⇒ error (không được nói pass); có lỗi thật ở cấu hình khác ⇒ fail
  const h = () => run('t1-default', [], null, { harness: 'static server dropped connections twice (net::ERR_CONNECTION_REFUSED /js/bootguard.js)' });
  const fh = G.finalize([run('t3-default', []), h()]);
  assert.equal(fh.verdict, 'error'); assert.match(fh.reason, /^harness: static server dropped/);
  assert.equal(G.finalize([run('t3-default', [{ kind: 'pageerror', msg: 'TypeError: x' }]), h()]).verdict, 'fail');
  assert.equal(G.NET_FLAKE.test('net::ERR_CONNECTION_REFUSED /js/bootguard.js'), true);
  assert.equal(G.NET_FLAKE.test('net::ERR_FILE_NOT_FOUND /js/x.js'), false);
});
test('parseSmokeJson: đọc đúng, từ chối sai khuôn', () => {
  const runs = [run('t3-gfx2-kits', [{ kind: 'shader-link', msg: 'Too many attributes (kitGlow)' }])];
  const j = { tag: 'XB2c', sha: 'abc', verdict: 'fail', runs, ...G.finalize(runs) };
  const s = G.parseSmokeJson(JSON.stringify(j));
  assert.equal(s.verdict, 'fail'); assert.equal(s.errorCount, 1); assert.equal(s.errors[0].kind, 'attribs'); assert.deepEqual(s.errors[0].configs, ['t3-gfx2-kits']);
  assert.match(s.renderer, /RTX 4060/);
  assert.throws(() => G.parseSmokeJson('{"tag":"x","verdict":"maybe","runs":[],"errors":[],"errorCount":0}'), /verdict lạ/);
  assert.throws(() => G.parseSmokeJson('{"tag":"x","verdict":"fail","runs":[],"errors":[],"errorCount":2}'), /errorCount khác/);
  assert.throws(() => G.parseSmokeJson('{"verdict":"pass"}'), /thiếu tag/);
  assert.throws(() => G.parseSmokeJson('not json'));
});
test('releaseDecision: chờ soát / gộp ⇒ xếp / không gộp ⇒ giữ cho người điều phối / bỏ khi F, FU, ADV_SKIP, ABANDON', () => {
  const D = (logSlice, x = {}) => G.releaseDecision({ logSlice, tag: 'X', ...x });
  assert.equal(D('ADV_START X 10:00 (auto)\n').action, 'wait');
  assert.equal(D('ADV_DONE X rc=1 cost=0.1 10:00\n').action, 'wait');
  assert.equal(D('ADV_DONE XB rc=0 cost=1 10:00\n').action, 'wait');   // tag khác
  assert.deepEqual(D('NOIBO_MERGED X abc 10:00\nADV_DONE X rc=0 cost=1 10:05\n'), { action: 'release', merged: true });
  // soát xong mà KHÔNG gộp (loại A / REDO_NEEDED): người điều phối vốn tự viết việc làm lại ⇒ không tự xếp thêm một bản
  assert.equal(D('ADV_DONE X rc=0 cost=1 10:00\n').action, 'hold');
  assert.equal(D('REDO_NEEDED X cần G9 trước\nADV_DONE X rc=0 10:00\n').action, 'hold');
  assert.equal(D('ADV_DONE X rc=0 10:00\n', { queueNames: ['09-XF.job'] }).action, 'drop');
  // gộp kèm việc theo sau 09-XFU.job (hay jobs/X-FOLLOWUP.md) ⇒ bỏ (đưa JSON cho XFU), không chạy song song với FU
  assert.match(D('NOIBO_MERGED X a 10:00\n', { queueNames: ['09-XFU.job', '09-XF.log'] }).reason, /follow-up 09-XFU\.job/);
  assert.match(D('NOIBO_MERGED X a 10:00\n', { followup: true }).reason, /X-FOLLOWUP\.md/);
  assert.equal(D('NOIBO_MERGED X a 10:00\n', { queueNames: ['09-XFUB.job'] }).action, 'release');
  assert.equal(D('ABANDON X lý do 10:00\n').action, 'drop');
  // ADV_SKIP (thay thế, chỉ báo cáo QA) ⇒ bỏ, KHÔNG xếp việc làm lại tốn tiền
  assert.deepEqual(D('ADV_SKIP X thay bằng X2 (đã gộp) 10:00\n'), { action: 'drop', reason: 'ADV_SKIP X (thay thế / chỉ báo cáo / bỏ soát)' });
  assert.equal(D('ADV_SKIP X2 x 10:00\n').action, 'wait');
});
test('releaseDecision song sinh (twins.json): bản kia gộp ⇒ bỏ (cả khi gộp TRƯỚC BOXQ_DONE); bản kia chưa xong ⇒ chờ; cả hai không gộp ⇒ giữ', () => {
  const twins = [['A', 'AB'], ['Q', 'QB']], D = (tag, logSlice, fullLog = null) => G.releaseDecision({ logSlice, fullLog, tag, twins });
  assert.deepEqual(D('A', 'NOIBO_MERGED AB s 10:00\nADV_DONE A rc=0 10:10\n'), { action: 'drop', reason: 'song sinh AB đã gộp' });
  assert.equal(D('AB', 'x\n', 'NOIBO_MERGED A s 09:00\nBOXQ_DONE 09b-AB rc=0 10:00\nx\n').action, 'drop');   // gộp trước BOXQ_DONE của AB
  // A soát xong không gộp, AB chưa có kết quả (twinpick thả AB cho soát) ⇒ chờ
  assert.deepEqual(D('A', 'ADV_DONE A rc=0 10:10\n'), { action: 'wait', twin: 'AB' });
  assert.deepEqual(D('A', 'TWIN_HOLD A twin-won-B 10:00 (twinpick)\n'), { action: 'wait', twin: 'AB' });
  assert.equal(D('A', 'ADV_DONE A rc=0 10:10\nADV_DONE AB rc=0 11:00\n').action, 'hold');
  assert.deepEqual(D('AB', 'NOIBO_MERGED AB s 10:00\n'), { action: 'release', merged: true });
});

// ------------------------------------------------------------ kho git tạm + cây hp-world-work giả
function fixture() {
  const repo = tmp('gsrepo-'), work = tmp('gswork-');
  sh(repo, 'init', '-q', '-b', 'main');
  // nhánh asset
  write(`${repo}/assets/big.glb`, 'GLB-FULL'); write(`${repo}/assets_lite/big.glb`, 'GLB-LITE'); write(`${repo}/assets/fonts/f.woff2`, 'FROM-STORE');
  sh(repo, 'add', '-A'); sh(repo, 'commit', '-qm', 'assets'); const assetsSha = sh(repo, 'rev-parse', 'HEAD');
  sh(repo, 'branch', 'assets-storage');
  sh(repo, 'rm', '-rq', 'assets', 'assets_lite');
  // nền
  write(`${repo}/js/assets.js`, `export const ASSETS_SHA = '${assetsSha}';\n`);
  write(`${repo}/js/gfx/flags.js`, "export const GFX2_NAMES = Object.freeze(['core','kits','street']);\n");
  write(`${repo}/index.html`, '<!doctype html><title>x</title>\n'); write(`${repo}/assets/fonts/f.woff2`, 'TRACKED');
  write(`${repo}/audit/huge.txt`, 'audit'); write(`${repo}/docs/a.md`, 'doc\n');
  sh(repo, 'add', '-A'); sh(repo, 'commit', '-qm', 'base'); const base = sh(repo, 'rev-parse', 'HEAD');
  sh(repo, 'branch', 'noibo');
  // nhánh hộp: đổi js + thêm tệp nhị phân + symlink (phải bị bỏ khi xuất)
  sh(repo, 'checkout', '-qb', 'box/T');
  write(`${repo}/js/kits.js`, 'export const k = 1;\n'); fs.writeFileSync(`${repo}/js/bin.dat`, Buffer.from([0, 1, 2, 255, 0, 7]));
  sh(repo, 'add', '-A');
  const blob = spawnSync('git', ['-C', repo, 'hash-object', '-w', '--stdin'], { input: '../../secret', encoding: 'utf8' }).stdout.trim();
  sh(repo, 'update-index', '--add', '--cacheinfo', `120000,${blob},js/link.js`);
  sh(repo, 'commit', '-qm', 'box T'); const sha = sh(repo, 'rev-parse', 'HEAD');
  // nhánh hộp chỉ tài liệu
  sh(repo, 'checkout', '-q', base); sh(repo, 'checkout', '-qb', 'box/D'); write(`${repo}/docs/b.md`, 'x\n'); sh(repo, 'add', '-A'); sh(repo, 'commit', '-qm', 'docs');
  sh(repo, 'checkout', '-q', 'main'); sh(repo, 'reset', '-q', '--hard', base);
  // hp-world-work giả
  const pd = `${work}/phaseD`;
  for (const d of ['box/queue-vps', 'box/queue-vps2', 'box/queue2', 'box/queue', 'jobs/queue']) fs.mkdirSync(`${pd}/${d}`, { recursive: true });
  write(`${work}/box-attach/primer/PROJECT_PRIMER.md`, 'primer'); write(`${work}/box-attach/T-in/note.md`, 'Also try ?gfx2=street and gfx2=nope.\n');
  write(`${pd}/jobs/T.md`, '# T\nRender kits with `?gfx2=kits` at TIER 3 and 1.\n'); write(`${pd}/jobs/D.md`, '# D docs\n');
  const args = (tag) => `ARGS=(--repo ${repo} --base noibo --task-file ${pd}/jobs/${tag}.md --tag ${tag} --model gpt-6.1-sol --effort max --timeout-min 300 --cpus 4 --memory 6656m --work-mb 2560 --exclude audit --assets lite --deps both --attach ${work}/box-attach/T-in --attach ${work}/box-attach/primer)`;
  write(`${pd}/box/queue-vps/280-T.done`, `NEED_MB=6656\nCPUS=4\n${args('T')}\n`);
  write(`${pd}/box/queue-vps/280-T.log`, `{\n "base": "${base}",\n "branch": "box/T",\n "out": "x"\n}\n`);
  write(`${pd}/box/queue-vps2/09-D.done`, `NEED_MB=6656\nCPUS=4\n${args('D')}\n`);
  write(`${pd}/box/queue-vps2/09-D.log`, `{\n "base": "${base}",\n "branch": "box/D"\n}\n`);
  write(`${pd}/box/queue-vps2/09-N.done`, `NEED_MB=6656\nCPUS=4\n${args('N')}\n`);
  write(`${pd}/box/queue-vps2/09-N.log`, '{\n "branch": null\n}\n');
  write(`${pd}/final_gate.log`, 'START\nBOXQ_DONE 280-T rc=0  10:00 (vps)\n');
  const cfg = G.config({ work, repo, redoPath: REAL_REDO });
  return { repo, work, pd, cfg, base, sha, assetsSha };
}

test('planEvent: nhánh game / chỉ tài liệu / không nhánh / chưa có nhánh', () => {
  const { cfg, base, sha } = fixture();
  const p = G.planEvent(cfg, { file: '280-T', rc: 0, offset: 6 });
  assert.equal(p.tag, 'T'); assert.equal(p.sha, sha); assert.equal(p.base, base); assert.equal(p.eventOffset, 6);
  assert.deepEqual(p.game.sort(), ['js/bin.dat', 'js/kits.js', 'js/link.js']);
  assert.deepEqual(p.flags, ['kits', 'street']);   // đặc tả + .md trong đính kèm; "nope" không có trong GFX2_NAMES của nhánh
  assert.equal(p.job.lane, 'vps');
  assert.match(G.planEvent(cfg, { file: '09-D', rc: 0 }).skip, /no game-visible change/);
  assert.equal(G.planEvent(cfg, { file: '09-D', rc: 0 }, { force: true }).skip, undefined);
  assert.match(G.planEvent(cfg, { file: '09-N', rc: 1 }).skip, /made no branch/);
  write(`${cfg.pd}/box/queue2/01-Q.done`, 'NEED_MB=1\nCPUS=1\nARGS=(--base noibo --tag Q)\n');
  assert.match(G.planEvent(cfg, { file: '01-Q', rc: 0 }).wait, /no branch box\/Q/);
  assert.match(G.planEvent(cfg, { file: '01-ZZ', rc: 0 }).skip, /no job file/);
  assert.equal(G.findJobFileByTag(cfg, 'T'), '280-T');
});
test('exportTree + asset ghim hard-link: bỏ audit/symlink, giữ tệp nhánh, không đụng kho', () => {
  const { cfg, repo, sha, assetsSha } = fixture();
  const before = sh(repo, 'status', '--porcelain'), wtBefore = sh(repo, 'worktree', 'list');
  const dir = `${cfg.root}/T`;
  const r = G.prepareTree(cfg, sha, dir);
  assert.equal(fs.readFileSync(`${dir}/js/kits.js`, 'utf8'), 'export const k = 1;\n');
  assert.deepEqual([...fs.readFileSync(`${dir}/js/bin.dat`)], [0, 1, 2, 255, 0, 7]);
  assert.equal(fs.existsSync(`${dir}/audit`), false);
  assert.equal(fs.existsSync(`${dir}/js/link.js`), false); assert.match(r.skipped.join(), /120000 js\/link\.js/);
  assert.equal(r.assets.sha, assetsSha);
  assert.equal(fs.readFileSync(`${dir}/assets/big.glb`, 'utf8'), 'GLB-FULL'); assert.equal(fs.readFileSync(`${dir}/assets_lite/big.glb`, 'utf8'), 'GLB-LITE');
  assert.equal(fs.readFileSync(`${dir}/assets/fonts/f.woff2`, 'utf8'), 'TRACKED');   // tệp nhánh thắng asset kho
  assert.ok(fs.statSync(`${dir}/assets/big.glb`).nlink >= 2, 'hard-link, không chép');
  assert.equal(r.assets.linked, 2); assert.equal(r.assets.kept, 1);
  assert.ok(fs.existsSync(`${cfg.root}/assets/${assetsSha}/.complete`));
  assert.equal(sh(repo, 'status', '--porcelain'), before); assert.equal(sh(repo, 'worktree', 'list'), wtBefore);
  assert.equal(fs.existsSync(`${dir}.index`), false);
  // ASSETS_SHA ngoài nhánh asset ⇒ không lấy
  assert.match(G.assetsShaOf(cfg, sha).sha, /^[0-9a-f]{40}$/);
  assert.match(G.assetsShaOf({ ...cfg }, 'box/D').sha, /^[0-9a-f]{40}$/);
  assert.equal(G.assetsShaFromSource("const ASSETS_SHA = 'abc1234';\nexport const ASSETS_SHA = 'def5678';"), null);
  assert.equal(G.safePath('js/../x'), false); assert.equal(G.safePath('.git/config'), false); assert.equal(G.safePath('a\\b'), false); assert.equal(G.safePath('js/a.js'), true);
});

function failingResult(cfg, plan) {
  const runs = [run('t3-gfx2-kits', [{ kind: 'shader-link', msg: 'LINK_STATUS false: Too many attributes (kitGlow)' }], 30000, { screenshot: `${cfg.out}/T/t3-gfx2-kits.jpg` })];
  return { tag: plan.tag, sha: plan.sha, base: plan.base, mode: 'laptop', runs, ...G.finalize(runs) };
}
const verifySums = (dir) => { for (const l of fs.readFileSync(`${dir}/SHA256SUMS`, 'utf8').trim().split('\n')) { const [h, f] = l.split(' *'); assert.equal(crypto.createHash('sha256').update(fs.readFileSync(`${dir}/${f}`)).digest('hex'), h, f); } };
for (const via of ['redo.mjs', 'fallback']) {
  test(`việc làm tiếp qua ${via}: bản vá áp được, chờ soát, xếp với nền noibo + đính kèm`, { skip: via === 'redo.mjs' && !fs.existsSync(REAL_REDO) ? 'không có box/redo.mjs' : false }, async () => {
    const fx = fixture(); const cfg = via === 'redo.mjs' ? fx.cfg : { ...fx.cfg, redoPath: `${fx.work}/none/redo.mjs` };
    const plan = G.planEvent(cfg, { file: '280-T', rc: 0, offset: 6 });
    const res = failingResult(cfg, plan);
    const p = G.prepareRedo(cfg, res, plan, { outJson: `${cfg.out}/T.json` });
    assert.equal(p.newTag, 'Tc'); assert.equal(p.state, 'prepared');
    const A = `${cfg.attachRoot}/Tc-in`;
    assert.deepEqual(fs.readdirSync(A).sort(), ['GPUSMOKE_T.json', 'SHA256SUMS', 'T.patch', 'orig_T.md']);
    verifySums(A);
    assert.equal(spawnSync('git', ['-C', fx.repo, 'apply', '--check', `${A}/T.patch`]).status, 0, 'bản vá áp được lên nền');
    assert.match(fs.readFileSync(`${A}/T.patch`, 'utf8'), /GIT binary patch/);
    assert.equal(JSON.parse(fs.readFileSync(`${A}/GPUSMOKE_T.json`, 'utf8')).runs[0].screenshot, 't3-gfx2-kits.jpg');
    const spec = fs.readFileSync(`${cfg.jobs}/Tc.md`, 'utf8');
    assert.match(spec, /git apply --3way --whitespace=nowarn \/work\/attach\/Tc-in\/T\.patch/);
    assert.match(spec, /\[attribs\] LINK_STATUS false: Too many attributes \(kitGlow\) — configs: t3-gfx2-kits/);
    assert.match(spec, /STATUS: GO/); assert.doesNotMatch(spec, /npm (ci|install)/);
    // tag đã giữ ⇒ lần sau lấy Tcc
    assert.equal(G.pickNewTag(cfg, 'T'), 'Tcc');
    // chưa soát ⇒ không xếp
    assert.deepEqual(await G.releasePending(cfg), []);
    assert.equal(G.allQueueNames(cfg).some((n) => /-Tc\./.test(n)), false);
    // bộ soát loại ⇒ GIỮ (người điều phối viết việc làm lại của mình), log một lần, không xếp
    write(`${cfg.jobs}/T-REJECT.md`, '# T reject\nHIGH: x\n');
    fs.appendFileSync(cfg.log, 'ADV_START T 10:20 (auto)\nADV_DONE T rc=0 cost=1 10:40 (auto)\n');
    assert.deepEqual(await G.releasePending(cfg), []); assert.deepEqual(await G.releasePending(cfg), []);
    assert.equal(G.allQueueNames(cfg).some((n) => /-Tc\./.test(n)), false);
    assert.equal(fs.readFileSync(cfg.log, 'utf8').match(/^GPU_SMOKE_REDO Tc giữ: T soát xong mà không gộp .*--release T \d\d:\d\d$/gm).length, 1);
    // người điều phối chọn --release ⇒ xếp + đính REJECT
    const [q] = await G.releasePending(cfg, { force: 'T' });
    assert.equal(q.state, 'queued', q.reason); assert.equal(q.via, via);
    const jobFile = `${cfg.pd}/box/queue-vps/09-Tc.job`; assert.equal(q.job.replace(/\\/g, '/'), jobFile);
    const job = fs.readFileSync(jobFile, 'utf8');
    assert.match(job, /^NEED_MB=6656$/m); assert.match(job, /^CPUS=4$/m); assert.doesNotMatch(job, /WAIT_LOG/);
    const a = G.parseJobArgs(job);
    assert.equal(a.tag, 'Tc'); assert.equal(a.base, 'noibo'); assert.equal(a.taskFile, `${cfg.jobs}/Tc.md`); assert.equal(a.model, 'gpt-6.1-sol');
    assert.deepEqual(a.attach.map((x) => path.basename(x)).sort(), ['T-in', 'Tc-in', 'primer']);
    assert.match(job, /--deps both/); assert.match(job, /--assets lite/);
    assert.ok(fs.existsSync(`${A}/T-REJECT.md`)); verifySums(A);
    assert.match(fs.readFileSync(`${cfg.jobs}/Tc.md`, 'utf8'), /REJECTED box\/T/);
    const log = fs.readFileSync(cfg.log, 'utf8');
    assert.match(log, /^QUEUED Tc from T \((redo\.mjs|gpusmoke)\) \d\d:\d\d$/m);
    assert.match(log, new RegExp(`^GPU_SMOKE_REDO Tc xếp ${via.replace('.', '\\.')} làn vps \\(\\+REJECT\\) \\d\\d:\\d\\d$`, 'm'));
    assert.deepEqual(await G.releasePending(cfg), []);   // không xếp lần hai
  });
}
test('việc làm tiếp bị bỏ khi bộ soát mở vòng sửa F; STALL sau 6 giờ khi chưa soát', async () => {
  const fx = fixture(); const cfg = fx.cfg;
  const plan = G.planEvent(cfg, { file: '280-T', rc: 0, offset: 6 });
  G.prepareRedo(cfg, failingResult(cfg, plan), plan);
  // chưa soát quá 6 giờ
  const pf = `${cfg.root}/pending/T.json`, p = JSON.parse(fs.readFileSync(pf, 'utf8')); p.preparedAt -= 7 * 3600000; fs.writeFileSync(pf, JSON.stringify(p));
  await G.releasePending(cfg); await G.releasePending(cfg);
  assert.equal(fs.readFileSync(cfg.log, 'utf8').match(/^STALL gpusmoke Tc: .*--release T \d\d:\d\d$/gm).length, 1);
  write(`${cfg.pd}/box/queue-vps2/09-TF.job`, 'NEED_MB=1\n');
  fs.appendFileSync(cfg.log, 'ADV_DONE T rc=0 cost=1 11:00 (auto)\n');
  const [d] = await G.releasePending(cfg);
  assert.equal(d.state, 'dropped'); assert.match(d.reason, /09-TF\.job/);
  assert.equal(G.allQueueNames(cfg).some((n) => /-Tc\./.test(n)), false);
  assert.match(fs.readFileSync(cfg.log, 'utf8'), /^GPU_SMOKE_REDO Tc bỏ: review opened fix round 09-TF\.job/m);
});
test('--release: xếp ngay không chờ soát', async () => {
  const fx = fixture(); const cfg = { ...fx.cfg, redoPath: `${fx.work}/none/redo.mjs` };
  const plan = G.planEvent(cfg, { file: '280-T', rc: 0, offset: 6 });
  G.prepareRedo(cfg, failingResult(cfg, plan), plan);
  const [q] = await G.releasePending(cfg, { force: 'T' });
  assert.equal(q.state, 'queued'); assert.ok(fs.existsSync(`${cfg.pd}/box/queue-vps/09-Tc.job`));
});
test('fallback từ chối khi đính kèm của việc gốc đã mất', () => {
  const fx = fixture(); const cfg = { ...fx.cfg, redoPath: `${fx.work}/none/redo.mjs` };
  fs.rmSync(`${fx.work}/box-attach/T-in`, { recursive: true });
  const r = G.writeJobFallback(cfg, { from: 'T', newTag: 'Tc', specPath: `${cfg.jobs}/T.md`, attachDir: `${fx.work}/box-attach/primer` });
  assert.equal(r.ok, false); assert.match(r.error, /attach dir missing: .*T-in/);
});
const pythonIssue = spawnSync(G.config().python, ['--version'], { timeout: 3000 }).status !== 0 ? 'base/env: không có python' : false;
function burstIssue() {
  if (pythonIssue) return pythonIssue;
  if (process.platform === 'darwin') {
    const r = spawnSync('/usr/sbin/sysctl', ['-n', 'kern.ipc.somaxconn'], { encoding: 'utf8', timeout: 3000 });
    const backlog = Number(r.stdout?.trim());
    if (r.status !== 0 || !(backlog >= 512)) return `base/env: burst 300 request cần listen backlog >=512; kern.ipc.somaxconn=${backlog || 'unknown'}`;
  }
  if (process.platform !== 'win32') {
    const r = spawnSync('/bin/sh', ['-c', 'ulimit -n'], { encoding: 'utf8', timeout: 3000 });
    if (r.status !== 0 || (r.stdout?.trim() !== 'unlimited' && !(Number(r.stdout?.trim()) >= 512))) return 'base/env: burst 300 request cần giới hạn file descriptor >=512';
  }
  return false;
}
test('máy chủ tĩnh python -I: phục vụ đúng thư mục, tắt sạch', { skip: pythonIssue }, async () => {
  const root = tmp('gsserve-'), dir = `${root}/tree`;
  write(`${dir}/index.html`, 'hello-smoke'); write(`${dir}/js/a.js`, 'export default 1;');
  const srv = await G.serve({ ...G.config(), root }, dir);
  try {
    assert.equal(await (await fetch(`http://127.0.0.1:${srv.port}/index.html`)).text(), 'hello-smoke');
    assert.equal((await fetch(`http://127.0.0.1:${srv.port}/nope.glb`)).status, 404);
    const js = await fetch(`http://127.0.0.1:${srv.port}/js/a.js`); await js.text();
    assert.match(js.headers.get('content-type'), /^text\/javascript/);   // module script không phụ thuộc registry Windows
  } finally { await srv.stop(); }
  await assert.rejects(fetch(`http://127.0.0.1:${srv.port}/index.html`, { signal: AbortSignal.timeout(3000) }));
});
test('máy chủ tĩnh python -I: burst 300 request khi đủ backlog/file descriptors', { skip: burstIssue() }, async () => {
  const root = tmp('gsburst-'), dir = `${root}/tree`;
  write(`${dir}/js/a.js`, 'export default 1;');
  const srv = await G.serve({ ...G.config(), root }, dir);
  try {
    // 300 parallel requests keep the original assertion when the host can supply its backlog.
    const rs = await Promise.all(Array.from({ length: 300 }, (_, i) => fetch(`http://127.0.0.1:${srv.port}/js/a.js?i=${i}`).then(async (r) => { await r.text(); return r.status; }, (e) => String(e.cause && e.cause.code || e.message))));
    assert.deepEqual([...new Set(rs)], [200]);
  } finally { await srv.stop(); }
});
test('withTimeout: trả kết quả hoặc giá trị hết giờ, không giữ hẹn giờ', async () => {
  const timers = () => process.getActiveResourcesInfo().filter((x) => x === 'Timeout').length, before = timers(), t0 = Date.now();
  assert.equal(await G.withTimeout(Promise.resolve(1), 600000, 0), 1);
  assert.equal(await G.withTimeout(new Promise(() => {}), 50, 'late'), 'late');
  assert.ok(Date.now() - t0 < 5000);
  assert.equal(timers(), before);   // hẹn 600 s đã huỷ
});
test('chromeArgs: chặn mạng ngoài, chỉ cổng máy chủ tĩnh đi thẳng (<-loopback>), ANGLE D3D11 trên Windows', () => {
  const a = G.chromeArgs(['--force_high_performance_gpu', '--hpw-slot=dgpu'], 5555);
  assert.ok(a.includes('--host-resolver-rules=MAP * ~NOTFOUND , EXCLUDE 127.0.0.1'));
  assert.ok(a.includes('--proxy-server=http://127.0.0.1:9'));
  assert.ok(a.includes('--proxy-bypass-list=<-loopback>;127.0.0.1:5555'));
  assert.throws(() => G.chromeArgs([]), /cần cổng/);
  assert.equal(a.includes('--no-sandbox'), false);
  if (process.platform === 'win32') { assert.ok(a.includes('--use-angle=metal')); assert.ok(a.includes('--hpw-slot=dgpu')); }
  assert.equal(a.includes('--headless'), false);
});

test('launchOptions: Chrome có SANDBOX (chromiumSandbox: true — Playwright 1.48 thêm --no-sandbox khi khác true), có cửa sổ, cổng ghim', () => {
  const o = G.launchOptions({ chrome: 'C:/x/chrome' }, ['--hpw-slot=igpu'], 4321);
  assert.equal(o.chromiumSandbox, true); assert.equal(o.headless, false); assert.equal(o.executablePath, 'C:/x/chrome');
  assert.ok(o.args.includes('--proxy-bypass-list=<-loopback>;127.0.0.1:4321')); assert.equal(o.args.some((x) => /no-sandbox/.test(x)), false);
  const src = fs.readFileSync(`${HERE}/gpusmoke.mjs`, 'utf8');
  assert.match(src, /pw\.chromium\.launch\(launchOptions\(/); assert.doesNotMatch(src, /chromium\.launch\(\{/);
  assert.match(src, /await guardContext\(ctx, origin, run\);\n\s*await ctx\.addInitScript/);
  assert.match(src, /runTree\(br, cfg, baseDir, failing, null, port\)/);   // base dùng CÙNG cổng (bypass ghim cổng)
});
test('guardContext: huỷ mọi http(s) khác origin (cả cổng 127.0.0.1 khác), đóng WebSocket khác origin; không đụng origin, data:, blob:', async () => {
  const calls = {}, ctx = { route: async (m, h) => { calls.route = [m, h]; }, routeWebSocket: async (m, h) => { calls.ws = [m, h]; } };
  const run = {}; await G.guardContext(ctx, 'http://127.0.0.1:5555', run);
  const [m, h] = calls.route, U = (u) => new URL(u);
  assert.equal(m(U('http://127.0.0.1:5555/index.html?qa=1')), false); assert.equal(m(U('http://127.0.0.1:5555/js/a.js')), false);
  for (const u of ['http://127.0.0.1:20128/v1/chat', 'http://localhost:5555/x', 'https://example.com/', 'http://127.0.0.1:55550/x', 'http://[::1]:8080/']) assert.equal(m(U(u)), true, u);
  for (const u of ['data:text/plain,hi', 'blob:http://127.0.0.1:5555/0b2c', 'about:blank']) assert.equal(m(U(u)), false, u);
  let aborted = null; await h({ abort: async (c) => { aborted = c; } }); assert.equal(aborted, 'blockedbyclient'); assert.equal(run.blocked, 1);
  const [wm, wh] = calls.ws;
  assert.equal(wm(U('ws://127.0.0.1:5555/ws')), false); assert.equal(wm(U('ws://127.0.0.1:20128/')), true); assert.equal(wm(U('wss://example.com/')), true);
  let closed = null; await wh({ close: async (o) => { closed = o; } }); assert.equal(closed.code, 1008); assert.equal(run.wsBlocked, 1);
  const r2 = {}; await G.guardContext({ route: async () => {} }, 'http://127.0.0.1:1', r2); assert.match(r2.wsGuard, /proxy only/);
});
test('pickNewTag + deps.json: G12c độc lập ⇒ G12 không lấy được tag (G12cc sẽ bị depsd coi là G12c); tag chỉ mới lên kế hoạch không bị chiếm', () => {
  const fx = fixture(); const cfg = fx.cfg;
  write(cfg.deps, JSON.stringify({ G12c: ['G12'], X1: ['G12c'], NK1c: ['NK1'], Tz: ['T'] }));
  const why = []; assert.equal(G.pickNewTag(cfg, 'G12', why), null);
  assert.match(why.join(' | '), /G12c có trong deps\.json \| depsd sẽ coi NOIBO_MERGED G12cc là G12c/);
  const w2 = []; assert.equal(G.pickNewTag(cfg, 'NK1', w2), null);   // NK1c chỉ mới lên kế hoạch (specq) ⇒ không chiếm; NK1cc sẽ bị coi là NK1c
  assert.match(w2.join(' | '), /NK1c có trong deps\.json \| depsd sẽ coi NOIBO_MERGED NK1cc là NK1c/);
  assert.equal(G.depsClash('NK1cc', 'NK1', new Set(['NK1c'])), 'depsd sẽ coi NOIBO_MERGED NK1cc là NK1c (deps.json) đã gộp');
  assert.equal(G.depsClash('G12cc', 'G12c', new Set(['G12', 'G12c'])), null);   // gốc là G12c: G12cc nằm trong chuỗi của chính nó
  assert.equal(G.depsClash('Tc', 'T', new Set(['T', 'Tz'])), null);
  assert.equal(G.pickNewTag(cfg, 'T'), 'Tc');
  const plan = G.planEvent(cfg, { file: '280-T', rc: 0, offset: 6 });
  const p = G.prepareRedo(cfg, failingResult(cfg, plan), { ...plan, tag: 'G12' });
  assert.match(p.error, /^no free continuation tag: G12c có trong deps\.json; depsd sẽ coi NOIBO_MERGED G12cc là G12c/);
  assert.equal(fs.existsSync(`${cfg.attachRoot}/G12cc-in`), false);
});
test('redoBlocked: tag do gpusmoke tạo (pending / log / đặc tả), vòng sửa F, việc theo sau FU, song sinh của F ⇒ chặn; việc thường ⇒ cho', () => {
  const fx = fixture(); const cfg = fx.cfg;
  assert.equal(G.redoBlocked(cfg, 'T'), null); assert.equal(G.redoBlocked(cfg, 'XB10bB', { twins: [['XB10b', 'XB10bB']] }), null);
  write(`${cfg.root}/pending/Q.json`, JSON.stringify({ tag: 'Q', newTag: 'Qc', state: 'queued' }));
  assert.match(G.redoBlocked(cfg, 'Qc'), /việc làm tiếp gpusmoke của Q/);
  assert.match(G.redoBlocked(cfg, 'Rc', { logText: 'GPU_SMOKE_REDO Rc xếp redo.mjs làn vps 10:00\n' }), /final_gate\.log/);
  assert.equal(G.redoBlocked(cfg, 'Rc', { logText: 'GPU_SMOKE_REDO Rc không chuẩn bị được: x 10:00\n' }), null);   // dòng lỗi của gốc Rc ≠ Rc do gpusmoke tạo
  write(`${cfg.jobs}/Sc.md`, '# Sc — real-GPU fix of S (written by phaseD/gpusmoke.mjs 2026-11-08 10:00)\n');
  assert.match(G.redoBlocked(cfg, 'Sc'), /đặc tả/);
  for (const t of ['E5bF', 'XB2aFUFU', 'XB8c1FF', 'G0bFFU']) assert.match(G.redoBlocked(cfg, t), /vòng sửa/, t);
  assert.match(G.redoBlocked(cfg, 'G5gcFUB', { twins: [['G5gcFU', 'G5gcFUB']] }), /vòng sửa/);
});
test('handle: khói hỏng trên việc làm tiếp của gpusmoke (Tc) ⇒ GPU_SMOKE_ESCALATE, không chuẩn bị Tcc; việc gốc ⇒ chuẩn bị Tc', async () => {
  const fx = fixture(); const cfg = fx.cfg;
  const plan = G.planEvent(cfg, { file: '280-T', rc: 0, offset: 6 });
  const smokeFn = async (c, p) => failingResult(c, p);
  await G.handle(cfg, plan, { mode: 'laptop', slot: 'igpu' }, { smokeFn, outDir: `${fx.work}/out` });
  assert.ok(fs.existsSync(`${cfg.root}/pending/T.json`)); assert.match(fs.readFileSync(cfg.log, 'utf8'), /^GPU_SMOKE_REDO Tc chuẩn bị/m);
  await G.handle(cfg, { ...plan, tag: 'Tc' }, { mode: 'laptop', slot: 'igpu' }, { smokeFn, outDir: `${fx.work}/out` });
  const log = fs.readFileSync(cfg.log, 'utf8');
  assert.match(log, /^GPU_SMOKE_ESCALATE Tc 1 lỗi GPU thật, KHÔNG chuẩn bị việc làm tiếp: Tc là việc làm tiếp gpusmoke của T/m);
  assert.equal(fs.existsSync(`${cfg.root}/pending/Tc.json`), false); assert.equal(fs.existsSync(`${cfg.attachRoot}/Tcc-in`), false);
  await G.handle(cfg, { ...plan, tag: 'TF' }, { mode: 'laptop', slot: 'igpu' }, { smokeFn, outDir: `${fx.work}/out` });
  assert.match(fs.readFileSync(cfg.log, 'utf8'), /^GPU_SMOKE_ESCALATE TF .*vòng sửa/m); assert.equal(fs.existsSync(`${cfg.jobs}/TFc.md`), false);
});
test('STALL của song sinh không khuyên --release', async () => {
  const fx = fixture(); const cfg = fx.cfg;
  write(cfg.twins, JSON.stringify([['T', 'TB']]));
  const plan = G.planEvent(cfg, { file: '280-T', rc: 0, offset: 6 });
  G.prepareRedo(cfg, failingResult(cfg, plan), plan);
  const pf = `${cfg.root}/pending/T.json`, p = JSON.parse(fs.readFileSync(pf, 'utf8')); p.preparedAt -= 7 * 3600000; fs.writeFileSync(pf, JSON.stringify(p));
  fs.appendFileSync(cfg.log, 'TWIN_HOLD T B-first 10:00 (twinpick)\n');
  await G.releasePending(cfg);
  const st = fs.readFileSync(cfg.log, 'utf8').match(/^STALL gpusmoke Tc: .*$/m)[0];
  assert.match(st, /song sinh của TB/); assert.match(st, /KHÔNG --release/); assert.doesNotMatch(st, /node phaseD\/gpusmoke\.mjs --release/);
  fs.appendFileSync(cfg.log, 'NOIBO_MERGED TB abc 12:00\n');
  const [d] = await G.releasePending(cfg); assert.equal(d.state, 'dropped'); assert.match(d.reason, /song sinh TB đã gộp/);
});

// Chạy tay (Chrome THẬT, giữ khoá GPU): HPW_GPUSMOKE_CHROME=1 PW_PATH=<playwright-core/index.mjs> node --test --test-name-pattern="Chrome thật" gpusmoke.test.mjs
test('Chrome thật: có sandbox; trang ở cổng P không tới được cổng 127.0.0.1 khác (fetch, WebSocket, cả từ worker); origin vẫn tải', { skip: process.env.HPW_GPUSMOKE_CHROME !== '1' && 'đặt HPW_GPUSMOKE_CHROME=1 (mở Chrome thật qua gpulock)' }, async () => {
  const cfg = G.config(), pw = await import(cfg.pwUrl), gl = await import(cfg.gpulockUrl);
  const root = tmp('gschrome-'), dir = `${root}/tree`;
  write(`${dir}/index.html`, '<!doctype html><title>t</title><p>ok</p>'); write(`${dir}/a.txt`, 'origin-ok');
  const http = await import('node:http');
  let hits = 0; const other = http.createServer((q, r) => { hits++; r.end('LEAK'); }); await new Promise((r) => other.listen(0, '127.0.0.1', r));
  const op = other.address().port;
  const net = await import('node:net'); const freePort = () => new Promise((res) => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const { port } = s.address(); s.close(() => res(port)); }); });
  const port = await freePort();
  const srv = await G.serve({ ...cfg, root }, dir, { port });
  const release = await gl.acquireGpu('gpusmoke test Chrome thật', 10 * 60000);
  let br;
  try {
    br = await pw.chromium.launch({ ...G.launchOptions(cfg, gl.gpuChromeArgs ? gl.gpuChromeArgs() : [], port), headless: true });
    const ctx = await br.newContext(); const run = {}; await G.guardContext(ctx, `http://127.0.0.1:${port}`, run);
    const pg = await ctx.newPage(); await pg.goto(`http://127.0.0.1:${port}/index.html`);
    const r = await pg.evaluate(async (op) => {
      const f = async (u) => { try { const x = await fetch(u); return await x.text(); } catch (e) { return 'ERR ' + e.name; } };
      const ws = (u) => new Promise((res) => { try { const w = new WebSocket(u); w.onopen = () => res('OPEN'); w.onclose = () => res('CLOSED'); setTimeout(() => res('TIMEOUT'), 8000); } catch (e) { res('THROW'); } });
      const wk = await new Promise((res) => { const w = new Worker(URL.createObjectURL(new Blob([`fetch('http://127.0.0.1:${op}/w').then(r=>r.text()).then(t=>postMessage(t),e=>postMessage('ERR '+e.name))`]))); w.onmessage = (e) => res(e.data); setTimeout(() => res('TIMEOUT'), 8000); });
      return { origin: await f('/a.txt'), other: await f(`http://127.0.0.1:${op}/x`), local: await f(`http://localhost:${op}/x`), ws: await ws(`ws://127.0.0.1:${op}/`), worker: wk, sandboxed: navigator.userAgent };
    }, op);
    assert.equal(r.origin, 'origin-ok'); assert.match(r.other, /^ERR/); assert.match(r.local, /^ERR/); assert.notEqual(r.ws, 'OPEN'); assert.match(r.worker, /^ERR/);
    assert.equal(hits, 0, 'một request đã tới cổng 127.0.0.1 khác');
    const cdp = await br.newBrowserCDPSession(); const { arguments: args } = await cdp.send('Browser.getBrowserCommandLine').catch(() => ({ arguments: [] }));
    if (args.length) assert.equal(args.some((a) => /--no-sandbox/.test(a)), false, args.join(' '));
  } finally { if (br) await br.close().catch(() => {}); release(); await srv.stop(); other.close(); }
});
