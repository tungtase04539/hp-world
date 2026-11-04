#!/usr/bin/env node
// node tools/uikit_taxi_art.mjs <approved SVG> [--out <repo root>]
import fs from 'node:fs/promises';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {createRequire} from 'node:module';
import {fileURLToPath, pathToFileURL} from 'node:url';
const root = fileURLToPath(new URL('../', import.meta.url));
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');
export async function buildTaxiArt(svgPath, out = root) {
  const sharp = createRequire(new URL('../server/package.json', import.meta.url))('sharp');
  const svg = await fs.readFile(svgPath);
  if (!/<svg\b/.test(svg.toString()) || /<(?:text|tspan|image)\b/i.test(svg.toString())) throw new Error('Expected the approved vector master without text or embedded rasters');
  const source = {path: path.resolve(svgPath).replaceAll('\\', '/'), sha256: sha256(svg)}, records = [];
  for (const size of [64, 128, 256]) for (const format of ['png', 'webp']) {
    // Rasterise at the target density; never enlarge an intermediate bitmap.
    let image = sharp(svg, {density: 72 * size / 96}).resize(size, size).ensureAlpha();
    image = format === 'png' ? image.png({compressionLevel: 9, adaptiveFiltering: false, palette: false}) : image.webp({lossless: true, effort: 6});
    const bytes = await image.toBuffer(), name = `assets/uikit/art/C_job_taxi-${size}.${format}`;
    const target = path.join(out, name); await fs.mkdir(path.dirname(target), {recursive: true}); await fs.writeFile(target, bytes);
    records.push({path: name, bytes: bytes.length, sha256: sha256(bytes), source});
  }
  const ledgerPath = path.join(out, 'docs/uikit/provenance.json');
  let text = await fs.readFile(ledgerPath, 'utf8'); const ledger = JSON.parse(text), newline = text.includes('\r\n') ? '\r\n' : '\n';
  const replaceRecord = (before, after) => {
    const block = value => JSON.stringify(value, null, 2).split('\n').map(line => '    ' + line).join(newline);
    if (!text.includes(block(before))) throw new Error('Unexpected ledger layout; refusing to rewrite unrelated records');
    text = text.replace(block(before), block(after));
  };
  const asset = ledger.assets.find(a => a.id === 'C_job_taxi'); if (!asset) throw new Error('Missing taxi provenance');
  replaceRecord(asset, {id: asset.id, title: asset.title, file: source.path, origin: 'Claude Design, Phố Cảng, self-made, 31/10/2026', sha256: source.sha256, tool: 'tools/uikit_taxi_art.mjs'});
  for (const record of records) {const previous = ledger.webDerivatives.find(r => r.path === record.path); if (!previous) throw new Error('Missing derivative ' + record.path); replaceRecord(previous, record);}
  await fs.writeFile(ledgerPath, text);
  return records;
}
if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const args = process.argv.slice(2), at = args.indexOf('--out');
  if (!args[0]) throw new Error('Usage: node tools/uikit_taxi_art.mjs <approved SVG> [--out <repo root>]');
  console.log(JSON.stringify(await buildTaxiArt(args[0], at < 0 ? root : args[at + 1]), null, 2));
}
