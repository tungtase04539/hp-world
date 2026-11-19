import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';

const args = process.argv.slice(2), arg = (k, d) => args.includes(k) ? args[args.indexOf(k) + 1] : d;
const shared = '/Users/macstudio/hp-world-work/jobs-out/PROMO_SHARED';
const base = path.resolve(arg('--base', shared + '/film_v3e_master_2160x2880.mp4'));
const shot = path.resolve(arg('--shot', 'E/native/f05_tang_hoa.mp4'));
const out = path.resolve(arg('--out', 'E/owner/final')), name = 'film_v3g';
fs.mkdirSync(out, {recursive: true});
const run = (bin, a) => execFileSync(shared + '/bin/' + bin, a, {timeout: 1800000, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024});
const ff = a => run('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-threads', '4', ...a]);
const probe = f => JSON.parse(run('ffprobe', ['-v', 'error', '-show_streams', '-show_data_hash', 'sha256', '-of', 'json', f]));
const packets = f => JSON.parse(run('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_packets', '-show_data_hash', 'sha256', '-show_entries', 'packet=pts_time,flags,data_hash', '-of', 'json', f])).packets.sort((a, b) => +a.pts_time - +b.pts_time);
const check = (f, frames) => {
  const data = probe(f), v = data.streams.find(s => s.codec_type === 'video');
  if (v.width !== 2160 || v.height !== 2880 || v.r_frame_rate !== '60/1' || +v.nb_frames !== frames) throw Error('Invalid native source: ' + f);
  return data;
};
const baseInfo = check(base, 3060), shotInfo = check(shot, 150);
if (baseInfo.streams.find(s => s.codec_type === 'video').extradata_hash !== shotInfo.streams.find(s => s.codec_type === 'video').extradata_hash) throw Error('Native H.264 parameter sets differ; cannot concatenate without conversion');
const oldPackets = packets(base);
for (const frame of [750, 900]) if (!oldPackets[frame].flags.includes('K') || Math.abs(+oldPackets[frame].pts_time - frame / 60) > 1e-6) throw Error('Replacement boundary is not a keyframe: ' + frame);
const prefix = path.join(out, 'base-before-f05.mp4'), suffix = path.join(out, 'base-after-f05.mp4');
ff(['-i', base, '-map', '0:v:0', '-frames:v', '750', '-c:v', 'copy', '-an', prefix]);
ff(['-ss', '15', '-i', base, '-map', '0:v:0', '-frames:v', '2160', '-c:v', 'copy', '-an', suffix]);
check(prefix, 750); check(suffix, 2160);
const list = path.join(out, 'flower-concat.txt');
fs.writeFileSync(list, [prefix, shot, suffix].map(p => `file '${p.replaceAll("'", "'\\''")}'`).join('\n') + '\n');
const master = path.join(out, name + '_master_2160x2880.mp4');
// Matching SPS/PPS allow direct packets; auto_convert would insert another copy
// at segment starts, changing otherwise preserved IDR packet hashes.
ff(['-f', 'concat', '-safe', '0', '-auto_convert', '0', '-i', list, '-map', '0:v:0', '-c:v', 'copy', '-an', '-movflags', '+faststart', master]);
check(master, 3060);
const newPackets = packets(master), shotPackets = packets(shot);
if (newPackets.length !== 3060) throw Error('Packet count changed');
for (let i = 0; i < 3060; i++) {
  const source = i >= 750 && i < 900 ? shotPackets[i - 750] : oldPackets[i];
  if (newPackets[i].data_hash !== source.data_hash || Math.abs(+newPackets[i].pts_time - i / 60) > 1e-6) throw Error('Packet/timestamp changed at ' + i);
}
console.log('FLOWERFILM_COPY 2910 unchanged packets; 150 new packets; PTS=i/60');
const audio = shared + '/audio/mix_female_v2.wav', products = [master];
const female = path.join(out, name + '_master_2160x2880_female.mp4');
ff(['-i', master, '-i', audio, '-map', '0:v:0', '-map', '1:a:0', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '256k', '-t', '51', '-movflags', '+faststart', female]); products.push(female);
const colour = ['-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709', '-color_range', 'tv'];
for (const [suffix, size, quality, rate] of [['_1080x1440_female.mp4', '1080:1440', ['-crf', '16'], '256k'], ['_web_810x1080.mp4', '810:1080', ['-b:v', '1850k', '-maxrate', '2700k', '-bufsize', '5400k'], '128k']]) {
  const file = path.join(out, name + suffix);
  ff(['-i', master, '-i', audio, '-map', '0:v:0', '-map', '1:a:0', '-filter_threads', '2', '-vf', 'scale=' + size + ':flags=lanczos', '-c:v', 'libx264', '-threads', '4', '-preset', 'fast', ...quality, '-profile:v', 'high', '-pix_fmt', 'yuv420p', ...colour, '-c:a', 'aac', '-b:a', rate, '-t', '51', '-movflags', '+faststart', file]); products.push(file);
}
if (fs.statSync(products.at(-1)).size >= 14000000) throw Error('Web film exceeds 14 MB');
const frames = Array.from({length: 28}, (_, i) => Math.round(i * 3059 / 27));
const contact = path.join(out, name + '_contact.png'), jpg = path.join(out, name + '_contact.jpg'), poster = path.join(out, name + '_poster.jpg');
ff(['-i', master, '-filter_threads', '2', '-vf', `select='${frames.map(i => `eq(n,${i})`).join('+')}',scale=270:360:flags=lanczos,tile=4x7:padding=4:margin=4:color=0x24272b`, '-frames:v', '1', contact]);
ff(['-i', contact, '-frames:v', '1', '-q:v', '3', jpg]);
ff(['-ss', '13.6', '-i', master, '-filter_threads', '2', '-vf', 'scale=810:1080:flags=lanczos', '-frames:v', '1', '-q:v', '2', poster]);
const reports = products.map(file => {
  const data = probe(file), v = data.streams.find(s => s.codec_type === 'video');
  if (+v.nb_frames !== 3060 || v.r_frame_rate !== '60/1' || Math.abs(+v.duration - 51) > 1e-6) throw Error('Wrong delivery duration: ' + file);
  return {file, bytes: fs.statSync(file).size, ...data};
});
const meta = path.join(out, name + '.json');
fs.writeFileSync(meta, JSON.stringify({base, shot, audio, frames: 3060, fps: 60, unchangedPackets: 2910, replacedPackets: 150, timestampsExact: true, products: reports}, null, 2) + '\n');
if (args.includes('--publish')) for (const file of [...products, contact, jpg, poster, meta]) {
  const target = path.join(shared, path.basename(file)), temporary = target + '.FLOWERFILM.tmp';
  fs.copyFileSync(file, temporary); fs.renameSync(temporary, target);
}
console.log('FLOWERFILM_COMPOSE_DONE ' + master);
