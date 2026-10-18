// ds_exam.mjs — kiểm tra mức hiểu app của DeepSeek (đề ở C:/Users/Admin/hp-world-work/deepseek/exam/questions.json,
// đáp án RIÊNG của Claude không bao giờ gửi đi). Chế độ:
//   node tools/ai/ds_exam.mjs closed   # chỉ dựa vào docs/ai/DS_HIEU_APP.md + bản hiểu từng phần (không mở mã)
//   node tools/ai/ds_exam.mjs open     # DeepSeek trong Claude Code (hồ sơ read) tự tra mã để trả lời
// Kết quả: C:/Users/Admin/hp-world-work/deepseek/exam/answers_<chế độ>.json
import fs from 'fs';
import path from 'path';
import { execFileSync } from 'child_process';
import { chat } from './ds_min.mjs';

const EX = 'C:/Users/Admin/hp-world-work/deepseek/exam';
const ROOT = 'C:/Users/Admin/hp-world';
const Q = JSON.parse(fs.readFileSync(path.join(EX, 'questions.json'), 'utf8')).map(({ id, q }) => ({ id, q }));
const ASK = `Trả lời ${Q.length} câu hỏi sau về app Hải Phòng 3D. Mỗi câu: trả lời NGẮN, CỤ THỂ (số, tên tệp, tên hàm). Nếu tính năng được hỏi KHÔNG tồn tại trong app, nói rõ "chưa có" — đừng bịa. Nếu không chắc, ghi confidence thấp. Trả về JSON đúng dạng {"answers":[{"id":1,"answer":"...","source":"tệp/mục bạn dựa vào","confidence":0.0-1.0}]}.\nCÂU HỎI:\n${JSON.stringify(Q)}`;

const mode = process.argv[2];
if (mode === 'closed') {
  const docs = [path.join(ROOT, 'docs/ai/DS_HIEU_APP.md'), ...fs.readdirSync('C:/Users/Admin/hp-world-work/deepseek/understand').map((f) => 'C:/Users/Admin/hp-world-work/deepseek/understand/' + f)]
    .map((p) => `\n\n===== ${path.basename(p)} =====\n` + fs.readFileSync(p, 'utf8')).join('');
  const r = await chat({ messages: [
    { role: 'system', content: 'Bạn là DeepSeek, thành viên đội phát triển game Hải Phòng 3D. Chỉ dùng tài liệu bạn đã viết dưới đây (không có mã nguồn). Trả lời tiếng Việt.' },
    { role: 'user', content: `TÀI LIỆU BẠN ĐÃ VIẾT SAU KHI ĐỌC TOÀN BỘ MÃ:${docs}` },
    { role: 'user', content: ASK }], json: true, maxTokens: 24000, tag: 'exam:closed' });
  fs.writeFileSync(path.join(EX, 'answers_closed.json'), r.text);
  console.log(JSON.stringify({ mode, usd: r.usd, chars: r.text.length }));
} else if (mode === 'open') {
  const task = `${ASK}\n\nCách làm: tự tra mã nguồn và tài liệu trong repo (Grep/Glob/Read; có thể chia việc cho tác tử con). Bạn KHÔNG được đọc thư mục C:/Users/Admin/hp-world-work. Chỉ in ra đúng một khối JSON ở cuối câu trả lời.`;
  const out = path.join(EX, 'cc_open.json');
  const res = execFileSync(process.execPath, [path.join(ROOT, 'tools/ai/ds_cc.mjs'), '--profile', 'read', '--cwd', ROOT, '--max-turns', '120', '--out', out, '--task', task], { encoding: 'utf8', maxBuffer: 1 << 26 });
  const j = JSON.parse(fs.readFileSync(out, 'utf8'));
  const txt = String(j.result?.result || '');
  const m = txt.match(/\{[\s\S]*"answers"[\s\S]*\}/);
  fs.writeFileSync(path.join(EX, 'answers_open.json'), m ? m[0] : txt);
  console.log(res.trim());
}
