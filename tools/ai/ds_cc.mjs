// ds_cc.mjs — chạy Claude Code (CLI `claude`) với mô hình DeepSeek, cấu hình TÁCH RIÊNG + hồ sơ quyền.
//   node tools/ai/ds_cc.mjs --profile read|research|test|edit --cwd <thư mục> --task "<việc>" | --task-file <tệp>
//        [--max-turns 60] [--budget 2] [--out <tệp JSON đầy đủ>] [--add-dir <thư mục chỉ đọc thêm>] [--no-lessons]
//   --no-lessons: KHÔNG tự ghi bài học vào hộp chờ của sổ tay (ds_fanout/ds_panel/ds_bestof dùng khi chạy song song —
//   nhiều tiến trình cùng ghi một tệp sẽ đè nhau; công cụ gom bài học vào JSON kết quả, Claude duyệt rồi ghi một lần).
// In ra stdout MỘT dòng JSON ngắn {ok, result, turns, ms, out}. Kết quả đầy đủ ở --out
// (mặc định C:/Users/Admin/hp-world-work/deepseek/cc/<thời điểm>.json).
// An toàn (owner: "đảm bảo an toàn 100% cho máy tôi"):
//  - CLAUDE_CONFIG_DIR riêng (C:/Users/Admin/.claude-ds): không dùng chung cài đặt/bộ nhớ/plugin/MCP với Claude của chủ dự án;
//    --setting-sources user + --strict-mcp-config (không MCP: không điều khiển máy/trình duyệt).
//  - Biến ANTHROPIC_* chỉ đặt cho tiến trình con này — KHÔNG đặt toàn máy.
//  - Quyền theo hồ sơ (--allowedTools); mọi công cụ khác bị từ chối (chế độ -p không hỏi được). Luôn cấm đọc bí mật.
//  - Hồ sơ edit: --cwd PHẢI là git worktree riêng, không phải checkout chính.
import fs from 'fs';
import path from 'path';
import { spawn, execFileSync } from 'child_process';
import { appendLessons, lessonsFromText } from './logbook.mjs';
import { guardText } from './ds_min.mjs';
import { waitOffPeak } from './ds_offpeak.mjs';

const MAIN = 'C:/Users/Admin/hp-world';
const CFG = 'C:/Users/Admin/.claude-ds';
const KEY_FILE = 'C:/Users/Admin/.deepseek/key';
const OUTDIR = 'C:/Users/Admin/hp-world-work/deepseek/cc';

const READ = ['Read', 'Grep', 'Glob', 'LS', 'TodoWrite', 'Task'];
const PROFILES = {
  read: READ,
  research: [...READ, 'WebSearch', 'WebFetch'],
  test: [...READ, 'Bash(node --check:*)', 'Bash(node --test:*)', 'Bash(node --import ./tests/net/register.mjs --test:*)', 'Bash(npm test)', 'Bash(npm run test:*)', 'Bash(git status:*)', 'Bash(git diff:*)', 'Bash(git log:*)', 'Bash(git show:*)'],
  edit: null,   // = test + Edit/Write/git add/commit (gán dưới)
};
PROFILES.edit = [...PROFILES.test, 'Edit', 'Write', 'MultiEdit', 'Bash(git add:*)', 'Bash(git commit:*)'];
// luôn cấm, mọi hồ sơ
const DENY = ['Bash(rm:*)', 'Bash(del:*)', 'Bash(rmdir:*)', 'Bash(git push:*)', 'Bash(git reset:*)', 'Bash(git clean:*)', 'Bash(git checkout:*)',
  'Bash(docker:*)', 'Bash(powershell:*)', 'Bash(pwsh:*)', 'Bash(cmd:*)', 'Bash(curl:*)', 'Bash(wget:*)', 'Bash(npm install:*)', 'Bash(npm i:*)',
  'Bash(env:*)', 'Bash(printenv:*)', 'Bash(set:*)', 'Bash(echo:*)', 'Bash(cat:*)', 'Bash(type:*)'];

