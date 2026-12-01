import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createHash } from 'node:crypto';
import * as importer from '../tools/audio_catalog_sync.mjs';
import { catalog } from '../js/audio_catalog.js';
import { checkLedger, expectedStatus } from '../tools/audio/check_ledger.mjs';

const root = new URL('../', import.meta.url);
const storage = 'a'.repeat(40), hash = 'b'.repeat(64);
const newIds = ['ambience-park', 'ambience-water-01', 'ambience-water-02', 'ambience-crane-01', 'ambience-crane-02', 'ambience-bicycle-bell', 'ambience-horn-far'];
const synthesizedIds = ['ambience-gull-01', 'ambience-gull-02', 'ambience-scooter-pass-01', 'ambience-scooter-pass-02'];
function ambience(id = 'ambience-park') {
  return { id, kind: 'ambience', duration: 18, channels: 1, loop: false,
    full: { path: `assets/audio/ambience/${id}.ogg`, bytes: 123, sha256: hash },
    lite: { path: `assets_lite/audio/ambience/${id}.ogg`, bytes: 99, sha256: hash },
    provenance: { id, provider: null, rights: 'CC0-1.0', sha256: hash,
      sources: [{ author: 'Source author', url: 'https://example.invalid/source', file: 'source.wav', license: 'CC0-1.0', sha256: hash }],
      encoding: 'A21 encoding', transforms: { type: 'base' } }, audition: 'owner approval' };
}
const fixture = () => ({ ...structuredClone(catalog), entries: structuredClone(catalog.entries.filter(e => e.kind !== 'ambience' || ['ambience-harbour', 'ambience-station'].includes(e.id))) });
const context = { recipeIds: new Set(['ambience-park', 'ambience-test-middle']) };
function temporary(fn) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'e11-audio-'));
  try { return fn(dir); } finally { fs.rmSync(dir, { recursive: true, force: true }); }
}
function syncFixture(dir) {
  fs.mkdirSync(path.join(dir, 'content/audio'), { recursive: true }); fs.mkdirSync(path.join(dir, 'js'));
  for (const file of ['manifest.json', 'production_approval.json', 'provenance.jsonl']) fs.copyFileSync(new URL('content/audio/' + file, root), path.join(dir, 'content/audio', file));
}
const ledgerAt = dir => fs.readFileSync(path.join(dir, 'content/audio/provenance.jsonl'), 'utf8').trim().split('\n').map(JSON.parse);
const snapshot = dir => ['content/audio/manifest.json', 'content/audio/provenance.jsonl', 'js/audio_catalog.js'].map(file => fs.readFileSync(path.join(dir, file), 'utf8'));

test('E11 apply accepts existing/new A21 shapes and only the approved synthesis class', () => {
  assert.deepEqual(importer.APPLY_KINDS, ['sfx', 'ambience']);
  const manifest = fixture(), original = structuredClone(manifest), existing = ambience('ambience-harbour'), added = ambience();
  const next = importer.applyTable(manifest, [existing, added], storage, context);
  assert.equal(next.entries.find(e => e.id === added.id).duration, 18);
  assert.equal(next.entries.find(e => e.id === existing.id).full.sha256, hash);
  assert.deepEqual(manifest, original);
  assert.doesNotThrow(() => importer.applyTable(manifest, [existing], storage));
  assert.throws(() => importer.applyTable(manifest, [added], storage));
  assert.throws(() => importer.applyTable(manifest, [existing, existing], storage));
  assert.throws(() => importer.applyTable(manifest, [existing], 'HEAD'));
  temporary(dir => {
    fs.mkdirSync(path.join(dir, 'tools')); fs.writeFileSync(path.join(dir, 'tools/synth.mjs'), '// owner synthesis tool\n');
    const made = ambience(); made.provenance.rights = 'owner-synthesized-in-repo-2026-11-04';
    made.provenance.sources = []; made.provenance.transforms = { tool: 'tools/synth.mjs' };
    assert.doesNotThrow(() => importer.applyTable(manifest, [made], storage, { ...context, root: dir }));
    assert.throws(() => importer.applyTable(manifest, [made], storage, context));
    made.provenance.transforms.tool = 'tools/missing.mjs';
    assert.throws(() => importer.applyTable(manifest, [made], storage, { ...context, root: dir }));
    made.provenance.transforms.tool = '../outside.mjs';
    assert.throws(() => importer.applyTable(manifest, [made], storage, { ...context, root: dir }));
  });
});

