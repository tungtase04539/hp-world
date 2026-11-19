// PROMO1 — bộ dựng tham số ffmpeg, đọc PNG, máy chủ tĩnh (chống thoát thư mục, đường /__promo/), tham số dòng lệnh và kế hoạch
// của tools/promo/capture.mjs; công cụ KHÔNG nằm trong bản phát hành (tools/pages_manifest.json cấm tools/**).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import { buildFfmpegArgs, extOf, pngSize, looksBlank, CODECS } from '../tools/promo/ffmpeg.mjs';
import { startStaticServer, resolveRequest, detectBuild, mimeOf, PROMO_FILES } from '../tools/promo/server.mjs';
import { parseArgs, planShot, chromeArgs, hash32, FIXED_EPOCH_MS } from '../tools/promo/capture.mjs';
import { loadShots } from '../tools/promo/shots.mjs';

const after = (args, flag) => args[args.indexOf(flag) + 1];

test('ffmpeg H.264: PNG qua stdin, 60 fps, CRF 14, yuv420p, BT.709 dải hẹp, faststart, không âm thanh', () => {
  const a = buildFfmpegArgs({ fps: 60, width: 1920, height: 1080, out: 'x.mp4' });
  assert.deepEqual(a.slice(0, 12), ['-hide_banner', '-loglevel', 'error', '-y', '-f', 'image2pipe', '-framerate', '60', '-c:v', 'png', '-i', 'pipe:0']);
  assert.equal(after(a, '-crf'), '14'); assert.equal(after(a, '-pix_fmt'), 'yuv420p'); assert.equal(after(a, '-r'), '60'); assert.equal(after(a, '-movflags'), '+faststart');
  assert.equal(a[a.lastIndexOf('-c:v') + 1], 'libx264');
  const vf = after(a, '-vf');
  assert.match(vf, /^scale=1920:1080:flags=accurate_rnd\+full_chroma_int:in_range=pc:out_range=tv:out_color_matrix=bt709,format=yuv420p$/);
  for (const k of ['-color_primaries', '-color_trc', '-colorspace']) assert.equal(after(a, k), 'bt709');
  assert.equal(after(a, '-color_range'), 'tv'); assert.ok(a.includes('-an')); assert.equal(a[a.length - 1], 'x.mp4');
  assert.equal(a.some((x) => /^-c:a|aac|opus/.test(x)), false);
});

test('ffmpeg: supersample ⇒ thu nhỏ lanczos; ProRes 422 HQ ⇒ prores_ks profile 3, yuv422p10le, .mov', () => {
  const ss = buildFfmpegArgs({ fps: 60, width: 1920, height: 1080, inWidth: 3840, inHeight: 2160, out: 'x.mp4' });
  assert.match(after(ss, '-vf'), /flags=lanczos\+accurate_rnd/);
  const p = buildFfmpegArgs({ fps: 30, width: 1080, height: 1920, codec: 'prores', out: 'x.mov' });
  assert.equal(p[p.lastIndexOf('-c:v') + 1], 'prores_ks'); assert.equal(after(p, '-profile:v'), '3'); assert.equal(after(p, '-pix_fmt'), 'yuv422p10le');
  assert.match(after(p, '-vf'), /format=yuv422p10le$/); assert.equal(p.includes('-crf'), false);
  assert.equal(extOf('prores'), 'mov'); assert.equal(extOf('h264'), 'mp4'); assert.deepEqual([...CODECS], ['h264', 'prores']);
  assert.throws(() => buildFfmpegArgs({ fps: 60, width: 1921, height: 1080, out: 'x' }), /chẵn/);
  assert.throws(() => buildFfmpegArgs({ fps: 60, width: 1920, height: 1080, codec: 'vp9', out: 'x' }), /codec/);
  assert.throws(() => buildFfmpegArgs({ fps: 60, width: 1920, height: 1080 }), /xuất/);
  assert.throws(() => buildFfmpegArgs({ fps: 0, width: 1920, height: 1080, out: 'x' }), /fps/);
});

