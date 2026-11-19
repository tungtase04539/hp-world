import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { cityFilm } from '../tools/promo/city_film.mjs';

const core = process.env.PROMOB_CORE_DIR ? pathToFileURL(path.resolve(process.env.PROMOB_CORE_DIR) + path.sep) : new URL('../tools/promo/', import.meta.url);
const capture = await import(new URL('capture.mjs', core));
const compose = await import(new URL('compose_tri_an_30s.mjs', core));
const doc = JSON.parse(fs.readFileSync(new URL('../tools/promo/film_tri_an_30s.json', import.meta.url)));
const city = doc.shots.filter((s) => s.frames[0] >= 1200);
const fakeClips = () => Object.fromEntries(city.map((s) => [s.id, { file: s.id + '.mp4', size: s.layout === 'full' ? [810, 1080] : [810, 352], fps: 60, frames: s.frames[1] - s.frames[0] }]));

test('split ranges replay their prefix and record exactly the requested half-open interval', () => {
  const o = capture.parseArgs(['--out', 'E/test', '--range', '60:120', '--size', '810x1080', '--png-frames', '60,90,119', '--offline-no-lock']);
  const p = capture.planShot(city[0], o);
  assert.equal(p.frames.total, 120); assert.equal(p.frames.recorded, 60);
  assert.equal(p.frames.record(59), false); assert.equal(p.frames.record(60), true);
  assert.equal(p.frames.record(119), true); assert.equal(p.frames.record(120), false);
  assert.throws(() => capture.parseArgs(['--out', 'E/test', '--range', '5:5']), /range/);
  assert.throws(() => capture.planShot(city[0], { ...o, range: [0, 121] }), /exceeds/);
  assert.notEqual(p.key, capture.planShot(city[0], { ...o, pngFrames: [60, 119] }).key, 'resume must produce the newly requested PNG samples');
});

test('simulation freezes before game boot, then uses the virtual delta without changing the dist', () => {
  const html = capture.bootstrapHtml('<script type="importmap">{"imports":{}}</script><script type="module" src="game.js"></script>');
  assert.ok(html.indexOf('__promoBootFrozen') < html.indexOf('src="game.js"'));
  const script = html.match(/<script type="module">([\s\S]*?)<\/script>/)[1].replace("import { Timer } from '/lib/three.module.js';", '');
  class Timer { getDelta() { return .125; } }
  const sandbox = { Timer, __promoClock: { simDt: null } }; vm.runInNewContext(script, sandbox);
  assert.equal(new Timer().getDelta(), 0);
  sandbox.__promoClock.simDt = 1 / 60; assert.equal(new Timer().getDelta(), 1 / 60);
  delete sandbox.__promoClock; assert.equal(new Timer().getDelta(), .125);
  assert.throws(() => capture.bootstrapHtml('<html></html>'), /import map/);
});

test('city and placeholder timelines are exactly 600 and 1800 frames; no implicit enlargement or incomplete ranges', () => {
  const clips = fakeClips(), full = compose.buildCompose(doc, clips), segment = compose.buildCompose(doc, clips, { cityOnly: true });
  assert.equal(full.frames, 1800); assert.equal(full.seconds, 30);
  assert.equal(segment.frames, 600); assert.equal(segment.seconds, 10);
  assert.deepEqual(full.panel, [810, 351]); assert.deepEqual(full.gutter, [14, 13]);
  const native = Object.fromEntries(Object.entries(fakeClips()).map(([id, clip]) => [id, { ...clip, size: clip.size[1] === 1080 ? [2160, 2880] : [2160, 936] }]));
  const draft = compose.buildCompose(doc, native, { cityOnly: true, size: [810, 1080] });
  assert.deepEqual(draft.size, [810, 1080]); assert.equal(draft.frames, 600);
  assert.throws(() => compose.buildCompose(doc, clips, { size: [1620, 2160] }), /mismatch/);
  assert.throws(() => compose.buildCompose(doc, clips, { size: [NaN, NaN] }), /aspect/);
  clips.p08a_thcs.frames--; assert.throws(() => compose.buildCompose(doc, clips), /Incomplete/);
  clips.p08a_thcs.frames++; clips.p08a_thcs.size[0] = 404;
  assert.throws(() => compose.buildCompose(doc, clips), /mismatch/);
  const wrong = { width: 810, height: 1080, nb_read_frames: '599', duration: '9.983333', r_frame_rate: '60/1' };
  assert.throws(() => compose.assertVideo(wrong, segment), /contract/);
});

