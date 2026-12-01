import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { decodeKtx2 } from '../tools/gfx/ktx2_verify.mjs';
import { groutGridMetrics, groutGridPass } from '../tools/gfx/grout_grid.mjs';

const root = new URL('../', import.meta.url), uid = 'xd2-f789/gfx_xd2_civ_washed_stone_beige';
const read = async p => JSON.parse(await fs.readFile(new URL(p, root), 'utf8'));
test('published stone pixels must have a regular continuous grout grid; otherwise the row stays excluded', async () => {
  const out = 'docs/X0eS2_out/', manifest = await read(out + 'textures_manifest.json');
  const stone = manifest.rows.find(r => r.uid === uid);
  if (stone) {
    for (const variant of ['full', 'lite']) {
      const bytes = new Uint8Array(await fs.readFile(new URL(out + 'ktx2/' + stone.maps.albedo[variant], root)));
      const image = (await decodeKtx2(bytes, [0]))[0], m = groutGridMetrics(image);
      assert.equal(m.pass, true, variant + ' stone grout: ' + JSON.stringify(m.axes.map(({ projection, ...a }) => a)));
    }
  } else {
    const catalog = await read('content/gfx/materials.json'), repairs = await read('content/gfx/material_repairs.json');
    assert.ok(catalog.exclusions.some(e => e.file === 'img/gfx_xd2_civ_washed_stone_beige.png' && e.reason === 'VISUAL_CHECK_FAIL'));
    assert.ok(repairs.rejected.some(r => r.uid === uid && r.reasons.includes('grout_grid')));
    assert.ok(!manifest.files.some(f => f.path.includes('washed_stone')));
    for (const prefix of ['assets', 'assets_lite']) for (const map of ['albedo', 'nrao']) await assert.rejects(fs.access(new URL(`${out}ktx2/${prefix}/gfx/tex/xd2-f789/gfx_xd2_civ_washed_stone_beige.${map}.ktx2`, root)), { code: 'ENOENT' });
  }
});
test('every publication decision records source, processed and decoded grid results or a rejection', async () => {
  const report = await read('docs/X0eS2_out/publication-decisions.json');
  assert.equal(report.groutMaxPxAt1024, 2);
  for (const row of report.decisions) {
    assert.ok(row.grout?.source, row.uid);
    if (row.status !== 'ok') { assert.ok(row.reasons.length); continue; }
    const required = row.uid === uid;
    assert.equal(groutGridPass(row.grout.source, { required }), true, row.uid);
    for (const variant of ['full', 'lite']) for (const stage of ['processed', 'decoded']) assert.equal(groutGridPass(row.grout[variant]?.[stage], { required }), true, row.uid + '/' + variant + '/' + stage);
  }
});
