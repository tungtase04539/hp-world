// cl_api.mjs — chạy Claude Code (CLI `claude -p`) tính tiền vào API KEY CLAUDE CONSOLE của chủ dự án (22/10/2026: 200 USD
// tín dụng tặng), KHÔNG đụng hạn mức gói Max của phiên chính. Dùng để chuyển việc nặng (sửa, gộp, đo) sang tín dụng API.
//   node tools/ai/cl_api.mjs --cwd <thư mục> --task-file <tệp> | --task "<việc>"
//        [--model opus|sonnet] [--max-turns 300] [--budget 25] [--tag tên] [--out <tệp JSON đầy đủ>] [--add-dir <thư mục>]
// In ra stdout MỘT dòng JSON {ok, cost, turns, ms, result(cắt ngắn), out}. Kết quả đầy đủ ở --out
// (mặc định C:/Users/Admin/hp-world-work/claude-api/runs/<thời điểm>-<tag>.json).
// An toàn:
//  - Key ở C:/Users/Admin/.anthropic/console_key (ngoài repo, KHÔNG in, KHÔNG commit); chỉ đặt ANTHROPIC_API_KEY cho tiến trình con.
//  - CLAUDE_CONFIG_DIR riêng (C:/Users/Admin/.claude-api); không MCP (--strict-mcp-config); không đọc key/.env; không push/deploy.
//  - Sổ chi C:/Users/Admin/hp-world-work/claude-api/spend.jsonl: tổng ≥ --cap (mặc định 190 USD) → TỪ CHỐI chạy; mỗi lượt có
//    --max-budget-usd (mặc định 25).
import fs from 'fs';
import path from 'path';
import { spawn } from 'child_process';
import { fileURLToPath } from 'url';
import { guardText } from './ds_min.mjs';

const KEY_FILE = 'C:/Users/Admin/.anthropic/console_key';
const CFG = 'C:/Users/Admin/.claude-api';
const WORK = 'C:/Users/Admin/hp-world-work/claude-api';
const LEDGER = path.join(WORK, 'spend.jsonl');
const MODELS = { opus: 'claude-opus-5-5', sonnet: 'claude-sonnet-5-5' };
const DENY = ['Bash(git push:*)', 'Bash(node tools/deploy_pages.mjs:*)', 'Bash(npx wrangler:*)', 'Bash(npx --yes wrangler:*)', 'Bash(wrangler:*)',
  'Bash(git reset --hard:*)', 'Bash(git clean:*)', 'Bash(git checkout dot3:*)', 'Bash(docker:*)', 'Bash(rm -rf /:*)', 'Bash(rm -rf ~:*)',
  'Bash(printenv:*)', 'Bash(env)', 'Bash(set)',
  'Read(//c/Users/Admin/.anthropic/**)', 'Read(//c/Users/Admin/.deepseek/**)', 'Read(**/.env)', 'Read(**/.env.*)', 'Read(**/server/data/**)',
  'Read(**/*.pem)', 'Read(**/*.key)'];
const ALLOW = ['Bash', 'Read', 'Edit', 'Write', 'MultiEdit', 'Glob', 'Grep', 'LS', 'TodoWrite', 'Task', 'NotebookEdit'];

function arg(name, def) { const i = process.argv.indexOf(`--${name}`); return i > 0 ? process.argv[i + 1] : def; }
export function spent() {
  if (!fs.existsSync(LEDGER)) return 0;
  return fs.readFileSync(LEDGER, 'utf8').split('\n').filter(Boolean).reduce((s, l) => { try { return s + (JSON.parse(l).cost || 0); } catch { return s; } }, 0);
}

function ensureConfig() {
  fs.mkdirSync(CFG, { recursive: true });
  fs.writeFileSync(path.join(CFG, 'settings.json'), JSON.stringify({ permissions: { deny: DENY, defaultMode: 'default' }, includeCoAuthoredBy: false, cleanupPeriodDays: 30 }, null, 2));
}

