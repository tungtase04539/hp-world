#!/usr/bin/env node
// Design PNG + original N1 GLB -> smaller N1 GLB. No mesh/rig re-encoding.
import fs from 'node:fs/promises';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
import { readGLB, imageBytes, replaceImages } from './lib/glb_io_a3.mjs';

const require = createRequire(new URL('../server/package.json', import.meta.url));
export const sharp = require('sharp');
export const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');

export async function fixN1({ source, design, layer, tier }) {
  assert.ok(tier === 'full' || tier === 'lite', 'tier must be full or lite');
  const original = await fs.readFile(source), glb = readGLB(original);
  const limit = tier === 'full' ? 2048 : 1024;
  const material = glb.json.materials?.[0];
  const albedoIndex = glb.json.textures?.[material?.pbrMetallicRoughness?.baseColorTexture?.index]?.source;
  assert.equal(albedoIndex, 1, 'Expected N1 manifest baseColor image 1');
  assert.equal(material.alphaMode ?? 'OPAQUE', 'OPAQUE', 'N1 albedo must be opaque');
  const normalImages = new Set(glb.json.materials.flatMap(m => m.normalTexture ? [glb.json.textures[m.normalTexture.index].source] : []));
  const originalImage = imageBytes(glb, albedoIndex);
  const sourceMeta = await sharp(originalImage).metadata();
  const width = Math.min(limit, sourceMeta.width), height = Math.round(sourceMeta.height * width / sourceMeta.width);
  const raw = async input => sharp(input).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const base = await sharp(originalImage).resize(width, height, { kernel: 'lanczos3' }).removeAlpha().raw().toBuffer();
  const designBytes = await fs.readFile(design), layerBytes = await fs.readFile(layer);
  const fixed = await raw(designBytes);
  const patch = await sharp(layerBytes).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  assert.deepEqual([fixed.info.width, fixed.info.height, fixed.info.channels], [width, height, 3], 'Wrong design tier/dimensions');
  assert.deepEqual([patch.info.width, patch.info.height, patch.info.channels], [width, height, 4], 'Wrong patch layer');
  const composite = Buffer.from(base); let changedPixels = 0;
  for (let i = 0; i < width * height; i++) {
    const alpha = patch.data[i * 4 + 3];
    assert.ok(alpha === 0 || alpha === 255, 'Design layer must have binary alpha');
    if (alpha) {
      changedPixels++;
      for (let c = 0; c < 3; c++) composite[i * 3 + c] = patch.data[i * 4 + c];
    }
  }
  assert.ok(changedPixels > 0, 'Empty shoe patch');
  // The manifest already supplies UV-safe padding (12 px full / 6 px lite).
  // Do not blindly dilate RGBA alpha into adjacent clothing/skin islands.
  assert.ok(composite.equals(fixed.data), 'Design differs outside the patch: wrong source, gender, or UV layout');
  const replacements = new Map(), images = [];
  for (let index = 0; index < glb.json.images.length; index++) {
    const input = imageBytes(glb, index), meta = await sharp(input).metadata();
    let pipeline;
    if (index === albedoIndex) pipeline = sharp(composite, { raw: { width, height, channels: 3 } });
    else pipeline = sharp(input); // normal and packed PBR retain their dimensions
    const lossless = normalImages.has(index) || meta.hasAlpha;
    const data = lossless
      ? await pipeline.png({ compressionLevel: 9, adaptiveFiltering: true, palette: false }).toBuffer()
      : await pipeline.jpeg({ quality: 90, chromaSubsampling: '4:4:4', quantisationTable: index === albedoIndex ? (tier === 'full' ? 2 : 1) : 0 }).toBuffer();
    const mimeType = lossless ? 'image/png' : 'image/jpeg';
    replacements.set(index, { data, mimeType });
    images.push({ index, before: input.length, after: data.length, mimeType, width: index === albedoIndex ? width : meta.width, height: index === albedoIndex ? height : meta.height });
  }
  const output = replaceImages(glb, replacements);
  return { output, metrics: { source, source_sha256: sha256(original), design_sha256: sha256(designBytes), layer_sha256: sha256(layerBytes), tier, before: original.length, bytes: output.length, sha256: sha256(output), changedPixels, images, encoder: { sharp: sharp.versions.sharp, vips: sharp.versions.vips, jpegQuality: 90, chromaSubsampling: '4:4:4', albedoQuantisationTable: tier === 'full' ? 2 : 1, packedPBRQuantisationTable: 0, normal: 'PNG lossless' } } };
}

async function main() {
  const args = process.argv.slice(2), options = {};
  for (let i = 0; i < args.length; i += 2) {
    assert.ok(['--source','--design','--layer','--tier','--out','--metrics'].includes(args[i]) && args[i + 1], 'Usage: node tools/n1_shoe_fix.mjs --source source.glb --design albedo_fixed.png --layer patch_layer.png --tier full|lite --out out.glb [--metrics out.json]');
    options[args[i].slice(2)] = args[i + 1];
  }
  for (const name of ['source','design','layer','tier','out']) assert.ok(options[name], `Missing --${name}`);
  assert.notEqual(path.resolve(options.source), path.resolve(options.out), 'Output must not overwrite the source');
  const { output, metrics } = await fixN1(options);
  await fs.mkdir(path.dirname(options.out), { recursive: true });
  await fs.writeFile(options.out, output);
  if (options.metrics) await fs.writeFile(options.metrics, JSON.stringify(metrics, null, 2) + '\n');
  console.log(JSON.stringify(metrics));
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main().catch(error => { console.error(error.message); process.exitCode = 1; });
