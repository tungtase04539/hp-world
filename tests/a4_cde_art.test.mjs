import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { createHash } from 'node:crypto';

// Trusted project dependency; no install or external reference image is needed.
const sharp = createRequire(new URL('../server/package.json', import.meta.url))('sharp');
const art = new URL('../assets/art/cde/', import.meta.url);
// Measured from the supplied tonghop base before replacement (all 128 x 128).
const previousBytes = {
  C_job_taxi: 15574, C_stamp_bridge: 11228, C_stamp_cathedral: 16864,
  C_stamp_chuahang: 14312, C_stamp_dennghe: 13374, C_stamp_dinhhk: 13096,
  C_stamp_lake: 12734, C_stamp_lechan: 10238, C_stamp_market: 14548,
  C_stamp_museum: 16714, C_stamp_opera: 19856, C_stamp_port: 11980,
  C_stamp_postoffice: 12748, C_stamp_quanhoa: 17748, C_stamp_station: 19220,
};
const backgrounds = { day: [246, 231, 207], night: [8, 18, 29] };
// A4F review: the two restored engravings must clear the stronger ink gate.
const restored = new Set(['C_stamp_station', 'C_stamp_bridge']);
const paper = [255, 246, 230], paperEdge = [233, 214, 180];
const linear = value => {
  value /= 255;
  return value <= .04045 ? value / 12.92 : ((value + .055) / 1.055) ** 2.4;
};
const luminance = c => .2126 * linear(c[0]) + .7152 * linear(c[1]) + .0722 * linear(c[2]);
const contrast = (a, b) => (Math.max(luminance(a), luminance(b)) + .05) / (Math.min(luminance(a), luminance(b)) + .05);
const rgb = (data, i) => [data[i], data[i + 1], data[i + 2]];
const onBackground = (color, alpha, bg) => color.map((v, k) => v * alpha + bg[k] * (1 - alpha));

// Taxi has several local fills (yellow body, blue glass, cream roof light).
// Use the nearest opaque light fill within eight pixels of the outline; isolated
// ink/shadow uses the page background. Do not pretend the whole taxi is yellow.
function taxiBackground(data, x, y, bg) {
  for (let d = 1; d <= 8; d++) {
    for (let yy = Math.max(0, y - d); yy <= Math.min(127, y + d); yy++) {
      for (let xx = Math.max(0, x - d); xx <= Math.min(127, x + d); xx++) {
        if (Math.max(Math.abs(xx - x), Math.abs(yy - y)) !== d) continue;
        const i = (yy * 128 + xx) * 4, c = rgb(data, i);
        if (data[i + 3] >= 250 && Math.min(...c) > 100 && Math.max(...c) > 180) return c;
      }
    }
  }
  return bg;
}

function stampPaper(data, size = 128) {
  let samples = 0, sum = [0, 0, 0];
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    if (Math.hypot((x + .5) * 128 / size - 64, (y + .5) * 128 / size - 64) > 59) continue;
    const i = (y * size + x) * 4, c = rgb(data, i);
    // A missing disc must fail even if a nominal ink/paper ratio is high.
    assert.ok(data[i + 3] >= 250, `paper has a transparent hole at ${x},${y}`);
    if (c.every((v, k) => Math.abs(v - paper[k]) <= 16)) {
      samples++; sum = sum.map((v, k) => v + c[k]);
    }
  }
  assert.ok(samples >= 1500 * (size / 128) ** 2, 'cream paper must remain visible behind the ink');
  return sum.map(v => v / samples);
}

function inkContrast(data, taxi, bg, measuredPaper, size = 128) {
  let weighted = 0, weight = 0, pixels = 0;
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const i = (y * size + x) * 4, c = rgb(data, i), alpha = data[i + 3] / 255;
    // Palette segmentation, independent of contrast: cool stamp ink / dark taxi
    // outlines. Includes antialiasing; cream and glass/body fills are not ink.
    const ink = taxi ? Math.max(...c) < 125 : c[1] > c[0] + 8 && c[2] > c[0] + 8;
    if (!ink || alpha < .02) continue;
    const radius = Math.hypot((x + .5) * 128 / size - 64, (y + .5) * 128 / size - 64);
    // Disc spec: r=46, stroke=1.5 in a 96-unit viewBox scaled to 128px.
    const local = taxi ? taxiBackground(data, x, y, bg)
      : radius < 60.333333 ? measuredPaper : radius < 62.333333 ? paperEdge : bg;
    weighted += alpha * contrast(onBackground(c, alpha, bg), local);
    weight += alpha; pixels++;
  }
  assert.ok(pixels >= 1200 * (size / 128) ** 2 && pixels <= 10000 * (size / 128) ** 2, `unexpected ink coverage: ${pixels}`);
  return weighted / weight;
}

test('A4 covers the taxi and every existing CDE stamp without renaming', async () => {
  const actual = (await readdir(art)).filter(n => /^C_stamp_.*\.webp$/.test(n) || n === 'C_job_taxi.webp').sort();
  assert.deepEqual(actual, Object.keys(previousBytes).map(n => n + '.webp').sort());
});

