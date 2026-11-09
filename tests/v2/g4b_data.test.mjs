import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { generateG4Look } from '../../tools/v2/gen_g4_look.mjs';
import { loadTables } from './harness.mjs';
import {resolveNx20Inputs} from '../helpers/nx20_inputs.mjs';

const root = new URL('../../', import.meta.url);
const read = p => fs.readFileSync(new URL(p, root), 'utf8');
const table = () => JSON.parse(read('content/v2/jobs_food_look.json'));
const hash = s => createHash('sha256').update(s).digest('hex');
const canonical = 'banh_da_cua nem_cua_be banh_mi_que bun_ca_cay tra_da ca_phe bac_xiu ca_phe_muoi xoi com_ben com_ca com_phuong banh_cuon bun_rieu bun_oc pho_bo pho_ga banh_da_tron bun_cha bun_dau banh_beo sui_din che_do_den che_do_xanh banh_duc_lac banh_ran chao_ca chao_suon banh_goi mien_ga'.split(' ');

test('G4b data: all 30 canonical servings retain D5 parts and all four plating mappings', () => {
  const t = table(), tables = loadTables(root, ['foods', 'recipes']);
  assert.deepEqual(t.foods.map(f => f.id), canonical);
  assert.equal(t.foods.length, tables.foods.rows.length);
  assert.deepEqual(Object.keys(t.looks), ['tam_duoc', 'on', 'kheo', 'rat_kheo']);
  for (const f of t.foods) {
    assert.equal(f.slot, canonical.indexOf(f.id) + 1);
    assert.ok(t.vessels[f.vessel]);
    assert.ok(f.parts.length > 0);
    assert.deepEqual(Object.keys(f.looks), Object.keys(t.looks));
    for (const name of Object.keys(t.looks)) assert.equal(f.looks[name], name);
    for (const part of f.parts) {
      assert.ok(t.partShapes.includes(part.shape), `${f.id}:${part.shape}`);
      for (const token of part.token.match(/fd\.[a-z_]+/g) || []) assert.ok(t.tokens[token], token);
      for (const vessel of part.token.match(/vs\.[a-z_]+/g) || []) assert.ok(t.vessels[vessel], vessel);
    }
    for (const id of f.steps) assert.ok(t.stations[id], id);
  }
});

test('G4b data: 16 stations, five line segments and supplied D3 anchors resolve', () => {
  const t = table();
  assert.equal(Object.keys(t.stations).length, 16);
  assert.deepEqual(t.bepLine.dims, { w: 4.8, d: 0.7, h: 0.85, splash: 0.6, shelfAt: 1.6 });
  assert.deepEqual(t.bepLine.segments.map(s => s.id), ['rua', 'nhat_rau', 'so_che', 'bep_nau', 'bay_mon']);
  for (const [id, s] of Object.entries(t.stations)) {
    assert.equal(s.workRect.length, 2);
    assert.ok(s.workRect.every(n => Number.isFinite(n) && n > 0));
    assert.ok(Number.isFinite(s.surfaceH));
    for (const p of s.dynamic) assert.ok(t.cookware[p] || t.vessels[p], `${id}:${p}`);
    if (!s.module) assert.ok(t.anchors[id]?.shopId, id);
  }
  assert.deepEqual(t.rieu.stages.map(s => s.id), ['duc', 'sui', 'ket', 'noi_tang', 'vo_tang']);
  assert.deepEqual(t.phin.stages.map(s => s[0]), ['kho', 'u', 'no', 'che', 'giot', 'xong']);
  assert.deepEqual(Object.keys(t.ramps), ['FRY', 'GRILL', 'BLANCH', 'SIMMER', 'STEAM']);
  for(const [jobId,job] of Object.entries(t.jobs)){
    assert.ok(job.stations.length>0,jobId);
    for(const id of job.stations)assert.equal(t.stations[id].job,jobId);
  }
});

test('G4b data: dish references use G16a, stage glyphs alone are fd vectors', () => {
  const t = table(), sprite = read('assets/v2/d2-icons.svg'), glyphs = read('assets/v2/food/food-glyphs.svg');
  const ids = [...glyphs.matchAll(/<symbol\b[^>]*id="([^"]+)"/g)].map(m => m[1]);
  assert.equal(ids.length, 10);
  assert.ok(ids.every(id => /^fd-(?:rieu-|heat-|drip-|light-)/.test(id)));
  for (const s of t.rieu.stages) assert.ok(ids.includes(s.glyph));
  for (const f of t.foods) {
    assert.match(f.iconHref, /^assets\/v2\/d2-icons\.svg#d2-dish-/);
    assert.ok(sprite.includes(`id="${f.iconHref.split('#')[1]}"`), f.id);
  }
  assert.ok(new Set(t.foods.map(f => f.iconHref)).size < 30);
  assert.doesNotMatch(glyphs, /<(?:text|tspan|image|script|foreignObject|style)\b|\bon\w+\s*=|(?:href|url)\s*=/i);
  assert.deepEqual([...glyphs.matchAll(/<\/?([\w-]+)/g)].map(m => m[1]).filter(x => !['svg', 'symbol', 'g', 'path', 'circle', 'ellipse', 'rect', 'line', 'polyline', 'polygon'].includes(x)), []);
});

test('G4b checked originals: dishes, anchors and all source hashes equal committed projections', t => {
  const source=resolveNx20Inputs('g4b',{override:process.env.G4B_INPUT});t.after(source.dispose);
  const actual=table(),expected=JSON.parse(generateG4Look(source.dir,{root})['content/v2/jobs_food_look.json']);
  assert.equal(Object.keys(expected.source.hashes).length,18);
  assert.deepEqual(expected.source.hashes,actual.source.hashes);
  for(const [p,h] of Object.entries(actual.source.hashes))assert.equal(hash(fs.readFileSync(source.dir+'/'+p)),h,p);
  delete actual.source;delete expected.source;assert.deepEqual(actual,expected);
});

test('G4b generator: two checks preserve bytes and mtimes; source reproduction is exact', t => {
  const source=resolveNx20Inputs('g4b',{override:process.env.G4B_INPUT});t.after(source.dispose);
  const input=source.dir,paths=['content/v2/jobs_food_look.json','assets/v2/food/food-glyphs.svg'];
  const generated=generateG4Look(input,{root}),outputPath=p=>new URL(p,root);
  const before = paths.map(p => ({ p, bytes: fs.readFileSync(outputPath(p),'utf8'), stat: fs.statSync(outputPath(p)) }));
  for (let i = 0; i < 2; i++) {
    const r = spawnSync(process.execPath, ['tools/v2/gen_g4_look.mjs', '--input', input, '--check'], { cwd: root, encoding: 'utf8', timeout:30000 });
    assert.equal(r.status, 0, r.stdout + r.stderr);
  }
  for (const f of before) {
    assert.equal(fs.readFileSync(outputPath(f.p),'utf8'), f.bytes);
    assert.equal(fs.statSync(outputPath(f.p)).mtimeMs, f.stat.mtimeMs);
    assert.equal(generated[f.p], f.bytes);
  }
  const provenance=JSON.parse(generated[paths[0]]).source;
  assert.deepEqual(provenance,table().source);
  for (const [p, expected] of Object.entries(provenance.hashes)) assert.equal(hash(fs.readFileSync(`${input}/${p}`)), expected, p);
});
