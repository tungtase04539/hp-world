// Offline encoder experiments only. Outputs stay outside the publishable catalog.
// node tools/qa/gfx/ktx2_encoder_research.mjs --rows rows.json --baseline out --evidence dir
import fs from 'node:fs/promises';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { BUDGET } from '../../../js/gfx/budget.js';
import { variantSize } from '../../../js/gfx/tex_formats.js';
import { loadEncoder } from '../../gfx/basis_node.mjs';
import { readImage, readRules, processPixels, resizeImage, writeImage } from '../../gfx/texproc.mjs';
import { parseHeader, decodeKtx2, qualityMetrics, qualityPass } from '../../gfx/ktx2_verify.mjs';
import { comparePixels } from './ktx2_probe_review.mjs';

const args = process.argv.slice(2), get = key => args[args.indexOf(key) + 1];
if (!args.includes('--rows') || !args.includes('--baseline') || !args.includes('--evidence')) throw Error('Needs --rows, --baseline and --evidence');
const evidence = path.resolve(get('--evidence')), baseline = path.resolve(get('--baseline'));
const rows = JSON.parse(await fs.readFile(get('--rows'), 'utf8')).filter(row => row.alphaFromDark);
if (!rows.length) throw Error('No cutout rows');
const rules = await readRules(), module = await loadEncoder();
const baseManifest = JSON.parse(await fs.readFile(path.join(baseline, 'textures_manifest.json'), 'utf8'));
const hash = data => createHash('sha256').update(data).digest('hex');
const variants = ['etc1s-level5', 'uastc-level2-no-rdo'];
const report = { gateRgbaDb: 45, encoderApi: Object.getOwnPropertyNames(module.BasisEncoder.prototype).sort(), variants, files: [] };
const manifests = Object.fromEntries(variants.map(mode => [mode, { ...baseManifest, files: [], rows: [] }]));
const persist = async () => {
  await fs.mkdir(evidence, { recursive: true });
  await fs.writeFile(path.join(evidence, 'encoder-research.json'), JSON.stringify(report, (_k, v) => v === Infinity ? 'Infinity' : v, 2) + '\n');
};

// Same alpha association, sRGB, mip filter and wrapping as the frozen production
// encoder. Change just ETC1S effort, or the encoding family (UASTC without RDO).
function encode(image, row, mode) {
  const encoder = new module.BasisEncoder(), uastc = mode.startsWith('uastc'), p = rules.encoder;
  try {
    encoder.setCreateKTX2File(true); encoder.setKTX2UASTCSupercompression(uastc); encoder.setKTX2SRGBTransferFunc(true);
    encoder.setUASTC(uastc); encoder.setPerceptual(true); encoder.setMipGen(true); encoder.setMipSRGB(true);
    encoder.setMipFilter(p.mipFilter); encoder.setMipWrapping(row.tiling === true); encoder.setMipSmallestDimension(p.smallestDimension);
    encoder.setYFlip(false); encoder.setComputeStats(false); encoder.setSwizzle(0, 1, 2, 3);
    encoder.setCheckForAlpha(true); encoder.setForceAlpha(true);
    if (uastc) {
      encoder.setPackUASTCFlags(2); encoder.setRDOUASTC(false);
    } else {
      encoder.setQualityLevel(p.etc1s.quality); encoder.setCompressionLevel(5);
      encoder.setMaxEndpointClusters(p.etc1s.maxEndpointClusters); encoder.setMaxSelectorClusters(p.etc1s.maxSelectorClusters);
      encoder.setNoSelectorRDO(!p.etc1s.selectorRdo); encoder.setNoEndpointRDO(!p.etc1s.endpointRdo);
    }
    encoder.setSliceSourceImage(0, image.data, image.w, image.h, false);
    const buffer = new Uint8Array(image.w * image.h * 8 + 1048576), length = encoder.encode(buffer);
    if (!length) throw Error('Research encode failed');
    return buffer.slice(0, length);
  } finally { encoder.delete(); }
}

for (const row of rows) {
  const source = await fs.readFile(row.srcFile);
  if (hash(source) !== row.srcSha256) throw Error('Source hash mismatch: ' + row.uid);
  const processed = processPixels(await readImage(source), row, rules);
  if (processed.qc.status !== 'ok' || processed.qc.alphaMeaning !== 'cutout') throw Error('Unexpected processed input: ' + row.uid);
  const baseRow = baseManifest.rows.find(r => r.uid === row.uid);
  if (!baseRow) throw Error('Missing baseline row: ' + row.uid);
  for (const mode of variants) manifests[mode].rows.push({ ...baseRow, maps: { albedo: structuredClone(baseRow.maps.albedo) } });
  for (const variant of ['full', 'lite']) {
    const { w, h } = variantSize(row, variant, { profiles: BUDGET, rules });
    const input = await resizeImage(processed.maps.albedo, w, h);
    const inputPath = `inputs/${row.id}.${variant}.png`;
    await writeImage(input, path.join(evidence, inputPath));
    const baselineBytes = await fs.readFile(path.join(baseline, baseRow.maps.albedo[variant]));
    for (const mode of variants) {
      const bytes = encode(input, row, mode), file = baseRow.maps.albedo[variant], header = parseHeader(bytes);
      await fs.mkdir(path.dirname(path.join(evidence, mode, file)), { recursive: true });
      await fs.writeFile(path.join(evidence, mode, file), bytes);
      const [decoded] = await decodeKtx2(bytes, [0]), sourceMetrics = qualityMetrics(input, decoded, 'albedo');
      const record = { uid: row.uid, mode, variant, file, inputPath, inputRgbaSha256: hash(input.data), sourceSha256: row.srcSha256,
        sha256: hash(bytes), bytes: bytes.length, baselineBytes: baselineBytes.length, byteRatio: bytes.length / baselineBytes.length,
        sourceMetrics, sourceQualityPass: qualityPass(sourceMetrics, 'albedo', rules, { kind: row.kind, alphaMeaning: 'cutout' }),
        sourceRgba: comparePixels(decoded.data, input.data, w, h), header };
      manifests[mode].files.push({ path: file, bytes: bytes.length, sha256: record.sha256 });
      report.files.push(record); await persist();
      console.log(JSON.stringify({ uid: row.uid, mode, variant, bytes: bytes.length, sourceQualityPass: record.sourceQualityPass }));
    }
  }
}
for (const mode of variants) await fs.writeFile(path.join(evidence, mode, 'textures_manifest.json'), JSON.stringify(manifests[mode], null, 2) + '\n');
await persist();
