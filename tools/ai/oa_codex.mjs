// oa_codex.mjs — chạy tác tử viết mã OpenAI Codex CLI (model gpt-6-sol, key chủ dự án) làm VIỆC CHÍNH (chủ dự án 24/10/2026:
// "tôi muốn nó có thể xử lí chính luôn, nó khá mạnh"). Song song với cl_api.mjs (Claude) và ds_cc.mjs (DeepSeek).
//   node tools/ai/oa_codex.mjs --cwd <worktree> --task-file <đề> [--model gpt-6-sol] [--tag tên] [--timeout-min 180] [--add-dir <dir>]
// In MỘT dòng JSON {ok, ms, usage, last, out}. Câu trả lời cuối: <out>.last.md; sự kiện: <out>.jsonl.
// Hàng rào:
//  - HPW_CODEX_BIN selects the installed CLI; phaseD/env.mjs selects its account
//    and work roots: ~/.codex-mac + codex on Mac; ~/.codex-hp + pinned npm exe on Windows.
//  - HPW_NO_PUSH=1 (git hook pre-push của repo chặn) + HPW_NO_DEPLOY=1 (tools/deploy_pages.mjs chặn). Không truyền key Claude/DeepSeek.
//  - --cwd PHẢI là worktree dưới hp-world-work (không chạy trong checkout chính).
//  - Đề qua stdin; lá chắn bí mật guardText; sổ HPW_WORK/openai/codex_spend.jsonl.
import fs from 'fs';
import path from 'path';
import { spawn, spawnSync, execFileSync } from 'child_process';
import { guardText } from './ds_min.mjs';
import { StringDecoder } from 'node:string_decoder';
import { createUsageJournal } from './codex_usage_journal.mjs';
import { HPW_WORK, HPW_CODEX_BIN, resolveAccount, MAC_HOST_RULES } from '../../phaseD/env.mjs';

const CODEX = HPW_CODEX_BIN;
const ACCOUNT_HOME = process.env.HP_CODEX_HOME || resolveAccount(process.env.HPW_CODEX_LANE || 'mac').home;
const WORK = path.join(HPW_WORK, 'openai');
function arg(n, d) { const i = process.argv.indexOf(`--${n}`); return i > 0 ? process.argv[i + 1] : d; }

const cwd = path.resolve(arg('cwd', ''));
const top = execFileSync('git', ['rev-parse', '--show-toplevel'], { cwd, encoding: 'utf8', timeout: 15000 }).trim();
const relative = path.relative(path.resolve(HPW_WORK), path.resolve(top));
if (!relative || relative === '..' || relative.startsWith('..' + path.sep) || path.isAbsolute(relative)) { console.error('oa_codex: --cwd must be a worktree under HPW_WORK'); process.exit(2); }
const task0 = arg('task-file') ? fs.readFileSync(arg('task-file'), 'utf8') : arg('task');
if (!task0) { console.error('oa_codex: thiếu --task / --task-file'); process.exit(2); }
let task;
try { task = (process.platform === 'darwin' ? MAC_HOST_RULES : '') + guardText(task0, 'oa_codex'); } catch (e) { console.error(`oa_codex: ${e.message}`); process.exit(3); }
const tag = arg('tag', 'codex').replace(/[^\w.-]/g, '_');
const out = path.join(WORK, 'codex', `${new Date().toISOString().replace(/[:.]/g, '-')}-${tag}`);
fs.mkdirSync(path.dirname(out), { recursive: true });

