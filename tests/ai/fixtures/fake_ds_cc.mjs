// fake_ds_cc.mjs — bản GIẢ của tools/ai/ds_cc.mjs cho test offline (không mạng, không DeepSeek, không Claude Code).
// Cùng giao diện dòng lệnh: --profile --cwd --task-file --out --max-turns --tag [--model] [--deny] [--no-lessons].
// Hành vi điều khiển bằng các dòng chỉ thị trong tệp việc (task):
//   FAKE sleep <ms>                       ngủ
//   FAKE write <relpath> <chuỗi JSON>     ghi tệp (trong --cwd) với nội dung = JSON.parse(chuỗi)
//   FAKE commit <thông điệp>              git add -A && git commit trong --cwd
//   FAKE reply <văn bản>                  thêm một dòng vào câu trả lời cuối (nhiều dòng nối bằng \n)
//   FAKE turns <n> | FAKE usage <hit> <miss> <out> | FAKE exit <code> (thoát luôn, không ghi --out)
//   FAKE@<hậu tố> <chỉ thị...>            chỉ áp dụng khi tên thư mục --cwd HOẶC --tag kết thúc bằng <hậu tố>
// Tệp --out ghi theo đúng dạng ds_cc ({profile,cwd,code,ms,result:{num_turns,result,modelUsage,...}}) + argv, t0, t1 (ms epoch).
import fs from 'fs';
import path from 'path';
import { execFileSync } from 'child_process';

const argv = process.argv.slice(2);
const arg = (k, d) => { const i = argv.indexOf(`--${k}`); return i >= 0 ? argv[i + 1] : d; };
const cwd = path.resolve(arg('cwd', '.'));
const out = arg('out');
const task = fs.readFileSync(arg('task-file'), 'utf8');
const t0 = Date.now();
let reply = [], turns = 7, usage = [1000, 100, 50];
const base = path.basename(cwd), tag = arg('tag', '');
for (const raw of task.split(/\r?\n/)) {
  let m = raw.match(/^FAKE(?:@(\S+))?\s+(\w+)\s*(.*)$/);
  if (!m) continue;
  const [, suf, cmd, rest] = m;
  if (suf && !base.endsWith(suf) && !tag.endsWith(suf)) continue;
  if (cmd === 'sleep') await new Promise((r) => setTimeout(r, +rest));
  else if (cmd === 'write') {
    const sp = rest.indexOf(' ');
    const rel = rest.slice(0, sp), content = JSON.parse(rest.slice(sp + 1));
    const p = path.join(cwd, rel);
    fs.mkdirSync(path.dirname(p), { recursive: true });
    fs.writeFileSync(p, content);
  } else if (cmd === 'commit') {
    execFileSync('git', ['-C', cwd, 'add', '-A'], { stdio: 'ignore' });
    execFileSync('git', ['-C', cwd, '-c', 'user.name=fake', '-c', 'user.email=fake@example.invalid', 'commit', '-q', '-m', rest || 'fake'], { stdio: 'ignore' });
  } else if (cmd === 'reply') reply.push(rest);
  else if (cmd === 'turns') turns = +rest;
  else if (cmd === 'usage') usage = rest.split(/\s+/).map(Number);
  else if (cmd === 'exit') process.exit(+rest);
}
const text = reply.join('\n');
const result = {
  type: 'result', is_error: false, num_turns: turns, result: text, permission_denials: [],
  modelUsage: { 'deepseek-flash[1m]': { cacheReadInputTokens: usage[0], inputTokens: usage[1], cacheCreationInputTokens: 0, outputTokens: usage[2] } },
};
const t1 = Date.now();
if (out) { fs.mkdirSync(path.dirname(out), { recursive: true }); fs.writeFileSync(out, JSON.stringify({ profile: arg('profile'), cwd, code: 0, ms: t1 - t0, t0, t1, argv, result }, null, 2)); }
console.log(JSON.stringify({ ok: true, turns, ms: t1 - t0, chars: text.length, lessons: 0, out, head: text.slice(0, 300) }));
