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
for (const [name, sha] of Object.entries(approved)) test('X0eS repair records strict publication gates for ' + name, () => {
  const uid = 'xd2-f789/gfx_xd2_' + name, row = manifest.rows.find(r => r.uid === uid);
  if (!row) {
    const decisions = JSON.parse(fs.readFileSync(new URL('../docs/X0eS2_out/publication-decisions.json', import.meta.url)));
    const rejected = decisions.decisions.find(r => r.uid === uid);
    assert.equal(rejected.status, 'rejected'); assert.ok(rejected.reasons.length);
    const catalog = JSON.parse(fs.readFileSync(new URL('../content/gfx/materials.json', import.meta.url)));
    assert.ok(catalog.exclusions.some(r => r.pkg === 'xd2-f789' && r.file === 'img/gfx_xd2_' + name + '.png' && r.reason === 'VISUAL_CHECK_FAIL'));
    assert.ok(!manifest.files.some(f => f.path.includes('/gfx_xd2_' + name + '.')));
    return;
  }
  const repair = row.provenance.seamlessRepair, gate = repair.publication;
  assert.equal(repair.approvedSourceSha256, sha); assert.equal(repair.qualityGatesUnchanged, true);
  assert.ok(gate.seam < .0001278568003835704); assert.ok(gate.exposure <= 2);
  assert.ok(gate.albedoMinPsnr >= 32); assert.equal(gate.deterministic, true);
  if (repair.version === 2) {
    const reasons = [];
    if (repair.appearance.mean > 2 || repair.appearance.p95 > 6) reasons.push('owner_source_deltaE');
    if (repair.ghosting.ratio < .85) reasons.push('ghosting');
    if (repair.straightness && (!repair.straightness.detected || repair.straightness.maxDeviation > 2)) reasons.push('drain_straightness');
    assert.deepEqual(gate.reasons, reasons);
    assert.equal(gate.status, reasons.length ? 'box-rejected' : 'box-ok');
    assert.equal(repair.appearance.pass, repair.appearance.mean <= 2 && repair.appearance.p95 <= 6);
    assert.equal(repair.ghosting.min, .85); assert.equal(repair.ghosting.pass, repair.ghosting.ratio >= .85);
    assert.ok(Number.isFinite(repair.insideAppearance.mean)); assert.ok(Number.isFinite(repair.insideAppearance.p95));
    assert.equal(gate.gpuStatus, 'laptop GPU check pending'); assert.equal(gate.rgbaMinPsnr, null);
    assert.equal(gate.requiredGpuMinPsnr, 45); assert.equal(gate.probeCases, 0);
  } else {
    if (repair.version === 3) {
      assert.ok(repair.ghosting.ratio >= .85); assert.deepEqual(gate.reasons, []); assert.equal(gate.probeCases, 10);
      assert.match(gate.gpuStatus, /SwiftShader.*real-GPU.*pending/);
    }
    assert.ok(repair.appearance.mean <= 2); assert.ok(repair.appearance.p95 <= 6);
    assert.equal(gate.status, 'ok'); assert.ok(gate.rgbaMinPsnr >= 45);
  }
  assert.equal(Object.keys(row.maps).length, 2);
  for (const kind of ['albedo', 'nrao']) for (const variant of ['full', 'lite']) {
    const file = manifest.files.find(f => f.path === row.maps[kind][variant]); assert.ok(file);
    assert.match(file.sha256, /^[a-f0-9]{64}$/); assert.ok(file.bytes > 80);
    assert.ok(file.path.startsWith(variant === 'full' ? 'assets/gfx/' : 'assets_lite/gfx/'));
  }
});
