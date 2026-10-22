// tests/ai/ds_pano_ab.test.mjs — WP7-E offline: thứ tự/khoá triptych, hình học khung, resume/seed/force/limit,
// thử lại + chi phí, decode/combine, thống kê (đối chiếu số tham chiếu trong SPEC), quyết định, chọn view, fb_probe.
// Ảnh nhỏ tạo bằng `python -I -c`; chat DeepSeek LUÔN là hàm giả (không mạng).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'fs';
import os from 'os';
import path from 'path';
import crypto from 'crypto';
import { spawnSync } from 'child_process';
import { fileURLToPath } from 'url';
import {
  AB_COMPONENTS, PRIMARY, loadAbPrompt, normalizeAb, decodeCall, combineView, signTestP, wilson,
  aggregate, orderBias, splitTriptych, runAb, summarizeAb,
} from '../../tools/ai/ds_pano_ab.mjs';
import { selectViews } from '../../tools/qa/ab_select.mjs';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const py = (code, input) => spawnSync('python', ['-I', '-c', code], { windowsHide: true, input, encoding: 'utf8' });
const pyArgs = (code, args) => spawnSync('python', ['-I', '-c', code, ...args], { windowsHide: true, encoding: 'utf8' });
const hasPil = py('import PIL, numpy').status === 0;
const fwd = (p) => p.replace(/\\/g, '/');
const mkTmp = (p) => fs.mkdtempSync(path.join(os.tmpdir(), p));
const close = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg || ''} ${a} vs ${b} (tol ${tol})`);

function writeImages(lines) {
  const code = 'from PIL import Image\n' + lines.join('\n') + '\n';
  const r = py(code);
  assert.equal(r.status, 0, r.stderr);
}

function probeTriptych(file) {
  const r = pyArgs(`import sys, json
