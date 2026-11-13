await import('./net/register.mjs');
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';

const sectors = JSON.parse(fs.readFileSync(new URL('../tools/data/ring/sectors.json', import.meta.url)));
const own = sectors.sectors.filter(s => s.ring === 'B' && s.world !== 'out'
  && s.rMin > 6000 && s.x < 0 && s.z < 0).sort((a, b) => a.z - b.z || a.x - b.x).map(s => s.key);
const sectorUrl = new URL('../content/cityx/ring_b/nw/sector.json', import.meta.url);
const sector = fs.existsSync(sectorUrl) ? JSON.parse(fs.readFileSync(sectorUrl)) : null;
const driverUrl = new URL('../tools/data/ring_b_nw.mjs', import.meta.url);
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
let driver;
try { driver = await import(driverUrl.href); }
catch (error) {
  if (error.code !== 'ERR_MODULE_NOT_FOUND' || error.url !== driverUrl.href) throw error;
  driver = {};
}

test('R2a owns all 104 NW ring-B keys', () => {
  const missing = own.filter(k => !new Set(sector?.ownedKeys ?? []).has(k));
  assert.equal(missing.length, 0, 'R2a missing ' + missing.length + ' of 104 owned keys');
});

test('R2a exact ownership is pinned, disjoint from every R1 quadrant and completes NW B', () => {
  assert.equal(own.length, 104);
  assert.equal(new Set(own).size, 104);
  assert.equal(sha(own.join('\n') + '\n'), 'b2f3f3a585d9d53ac86bb069d797ff3e3b3b5299d1d1907138ec8dcb48fdab19');
  for (const quadrant of ['nw', 'ne', 'sw', 'se']) {
    const r1 = JSON.parse(fs.readFileSync(new URL(`../content/cityx/ring_a/${quadrant}/sector.json`, import.meta.url)));
    assert.deepEqual(r1.ownedKeys.filter(k => own.includes(k)), []);
    if (quadrant === 'nw') {
      const border = r1.ownedKeys.filter(k => r1.sourceRingByKey[k] === 'B');
      assert.equal(border.length, 13);
      assert.equal(new Set([...own, ...border]).size, 117);
    }
  }
});

test('R2a exposes the offline ring-B build entry point', () => {
  assert.equal(typeof driver.buildRingBSector, 'function');
});

test('R2a rejects key-sha drift, a foreign key, CSV pin drift and malformed CSV rows', async () => {
  assert.equal(typeof driver.verifyRingBInputs, 'function');
  assert.equal(typeof driver.validateCsvRow, 'function');
  const options = {
    sectors, ownedKeys: own,
    ownedKeySha256: 'b2f3f3a585d9d53ac86bb069d797ff3e3b3b5299d1d1907138ec8dcb48fdab19',
    csvSha256: '32fb2fbd593a86c1d8a3f146bc033448ea143fa0adb9a966e048061343ab8c11',
    sourceCsvSha256: '32fb2fbd593a86c1d8a3f146bc033448ea143fa0adb9a966e048061343ab8c11',
  };
  assert.deepEqual(driver.verifyRingBInputs(options).ownedKeys, own);
  assert.throws(() => driver.verifyRingBInputs({ ...options, ownedKeySha256: '0'.repeat(64) }), /key.sha/i);
  assert.throws(() => driver.verifyRingBInputs({ ...options, ownedKeys: [...own.slice(1), '0,0'] }), /owned key/i);
  assert.throws(() => driver.verifyRingBInputs({ ...options, csvSha256: '0'.repeat(64) }), /CSV sha256/);
  assert.throws(() => driver.validateCsvRow(['invalid']), /CSV row/);
  const fields = ['fixture', '', '10.5', '3', 'residential', '', '', '', '', '', '', 'ring', 'POLYGON ((106.61 20.91,106.611 20.91,106.611 20.911,106.61 20.91))'];
  assert.equal(driver.validateCsvRow(fields).id, 'fixture');
  assert.throws(() => driver.validateCsvRow(fields.with(12, 'POLYGON ((NaN 20.91,106.611 20.91,106.611 20.911,NaN 20.91))')), /CSV row/);
});

