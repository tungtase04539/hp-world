// tests/net/icons.test.mjs — kiểm biểu tượng PNG tự vẽ của Đợt 0 (D0-11).
// Chạy: node --test tests/net/icons.test.mjs
// Không cần DOM: bộ sinh tools/gen_icons.mjs thuần Node (node:zlib).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import {
  DESIGN,
  ICON_SPECS,
  PALETTE,
  buildIconShapes,
  renderIconPng,
  renderIconSvg,
} from '../../tools/gen_icons.mjs';

const ROOT = path.resolve(fileURLToPath(new URL('../../', import.meta.url)));
const BG = [198, 40, 40]; // #c62828

// ---- đọc PNG tự viết (giải nén IDAT, kiểm CRC từng khối; bộ sinh chỉ dùng bộ lọc 0) ----
const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function parsePng(buf) {
  assert.ok(Buffer.isBuffer(buf), 'PNG phải là Buffer');
  const sig = [137, 80, 78, 71, 13, 10, 26, 10];
  assert.equal(buf.length > 20, true, 'tệp PNG quá ngắn');
  for (let i = 0; i < 8; i++) assert.equal(buf[i], sig[i], 'sai chữ ký PNG');
  let off = 8;
  let ihdr = null;
  let sawEnd = false;
  const idat = [];
  while (off < buf.length) {
    const len = buf.readUInt32BE(off);
    const type = buf.toString('latin1', off + 4, off + 8);
    const data = buf.subarray(off + 8, off + 8 + len);
    assert.equal(crc32(buf.subarray(off + 4, off + 8 + len)), buf.readUInt32BE(off + 8 + len), `CRC hỏng ở khối ${type}`);
    if (type === 'IHDR') {
      ihdr = {
        width: data.readUInt32BE(0),
        height: data.readUInt32BE(4),
        bitDepth: data[8],
        colorType: data[9],
        interlace: data[12],
      };
    } else if (type === 'IDAT') idat.push(data);
    else if (type === 'IEND') sawEnd = true;
    off += 12 + len;
  }
  assert.ok(ihdr, 'thiếu IHDR');
  assert.ok(sawEnd, 'thiếu IEND');
  assert.equal(ihdr.bitDepth, 8, 'phải là 8 bit/màu');
  assert.equal(ihdr.interlace, 0, 'không dùng interlace');
  const bpp = ihdr.colorType === 6 ? 4 : ihdr.colorType === 2 ? 3 : 0;
  assert.ok(bpp, `colorType lạ: ${ihdr.colorType}`);
  const raw = zlib.inflateSync(Buffer.concat(idat));
  const stride = ihdr.width * bpp;
  assert.equal(raw.length, (stride + 1) * ihdr.height, 'dữ liệu IDAT sai cỡ');
  const px = Buffer.alloc(stride * ihdr.height);
  for (let y = 0; y < ihdr.height; y++) {
    assert.equal(raw[y * (stride + 1)], 0, 'bộ sinh chỉ dùng bộ lọc 0');
    raw.copy(px, y * stride, y * (stride + 1) + 1, y * (stride + 1) + 1 + stride);
  }
  return {
    width: ihdr.width,
    height: ihdr.height,
    bpp,
    pixel(x, y) {
      const o = (y * ihdr.width + x) * bpp;
      return [px[o], px[o + 1], px[o + 2], bpp === 4 ? px[o + 3] : 255];
    },
  };
}

const cache = new Map();
function pngOf(size, maskable = false) {
  const key = `${size}:${maskable}`;
  if (!cache.has(key)) cache.set(key, parsePng(renderIconPng(size, { maskable })));
  return cache.get(key);
}

const isBg = (p) => p[0] === BG[0] && p[1] === BG[1] && p[2] === BG[2];
// cam-đỏ sáng của bốn cánh (khác nền ở độ sáng; nền R = 198)
const isPetalRed = (p) => p[0] >= 235 && p[1] >= 55 && p[1] <= 180 && p[2] <= 140;
// vàng của cánh trên
const isYellow = (p) => p[0] >= 230 && p[1] >= 180 && p[2] <= 200;

