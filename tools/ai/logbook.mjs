// logbook.mjs — giữ SỔ TAY CHUNG (docs/ai/SO_TAY_CHUNG.md) "sống":
//  - appendLessons(task, from, lessons[]): thêm bài học vào §6 "Hộp chờ duyệt" (ds_cc.mjs tự gọi sau mỗi lần DeepSeek chạy,
//    lấy trường "lessons" trong JSON cuối của DeepSeek). Claude duyệt: chuyển lên §4/§5 hoặc xoá.
//  - CLI: node tools/ai/logbook.mjs size | inbox <tệp kết quả ds_cc .json> [--task tên] | add --from claude|deepseek --task tên "bài học"
import fs from 'fs';
import path from 'path';

export const LOGBOOK = 'C:/Users/Admin/hp-world/docs/ai/SO_TAY_CHUNG.md';
const INBOX = '## 6. Hộp chờ duyệt';

export function appendLessons(task, from, lessons) {
  const list = (Array.isArray(lessons) ? lessons : [lessons]).map((l) => String(l).replace(/\s+/g, ' ').trim()).filter(Boolean).slice(0, 8);
  if (!list.length || !fs.existsSync(LOGBOOK)) return 0;
  const day = new Date().toISOString().slice(0, 10);
  const lines = list.map((l) => `- [${day} · ${from} · ${task}] ${l.slice(0, 400)}`).join('\n');
  const s = fs.readFileSync(LOGBOOK, 'utf8');
  if (!s.includes(INBOX)) return 0;
  fs.writeFileSync(LOGBOOK, s.replace(/\s*$/, '') + '\n' + lines + '\n');
  return list.length;
}

export function lessonsFromText(text) {
  const m = String(text || '').match(/\{[\s\S]*"lessons"[\s\S]*\}/);
  if (!m) return [];
  try { return JSON.parse(m[0]).lessons || []; } catch { return []; }
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'))) {
  const [cmd, a1] = process.argv.slice(2);
  const opt = (k) => { const i = process.argv.indexOf(`--${k}`); return i > 0 ? process.argv[i + 1] : null; };
  if (cmd === 'size') {
    const n = fs.statSync(LOGBOOK).size;
    console.log(JSON.stringify({ kb: Math.round(n / 1024), over: n > 40 * 1024, inbox: (fs.readFileSync(LOGBOOK, 'utf8').split(INBOX)[1] || '').split('\n').filter((l) => l.startsWith('- [')).length }));
  } else if (cmd === 'inbox') {
    const j = JSON.parse(fs.readFileSync(a1, 'utf8'));
    console.log(JSON.stringify({ added: appendLessons(opt('task') || path.basename(a1), 'deepseek', lessonsFromText(j.result?.result)) }));
  } else if (cmd === 'add') {
    console.log(JSON.stringify({ added: appendLessons(opt('task') || 'chung', opt('from') || 'claude', process.argv[process.argv.length - 1]) }));
  }
}
