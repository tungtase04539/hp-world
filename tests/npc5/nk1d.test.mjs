import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';

// This is an unmet acceptance witness. It does not certify six assembled looks.
// Source/fixture reads are hermetic; every jobs-out access is inside the guard.
const repo = fileURLToPath(new URL('../../', import.meta.url));
const fixture = JSON.parse(fs.readFileSync(new URL('./fixtures/nk1d/pilot.json', import.meta.url), 'utf8'));

test('NK1d FEATURE: actual six-look pilot implementation and reviewed receipt exist', () => {
  const missing = fixture.provisions.filter(p => !fs.existsSync(path.join(repo, p.path)));
  assert.deepEqual(missing, [],
    `FEATURE NK1d: base cannot assemble the six D4 pilot looks; missing ${missing.map(p => p.path).join(', ')}`);
  const python = fs.readFileSync(path.join(repo, 'tools/npc5/blender/pilot.py'), 'utf8');
  assert.match(python, /^def build_family\(/m);
  const receipt = JSON.parse(fs.readFileSync(path.join(repo, 'content/v2/npc5/pilot_contract.json'), 'utf8'));
  assert.equal(receipt.status, 'validated', 'automated and agent validation must be completed');
  assert.equal(receipt.ownerLook, 'pending', 'owner review stays separate from automated and agent review');
});

test('NK1d host-only evidence: six actual pilot outputs and capture exist', async t => {
  if (process.env.NPC5_HOST !== '1') {
    t.skip('NPC5_HOST unset: host-only evidence');
    return;
  }

  const evidence = '/Users/macstudio/hp-world-work/jobs-out/NK1dd';
  const out = path.join(evidence, 'out');
  const manifestPath = path.join(out, 'MANIFEST.json');
  assert.ok(fs.existsSync(manifestPath), 'HOST NK1d: actual six-look pilot MANIFEST.json is missing');
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  assert.equal(manifest.schema, 'npc5-bundle/1');
  assert.deepEqual(manifest.looks.map(l => l.d4Id).sort(), fixture.pilots.map(p => p.id).sort());
  assert.ok(manifest.parts.length > 0, 'a source receipt cannot attest complete pilot geometry');
  assert.ok(manifest.textures.length > 0, 'NK1c masks and face layers must be actual outputs');

  const files = new Map();
  for (const item of [...manifest.parts, ...manifest.textures]) {
    const file = item.file;
    assert.ok(file && typeof file.path === 'string', `missing file receipt: ${item.id}`);
    assert.ok(!path.isAbsolute(file.path) && !file.path.includes('\\') &&
      file.path.split('/').every(p => p && p !== '.' && p !== '..'), 'output paths must stay relative');
    let current = out;
    for (const part of file.path.split('/')) {
      current = path.join(current, part);
      assert.ok(!fs.lstatSync(current).isSymbolicLink(), 'output receipts must not follow links');
    }
    const bytes = fs.readFileSync(current);
    assert.equal(bytes.length, file.bytes);
    assert.equal(createHash('sha256').update(bytes).digest('hex'), file.sha256);
    files.set(file.path, bytes);
  }

  // This existing checker is necessary but insufficient: pose, attachment,
  // penetration, source-crop and repeat-build oracles remain unimplemented.
  const { validateBundle } = await import('../../tools/npc5/check_kit.mjs');
  const read = p => JSON.parse(fs.readFileSync(path.join(repo, p), 'utf8'));
  const contract = read('content/v2/npc5/source_contract.json');
  assert.equal(contract.assetPin, fixture.assetPin);
  for (const file of [...contract.ingestion, ...contract.references]) {
    assert.ok(!path.isAbsolute(file.path) && !file.path.split('/').includes('..'));
    const source = path.join(repo, file.path);
    if (fs.existsSync(source)) files.set(file.path, fs.readFileSync(source));
  }
  const result = validateBundle(manifest, {
    contract, files, mode: 'pilot', kit: read('content/v2/look_kit.json'),
    looks: read('content/v2/npc_looks.json'), outfits: read('content/v2/player_outfits.json'),
    index: read('content/v2/npc_index.json')
  });
  assert.equal(result.ok, true, JSON.stringify(result.errors));
  for (const name of ['contact_sheet.jpg', 'index.html']) {
    const capture = path.join(evidence, 'pilot-shots', name);
    assert.ok(fs.existsSync(capture) && fs.statSync(capture).size > 0, `HOST NK1d: ${name} is missing`);
  }
});
