#!/usr/bin/env node
// Frame-exact picture assembly. Lettering comes from local HTML/canvas PNGs.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { validateFilm, loadShots } from './shots.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const COLOR = ['-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709', '-color_range', 'tv'];
const hex = (c) => '0x' + String(c).replace('#', '');

export function buildCompose(doc, clips, { aspect = '3x4', size = null, school = null, placeholder = null, cityOnly = false, audio = null, endcard = null, endcardLayers = [], captions = {}, tailImages = {} } = {}) {
  const valid = validateFilm(doc);
  if (!valid.ok) throw new Error(valid.errors.join('; '));
  const f = doc.film, rise = f.beats.riseFrame, P = f.panels[aspect];
  if (!P || P.layout !== 'bands') throw new Error('This film requires stacked horizontal bands');
  const substitute = !!school || !!placeholder || doc.shots.some((s) => s.frames[0] < rise && !clips[s.id]);
  const shots = doc.shots.filter((s) => !cityOnly && !substitute || s.frames[0] >= rise);
  const first = clips[shots.find((s) => s.layout === 'full').id];
  if (!first) throw new Error('Missing full-frame city clip');
  const [W, H] = size || first.size, fps = first.fps, [mw, mh] = f.aspects[aspect].split('x').map(Number), k = W / mw;
  if (![W, H].every((n) => Number.isInteger(n) && n > 0) || fps !== f.fps || W > mw || Math.abs(H - mh * k) > 1 || W % 2 || H % 2) throw new Error('Clips must match film aspect and 60 fps; no implicit enlargement');
  const ph = Math.round(P.panel[1] * k), positions = [0, Math.round((H - ph) / 2), H - ph];
  const gutters = positions.slice(1).map((p, i) => p - positions[i] - ph);
  const inputs = [], chains = [], idx = new Map(), segs = [];
  const add = (args) => { inputs.push(args); return inputs.length - 1; };
  for (const s of shots) {
    const c = clips[s.id];
    if (!c) throw new Error(`Missing clip ${s.id}`);
    if (c.fps !== fps || c.size[0] < W || c.size[1] < (s.layout === 'full' ? H : ph)) throw new Error(`Clip size/fps mismatch: ${s.id}`);
    if (c.frames != null && c.frames !== s.frames[1] - s.frames[0]) throw new Error(`Incomplete clip ${s.id}: ${c.frames} frames`);
    idx.set(s.id, add(['-threads', '2', '-i', c.file]));
  }
  const norm = (input, label, n, w = W, h = H) => chains.push(`[${input}:v]fps=${fps},scale=${w}:${h}:flags=lanczos,setsar=1,format=rgb24,trim=end_frame=${n},setpts=PTS-STARTPTS[${label}]`);
  if (!cityOnly && substitute) {
    if (school) norm(add(['-threads', '2', '-i', school]), 'school', rise);
    else if (placeholder) norm(add(['-loop', '1', '-framerate', String(fps), '-i', placeholder]), 'school', rise);
    else chains.push(`color=c=${hex(P.color)}:s=${W}x${H}:r=${fps},format=rgb24,trim=end_frame=${rise},setpts=PTS-STARTPTS[school]`);
    segs.push('school');
  }
  const fulls = shots.filter((s) => s.layout === 'full');
  const timeline = [...fulls.map((s) => ({ at: s.frames[0], shot: s })), ...[...valid.groups].filter(([, list]) => shots.includes(list[0])).map(([group, list]) => ({ at: list[0].frames[0], group, list: list.slice().sort((a, b) => a.layout.panel - b.layout.panel) }))].sort((a, b) => a.at - b.at);
  const A = f.panelAnim;
  let previousTail = null, total = !cityOnly && substitute ? rise : 0;
  timeline.forEach((item, n) => {
    const s = item.shot || item.list[0], frames = s.frames[1] - s.frames[0], last = n === timeline.length - 1;
    let cur;
    if (item.shot) {
      cur = `full${n}`; norm(idx.get(s.id), cur, frames);
      if (previousTail) {
        // The actual outgoing triptych dissolves over the incoming city for 24 frames.
        chains.push(`[${previousTail}]format=rgba,fade=t=out:start_frame=0:nb_frames=${A.mergeFrames}:alpha=1[merge${n}]`);
        chains.push(`[${cur}][merge${n}]overlay=0:0:format=rgb:eof_action=repeat:shortest=0[merged${n}]`); cur = `merged${n}`;
      }
      if (last && endcardLayers.length) {
        const timing = f.endCard || { staggerFrames: 9, fadeFrames: 18, risePixelsAtMaster: 24 };
        endcardLayers.forEach((file, i) => {
          const ec = add(['-loop', '1', '-framerate', String(fps), '-i', file]);
          const start = f.beats.endCardFrame - s.frames[0] + Math.max(0, i - 1) * timing.staggerFrames;
          const progress = `min(1,max(0,(n-1-${start})/${timing.fadeFrames}))`;
          chains.push(`[${ec}:v]scale=${W}:${H}:flags=lanczos,format=rgba,trim=end_frame=${frames},fade=t=in:start_frame=${start}:nb_frames=${timing.fadeFrames}:alpha=1[layer${n}_${i}]`);
          const y = i === 0 ? '0' : `${timing.risePixelsAtMaster * k}*pow(1-${progress},3)`;
          chains.push(`[${cur}][layer${n}_${i}]overlay=x=0:y='${y}':eval=frame:format=rgb:eof_action=repeat:shortest=0[layered${n}_${i}]`);
          cur = `layered${n}_${i}`;
        });
      } else if (last && endcard) {
        const ec = add(['-loop', '1', '-framerate', String(fps), '-i', endcard]);
        const start = f.beats.endCardFrame - s.frames[0];
        chains.push(`[${ec}:v]scale=${W}:${H}:flags=lanczos,format=rgba,trim=end_frame=${frames},fade=t=in:start_frame=${start}:nb_frames=18:alpha=1[card${n}]`);
        chains.push(`[${cur}][card${n}]overlay=0:0:format=rgb:eof_action=repeat:shortest=0[carded${n}]`); cur = `carded${n}`;
      }
    } else {
      cur = `bg${n}`;
      if (previousTail) chains.push(`[${previousTail}]null[${cur}]`);
      else chains.push(`color=c=${hex(P.color)}:s=${W}x${H}:r=${fps},format=rgb24,trim=end_frame=${frames}[${cur}]`);
      for (let p = 0; p < 2; p++) {
        const next = `gutter${n}_${p}`;
        chains.push(`[${cur}]drawbox=x=0:y=${positions[p] + ph}:w=${W}:h=${gutters[p]}:color=${hex(P.color)}:t=fill[${next}]`); cur = next;
      }
      item.list.forEach((panel, p) => {
        let pan = `panel${n}_${p}`; norm(idx.get(panel.id), pan, frames, W, ph);
        if (captions[panel.id]) {
          const c = add(['-loop', '1', '-framerate', String(fps), '-i', captions[panel.id]]);
          chains.push(`[${c}:v]scale=${W}:${ph}:flags=lanczos,format=rgba,trim=end_frame=${frames}[caption${n}_${p}]`);
          chains.push(`[${pan}][caption${n}_${p}]overlay=0:0:format=rgb:eof_action=repeat:shortest=0[captioned${n}_${p}]`); pan = `captioned${n}_${p}`;
        }
        // overlay's n starts at 1. Starts must be exactly frames 0, 6, 12.
        const start = p * A.stagger, progress = `min(1,max(0,(n-1-${start})/${A.slideFrames}))`;
        const off = `${W}*pow(1-${progress},3)`, next = `slide${n}_${p}`;
        chains.push(`[${cur}][${pan}]overlay=x='${off}':y=${positions[p]}:eval=frame:format=rgb:eof_action=repeat:shortest=0[${next}]`); cur = next;
      });
    }
    chains.push(`[${cur}]trim=end_frame=${frames},setpts=PTS-STARTPTS[segment${n}]`);
    if (!last) {
      const next = timeline[n + 1], nextShot = next.shot || next.list[0], nextFrames = nextShot.frames[1] - nextShot.frames[0];
      const tail = tailImages[item.shot?.id || item.group];
      if (next.shot && !item.group) {
        previousTail = null; segs.push(`segment${n}`);
      } else if (tail) {
        // A separate still avoids buffering entire preceding 4K clips across split branches.
        norm(add(['-loop', '1', '-framerate', String(fps), '-i', tail]), `tail${n}`, nextFrames);
        previousTail = `tail${n}`; segs.push(`segment${n}`);
      } else {
        chains.push(`[segment${n}]split=2[out${n}][hold${n}]`);
        chains.push(`[hold${n}]trim=start_frame=${frames - 1}:end_frame=${frames},setpts=PTS-STARTPTS,tpad=stop_mode=clone:stop=${nextFrames - 1},trim=end_frame=${nextFrames}[tail${n}]`);
        previousTail = `tail${n}`; segs.push(`out${n}`);
      }
    } else segs.push(`segment${n}`);
    total += frames;
  });
  chains.push(`${segs.map((s) => `[${s}]`).join('')}concat=n=${segs.length}:v=1:a=0,scale=iw:ih:flags=accurate_rnd+full_chroma_int:in_range=pc:out_range=tv:out_color_matrix=bt709,format=yuv422p10le[film]`);
  const audioIdx = audio ? add(['-i', audio]) : -1;
  const expected = f.frames - (cityOnly ? rise : 0);
  if (total !== expected) throw new Error(`Timeline ${total} != ${expected}`);
  return { inputs, filter: chains.join(';'), frames: total, expectFrames: expected, fps, size: [W, H], panel: [W, ph], gutter: gutters, audioIdx, seconds: total / fps, cityOnly, school: school || (substitute ? 'placeholder' : 'shots') };
}

