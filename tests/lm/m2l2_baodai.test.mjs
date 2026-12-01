await import('../net/register.mjs');

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const { makeCtx, TARGETS } = await import('../../js/lm/index.js');
const { groundHeightNoDeck } = await import('../../js/terrain.js');
const registry = await import('../../js/lm/registry.js');
const activeBeforeImport = registry.lmActiveList();
const ownURL = new URL('../../js/lm/ds_baodai.js', import.meta.url);
const mod = await import(ownURL).catch(error => {
  if (error.code === 'ERR_MODULE_NOT_FOUND' && error.url === ownURL.href) return {};
  throw error;
});
const { EXTRAS, LM } = await import('../../js/mapdata.js');
const { LM_CENTROID } = await import('../../js/landmark_polys.js');
const read = file => fs.readFileSync(path.join(ROOT, file), 'utf8');
const sheet = JSON.parse(read('docs/v2/design/D9/data/landmarks.json')).landmarks.find(row => row.id === 'ds_lm_baodai');
const world = { lmMasses: [], facadeMats: [], roadNet: null };
const context = mod.lmTarget ? makeCtx('baodai', mod.lmTarget, { world, LAND_H: 2, groundHeightNoDeck }, null) : null;
const info = context ? mod.default.build(context.k) : undefined;
const rows = new Map();

function child(file, args = [], env = {}) {
  const result = spawnSync(process.execPath, [file, ...args], {
    cwd: ROOT, env: { ...process.env, ...env }, encoding: 'utf8', timeout: 180_000, maxBuffer: 8 << 20,
  });
  assert.equal(result.error, undefined, result.stderr || result.stdout);
  assert.equal(result.signal, null, result.stderr || result.stdout);
  assert.equal(result.status, 0, result.stderr || result.stdout);
  return result.stdout;
}

test('M2L2 sea facade faces east', () => {
  const d = info?.facadeDir ?? [NaN, NaN];
  assert.ok(d[0] >= 0.95, 'M2L2 sea facade east component ' + d[0]);
  assert.ok(Math.abs(Math.hypot(...d) - 1) < 1e-9);
});

for (const tier of [0, 1, 2, 3]) test('M2L2 deterministic real geometry and terrain fit T' + tier, () => {
  const output = child('tests/lm/fixtures/m2l2/tier_probe.mjs', [], { HP_TIER: String(tier) });
  const row = JSON.parse(output.split('\n').find(line => line.startsWith('M2L2_RESULT '))?.slice('M2L2_RESULT '.length) || '{}');
  assert.equal(row.tier, tier);
  assert.equal(row.built, true, 'T' + tier + ' builds the new villa');
  assert.ok(row.tris > 0 && row.tris <= (tier <= 1 ? 16000 : 45000));
  assert.ok(row.calls > 0 && row.calls <= 6);
  assert.equal(row.sha, row.repeatSHA, 'two builds have identical complete buffers');
  assert.equal(row.nan, 0);
  assert.equal(row.badNormals, 0);
  assert.equal(row.outsideMargin, 0, 'every vertex within footprint + 15 m');
  assert.equal(row.solids, 2);
  assert.equal(row.plants, 0);
  assert.equal(row.archesChecked, 10, 'ten actual open arch apertures');
  assert.equal(row.wingPitches.length, 4, 'actual east wing window pitch checked on both floors');
  assert.ok(row.glassLitFraction >= .3 && row.glassLitFraction <= .7, 'kit hash lights about half of windows');
  assert.equal(row.groundFits.length, 4, 'real hill, raised plateau and both 1:8 planes');
  rows.set(tier, row);
});

test('M2L2 LOD drops detail while preserving both arcades', () => {
  assert.equal(rows.size, 4);
  assert.ok(rows.get(0).tris <= rows.get(1).tris);
  assert.ok(rows.get(1).tris < rows.get(3).tris);
  assert.ok(rows.get(2).tris <= rows.get(3).tris);
  assert.equal(rows.get(0).features.drive, false);
  assert.equal(rows.get(1).features.modillions, 0);
  assert.equal(rows.get(1).features.balusters, false);
  assert.equal(rows.get(1).features.globes, 0);
  assert.equal(rows.get(3).features.drive, true);
  assert.ok(rows.get(3).features.modillions > 0);
  assert.equal(rows.get(3).features.globes, 4);
});