test('E11 apply rejects unapproved ids, kinds, sources and blob directories', () => {
  const manifest = fixture();
  const rejects = change => { const row = ambience(); change(row); assert.throws(() => importer.applyTable(manifest, [row], storage, context)); };
  rejects(r => { r.id = 'sfx-new'; r.kind = 'sfx'; });
  rejects(r => { r.id = 'ambience-unused'; r.provenance.id = r.id; });
  for (const kind of ['music', 'voice']) {
    rejects(r => { r.id = manifest.entries.find(e => e.kind === kind).id; r.kind = kind; });
    rejects(r => { r.kind = kind; });
  }
  rejects(r => { r.id = 'ambience-harbour'; r.kind = 'sfx'; });
  rejects(r => { r.provenance.provider = 'external provider'; });
  rejects(r => { delete r.provenance.provider; });
  for (const key of ['author', 'url', 'file', 'sha256']) rejects(r => { delete r.provenance.sources[0][key]; });
  rejects(r => { r.provenance.sources[0].license = 'unapproved'; });
  rejects(r => { r.provenance.sources = []; });
  rejects(r => { r.provenance.sha256 = 'c'.repeat(64); });
  rejects(r => { r.provenance.id = 'ambience-other'; });
  rejects(r => { r.full.path = 'assets/audio/sfx/ambience-park.ogg'; });
  rejects(r => { r.lite.path = 'assets/audio/ambience/ambience-park.ogg'; });
  rejects(r => { r.loop = true; });
});

test('E11 new ambience has stable key order and sorted position without moving existing entries', () => {
  const manifest = fixture(), row = ambience();
  const next = importer.applyTable(manifest, [row, ambience('ambience-test-middle')], storage, context);
  assert.deepEqual(Object.keys(next.entries.find(e => e.id === row.id)), ['id', 'kind', 'duration', 'channels', 'loop', 'full', 'lite']);
  const ids = next.entries.filter(e => e.kind === 'ambience').map(e => e.id);
  assert.deepEqual(ids, [...ids].sort());
  assert.deepEqual(next.entries.filter(e => manifest.entries.some(before => before.id === e.id)), manifest.entries);
  assert.deepEqual(Object.keys(next.entries.find(e => e.id === 'ambience-harbour')), Object.keys(manifest.entries.find(e => e.id === 'ambience-harbour')));
});

test('E11 sync never needs recipes for no flags or SFX; rejects new A21 before any write', () => temporary(dir => {
  syncFixture(dir); importer.sync(dir);
  assert.equal(fs.existsSync(path.join(dir, 'content/audio/ambience_layers.json')), false);
  const sfx = catalog.entries.find(e => e.kind === 'sfx');
  const file = path.join(dir, 'apply.json');
  fs.writeFileSync(file, JSON.stringify([{ id: sfx.id, duration: .4, channels: 1, full: sfx.full, lite: sfx.lite, audition: 'approved' }]));
  const applied = importer.sync(dir, ['--apply', file, '--storage', storage]);
  assert.deepEqual(checkLedger(applied, ledgerAt(dir)), []);
  assert.equal(ledgerAt(dir).find(e => e.id === sfx.id).sourceAudition, 'approved');
  const before = snapshot(dir);
  fs.writeFileSync(file, JSON.stringify([{ ...sfx, id: 'sfx-new-unapproved', kind: 'sfx' }]));
  assert.throws(() => importer.sync(dir, ['--apply', file, '--storage', storage]), /New ambience id is not used by a recipe/);
  assert.deepEqual(snapshot(dir), before);
  fs.writeFileSync(file, JSON.stringify([ambience('ambience-test-middle')]));
  assert.throws(() => importer.sync(dir, ['--apply', file, '--storage', storage]));
  assert.deepEqual(snapshot(dir), before);
}));

test('E11 sync keeps ledger order, inherited approval, provenance encoding and atomic validation', () => temporary(dir => {
  syncFixture(dir); importer.sync(dir);
  const row = ambience('ambience-test-middle'), existing = ambience('ambience-harbour');
  const beforeLedger = ledgerAt(dir), old = beforeLedger.find(e => e.id === existing.id);
  fs.writeFileSync(path.join(dir, 'content/audio/ambience_layers.json'), JSON.stringify({ districts: { test: { base: { id: row.id } } } }));
  const file = path.join(dir, 'apply.json'); fs.writeFileSync(file, JSON.stringify([row, existing]));
  const applied = importer.sync(dir, ['--apply', file, '--storage', storage]), rows = ledgerAt(dir);
  assert.deepEqual(rows.map(e => e.id), applied.entries.map(e => e.id));
  assert.deepEqual(checkLedger(applied, rows), []);
  const added = rows.find(e => e.id === row.id), updated = rows.find(e => e.id === existing.id);
  assert.deepEqual(added.productionApproval, old.productionApproval);
  assert.equal(added.status, expectedStatus(applied.entries.find(e => e.id === row.id), applied));
  assert.equal(added.encoding, row.provenance.encoding); assert.equal(added.sourceAudition, row.audition);
  assert.deepEqual(updated.productionApproval, old.productionApproval);
  for (const previous of beforeLedger.filter(e => e.id !== existing.id)) assert.deepEqual(rows.find(e => e.id === previous.id), previous);
  const before = snapshot(dir); existing.provenance.sources[0].author = '';
  fs.writeFileSync(file, JSON.stringify([row, existing]));
  assert.throws(() => importer.sync(dir, ['--apply', file, '--storage', storage])); assert.deepEqual(snapshot(dir), before);
}));

