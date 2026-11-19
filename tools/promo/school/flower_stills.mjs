import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';

const [input = 'E/native', output = 'E/owner/v3', before = 'E/before'] = process.argv.slice(2);
const shared = '/Users/macstudio/hp-world-work/jobs-out/PROMO_SHARED', out = path.resolve(output);
fs.mkdirSync(out, {recursive: true});
const frames = Array.from({length: 15}, (_, i) => 48 + i * 7);
function sheet(files, name, tile) {
  const list = path.join(out, name + '.txt');
  fs.writeFileSync(list, files.map(f => `file '${path.resolve(f).replaceAll("'", "'\\''")}'`).join('\n') + '\n');
  execFileSync(shared + '/bin/ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-threads', '2', '-f', 'concat', '-safe', '0', '-i', list, '-filter_threads', '2', '-vf', 'crop=1500:1500:350:700,scale=500:500:flags=lanczos,tile=' + tile, '-frames:v', '1', '-q:v', '2', path.join(out, name + '.jpg')], {timeout: 120000});
}
sheet(frames.map(i => path.join(input, `f05_tang_hoa.${String(i).padStart(5, '0')}.png`)), 'f05_release_strip', '5x3');
// Video stills are RGB; browser PNGs are RGBA. A format change flushes tile's
// partly filled sheet, so normalize the three old frames before concatenation.
execFileSync(shared + '/bin/ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-threads', '2', '-i', path.join(before, 'f05-%02d.png'), '-frames:v', '3', '-pix_fmt', 'rgba', path.join(out, 'before-rgba-%02d.png')], {timeout: 120000});
sheet([1, 2, 3].map(i => path.join(out, `before-rgba-${String(i).padStart(2, '0')}.png`)).concat([67, 74, 81].map(i => path.join(input, `f05_tang_hoa.${String(i).padStart(5, '0')}.png`))), 'f05_release_before_after', '3x2');
const side = JSON.parse(fs.readFileSync(path.join(input, 'f05_tang_hoa.json')));
const meta = {tier: side.tier, gpu: side.gpu, canvas: side.canvas, quality: side.quality, build: side.build, frames: frames.map(i => i + 750), comparison: {columns: [817, 824, 831], rows: ['v3e', side.version]}, crop: [350, 700, 1500, 1500]};
for (const name of ['f05_release_strip', 'f05_release_before_after']) {
  fs.writeFileSync(path.join(out, name + '.json'), JSON.stringify(meta, null, 2) + '\n');
  for (const ext of ['jpg', 'json']) fs.copyFileSync(path.join(out, name + '.' + ext), path.join(shared, 'stills_E', name + '.' + ext));
}
const line = new Date().toLocaleString('sv-SE', {timeZone: 'Asia/Ho_Chi_Minh'}) + ' +07 | FLOWER CLOSEUPS READY ' + side.version + ': stills_E/f05_release_strip.jpg + f05_release_before_after.jpg, before master publication\n';
fs.appendFileSync('E/PROGRESS.txt', line); fs.appendFileSync(shared + '/FLOWER_NOTE.txt', line); console.log(line);
