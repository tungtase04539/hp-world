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
import { spawn, spawnSync, execFileSync } from 'child_process';
import { guardText } from './ds_min.mjs';

const CODEX = 'C:/Users/Admin/AppData/Roaming/npm/node_modules/@openai/codex/node_modules/@openai/codex-win32-x64/vendor/x86_64-pc-windows-msvc/bin/codex.exe';
const HOME = process.env.HP_CODEX_HOME || 'C:/Users/Admin/.codex-hp';   // 05/11: HP_CODEX_HOME=C:/Users/Admin/.codex-x20 = làn x20 (ChatGPT Pro của chủ dự án, đăng nhập trực tiếp)
const WORK = 'C:/Users/Admin/hp-world-work/openai';
function arg(n, d) { const i = process.argv.indexOf(`--${n}`); return i > 0 ? process.argv[i + 1] : d; }

const cwd = path.resolve(arg('cwd', ''));
const top = execFileSync('git', ['rev-parse', '--show-toplevel'], { cwd, encoding: 'utf8' }).trim().replace(/\\/g, '/');
if (!/hp-world-work\//i.test(top)) { console.error(`oa_codex: --cwd phải là worktree dưới hp-world-work (đang: ${top})`); process.exit(2); }
const task0 = arg('task-file') ? fs.readFileSync(arg('task-file'), 'utf8') : arg('task');
if (!task0) { console.error('oa_codex: thiếu --task / --task-file'); process.exit(2); }
let task;
try { task = guardText(task0, 'oa_codex'); } catch (e) { console.error(`oa_codex: ${e.message}`); process.exit(3); }
// 06/11 (KNOWLEDGE §8e #48): tác tử host từng chạy `find / -maxdepth 6 …` (tìm playwright-core/three) bằng find của Git trên Windows — quét cả ổ
// không bao giờ xong, mồ côi khi lệnh hết giờ (10 bản, 7–14 giờ, 77 % CPU). Luật chung đặt đầu mọi đề.
const HOST_RULES ='HOST RULES (Windows host, Git Bash): TESTS (08/11, overrides any spec line asking for the full suite): run node C:/Users/Admin/hp-world-work/box-attach/primer/test_select.mjs --base <your base branch, usually noibo> --run plus your new fails-on-base test, and report its TEST_SELECT line; never the whole suite (~47 min) — noibo runs it per merge (phaseD/noibo_ci.mjs). never scan the filesystem root or whole drives (no `find /`, `find C:/`, `dir /s C:\\`, `Get-ChildItem C:\\ -Recurse`). Locate packages with `node -e "console.log(require.resolve(\'<pkg>/package.json\'))"`, `npm ls <pkg>`, or search only inside the worktree / C:/Users/Admin/hp-world-work with -maxdepth ≤ 4. Every long command must have a timeout. Never scan C:/Users/Admin, /c/Users/Admin or ~ either (17/11: a home-wide find froze the laptop; gpuguard SCANGUARD kills such scans). Test deps live at C:/Users/Admin/hp-world-work/testdeps/server/node_modules and C:/Users/Admin/hp-world-work/testdeps/qa/node_modules (durable; noibo copies get wiped on merge) - junction them into your worktree (cmd /c mklink /J) instead of searching.\n\n';
task = HOST_RULES + task;
const tag = arg('tag', 'codex').replace(/[^\w.-]/g, '_');
const out = path.join(WORK, 'codex', `${new Date().toISOString().replace(/[:.]/g, '-')}-${tag}`);
fs.mkdirSync(path.dirname(out), { recursive: true });

const env = {};
for (const [k, v] of Object.entries(process.env)) if (!/^(ANTHROPIC_|CLAUDE|DEEPSEEK|OPENAI_|CODEX_|HPWORLD_GPU_LOCK)/i.test(k)) env[k] = v;
Object.assign(env, { CODEX_HOME: HOME, HPW_NO_PUSH: '1', HPW_NO_DEPLOY: '1' });
// Codex 0.162 KHÔNG có sandbox ghi trên Windows (tính năng windows sandbox: đã gỡ / đang phát triển) → workspace-write tụt về chỉ đọc.
// Chủ dự án 24/10/2026 chọn "chạy thẳng trên Windows": bỏ sandbox; hàng rào còn lại = worktree-only + HPW_NO_PUSH (hook) + HPW_NO_DEPLOY + đề có luật.
const SANDBOX = arg('sandbox', 'bypass');
// Luồng 3 (chủ dự án 25/10 duyệt): model "cx/…" đi qua bộ chuyển tiếp cục bộ của chủ dự án http://localhost:20127/v1 (API Responses, đã thử: tool call,
// 406k token ngữ cảnh, tác tử Codex sửa-test đạt). Không dùng khoá OpenAI; LP_KEY chỉ là giá trị giả cho bộ chuyển tiếp.
// Nhiều provider (chủ dự án 25/10 "sẽ cung nhiều api từ các provider chất lượng"): --model <model>@<provider> đọc C:/Users/Admin/.codex-hp/providers.json
// [{ "name": "abc", "base_url": "https://…/v1", "key_file": "C:/Users/Admin/.keys/abc.txt", "wire_api": "responses", "models": { "gpt-6.1-sol": "<tên model ở provider>" }, "max": 4 }]
// Khoá chỉ đọc từ key_file (KHÔNG in, KHÔNG commit). "cx/…" = provider cục bộ lp (giữ tương thích).
let MODEL = arg('model', 'gpt-6.1-sol');
let LOCAL = [];
if (MODEL.startsWith('cx/')) { LOCAL = ['-c', 'model_provider=lp', '-c', 'model_providers.lp={name="local",base_url="http://localhost:20127/v1",wire_api="responses",env_key="LP_KEY"}']; env.LP_KEY = 'local'; }
else if (MODEL.includes('@')) {
  const [m, pn] = MODEL.split('@');
  const P = JSON.parse(fs.readFileSync('C:/Users/Admin/.codex-hp/providers.json', 'utf8')).find((x) => x.name === pn);
  if (!P) { console.error(`oa_codex: không có provider ${pn}`); process.exit(2); }
  const key = P.key_file ? fs.readFileSync(P.key_file, 'utf8').trim() : 'none';
  const ek = 'PK_' + pn.toUpperCase().replace(/[^A-Z0-9]/g, '_');
  env[ek] = key;
  LOCAL = ['-c', `model_provider=${pn}`, '-c', `model_providers.${pn}={name="${pn}",base_url="${P.base_url}",wire_api="${P.wire_api || 'responses'}",env_key="${ek}"}`];
  MODEL = (P.models && P.models[m]) || m;
}
const args = ['exec', ...LOCAL, '-m', MODEL, ...(SANDBOX === 'bypass' ? ['--dangerously-bypass-approvals-and-sandbox'] : ['-s', SANDBOX]), '-C', cwd, '--json', '-o', out + '.last.md', '--skip-git-repo-check', '-'];
if (arg('add-dir')) args.splice(1, 0, '--add-dir', arg('add-dir'));
const t0 = Date.now();
const child = spawn(CODEX, args, { cwd, env, windowsHide: true });
child.stdin.on('error', () => {});
child.stdin.end(task, 'utf8');
const ev = fs.createWriteStream(out + '.jsonl');
let usage = null, buf = '';
// Giết cả cây tiến trình (tác tử hay để lại http.server/Chrome con giữ ống stdout → 'close' không bao giờ tới; sự cố sóng B Đợt 3, 24/10).
const killTree = () => { try { spawnSync('taskkill', ['/T', '/F', '/PID', String(child.pid)], { windowsHide: true }); } catch {} try { child.kill(); } catch {} };
let doneTimer = null, stuckAfterDone = false;
child.stdout.on('data', (d) => { ev.write(d); buf += d; let i; while ((i = buf.indexOf('\n')) >= 0) { const l = buf.slice(0, i); buf = buf.slice(i + 1);
  try { const j = JSON.parse(l); const u = j.usage || (j.msg && j.msg.info && j.msg.info.total_token_usage) || (j.payload && j.payload.usage); if (u) usage = u;
    // Lượt đã xong mà codex.exe không thoát (gặp 24/10 ở char-n1v3) → chờ 2 phút rồi dừng cả cây.
    if (j.type === 'turn.completed' && !doneTimer) doneTimer = setTimeout(() => { se += '\n[oa_codex] lượt xong nhưng không thoát — dừng cây'; stuckAfterDone = true; killTree(); }, 120000); } catch {} } });
let se = ''; child.stderr.on('data', (d) => (se += d));
const timer = setTimeout(() => { se += '\n[oa_codex] hết giờ — dừng'; killTree(); }, Number(arg('timeout-min', '180')) * 60000);
let finished = false;
// codex.exe đã thoát nhưng cháu còn giữ ống → sau 10 s tự kết thúc, đóng đầu ống của mình.
child.on('exit', (code) => setTimeout(() => { if (!finished) { child.stdout.destroy(); child.stderr.destroy(); finish(code); } }, 10000));
child.on('close', (code) => finish(code));
function finish(code) {
  if (finished) return; finished = true;
  clearTimeout(timer); clearTimeout(doneTimer); ev.end();
  if (stuckAfterDone && fs.existsSync(out + '.last.md')) code = 0; // lượt đã hoàn tất, chỉ là thoát kẹt (taskkill trả mã 1, không phải null)
  let last = ''; try { last = fs.readFileSync(out + '.last.md', 'utf8'); } catch {}
  fs.appendFileSync(path.join(WORK, 'codex_spend.jsonl'), JSON.stringify({ at: new Date().toISOString(), tag, model: arg('model', 'gpt-6.1-sol'), usage, ms: Date.now() - t0, code }) + '\n');
  const ok = code === 0 && !!last;
  console.log(JSON.stringify({ ok, ms: Date.now() - t0, usage, last: last.slice(0, 1500), out, ...(ok ? {} : { code, stderrTail: se.slice(-800) }) }));
  process.exitCode = ok ? 0 : 1;
  setTimeout(() => process.exit(process.exitCode), 3000).unref();
}