test('ICON_SPECS khớp manifest.json và index.html; không còn glyph emoji trong manifest/favicon', () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'manifest.json'), 'utf8'));
  const pngs = manifest.icons.filter((i) => i.type === 'image/png');
  assert.equal(pngs.length, 3, 'manifest phải có đúng 3 mục PNG');
  const bySrc = new Map(pngs.map((i) => [i.src, i]));
  assert.equal(bySrc.get('assets/icons/icon-192.png')?.sizes, '192x192');
  assert.equal(bySrc.get('assets/icons/icon-192.png')?.purpose, 'any');
  assert.equal(bySrc.get('assets/icons/icon-512.png')?.sizes, '512x512');
  assert.equal(bySrc.get('assets/icons/icon-512.png')?.purpose, 'any');
  assert.equal(bySrc.get('assets/icons/icon-maskable-512.png')?.sizes, '512x512');
  assert.equal(bySrc.get('assets/icons/icon-maskable-512.png')?.purpose, 'maskable');
  const allowed = new Set([...ICON_SPECS.map((s) => `assets/icons/${s.file}`), 'assets/icons/icon.svg']);
  for (const icon of manifest.icons) {
    assert.ok(!icon.src.startsWith('data:'), 'manifest không được nhúng data URI cũ');
    assert.ok(allowed.has(icon.src), `manifest trỏ tệp lạ: ${icon.src}`);
  }
  assert.doesNotMatch(JSON.stringify(manifest), /\p{Extended_Pictographic}/u, 'manifest còn glyph emoji');

  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  assert.match(html, /<link rel="apple-touch-icon" href="assets\/icons\/apple-touch-icon\.png">/);
  const fav = html.match(/<link rel="icon"[^>]*>/);
  assert.ok(fav, 'index.html thiếu <link rel="icon">');
  assert.doesNotMatch(fav[0], /\p{Extended_Pictographic}/u, 'favicon còn glyph emoji');
  const href = fav[0].match(/href="([^"]+)"/);
  assert.ok(href && href[1].startsWith('assets/icons/'), 'favicon phải trỏ vào assets/icons/');
  const name = href[1].slice('assets/icons/'.length);
  assert.ok(name === 'icon.svg' || ICON_SPECS.some((s) => s.file === name), `favicon trỏ tệp không sinh: ${href[1]}`);
});

test('PNG đúng cỡ, đục, nền đỏ #c62828 ở bốn góc', () => {
  for (const spec of ICON_SPECS) {
    const png = pngOf(spec.size, spec.maskable);
    assert.equal(png.width, spec.size, `${spec.file}: sai chiều rộng`);
    assert.equal(png.height, spec.size, `${spec.file}: sai chiều cao`);
    for (const [x, y] of [[0, 0], [png.width - 1, 0], [0, png.height - 1], [png.width - 1, png.height - 1]]) {
      const p = png.pixel(x, y);
      assert.deepEqual(p.slice(0, 3), BG, `${spec.file}: góc (${x},${y}) không phải nền đỏ`);
      assert.equal(p[3], 255, `${spec.file}: biểu tượng phải đục`);
    }
  }
});

test('hoa phượng: 4 cánh đỏ cam, cánh trên vàng có đốm, tâm hoa khác nền', () => {
  const png = pngOf(512);
  let red = 0;
  let yellow = 0;
  let yellowTop = 0;
  for (let y = 0; y < 512; y++) {
    for (let x = 0; x < 512; x++) {
      const p = png.pixel(x, y);
      if (isPetalRed(p)) red++;
      if (isYellow(p)) {
        yellow++;
        if (y < 256) yellowTop++;
      }
    }
  }
  assert.ok(red > 3000, `quá ít điểm cam-đỏ của 4 cánh: ${red}`);
  assert.ok(yellow > 2000, `quá ít điểm vàng của cánh trên: ${yellow}`);
  assert.ok(yellowTop > 1500, `cánh vàng phải nằm ở nửa trên: ${yellowTop}`);

  // mỗi cánh đỏ có một mảng cam-đỏ ở khoảng 115 px từ tâm
  for (const deg of [-21, 56, 124, 201]) {
    const a = (deg * Math.PI) / 180;
    const cx = Math.round(256 + 115 * Math.cos(a));
    const cy = Math.round(256 + 115 * Math.sin(a));
    let hit = 0;
    for (let dy = -5; dy <= 5; dy++) {
      for (let dx = -5; dx <= 5; dx++) if (isPetalRed(png.pixel(cx + dx, cy + dy))) hit++;
    }
    assert.ok(hit > 80, `cánh ${deg}° chỉ có ${hit}/121 điểm cam-đỏ`);
  }

  // cánh trên: điểm trên trục đứng, cách tâm 120 px, phải là vàng
  const top = png.pixel(256, 256 - 120);
  assert.ok(isYellow(top), `trục cánh trên phải màu vàng, gặp ${top}`);

  // tâm hoa (đĩa + nhị) không được là nền
  let centre = 0;
  for (let y = 232; y <= 280; y++) {
    for (let x = 232; x <= 280; x++) {
      if ((x - 256) ** 2 + (y - 256) ** 2 <= 24 * 24 && !isBg(png.pixel(x, y))) centre++;
    }
  }
  assert.ok(centre > 200, `tâm hoa quá ít điểm khác nền: ${centre}`);
});