for (const [name, limit] of Object.entries(previousBytes)) {
  test(`${name}: decodes at original dimensions, fits the original byte budget`, async () => {
    const buffer = await readFile(new URL(name + '.webp', art));
    assert.ok(buffer.length <= limit, `${buffer.length} exceeds ${limit} bytes`);
    const meta = await sharp(buffer).metadata();
    assert.equal(meta.format, 'webp');
    assert.equal(meta.width, 128); assert.equal(meta.height, 128);
    assert.equal(meta.hasAlpha, true);
    const { data, info } = await sharp(buffer).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    assert.equal(info.channels, 4); assert.equal(data.length, 128 * 128 * 4);
    for (const pixel of [0, 127, 127 * 128, 128 * 128 - 1]) assert.equal(data[pixel * 4 + 3], 0, 'corners stay transparent');
  });
  const minimum = restored.has(name) ? 4.5 : 3;
  test(`${name}: alpha-weighted ink/local-background contrast >= ${minimum} on both themes`, async t => {
    const buffer = await readFile(new URL(name + '.webp', art));
    for (const size of restored.has(name) ? [128, 64] : [128]) {
      const data = await sharp(buffer).resize(size, size).ensureAlpha().raw().toBuffer();
      const taxi = name === 'C_job_taxi', measuredPaper = taxi ? null : stampPaper(data, size);
      const values = {};
      for (const [theme, bg] of Object.entries(backgrounds)) {
        const value = inkContrast(data, taxi, bg, measuredPaper, size);
        assert.ok(value >= minimum, `${size}px ${theme}: ${value.toFixed(3)}:1 < ${minimum}:1`);
        values[theme] = Number(value.toFixed(3));
      }
      t.diagnostic(JSON.stringify({ file: name + '.webp', size, ...values }));
    }
  });
}

for (const name of restored) {
  test(`${name}: engraving fills >= 65% of the paper diameter and retains lettering at 64px`, async t => {
    const buffer = await readFile(new URL(name + '.webp', art));
    for (const size of [128, 64]) {
      const data = await sharp(buffer).resize(size, size).ensureAlpha().raw().toBuffer();
      let left = size, right = -1, labelPixels = 0, transitions = 0;
      const ink = i => data[i + 1] > data[i] + 8 && data[i + 2] > data[i] + 8
        && Math.max(data[i], data[i + 1], data[i + 2]) < 190;
      for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
        const i = (y * size + x) * 4, isInk = ink(i);
        const radius = Math.hypot((x + .5) * 128 / size - 64, (y + .5) * 128 / size - 64);
        // Exclude BOTH the old outer rings and the rejected master's inner
        // dotted ring. A border must never count as a large landmark motif.
        if (isInk && radius < 43 && y >= 24 * size / 128 && y < 92 * size / 128) {
          left = Math.min(left, x); right = Math.max(right, x);
        }
        if (isInk && radius < 49 && y >= 91 * size / 128 && y < 111 * size / 128) labelPixels++;
        if (x > 0 && radius < 46 && y >= 32 * size / 128 && y < 89 * size / 128 && isInk !== ink(i - 4)) transitions++;
      }
      const motifFraction = (right - left + 1) / (92 / 96 * size);
      assert.ok(motifFraction >= .65, `${size}px: motif ${(motifFraction * 100).toFixed(1)}% < 65%`);
      // These are legibility/detail guards, not OCR or proof of artistic merit.
      // Review also compares the retained serif pixels with the supplied old art.
      assert.ok(labelPixels >= (size === 64 ? 100 : 400), `${size}px: lower-arc lettering too faint/small (${labelPixels})`);
      assert.ok(transitions >= (size === 64 ? 120 : 350), `${size}px: engraving detail lost (${transitions})`);
      t.diagnostic(JSON.stringify({ file: name + '.webp', size, motifFraction, labelPixels, transitions }));
    }
  });
}

test('A4 runtime ledger records every shipped WebP with current bytes and SHA-256', async () => {
  // Keep this outside the Pages asset-storage skip: the offline box must detect
  // stale ledgers even when it does not have the pinned ASSETS_SHA Git objects.
  const { webDerivatives } = JSON.parse(await readFile(new URL('../docs/art/CDE_runtime.json', import.meta.url), 'utf8'));
  for (const name of Object.keys(previousBytes)) {
    const path = `assets/art/cde/${name}.webp`;
    const records = webDerivatives.filter(r => r.path === path);
    assert.equal(records.length, 1, `${path}: exactly one runtime record`);
    const bytes = await readFile(new URL('../' + path, import.meta.url));
    assert.equal(records[0].bytes, bytes.length, `${path}: stale runtime bytes`);
    assert.equal(records[0].sha256, createHash('sha256').update(bytes).digest('hex'), `${path}: stale runtime SHA-256`);
  }
});

test('A4 provenance identifies the authored masters and matches the shipped bytes', async () => {
  const { a4 } = JSON.parse(await readFile(new URL('../docs/brand/provenance.json', import.meta.url), 'utf8'));
  assert.equal(a4.attribution, 'Claude Design, Phố Cảng, self-made, 31/10/2026');
  assert.deepEqual(a4.assets.map(a => a.path.split('/').pop()).sort(), Object.keys(previousBytes).map(n => n + '.webp').sort());
  for (const entry of a4.assets) {
    const buffer = await readFile(new URL('../' + entry.path, import.meta.url));
    assert.equal(entry.bytes, buffer.length);
    assert.equal(entry.sha256, createHash('sha256').update(buffer).digest('hex'));
    assert.match(entry.sourceSha256, /^[a-f0-9]{64}$/);
  }
});
