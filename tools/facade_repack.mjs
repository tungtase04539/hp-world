// Lossless transport packing. Runtime cell indices and shader UVs never move.
// node tools/facade_repack.mjs [--source DIR] [--out DIR]
// Optional external gutters need a larger image, e.g. --gutter 4 --full-height 1536.
// 29 square 256px cells + external gutters CANNOT fit into 2048x1024.
import fs from 'node:fs/promises';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { buildFacadeAtlas } from '../js/facade_atlas.js';

const require = createRequire(import.meta.url);
let sharp;
try { sharp = require('sharp'); }
catch { sharp = createRequire(new URL('../server/package.json', import.meta.url))('sharp'); }
const DEFAULT_DIR = fileURLToPath(new URL('../assets/facades/', import.meta.url));
const PROVENANCE = { tool: null, terms: null, inputs: null, mapImageryInputs: null, status: 'chờ chủ dự án ghi nguồn (31/10)' };

function rectFor(manifest, tier, name, cell, MOD) {
  const idx = MOD[name];
  if (!/^(U_|S_|P_)/.test(name) || !Number.isInteger(idx)) throw Error('Unknown facade cell: ' + name);
  const gridY = Math.floor(idx / 8) * cell;
  const r = Object.hasOwn(tier, 'rects') ? tier.rects?.[name] : {
    x: idx % 8 * cell, y: manifest.flipY === false ? gridY : tier.height - gridY - cell, w: cell, h: cell,
  };
  if (!r || !['x', 'y', 'w', 'h'].every(k => Number.isSafeInteger(r[k])) ||
      r.w !== cell || r.h !== cell || r.x < 0 || r.y < 0 || r.x + cell > tier.width || r.y + cell > tier.height) throw Error('Invalid source rect: ' + name);
  return r;
}

export async function repackFacades({ sourceDir = DEFAULT_DIR, outDir = sourceDir, gutter = 0, fullHeight = 1024 } = {}) {
  if (![0, 2, 4].includes(gutter) || !Number.isSafeInteger(fullHeight) || fullHeight < 1024 || fullHeight % 2) throw Error('Invalid gutter/height');
  const manifest = JSON.parse(await fs.readFile(path.join(sourceDir, 'manifest.json'), 'utf8'));
  if (manifest.version !== 1 || !Array.isArray(manifest.cells) || manifest.cells.length !== 29 ||
      new Set(manifest.cells).size !== 29 || (manifest.flipY !== undefined && typeof manifest.flipY !== 'boolean')) throw Error('Invalid facade manifest');
  const result = structuredClone(manifest), outputs = [], stats = [];
  result.provenance ??= PROVENANCE;
  // Finish validation/encoding for BOTH tiers before writing anything.
  for (const key of ['full', 'lite']) {
    const width = key === 'full' ? 2048 : 1024, height = key === 'full' ? fullHeight : fullHeight / 2;
    const cell = width / 8, pad = key === 'full' ? gutter : gutter / 2, stride = cell + 2 * pad;
    const columns = Math.floor(width / stride), rows = Math.floor(height / stride);
    if (columns * rows < manifest.cells.length) throw Error(`${key}: ${manifest.cells.length} cells of ${cell}px + ${pad}px gutters need more than ${width}x${height} (capacity ${columns * rows})`);
    const source = manifest.tiers?.[key];
    if (!source || !Number.isSafeInteger(source.width) || !Number.isSafeInteger(source.height) ||
        source.width < 1 || source.height < 1 || source.width > width || source.height > cell * 14) throw Error('Invalid source dimensions');
    for (const name of [source.rgb, source.mask]) if (typeof name !== 'string' || path.basename(name) !== name || !/\.png$/.test(name)) throw Error('Invalid PNG filename');
    const { MOD } = buildFacadeAtlas(width, { layoutOnly: true });
    const rects = {}, sourceRects = manifest.cells.map(name => rectFor(manifest, source, name, cell, MOD));
    for (let i = 0; i < sourceRects.length; i++) for (let j = 0; j < i; j++) {
      const a = sourceRects[i], b = sourceRects[j];
      if (a.x < b.x + cell && a.x + cell > b.x && a.y < b.y + cell && a.y + cell > b.y) throw Error('Overlapping source rects');
    }
    for (const channel of ['rgb', 'mask']) {
      const input = path.join(sourceDir, source[channel]);
      const { data, info } = await sharp(input).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
      if (info.width !== source.width || info.height !== source.height || info.channels !== 4) throw Error('Source PNG dimensions');
      const channels = channel === 'rgb' ? 3 : 1, packed = Buffer.alloc(width * height * channels);
      for (const [i, name] of manifest.cells.entries()) {
        const src = sourceRects[i], ox = i % columns * stride + pad, oy = Math.floor(i / columns) * stride + pad;
        rects[name] = { x: ox, y: oy, w: cell, h: cell };
        for (let y = -pad; y < cell + pad; y++) for (let x = -pad; x < cell + pad; x++) {
          const sx = src.x + Math.max(0, Math.min(cell - 1, x)), sy = src.y + Math.max(0, Math.min(cell - 1, y));
          const p = (sy * source.width + sx) * 4, q = ((oy + y) * width + ox + x) * channels;
          if (data[p + 3] !== 255) throw Error('Source PNG must be opaque');
          if (channel === 'mask' && (data[p] !== data[p + 1] || data[p] !== data[p + 2] || ![0, 128, 191, 255].includes(data[p]))) throw Error('Invalid semantic mask');
          for (let k = 0; k < channels; k++) packed[q + k] = data[p + k];
        }
      }
      let encoder = sharp(packed, { raw: { width, height, channels } });
      if (channels === 1) encoder = encoder.toColourspace('b-w');
      const output = await encoder.png({ compressionLevel: 9, adaptiveFiltering: true, palette: false }).toBuffer();
      outputs.push([source[channel], output]);
      stats.push({ tier: key, channel, width, height, beforeBytes: (await fs.stat(input)).size, afterBytes: output.length });
    }
    result.tiers[key] = { ...source, width, height, gutter: pad, rects };
  }
  await fs.mkdir(outDir, { recursive: true });
  for (const [name, data] of outputs) await fs.writeFile(path.join(outDir, name), data);
  await fs.writeFile(path.join(outDir, 'manifest.json'), JSON.stringify(result, null, 2) + '\n');
  return { manifest: result, stats };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const args = process.argv.slice(2), options = {};
    const keys = { '--source': 'sourceDir', '--out': 'outDir', '--gutter': 'gutter', '--full-height': 'fullHeight' };
    for (let i = 0; i < args.length; i += 2) {
      if (!keys[args[i]] || args[i + 1] === undefined) throw Error('Usage: node tools/facade_repack.mjs [--source DIR] [--out DIR] [--gutter 0|2|4] [--full-height N]');
      const key = keys[args[i]];
      options[key] = key.endsWith('Dir') ? path.resolve(args[i + 1]) : Number(args[i + 1]);
    }
    console.log(JSON.stringify((await repackFacades(options)).stats, null, 2));
  } catch (error) { console.error(error.message); process.exitCode = 1; }
}
