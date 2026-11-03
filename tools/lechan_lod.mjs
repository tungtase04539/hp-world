#!/usr/bin/env node
// A8 offline build. Geometry remains uncompressed for host gltfpack -c -kn -km -noq.
// node tools/lechan_lod.mjs --source /path/to/source/lechan.glb --out /work/evidence/out-assets
import fs from 'node:fs/promises';
import path from 'node:path';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { createHash } from 'node:crypto';
import { gzipSync } from 'node:zlib';
import { readGLB, writeGLB, bounds } from './lib/glb_io_a8.mjs';
import { simplify } from './lib/simplify.mjs';

const sha256 = b => createHash('sha256').update(b).digest('hex');
export async function buildLODs({ source, out, fullTriangles = 58000, liteTriangles = 3000 }) {
  if (fullTriangles > 60000 || liteTriangles > 6000) throw Error('A8 triangle budgets: full <= 60000, lite <= 6000');
  let sharp;
  try { sharp = createRequire(import.meta.url)('sharp'); }
  catch { sharp = createRequire(new URL('../server/package.json', import.meta.url))('sharp'); }
  const src = await readGLB(source), sourceHash = sha256(src.bytes);
  if (src.json.skins?.length || src.json.animations?.length || src.meshes.length !== 1 || src.meshes[0].length !== 1) throw Error('Expected the audited static Lê Chân mesh');
  const manifest = [], normalImages = new Set();
  for (const m of src.json.materials) if (m.normalTexture) normalImages.add(src.json.textures[m.normalTexture.index].source);
  const albedoImages = new Set(src.json.materials.filter(m => m.pbrMetallicRoughness?.baseColorTexture).map(m => src.json.textures[m.pbrMetallicRoughness.baseColorTexture.index].source));
  const originalBounds = bounds(src.meshes[0][0].position);
  let geometry = src.meshes[0][0];
  for (const profile of [{ path: 'assets/lechan.glb', target: fullTriangles, size: 2048 }, { path: 'assets_lite/lechan.glb', target: liteTriangles, size: 1024 }]) {
    geometry = simplify(geometry, profile.target, { onProgress: stat => console.log(JSON.stringify({ profile: profile.path, ...stat })) });
    if (!geometry.stats.reached) throw Error(`Seam/border constraints stopped at ${geometry.stats.triangles}; requested ${profile.target}. Review before increasing the budget.`);
    const textures = [], images = [];
    for (let i = 0; i < src.images.length; i++) {
      const im = src.images[i], original = await sharp(im.bytes).metadata();
      const pipeline = sharp(im.bytes).resize({ width: Math.min(profile.size, original.width), height: Math.min(profile.size, original.height), fit: 'inside', kernel: 'lanczos3' });
      // Normal maps use q98 and 4:4:4: no chroma subsampling. Keeping the
      // resized source as PNG exceeds the 8 MB budget even before packing.
      // Roughness/metalness and the original emissive map stay lossless.
      const albedo = albedoImages.has(i), normal = normalImages.has(i), jpeg = albedo || normal;
      const encoded = await (jpeg ? pipeline.jpeg({ quality: normal ? 98 : 90, chromaSubsampling: '4:4:4', mozjpeg: false }) : pipeline.png({ compressionLevel: 9, adaptiveFiltering: true })).toBuffer();
      const meta = await sharp(encoded).metadata();
      textures.push({ index: i, role: albedo ? 'albedo' : normal ? 'normal' : 'material', width: meta.width, height: meta.height, format: meta.format, bytes: encoded.length, ...(jpeg ? { quality: normal ? 98 : 90, chromaSubsampling: '4:4:4' } : {}) });
      images.push({ mimeType: jpeg ? 'image/jpeg' : 'image/png', bytes: encoded });
    }
    const bytes = writeGLB(src, [[geometry]], images);
    if (bytes.length > 8000000) throw Error(`${profile.path} exceeds 8 MB (${bytes.length})`);
    const bb = bounds(geometry.position);
    for (let c = 0; c < 3; c++) for (const side of ['min', 'max']) if (Math.abs(bb[side][c] - originalBounds[side][c]) > (originalBounds.max[c] - originalBounds.min[c]) * 0.01) throw Error('Bounds drift > 1%');
    const dest = path.join(out, profile.path + '.gz'); await fs.mkdir(path.dirname(dest), { recursive: true });
    await fs.writeFile(dest, gzipSync(bytes, { level: 9 }));
    manifest.push({ path: profile.path, bytes: bytes.length, sha256: sha256(bytes), triangles: geometry.indices.length / 3, textures, source_sha256: sourceHash,
      tool: 'node tools/lechan_lod.mjs (sharp ' + sharp.versions.sharp + ')',
      notes: { geometry: 'Uncompressed float32; host meshopt packing required. No runtime LOD threshold changes.', skeleton: 'none, unchanged', bounds: bb, simplifier: geometry.stats, sourceBytes: src.bytes.length, sourceTriangles: src.meshes[0][0].indices.length / 3 } });
    await fs.writeFile(path.join(out, 'MANIFEST.json'), JSON.stringify(manifest, null, 2) + '\n');
    console.log(JSON.stringify({ written: dest, bytes: bytes.length, triangles: geometry.indices.length / 3, textures }));
  }
  await fs.writeFile(path.join(out, 'NEEDS_MESHOPT.txt'), manifest.map(m => m.path).join('\n') + '\n');
  return manifest;
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const args = process.argv.slice(2), opt = (key, fallback) => { const i = args.indexOf('--' + key); return i < 0 ? fallback : args[i + 1]; };
  const source = opt('source'), out = opt('out');
  if (!source || !out) throw Error('Usage: node tools/lechan_lod.mjs --source source.glb --out /work/evidence/out-assets [--lite-triangles 3000]');
  await buildLODs({ source, out, fullTriangles: +opt('full-triangles', 58000), liteTriangles: +opt('lite-triangles', 3000) });
}
