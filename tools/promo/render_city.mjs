#!/usr/bin/env node
// Two offline capture browsers, one verified overlap, lossless ProRes concatenation.
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { probeVideo, assertVideo } from './compose_tri_an_30s.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const hash = (file) => createHash('sha256').update(fs.readFileSync(file)).digest('hex');
const pad = (n) => String(n).padStart(5, '0');
async function capture(args, log) {
  const pool = path.resolve('E/promo_capture_slots'); fs.mkdirSync(pool, { recursive: true });
  let slot = null;
  const started = Date.now();
  while (!slot) {
    for (let i = 0; i < 2; i++) {
      const candidate = path.join(pool, String(i));
      try { fs.mkdirSync(candidate); slot = candidate; break; } catch (e) { if (e.code !== 'EEXIST') throw e; }
    }
    if (!slot) {
      if (Date.now() - started > 1200000) throw new Error('Own capture slots still occupied after 20 minutes');
      await new Promise((resolve) => setTimeout(resolve, 200));
    }
  }
  try {
    return await new Promise((resolve, reject) => {
      const fd = fs.openSync(log, 'w');
      const child = spawn('timeout', ['1200', process.execPath, path.join(HERE, 'capture.mjs'), ...args], { stdio: ['ignore', fd, fd] });
      child.once('error', (error) => { fs.closeSync(fd); reject(error); });
      child.once('exit', (code) => { fs.closeSync(fd); code === 0 ? resolve() : reject(new Error(`Capture exit ${code}: ${log}`)); });
    });
  } finally { fs.rmdirSync(slot); }
}
function encode(args) {
  const r = spawnSync(process.env.FFMPEG_PATH || 'ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', ...args], { stdio: 'inherit', timeout: 300000 });
  if (r.status !== 0) throw new Error(`ffmpeg: ${r.error?.message || r.status}`);
}

export async function main(argv = process.argv.slice(2)) {
  const get = (k, d) => argv.includes(k) ? argv[argv.indexOf(k) + 1] : d;
  const film = path.resolve(get('--film', 'E/city_film.json')), out = path.resolve(get('--out', 'E/city_master'));
  const build = path.resolve(get('--build', 'E/dist')), size = get('--size', '2160x2880'), dpr = get('--dpr', '2');
  const doc = JSON.parse(fs.readFileSync(film)), only = get('--only', '').split(',').filter(Boolean);
  const shots = doc.shots.filter((s) => s.frames[0] >= 1200 && (!only.length || only.includes(s.id)));
  fs.mkdirSync(out, { recursive: true });
  fs.copyFileSync(film, path.join(out, 'film.json'));
  for (const shot of shots) {
    const n = shot.frames[1] - shot.frames[0], mid = Math.floor(n / 2);
    const samples = [...new Set([...Array.from({ length: 6 }, (_, i) => Math.round(i * (n - 1) / 5)), mid])];
    const dirs = ['a', 'b'].map((part) => path.join(out, 'parts', shot.id, part));
    dirs.forEach((dir) => fs.mkdirSync(dir, { recursive: true }));
    const ranges = [[0, mid + 1], [mid, n]];
    console.log(`${new Date().toISOString()} CAPTURE ${shot.id} ${ranges.map((r) => r.join(':')).join(' + ')}`);
    // Wait for both owned children even if one fails; never leave a capture behind.
    const results = await Promise.allSettled(dirs.map((dir, i) => capture([
      '--build', build, '--shots', film, '--only', shot.id, '--size', size, '--dpr', dpr,
      '--offline-no-lock', '--codec', 'prores', '--out', dir, '--range', ranges[i].join(':'),
      '--png-frames', samples.filter((f) => f >= ranges[i][0] && f < ranges[i][1]).join(','),
      '--settle-timeout', '120', '--strict-setup',
    ], path.join(dir, 'capture.log'))));
    for (const r of results) if (r.status === 'rejected') throw r.reason;
    const sides = dirs.map((dir) => JSON.parse(fs.readFileSync(path.join(dir, shot.id + '.json'))));
    for (const s of sides) if (s.status !== 'done' || s.errors.length || s.clockErrors.length || !s.settle.settled) throw new Error(`Unclean capture ${shot.id}: ${JSON.stringify(s)}`);
    const overlaps = dirs.map((dir) => hash(path.join(dir, `${shot.id}.${pad(mid)}.png`)));
    const file = path.join(out, shot.id + '.mov');
    let source = sides[0], sampleDirs = dirs;
    const split = { ranges, overlapFrame: mid, sha256: overlaps[0], parts: dirs.map((dir) => path.relative(out, dir)) };
    if (overlaps[0] !== overlaps[1]) {
      // Async avatar LOD can differ despite the fixed simulation clock. Never splice it.
      console.log(`OVERLAP_MISMATCH ${shot.id}: ${overlaps.join(' != ')}; recapture one continuous take`);
      const dir = path.join(out, 'parts', shot.id, 'continuous'); fs.mkdirSync(dir, { recursive: true });
      await capture(['--build', build, '--shots', film, '--only', shot.id, '--size', size, '--dpr', dpr,
        '--offline-no-lock', '--codec', 'prores', '--out', dir, '--range', `0:${n}`,
        '--png-frames', samples.join(','), '--settle-timeout', '120', '--strict-setup'], path.join(dir, 'capture.log'));
      source = JSON.parse(fs.readFileSync(path.join(dir, shot.id + '.json')));
      if (source.status !== 'done' || source.errors.length || source.clockErrors.length || !source.settle.settled) throw new Error(`Unclean continuous capture: ${shot.id}`);
      fs.copyFileSync(path.join(dir, source.file), file); sampleDirs = [dir, dir];
      split.fallback = 'one continuous capture; no range splice'; split.overlapHashes = overlaps;
    } else {
      const trimmed = path.join(dirs[0], 'trimmed.mov');
      encode(['-i', path.join(dirs[0], sides[0].file), '-map', '0:v:0', '-frames:v', String(mid), '-c:v', 'copy', '-an', trimmed]);
      const list = path.join(out, 'parts', shot.id, 'concat.txt');
      const quote = (file) => "file '" + file.replaceAll("'", "'\\''") + "'";
      fs.writeFileSync(list, [trimmed, path.join(dirs[1], sides[1].file)].map(quote).join('\n') + '\n');
      encode(['-f', 'concat', '-safe', '0', '-i', list, '-map', '0:v:0', '-c:v', 'copy', '-an', file]);
      source = { ...sides[0], activity: sides[1].activity, light: { ...sides[0].light, nightEnd: sides[1].light?.nightEnd } };
    }
    const verification = assertVideo(probeVideo(file), { frames: n, fps: 60, size: sides[0].size });
    for (const f of samples) fs.copyFileSync(path.join(sampleDirs[f < mid ? 0 : 1], `${shot.id}.${pad(f)}.png`), path.join(out, `${shot.id}.${pad(f)}.png`));
    const side = { ...source, file: path.basename(file), frames: n, recorded: n, replayFrames: n, windows: [[0, n]], bytes: fs.statSync(file).size,
      finished: new Date().toISOString(), split, verification };
    fs.writeFileSync(path.join(out, shot.id + '.json'), JSON.stringify(side, null, 2) + '\n');
    console.log(`VERIFIED ${shot.id}: ${n} frames; ${split.fallback || `overlap ${mid} identical ${overlaps[0]}`}`);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main().catch((e) => { console.error(e.stack); process.exitCode = 1; });