let fixtureEvidence;
async function probe() {
  assert.equal(typeof driver.probeRingBUpstream, 'function');
  if (fixtureEvidence) return fixtureEvidence;
  const scratchRoot = process.env.R2A_TEST_SCRATCH || os.tmpdir();
  fs.mkdirSync(scratchRoot, { recursive: true });
  const scratch = fs.mkdtempSync(path.join(scratchRoot, 'r2a-fixture-'));
  try {
    const first = await driver.probeRingBUpstream({ out: path.join(scratch, 'first') });
    const again = await driver.probeRingBUpstream({ out: path.join(scratch, 'again') });
    fixtureEvidence = { ...first, repeat: again };
    return fixtureEvidence;
  } finally { fs.rmSync(scratch, { recursive: true, force: true }); }
}

test('R2a shared B fixture has deep-valid finite building geometry and stable source ids', async () => {
  const evidence = await probe();
  assert.equal(evidence.ringBOwned, true);
  assert.equal(evidence.schemaValidation.ok, true, evidence.schemaValidation.errors?.join('; '));
  assert.equal(evidence.finiteGeometry, true);
  assert.equal(evidence.buildingIds.length, 1);
  assert.deepEqual(evidence.buildingIds, evidence.repeat.buildingIds);
  assert.deepEqual(evidence.files, evidence.repeat.files);
});

test('R2a XB8c1 must emit ground and source road/water/bridge surfaces for a B cell', async () => {
  const evidence = await probe();
  assert.equal(evidence.supported, true,
    'XB8c1: ring-B shared builder missing ' + evidence.missing.join(', '));
});

test('R2a R1a seam fixture supplies heights for every port facing OWN', () => {
  const seams = JSON.parse(fs.readFileSync(new URL('../content/cityx/ring_a/nw/seams.json', import.meta.url)));
  const ports = seams.crossings.filter(p => p.kind === 'cell' && own.includes(p.toKey));
  assert.ok(ports.length > 0, 'R1a must expose seam obligations facing R2a');
  const withoutHeight = ports.filter(p => !Number.isFinite(p.height)
    && !(p.point.length === 3 && Number.isFinite(p.point[1])));
  assert.equal(withoutHeight.length, 0,
    'R1a: ' + withoutHeight.length + '/' + ports.length + ' facing ports lack recorded height');
});

test('R2a index contains the complete schema and payload inventory', () => {
  assert.ok(sector, 'R2a has no accepted sector index');
  assert.equal(sector.schema, 'hp.ring-b.sector/1');
  assert.equal(sector.quadrant, 'nw');
  assert.equal(sector.tile, 450);
  assert.equal(sector.playableRadius, 10000);
  assert.deepEqual(sector.ownedKeys, own);
  assert.ok(Array.isArray(sector.inventory) && sector.inventory.length > 0);
  assert.equal(new Set(sector.inventory.map(f => f.path)).size, sector.inventory.length);
  for (const file of sector.inventory) {
    assert.match(file.path, /^[\x20-\x7e]+$/);
    assert.ok(!file.path.startsWith('/') && !file.path.split('/').includes('..'));
    assert.ok(Number.isSafeInteger(file.bytes) && file.bytes >= 0);
    assert.match(file.sha256Raw, /^[a-f0-9]{64}$/);
  }
  assert.ok(sector.costs && sector.sources && sector.manifest);
});

test('R2a is not referenced by runtime js or server modules', () => {
  const result = spawnSync('git', ['grep', '-n', '-E', 'ring_b/|hp[.]ring-b[.]sector', '--', 'js', 'server'], {
    cwd: new URL('../', import.meta.url), encoding: 'utf8', timeout: 30000,
  });
  assert.equal(result.status, 1, result.stdout || result.stderr);
});