function png(width, height, fill) {                                     // PNG RGB thật (để thử pngSize/looksBlank)
  const raw = Buffer.alloc((width * 3 + 1) * height);
  for (let y = 0; y < height; y++) for (let x = 0; x < width * 3; x++) raw[y * (width * 3 + 1) + 1 + x] = fill(x, y);
  const chunk = (type, data) => { const len = Buffer.alloc(4); len.writeUInt32BE(data.length); const body = Buffer.concat([Buffer.from(type), data]); const crc = Buffer.alloc(4); crc.writeUInt32BE(zlib.crc32 ? zlib.crc32(body) >>> 0 : 0); return Buffer.concat([len, body, crc]); };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(width, 0); ihdr.writeUInt32BE(height, 4); ihdr[8] = 8; ihdr[9] = 2;
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}
test('khung PNG: đọc cỡ từ IHDR, từ chối dữ liệu không phải PNG, nhận ra khung trống (đọc canvas hỏng)', () => {
  let seed = 7; const noise = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed >>> 24; };
  const black = png(320, 180, () => 0), busy = png(320, 180, noise);
  assert.deepEqual(pngSize(black), { width: 320, height: 180 });
  assert.throws(() => pngSize(Buffer.from('not a png at all, definitely not')), /PNG/); assert.throws(() => pngSize(Buffer.alloc(4)), /PNG/);
  assert.equal(looksBlank(black, 320, 180), true); assert.equal(looksBlank(busy, 320, 180), false);
});

test('máy chủ tĩnh: không thoát khỏi thư mục bản dựng; /__promo/ chỉ phục vụ đúng 2 tệp trong trang', () => {
  const root = path.resolve('some', 'dist'), promo = path.resolve('tools', 'promo');
  assert.equal(resolveRequest(root, promo, '/js/main.js?v=abc#x'), path.join(root, 'js', 'main.js'));
  assert.equal(resolveRequest(root, promo, '/'), path.join(root, 'index.html'));
  assert.equal(resolveRequest(root, promo, '/__promo/runtime.mjs'), path.join(promo, 'runtime.mjs'));
  for (const bad of ['/../secret', '/js/../../x', '/%2e%2e/x', '/a\\..\\b', '/__promo/capture.mjs', '/__promo/../shots.json', '/.git/config', '/%00', '/%E0%A4%A']) assert.equal(resolveRequest(root, promo, bad), null, bad);
  assert.deepEqual([...PROMO_FILES], ['camera.mjs', 'runtime.mjs', 'school/opening.mjs']);
  assert.match(mimeOf('a.mjs'), /^text\/javascript/); assert.equal(mimeOf('m.glb'), 'model/gltf-binary'); assert.equal(mimeOf('x.wasm'), 'application/wasm'); assert.equal(mimeOf('f.woff2'), 'font/woff2');
});