test('bản maskable: ngoài vòng tròn an toàn 80 % chỉ có nền', () => {
  const png = pngOf(512, true);
  const r2 = (0.4 * 512) ** 2;
  let outside = 0;
  for (let y = 0; y < 512; y++) {
    for (let x = 0; x < 512; x++) {
      const dx = x + 0.5 - 256;
      const dy = y + 0.5 - 256;
      if (dx * dx + dy * dy <= r2) continue;
      outside++;
      const p = png.pixel(x, y);
      if (!isBg(p) || p[3] !== 255) assert.fail(`điểm (${x},${y}) ngoài vòng an toàn không phải nền: ${p}`);
    }
  }
  assert.ok(outside > 100000, `vòng an toàn quá lớn? chỉ ${outside} điểm ngoài`);
});

test('khử răng cưa: mép cánh có điểm ảnh trung gian', () => {
  const png = pngOf(256);
  let mixed = 0;
  for (let y = 0; y < 256; y++) {
    for (let x = 0; x < 256; x++) {
      const [r, g, b] = png.pixel(x, y);
      if (r > 202 && r < 250 && g > 45 && g < 85 && b > 42 && b < 58) mixed++;
    }
  }
  assert.ok(mixed > 10, `quá ít điểm ảnh trung gian ở mép: ${mixed}`);
});

test('hình học tự dựng: đa giác đóng, đủ cạnh, màu hex hợp lệ, nằm trong khung', () => {
  const shapes = buildIconShapes();
  assert.ok(shapes.length >= 30, `quá ít hình: ${shapes.length}`);
  for (const s of shapes) {
    assert.ok(Array.isArray(s.points) && s.points.length >= 3, 'đa giác phải có ≥ 3 đỉnh');
    assert.match(s.fill, /^#[0-9a-f]{6}$/i);
    for (const [x, y] of s.points) {
      assert.ok(Number.isFinite(x) && Number.isFinite(y), 'toạ độ không hữu hạn');
      assert.ok(x > 0 && x < DESIGN && y > 0 && y < DESIGN, `đỉnh ngoài khung: ${x},${y}`);
    }
    assert.equal(s.points.length !== 0, true);
  }
});

test('cùng đầu vào → cùng byte; SVG tự vẽ, không có <text> hay glyph', () => {
  const a = renderIconPng(96);
  const b = renderIconPng(96);
  assert.ok(a.equals(b), 'hai lần vẽ phải ra cùng byte');

  const svg = renderIconSvg();
  assert.match(svg, /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg"/);
  assert.match(svg, /viewBox="0 0 512 512"/);
  assert.ok(svg.includes(PALETTE.background), 'SVG phải có nền đỏ');
  assert.ok(!svg.includes('<text'), 'SVG không được dùng <text>');
  assert.doesNotMatch(svg, /\p{Extended_Pictographic}/u, 'SVG còn glyph emoji');
  assert.ok((svg.match(/<polygon /g) || []).length > 30, 'SVG phải có nhiều đa giác');
  assert.match(renderIconSvg({ maskable: true }), /viewBox="0 0 512 512"/);
});

test('chạy như script: ghi đủ 5 PNG + icon.svg, in ra từng tệp, byte khớp bản trong bộ nhớ', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'hp3d-icons-'));
  try {
    const res = spawnSync(process.execPath, [path.join(ROOT, 'tools', 'gen_icons.mjs'), tmp], { encoding: 'utf8' });
    assert.equal(res.status, 0, `script lỗi: ${res.stderr}`);
    for (const spec of ICON_SPECS) {
      const file = path.join(tmp, spec.file);
      assert.ok(fs.existsSync(file), `thiếu ${spec.file}`);
      assert.ok(res.stdout.includes(spec.file), `không in ra ${spec.file}`);
      const parsed = parsePng(fs.readFileSync(file));
      assert.equal(parsed.width, spec.size);
      assert.equal(parsed.height, spec.size);
    }
    assert.ok(fs.existsSync(path.join(tmp, 'icon.svg')), 'thiếu icon.svg');
    assert.ok(res.stdout.includes('icon.svg'), 'không in ra icon.svg');
    assert.ok(fs.readFileSync(path.join(tmp, 'icon-32.png')).equals(renderIconPng(32)), 'byte do script ghi khác bản trong bộ nhớ');
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('tools/gen_icons.mjs không chứa emoji (không chép hình của hãng font)', () => {
  const src = fs.readFileSync(path.join(ROOT, 'tools', 'gen_icons.mjs'), 'utf8');
  assert.doesNotMatch(src, /\p{Extended_Pictographic}/u);
});