test('M2L2 frozen dimensions agree with D9 and legacy suppression is precise', () => {
  assert.ok(mod.DIMS && mod.lmTarget && mod.lmBudget);
  const { DIMS, lmTarget, lmBudget } = mod;
  function frozen(value) { if (value && typeof value === 'object') { assert.ok(Object.isFrozen(value)); for (const v of Object.values(value)) frozen(v); } }
  frozen(DIMS); frozen(lmTarget);
  assert.deepEqual(DIMS.pos, sheet.pos);
  assert.deepEqual(DIMS.polygon, sheet.footprintPolygon);
  assert.deepEqual(DIMS.storeys, sheet.look.floors);
  assert.deepEqual(DIMS.footprint, [sheet.footprintObb.long, sheet.footprintObb.short]);
  assert.equal(DIMS.basement, 1.5); assert.equal(DIMS.eave, .8); assert.equal(DIMS.hipDeg, 30);
  assert.equal(DIMS.chimneys, 2); assert.equal(DIMS.arches, 5);
  assert.deepEqual(DIMS.terrace, [34, 26]); assert.equal(DIMS.balustrade, .95); assert.equal(DIMS.stairWidth, 6);
  assert.equal(DIMS.centralBay, 11); assert.equal(DIMS.bayProjection, 1.2); assert.equal(DIMS.loggiaDepth, 2.4);
  assert.equal(DIMS.archClear, 1.6); assert.equal(DIMS.windowWidth, 1.1); assert.deepEqual(DIMS.windowHeights, [2.3, 2]);
  assert.equal(DIMS.driveWidth, 4); assert.equal(DIMS.terraceEast, 3);
  assert.deepEqual(lmBudget, { 3: sheet.budget.T3, 1: sheet.budget.T1, calls: sheet.budget.calls });
  assert.equal(lmTarget.key, 'baodai'); assert.equal(lmTarget.title, 'baodai'); assert.equal(lmTarget.site, DIMS.polygon);
  assert.deepEqual(lmTarget.legacy.circles, [[...EXTRAS.baodai, 17]]);
  const group = (x, z, isGroup = true) => ({ isGroup, position: { x, z } });
  assert.equal(lmTarget.legacy.groups(group(...EXTRAS.baodai)), true);
  assert.equal(lmTarget.legacy.groups(group(EXTRAS.baodai[0] + .03, EXTRAS.baodai[1] - .03)), true);
  assert.equal(lmTarget.legacy.groups(group(EXTRAS.baodai[0] + .04, EXTRAS.baodai[1] - .04)), false);
  assert.equal(lmTarget.legacy.groups(group(EXTRAS.baodai[0] + .06, EXTRAS.baodai[1])), false);
  assert.equal(lmTarget.legacy.groups(group(...EXTRAS.baodai, false)), false);
  assert.equal(mod.default.lmTarget, lmTarget); assert.equal(mod.default.lmBudget, lmBudget);
});

