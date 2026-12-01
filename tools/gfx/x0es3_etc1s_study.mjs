// Diagnostic only: a BasisLZ KTX2 has ONE shared codebook for every mip.
// The supplied WASM binding exposes no per-mip setters or codebook merger.
// Measure each level independently, using exactly the verifier's reference.
// These single-level files are never inputs to publication or its manifest.
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { loadEncoder } from './basis_node.mjs';
import { readImage, readRules, resizeImage, processPixels } from './texproc.mjs';
import { ingestRulesForSeamless } from './make_seamless.mjs';
import { decodeKtx2, parseHeader, qualityMetrics } from './ktx2_verify.mjs';

export const MIP_STUDY_SETTINGS = Object.freeze([
  { quality: 255, endpoints: 16128, selectors: 16128 },
  { quality: 192, endpoints: 0, selectors: 0 },
  // Nonnegative quality overrides explicit cluster counts in Basis. -1 is
  // its manual codebook mode (confirmed by encoder debug output), still ETC1S.
  { quality: -1, endpoints: 16128, selectors: 16128 },
  { quality: -1, endpoints: 8192, selectors: 8192 },
  { quality: -1, endpoints: 16128, selectors: 4096 },
  { quality: -1, endpoints: 4096, selectors: 16128 },
].map(Object.freeze));
const sha = data => createHash('sha256').update(data).digest('hex');

export function codebookCounts(bytes) {
  const header = parseHeader(bytes), view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const offset = Number(view.getBigUint64(64, true)), length = Number(view.getBigUint64(72, true));
  if (header.supercompressionScheme !== 1 || !Number.isSafeInteger(offset) || !Number.isSafeInteger(length) || length < 20 || offset + length > bytes.length) throw Error('Invalid BasisLZ codebook');
  return { endpoints: view.getUint16(offset, true), selectors: view.getUint16(offset + 2, true) };
}

export async function encodeStudyLevel(image, settings) {
  const { quality, endpoints, selectors } = settings;
  if (!Number.isInteger(quality) || quality < -1 || quality > 255 ||
    [endpoints, selectors].some(n => !Number.isInteger(n) || n < (quality === -1 ? 1 : 0) || n > 16128)) throw Error('Invalid ETC1S study settings');
  if (image.w * image.h * 4 !== image.data.length || image.data.some((v, i) => i % 4 === 3 && v !== 255)) throw Error('Expected opaque RGBA study image');
  const module = await loadEncoder(), encoder = new module.BasisEncoder();
  try {
    encoder.setCreateKTX2File(true); encoder.setKTX2UASTCSupercompression(false); encoder.setKTX2SRGBTransferFunc(true);
    encoder.setUASTC(false); encoder.setPerceptual(true); encoder.setMipGen(false); encoder.setMipSRGB(true);
    encoder.setYFlip(false); encoder.setComputeStats(false); encoder.setSwizzle(0, 1, 2, 3);
    encoder.setCheckForAlpha(false); encoder.setForceAlpha(false);
    encoder.setQualityLevel(quality); encoder.setCompressionLevel(5);
    encoder.setMaxEndpointClusters(endpoints); encoder.setMaxSelectorClusters(selectors);
    encoder.setNoSelectorRDO(true); encoder.setNoEndpointRDO(true);
    encoder.setSliceSourceImage(0, image.data, image.w, image.h, false);
    const output = new Uint8Array(image.w * image.h * 8 + 1048576), length = encoder.encode(output);
    if (!length) throw Error('Study encode failed');
    return output.slice(0, length);
  } finally { encoder.delete(); }
}

export async function studyMipSettings(image, out, settings = MIP_STUDY_SETTINGS) {
  await fs.mkdir(out, { recursive: true });
  const report = { diagnosticOnly: true, publishable: false, codec: 'ETC1S/BasisLZ', compression: 5,
    selectorRdo: false, endpointRdo: false, referenceSha256: sha(image.data), results: [] };
  // LITE L0 is generated from the processed source, not from FULL L0.
  for (const [variant, size] of [['full', 1024], ['lite', 512]]) {
    const base = await resizeImage(image, size, size);
    for (const level of [0, 2]) {
      const reference = level ? await resizeImage(base, size / 4, size / 4) : base;
      for (const config of settings) {
        const stem = `${variant}-L${level}-q${config.quality}-e${config.endpoints}-s${config.selectors}`;
        const bytes = await encodeStudyLevel(reference, config), header = parseHeader(bytes);
        if (header.colorModel !== 163 || header.supercompressionScheme !== 1 || header.transfer !== 2 || header.levelCount !== 1) throw Error('Not a standalone ETC1S sRGB level');
        const decoded = (await decodeKtx2(bytes, [0]))[0], metrics = qualityMetrics(reference, decoded, 'albedo');
        await fs.writeFile(path.join(out, stem + '.ktx2'), bytes);
        const entry = { variant, level, settings: config, w: reference.w, h: reference.h,
          referenceSha256: sha(reference.data), sha256: sha(bytes), bytes: bytes.length,
          actualCodebook: codebookCounts(bytes), ...metrics, meets32Db: metrics.lumaPsnr >= 32 };
        report.results.push(entry);
        await fs.writeFile(path.join(out, 'study.json'), JSON.stringify(report, null, 2) + '\n');
        console.log(JSON.stringify(entry));
      }
    }
  }
  return report;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2), get = key => args[args.indexOf(key) + 1];
  if (!['--plan', '--source', '--out'].every(key => args.includes(key))) throw Error('Usage: --plan plan.json --source source.png --out external-study-dir');
  const row = JSON.parse(await fs.readFile(get('--plan'), 'utf8')).rows.find(r => r.uid.endsWith('civ_washed_stone_beige'));
  if (!row) throw Error('Stone row missing');
  const rules = ingestRulesForSeamless(await readRules(), { stone: true, seamFeather: 1 });
  const processed = processPixels(await readImage(get('--source')), row, rules);
  await studyMipSettings(processed.maps.albedo, path.resolve(get('--out')));
}
