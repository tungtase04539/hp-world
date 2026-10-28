// F3 artwork derivatives. No image generation, recolouring or rasterised SVG text.
// npm ci --prefix server; node tools/gen_ui3_brand.mjs [design-directory]
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
const require = createRequire(new URL('../server/package.json', import.meta.url));
const sharp = require('sharp');
export const MARK_SIZES = [1024, 512, 256, 128, 64, 32];
export const hash = bytes => createHash('sha256').update(bytes).digest('hex');
export function ico(entries) {
  const header = Buffer.alloc(6 + entries.length * 16);
  header.writeUInt16LE(1, 2); header.writeUInt16LE(entries.length, 4);
  let offset = header.length;
  entries.forEach(({ size, png }, i) => {
    const p = 6 + i * 16;
    header[p] = header[p + 1] = size;
    header.writeUInt16LE(1, p + 4); header.writeUInt16LE(32, p + 6);
    header.writeUInt32LE(png.length, p + 8); header.writeUInt32LE(offset, p + 12);
    offset += png.length;
  });
  return Buffer.concat([header, ...entries.map(e => e.png)]);
}
export async function generate(design = 'C:/Users/Admin/hp-world-work/design') {
  const root = fileURLToPath(new URL('../', import.meta.url));
  const out = path.join(root, 'assets/brand');
  const tokens = JSON.parse(fs.readFileSync(path.join(design, 'v3/ds/tokens.json'), 'utf8'));
  const navy = tokens.color.tokens.find(t => t.name === 'bg').value.night;
  const source = 'img/2026-10-28T03-35-23-166Z-logoF3-0.png';
  const bytes = fs.readFileSync(path.join(design, source));
  const emitted = [];
  async function write(name, bytes) {
    fs.writeFileSync(path.join(out, name), bytes);
    emitted.push({ path: `assets/brand/${name}`, bytes: bytes.length, sha256: hash(bytes) });
  }
  for (const size of MARK_SIZES) {
    await write(`mark-${size}.png`, await sharp(bytes).resize(size, size).png().toBuffer());
    await write(`mark-${size}.webp`, await sharp(bytes).resize(size, size).webp({ lossless: true }).toBuffer());
  }
  // Remove only the bottom wave and transparent border for the small favicon.
  // Keep the five petals and anchor; never redraw or enhance the approved artwork.
  const flower = await sharp(bytes).extract({ left: 65, top: 62, width: 900, height: 780 }).toBuffer();
  const entries = [];
  for (const size of [16, 32, 48]) {
    const png = await sharp(flower).resize(size, size, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toBuffer();
    await write(`favicon-${size}.png`, png); entries.push({ size, png });
  }
  await write('favicon.png', entries[1].png); // Existing installed bookmarks remain valid.
  await write('favicon.ico', ico(entries));
  for (const [name, size, maskable] of [
    ['icon-192.png', 192, false], ['icon-512.png', 512, false],
    ['maskable-192.png', 192, true], ['maskable-512.png', 512, true], ['apple-touch.png', 180, false],
  ]) {
    // The complete mark fits inside the central safe circle (r = 40% of size).
    const markSize = Math.floor(size * (maskable ? 0.56 : 0.80));
    const mark = await sharp(bytes).resize(markSize, markSize).png().toBuffer();
    const inset = Math.floor((size - markSize) / 2);
    const icon = sharp({ create: { width: size, height: size, channels: 4, background: navy } });
    const layers = [{ input: mark, left: inset, top: inset }];
    if (!maskable && name !== 'apple-touch.png') {
      // Main.dc.html: 96px application tile, 26px corner radius.
      layers.push({ input: Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}"><rect width="${size}" height="${size}" rx="${size * 26 / 96}"/></svg>`), blend: 'dest-in' });
    }
    await write(name, await icon.composite(layers).png().toBuffer());
  }
  const spend = path.resolve(design, '../openai/spend.jsonl');
  const rows = fs.readFileSync(spend, 'utf8').trim().split(/\r?\n/).map(s => JSON.parse(s));
  const sources = [source, 'img/2026-10-28T03-36-31-071Z-heroDay-0.png'].map(p => {
    const tag = p.includes('logoF3') ? 'logoF3' : 'heroDay';
    const row = rows.findLast(r => r.tag === tag && r.status === 'ok') || rows.findLast(r => r.tag === tag);
    if (!row?.prompt || !row?.model) throw Error(`Missing original provenance: ${tag}`);
    return { path: `design/${p}`, sha256: hash(fs.readFileSync(path.join(design, p))), tag, model: row.model, prompt: row.prompt, generatedAt: row.at };
  });
  const record = { task: 'C-BRAND', decision: 'Owner-approved F3, 2026-10-28; one unmodified mark in both themes', sources,
    tokenSource: { path: 'design/v3/ds/tokens.json', sha256: hash(fs.readFileSync(path.join(design, 'v3/ds/tokens.json'))) },
    transformations: { favicon: { crop: { left: 65, top: 62, width: 900, height: 780 }, note: 'Flower crop, removes bottom wave only' },
      application: { background: 'bg.night', anyScale: 0.80, anyCornerRatio: '26/96, Main.dc.html F3 tile', maskableScale: 0.56, safeCircleRadius: 0.40, note: 'Maskable and Apple icons are full bleed opaque; platform supplies the outer mask' } }, derivatives: emitted };
  const recordPath = path.join(root, 'docs/brand/ui3-f3-provenance.json');
  if (fs.existsSync(recordPath)) {
    const oldOg = JSON.parse(fs.readFileSync(recordPath, 'utf8')).derivatives?.find(d => d.path === 'assets/brand/og.jpg');
    if (oldOg && hash(fs.readFileSync(path.join(root, oldOg.path))) === oldOg.sha256) record.derivatives.push(oldOg);
  }
  fs.writeFileSync(recordPath, JSON.stringify(record, null, 2) + '\n');
  const manifestPath = path.join(root, 'manifest.json');
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  manifest.background_color = manifest.theme_color = navy;
  manifest.icons = [192, 512].flatMap(size => [
    { src: `assets/brand/icon-${size}.png`, sizes: `${size}x${size}`, type: 'image/png', purpose: 'any' },
    { src: `assets/brand/maskable-${size}.png`, sizes: `${size}x${size}`, type: 'image/png', purpose: 'maskable' },
  ]);
  fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + '\n');
  const day = tokens.color.tokens.find(t => t.name === 'bg').value.day;
  const head = prefix => `<link rel="icon" type="image/x-icon" href="${prefix}assets/brand/favicon.ico">\n<link rel="icon" type="image/png" sizes="16x16" href="${prefix}assets/brand/favicon-16.png">\n<link rel="icon" type="image/png" sizes="32x32" href="${prefix}assets/brand/favicon-32.png">\n<link rel="icon" type="image/png" sizes="48x48" href="${prefix}assets/brand/favicon-48.png">\n<link rel="apple-touch-icon" sizes="180x180" href="${prefix}assets/brand/apple-touch.png">\n<link rel="manifest" href="${prefix}manifest.json">\n<meta name="theme-color" media="(prefers-color-scheme: light)" content="${day}">\n<meta name="theme-color" media="(prefers-color-scheme: dark)" content="${navy}">\n<meta property="og:image" content="https://phocang.app/assets/brand/og.jpg">\n<meta property="og:image:width" content="1200">\n<meta property="og:image:height" content="630">\n<meta property="og:image:alt" content="Phố Cảng — Ghé Hải Phòng, dạo một vòng phố">\n<meta name="twitter:card" content="summary_large_image">\n<meta name="twitter:image" content="https://phocang.app/assets/brand/og.jpg">`;
  fs.writeFileSync(path.join(root, 'tools/ui3_brand_head.mjs'), '// Generated by gen_ui3_brand.mjs from design/v3/ds/tokens.json.\nexport const brandHead = (prefix = "") => `' + head('${prefix}') + '`;\n');
  for (const file of ['index.html', 'terms.html', 'privacy.html', 'download.html', 'cam-nang/index.html']) {
    const p = path.join(root, file), prefix = file.includes('/') ? '../' : '';
    let html = fs.readFileSync(p, 'utf8');
    html = html.replace(/<link\b[^>]*rel="(?:icon|apple-touch-icon|manifest)"[^>]*>\s*/g, '')
      .replace(/<meta\b[^>]*(?:name="(?:theme-color|twitter:image|twitter:card)"|property="og:image(?::(?:width|height|alt))?")[^>]*>\s*/g, '');
    html = html.replace('</head>', `${head(prefix)}\n</head>`);
    fs.writeFileSync(p, html);
  }
  const pagesPath = path.join(root, 'tools/pages_manifest.json');
  const pages = JSON.parse(fs.readFileSync(pagesPath, 'utf8'));
  for (const d of emitted) {
    const why = 'C-BRAND: approved F3 derivative; docs/brand/ui3-f3-provenance.json';
    const existing = pages.include.find(r => r.glob === d.path);
    if (existing) existing.why = why;
    else pages.include.push({ glob: d.path, why });
  }
  if (!pages.include.some(r => r.glob === 'css/ui3/brand.css')) pages.include.push({ glob: 'css/ui3/brand.css', why: 'C-BRAND: F3 HTML lockup, shared UI3 tokens' });
  fs.writeFileSync(pagesPath, JSON.stringify(pages, null, 2) + '\n');
  console.log(`F3: ${emitted.length} derivatives, original prompts and SHA256 recorded`);
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await generate(process.argv[2]);
