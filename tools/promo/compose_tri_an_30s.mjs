#!/usr/bin/env node
// tools/promo/compose_tri_an_30s.mjs — GHÉP phim 30 giây "Tri ân 20/11" từ các cảnh capture.mjs đã quay (PROMO1). Chỉ ffmpeg (CPU),
// không trình duyệt. Trục phim, khung chia (3 dải), khe chàm, chuyển động ô lấy từ film_tri_an_30s.json — không số nào viết cứng ở đây.
//   node tools/promo/compose_tri_an_30s.mjs --in <thư mục cảnh đã quay> --out <thư mục> [--aspect 3x4|16x9]
//        [--film tools/promo/film_tri_an_30s.json] [--audio <bản phối .wav/.m4a>] [--endcard <PNG nền trong suốt, đúng cỡ khung>]
//        [--captions <thư mục PNG trong suốt tên <id cảnh>.png, đúng cỡ ô>] [--no-delivery] [--dry-run]
// Ra: <tên>_<tỉ lệ>_master.mov (ProRes 422 HQ) + <tên>_<tỉ lệ>_<RxC>.mp4 (H.264 high, yuv420p, CRF 14, trần bitrate) + bản nửa cỡ (Lanczos).
// Cỡ và fps đọc từ sidecar của cảnh toàn khung đầu tiên ⇒ ghép được cả bản nháp (nửa cỡ, 30 fps) lẫn bản chính; không bao giờ phóng to.
// CHỮ: thẻ kết và chú thích tên địa danh là ẢNH PNG do bước đồ hoạ (HTML/canvas, phông của game, KHÔNG dùng chữ SVG) xuất ra —
// ffmpeg ở đây không vẽ chữ tiếng Việt. Chú thích ô mặc định TẮT (chỉ bật khi đưa --captions).
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { validateFilm, loadShots } from './shots.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const even = (n) => Math.max(2, Math.round(n / 2) * 2);
const hex = (c) => '0x' + String(c).replace('#', '');

