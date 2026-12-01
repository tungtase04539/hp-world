import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {pathToFileURL} from 'node:url';
import {getSharp} from '../../npc4_lite_rebuild.mjs';
import {facts16, ustar, untar} from '../nqocq2/bundle.mjs';
import {GLB_PART_BYTES, joinGlbParts} from '../../../js/glbparts.js';
import {ASSET_PARENT, SOURCE_HASHES, sha256, locatePatch, makePlain, auditPlain, albedo} from './nqtagplain.mjs';

const json = value => Buffer.from(JSON.stringify(value, null, 2) + '\n');
export async function build(out) {
  out = path.resolve(out);
  const rows = [], files = new Map(), sharp = getSharp();
  await fs.mkdir(out, {recursive: true});
  for (const [name, expected] of Object.entries(SOURCE_HASHES)) {
    const before = execFileSync('git', ['show', ASSET_PARENT + ':' + name], {timeout: 60000, maxBuffer: 64 * 1048576});
    assert.equal(sha256(before), expected, 'not the shipped source');
    const patch = await locatePatch(before), candidate = await makePlain(before, patch);
    const second = await makePlain(before, patch);
    assert(candidate.equals(second), 'fresh PNG encodes differ');
    const {diff, report} = await auditPlain(before, candidate, patch);
    const facts = facts16(candidate, name), tier = name.startsWith('assets_lite') ? 1 : 3;
    assert(facts.tris <= (tier === 1 ? 14900 : 29900));
    assert.equal(facts.joints.length, 24); assert.equal(facts.actions.length, 8);
    for (const [phase, bytes] of [['before', before], ['candidate', candidate]]) {
      const dest = path.join(out, phase, name); await fs.mkdir(path.dirname(dest), {recursive: true}); await fs.writeFile(dest, bytes);
    }
    const art = path.join(out, 'pixels', 'T' + tier); await fs.mkdir(art, {recursive: true});
    for (const [key, mask] of Object.entries({core: patch.core, patch: patch.mask, border: patch.border, lettering: patch.lettering, diff})) {
      await fs.writeFile(path.join(art, key + '.bin'), mask);
      const rgba = Buffer.alloc(mask.length * 4);
      for (let i = 0; i < mask.length; i++) rgba.set([mask[i] ? 255 : 0, mask[i] ? 255 : 0, mask[i] ? 255 : 0, 255], i * 4);
      await sharp(rgba, {raw: {width: patch.width, height: patch.height, channels: 4}}).png().toFile(path.join(art, key + '.png'));
    }
    const after = await albedo(candidate);
    for (const [phase, raw] of [['before', patch.rgba], ['after', after.rgba]])
      await sharp(raw, {raw: {width: patch.width, height: patch.height, channels: 4}}).png().toFile(path.join(art, phase + '_albedo.png'));
    const parts = [];
    if (tier === 3) {
      for (let start = 0, i = 0; start < candidate.length; start += GLB_PART_BYTES, i++) {
        const bytes = candidate.subarray(start, Math.min(start + GLB_PART_BYTES, candidate.length));
        const relative = name + '.part' + i, dest = path.join(out, 'parts', relative);
        await fs.mkdir(path.dirname(dest), {recursive: true}); await fs.writeFile(dest, bytes);
        parts.push({path: relative, bytes: bytes.length, sha256: sha256(bytes)});
      }
      const buffers = await Promise.all(parts.map(async p => { const b = await fs.readFile(path.join(out, 'parts', p.path)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.length); }));
      assert(Buffer.from(joinGlbParts(buffers)).equals(candidate), 'split parts do not reproduce candidate');
    }
    const row = {path: name, tier, bytes: candidate.length, ...report, validation: facts, deterministicRepeat: sha256(second),
      parts, partBytes: GLB_PART_BYTES, joinedPartsSha256: parts.length ? sha256(candidate) : null};
    rows.push(row); files.set(name, candidate);
    await fs.writeFile(path.join(art, 'audit.json'), json(row));
    console.log('NQTAGPLAIN_BUILD T' + tier + ' lettering=' + patch.metadata.letteringPixels + '->0 changed=' + report.changedPixels + ' outside=0 nonAlbedo=identical');
  }
  const manifest = {schema: 'hp.nqtagplain/1', sourceParent: ASSET_PARENT, files: rows, ownerDecision: '15/11/2026 option A: miếng xanh đen trơn, không chữ', publication: 'owner review required; no pin change or publication'};
  files.set('NQTAGPLAIN_MANIFEST.json', json(manifest));
  const tar = ustar(files), archive = untar(tar);
  for (const [name, bytes] of files) assert(archive.get(name).equals(bytes));
  await fs.writeFile(path.join(out, 'candidate.tar'), tar);
  await fs.writeFile(path.join(out, 'manifest.json'), json({...manifest, tarSha256: sha256(tar)}));
  console.log('NQTAGPLAIN_TAR sha256=' + sha256(tar));
  return manifest;
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  assert.equal(process.argv[2], '--out'); assert(process.argv[3]); await build(process.argv[3]);
}