const env = {};
for (const [k, v] of Object.entries(process.env)) if (!/^(ANTHROPIC_|CLAUDE|DEEPSEEK|OPENAI_|CODEX_|HPWORLD_GPU_LOCK)/i.test(k)) env[k] = v;
Object.assign(env, { CODEX_HOME: ACCOUNT_HOME, HPW_NO_PUSH: '1', HPW_NO_DEPLOY: '1' });
// Codex 0.162 KHÔNG có sandbox ghi trên Windows (tính năng windows sandbox: đã gỡ / đang phát triển) → workspace-write tụt về chỉ đọc.
// Chủ dự án 24/10/2026 chọn "chạy thẳng trên Windows": bỏ sandbox; hàng rào còn lại = worktree-only + HPW_NO_PUSH (hook) + HPW_NO_DEPLOY + đề có luật.
const SANDBOX = arg('sandbox', 'bypass');
const args = ['exec', '-m', arg('model', 'gpt-6.1-sol'), ...(SANDBOX === 'bypass' ? ['--dangerously-bypass-approvals-and-sandbox'] : ['-s', SANDBOX]), '-C', cwd, '--json', '-o', out + '.last.md', '--skip-git-repo-check', '-'];
if (arg('add-dir')) args.splice(1, 0, '--add-dir', arg('add-dir'));
const t0 = Date.now();
let child, ev, journal, journalFailed = false;
let usage = null, buf = '', se = '';
let timer = null, doneTimer = null, stuckAfterDone = false, aborted = false, finished = false;
let parserEnded = false, discardLine = false;
let turnFailed = false;
const decoder = new StringDecoder('utf8');
const MAX_EVENT_BYTES = 1024 * 1024;
function journalFailure(e) {
  if (journalFailed) return;
  journalFailed = true;
  // Do not put a provider event or an IO exception's path/content in the result.
  se += `\n[oa_codex] usage journal failed (${e?.code === 'EEXIST' ? 'collision' : 'persistence'})`;
  if (child) killTree();
}
function note(code) { try { journal?.diagnostic(code); } catch (e) { journalFailure(e); } }
function eventLine(line, final = false) {
  if (!line.trim()) return;
  let j;
  try { j = JSON.parse(line); } catch { note(final ? 'incomplete_event' : 'invalid_event_json'); return; }
  const u = j?.usage || (j?.msg && j.msg.info && j.msg.info.total_token_usage) || (j?.payload && j.payload.usage);
  if (u) usage = u; // Preserve the legacy latest-object contract, including unknown semantics.
  if (j?.type === 'turn.failed') turnFailed = true;
  try { journal?.observe(j); } catch (e) { journalFailure(e); }
  // Lượt đã xong mà codex.exe không thoát (gặp 24/10 ở char-n1v3) → chờ 2 phút rồi dừng cả cây.
  if (j?.type === 'turn.completed' && !doneTimer) doneTimer = setTimeout(() => { se += '\n[oa_codex] lượt xong nhưng không thoát — dừng cây'; stuckAfterDone = true; killTree(); }, 120000);
}
function parseChunk(text) {
  let start = 0;
  while (start < text.length) {
    const end = text.indexOf('\n', start);
    const part = text.slice(start, end < 0 ? text.length : end);
    if (!discardLine) {
      if (Buffer.byteLength(buf) + Buffer.byteLength(part) > MAX_EVENT_BYTES) {
        buf = ''; discardLine = true; note('stream_line_too_long');
      } else buf += part;
    }
    if (end < 0) break;
    if (!discardLine) eventLine(buf);
    buf = ''; discardLine = false; start = end + 1;
  }
}
function drainParser() {
  if (parserEnded) return;
  parserEnded = true;
  parseChunk(decoder.end());
  if (!discardLine) eventLine(buf, true);
  buf = '';
}
// Giết cả cây tiến trình (tác tử hay để lại http.server/Chrome con giữ ống stdout → 'close' không bao giờ tới; sự cố sóng B Đợt 3, 24/10).
const killTree = () => {
  if (!Number.isSafeInteger(child?.pid) || child.pid <= 1) return;
  if (process.platform === 'win32') {
    try { spawnSync('taskkill', ['/T', '/F', '/PID', String(child.pid)], { windowsHide: true, timeout: 10000 }); } catch {}
  } else {
    try { process.kill(-child.pid, 'SIGKILL'); } catch (e) { if (e.code !== 'ESRCH') throw e; }
  }
  try { child.kill(); } catch {}
};
try {
  // Exclusive durable start BEFORE spawn, stdin, or truncation of the raw log.
  journal = createUsageJournal({ path: out + '.usage.jsonl', io: fs, now: () => Date.now() });
} catch (e) { journalFailure(e); }
if (journalFailed) finish(null);
else {
  ev = fs.createWriteStream(out + '.jsonl');
  child = spawn(CODEX, args, { cwd, env, windowsHide: true, detached: process.platform !== 'win32' });
  child.stdin.on('error', () => {});
  child.stdout.on('data', (d) => { if (parserEnded) return; parseChunk(decoder.write(d)); ev.write(d); });
  child.stdout.on('end', drainParser);
  child.stderr.on('data', (d) => (se += d));
  timer = setTimeout(() => { se += '\n[oa_codex] hết giờ — dừng'; aborted = true; killTree(); }, Number(arg('timeout-min', '180')) * 60000);
  // codex.exe đã thoát nhưng cháu còn giữ ống → sau 10 s tự kết thúc, đóng đầu ống của mình.
  child.on('exit', (code, signal) => {
    if (signal && !stuckAfterDone) aborted = true;
    // Exit can precede a final queued data event: only the bounded fallback/close
    // drains an unterminated line. Complete newline records are already fsynced.
    setTimeout(() => { if (!finished) { child.stdout.destroy(); child.stderr.destroy(); finish(code); } }, 10000);
  });
  child.on('close', (code, signal) => { if (signal && !stuckAfterDone) aborted = true; finish(code); });
  child.on('error', () => { se += '\n[oa_codex] child spawn failed'; finish(null); });
  child.stdin.end(task, 'utf8');
}
function finish(code) {
  if (finished) return; finished = true;
  drainParser();
  clearTimeout(timer); clearTimeout(doneTimer); ev?.end();
  if (stuckAfterDone && fs.existsSync(out + '.last.md') && !turnFailed && !aborted && !journalFailed) code = 0; // lượt đã hoàn tất, chỉ là thoát kẹt (taskkill trả mã 1, không phải null)
  let last = ''; if (child) { try { last = fs.readFileSync(out + '.last.md', 'utf8'); } catch {} }
  if (journalFailed && code === 0) code = 1;
  let spendFailed = false;
  try {
    fs.appendFileSync(path.join(WORK, 'codex_spend.jsonl'), JSON.stringify({ at: new Date().toISOString(), tag, model: arg('model', 'gpt-6.1-sol'), usage, ms: Date.now() - t0, code }) + '\n');
  } catch {
    // Include spend persistence in the decision before writing the terminal.
    spendFailed = true;
    se += '\n[oa_codex] legacy spend append failed';
  }
  const state = aborted ? 'aborted'
    : journalFailed || spendFailed || turnFailed || (code !== 0 && code !== null) || (code === 0 && !last) ? 'failed'
      : code === 0 && last ? 'completed' : 'unknown';
  try { journal?.terminal({ state, code }); }
  catch (e) { journalFailure(e); }
  const ok = state === 'completed' && !journalFailed;
  if (turnFailed) se += '\n[oa_codex] turn failed';
  if (aborted) se += '\n[oa_codex] cancelled';
  console.log(JSON.stringify({ ok, ms: Date.now() - t0, usage, last: last.slice(0, 1500), out, ...(ok ? {} : { code: code === 0 ? 1 : code, stderrTail: se.slice(-800) }) }));
  process.exitCode = ok ? 0 : 1;
  setTimeout(() => process.exit(process.exitCode), 3000).unref();
}