// Kế hoạch ghép (thuần): danh sách đầu vào + filter_complex + số khung. clips: { [id]: { file, size:[w,h], fps } }.
export function buildCompose(doc, clips, { aspect = '3x4', audio = null, endcard = null, captions = {} } = {}) {
  const v = validateFilm(doc);
  if (!v.ok) throw new Error('tệp phim không hợp lệ: ' + v.errors.join('; '));
  const film = doc.film, P = film.panels[aspect];
  if (!P) throw new Error(`phim không có bố cục khung chia cho tỉ lệ ${aspect}`);
  const [mw, mh] = film.aspects[aspect].split('x').map(Number);
  const fulls = doc.shots.filter((s) => s.layout === 'full'), first = clips[fulls[0].id];
  for (const s of doc.shots) if (!clips[s.id]) throw new Error(`thiếu cảnh ${s.id} — quay xong mới ghép`);
  const W = first.size[0], H = first.size[1], fps = first.fps, k = W / mw;
  if (k > 1 + 1e-9) throw new Error('cảnh lớn hơn master của phim — không phóng to/thu nhỏ ngầm');
  if (Math.abs(H - mh * k) > 2) throw new Error(`cảnh ${fulls[0].id} cỡ ${W}×${H} không đúng tỉ lệ ${aspect}`);
  const fr = (n) => Math.round(n * fps / film.fps);                    // khung phim (60) → khung của bản đang ghép
  const g = even(P.gutter * k), bands = P.layout === 'bands';
  const pw = bands ? W : even((W - g * (P.count - 1)) / P.count), ph = bands ? even((H - g * (P.count - 1)) / P.count) : H;
  const A = film.panelAnim, slide = Math.max(1, fr(A.slideFrames)), stag = fr(A.stagger), merge = Math.max(1, fr(A.mergeFrames));
  const inputs = [], idx = new Map(), chains = [], segs = [];
  const add = (args) => { inputs.push(args); return inputs.length - 1; };
  for (const s of doc.shots) idx.set(s.id, add(['-i', clips[s.id].file]));
  const timeline = [...fulls.map((s) => ({ at: s.frames[0], shot: s })), ...[...v.groups].map(([name, list]) => ({ at: list[0].frames[0], group: name, list: list.slice().sort((a, b) => a.layout.panel - b.layout.panel) }))].sort((a, b) => a.at - b.at);
  let total = 0, groupNo = 0;
  timeline.forEach((item, n) => {
    if (item.shot) {
      const s = item.shot, frames = fr(s.frames[1]) - fr(s.frames[0]), last = n === timeline.length - 1;
      let cur = `full${n}`;
      chains.push(`[${idx.get(s.id)}:v]setpts=PTS-STARTPTS,fps=${fps},scale=${W}:${H}:flags=lanczos,setsar=1,trim=end_frame=${frames},setpts=PTS-STARTPTS[${cur}]`);
      if (last && groupNo) {                                            // các dải "hoà lại": khe chàm trượt ra hai phía trong mergeFrames khung
        for (let q = 0; q < P.count - 1; q++) {
          const bar = `bar${q}`, next = `m${q}`, pos = (q + 1) * (bands ? ph : pw) + q * g, sign = q % 2 ? -1 : 1;
          chains.push(`color=c=${hex(P.color)}:s=${bands ? W : g}x${bands ? g : H}:r=${fps}:d=${(frames / fps).toFixed(4)}[${bar}]`);
          const move = `${sign}*${bands ? W : H}*pow(min(1\,n/${merge})\,2)`;
          chains.push(`[${cur}][${bar}]overlay=x='${bands ? move : pos}':y='${bands ? pos : move}':eval=frame:shortest=1[${next}]`);
          cur = next;
        }
      }
      if (last && endcard) {
        const ec = add(['-loop', '1', '-framerate', String(fps), '-t', (frames / fps).toFixed(4), '-i', endcard]), st = Math.max(0, fr(film.beats.endCardFrame) - fr(s.frames[0])) / fps;
        chains.push(`[${ec}:v]scale=${W}:${H}:flags=lanczos,format=rgba,fade=t=in:st=${st.toFixed(4)}:d=0.3:alpha=1[ecf]`, `[${cur}][ecf]overlay=0:0:shortest=1[fullec${n}]`);
        cur = `fullec${n}`;
      }
      segs.push(cur); total += frames;
    } else {
      const frames = fr(item.list[0].frames[1]) - fr(item.list[0].frames[0]), dir = groupNo++ % 2 ? -1 : 1;   // nhóm 1 trượt từ phải, nhóm 2 từ trái
      let cur = `bg${n}`;
      chains.push(`color=c=${hex(P.color)}:s=${W}x${H}:r=${fps}:d=${(frames / fps).toFixed(4)}[${cur}]`);
      item.list.forEach((s, p) => {
        let pan = `pn${n}_${p}`;
        chains.push(`[${idx.get(s.id)}:v]setpts=PTS-STARTPTS,fps=${fps},scale=${pw}:${ph}:force_original_aspect_ratio=increase:flags=lanczos,crop=${pw}:${ph},setsar=1[${pan}]`);
        if (captions[s.id]) { const c = add(['-loop', '1', '-framerate', String(fps), '-t', (frames / fps).toFixed(4), '-i', captions[s.id]]); chains.push(`[${c}:v]scale=${pw}:${ph}:flags=lanczos,format=rgba[cap${n}_${p}]`, `[${pan}][cap${n}_${p}]overlay=0:0:shortest=1[pc${n}_${p}]`); pan = `pc${n}_${p}`; }
        const span = bands ? W : H, start = p * stag, off = `if(lt(n\,${start})\,${dir * span}\,${dir * span}*pow(1-min(1\,(n-${start})/${slide})\,3))`, fixed = p * ((bands ? ph : pw) + g), next = `tr${n}_${p}`;
        chains.push(`[${cur}][${pan}]overlay=x='${bands ? off : fixed}':y='${bands ? fixed : off}':eval=frame:shortest=1[${next}]`);
        cur = next;
      });
      chains.push(`[${cur}]trim=end_frame=${frames},setpts=PTS-STARTPTS[grp${n}]`);
      segs.push(`grp${n}`); total += frames;
    }
  });
  chains.push(`${segs.map((s) => `[${s}]`).join('')}concat=n=${segs.length}:v=1:a=0,format=yuv422p10le[film]`);
  const audioIdx = audio ? add(['-i', audio]) : -1;
  return { inputs, filter: chains.join(';'), frames: total, fps, size: [W, H], panel: [pw, ph], gutter: g, audioIdx, expectFrames: fr(film.frames), seconds: film.frames / film.fps };
}