function ensureConfig() {
  fs.mkdirSync(CFG, { recursive: true });
  const deny = [
    'Read(//c/Users/Admin/.deepseek/**)', 'Read(//C:/Users/Admin/.deepseek/**)', 'Read(~/.deepseek/**)',
    'Read(//c/Users/Admin/.claude/**)', 'Read(~/.claude/**)', 'Read(~/.ssh/**)', 'Read(~/.claude-ds/**)',
    'Read(**/.env)', 'Read(**/.env.*)', 'Read(**/server/data/**)', 'Read(**/*.pem)', 'Read(**/*.key)',
    'Read(//c/Users/Admin/hp-world-work/deepseek/exam/**)', 'Read(//C:/Users/Admin/hp-world-work/deepseek/exam/**)',
    'Edit(**/.git/**)', 'Write(**/.git/**)', ...DENY,
  ];
  fs.writeFileSync(path.join(CFG, 'settings.json'), JSON.stringify({ permissions: { deny, defaultMode: 'default' }, includeCoAuthoredBy: false, cleanupPeriodDays: 30 }, null, 2));
  fs.writeFileSync(path.join(CFG, 'CLAUDE.md'), `# Bạn là DeepSeek chạy trong Claude Code (cấu hình riêng của dự án Hải Phòng 3D)
- Claude (Anthropic) điều phối và chốt; bạn là thành viên đội. Viết tiếng Việt có dấu khi trả lời chủ dự án.
- LUÔN đọc docs/ai/SO_TAY_CHUNG.md (sổ tay chung Claude ⇄ DeepSeek) trước khi làm; tài liệu app: docs/ai/DS_HIEU_APP.md, KNOWLEDGE.md.
- Không đọc/gửi bí mật (.env, key, mã quản trị, token tunnel, mã mời) hay dữ liệu người chơi. Không xoá tệp. Không chạy Chrome/GPU.
- Chỉ khẳng định điều đã thấy trong mã; điều không chắc ghi "(chưa chắc)". Cuối mỗi việc, ghi 1–3 "bài học" ngắn cho sổ tay chung.
`);
}