export function prepareTailImages(doc, clips, { size, aspect = '3x4', out, captions = {}, bin = process.env.FFMPEG_PATH || 'ffmpeg' }) {
  fs.mkdirSync(out, { recursive: true });
  const [W, H] = size, f = doc.film, P = f.panels[aspect], ph = Math.round(P.panel[1] * W / Number(f.aspects[aspect].split('x')[0]));
  const positions = [0, Math.round((H - ph) / 2), H - ph], groups = new Map(), tails = {};
  for (const s of doc.shots.filter((s) => clips[s.id])) {
    const key = s.layout === 'full' ? s.id : s.layout.group;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(s);
  }
  const ordered = [...groups].sort((a, b) => a[1][0].frames[0] - b[1][0].frames[0]);
  const run = (args) => {
    const r = spawnSync(bin, ['-hide_banner', '-loglevel', 'error', '-y', ...args], { stdio: 'inherit', timeout: 180000 });
    if (r.status !== 0) throw new Error(`Transition still: ${r.error?.message || r.status}`);
  };
  for (let i = 0; i < ordered.length - 1; i++) {
    const [key, list] = ordered[i], next = ordered[i + 1][1][0];
    if (list[0].layout === 'full' && next.layout === 'full') continue;
    const files = list.slice().sort((a, b) => (a.layout.panel || 0) - (b.layout.panel || 0)).map((s) => {
      const file = path.join(out, s.id + '.png'), last = s.frames[1] - s.frames[0] - 1;
      run(['-threads', '2', '-i', clips[s.id].file, '-filter_threads', '2', '-vf', `select='eq(n,${last})',scale=${W}:${s.layout === 'full' ? H : ph}:flags=lanczos,setsar=1,format=rgb24`, '-frames:v', '1', '-threads', '2', file]);
      return { file, id: s.id };
    });
    if (list[0].layout === 'full') { tails[key] = files[0].file; continue; }
    const inputs = ['-f', 'lavfi', '-i', `color=c=${hex(P.color)}:s=${W}x${H}:r=${f.fps}`], filters = ['[0:v]format=rgb24[bg]'];
    let cur = 'bg', index = 1;
    files.forEach(({ file, id }, p) => {
      const input = index++; inputs.push('-i', file); let panel = `p${p}`;
      filters.push(`[${input}:v]format=rgb24[${panel}]`);
      if (captions[id]) {
        const cap = index++; inputs.push('-i', captions[id]);
        filters.push(`[${cap}:v]scale=${W}:${ph}:flags=lanczos,format=rgba[c${p}]`);
        filters.push(`[${panel}][c${p}]overlay=0:0:format=rgb[cp${p}]`); panel = `cp${p}`;
      }
      filters.push(`[${cur}][${panel}]overlay=0:${positions[p]}:format=rgb[b${p}]`); cur = `b${p}`;
    });
    tails[key] = path.join(out, key + '.png');
    run([...inputs, '-filter_complex_threads', '2', '-filter_complex', filters.join(';'), '-map', `[${cur}]`, '-frames:v', '1', '-threads', '2', tails[key]]);
  }
  return tails;
}

