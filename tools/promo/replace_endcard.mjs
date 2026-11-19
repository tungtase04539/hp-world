// Replace only the final wide/card; keep the earlier closed GOPs as encoded packets.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

const color = ['-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709', '-color_range', 'tv'];
const encoder = ['-threads', '4', '-c:v', 'libx264', '-preset', 'fast', '-crf', '10', '-profile:v', 'high', '-level:v', '5.2', '-pix_fmt', 'yuv420p', '-x264-params', 'repeat-headers=1', ...color];
const ffmpeg = process.env.FFMPEG_PATH || 'ffmpeg';
const ffprobe = process.env.FFPROBE_PATH || 'ffprobe';
function run(bin, args, timeout = 900000) {
  const r = spawnSync(bin, args, { encoding: 'utf8', timeout, maxBuffer: 16 * 1024 * 1024 });
  if (r.status !== 0) throw new Error(`${bin}: ${r.error?.message || r.stderr || r.status}`);
  return r.stdout;
}
function encode(args) { return run(ffmpeg, ['-hide_banner', '-loglevel', 'error', '-y', ...args]); }
export function concatManifest(parts) {
  // MPEG-TS may estimate duration from the last decoded packet, before the final B-frame PTS.
  return parts.map(({ file, frames }) => {
    if (!Number.isSafeInteger(frames) || frames <= 0) throw new Error('Invalid segment frame count');
    return `file '${file.replaceAll("'", "'\\''")}'\nduration ${frames / 60}`;
  }).join('\n') + '\n';
}
export function endcardFilter({ width = 2160, height = 2880 } = {}) {
  const chains = [`[0:v]setpts=PTS-STARTPTS,scale=${width}:${height}:flags=lanczos,setsar=1,format=rgb24[base]`];
  let prev = 'base';
  for (let i = 0; i < 6; i++) {
    const start = 60 + Math.max(0, i - 1) * 9;
    chains.push(`[${i + 1}:v]format=rgba,trim=end_frame=300,fade=t=in:start_frame=${start}:nb_frames=18:alpha=1[layer${i}]`);
    const y = i === 0 ? '0' : `${24 * width / 2160}*pow(1-min(1,max(0,(n-1-${start})/18)),3)`;
    chains.push(`[${prev}][layer${i}]overlay=x=0:y='${y}':eval=frame:format=rgb:eof_action=repeat:shortest=0[card${i}]`);
    prev = `card${i}`;
  }
  chains.push(`[${prev}]scale=${width}:${height}:in_range=pc:out_range=tv:out_color_matrix=bt709,format=yuv420p[film]`);
  return chains.join(';');
}
export function verify(file, frames = 3060, size = [2160, 2880]) {
  const probe = JSON.parse(run(ffprobe, ['-v', 'error', '-threads', '2', '-count_frames', '-show_streams', '-show_format', '-of', 'json', file]));
  const videos = probe.streams.filter(s => s.codec_type === 'video');
  const v = videos[0];
  if (videos.length !== 1 || v.width !== size[0] || v.height !== size[1] || Number(v.nb_read_frames) !== frames || v.r_frame_rate !== '60/1' || Math.abs(Number(v.duration) - frames / 60) > .00001 || Math.abs(Number(probe.format.duration) - frames / 60) > .00001) throw new Error(`Video contract: ${file}`);
  run(ffmpeg, ['-v', 'error', '-xerror', '-threads', '2', '-i', file, '-map', '0:v:0', '-f', 'null', '-']);
  return probe;
}
export function main(argv = process.argv.slice(2)) {
  const get = (key, fallback) => argv.includes(key) ? argv[argv.indexOf(key) + 1] : fallback;
  const out = path.resolve(get('--out', 'E/endcard')); fs.mkdirSync(out, { recursive: true });
  const mode = get('--mode', 'segment');
  if (mode === 'deliver') {
    const master = path.join(out, 'film_v3j_master_2160x2880.mp4');
    const audio = path.resolve(get('--audio'));
    const female = path.join(out, 'film_v3j_master_2160x2880_female.mp4');
    encode(['-i', master, '-i', audio, '-map', '0:v:0', '-map', '1:a:0', '-c:v', 'copy', '-af', 'apad', '-c:a', 'aac', '-b:a', '256k', '-t', '51', '-movflags', '+faststart', female]);
    const receipt = { audio, master: verify(female) };
    for (const [width, height, suffix, rate] of [[1080, 1440, '1080x1440_female', ['-crf', '16']], [810, 1080, 'web_810x1080', ['-b:v', '1850k', '-maxrate', '2700k', '-bufsize', '5400k']]]) {
      const file = path.join(out, `film_v3j_${suffix}.mp4`);
      encode(['-threads', '2', '-i', master, '-i', audio, '-map', '0:v:0', '-map', '1:a:0', '-filter_threads', '2', '-vf', `scale=${width}:${height}:flags=lanczos`, '-threads', '4', '-c:v', 'libx264', '-preset', 'fast', '-profile:v', 'high', ...rate, '-pix_fmt', 'yuv420p', ...color, '-af', 'apad', '-c:a', 'aac', '-b:a', width === 1080 ? '256k' : '128k', '-t', '51', '-movflags', '+faststart', file]);
      receipt[suffix] = verify(file, 3060, [width, height]);
      if (width === 810 && fs.statSync(file).size >= 14000000) throw new Error('Web delivery exceeds 14 MB');
    }
    encode(['-threads', '2', '-ss', '50', '-i', master, '-filter_threads', '2', '-vf', 'scale=810:1080:flags=lanczos', '-frames:v', '1', '-threads', '2', '-q:v', '2', path.join(out, 'film_v3j_poster.jpg')]);
    const frames = Array.from({ length: 20 }, (_, i) => Math.round(i * 3059 / 19));
    encode(['-threads', '2', '-i', master, '-filter_threads', '2', '-vf', `select='${frames.map(n => `eq(n,${n})`).join('+')}',scale=270:360:flags=lanczos,tile=4x5:padding=4:margin=4:color=0x101630`, '-frames:v', '1', '-threads', '2', '-q:v', '2', path.join(out, 'film_v3j_contact.jpg')]);
    fs.writeFileSync(path.join(out, 'delivery.json'), JSON.stringify(receipt, null, 2) + '\n');
    return;
  }
  if (mode === 'segment') {
    const overlays = path.resolve(get('--overlays', 'E/overlays'));
    const inputs = ['-threads', '2', '-i', path.resolve(get('--wide', 'E/wide/f10_ket.mov'))];
    for (const name of ['endcard_wash', ...Array.from({ length: 5 }, (_, i) => `endcard_line${i}`)]) inputs.push('-loop', '1', '-framerate', '60', '-i', path.join(overlays, name + '.png'));
    const file = path.join(out, 'endcard_300.mp4');
    encode([...inputs, '-filter_complex_threads', '2', '-filter_complex', endcardFilter(), '-map', '[film]', '-frames:v', '300', '-r', '60', ...encoder, '-an', '-movflags', '+faststart', file]);
    fs.writeFileSync(path.join(out, 'segment_probe.json'), JSON.stringify(verify(file, 300), null, 2) + '\n');
    return;
  }
  if (mode !== 'assemble') throw new Error('Expected --mode segment, assemble or deliver');
  const source = path.resolve(get('--source'));
  const frames = JSON.parse(run(ffprobe, ['-v', 'error', '-threads', '2', '-skip_frame', 'nokey', '-select_streams', 'v:0', '-show_frames', '-show_entries', 'frame=best_effort_timestamp_time', '-of', 'json', source])).frames;
  const cut = Math.max(...frames.map(f => Math.round(Number(f.best_effort_timestamp_time) * 60)).filter(n => n <= 2760));
  if (!Number.isInteger(cut) || cut < 0) throw new Error('No earlier IDR');
  const prefix = path.join(out, 'prefix.ts');
  encode(['-threads', '2', '-i', source, '-map', '0:v:0', '-frames:v', String(cut), '-c:v', 'copy', '-bsf:v', 'h264_mp4toannexb', '-an', prefix]);
  const parts = [{ file: prefix, frames: cut }];
  if (cut < 2760) {
    const bridge = path.join(out, 'bridge.ts');
    encode(['-threads', '2', '-ss', String(cut / 60), '-i', source, '-map', '0:v:0', '-frames:v', String(2760 - cut), '-filter_threads', '2', '-vf', 'setsar=1', '-r', '60', ...encoder, '-an', bridge]);
    parts.push({ file: bridge, frames: 2760 - cut });
  }
  const end = path.join(out, 'endcard.ts');
  encode(['-i', path.join(out, 'endcard_300.mp4'), '-map', '0:v:0', '-c:v', 'copy', '-bsf:v', 'h264_mp4toannexb', '-an', end]);
  parts.push({ file: end, frames: 300 });
  const list = path.join(out, 'concat.txt');
  fs.writeFileSync(list, concatManifest(parts));
  const master = path.join(out, 'film_v3j_master_2160x2880.mp4');
  encode(['-f', 'concat', '-safe', '0', '-i', list, '-map', '0:v:0', '-c:v', 'copy', '-an', '-video_track_timescale', '15360', '-movflags', '+faststart', master]);
  const verification = verify(master);
  fs.writeFileSync(path.join(out, 'assembly.json'), JSON.stringify({ source, copiedFrames: [0, cut - 1], reencodedFrames: cut < 2760 ? [cut, 2759] : [], replacedFrames: [2760, 3059], crf: 10, transport: 'Annex B parameter sets at every segment boundary', verification }, null, 2) + '\n');
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
