// oa_codex.mjs — chạy tác tử viết mã OpenAI Codex CLI (model gpt-6-sol, key chủ dự án) làm VIỆC CHÍNH (chủ dự án 24/10/2026:
// "tôi muốn nó có thể xử lí chính luôn, nó khá mạnh"). Song song với cl_api.mjs (Claude) và ds_cc.mjs (DeepSeek).
//   node tools/ai/oa_codex.mjs --cwd <worktree> --task-file <đề> [--model gpt-6-sol] [--tag tên] [--timeout-min 180] [--add-dir <dir>]
// In MỘT dòng JSON {ok, ms, usage, last, out}. Câu trả lời cuối: <out>.last.md; sự kiện: <out>.jsonl.
// Hàng rào:
//  - Codex bản npm 0.162.1 gọi ĐÍCH DANH (máy có app Codex 0.135 riêng trên PATH); CODEX_HOME RIÊNG C:/Users/Admin/.codex-hp
//    (config.toml: approval never, sandbox workspace-write, mạng bật, ghi được: hp-world-work, hp-world/.git, TEMP). Đăng nhập API key ở đó.
//  - HPW_NO_PUSH=1 (git hook pre-push của repo chặn) + HPW_NO_DEPLOY=1 (tools/deploy_pages.mjs chặn). Không truyền key Claude/DeepSeek.
//  - --cwd PHẢI là worktree dưới hp-world-work (không chạy trong checkout chính).
//  - Đề qua stdin; lá chắn bí mật guardText; sổ C:/Users/Admin/hp-world-work/openai/codex_spend.jsonl (token theo sự kiện, để đối chiếu bill).
import fs from 'fs';
import path from 'path';
import { spawn, execFileSync } from 'child_process';
import { guardText } from './ds_min.mjs';

const CODEX = 'C:/Users/Admin/AppData/Roaming/npm/node_modules/@openai/codex/node_modules/@openai/codex-win32-x64/vendor/x86_64-pc-windows-msvc/bin/codex.exe';
const HOME = 'C:/Users/Admin/.codex-hp';
const WORK = 'C:/Users/Admin/hp-world-work/openai';
function arg(n, d) { const i = process.argv.indexOf(`--${n}`); return i > 0 ? process.argv[i + 1] : d; }

const cwd = path.resolve(arg('cwd', ''));
const top = execFileSync('git', ['rev-parse', '--show-toplevel'], { cwd, encoding: 'utf8' }).trim().replace(/\\/g, '/');
if (!/hp-world-work\//i.test(top)) { console.error(`oa_codex: --cwd phải là worktree dưới hp-world-work (đang: ${top})`); process.exit(2); }
const task0 = arg('task-file') ? fs.readFileSync(arg('task-file'), 'utf8') : arg('task');
if (!task0) { console.error('oa_codex: thiếu --task / --task-file'); process.exit(2); }
let task;
try { task = guardText(task0, 'oa_codex'); } catch (e) { console.error(`oa_codex: ${e.message}`); process.exit(3); }
const tag = arg('tag', 'codex').replace(/[^\w.-]/g, '_');
const out = path.join(WORK, 'codex', `${new Date().toISOString().replace(/[:.]/g, '-')}-${tag}`);
fs.mkdirSync(path.dirname(out), { recursive: true });

const env = {};
for (const [k, v] of Object.entries(process.env)) if (!/^(ANTHROPIC_|CLAUDE|DEEPSEEK|OPENAI_|CODEX_|HPWORLD_GPU_LOCK)/i.test(k)) env[k] = v;
Object.assign(env, { CODEX_HOME: HOME, HPW_NO_PUSH: '1', HPW_NO_DEPLOY: '1' });
// Codex 0.162 KHÔNG có sandbox ghi trên Windows (tính năng windows sandbox: đã gỡ / đang phát triển) → workspace-write tụt về chỉ đọc.
// Chủ dự án 24/10/2026 chọn "chạy thẳng trên Windows": bỏ sandbox; hàng rào còn lại = worktree-only + HPW_NO_PUSH (hook) + HPW_NO_DEPLOY + đề có luật.
const SANDBOX = arg('sandbox', 'bypass');
const args = ['exec', '-m', arg('model', 'gpt-6.1-sol'), ...(SANDBOX === 'bypass' ? ['--dangerously-bypass-approvals-and-sandbox'] : ['-s', SANDBOX]), '-C', cwd, '--json', '-o', out + '.last.md', '--skip-git-repo-check', '-'];
if (arg('add-dir')) args.splice(1, 0, '--add-dir', arg('add-dir'));
const t0 = Date.now();
const child = spawn(CODEX, args, { cwd, env, windowsHide: true });
child.stdin.on('error', () => {});
child.stdin.end(task, 'utf8');
const ev = fs.createWriteStream(out + '.jsonl');
let usage = null, buf = '';
child.stdout.on('data', (d) => { ev.write(d); buf += d; let i; while ((i = buf.indexOf('\n')) >= 0) { const l = buf.slice(0, i); buf = buf.slice(i + 1);
  try { const j = JSON.parse(l); const u = j.usage || (j.msg && j.msg.info && j.msg.info.total_token_usage) || (j.payload && j.payload.usage); if (u) usage = u; } catch {} } });
let se = ''; child.stderr.on('data', (d) => (se += d));
const timer = setTimeout(() => { se += '\n[oa_codex] hết giờ — dừng'; child.kill(); }, Number(arg('timeout-min', '180')) * 60000);
child.on('close', (code) => {
  clearTimeout(timer); ev.end();
  let last = ''; try { last = fs.readFileSync(out + '.last.md', 'utf8'); } catch {}
  fs.appendFileSync(path.join(WORK, 'codex_spend.jsonl'), JSON.stringify({ at: new Date().toISOString(), tag, model: arg('model', 'gpt-6.1-sol'), usage, ms: Date.now() - t0, code }) + '\n');
  const ok = code === 0 && !!last;
  console.log(JSON.stringify({ ok, ms: Date.now() - t0, usage, last: last.slice(0, 1500), out, ...(ok ? {} : { code, stderrTail: se.slice(-800) }) }));
  process.exitCode = ok ? 0 : 1;
});