function arg(name, def) { const i = process.argv.indexOf(`--${name}`); return i > 0 ? process.argv[i + 1] : def; }
const profile = arg('profile', 'read');
const cwd = path.resolve(arg('cwd', MAIN));
// CHỈ DeepSeek-V4.1-Flash (chủ dự án chốt 19/10). Mô hình khác → thoát lỗi, trừ khi CHỦ DỰ ÁN tự đặt HPW_OWNER_ALLOW_PRO=1.
const MODEL_ARG = arg('model', 'flash');
if (MODEL_ARG !== 'flash' && process.env.HPW_OWNER_ALLOW_PRO !== '1') { console.error(`ds_cc: chỉ dùng --model flash (DeepSeek-V4.1-Flash); nhận "${MODEL_ARG}" — chủ dự án cấm bản khác`); process.exit(2); }
const task0 = arg('task-file') ? fs.readFileSync(arg('task-file'), 'utf8') : arg('task');
const maxTurns = arg('max-turns', '60');
const out = arg('out', path.join(OUTDIR, `${new Date().toISOString().replace(/[:.]/g, '-')}.json`));
const addDir = arg('add-dir');
if (!PROFILES[profile]) throw new Error(`hồ sơ lạ: ${profile}`);
if (!task0) throw new Error('thiếu --task / --task-file');
// lá chắn: đề gửi DeepSeek KHÔNG được chứa bí mật (URL tunnel, mã mời, khoá…). Báo → thoát lỗi, KHÔNG gỡ-rồi-gửi.
let task;
try { task = guardText(task0, `đề ds_cc ${arg('tag', profile)}`); } catch (e) { console.error(`ds_cc: ${e.message}`); process.exit(3); }
if (profile === 'edit') {
  if (path.resolve(cwd).toLowerCase() === path.resolve(MAIN).toLowerCase()) throw new Error('hồ sơ edit không được chạy trong checkout chính — dùng git worktree riêng');
  const top = execFileSync('git', ['rev-parse', '--show-toplevel'], { cwd, encoding: 'utf8' }).trim();
  if (!/\.claude\/worktrees\/|hp-world-work\//i.test(top.replace(/\\/g, '/'))) throw new Error(`hồ sơ edit cần worktree trong .claude/worktrees hoặc hp-world-work (đang: ${top})`);
}
ensureConfig();
const key = fs.readFileSync(KEY_FILE, 'utf8').trim();
// --model flash (deepseek-flash, 1M ngữ cảnh). pro (deepseek-v4-pro) bị CẤM — chỉ chạy được khi chủ dự án đặt HPW_OWNER_ALLOW_PRO=1.
const MAIN_MODEL = MODEL_ARG === 'pro' ? 'deepseek-v4-pro' : 'deepseek-flash[1m]';

// môi trường sạch: bỏ mọi ANTHROPIC_*/CLAUDE*/DEEPSEEK* của phiên Claude hiện tại
const env = {};
for (const [k, v] of Object.entries(process.env)) if (!/^(ANTHROPIC_|CLAUDE|DEEPSEEK|HPWORLD_GPU_LOCK)/i.test(k)) env[k] = v;
Object.assign(env, {
  ANTHROPIC_BASE_URL: 'https://api.deepseek.com/anthropic', ANTHROPIC_AUTH_TOKEN: key,
  ANTHROPIC_MODEL: MAIN_MODEL, ANTHROPIC_DEFAULT_OPUS_MODEL: MAIN_MODEL, ANTHROPIC_DEFAULT_SONNET_MODEL: MAIN_MODEL,
  ANTHROPIC_DEFAULT_HAIKU_MODEL: 'deepseek-flash', CLAUDE_CODE_SUBAGENT_MODEL: 'deepseek-flash', CLAUDE_CODE_EFFORT_LEVEL: 'max',
  CLAUDE_CODE_AUTO_COMPACT_WINDOW: '786432', CLAUDE_CONFIG_DIR: CFG, CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: '1', DISABLE_TELEMETRY: '1', DISABLE_AUTOUPDATER: '1',
});
// Đề gửi qua STDIN, không qua dòng lệnh (21/10/2026: đề 37 nghìn ký tự vượt giới hạn dòng lệnh Windows ~32k → claude.exe chết sau
// 344 ms, 0 lượt, không báo lỗi; ds_bestof ghi ok:false). `claude -p` không kèm đối số thì đọc đề từ stdin.
const args = ['-p', '--output-format', 'json', '--max-turns', String(maxTurns), '--permission-mode', 'default',
  '--setting-sources', 'user', '--strict-mcp-config', '--allowedTools', PROFILES[profile].join(','), '--disallowedTools', [...DENY, ...(arg('deny') ? arg('deny').split(';').filter(Boolean) : [])].join(',')];
// --deny "Read(//c/Users/Admin/hp-world/**);Bash(git log:*)" — luật cấm thêm cho từng lần chạy (vd. bài thi: không cho xem đáp án)
if (addDir) args.push('--add-dir', addDir);
const budget = arg('budget'); if (budget) args.push('--max-budget-usd', budget);

// Giờ thấp điểm (chủ dự án 21/10/2026): chỉ bắt đầu khi đang thấp điểm và còn ≥ 20 phút tới cao điểm kế tiếp.
await waitOffPeak((m) => console.error(m), 20);
const t0 = Date.now();
const CLI = process.platform === 'win32' ? 'C:/Users/Admin/AppData/Roaming/npm/node_modules/@anthropic-ai/claude-code/bin/claude.exe' : 'claude';
const child = spawn(CLI, args, { cwd, env, shell: false, windowsHide: true });
child.stdin.on('error', () => {});   // tiến trình con chết sớm → EPIPE; lỗi thật nằm ở stderr/code
child.stdin.end(task, 'utf8');
let so = '', se = '';
child.stdout.on('data', (d) => (so += d)); child.stderr.on('data', (d) => (se += d));
child.on('close', (code) => {
  fs.mkdirSync(path.dirname(out), { recursive: true });
  let j = null; try { j = JSON.parse(so); } catch {}
  fs.writeFileSync(out, JSON.stringify({ profile, cwd, code, ms: Date.now() - t0, result: j, stderr: se.slice(-4000), raw: j ? undefined : so.slice(-20000) }, null, 2));
  const res = j?.result ?? so.slice(-1500);
  // sổ tay chung: bài học DeepSeek tự ghi (trường "lessons") → hộp chờ duyệt (Claude duyệt sau)
  let lessons = 0; if (!process.argv.includes('--no-lessons')) try { lessons = appendLessons(arg('tag', profile), 'deepseek', lessonsFromText(res)); } catch {}
  const ok = code === 0 && !j?.is_error;
  console.log(JSON.stringify({ ok, turns: j?.num_turns, ms: Date.now() - t0, chars: String(res).length, lessons, out, head: String(res).slice(0, 300), ...(ok ? {} : { code, stderrTail: se.slice(-400) }) }));
});