test('M2L2 module is inert in every production registry and source import graph', () => {
  assert.equal(typeof mod.default?.build, 'function');
  for (const table of [registry.LM_MODULES, registry.LM_BUDGETS, registry.LM_OPT_IN, registry.LM_REPLACES, TARGETS]) {
    assert.ok(table); assert.equal(Object.hasOwn(table, 'baodai'), false); assert.equal(Object.hasOwn(table, 'ds_baodai'), false);
  }
  assert.equal(registry.LM_OPT_IN.includes('baodai'), false); assert.equal(registry.LM_OPT_IN.includes('ds_baodai'), false);
  assert.deepEqual(registry.lmActiveList(), activeBeforeImport);
  const files = fs.readdirSync(path.join(ROOT, 'js'), { recursive: true }).filter(file => /\.[cm]?js$/.test(file) && file !== 'lm/ds_baodai.js');
  assert.deepEqual(files.filter(file => read('js/' + file).includes('ds_baodai')), []);
  assert.equal(LM_CENTROID.baodai, undefined, 'no generated LM centroid for the inert module');
  assert.equal(LM.baodai, undefined, 'no generated LM position for the inert module');
  // LTSTADa requires a site-centroid fallback. Derive its expected value from
  // D9 by triangle moments, independently of the production shoelace helper.
  const polygon = sheet.footprintPolygon, origin = polygon[0];
  let area2 = 0, momentX = 0, momentZ = 0;
  for (let i = 1; i < polygon.length - 1; i++) {
    const a = polygon[i], b = polygon[i + 1];
    const cross = (a[0] - origin[0]) * (b[1] - origin[1]) - (a[1] - origin[1]) * (b[0] - origin[0]);
    area2 += cross;
    momentX += cross * (origin[0] + a[0] + b[0]);
    momentZ += cross * (origin[1] + a[1] + b[1]);
  }
  const centroid = [momentX / (3 * area2), momentZ / (3 * area2)];
  assert.deepEqual(context.k.centroid, centroid, 'site-centroid fallback comes from the D9 footprint');
  assert.deepEqual(context.k.lm, centroid, 'site-centroid fallback also supplies the context position');
});

test('M2L2 import allocates no canvas, material or geometry and creates no globals', () => {
  assert.equal(typeof mod.default?.build, 'function');
  const output = child('tests/lm/fixtures/m2l2/inert_probe.mjs');
  const row = JSON.parse(output.trim());
  assert.deepEqual(row, { canvas: 0, material: 0, geometry: 0, kit: 0, globals: [] });
});

test('M2L2 deterministic source uses only kit materials and permitted imports', async () => {
  assert.equal(typeof mod.default?.build, 'function');
  const source = read('js/lm/ds_baodai.js');
  const code = source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '');
  assert.doesNotMatch(code, /[^\x00-\x7f]/, 'no Vietnamese string literal');
  assert.doesNotMatch(code, /Math\.random|\bDate\b|\b(?:setInterval|setTimeout|fetch)\s*\(/);
  assert.doesNotMatch(source, /Google|Street View|audit\//i);
  assert.doesNotMatch(code, /\b(?:PointLight|SpotLight|DirectionalLight|HemisphereLight|AmbientLight)\b/);
  const imports = [...source.matchAll(/\bfrom\s*['"]([^'"]+)['"]/g)].map(m => m[1]);
  assert.ok(imports.length > 0); assert.ok(imports.every(name => ['three', './kit.js'].includes(name)));
  const { BRAND_WATCH } = await import('../../js/brands.js');
  for (const brand of BRAND_WATCH) {
    const escaped = brand.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    assert.doesNotMatch(code, new RegExp('(^|[^\\p{L}\\p{N}])' + escaped + '(?=[^\\p{L}\\p{N}]|$)', 'iu'));
  }
});

test('M2L2 disposable checker overlay passes both budget tiers', () => {
  assert.equal(typeof mod.default?.build, 'function');
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'm2l2-test-check-'));
  try {
    child('tests/lm/fixtures/m2l2/lmcheck.mjs', ['--out', out]);
    const report = JSON.parse(fs.readFileSync(path.join(out, 'lm_check.json'), 'utf8'));
    assert.equal(report.ok, true); assert.deepEqual(report.tiers.map(t => t.tier), [3, 1]);
    for (const tier of report.tiers) {
      const row = tier.modules.ds_baodai;
      assert.equal(row.ok, true); assert.ok(row.tris <= mod.lmBudget[tier.tier]); assert.ok(row.calls <= mod.lmBudget.calls);
      assert.deepEqual(row.problems, []);
    }
  } finally { fs.rmSync(out, { recursive: true, force: true }); }
});