test('E11 real catalog imports all A21 rows and preserves the owner production state', () => {
  const synthesized = synthesizedIds.filter(id => catalog.entries.some(e => e.id === id));
  assert.ok(synthesized.length === 0 || synthesized.length === 4);
  assert.equal(catalog.entries.length, synthesized.length ? 222 : 218);
  for (const [kind, count] of [['music', 8], ['voice', 150], ['sfx', 47]]) assert.equal(catalog.entries.filter(e => e.kind === kind).length, count);
  for (const id of newIds) assert.ok(catalog.entries.some(e => e.id === id), id);
  assert.match(catalog.storageSha, /^[a-f0-9]{40}$/); assert.notEqual(catalog.storageSha, '2a4e1d3905dfa22c0ab415e413c5ffbee2bf737e');
  assert.deepEqual(catalog.enabledKinds, ['voice', 'sfx', 'ambience']);
  assert.deepEqual(catalog.enabledRoles, ['V05', 'V06', 'V07', 'V08', 'V13', 'V14']);
  const rows = fs.readFileSync(new URL('content/audio/provenance.jsonl', root), 'utf8').trim().split('\n').map(JSON.parse);
  assert.deepEqual(rows.map(r => r.id), catalog.entries.map(e => e.id));
  for (const id of synthesized) { const row = rows.find(r => r.id === id); assert.match(row.rights, /^owner-synthesized/); assert.deepEqual(row.sources, []); }
});

test('E11 storage fixture distinguishes missing, wrong byte count and wrong digest', async () => {
  const { checkStorage } = await import('../tools/audio/check_storage.mjs');
  temporary(dir => {
    const bytes = Buffer.from('E11 storage fixture'), digest = createHash('sha256').update(bytes).digest('hex');
    const entry = ambience(), manifest = { entries: [entry] };
    for (const tier of ['full', 'lite']) {
      entry[tier].bytes = bytes.length; entry[tier].sha256 = digest;
      const file = path.join(dir, entry[tier].path);
      fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, bytes);
    }
    const lookup = relative => {
      const file = path.join(dir, relative);
      if (!fs.existsSync(file)) return null;
      const contents = fs.readFileSync(file);
      return { bytes: contents.length, sha256: createHash('sha256').update(contents).digest('hex') };
    };
    assert.deepEqual(checkStorage(manifest, lookup), []);
    fs.rmSync(path.join(dir, entry.lite.path));
    assert.equal(checkStorage(manifest, lookup).length, 1); assert.match(checkStorage(manifest, lookup)[0], /missing/i);
    fs.writeFileSync(path.join(dir, entry.lite.path), bytes);
    entry.full.bytes++;
    assert.equal(checkStorage(manifest, lookup).length, 1); assert.match(checkStorage(manifest, lookup)[0], /bytes/i);
    entry.full.bytes--; entry.full.sha256 = 'c'.repeat(64);
    assert.equal(checkStorage(manifest, lookup).length, 1); assert.match(checkStorage(manifest, lookup)[0], /sha256/i);
    entry.full.bytes++; assert.equal(checkStorage(manifest, lookup).length, 2);
  });
});

test('E11 guide credits upstream and all imported ambience source authors', () => {
  const guide = fs.readFileSync(new URL('js/guide.js', root), 'utf8');
  const cc0 = guide.split('\n').find(line => line.includes('const cc0='));
  assert.ok(cc0.includes("['JaggedStone','Loopable dungeon ambience (upstream of Wind whoosh loop)',O+'content/loopable-dungeon-ambience']"));
  assert.equal((cc0.match(/'100 CC0 SFX'/g) || []).length, 1); assert.equal((cc0.match(/'100 CC0 SFX #2'/g) || []).length, 1);
  const rows = fs.readFileSync(new URL('content/audio/provenance.jsonl', root), 'utf8').trim().split('\n').map(JSON.parse);
  for (const row of rows.filter(r => newIds.includes(r.id) || ['ambience-harbour', 'ambience-market', 'ambience-station', 'ambience-street'].includes(r.id))) {
    for (const source of row.sources) {
      assert.ok(guide.toLowerCase().includes(source.author.toLowerCase()), source.author);
      if (source.upstream) assert.ok(guide.includes(source.upstream.author), source.upstream.author);
      if (source.url.startsWith('https://kenney.nl/assets/')) assert.ok(guide.includes(source.url.split('/').at(-1)), source.url);
    }
  }
});
