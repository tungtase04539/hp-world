import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { spawnSync } from 'node:child_process';
import { endcardFilter, concatManifest } from '../tools/promo/replace_endcard.mjs';

const core = process.env.ENDCARD_CORE_DIR ? pathToFileURL(path.resolve(process.env.ENDCARD_CORE_DIR) + '/') : new URL('../tools/promo/', import.meta.url);
const { renderOverlays } = await import(new URL('overlays.mjs', core));
const expected = ['Phố Cảng', 'Trải nghiệm thành phố Hải Phòng 3D', 'Ngay trên web · điện thoại và máy tính', 'phocang.app', 'Không cần cài đặt · Từ 16 tuổi'];

test('HTML end card uses the exact invitation, Vietnamese fonts and one line inside the existing margins', { timeout: 90000 }, async () => {
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'endcard-'));
  try {
    const layers = await renderOverlays({ build: '.', out, width: 2160, height: 2880, panelHeight: 936 });
    const metrics = JSON.parse(fs.readFileSync(path.join(out, 'metrics.json')));
    assert.deepEqual(metrics.lines?.map(line => line.text), expected);
    assert.equal(layers.endcardLayers.length, 6);
    for (const line of metrics.lines) {
      assert.ok(line.widthFraction <= .8, line.text);
      assert.equal(line.wrapped, false);
      assert.ok(line.x >= 216 && line.x + line.width <= 1944);
      assert.ok(!/game|chơi/i.test(line.text));
    }
    assert.ok(metrics.lines[1].fontSize > metrics.lines[2].fontSize, 'invitation is more visible than device details');
    assert.equal(metrics.lines[1].family, 'Be Vietnam Pro');
    for (const file of layers.endcardLayers) assert.ok(fs.statSync(file).size > 1000, file);
  } finally { fs.rmSync(out, { recursive: true, force: true }); }
});

test('TS splice retains exact frame timestamps across B-frame segment boundaries', { skip: !process.env.FFMPEG_PATH || !process.env.FFPROBE_PATH }, () => {
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'endcard-splice-'));
  const run = (bin, args) => {
    const r = spawnSync(bin, args, { encoding: 'utf8', timeout: 60000 });
    assert.equal(r.status, 0, r.stderr); return r.stdout;
  };
  try {
    const parts = [60, 120, 60].map((frames, i) => ({ frames, file: path.join(out, `${i}.ts`) }));
    for (const { file, frames } of parts) run(process.env.FFMPEG_PATH, ['-v', 'error', '-f', 'lavfi', '-i', 'testsrc2=s=324x432:r=60', '-frames:v', String(frames), '-threads', '1', '-c:v', 'libx264', '-preset', 'fast', '-crf', '10', '-an', file]);
    const list = path.join(out, 'concat.txt'), film = path.join(out, 'film.mp4');
    fs.writeFileSync(list, concatManifest(parts));
    run(process.env.FFMPEG_PATH, ['-v', 'error', '-f', 'concat', '-safe', '0', '-i', list, '-c:v', 'copy', film]);
    const result = JSON.parse(run(process.env.FFPROBE_PATH, ['-v', 'error', '-threads', '1', '-select_streams', 'v:0', '-show_frames', '-show_streams', '-show_entries', 'frame=best_effort_timestamp_time:stream=duration,nb_frames', '-of', 'json', film]));
    assert.equal(result.streams[0].nb_frames, '240');
    assert.equal(Number(result.streams[0].duration), 4);
    assert.equal(result.frames.length, 240);
    result.frames.forEach((frame, n) => assert.ok(Math.abs(Number(frame.best_effort_timestamp_time) - n / 60) < .000002, `timestamp ${n}`));
  } finally { fs.rmSync(out, { recursive: true, force: true }); }
});

test('encoded stagger is invisible at 2820 and fully still from 2874 through 3059', { skip: !process.env.FFMPEG_PATH }, () => {
  const inputs = ['-f', 'lavfi', '-i', 'color=c=0x303030:s=324x432:r=60'];
  for (let i = 0; i < 6; i++) inputs.push('-f', 'lavfi', '-i', `color=c=black@0:s=324x432:r=60,format=rgba${i ? `,drawbox=x=40:y=${i * 60}:w=240:h=30:color=white:t=fill:replace=1` : ''}`);
  const frames = [59, 60, 78, 96, 113, 114, 120, 299];
  const graph = endcardFilter({ width: 324, height: 432 }) + `;[film]select='${frames.map(n => `eq(n,${n})`).join('+')}'[check]`;
  const r = spawnSync(process.env.FFMPEG_PATH, ['-v', 'error', ...inputs, '-filter_complex_threads', '2', '-filter_complex', graph, '-map', '[check]', '-frames:v', String(frames.length), '-vsync', '0', '-threads', '1', '-f', 'rawvideo', '-pix_fmt', 'rgb24', 'pipe:1'], { timeout: 60000, maxBuffer: 8 * 1024 * 1024 });
  assert.equal(r.status, 0, String(r.stderr));
  const bytes = 324 * 432 * 3;
  const frame = n => r.stdout.subarray(frames.indexOf(n) * bytes, (frames.indexOf(n) + 1) * bytes);
  const pixel = (n, line) => frame(n)[((line * 60 + 15) * 324 + 160) * 3];
  assert.deepEqual(frame(59), frame(60));
  assert.ok(pixel(78, 1) > 245);
  assert.ok(pixel(96, 5) < 60);
  assert.ok(pixel(113, 5) < pixel(114, 5));
  assert.deepEqual(frame(114), frame(120));
  assert.deepEqual(frame(114), frame(299));
});
