// tools/promo/ffmpeg.mjs — dựng tham số ffmpeg (thuần, có kiểm thử) + bọc tiến trình mã hoá nhận PNG qua stdin (PROMO1).
// Khung PNG không nén mất mát → ffmpeg: H.264 CRF 14 yuv420p (mặc định) hoặc ProRes 422 HQ (yuv422p10le, .mov). Không âm thanh.
// Màu: PNG là RGB sRGB dải đủ; chuyển sang BT.709 dải hẹp NGAY trong bộ lọc scale (mặc định của swscale là BT.601 → lệch màu)
// rồi gắn nhãn bt709 để trình phát/mạng xã hội hiểu đúng.
import { spawn } from 'node:child_process';

export const CODECS = Object.freeze(['h264', 'prores']);
export const extOf = (codec) => (codec === 'prores' ? 'mov' : 'mp4');

export function buildFfmpegArgs({ fps, width, height, inWidth = width, inHeight = height, codec = 'h264', crf = 14, preset = 'slow', out }) {
  if (!CODECS.includes(codec)) throw new RangeError(`codec không hợp lệ: ${codec}`);
  if (!(fps >= 1 && fps <= 120)) throw new RangeError('fps không hợp lệ');
  for (const v of [width, height, inWidth, inHeight]) if (!Number.isInteger(v) || v < 2) throw new RangeError('kích thước không hợp lệ');
  if (width % 2 || height % 2) throw new RangeError('rộng/cao xuất phải chẵn');
  if (!out) throw new RangeError('thiếu đường dẫn xuất');
  if (!(crf >= 0 && crf <= 30)) throw new RangeError('crf 0–30');
  const pix = codec === 'prores' ? 'yuv422p10le' : 'yuv420p';
  const resize = inWidth !== width || inHeight !== height;
  const vf = [`scale=${width}:${height}:flags=${resize ? 'lanczos+' : ''}accurate_rnd+full_chroma_int:in_range=pc:out_range=tv:out_color_matrix=bt709`, `format=${pix}`].join(',');
  const enc = codec === 'prores'
    ? ['-c:v', 'prores_ks', '-profile:v', '3', '-vendor', 'apl0', '-pix_fmt', pix]
    : ['-c:v', 'libx264', '-preset', preset, '-crf', String(crf), '-profile:v', 'high', '-pix_fmt', pix, '-movflags', '+faststart'];
  return ['-hide_banner', '-loglevel', 'error', '-y',
    '-f', 'image2pipe', '-framerate', String(fps), '-c:v', 'png', '-i', 'pipe:0',
    '-threads', '4', '-filter_threads', '2', '-vf', vf, '-r', String(fps), ...enc,
    '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709', '-color_range', 'tv',
    '-an', out];
}

// Đọc cỡ ảnh từ đầu tệp PNG (chữ ký + IHDR). Ném lỗi nếu không phải PNG.
export function pngSize(buf) {
  const SIG = [0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A];
  if (!buf || buf.length < 24 || SIG.some((b, i) => buf[i] !== b) || buf.toString('latin1', 12, 16) !== 'IHDR') throw new Error('khung hình không phải PNG hợp lệ');
  return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
}
// PNG gần như một màu (đen/trong suốt) nén còn rất nhỏ: < 0,004 byte/điểm ảnh ⇒ nghi khung trống (đọc canvas hỏng).
export const looksBlank = (buf, width, height) => buf.length < Math.max(2048, width * height * 0.004);

// Mở ffmpeg. write(buf) chờ backpressure; finish() đóng stdin và chờ mã thoát 0; abort() giết tiến trình.
export function openEncoder(args, { bin = process.env.FFMPEG_PATH || 'ffmpeg' } = {}) {
  const child = spawn(bin, args, { stdio: ['pipe', 'ignore', 'pipe'] });
  let stderr = '', exited = null, failed = null;
  child.stderr.on('data', (d) => { stderr = (stderr + d).slice(-4000); });
  const done = new Promise((res) => {
    child.on('error', (e) => { failed = e; res(); });
    child.on('close', (code, signal) => { exited = { code, signal }; res(); });
  });
  child.stdin.on('error', (e) => { failed = failed || e; });
  const check = () => { if (failed) throw new Error(`ffmpeg lỗi: ${failed.message}${stderr ? ' — ' + stderr.trim() : ''}`); if (exited) throw new Error(`ffmpeg thoát sớm (mã ${exited.code}): ${stderr.trim()}`); };
  return {
    pid: child.pid,
    async write(buf) {
      check();
      if (!child.stdin.write(buf)) await Promise.race([new Promise((r) => child.stdin.once('drain', r)), done]);
      check();
    },
    async finish() {
      if (!exited && !failed) child.stdin.end();
      await done;
      if (failed) throw new Error(`ffmpeg lỗi: ${failed.message}`);
      if (exited.code !== 0) throw new Error(`ffmpeg thoát mã ${exited.code}: ${stderr.trim()}`);
      return true;
    },
    async abort() { try { child.stdin.destroy(); child.kill('SIGKILL'); } catch (e) { /* đã thoát */ } await done; },
  };
}
