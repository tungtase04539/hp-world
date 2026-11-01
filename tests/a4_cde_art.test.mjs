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

function stampPaper(data) {
  let samples = 0, sum = [0, 0, 0];
  for (let y = 0; y < 128; y++) for (let x = 0; x < 128; x++) {
    if (Math.hypot(x + .5 - 64, y + .5 - 64) > 59) continue;
    const i = (y * 128 + x) * 4, c = rgb(data, i);
    // A missing disc must fail even if a nominal ink/paper ratio is high.
    assert.ok(data[i + 3] >= 250, `paper has a transparent hole at ${x},${y}`);
    if (c.every((v, k) => Math.abs(v - paper[k]) <= 16)) {
      samples++; sum = sum.map((v, k) => v + c[k]);
    }
  }
  assert.ok(samples >= 1500, 'cream paper must remain visible behind the ink');
  return sum.map(v => v / samples);
}

function inkContrast(data, taxi, bg, measuredPaper) {
  let weighted = 0, weight = 0, pixels = 0;
  for (let y = 0; y < 128; y++) for (let x = 0; x < 128; x++) {
    const i = (y * 128 + x) * 4, c = rgb(data, i), alpha = data[i + 3] / 255;
    // Palette segmentation, independent of contrast: cool stamp ink / dark taxi
    // outlines. Includes antialiasing; cream and glass/body fills are not ink.
    const ink = taxi ? Math.max(...c) < 125 : c[1] > c[0] + 8 && c[2] > c[0] + 8;
    if (!ink || alpha < .02) continue;
    const radius = Math.hypot(x + .5 - 64, y + .5 - 64);
    // Disc spec: r=46, stroke=1.5 in a 96-unit viewBox scaled to 128px.
    const local = taxi ? taxiBackground(data, x, y, bg)
      : radius < 60.333333 ? measuredPaper : radius < 62.333333 ? paperEdge : bg;
    weighted += alpha * contrast(onBackground(c, alpha, bg), local);
    weight += alpha; pixels++;
  }
  assert.ok(pixels >= 1200 && pixels <= 10000, `unexpected ink coverage: ${pixels}`);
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
  test(`${name}: alpha-weighted ink/local-background contrast >= 3 on both themes`, async t => {
    const data = await sharp(await readFile(new URL(name + '.webp', art))).ensureAlpha().raw().toBuffer();
    const taxi = name === 'C_job_taxi', measuredPaper = taxi ? null : stampPaper(data);
    const values = {};
    for (const [theme, bg] of Object.entries(backgrounds)) {
      const value = inkContrast(data, taxi, bg, measuredPaper);
      assert.ok(value >= 3, `${theme}: ${value.toFixed(3)}:1 < 3:1`);
      values[theme] = Number(value.toFixed(3));
    }
    t.diagnostic(JSON.stringify({ file: name + '.webp', ...values }));
  });
}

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
