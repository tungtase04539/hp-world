import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const manifest = JSON.parse(fs.readFileSync(new URL('../content/gfx/textures.json', import.meta.url)));
const approved = {
  civ_brick_red_paver_yard: '4ab43caca8dbdd649dfdf44c79fa8b6852af34d9ef0029307c598a8f331f3b03',
  civ_cement_tile_pattern: '476738652e705a7e97b11c14c8643cf75d4efbb423abbe1634801786625994a5',
  civ_washed_stone_beige: 'dad7291c9d8f67f78a50459bc2b9335211f6012fa0e9f60c15267ac82b676b6c',
  mkt_concrete_floor_stained: 'b580a5b74cbb7186644dd289daa84ea8a9c9160be8397bd277cd2bfeefdc2680',
};
for (const [name, sha] of Object.entries(approved)) test('X0eS publishes verified repair of ' + name, () => {
  const uid = 'xd2-f789/gfx_xd2_' + name, row = manifest.rows.find(r => r.uid === uid);
  assert.ok(row, uid + ' is missing');
  const repair = row.provenance.seamlessRepair, gate = repair.publication;
  assert.equal(repair.approvedSourceSha256, sha); assert.equal(repair.qualityGatesUnchanged, true);
  assert.ok(repair.appearance.mean <= 2); assert.ok(repair.appearance.p95 <= 6);
  assert.equal(gate.status, 'ok'); assert.ok(gate.seam < .0001278568003835704); assert.ok(gate.exposure <= 2);
  assert.ok(gate.albedoMinPsnr >= 32); assert.ok(gate.rgbaMinPsnr >= 45); assert.equal(gate.deterministic, true);
  assert.equal(Object.keys(row.maps).length, 2);
  for (const kind of ['albedo', 'nrao']) for (const variant of ['full', 'lite']) {
    const file = manifest.files.find(f => f.path === row.maps[kind][variant]); assert.ok(file);
    assert.match(file.sha256, /^[a-f0-9]{64}$/); assert.ok(file.bytes > 80);
    assert.ok(file.path.startsWith(variant === 'full' ? 'assets/gfx/' : 'assets_lite/gfx/'));
  }
});
