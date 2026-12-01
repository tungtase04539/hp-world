// logbook.mjs — giữ SỔ TAY CHUNG (docs/ai/SO_TAY_CHUNG.md) "sống":
//  - appendLessons(task, from, lessons[], { file = LOGBOOK } = {}): đồng bộ, trả số bài đã ghi nối vào §6 "Hộp chờ duyệt".
//    Đối số thứ tư chọn tệp đích; lời gọi ba đối số vẫn dùng LOGBOOK (ds_cc.mjs tự gọi sau mỗi lần DeepSeek chạy,
//    lấy trường "lessons" trong JSON cuối của DeepSeek). Claude duyệt: chuyển lên §4/§5 hoặc xoá.
//  - CLI: node tools/ai/logbook.mjs size [--file "đích"] | inbox <tệp kết quả ds_cc .json> [--task tên] [--file "đích"]
//    | add --from claude|deepseek --task tên "bài học" [--file "đích"]. --file được đặt trước hoặc sau payload.
//  - Khóa <đích>.lock bảo vệ cả payload, chờ tối đa 5 giây; không tự xóa khóa còn tồn tại, kể cả khóa cũ sau crash.
import fs from 'fs';
import path from 'path';
import { performance } from 'node:perf_hooks';

export const LOGBOOK = 'C:/Users/Admin/hp-world/docs/ai/SO_TAY_CHUNG.md';
const INBOX = '## 6. Hộp chờ duyệt';
const LOCK_WAIT_MS = 5000;

function acquireLock(lock) {
  const deadline = performance.now() + LOCK_WAIT_MS;
  const sleeper = new Int32Array(new SharedArrayBuffer(4));
  for (;;) {
    try { return fs.openSync(lock, 'wx'); }
    catch (error) { if (error.code !== 'EEXIST') throw error; }
    const remaining = deadline - performance.now();
    if (remaining <= 0) throw Object.assign(new Error(`Timed out waiting for logbook lock after ${LOCK_WAIT_MS} ms: ${lock}`), { code: 'ETIMEDOUT' });
    Atomics.wait(sleeper, 0, 0, Math.min(20, remaining));
  }
}

export function appendLessons(task, from, lessons, { file = LOGBOOK } = {}) {
  const list = (Array.isArray(lessons) ? lessons : [lessons]).map((l) => String(l).replace(/\s+/g, ' ').trim()).filter(Boolean).slice(0, 8);
  if (!list.length || !fs.existsSync(file)) return 0;
  const day = new Date().toISOString().slice(0, 10);
  const lines = list.map((l) => `- [${day} · ${from} · ${task}] ${l.slice(0, 400)}`).join('\n');
  const lock = `${file}.lock`;
  const lockFd = acquireLock(lock);
  try {
    const s = fs.readFileSync(file, 'utf8');
    if (!s.includes(INBOX)) return 0;
    const payload = Buffer.from((s.endsWith('\n') ? '' : '\n') + lines + '\n');
    const fd = fs.openSync(file, 'a');
    try {
      for (let offset = 0; offset < payload.length;) {
        const written = fs.writeSync(fd, payload, offset, payload.length - offset, null);
        if (written === 0) throw Object.assign(new Error(`Logbook append made no progress: ${file}`), { code: 'EIO' });
        offset += written;
      }
    } finally { fs.closeSync(fd); }
    return list.length;
  } finally {
    try { fs.closeSync(lockFd); }
    finally { fs.unlinkSync(lock); }
  }
}

export function lessonsFromText(text) {
  const m = String(text || '').match(/\{[\s\S]*"lessons"[\s\S]*\}/);
  if (!m) return [];
  try { return JSON.parse(m[0]).lessons || []; } catch { return []; }
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'))) {
  const [cmd, ...args] = process.argv.slice(2);
  const allowed = { size: ['file'], inbox: ['file', 'task'], add: ['file', 'task', 'from'] }[cmd];
  if (!Array.isArray(allowed)) throw new Error('Usage: logbook.mjs size | inbox <payload.json> | add <lesson> [--file <path>]');
  const options = Object.create(null), operands = [];
  let literal = false;
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (!literal && arg === '--') { literal = true; continue; }
    if (!literal && arg.startsWith('--')) {
      const key = arg.slice(2);
      if (!allowed.includes(key)) throw new Error(`Unknown option: ${arg}`);
      const value = args[++i];
      if (value === undefined || value.startsWith('--') || (key === 'file' && !value)) throw new Error(`Missing value for ${arg}`);
      options[key] = value;
    } else operands.push(arg);
  }
  if (operands.length !== (cmd === 'size' ? 0 : 1)) throw new Error(`Usage: ${cmd} requires ${cmd === 'size' ? 'no payload' : 'one payload (lesson or JSON path)'}`);
  const file = options.file ?? LOGBOOK;
  const [a1] = operands;
  if (cmd === 'size') {
    const n = fs.statSync(file).size;
    console.log(JSON.stringify({ kb: Math.round(n / 1024), over: n > 40 * 1024, inbox: (fs.readFileSync(file, 'utf8').split(INBOX)[1] || '').split('\n').filter((l) => l.startsWith('- [')).length }));
  } else if (cmd === 'inbox') {
    const j = JSON.parse(fs.readFileSync(a1, 'utf8'));
    console.log(JSON.stringify({ added: appendLessons(options.task || path.basename(a1), 'deepseek', lessonsFromText(j.result?.result), { file }) }));
  } else if (cmd === 'add') {
    console.log(JSON.stringify({ added: appendLessons(options.task || 'chung', options.from || 'claude', a1, { file }) }));
  }
}