export function masterArgs(plan, out, { draft = false, directH264 = false } = {}) {
  return ['-hide_banner', '-loglevel', 'error', '-y', ...plan.inputs.flat(), '-filter_complex_threads', '2', '-filter_complex', plan.filter, '-map', '[film]',
    ...(plan.audioIdx >= 0 ? ['-map', `${plan.audioIdx}:a:0`, '-af', `apad,atrim=duration=${plan.seconds}`, '-c:a', draft || directH264 ? 'aac' : 'pcm_s24le'] : ['-an']),
    '-frames:v', String(plan.frames), '-r', String(plan.fps), '-threads', '4',
    ...(draft || directH264 ? ['-c:v', 'libx264', '-preset', draft ? 'fast' : 'slow', '-crf', draft ? '16' : '14', '-profile:v', 'high', '-pix_fmt', 'yuv420p', '-movflags', '+faststart'] : ['-c:v', 'prores_ks', '-profile:v', '3', '-vendor', 'apl0', '-pix_fmt', 'yuv422p10le']), ...COLOR, out];
}

export function deliveryArgs(master, out, { width, height, srcWidth, fps, hasAudio, crf = 14 }) {
  return ['-hide_banner', '-loglevel', 'error', '-y', '-threads', '2', '-i', master, '-filter_threads', '2', '-vf', `scale=${width}:${height}:flags=lanczos+accurate_rnd+full_chroma_int,format=yuv420p`, '-r', String(fps), '-threads', '4', '-c:v', 'libx264', '-preset', 'slow', '-profile:v', 'high', '-crf', String(crf), '-pix_fmt', 'yuv420p', ...COLOR, '-movflags', '+faststart', ...(hasAudio ? ['-c:a', 'aac', '-b:a', '320k'] : ['-an']), out];
}