const ffmpeg = process.env.FFMPEG_PATH, ffprobe = process.env.FFPROBE_PATH;
test('real ffmpeg: 51-second revision preserves three triptychs, signature merge, layered endcard and short audio', { skip: !ffmpeg || !ffprobe }, () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'promob-compose-'));
  const run = (args, options = {}) => {
    const r = spawnSync(ffmpeg, ['-hide_banner', '-loglevel', 'error', '-y', ...args], { timeout: 90000, maxBuffer: 32 * 1024 * 1024, ...options });
    assert.equal(r.status, 0, String(r.stderr || r.error)); return r.stdout;
  };
  try {
    const longDoc = cityFilm(doc, { version: 3, seconds: 51 });
    const shots = longDoc.shots.filter((s) => s.frames[0] >= 1200);
    assert.equal(longDoc.film.beats.endCardFrame, 2820);
    assert.deepEqual(shots[0].time, [ .7196064312987858 * 24, .7196064312987858 * 24 ]);
    const colors = ['0x303030', 'red', 'lime', 'blue', 'cyan', 'magenta', 'yellow', 'blue', 'red', 'lime', '0x101010', '0x202020', '0x303030'];
    const clips = Object.fromEntries(shots.map((s, i) => {
      const size = s.layout === 'full' ? [324, 432] : [324, 142], frames = s.frames[1] - s.frames[0], file = path.join(dir, s.id + '.mp4');
      run(['-f', 'lavfi', '-i', `color=c=${colors[i]}:s=${size.join('x')}:r=60`, '-frames:v', String(frames), '-threads', '1', '-c:v', 'libx264', '-preset', 'ultrafast', '-crf', '0', '-pix_fmt', 'yuv444p', file]);
      return [s.id, { file, size, frames, fps: 60 }];
    }));
    const layers = Array.from({ length: 6 }, (_, i) => {
      const file = path.join(dir, `line${i}.png`), rgba = Buffer.alloc(324 * 432 * 4);
      if (i > 0) for (let y = i * 60; y < i * 60 + 30; y++) for (let x = 40; x < 280; x++) rgba.fill(255, (y * 324 + x) * 4, (y * 324 + x) * 4 + 4);
      run(['-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', '324x432', '-i', 'pipe:0', '-frames:v', '1', '-threads', '1', file], { input: rgba }); return file;
    });
    const tailImages = compose.prepareTailImages(longDoc, clips, { size: [324, 432], out: path.join(dir, 'tails') });
    const plan = compose.buildCompose(longDoc, clips, { cityOnly: true, endcardLayers: layers, tailImages }), out = path.join(dir, 'city.mp4');
    assert.equal(Object.keys(tailImages).length, 4);
    assert.ok(!plan.filter.includes('split=2'), 'native master graph must not retain whole clips for transition holds');
    assert.equal(plan.frames, 1860);
    run(compose.masterArgs(plan, out, { draft: true }).slice(4));
    compose.assertVideo(compose.probeVideo(out), plan);
    const frames = [180, 181, 186, 187, 192, 193, 450, 451, 720, 721, 959, 960, 984, 1320, 1560, 1620, 1638, 1656, 1674, 1859];
    const raw = run(['-i', out, '-vf', `select='${frames.map((n) => `eq(n,${n})`).join('+')}'`, '-vsync', '0', '-threads', '1', '-f', 'rawvideo', '-pix_fmt', 'rgb24', 'pipe:1']);
    const pixel = (n, panel) => { const i = (frames.indexOf(n) * 324 * 432 + (panel * 146 + 70) * 324 + 322) * 3; return [...raw.subarray(i, i + 3)]; };
    const near = (a, b) => a.every((x, i) => Math.abs(x - b[i]) < 25);
    assert.ok(near(pixel(180, 0), [48, 48, 48]));
    assert.ok(near(pixel(181, 0), [255, 0, 0]));
    assert.ok(near(pixel(186, 1), [48, 48, 48]));
    assert.ok(near(pixel(187, 1), [0, 255, 0]));
    assert.ok(near(pixel(192, 2), [48, 48, 48]));
    assert.ok(near(pixel(193, 2), [0, 0, 255]));
    assert.ok(near(pixel(450, 0), [255, 0, 0]));
    assert.ok(near(pixel(451, 0), [0, 255, 255]), 'landmark A enters at27.5seconds');
    assert.ok(near(pixel(720, 0), [0, 255, 255]));
    assert.ok(near(pixel(721, 0), [0, 0, 255]), 'landmark B enters at32seconds');
    assert.ok(near(pixel(960, 0), pixel(959, 0)), 'signature merge starts at36seconds');
    assert.ok(near(pixel(984, 0), [16, 16, 16]), 'merge completes after24frames');
    assert.ok(near(pixel(1320, 0), [32, 32, 32]), 'stadium begins at42seconds');
    assert.ok(near(pixel(1560, 0), [48, 48, 48]), 'final city begins at46seconds');
    const letter = (frame, line) => { const offset = (frames.indexOf(frame) * 324 * 432 + (line * 60 + 15) * 324 + 160) * 3; return [...raw.subarray(offset, offset + 3)]; };
    assert.ok(near(letter(1620, 1), [48, 48, 48]), 'card starts transparent at47seconds');
    assert.ok(near(letter(1638, 1), [255, 255, 255]), 'title completes its fade');
    assert.ok(near(letter(1638, 5), [48, 48, 48]), 'last line is still absent');
    assert.ok(near(letter(1656, 5), [48, 48, 48]), 'fifth line starts exactly36frames later');
    assert.ok(near(letter(1674, 5), [255, 255, 255]), 'all lines settle with3.1seconds remaining');
    assert.ok(near(letter(1859, 5), [255, 255, 255]), 'last picture frame survives overlay');
    const wav = path.join(dir, 'short.wav');
    run(['-f', 'lavfi', '-i', 'anullsrc=r=48000:cl=stereo', '-t', '1', wav]);
    const full = compose.buildCompose(longDoc, clips, { audio: wav }), film = path.join(dir, 'film.mp4');
    assert.equal(full.frames, 3060);
    run(compose.masterArgs(full, film, { draft: true }).slice(4));
    compose.assertVideo(compose.probeVideo(film), full);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});