const COLOR = ['-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709', '-color_range', 'tv'];
export function masterArgs(plan, out) {
  return ['-hide_banner', '-loglevel', 'error', '-y', ...plan.inputs.flat(), '-filter_complex', plan.filter, '-map', '[film]', ...(plan.audioIdx >= 0 ? ['-map', `${plan.audioIdx}:a:0`, '-c:a', 'pcm_s24le'] : ['-an']),
    '-frames:v', String(plan.frames), '-t', String(plan.seconds), '-r', String(plan.fps), '-c:v', 'prores_ks', '-profile:v', '3', '-vendor', 'apl0', '-pix_fmt', 'yuv422p10le', ...COLOR, out];
}
// Bản phát: H.264 high, yuv420p, CRF 14, trần bitrate theo số điểm ảnh (≈ 80 Mb/s ở 2160×2880@60, ≈ 35 Mb/s ở 1080×1440@60), faststart.
export function deliveryArgs(master, out, { width, height, srcWidth, fps, hasAudio }) {
  const mbps = Math.max(4, Math.round(80 * (width * height) / (2160 * 2880) * (fps / 60) * (width < 2160 ? 1.75 : 1)));
  const vf = width === srcWidth ? 'format=yuv420p' : `scale=${width}:${height}:flags=lanczos+accurate_rnd+full_chroma_int,format=yuv420p`;
  return ['-hide_banner', '-loglevel', 'error', '-y', '-i', master, '-vf', vf, '-c:v', 'libx264', '-preset', 'slow', '-profile:v', 'high', '-crf', '14', '-maxrate', `${mbps}M`, '-bufsize', `${mbps * 2}M`,
    '-pix_fmt', 'yuv420p', ...COLOR, '-movflags', '+faststart', ...(hasAudio ? ['-c:a', 'aac', '-b:a', '320k'] : ['-an']), out];
}

export function readClips(dir, doc) {
  const clips = {};
  for (const s of doc.shots) {
    const side = path.join(dir, `${s.id}.json`);
    if (!fs.existsSync(side)) continue;
    const j = JSON.parse(fs.readFileSync(side, 'utf8'));
    if (!['done', 'degraded'].includes(j.status)) continue;
    clips[s.id] = { file: path.join(dir, j.file), size: j.size, fps: j.fps, status: j.status };
  }
  return clips;
}

export function main(argv = process.argv.slice(2)) {
  const get = (k, d = null) => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : d; };
  const inDir = get('--in'), outDir = get('--out'), aspect = get('--aspect', '3x4'), filmFile = path.resolve(get('--film', path.join(HERE, 'film_tri_an_30s.json')));
  if (!inDir || !outDir) { console.error('cần --in <thư mục cảnh> --out <thư mục>'); return 2; }
  const doc = loadShots(filmFile), clips = readClips(inDir, doc), capDir = get('--captions');
  const captions = {}; if (capDir) for (const s of doc.shots) { const f = path.join(capDir, `${s.id}.png`); if (fs.existsSync(f)) captions[s.id] = f; }
  const plan = buildCompose(doc, clips, { aspect, audio: get('--audio'), endcard: get('--endcard'), captions });
  if (plan.frames !== plan.expectFrames) { console.error(`số khung ${plan.frames} ≠ ${plan.expectFrames}`); return 2; }
  const name = path.basename(filmFile, '.json'), [W, H] = plan.size, bin = process.env.FFMPEG_PATH || 'ffmpeg';
  const master = path.join(outDir, `${name}_${aspect}_master.mov`);
  const jobs = [[master, masterArgs(plan, master)]];
  if (!argv.includes('--no-delivery')) {
    jobs.push([path.join(outDir, `${name}_${aspect}_${W}x${H}.mp4`), null, { width: W, height: H }]);
    if (W % 4 === 0 && H % 4 === 0) jobs.push([path.join(outDir, `${name}_${aspect}_${W / 2}x${H / 2}.mp4`), null, { width: W / 2, height: H / 2 }]);
  }
  for (const j of jobs) if (!j[1]) j[1] = deliveryArgs(master, j[0], { ...j[2], srcWidth: W, fps: plan.fps, hasAudio: plan.audioIdx >= 0 });
  if (argv.includes('--dry-run')) { for (const [, args] of jobs) console.log(bin + ' ' + args.map((a) => (/[\s';\[\]]/.test(a) ? JSON.stringify(a) : a)).join(' ') + '\n'); return 0; }
  fs.mkdirSync(outDir, { recursive: true });
  for (const [file, args] of jobs) {
    const r = spawnSync(bin, args, { stdio: ['ignore', 'inherit', 'inherit'] });
    if (r.status !== 0) { console.error(`ffmpeg lỗi (mã ${r.status}) khi ghi ${file}`); return 1; }
    console.log(`đã ghi ${file} (${(fs.statSync(file).size / 1e6).toFixed(1)} MB)`);
  }
  fs.writeFileSync(path.join(outDir, `${name}_${aspect}.compose.json`), JSON.stringify({ aspect, size: plan.size, fps: plan.fps, frames: plan.frames, panel: plan.panel, gutter: plan.gutter, degraded: Object.entries(clips).filter(([, c]) => c.status === 'degraded').map(([id]) => id), outputs: jobs.map((j) => path.basename(j[0])) }, null, 2) + '\n');
  return 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) process.exitCode = main();