export function readClips(dir, doc) {
  const clips = {};
  for (const s of doc.shots) {
    const side = path.join(dir, `${s.id}.json`);
    if (!fs.existsSync(side)) continue;
    const j = JSON.parse(fs.readFileSync(side, 'utf8'));
    if (['done', 'degraded'].includes(j.status)) clips[s.id] = { file: path.join(dir, j.file), size: j.size, fps: j.fps, frames: j.recorded, status: j.status };
  }
  return clips;
}

export function probeVideo(file, { bin = process.env.FFPROBE_PATH || 'ffprobe' } = {}) {
  const r = spawnSync(bin, ['-v', 'error', '-threads', '2', '-count_frames', '-select_streams', 'v:0', '-show_entries', 'stream=width,height,r_frame_rate,nb_read_frames,duration', '-of', 'json', file], { encoding: 'utf8', timeout: 600000 });
  if (r.status !== 0) throw new Error(`ffprobe ${file}: ${r.error?.message || r.stderr}`);
  return JSON.parse(r.stdout).streams[0];
}
export function assertVideo(probe, { frames, fps, size }) {
  if (Number(probe.nb_read_frames) !== frames || probe.r_frame_rate !== `${fps}/1` || probe.width !== size[0] || probe.height !== size[1] || Math.abs(Number(probe.duration) - frames / fps) > .00001) throw new Error(`Output contract failed: ${JSON.stringify(probe)}`);
  return probe;
}

