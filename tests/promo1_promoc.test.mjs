await import('./net/register.mjs');
const { default: test } = await import('node:test');
const { default: assert } = await import('node:assert/strict');
const { default: fs } = await import('node:fs');
const { default: os } = await import('node:os');
const { default: path } = await import('node:path');
const { pathToFileURL } = await import('node:url');
const { spawnSync } = await import('node:child_process');
const { THCSNQ_FRONTAGE: gate } = await import('../js/schools/thcsnq_frontage.js');
const core = process.env.PROMOC_CORE_DIR ? pathToFileURL(path.resolve(process.env.PROMOC_CORE_DIR) + '/') : new URL('../tools/promo/', import.meta.url);
const { cityFilm } = await import(new URL('city_film.mjs', core));
const { createCamera } = await import(new URL('camera.mjs', core));
const { masterArgs, probeVideo, assertVideo } = await import(new URL('compose_tri_an_30s.mjs', core));
const base = JSON.parse(fs.readFileSync(new URL('../tools/promo/film_tri_an_30s.json', import.meta.url)));
const before = cityFilm(base, { version: 3, seconds: 51 });
const after = cityFilm(base, { version: 4, seconds: 51 });
const thcs = after.shots.find(s => s.id === 'p08a_thcs');
const dot = (a, b) => a.reduce((sum, v, i) => sum + v * b[i], 0);
const sub = (a, b) => a.map((v, i) => v - b[i]);
const unit = a => a.map(v => v / Math.hypot(...a));

test('PROMOC changes only the THCS camera; every other approved shot and all film beats survive', () => {
  assert.deepEqual(after.film, before.film);
  for (const shot of before.shots) {
    const next = after.shots.find(s => s.id === shot.id);
    if (shot.id !== thcs.id) assert.deepEqual(next, shot, shot.id);
    else for (const k of Object.keys(shot).filter(k => !['camera', 'move', 'notes'].includes(k))) assert.deepEqual(next[k], shot[k], k);
  }
  assert.equal(after.film.frames, 3060);
  assert.deepEqual(thcs.frames, [1650, 1920]);
});

test('the actual eastern name beam stays inside the band, legible, throughout the 270-frame dolly', () => {
  const camera = createCamera(thcs.camera, { duration: 4.5, aspect: 2160 / 936 });
  // Gate G2: authored width 10.15, sign y=5.29..5.84 above the 2 m ground.
  const corners = [-5.075, 5.075].flatMap(x => [7.29, 7.84].map(y => [gate.B[0] + gate.normal[1] * x + gate.normal[0] * .66, y, gate.B[1] - gate.normal[0] * x + gate.normal[1] * .66]));
  let previousX = -Infinity;
  for (let frame = 0; frame < 270; frame++) {
    const pose = camera.at(frame / 60), forward = unit(sub(pose.look, pose.pos));
    const right = unit([-forward[2], 0, forward[0]]);
    const up = [right[1] * forward[2] - right[2] * forward[1], right[2] * forward[0] - right[0] * forward[2], right[0] * forward[1] - right[1] * forward[0]];
    const halfHeight = Math.tan(pose.fov * Math.PI / 360);
    const projected = corners.map(p => {
      const v = sub(p, pose.pos), z = dot(v, forward);
      assert.ok(z > 0, `beam behind camera at ${frame}`);
      return [dot(v, right) / (z * halfHeight * 2160 / 936), dot(v, up) / (z * halfHeight)];
    });
    assert.ok(projected.every(p => p.every(v => Math.abs(v) < .94)), `beam cropped at frame ${frame}`);
    const width = Math.max(...projected.map(p => p[0])) - Math.min(...projected.map(p => p[0]));
    assert.ok(width / 2 > .5, `name too small at frame ${frame}`);
    assert.ok(pose.pos[0] > previousX, 'retain the eastward screen motion');
    previousX = pose.pos[0];
  }
});

test('direct master encodes H.264 High once from the source graph with exact timing', { skip: !process.env.FFMPEG_PATH || !process.env.FFPROBE_PATH }, () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'promoc-encode-'));
  try {
    const file = path.join(dir, 'master.mp4');
    const plan = { inputs: [['-f', 'lavfi', '-i', 'testsrc2=size=324x432:rate=60']], filter: '[0:v]trim=end_frame=37[film]', audioIdx: -1, frames: 37, fps: 60, size: [324, 432] };
    const args = masterArgs(plan, file, { directH264: true });
    const encoded = spawnSync(process.env.FFMPEG_PATH, args, { timeout: 60000, encoding: 'utf8' });
    assert.equal(encoded.status, 0, encoded.stderr);
    assertVideo(probeVideo(file), plan);
    const probe = spawnSync(process.env.FFPROBE_PATH, ['-v', 'error', '-show_entries', 'stream=codec_name,profile,pix_fmt,codec_type', '-of', 'json', file], { timeout: 30000, encoding: 'utf8' });
    assert.equal(probe.status, 0, probe.stderr);
    const streams = JSON.parse(probe.stdout).streams;
    assert.equal(streams.length, 1);
    assert.equal(streams[0].codec_name, 'h264');
    assert.equal(streams[0].profile, 'High');
    assert.equal(streams[0].pix_fmt, 'yuv420p');
    assert.equal(args[args.indexOf('-crf') + 1], '14');
    const bytes = fs.readFileSync(file);
    assert.ok(bytes.indexOf(Buffer.from('moov')) < bytes.indexOf(Buffer.from('mdat')), 'faststart atom precedes picture data');
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});