if (process.argv[1] && path.resolve(process.argv[1]).toLowerCase() === fileURLToPath(import.meta.url).toLowerCase()) {
  if (process.argv.includes('--spent')) { console.log(JSON.stringify({ spent: +spent().toFixed(4) })); process.exit(0); }
  const cwd = path.resolve(arg('cwd', 'C:/Users/Admin/hp-world'));
  const model = MODELS[arg('model', 'opus')];
  if (!model) { console.error('cl_api: --model opus|sonnet'); process.exit(2); }
  const task0 = arg('task-file') ? fs.readFileSync(arg('task-file'), 'utf8') : arg('task');
  if (!task0) { console.error('cl_api: thiếu --task / --task-file'); process.exit(2); }
  let task;
  try { task = guardText(task0, `đề cl_api ${arg('tag', '')}`); } catch (e) { console.error(`cl_api: ${e.message}`); process.exit(3); }
  const cap = Number(arg('cap', '190')), used = spent();
  if (used >= cap) { console.error(`cl_api: đã chi ${used.toFixed(2)} USD ≥ trần ${cap} — TỪ CHỐI`); process.exit(4); }
  const budget = String(Math.min(Number(arg('budget', '25')), cap - used));
  const tag = arg('tag', 'run').replace(/[^\w.-]/g, '_');
  // --allow-docker: bỏ cấm `docker` cho lượt này (đo tải máy chủ ở chế độ thử -TestMode); máy chủ thật vẫn do phiên chính quản.
  if (process.argv.includes('--allow-docker')) DENY.splice(DENY.indexOf('Bash(docker:*)'), 1);
  const out = arg('out', path.join(WORK, 'runs', `${new Date().toISOString().replace(/[:.]/g, '-')}-${tag}.json`));
  ensureConfig();
  const key = fs.readFileSync(KEY_FILE, 'utf8').trim();
  const env = {};
  for (const [k, v] of Object.entries(process.env)) if (!/^(ANTHROPIC_|CLAUDE|DEEPSEEK|HPWORLD_GPU_LOCK)/i.test(k)) env[k] = v;
  Object.assign(env, {
    ANTHROPIC_API_KEY: key, ANTHROPIC_MODEL: model, CLAUDE_CODE_SUBAGENT_MODEL: MODELS.sonnet, CLAUDE_CONFIG_DIR: CFG,
    CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: '1', DISABLE_TELEMETRY: '1', DISABLE_AUTOUPDATER: '1',
  });
  // đề qua STDIN (đề dài vượt giới hạn dòng lệnh Windows ~32k — bài học ds_cc 21/10)
  const args = ['-p', '--output-format', 'json', '--model', model, '--max-turns', arg('max-turns', '300'), '--max-budget-usd', budget,
    '--permission-mode', 'default', '--setting-sources', 'user', '--strict-mcp-config',
    '--allowedTools', ALLOW.join(','), '--disallowedTools', DENY.join(',')];
  if (arg('add-dir')) args.push('--add-dir', arg('add-dir'));
  // Advisor tool (beta advisor-tool-2026-03-01; Claude Code: cờ --advisor): executor rẻ hỏi model mạnh hơn lấy kế hoạch/chỉnh hướng
  // giữa chừng, cùng 1 request. Mặc định: executor sonnet → advisor opus (Sonnet $2/$10 + vài lượt Opus $4/$20 thay vì Opus cả bài);
  // executor opus → không advisor (Opus tự đủ; tài liệu: nhắc gọi advisor còn làm Opus kém đi chút). `--advisor none|opus|fable`.
  const advisor = arg('advisor', arg('model', 'opus') === 'sonnet' ? 'opus' : 'none');
  if (advisor !== 'none') { args.push('--advisor', advisor); env.CLAUDE_CODE_ENABLE_EXPERIMENTAL_ADVISOR_TOOL = '1'; }
  const CLI = process.platform === 'win32' ? 'C:/Users/Admin/AppData/Roaming/npm/node_modules/@anthropic-ai/claude-code/bin/claude.exe' : 'claude';
  const t0 = Date.now();
  const child = spawn(CLI, args, { cwd, env, shell: false, windowsHide: true });
  child.stdin.on('error', () => {});
  child.stdin.end(task, 'utf8');
  let so = '', se = '';
  child.stdout.on('data', (d) => (so += d)); child.stderr.on('data', (d) => (se += d));
  child.on('close', (code) => {
    fs.mkdirSync(path.dirname(out), { recursive: true });
    let j = null; try { j = JSON.parse(so); } catch {}
    const cost = j && typeof j.total_cost_usd === 'number' ? j.total_cost_usd : 0;
    fs.appendFileSync(LEDGER, JSON.stringify({ at: new Date().toISOString(), tag, model, advisor, cost, turns: j && j.num_turns, ms: Date.now() - t0, code }) + '\n');
    fs.writeFileSync(out, JSON.stringify({ code, json: j, stdout: j ? undefined : so.slice(-20000), stderrTail: se.slice(-4000) }, null, 1));
    const ok = code === 0 && j && !j.is_error;
    console.log(JSON.stringify({ ok, cost: +cost.toFixed(4), spentTotal: +(used + cost).toFixed(2), turns: j && j.num_turns, ms: Date.now() - t0,
      result: j && typeof j.result === 'string' ? j.result.slice(0, 1500) : null, out, ...(ok ? {} : { code, stderrTail: se.slice(-800) }) }));
    process.exitCode = ok ? 0 : 1;
  });
}