export async function main(argv = process.argv.slice(2)) {
  const get = (k, d = null) => argv.includes(k) ? argv[argv.indexOf(k) + 1] : d;
  const inDir = get('--in'), outDir = get('--out'), filmFile = path.resolve(get('--film', path.join(HERE, 'film_tri_an_30s.json')));
  if (!inDir || !outDir) throw new Error('Required: --in clips --out outputs');
  const doc = loadShots(filmFile), clips = readClips(inDir, doc), cityOnly = argv.includes('--city-only'), draft = argv.includes('--draft');
  const directH264 = argv.includes('--direct-h264');
  const full = doc.shots.find((s) => s.layout === 'full' && s.frames[0] >= doc.film.beats.riseFrame);
  if (get('--rise')) {
    const file = path.resolve(get('--rise')), probe = probeVideo(file), size = [probe.width, probe.height];
    assertVideo(probe, { frames: full.frames[1] - full.frames[0], fps: doc.film.fps, size });
    clips[full.id] = { file, size, fps: doc.film.fps, frames: Number(probe.nb_read_frames), status: 'done' };
  }
  if (!clips[full.id]) throw new Error('Missing city full-frame sidecar');
  const size = get('--size') ? get('--size').split('x').map(Number) : clips[full.id].size;
  const school = get('--school');
  if (school && !argv.includes('--dry-run')) {
    const p = probeVideo(school);
    if (Number(p.nb_read_frames) !== doc.film.beats.riseFrame || p.r_frame_rate !== '60/1' || Math.abs(p.width / p.height - .75) > .001) throw new Error('School must be 1200 frames, 60 fps, portrait 3:4');
    if (p.width < size[0]) throw new Error('School draft cannot be enlarged into a master');
  }
  fs.mkdirSync(outDir, { recursive: true });
  let overlays = { endcard: get('--endcard'), placeholder: get('--placeholder'), captions: {} };
  const overlayDir = get('--overlay-dir');
  if (overlayDir) {
    if (argv.includes('--captions')) throw new Error('--overlay-dir reuses the approved caption-free film');
    overlays = { endcard: path.join(overlayDir, 'endcard.png'), placeholder: path.join(overlayDir, 'placeholder.png'), captions: {},
      endcardLayers: ['endcard_wash', ...Array.from({ length: 5 }, (_, i) => `endcard_line${i}`)].map((id) => path.join(overlayDir, id + '.png')) };
    for (const file of [overlays.endcard, overlays.placeholder, ...overlays.endcardLayers]) if (!fs.existsSync(file)) throw new Error(`Missing approved overlay: ${file}`);
  }
  if (!overlayDir && !argv.includes('--dry-run') && (!overlays.endcard || !overlays.placeholder || argv.includes('--captions'))) {
    const { renderOverlays } = await import('./overlays.mjs');
    const made = await renderOverlays({ build: get('--build', 'E/dist'), out: path.join(outDir, 'overlays', size.join('x')), width: size[0], height: size[1], panelHeight: Math.round(size[1] * 936 / 2880), captions: argv.includes('--captions') });
    overlays = { ...made, endcard: overlays.endcard || made.endcard, endcardLayers: overlays.endcard ? [] : made.endcardLayers, placeholder: overlays.placeholder || made.placeholder };
  }
  const tailImages = argv.includes('--dry-run') ? {} : prepareTailImages(doc, clips, { size, aspect: get('--aspect', '3x4'), out: path.join(outDir, 'tails', size.join('x')), captions: overlays.captions });
  const plan = buildCompose(doc, clips, { aspect: get('--aspect', '3x4'), size, school, cityOnly, audio: get('--audio'), ...overlays, tailImages });
  const name = get('--name', `${path.basename(filmFile, '.json')}_3x4`), master = path.join(outDir, name + (draft ? '.mp4' : directH264 ? `_master_${size.join('x')}.mp4` : '_master.mov'));
  const jobs = [[master, masterArgs(plan, master, { draft, directH264 }), plan.size]];
  if (!draft && !argv.includes('--no-delivery')) {
    for (const sz of [...(directH264 ? [] : [plan.size]), ...(plan.size[0] > 1080 ? [[1080, 1440]] : [])]) {
      const file = path.join(outDir, `${name}_${sz.join('x')}.mp4`);
      jobs.push([file, deliveryArgs(master, file, { width: sz[0], height: sz[1], srcWidth: size[0], fps: plan.fps, hasAudio: plan.audioIdx >= 0, crf: sz[0] < size[0] ? 16 : 14 }), sz]);
    }
  }
  const bin = process.env.FFMPEG_PATH || 'ffmpeg', verification = [];
  for (const [file, args, outputSize] of jobs) {
    if (argv.includes('--dry-run')) { console.log(JSON.stringify({ bin, args })); continue; }
    const r = spawnSync(bin, args, { stdio: ['ignore', 'inherit', 'inherit'], timeout: 3600000 });
    if (r.status !== 0) throw new Error(`ffmpeg failed: ${r.error?.message || r.status}`);
    verification.push({ file, ...assertVideo(probeVideo(file), { ...plan, size: outputSize }) });
    console.log(`VERIFIED ${file}: ${plan.frames} frames, ${plan.seconds.toFixed(3)} s`);
  }
  if (!argv.includes('--dry-run')) fs.writeFileSync(path.join(outDir, name + '.compose.json'), JSON.stringify({ size, fps: plan.fps, frames: plan.frames, panel: plan.panel, gutters: plan.gutter, school: plan.school, captions: !!argv.includes('--captions'), verification }, null, 2) + '\n');
  return 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main().then((code) => { process.exitCode = code; }).catch((e) => { console.error(e.stack); process.exitCode = 1; });
