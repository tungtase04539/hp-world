// 28/10: entry character cards use owner-requested GPT portraits; both files must ship (Pages allowlist) with provenance.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const root = new URL('../../', import.meta.url);
const read = (p) => fs.readFileSync(new URL(p, root), 'utf8');
test('entry portraits: card markup, shipped files, allowlist and provenance', () => {
  const src = read('js/entry.js');
  assert.match(src, /assets\/brand\/ui3-out\/entry-\$\{gender===0\?'male':'female'\}\.webp/);
  assert.doesNotMatch(src, /out-portrait-ground/, 'old SVG silhouette removed');
  const manifest = JSON.parse(read('tools/pages_manifest.json'));
  const prov = JSON.parse(read('docs/brand/ui3-out-art.json'));
  for (const g of ['male', 'female']) {
    const file = `assets/brand/ui3-out/entry-${g}.webp`;
    const buf = fs.readFileSync(new URL(file, root));
    assert.equal(buf.subarray(0, 4).toString(), 'RIFF'); assert.equal(buf.subarray(8, 12).toString(), 'WEBP');
    assert.ok(buf.length < 40000, `${file} stays small (${buf.length} B)`);
    assert.ok(manifest.include.some((i) => i.glob === file), `${file} in Pages allowlist`);
    const p = prov.assets.find((a) => a.file === file);
    assert.ok(p && /^[a-f0-9]{64}$/.test(p.sha256) && p.model && p.prompt, `${file} provenance`);
    assert.doesNotMatch(p.prompt, /phố cảng|pho cang/i, 'no game/brand name in prompt');
  }
});
