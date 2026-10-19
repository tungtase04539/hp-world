// tests/ai/ds_pano_compare.test.mjs — phần offline của ds_pano_compare (đề, chuẩn hoá JSON, gộp mẫu, chọn view, tách ảnh ghép).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { spawnSync } from 'child_process';
import { loadPrompt, normalizeVerdict, combineSamples, expandIds, splitPair, SUBSYSTEMS, writeSummary } from '../../tools/ai/ds_pano_compare.mjs';

const py = (code, input) => spawnSync('python', ['-I', '-c', code], { windowsHide: true, input });
const hasPil = py('import PIL').status === 0;

test('loadPrompt: lấy đúng phần giữa dấu, có phiên bản + băm, đủ 10 hệ', () => {
  const p = loadPrompt();
  assert.match(p.text, /^You are a strict visual QA judge/);
  assert.ok(!p.text.includes('PROMPT END'));
  assert.match(p.version, /^v\d+/); assert.equal(p.hash.length, 10);
  for (const s of SUBSYSTEMS) assert.ok(p.text.includes(s), `đề thiếu hệ "${s}"`);
});

test('normalizeVerdict: kẹp số, enum lạ → mặc định, thiếu matchPct → lỗi', () => {
  const v = normalizeVerdict({ matchPct: 140.4, components: { layout: -5, buildings: '62' }, confidence: 3,
    issues: [{ what: 'x', where: 'LEFT-NEAR', category: 'nope', severity: 9, likelySubsystem: 'Trees', fix: 'y' }, { where: 'whole' }] });
  assert.equal(v.matchPct, 100); assert.equal(v.components.layout, 0); assert.equal(v.components.buildings, 62); assert.equal(v.components.light, null);
  assert.equal(v.confidence, 1); assert.equal(v.issues.length, 1);
  assert.deepEqual(v.issues[0], { what: 'x', where: 'left-near', category: 'building', severity: 5, likelySubsystem: 'trees', fix: 'y' });
  assert.equal(v.realUsable, true); assert.equal(v.gameBroken, false);
  assert.throws(() => normalizeVerdict({ components: {} }), /matchPct/);
});

test('combineSamples: trung bình điểm, lỗi lấy từ mẫu trung vị', () => {
  const mk = (p, tag) => ({ matchPct: p, components: { layout: p, buildings: p, facades: p, vegetation: p, streetlife: p, markings: p, light: p },
    issues: [{ what: tag }], confidence: 0.5, realUsable: true, gameBroken: false, summary: tag });
  const c = combineSamples([mk(40, 'a'), mk(60, 'b'), mk(50, 'c')]);
  assert.equal(c.matchPct, 50); assert.equal(c.issues[0].what, 'c'); assert.deepEqual(c.sampleScores, [40, 60, 50]);
});

test('expandIds + writeSummary: all / view / pano / ids.json; CSV thoát dấu phẩy và nháy', () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'pcmp-'));
  for (const v of ['pano_001_h000', 'pano_001_h045', 'pano_012_h090']) fs.writeFileSync(path.join(d, v + '.jpg'), '');
  fs.writeFileSync(path.join(d, '_debug_pano_001_h000.jpg'), '');
  assert.deepEqual(expandIds(['all'], d), ['pano_001_h000', 'pano_001_h045', 'pano_012_h090']);
  assert.deepEqual(expandIds(['1'], d), ['pano_001_h000', 'pano_001_h045']);
  assert.deepEqual(expandIds(['pano_012_h090', 'pano_012'], d), ['pano_012_h090']);
  fs.writeFileSync(path.join(d, 'ids.json'), JSON.stringify([{ id: 'pano_012_h090' }, 'pano_001_h045']));
  assert.deepEqual(expandIds([path.join(d, 'ids.json')], d), ['pano_012_h090', 'pano_001_h045']);
  fs.writeFileSync(path.join(d, 'pano_001_h000.json'), JSON.stringify({ id: 'pano_001_h000', pano: 'pano_001', heading: 0, matchPct: 55,
    components: {}, issues: [{ what: 'a, "b"', severity: 3, likelySubsystem: 'trees' }], flags: [] }));
  writeSummary(d);
  const csv = fs.readFileSync(path.join(d, '_summary.csv'), 'utf8').trim().split('\n');
  assert.equal(csv.length, 2); assert.ok(csv[1].includes('"a, ""b"""'));
});

test('splitPair: tách đúng REAL (trái) / GAME (phải) từ ảnh ghép 1928×498 và phóng; sai cỡ → lỗi', { skip: !hasPil && 'không có python+Pillow' }, async () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'pcmp-'));
  const f = path.join(d, 'pano_001_h000.jpg').replace(/\\/g, '/');
  py(`from PIL import Image\nim=Image.new('RGB',(1928,498),(255,255,255)); im.paste((255,0,0),(0,22,960,498)); im.paste((0,255,0),(968,22,1928,498)); im.save('${f}',quality=95)`);
  const [r, g] = await splitPair(f, 1.5);
  const probe = (url) => py(`import sys,base64,io\nfrom PIL import Image\nim=Image.open(io.BytesIO(base64.b64decode(sys.stdin.read().split(',')[1]))); print(im.size, im.getpixel((10,10)), im.getpixel((1430,700)))`, url).stdout.toString().trim();
  const pr = probe(r), pg = probe(g);
  assert.match(pr, /^\(1440, 714\) \(2[3-5]\d, [0-2]?\d, [0-2]?\d\) \(2[3-5]\d, [0-2]?\d, [0-2]?\d\)$/, pr);
  assert.match(pg, /^\(1440, 714\) \([0-2]?\d, 2[3-5]\d, [0-2]?\d\) \([0-2]?\d, 2[3-5]\d, [0-2]?\d\)$/, pg);
  const bad = path.join(d, 'pano_002_h000.jpg').replace(/\\/g, '/');
  py(`from PIL import Image\nImage.new('RGB',(100,50)).save('${bad}')`);
  await assert.rejects(splitPair(bad), /pair size/);
});