from PIL import Image
im = Image.open(sys.argv[1]).convert('RGB')
pts = [(10,30),(978,30),(1946,30),(964,120),(1932,120),(1500,10),(400,442),(1368,442),(2336,442)]
print(json.dumps({'size': list(im.size), 'px': [list(im.getpixel(p)) for p in pts]}))
`, [fwd(file)]);
  assert.equal(r.status, 0, r.stderr);
  return JSON.parse(r.stdout.trim().split(/\r?\n/).pop());
}

function expectedOrder(seed, id, k) {
  const b = crypto.createHash('sha256').update(`${seed}:${id}`).digest()[0];
  const first = (b & 1) ? 'after' : 'before';
  const other = first === 'after' ? 'before' : 'after';
  return Array.from({ length: k }, (_, i) => (i % 2 === 0 ? first : other));
}

// ----------------------------------------------------------------------------------------------------------------
test('pano_ab_prompt: v3-ab, định nghĩa v3 nguyên văn, không có from mồi thứ tự', () => {
  const p = loadAbPrompt();
  assert.equal(p.version, 'v3-ab');
  assert.equal(p.hash.length, 10);
  assert.match(p.text, /^You are a strict visual QA judge/);
  assert.ok(p.text.includes('buildings (position, count, height/storeys, massing, colour, style, balconies, roofs)'), 'thiếu định nghĩa buildings');
  assert.ok(p.text.includes('facades (ground-floor shopfronts, windows, shutters, awnings, signage size/position/colour)'), 'thiếu định nghĩa facades');
  assert.ok(p.text.includes('layout (street geometry, width, direction, building line, intersections, sidewalks)'), 'thiếu định nghĩa layout');
  assert.match(p.text, /IMAGE 1 = REAL/);
  assert.match(p.text, /IMAGE X/);
  assert.match(p.text, /IMAGE Y/);
  assert.match(p.text, /"same" is allowed and ENCOURAGED/);
  assert.match(p.text, /strength: 1 = slight, 2 = clear, 3 = obvious/);
  assert.match(p.text, /BY DESIGN — never penalise/);
  assert.match(p.text, /realUsable/);
  assert.match(p.text, /reason/);
  assert.ok(!/\b(before|after|baseline)\b/i.test(p.text), 'đề chứa từ mồi thứ tự');
});

test('normalizeAb: bare string, alias same, kẹp strength, thiếu thành phần → lỗi', () => {
  const v = normalizeAb({
    facades: 'x', buildings: { pick: 'SAME', strength: 3 }, layout: { pick: 'neither', strength: 9 },
    overall: { pick: 'Y', strength: 2.6 }, realUsable: false, reason: 'r'.repeat(500),
  });
  assert.deepEqual(v.facades, { pick: 'X', strength: 1 });
  assert.deepEqual(v.buildings, { pick: 'same', strength: 0 });
  assert.deepEqual(v.layout, { pick: 'same', strength: 0 });
  assert.deepEqual(v.overall, { pick: 'Y', strength: 3 });
  assert.equal(v.realUsable, false);
  assert.equal(v.reason.length, 400);
  assert.equal(normalizeAb({ facades: 'X', buildings: 'Y', layout: 'same', overall: 'X' }).realUsable, true);
  assert.equal(normalizeAb({ facades: 'X', buildings: 'Y', layout: 'same', overall: 'X', realUsable: 0 }).realUsable, true);
  assert.throws(() => normalizeAb(null), /object/);
  assert.throws(() => normalizeAb({ facades: 'X', buildings: 'X', layout: 'X' }), /overall/);
  assert.throws(() => normalizeAb({ facades: 'zzz', buildings: 'X', layout: 'X', overall: 'X' }), /facades|pick/i);
  assert.throws(() => normalizeAb({ facades: { pick: 'up' }, buildings: 'X', layout: 'X', overall: 'X' }), /facades|pick/i);
});

test('decodeCall + combineView: đổi X/Y thành after/before, điểm, verdict, consistent, regression', () => {
  const raw = {
    facades: { pick: 'X', strength: 2 }, buildings: { pick: 'Y', strength: 3 },
    layout: { pick: 'same', strength: 0 }, overall: { pick: 'X', strength: 1 },
  };
  const dA = decodeCall(raw, 'after');
  assert.deepEqual(dA.facades, { pick: 'after', strength: 2 });
  assert.deepEqual(dA.buildings, { pick: 'before', strength: 3 });
  assert.deepEqual(dA.layout, { pick: 'same', strength: 0 });
  assert.deepEqual(dA.overall, { pick: 'after', strength: 1 });
  const dB = decodeCall(raw, 'before');
  assert.equal(dB.facades.pick, 'before');
  assert.equal(dB.buildings.pick, 'after');
  assert.throws(() => decodeCall(raw, 'x'), /xSource/);

  const cv = combineView([dA, dB]);
  assert.deepEqual(Object.keys(cv.facades).sort(),
    ['after', 'before', 'consistent', 'regression', 'same', 'score', 'verdict']);
  assert.equal(cv.facades.verdict, 'tie');
  assert.equal(cv.facades.score, 0);
  assert.equal(cv.facades.consistent, false);
  assert.equal(cv.layout.same, 2);
  assert.equal(cv.layout.consistent, true);
  assert.equal(cv.layout.regression, false);

  const cvA = combineView([dA, dA]);
  assert.equal(cvA.facades.after, 2);
  assert.equal(cvA.facades.before, 0);
  assert.equal(cvA.facades.score, 2);
  assert.equal(cvA.facades.verdict, 'after');
  assert.equal(cvA.facades.regression, false);

  const allBefore = {
    facades: { pick: 'before', strength: 2 }, buildings: { pick: 'before', strength: 1 },
    layout: { pick: 'before', strength: 3 }, overall: { pick: 'before', strength: 1 },
  };
  const cr = combineView([allBefore, allBefore]);
  assert.equal(cr.facades.verdict, 'before');
  assert.equal(cr.facades.score, -2);
  assert.equal(cr.facades.consistent, true);
  assert.equal(cr.facades.regression, true);
});

test('signTestP + wilson: đúng số tham chiếu SPEC', () => {
  close(signTestP(9, 10), 0.021484375, 1e-12, '9/10');
  close(signTestP(60, 100), 0.0568879, 1e-6, '60/100');
  close(signTestP(220, 400), 0.0510402, 1e-6, '220/400');
  close(signTestP(550, 1000), 0.00173054, 5e-8, '550/1000');
  const tiny = signTestP(1300, 1500);
  assert.ok(tiny > 1e-200 && tiny < 1e-194, `1300/1500 = ${tiny}`);
  assert.equal(signTestP(0, 0), 1);
  assert.equal(signTestP(0, 10), 2 / 1024);

  const w = wilson(60, 100);
  close(w[0], 0.5020026, 1e-7, 'wilson lo');
  close(w[1], 0.6905987, 1e-7, 'wilson hi');
  const w55 = wilson(5, 5);
  close(w55[0], 0.5655175, 1e-7, 'wilson 5/5 lo');
  close(w55[1], 1, 1e-12, 'wilson 5/5 hi');
  assert.deepEqual(wilson(0, 0), [null, null]);
});

test('orderBias: đếm X/Y/same, pX, cờ lệch thứ tự', () => {
  const calls = [];
  for (let i = 0; i < 30; i++) {
    calls.push({ raw: {
      facades: { pick: 'X', strength: 1 },
      buildings: { pick: i < 15 ? 'X' : 'Y', strength: 1 },
      layout: { pick: 'same', strength: 0 },
      overall: { pick: 'same', strength: 0 },
    } });
  }
  const ob = orderBias(calls);
  assert.equal(ob.facades.x, 30);
  assert.equal(ob.facades.y, 0);
  assert.equal(ob.facades.pX, 1);
  assert.equal(ob.facades.flag, true);
  assert.equal(ob.buildings.x, 15);
  assert.equal(ob.buildings.pX, 0.5);
  assert.equal(ob.buildings.flag, false);
  assert.equal(ob.layout.same, 30);
  assert.equal(ob.layout.pX, null);
  assert.deepEqual(Object.keys(ob), AB_COMPONENTS);
});

// ----------------------------------------------------------------------------------------------------------------
function mkView(id, set, picks, strata) {
  const components = {};
  for (const c of AB_COMPONENTS) {
    const p = picks[c] || {};
    const verdict = p.verdict || 'tie';
    components[c] = {
      after: 0, before: 0, same: 0, score: p.score ?? 0, verdict,
      consistent: true, regression: verdict === 'before',
    };
  }
  const v = { id, set, components };
  if (strata) v.strata = strata;
  return v;
}

test('aggregate: improved/inconclusive/regressed, biên minWin, controls CI, strataFails', () => {
  const many = (n, picks, set, strata, offset = 0) => Array.from({ length: n }, (_, i) => mkView(`v${offset + i}`, set, picks, strata));

  const improved = aggregate(many(60, { facades: { verdict: 'after', score: 2 }, buildings: { verdict: 'after', score: 1 } }, 'affected'));
  assert.equal(improved.sets.affected.components.facades.decision, 'improved');
  assert.equal(improved.sets.affected.components.facades.winRate, 1);
  assert.equal(improved.sets.affected.components.facades.meanScore, 2);
  assert.equal(improved.sets.affected.components.layout.decision, 'inconclusive');
  assert.equal(improved.controlsOk, null);
  assert.equal(improved.strataOk, true);
  assert.equal(improved.accepted, true);
  assert.ok(improved.warnings.includes('no controls'));

  // 60 after / 40 before: winRate đúng 0,6; Wilson low > 0,5 → improved ở minWin 0,6; trượt ở 0,61
  const sixty = [...many(60, { facades: { verdict: 'after', score: 1 }, buildings: { verdict: 'after', score: 1 } }, 'affected'),
    ...many(40, { facades: { verdict: 'before', score: -1 }, buildings: { verdict: 'before', score: -1 } }, 'affected', undefined, 60)];
  const a60 = aggregate(sixty, { minWin: 0.6 });
  assert.equal(a60.sets.affected.components.facades.winRate, 0.6);
  assert.equal(a60.sets.affected.components.facades.decision, 'improved');
  assert.equal(aggregate(sixty, { minWin: 0.61 }).sets.affected.components.facades.decision, 'inconclusive');

  const small = aggregate(many(10, {}, 'affected'));
  assert.equal(small.sets.affected.components.facades.decision, 'inconclusive');
  assert.equal(small.sets.affected.components.facades.nonTies, 0);
  assert.equal(small.sets.affected.components.facades.winRate, null);
  assert.equal(small.sets.affected.components.facades.ciLow, null);

  const regressed = aggregate(many(60, { facades: { verdict: 'before', score: -2 }, buildings: { verdict: 'before', score: -1 } }, 'affected'));
  assert.equal(regressed.sets.affected.components.facades.decision, 'regressed');
  assert.equal(regressed.accepted, false);

  const ctl = many(100, { facades: { verdict: 'after', score: 1 }, buildings: { verdict: 'after', score: 1 } }, 'control');
  for (let i = 0; i < 50; i++) ctl[i].components.facades.verdict = 'before';
  for (let i = 50; i < 100; i++) ctl[i].components.facades.verdict = 'after';
  for (let i = 0; i < 50; i++) ctl[i].components.buildings.verdict = 'before';
  const withCtl = aggregate([...many(60, { facades: { verdict: 'after', score: 2 }, buildings: { verdict: 'after', score: 2 } }, 'affected'), ...ctl]);
  assert.equal(withCtl.controlsOk, true);
  assert.equal(withCtl.sets.control.components.facades.winRate, 0.5);
  close(withCtl.sets.control.components.facades.controlDev, 0, 1e-12);
  assert.equal(withCtl.accepted, true);

  const strat = [...many(25, { facades: { verdict: 'before', score: -1 }, buildings: { verdict: 'after', score: 1 } }, 'affected', { district: 'X' }),
    ...many(25, { facades: { verdict: 'after', score: 1 }, buildings: { verdict: 'after', score: 1 } }, 'affected', { district: 'Y' }, 25)];
  const aggS = aggregate(strat);
  assert.equal(aggS.strataOk, false);
  assert.equal(aggS.strataFails.length, 1);
  assert.deepEqual(Object.keys(aggS.strataFails[0]), ['key', 'value', 'component', 'winRate', 'nonTies']);
  assert.equal(aggS.strataFails[0].key, 'district');
  assert.equal(aggS.strataFails[0].value, 'X');
  assert.equal(aggS.strataFails[0].component, 'facades');
  assert.equal(aggS.strataFails[0].nonTies, 25);
  assert.equal(aggS.strata.affected.district.X.n, 25);
  assert.equal(aggS.accepted, false);
  // thiếu khoá stratify: row không có strata không tạo nhóm giá trị
  assert.deepEqual(Object.keys(aggS.strata.affected.district).sort(), ['X', 'Y']);
  assert.deepEqual(PRIMARY, ['facades', 'buildings']);
  assert.deepEqual(AB_COMPONENTS, ['facades', 'buildings', 'layout', 'overall']);
});

// ----------------------------------------------------------------------------------------------------------------
function triptychFixture() {
  const d = mkTmp('abtrip-');
  const dirs = { real: path.join(d, 'real'), before: path.join(d, 'before'), after: path.join(d, 'after'), out: path.join(d, 'out') };
  for (const p of Object.values(dirs)) fs.mkdirSync(p, { recursive: true });
  writeImages([
    `Image.new('RGB',(1912,948),(220,60,60)).save(${JSON.stringify(fwd(path.join(dirs.real, 'pano_001_h000_p0.jpg')))}, quality=92)`,
    `Image.new('RGB',(1280,634),(0,200,0)).save(${JSON.stringify(fwd(path.join(dirs.before, 'pano_001_h000.png')))})`,
    `Image.new('RGB',(1280,634),(0,0,200)).save(${JSON.stringify(fwd(path.join(dirs.after, 'pano_001_h000.png')))})`,
    `Image.new('RGB',(1912,948),(220,60,60)).save(${JSON.stringify(fwd(path.join(dirs.real, 'pano_002_h000_p0.jpg')))}, quality=92)`,
    `Image.new('RGB',(1280,634),(0,200,0)).save(${JSON.stringify(fwd(path.join(dirs.before, 'pano_002_h000.png')))})`,
  ]);
  return dirs;
}

const runBuild = (dirs, extra = []) => {
  const r = spawnSync('python', ['-I', path.join(REPO, 'tools', 'qa', 'make_triptych.py'), 'build',
    '--before', fwd(dirs.before), '--after', fwd(dirs.after), '--real', fwd(dirs.real),
    '--out', fwd(dirs.out), '--seed', '7', '--samples', '2', ...extra], { windowsHide: true, encoding: 'utf8' });
  const lines = r.stdout.trim().split(/\r?\n/);
  let status = null;
  try { status = JSON.parse(lines[lines.length - 1]); } catch { /* lỗi */ }
  return { code: r.status, status, stdout: r.stdout, stderr: r.stderr, last: lines[lines.length - 1] };
};

test('make_triptych: order rule, khoá, manifest, hình học khung, resume, samples, seed, force', { skip: !hasPil && 'không có python+Pillow' }, () => {
  const dirs = triptychFixture();
  const id = 'pano_001_h000';

  // (a) lần đầu: 2 mẫu
  let r = runBuild(dirs, [id]);
  assert.equal(r.code, 0, r.stderr);
  assert.deepEqual(r.status, { ok: true, built: 2, skipped: 0, errors: 0, seed: 7, samples: 2, out: fwd(dirs.out) });

  const key = JSON.parse(fs.readFileSync(path.join(dirs.out, '_key.json'), 'utf8'));
  assert.equal(key.version, 1);
  assert.equal(key.seed, 7);
  assert.equal(key.samples, 2);
  assert.deepEqual(key.views[id], expectedOrder(7, id, 2));

  const manifest = JSON.parse(fs.readFileSync(path.join(dirs.out, '_manifest.json'), 'utf8'));
  assert.ok(Array.isArray(manifest));
  assert.equal(manifest[0].id, id);
  assert.equal(manifest[0].layout, 'sv1912');
  assert.deepEqual(manifest[0].flags, []);
  assert.deepEqual(manifest[0].files, [`${id}_s1.jpg`, `${id}_s2.jpg`]);
  assert.ok(!/\b(after|before)\b/.test(JSON.stringify(manifest)), 'manifest lộ thứ tự');

  // hình học: 2896×498, khung 0/968/1936, khe trắng, nhãn trắng, mask xám trên cả 3 khung
  const p1 = probeTriptych(path.join(dirs.out, `${id}_s1.jpg`));
  assert.deepEqual(p1.size, [2896, 498]);
  const first = expectedOrder(7, id, 2)[0];
  const other = first === 'after' ? 'before' : 'after';
  const col = (src) => (src === 'before' ? [0, 200, 0] : [0, 0, 200]);
  close(p1.px[0][0], 220, 10, 'REAL R'); close(p1.px[0][1], 60, 10, 'REAL G'); close(p1.px[0][2], 60, 10, 'REAL B');
  const xc = col(first), yc = col(other);
  close(p1.px[1][0], xc[0], 10); close(p1.px[1][1], xc[1], 10); close(p1.px[1][2], xc[2], 10);
  close(p1.px[2][0], yc[0], 10); close(p1.px[2][1], yc[1], 10); close(p1.px[2][2], yc[2], 10);
  for (const i of [3, 4, 5]) assert.ok(p1.px[i].every((v) => v >= 235), `khe/nhãn không trắng: ${p1.px[i]}`);
  for (const i of [6, 7, 8]) assert.ok(p1.px[i].every((v) => Math.abs(v - 128) <= 8), `mask không xám: ${p1.px[i]}`);

  const p2 = probeTriptych(path.join(dirs.out, `${id}_s2.jpg`));
  const first2 = expectedOrder(7, id, 2)[1];
  assert.equal(first2 === 'after' ? 'before' : 'after', first);
  const xc2 = col(first2);
  close(p2.px[1][0], xc2[0], 10); close(p2.px[1][1], xc2[1], 10); close(p2.px[1][2], xc2[2], 10);

  // (b) chạy lại → bỏ qua 2
  r = runBuild(dirs, [id]);
  assert.equal(r.code, 0);
  assert.equal(r.status.built, 0);
  assert.equal(r.status.skipped, 2);

  // (c) tăng samples 3 → chỉ dựng mẫu 3
  r = runBuild(dirs, ['--samples', '3', id]);
  assert.equal(r.status.built, 1);
  assert.equal(r.status.skipped, 2);
  const key3 = JSON.parse(fs.readFileSync(path.join(dirs.out, '_key.json'), 'utf8'));
  assert.equal(key3.samples, 3);
  assert.deepEqual(key3.views[id], expectedOrder(7, id, 3));

  // (d) seed khác, không --force → mã 2, chữ "seed", không đổi gì
  const keyBefore = fs.readFileSync(path.join(dirs.out, '_key.json'), 'utf8');
  r = runBuild(dirs, ['--samples', '3', '--seed', '8', id]);
  assert.equal(r.code, 2);
  assert.match(r.stderr, /seed/i);
  assert.equal(fs.readFileSync(path.join(dirs.out, '_key.json'), 'utf8'), keyBefore);

  // (e) --force seed mới → dựng lại, khoá theo seed mới
  r = runBuild(dirs, ['--samples', '3', '--seed', '8', '--force', id]);
  assert.equal(r.code, 0);
  assert.equal(r.status.built, 3);
  assert.equal(r.status.seed, 8);
  const key8 = JSON.parse(fs.readFileSync(path.join(dirs.out, '_key.json'), 'utf8'));
  assert.equal(key8.seed, 8);
  assert.deepEqual(key8.views[id], expectedOrder(8, id, 3));

  // (f) view thiếu after → manifest error no_after, các view khác tiếp tục, thoát 0
  r = runBuild(dirs, ['--samples', '3', '--seed', '8', 'pano_001_h000', 'pano_002_h000']);
  assert.equal(r.code, 0);
  assert.equal(r.status.errors, 1);
  assert.equal(r.status.ok, false);
  assert.equal(r.status.skipped, 3);
  const man2 = JSON.parse(fs.readFileSync(path.join(dirs.out, '_manifest.json'), 'utf8'));
  assert.deepEqual(man2.find((m) => m.id === 'pano_002_h000'), { id: 'pano_002_h000', error: 'no_after' });
});

test('splitTriptych: 3 khung, sai cỡ → lỗi "triptych size"', { skip: !hasPil && 'không có python+Pillow' }, async () => {
  const dirs = triptychFixture();
  const r = runBuild(dirs, ['pano_001_h000']);
  assert.equal(r.code, 0, r.stderr);
  const urls = await splitTriptych(path.join(dirs.out, 'pano_001_h000_s1.jpg'), 1);
  assert.equal(urls.length, 3);
  for (const u of urls) {
    assert.ok(u.startsWith('data:image/jpeg;base64,'));
    assert.ok(u.length > 1000);
  }
  const bad = path.join(dirs.out, 'bad.jpg');
  writeImages([`Image.new('RGB',(100,50)).save(${JSON.stringify(fwd(bad))})`]);
  await assert.rejects(splitTriptych(bad), /triptych size/);
});

// ----------------------------------------------------------------------------------------------------------------
function abFixture(ids = ['pano_001_h000', 'pano_002_h000']) {
  const d = mkTmp('abrun-');
  const dirs = { real: path.join(d, 'real'), before: path.join(d, 'before'), after: path.join(d, 'after') };
  for (const p of Object.values(dirs)) fs.mkdirSync(p, { recursive: true });
  const lines = [];
  for (const id of ids) {
    lines.push(`Image.new('RGB',(1912,948),(220,60,60)).save(${JSON.stringify(fwd(path.join(dirs.real, id + '_p0.jpg')))}, quality=92)`);
    lines.push(`Image.new('RGB',(1280,634),(0,200,0)).save(${JSON.stringify(fwd(path.join(dirs.before, id + '.png')))})`);
    lines.push(`Image.new('RGB',(1280,634),(0,0,200)).save(${JSON.stringify(fwd(path.join(dirs.after, id + '.png')))})`);
  }
  writeImages(lines);
  return { d, ...dirs };
}

const verdictText = (picks = {}) => JSON.stringify({
  facades: { pick: picks.facades ?? 'X', strength: 2 },
  buildings: { pick: picks.buildings ?? 'Y', strength: 1 },
  layout: { pick: 'same', strength: 0 },
  overall: { pick: picks.overall ?? 'X', strength: 1 },
  realUsable: true,
  reason: 'khác biệt thử nghiệm',
});

const readJson = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));

test('runAb: call file theo vị trí, cfg/cache, --limit, --force, summary tự chạy', { skip: !hasPil && 'không có python+Pillow' }, async () => {
  const fx = abFixture();
  const out = path.join(fx.d, 'out');
  const prompt = loadAbPrompt();
  const seen = [];
  const fake = async (req) => { seen.push(req); return { text: verdictText(), usd: 0.001, usage: { hit: 1, miss: 2, out: 3 } }; };
  const base = { before: fx.before, after: fx.after, real: fx.real, out, samples: 2, seed: 7, scale: 1, thinking: false, chatFn: fake };

  const st = await runAb({ ...base, ids: ['pano_001_h000', 'pano_002_h000'] });
  assert.equal(st.ok, true);
  assert.equal(st.views, 2);
  assert.equal(st.calls, 4);
  assert.equal(st.requests, 4);
  assert.equal(st.skipped, 0);
  assert.equal(st.failed, 0);
  assert.equal(st.stub, false);
  assert.equal(st.usd, 0.004);
  assert.equal(st.usdPerCall, 0.001);
  assert.equal(st.prompt, `${prompt.version}/${prompt.hash}`);

  // lời gọi: đúng tham số ds_min, 3 ảnh, không lộ thứ tự / đường dẫn
  assert.equal(seen.length, 4);
  for (const req of seen) {
    assert.equal(req.json, true);
    assert.equal(req.thinking, false);
    assert.equal(req.maxTokens, 4000);
    assert.match(req.tag, /^ab:/);
    assert.ok(!('model' in req));
    assert.equal(req.messages[0].content, prompt.text);
    const parts = req.messages[1].content;
    assert.equal(parts.filter((p) => p.type === 'image_url').length, 3);
    const userText = parts.filter((p) => p.type === 'text').map((p) => p.text).join('\n');
    assert.match(userText, /heading \d+°/);
    assert.ok(!/\b(before|after|baseline)\b/i.test(userText));
    assert.ok(!userText.includes(fx.before) && !userText.includes(fx.after));
  }

  const run = readJson(path.join(out, '_run.json'));
  assert.equal(run.cfg, `${prompt.hash}|s1|t0|seed7`);
  assert.equal(run.samples, 2);
  const callFile = path.join(out, 'calls', 'pano_001_h000_s1.json');
  const call = readJson(callFile);
  assert.deepEqual(Object.keys(call).sort(), ['at', 'attempts', 'cfg', 'id', 'promptVersion', 'raw', 'sample', 'usage', 'usd']);
  assert.equal(call.id, 'pano_001_h000');
  assert.equal(call.sample, 1);
  assert.equal(call.cfg, run.cfg);
  assert.equal(call.attempts, 1);
  assert.deepEqual(call.raw.facades, { pick: 'X', strength: 2 });
  assert.deepEqual(call.raw.buildings, { pick: 'Y', strength: 1 });
  assert.deepEqual(call.raw.layout, { pick: 'same', strength: 0 });
  assert.equal(call.raw.realUsable, true);
  assert.equal(call.promptVersion, prompt.version);

  // summary: 2 view đủ 2 mẫu; xSources = khoá; call.xIs là nguồn thật của X
  const views = readJson(path.join(out, '_ab_views.json'));
  assert.equal(views.length, 2);
  const key = readJson(path.join(out, 'trip', '_key.json'));
  for (const v of views) {
    assert.deepEqual(v.xSources, key.views[v.id]);
    assert.equal(v.samples, 2);
    assert.equal(v.calls.length, 2);
    for (const c of v.calls) assert.equal(c.xIs, key.views[v.id][c.sample - 1]);
    assert.deepEqual(Object.keys(v.components).sort(), [...AB_COMPONENTS].sort());
    assert.equal(v.realUsable, true);
  }
  const sum = readJson(path.join(out, '_ab_summary.json'));
  assert.equal(sum.version, 1);
  assert.equal(sum.nViews, 2);
  assert.equal(sum.nCalls, 4);
  assert.equal(sum.cfg, run.cfg);
  assert.equal(sum.incomplete, 0);
  assert.ok('accepted' in sum && 'sets' in sum && 'strata' in sum && 'orderBias' in sum && 'warnings' in sum);
  assert.ok(fs.existsSync(path.join(out, '_ab_views.csv')));
  const csv = fs.readFileSync(path.join(out, '_ab_views.csv'), 'utf8').split('\n');
  assert.equal(csv[0], 'id,set,facades,buildings,layout,overall,s_facades,s_buildings,s_layout,s_overall');
  const cost = fs.readFileSync(path.join(out, '_cost.jsonl'), 'utf8').trim().split('\n');
  assert.equal(cost.length, 1);
  const c0 = JSON.parse(cost[0]);
  assert.equal(c0.calls, 4);
  assert.equal(c0.requests, 4);
  assert.equal(c0.usdPerCall, 0.001);
  assert.equal(c0.stub, false);

  // chạy lại y hệt → cache: skipped 4, không gọi chat
  seen.length = 0;
  const st2 = await runAb({ ...base, ids: ['pano_001_h000', 'pano_002_h000'] });
  assert.equal(st2.calls, 0);
  assert.equal(st2.skipped, 4);
  assert.equal(st2.requests, 0);
  assert.equal(seen.length, 0);
  assert.equal(fs.readFileSync(path.join(out, '_cost.jsonl'), 'utf8').trim().split('\n').length, 2);

  // thinking bật → cfg khác → gọi lại
  const st3 = await runAb({ ...base, thinking: true, ids: ['pano_001_h000', 'pano_002_h000'] });
  assert.equal(st3.calls, 4);
  assert.equal(st3.skipped, 0);
  const runs = readJson(path.join(out, '_run.json'));
  assert.equal(runs.cfg, `${prompt.hash}|s1|t1|seed7`);

  // --force + --limit 1
  const st4 = await runAb({ ...base, force: true, limit: 1, ids: ['pano_001_h000', 'pano_002_h000'] });
  assert.equal(st4.calls, 1);
  assert.equal(st4.skipped, 0);
  assert.equal(st4.requests, 1);
});

test('runAb: --limit cắt sau cache; thiếu tham số → reject; seed mismatch → reject chữ seed', { skip: !hasPil && 'không có python+Pillow' }, async () => {
  const fx = abFixture(['pano_001_h000']);
  const out = path.join(fx.d, 'out');
  let n = 0;
  const fake = async () => { n++; return { text: verdictText(), usd: 0.001, usage: {} }; };
  const base = { before: fx.before, after: fx.after, real: fx.real, out, samples: 2, seed: 7, scale: 1, thinking: false, chatFn: fake };

  await assert.rejects(runAb({ after: fx.after, out }), /before/);
  await assert.rejects(runAb({ before: fx.before, out }), /after/);
  await assert.rejects(runAb({ before: fx.before, after: fx.after }), /out/);

  const st1 = await runAb({ ...base, ids: ['pano_001_h000'], limit: 1 });
  assert.equal(st1.calls, 1);
  assert.equal(st1.skipped, 0);
  const st2 = await runAb({ ...base, ids: ['pano_001_h000'], limit: 5 });
  assert.equal(st2.calls, 1);
  assert.equal(st2.skipped, 1);
  const st3 = await runAb({ ...base, ids: ['pano_001_h000'] });
  assert.equal(st3.calls, 0);
  assert.equal(st3.skipped, 2);

  // seed khác → make_triptych từ chối, runAb reject với chữ "seed"
  await assert.rejects(runAb({ ...base, seed: 9, ids: ['pano_001_h000'] }), /seed/i);
});

test('runAb: thử lại tối đa 3 request, cộng usd cả lần hỏng; unit hỏng → _failed.json', { skip: !hasPil && 'không có python+Pillow' }, async () => {
  const fx = abFixture(['pano_001_h000']);
  const out = path.join(fx.d, 'retry');
  let n = 0;
  const flaky = async () => {
    n++;
    if (n === 1) throw new Error('mạng hỏng');
    if (n === 2) return { text: 'không phải JSON', usd: 0.001, usage: { hit: 0, miss: 1, out: 1 } };
    return { text: verdictText(), usd: 0.002, usage: { hit: 0, miss: 1, out: 2 } };
  };
  const st = await runAb({ before: fx.before, after: fx.after, real: fx.real, out, ids: ['pano_001_h000'], samples: 1, seed: 7, scale: 1, thinking: false, chatFn: flaky });
  assert.equal(st.ok, true);
  assert.equal(st.calls, 1);
  assert.equal(st.requests, 3);
  assert.equal(st.usd, 0.003);
  assert.equal(st.usdPerCall, 0.003);
  const call = readJson(path.join(out, 'calls', 'pano_001_h000_s1.json'));
  assert.equal(call.attempts, 3);
  assert.equal(call.usage.length, 2);
  assert.deepEqual(readJson(path.join(out, '_failed.json')), []);

  // luôn hỏng → 3 request, failed 1, ok false, usd vẫn cộng
  const out2 = path.join(fx.d, 'fail');
  const bad = async () => ({ text: 'nope', usd: 0.001, usage: {} });
  const st2 = await runAb({ before: fx.before, after: fx.after, real: fx.real, out: out2, ids: ['pano_001_h000'], samples: 1, seed: 7, scale: 1, thinking: false, chatFn: bad });
  assert.equal(st2.ok, false);
  assert.equal(st2.calls, 0);
  assert.equal(st2.failed, 1);
  assert.equal(st2.requests, 3);
  assert.equal(st2.usd, 0.003);
  const failed = readJson(path.join(out2, '_failed.json'));
  assert.equal(failed.length, 1);
  assert.equal(failed[0].id, 'pano_001_h000');
  assert.equal(failed[0].sample, 1);
  assert.match(failed[0].error, /facades|JSON/i);
});

test('runAb: HPW_AB_CHAT_STUB → stub true, cfg có |stub', { skip: !hasPil && 'không có python+Pillow' }, async () => {
  const fx = abFixture(['pano_001_h000']);
  const out = path.join(fx.d, 'stub');
  const stub = path.join(fx.d, 'stub.mjs');
  fs.writeFileSync(stub, `export default async function () { return { text: ${JSON.stringify(verdictText())}, usd: 0.0005, usage: {} }; }\n`);
  process.env.HPW_AB_CHAT_STUB = stub;
  try {
    const st = await runAb({ before: fx.before, after: fx.after, real: fx.real, out, ids: ['pano_001_h000'], samples: 1, seed: 7, scale: 1, thinking: false });
    assert.equal(st.stub, true);
    assert.equal(st.calls, 1);
    const run = readJson(path.join(out, '_run.json'));
    assert.ok(run.cfg.endsWith('|stub'), run.cfg);
    const call = readJson(path.join(out, 'calls', 'pano_001_h000_s1.json'));
    assert.ok(call.cfg.endsWith('|stub'));
  } finally {
    delete process.env.HPW_AB_CHAT_STUB;
  }
});

// ----------------------------------------------------------------------------------------------------------------
test('ab_select selectViews: affected/control, cờ strata chỉ khi có, phân tầng + cap + seed tất định', () => {
  const rows = [];
  for (let i = 0; i < 50; i++) rows.push({ id: `p${String(i).padStart(3, '0')}`, diff: i < 30 ? 0.05 : 0.001, strata: { district: i % 2 ? 'A' : 'B' } });
  rows.push({ id: 'pno-strata', diff: 0.04 });
  rows.push({ id: 'pnull', diff: null });
  const sel = selectViews(rows, { threshold: 0.02, controls: 5, controlMax: 0.002, seed: 7 });
  assert.equal(sel.affectedTotal, 31);
  assert.equal(sel.affected.length, 31);
  assert.equal(sel.control.length, 5);
  assert.equal(sel.controlsShort, false);
  for (const r of sel.affected) assert.equal(r.set, 'affected');
  for (const r of sel.control) assert.equal(r.set, 'control');
  assert.ok(sel.affected.every((r) => r.diff > 0.02));
  assert.ok(sel.control.every((r) => r.diff <= 0.002));
  assert.equal(sel.affected.find((r) => r.id === 'pno-strata').strata, undefined);
  assert.ok(sel.affected.every((r, i, a) => i === 0 || a[i - 1].id.localeCompare(r.id) <= 0), 'affected phải sắp theo id');
  assert.ok(sel.control.every((r, i, a) => i === 0 || a[i - 1].id.localeCompare(r.id) <= 0), 'control phải sắp theo id');
  assert.deepEqual(selectViews(rows, { threshold: 0.02, controls: 5, controlMax: 0.002, seed: 7 }), sel);

  // controlsShort khi không đủ ứng viên
  const short = selectViews(rows, { threshold: 0.02, controls: 100, controlMax: 0.002, seed: 7 });
  assert.equal(short.control.length, 20);   // 20 dòng diff 0,001
  assert.equal(short.controlsShort, true);

  // cap phân tầng: 3 nhóm × 5, cap 10 → largest remainder, hoà → khoá nhóm nhỏ hơn được thêm 1
  const capped = [];
  for (const g of ['C', 'A', 'B']) for (let i = 0; i < 5; i++) capped.push({ id: `${g}${i}`, diff: 1, strata: { district: g } });
  const cap = selectViews(capped, { threshold: 0.02, cap: 10, controls: 0, seed: 7 });
  assert.equal(cap.affectedTotal, 15);
  assert.equal(cap.affected.length, 10);
  const counts = {};
  for (const r of cap.affected) counts[r.strata.district] = (counts[r.strata.district] || 0) + 1;
  assert.deepEqual(counts, { A: 4, B: 3, C: 3 });
  assert.deepEqual(selectViews(capped, { threshold: 0.02, cap: 10, controls: 0, seed: 7 }), cap);
  // nhóm thiếu khoá stratify = nhóm '' (đứng đầu khi sắp khoá)
  const noStrata = [...capped.map((r) => ({ ...r, strata: undefined })), { id: 'zz', diff: 1, strata: { district: 'A' } }];
  const cap2 = selectViews(noStrata, { threshold: 0.02, cap: 7, controls: 0, seed: 7 });
  assert.equal(cap2.affected.length, 7);
});

function abSelectFixture() {
  const d = mkTmp('absel-');
  const dirs = { base: path.join(d, 'base'), after: path.join(d, 'after'), mask: path.join(d, 'mask') };
  for (const p of Object.values(dirs)) fs.mkdirSync(p, { recursive: true });
  const b = (id) => JSON.stringify(fwd(path.join(dirs.base, id + '.png')));
  const a = (id) => JSON.stringify(fwd(path.join(dirs.after, id + '.png')));
  const m = (id) => JSON.stringify(fwd(path.join(dirs.mask, id + '.png')));
  writeImages([
    `Image.new('RGB',(100,60),(0,0,0)).save(${b('pano_001_h000')})`,
    `Image.new('RGB',(100,60),(255,255,255)).save(${a('pano_001_h000')})`,
    // sky: khác nhau CHỈ ở vùng trời (cả hai đều là trời) → mask heuristic loại
    `im=Image.new('RGB',(100,60),(0,0,0)); im.paste(Image.new('RGB',(100,30),(100,150,220)),(0,0)); im.save(${b('pano_002_h000')})`,
    `im=Image.new('RGB',(100,60),(0,0,0)); im.paste(Image.new('RGB',(100,30),(90,140,210)),(0,0)); im.save(${a('pano_002_h000')})`,
    // pano_003: đổi ở 10 hàng trên; mask chỉ chọn 30 hàng dưới → diff 0
    `im=Image.new('RGB',(100,60),(0,0,0)); im.save(${b('pano_003_h000')})`,
    `im=Image.new('RGB',(100,60),(0,0,0)); im.paste(Image.new('RGB',(100,10),(255,255,255)),(0,0)); im.save(${a('pano_003_h000')})`,
    `im=Image.new('L',(100,60),0); im.paste(Image.new('L',(100,30),255),(0,30)); im.save(${m('pano_003_h000')})`,
    // chỉ có trong --base → missing
    `Image.new('RGB',(100,60),(0,0,0)).save(${b('pano_004_h000')})`,
  ]);
  return dirs;
}

test('ab_select CLI: mask xám, heuristic trừ trời, missing; in JSON cuối', { skip: !hasPil && 'không có python+Pillow' }, () => {
  const dirs = abSelectFixture();
  const SCRIPT = path.join(REPO, 'tools', 'qa', 'ab_select.mjs');
  const outFile = path.join(dirs.base, '..', 'ids.json');
  const args = [SCRIPT, '--base', fwd(dirs.base), '--after', fwd(dirs.after),
    '--out', fwd(outFile), '--mask', fwd(dirs.mask), '--threshold', '0.02', '--controls', '2', '--control-max', '0.002'];
  let r = spawnSync(process.execPath, args, { windowsHide: true, encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
  const st = JSON.parse(r.stdout.trim().split(/\r?\n/).pop());
  assert.equal(st.scanned, 3);
  assert.equal(st.missing, 1);
  assert.equal(st.affected, 1);
  assert.equal(st.affectedTotal, 1);
  assert.equal(st.controls, 2);
  assert.equal(st.controlsShort, false);
  assert.equal(st.ok, false);
  const ids = readJson(outFile);
  assert.equal(ids.length, 3);
  const aff = ids.find((x) => x.id === 'pano_001_h000');
  assert.equal(aff.set, 'affected');
  assert.equal(aff.diff, 1);
  // pano_003 có mask chỉ 30 hàng dưới (không đổi) → diff 0, thuộc control
  const mv = ids.find((x) => x.id === 'pano_003_h000');
  assert.equal(mv.set, 'control');
  assert.equal(mv.diff, 0);

  // không mask: pano_003 đổi ở hàng 0..9 nằm trong heuristic → affected
  const out2 = path.join(dirs.base, '..', 'ids2.json');
  r = spawnSync(process.execPath, [SCRIPT, '--base', fwd(dirs.base), '--after', fwd(dirs.after),
    '--out', fwd(out2), '--threshold', '0.02', '--controls', '0', 'pano_003_h000'], { windowsHide: true, encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
  const st2 = JSON.parse(r.stdout.trim().split(/\r?\n/).pop());
  assert.equal(st2.scanned, 1);
  assert.equal(st2.affected, 1);
  const ids2 = readJson(out2);
  assert.equal(ids2[0].id, 'pano_003_h000');
  assert.ok(ids2[0].diff > 0.02, `diff ${ids2[0].diff}`);

  // sky: heuristic loại trời ở cả hai khung → diff 0
  const out3 = path.join(dirs.base, '..', 'ids3.json');
  r = spawnSync(process.execPath, [SCRIPT, '--base', fwd(dirs.base), '--after', fwd(dirs.after),
    '--out', fwd(out3), '--threshold', '0.02', 'pano_002_h000'], { windowsHide: true, encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
  const st3 = JSON.parse(r.stdout.trim().split(/\r?\n/).pop());
  assert.equal(st3.scanned, 1);
  assert.equal(st3.affected, 0);
  assert.equal(readJson(out3)[0].diff, 0);
});

// ----------------------------------------------------------------------------------------------------------------
test('fb_probe: dải mặt tiền, medianS/V, chromaShare, speckle, hueBins, ratio; cỡ sai → skipped', { skip: !hasPil && 'không có python+Pillow' }, () => {
  const d = mkTmp('fbprobe-');
  const pairs = path.join(d, 'pairs');
  fs.mkdirSync(pairs, { recursive: true });
  const P = (id) => JSON.stringify(fwd(path.join(pairs, id + '.jpg')));
  writeImages([
    // view 1: REAL đỏ, GAME đỏ sẫm — toàn dải đồng màu
    `im=Image.new('RGB',(1928,498),(255,0,0)); im.paste(Image.new('RGB',(960,476),(128,0,0)),(968,22)); im.save(${P('pano_001_h000')}, quality=95)`,
    // view 2: nửa dải trắng (hàng 90..194), nửa dải kem (195..299), giống nhau hai bên
    `im=Image.new('RGB',(1928,498),(240,220,180)); im.paste(Image.new('RGB',(1928,105),(255,255,255)),(0,90)); im.save(${P('pano_002_h000')}, quality=95)`,
    `Image.new('RGB',(100,50)).save(${P('bad')}, quality=95)`,
  ]);
  const outFile = path.join(d, 'report.json');
  const FB = path.join(REPO, 'tools', 'qa', 'fb_probe.py');
  const r = spawnSync('python', ['-I', FB, '--pairs', fwd(pairs), 'pano_001_h000', '--out', fwd(outFile), '--per-view'],
    { windowsHide: true, encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
  const rep = JSON.parse(r.stdout.trim().split(/\r?\n/).pop());
  assert.equal(rep.n, 1);
  assert.equal(rep.skipped, 0);
  for (const side of ['real', 'game']) {
    for (const k of ['medianS', 'medianV', 'chromaShare', 'speckle']) assert.ok(k in rep[side], `thiếu ${side}.${k}`);
    assert.deepEqual(Object.keys(rep[side].hueBins).sort(), ['cream', 'grey', 'other', 'white', 'yellow']);
    const s = Object.values(rep[side].hueBins).reduce((x, y) => x + y, 0);
    close(s, 1, 1e-6, 'hueBins phải cộng thành 1');
  }
  // ảnh nén JPEG làm lệch màu vài phần nghìn → dùng dung sai thực tế
  close(rep.real.medianS, 1, 0.01, 'real medianS');
  close(rep.real.medianV, 1, 0.01, 'real medianV');
  close(rep.real.chromaShare, 1, 0.01, 'real chromaShare');
  assert.ok(rep.real.speckle !== null && rep.real.speckle < 10, `speckle ảnh phẳng quá lớn: ${rep.real.speckle}`);
  close(rep.real.hueBins.other, 1, 0.01, 'real other');
  close(rep.game.medianV, 128 / 255, 0.01, 'game medianV');
  close(rep.ratio.medianV, 128 / 255, 0.01, 'ratio medianV');
  assert.ok(!('perView' in rep), 'dòng in ra không được có perView');
  const onDisk = readJson(outFile);
  assert.ok('perView' in onDisk && onDisk.perView.length === 1);
  assert.equal(onDisk.n, 1);

  // in toàn bộ thư mục: bad bị skipped
  const r2 = spawnSync('python', ['-I', FB, '--pairs', fwd(pairs), 'all', '--per-view'], { windowsHide: true, encoding: 'utf8' });
  assert.equal(r2.status, 0, r2.stderr);
  const rep2 = JSON.parse(r2.stdout.trim().split(/\r?\n/).pop());
  assert.equal(rep2.n, 2);
  assert.equal(rep2.skipped, 1);
  assert.ok(!('perView' in rep2), 'dòng in ra không được có perView');
  // view kem/trắng: white + cream xấp xỉ nửa mỗi loại (210 hàng dải: 105 trắng + 105 kem)
  const r3 = spawnSync('python', ['-I', FB, '--pairs', fwd(pairs), 'pano_002_h000'], { windowsHide: true, encoding: 'utf8' });
  assert.equal(r3.status, 0, r3.stderr);
  const rep3 = JSON.parse(r3.stdout.trim().split(/\r?\n/).pop());
  assert.equal(rep3.n, 1);
  close(rep3.real.hueBins.white, 0.5, 0.03, 'white bin');
  close(rep3.real.hueBins.cream, 0.5, 0.03, 'cream bin');
});

// Đợt 7 phần còn lại: thành phần TUỲ CHỌN 'vegetation' (đề pano_ab_veg_prompt.md) — vắng thì đầu ra y như cũ; có thì đi qua
// normalize → decode → combine → aggregate và gác cổng được bằng primary ['vegetation'].
test('vegetation tuỳ chọn: normalize/decode/combine/aggregate + primary', () => {
  const base = { facades: 'same', buildings: 'same', layout: 'same', overall: { pick: 'X', strength: 1 } };
  const n0 = normalizeAb(base);
  assert.ok(!('vegetation' in n0));
  const n1 = normalizeAb({ ...base, vegetation: { pick: 'x', strength: 2 } });
  assert.deepEqual(n1.vegetation, { pick: 'X', strength: 2 });
  const d1 = decodeCall(n1, 'after'), d2 = decodeCall({ ...n1, vegetation: { pick: 'Y', strength: 1 } }, 'before');
  assert.equal(d1.vegetation.pick, 'after'); assert.equal(d2.vegetation.pick, 'after');
  const cv = combineView([d1, d2]);
  assert.equal(cv.vegetation.verdict, 'after');
  assert.deepEqual(Object.keys(combineView([decodeCall(n0, 'after')])).sort(), [...AB_COMPONENTS].sort());
  const views = Array.from({ length: 40 }, (_, i) => ({ id: 'v' + i, set: 'affected', components: combineView([decodeCall({ ...n1, vegetation: { pick: i < 32 ? 'X' : 'Y', strength: 1 } }, 'after')]) }));
  const agg = aggregate(views, { primary: ['vegetation'] });
  assert.equal(agg.sets.affected.components.vegetation.decision, 'improved');
  assert.ok(agg.accepted === false || agg.accepted === true);
  assert.equal(aggregate(views).sets.affected.components.facades.decision, 'inconclusive');
  const p = loadAbPrompt(path.join(REPO, 'tools', 'ai', 'pano_ab_veg_prompt.md'));
  assert.equal(p.version, 'v3-abveg'); assert.ok(p.text.includes('"vegetation"'));
});