test('máy chủ tĩnh chạy thật trên 127.0.0.1 (cổng tạm): phục vụ bản dựng + mô-đun trong trang, 404 đúng chỗ, nhận ra dist', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'promo1-'));
  try {
    assert.throws(() => detectBuild(dir), /index\.html/);
    fs.writeFileSync(path.join(dir, 'index.html'), '<!doctype html><title>t</title>');
    fs.mkdirSync(path.join(dir, 'js')); fs.writeFileSync(path.join(dir, 'js', 'a.js'), 'export const a = 1;');
    assert.equal(detectBuild(dir).kind, 'source');
    fs.writeFileSync(path.join(dir, 'version.json'), JSON.stringify({ sha: 'abc123', date: 'x' }));
    assert.deepEqual({ kind: detectBuild(dir).kind, sha: detectBuild(dir).sha }, { kind: 'dist', sha: 'abc123' });
    const srv = await startStaticServer({ root: dir });
    try {
      assert.match(srv.origin, /^http:\/\/127\.0\.0\.1:\d+$/);
      const get = async (p) => { const r = await fetch(srv.origin + p); return { status: r.status, type: r.headers.get('content-type'), cache: r.headers.get('cache-control'), text: await r.text() }; };
      const a = await get('/js/a.js?v=1'); assert.equal(a.status, 200); assert.match(a.type, /javascript/); assert.equal(a.cache, 'no-store'); assert.equal(a.text, 'export const a = 1;');
      assert.equal((await get('/')).status, 200);
      const rt = await get('/__promo/runtime.mjs'); assert.equal(rt.status, 200); assert.match(rt.text, /createPromoRuntime/);
      assert.match((await get('/__promo/camera.mjs')).text, /export function createCamera/);
      for (const p of ['/missing.js', '/__promo/capture.mjs', '/js']) assert.equal((await get(p)).status, 404, p);
      assert.equal((await fetch(srv.origin + '/js/a.js', { method: 'POST' })).status, 405);
      assert.ok(srv.stats.notFound.includes('/missing.js'));
    } finally { await srv.close(); }
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('dòng lệnh: mặc định, bản nháp, giới hạn, --server chỉ nhận 127.0.0.1, --without, tham số lạ bị từ chối', () => {
  const o = parseArgs(['--out', 'o', '--build', 'b']);
  assert.deepEqual([o.size, o.fps, o.codec, o.crf, o.supersample, o.draft, o.maxFrames, o.quality, o.seed], ['1920x1080', 60, 'h264', 14, 1, false, 720, null, 20261120]);
  assert.ok(path.isAbsolute(o.out) && path.isAbsolute(o.build) && o.shots.endsWith('shots.json'));
  const d = parseArgs(['--out', 'o', '--draft', '--only', 's01_a, s02_b', '--size', '1080x1920', '--quality', '2', '--without', 'tribute-dressing', '--server', 'http://127.0.0.1:9100']);
  assert.deepEqual([d.draft, d.only, d.size, d.quality, d.without, d.server], [true, ['s01_a', 's02_b'], '1080x1920', 2, ['tribute-dressing'], 'http://127.0.0.1:9100']);
  assert.equal(parseArgs(['--dry-run']).dryRun, true, '--dry-run không cần --out');
  for (const bad of [['--out', 'o', '--fps', '120'], ['--out', 'o', '--size', '1921x1080'], ['--out', 'o', '--codec', 'gif'], ['--out', 'o', '--quality', '9'], ['--bogus'], ['--out'], [],
    ['--out', 'o', '--server', 'https://example.com'], ['--out', 'o', '--max-frames', '100000'], ['--out', 'o', '--without', 'weather']]) assert.throws(() => parseArgs(bad), RangeError, bad.join(' '));
});

test('kế hoạch cảnh: nháp 960×540@30 ghi 90 khung, bản 4K supersample, ép TIER, khoá cấu hình đổi khi đổi tham số, hạt giống theo cảnh', () => {
  const shots = loadShots(new URL('../tools/promo/shots.json', import.meta.url)).shots, s = shots[0], build = { kind: 'dist', sha: 'abc' };
  const full = planShot(s, parseArgs(['--out', 'o']), { origin: 'http://127.0.0.1:7777', build });
  assert.deepEqual([full.out.width, full.out.fps, full.frames.total, full.frames.recorded, full.warmFrames], [1920, 60, s.duration * 60, s.duration * 60, 180]);
  assert.match(full.url, /^http:\/\/127\.0\.0\.1:7777\/index\.html\?quality=full&qa=1&qaTier=3&aq=0&dynres=off&time=5\.5&weather=clear&server=off&assetsrc=pages$/);
  assert.ok(full.file.endsWith(`${s.id}.mp4`)); assert.equal(full.ffmpeg[full.ffmpeg.length - 1], full.file); assert.equal(full.online, false);
  const draft = planShot(s, parseArgs(['--out', 'o', '--draft']), { build });
  assert.deepEqual([draft.out.width, draft.out.height, draft.out.fps, draft.frames.recorded, draft.warmFrames], [960, 540, 30, 90, 90]);
  const k4 = planShot(s, parseArgs(['--out', 'o', '--size', '3840x2160', '--codec', 'prores']), { build });
  assert.deepEqual(k4.out.canvas, [3840, 2160]); assert.ok(k4.file.endsWith('.mov'));
  const ss = planShot(s, parseArgs(['--out', 'o', '--supersample', '2']), { build }); assert.deepEqual(ss.out.canvas, [3840, 2160]); assert.match(ss.ffmpeg.join(' '), /lanczos/);
  assert.equal(planShot(s, parseArgs(['--out', 'o', '--quality', '2']), { build }).shot.tier, 2);
  const keys = new Set([full, draft, k4, ss, planShot(s, parseArgs(['--out', 'o']), { build: { kind: 'dist', sha: 'other' } }), planShot(s, parseArgs(['--out', 'o', '--seed', '5']), { build })].map((p) => p.key));
  assert.equal(keys.size, 6, 'đổi cỡ/nháp/codec/bản dựng/hạt giống ⇒ quay lại, không dùng nhầm tệp cũ');
  assert.equal(planShot(s, parseArgs(['--out', 'o']), { build }).key, full.key);
  assert.notEqual(planShot(shots[1], parseArgs(['--out', 'o']), { build }).seed, full.seed); assert.equal(hash32('a'), hash32('a'));
  const ui = planShot(shots.find((x) => x.capture === 'page'), parseArgs(['--out', 'o', '--size', '3840x2160']), { build });
  assert.deepEqual([ui.out.dsf, ui.out.viewport.width], [2, 1920]);
  assert.equal(new Date(FIXED_EPOCH_MS).toISOString(), '2026-11-19T23:40:00.000Z', '06:40 giờ Việt Nam ngày 20/11: trong tuần trang trí, trước mọi buổi lễ thật');
});

test('Chrome: Metal trên macOS, không bóp nền, màu sRGB, tắt tiếng; công cụ không lọt vào bản phát hành', () => {
  const mac = chromeArgs('darwin', { width: 1920, height: 1080 });
  for (const f of ['--use-angle=metal', '--ignore-gpu-blocklist', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', '--force-color-profile=srgb', '--mute-audio', '--window-size=1920,1080']) assert.ok(mac.includes(f), f);
  assert.equal(mac.some((a) => /swiftshader|d3d11/i.test(a)), false); assert.ok(chromeArgs('win32', { width: 2, height: 2 }).includes('--use-angle=d3d11'));
  const manifest = JSON.parse(fs.readFileSync(new URL('../tools/pages_manifest.json', import.meta.url), 'utf8'));
  assert.ok(manifest.deny.some((d) => d.glob === 'tools/**'), 'tools/** bị cấm trong bản dựng');
  assert.equal(manifest.include.some((r) => /^tools\/promo/.test(r.glob)), false);
  const src = fs.readFileSync(new URL('../tools/promo/capture.mjs', import.meta.url), 'utf8');
  assert.match(src, /process\.platform === 'win32' && !o\.allowWindows/, 'không tự mở Chrome GPU trên laptop Windows');
  for (const f of ['camera.mjs', 'clock.mjs', 'runtime.mjs', 'shots.mjs', 'ffmpeg.mjs', 'server.mjs', 'capture.mjs', 'lint.mjs']) assert.equal(/iPhone|iPad/.test(fs.readFileSync(new URL('../tools/promo/' + f, import.meta.url), 'utf8')), false, f);
  assert.equal(fs.readFileSync(new URL('../js/main.js', import.meta.url), 'utf8').split('\n').length - 1, 1798, 'js/main.js giữ nguyên 1798 dòng (không thêm móc)');
});
