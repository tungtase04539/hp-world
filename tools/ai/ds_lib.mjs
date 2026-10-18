// ds_lib.mjs — thư viện chung cho các công cụ điều phối DeepSeek (ds_fanout / ds_panel / ds_bestof). Không phụ thuộc npm.
// Rút từ bộ đo C:/Users/Admin/hp-world-work/collab/bench/lib.mjs (đã chạy thật 27 lần, 18/10/2026). Xem docs/ai/PHOI_HOP.md.
//  - runDsCc(): MỘT lần DeepSeek chạy trong Claude Code (tools/ai/ds_cc.mjs), LUÔN --model flash (DeepSeek-V4.1-Flash; chủ dự
//    án chỉ cho dùng bản này). Script ds_cc thay được bằng opts.dsCc hoặc env DS_CC_SCRIPT (test dùng bản giả, không mạng).
//  - Đề gửi DeepSeek LUÔN qua ds_min.guardText (lá chắn bí mật) trước khi spawn; lá chắn báo → việc hỏng, KHÔNG gửi.
//  - pool(): chạy song song có trần. prepWorkdir(): bản sao riêng (git worktree MẶC ĐỊNH, hoặc copy chỉ tệp git theo dõi)
//    cho hồ sơ edit; TỪ CHỐI nếu bản sao sẽ chứa bí mật (secretPath).
//  - extractJson(), usageFromCc(), costUsd(), diffStat(), tapSummary(), runCmd(), splitCmd(), parseArgs().
import fs from 'fs';
import path from 'path';
import { spawn, execFileSync } from 'child_process';
import { fileURLToPath } from 'url';
import { guardText } from './ds_min.mjs';

export const HERE = path.dirname(fileURLToPath(import.meta.url));
export const DS_CC = path.join(HERE, 'ds_cc.mjs');
export const WORK = 'C:/Users/Admin/hp-world-work/collab';

// ---- giá DeepSeek V4.1-Flash, USD / 1M token, thấp điểm: [cache hit, cache miss, output]; cao điểm ×2 ----
export const PRICE = { hit: 0.003, miss: 0.15, out: 0.6 };
export function isPeak(d = new Date()) {   // 01–04 và 06–10 UTC, thứ Hai–Sáu
  const h = d.getUTCHours(), wd = d.getUTCDay();
  return wd >= 1 && wd <= 5 && ((h >= 1 && h < 4) || (h >= 6 && h < 10));
}
// usage từ tệp --out của ds_cc ({result: <JSON của claude -p>}): cacheRead→hit, input+cacheCreation→miss, output→out
export function usageFromCc(full) {
  const r = full?.result || {};
  const u = { hit: 0, miss: 0, out: 0 };
  const mu = r.modelUsage && Object.values(r.modelUsage);
  if (mu && mu.length) for (const m of mu) { u.hit += m.cacheReadInputTokens || 0; u.miss += (m.inputTokens || 0) + (m.cacheCreationInputTokens || 0); u.out += m.outputTokens || 0; }
  else if (r.usage) { u.hit = r.usage.cache_read_input_tokens || 0; u.miss = (r.usage.input_tokens || 0) + (r.usage.cache_creation_input_tokens || 0); u.out = r.usage.output_tokens || 0; }
  return u;
}
export function costUsd(u, startedAt = new Date()) {
  const m = isPeak(new Date(startedAt)) ? 2 : 1;
  return +((m * (u.hit * PRICE.hit + u.miss * PRICE.miss + u.out * PRICE.out)) / 1e6).toFixed(5);
}
export const addUsage = (a, b) => ({ hit: a.hit + (b?.hit || 0), miss: a.miss + (b?.miss || 0), out: a.out + (b?.out || 0) });
export const sumUsage = (list) => list.reduce((a, x) => addUsage(a, x?.usage), { hit: 0, miss: 0, out: 0 });

// ---- tiện ích nhỏ ----
export const readJson = (p) => JSON.parse(fs.readFileSync(p, 'utf8'));
export const writeJson = (p, o) => { fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, JSON.stringify(o, null, 2)); };
export const stamp = (d = new Date()) => d.toISOString().replace(/[-:]/g, '').replace(/\..*/, '').replace('T', '_');
export const slug = (s) => String(s).replace(/[^A-Za-z0-9_.-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'job';

// parseArgs(['--k','3','--dry','--x=1','--a','p','--a','q']) → {k:'3', dry:true, x:'1', a:['p','q'], _:[]}
// (cờ lặp lại → mảng; dùng list(o.a) để luôn nhận mảng)
export function parseArgs(argv = process.argv.slice(2)) {
  const o = { _: [] };
  const put = (k, v) => { o[k] = k in o ? [].concat(o[k], v) : v; };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (!a.startsWith('--')) { o._.push(a); continue; }
    const eq = a.indexOf('=');
    if (eq > 0) { put(a.slice(2, eq), a.slice(eq + 1)); continue; }
    const k = a.slice(2), n = argv[i + 1];
    if (n === undefined || n.startsWith('--')) put(k, true); else { put(k, n); i++; }
  }
  return o;
}
export const list = (v) => (v === undefined || v === null || v === false ? [] : [].concat(v));

// "node --test \"a b.js\" x" → ['node','--test','a b.js','x'] (không qua shell; nháy đơn/kép)
export function splitCmd(s) {
  const out = []; let cur = '', q = null, has = false;
  for (const c of String(s)) {
    if (q) { if (c === q) q = null; else cur += c; continue; }
    if (c === '"' || c === "'") { q = c; has = true; continue; }
    if (/\s/.test(c)) { if (has || cur) out.push(cur); cur = ''; has = false; continue; }
    cur += c;
  }
  if (q) throw new Error(`splitCmd: thiếu dấu nháy đóng trong: ${s}`);
  if (has || cur) out.push(cur);
  return out;
}

// chạy lệnh (không shell), gom stdout+stderr; hết giờ → giết cả cây tiến trình (Windows: taskkill /T).
// BẪY: chạy "node --test" con từ BÊN TRONG một node --test thì biến NODE_TEST_CONTEXT làm tiến trình con báo cáo kiểu
// test con và THOÁT 0 dù có test hỏng → luôn bỏ biến này khỏi môi trường con.
export function runCmd(cmd, args = [], { cwd, timeoutMs = 20 * 60_000, env } = {}) {
  if (cmd === 'node') cmd = process.execPath;
  env = { ...(env || process.env) }; delete env.NODE_TEST_CONTEXT;
  return new Promise((resolve) => {
    const t0 = Date.now();
    let ch;
    try { ch = spawn(cmd, args, { cwd, env, windowsHide: true, shell: false }); } catch (e) { resolve({ code: -1, out: String(e), ms: 0, timedOut: false }); return; }
    let out = '', timedOut = false;
    ch.stdout.on('data', (d) => (out += d)); ch.stderr.on('data', (d) => (out += d));
    const to = setTimeout(() => {
      timedOut = true;
      try { if (process.platform === 'win32') execFileSync('taskkill', ['/PID', String(ch.pid), '/T', '/F'], { stdio: 'ignore' }); else ch.kill('SIGKILL'); } catch { /* đã thoát */ }
    }, timeoutMs);
    ch.on('error', (e) => { clearTimeout(to); resolve({ code: -1, out: out + String(e), ms: Date.now() - t0, timedOut }); });
    ch.on('close', (code) => { clearTimeout(to); resolve({ code, out, ms: Date.now() - t0, timedOut }); });
  });
}
export const runCmdLine = (line, opts) => { const [c, ...a] = splitCmd(line); return runCmd(c, a, opts); };

// pool(items, limit, fn(item, i)) → kết quả theo đúng thứ tự; tối đa `limit` fn chạy cùng lúc; lỗi của một fn → {error}
export async function pool(items, limit, fn) {
  const res = new Array(items.length); let next = 0;
  const lim = Math.max(1, Math.min(+limit || 1, items.length || 1));
  async function worker() {
    while (next < items.length) {
      const i = next++;
      try { res[i] = await fn(items[i], i); } catch (e) { res[i] = { error: String(e?.message || e) }; }
    }
  }
  await Promise.all(Array.from({ length: lim }, worker));
  return res;
}

// ---- JSON cuối trong câu trả lời của mô hình (khối ```json trước, rồi mọi {...} cân bằng; lấy cái CUỐI có `key`) ----
function balancedAt(s, i) {
  let depth = 0, inStr = false, esc = false;
  for (let j = i; j < s.length; j++) {
    const c = s[j];
    if (inStr) { if (esc) esc = false; else if (c === '\\') esc = true; else if (c === '"') inStr = false; continue; }
    if (c === '"') inStr = true; else if (c === '{') depth++; else if (c === '}' && --depth === 0) return s.slice(i, j + 1);
  }
  return null;
}
export function extractJson(text, key) {
  const s = String(text || '');
  const ok = (o) => o && typeof o === 'object' && !Array.isArray(o) && (!key || key in o);
  for (const m of [...s.matchAll(/```(?:json)?\s*([\s\S]*?)```/g)].reverse()) { try { const o = JSON.parse(m[1]); if (ok(o)) return o; } catch { /* khối khác */ } }
  let best = null;
  for (let i = s.indexOf('{'); i >= 0; i = s.indexOf('{', i + 1)) {
    const c = balancedAt(s, i); if (!c) continue;
    try { const o = JSON.parse(c); if (ok(o)) { best = o; i += c.length - 1; } } catch { /* thử { bên trong */ }
  }
  return best;
}

// ---- tóm tắt node --test (reporter TAP) ----
export function tapSummary(out) {
  const num = (k) => { const m = [...String(out).matchAll(new RegExp(`^# ${k} (\\d+)`, 'gm'))].pop(); return m ? +m[1] : null; };
  const failed = [...String(out).matchAll(/^\s*not ok \d+ - (.*)$/gm)].map((m) => m[1].trim());
  return { tests: num('tests'), pass: num('pass'), fail: num('fail'), skipped: num('skipped'), failed: [...new Set(failed)].slice(0, 40) };
}

// ---- bản sao làm việc riêng cho mỗi lần DeepSeek sửa mã ----
// BẪY (phản biện 19/10): bản sao edit chạy được "node --test <tệp DeepSeek viết>" → tệp đó đọc được MỌI thứ trong cây
// (deny Read của Claude Code không áp cho tiến trình con). Vì vậy bản sao KHÔNG BAO GIỜ được chứa bí mật:
//  - mode 'worktree' (MẶC ĐỊNH): git worktree add --detach dest ref → chỉ tệp đã commit ở ref (.env, server/data thật đều
//    bị gitignore nên không có). copyPaths (vd. server/node_modules) chép THẬT, không junction.
//  - mode 'copy': repo git → chỉ tệp `git ls-files --cached --others --exclude-standard` (bỏ mọi tệp bị gitignore) + thư mục
//    .git (để diff được) + copyPaths; thư mục không phải git → chép cả cây. src có .git là TỆP (worktree/submodule) → từ chối
//    (chép .git dạng tệp sẽ trỏ bản sao về index của src).
//  - Mọi mode: liệt kê TRƯỚC, gặp đường dẫn secretPath() → NÉM LỖI, chưa tạo gì. exclude: tiền tố tương đối bỏ qua.
// Không bao giờ ghi đè: dest đã tồn tại → lỗi. Không có hàm xoá (dọn tay khi cần).

// secretPath(rel) → lý do (chuỗi) nếu đường dẫn là bí mật/dữ liệu người chơi, ngược lại null. Ngoại lệ có chủ đích:
// .env.example/.env.sample (mẫu), server/data/filter/ (danh sách từ lọc ĐÃ commit), node_modules/ (chứng chỉ test của gói).
export function secretPath(rel) {
  const p = String(rel).replace(/\\/g, '/').replace(/^\.\//, '');
  if (/(^|\/)node_modules\//i.test(p)) return null;
  if (/(^|\/)\.env(\.[^/]*)?$/i.test(p) && !/(^|\/)\.env\.(example|sample)$/i.test(p)) return '.env';
  if (/(^|\/)server\/data\//i.test(p) && !/(^|\/)server\/data\/filter\//i.test(p)) return 'server/data';
  if (/\.(pem|key|p12|pfx)$/i.test(p)) return 'khoá/chứng chỉ';
  if (/(^|\/)id_(rsa|ed25519|ecdsa|dsa)(\.|$)/i.test(p)) return 'khoá ssh';
  return null;
}
const posix = (p) => String(p).replace(/\\/g, '/');
function walk(root, rel = '') {   // mọi tệp dưới root/rel (tương đối theo root, dạng a/b); bỏ .git; không theo symlink
  const abs = rel ? path.join(root, rel) : root;
  if (!fs.lstatSync(abs).isDirectory()) return [posix(rel)];
  const out = [];
  for (const e of fs.readdirSync(abs, { withFileTypes: true })) {
    if (e.name === '.git') continue;
    const r = rel ? `${rel}/${e.name}` : e.name;
    if (e.isDirectory()) out.push(...walk(root, r)); else out.push(posix(r));
  }
  return out;
}
function assertNoSecrets(files, where) {
  const bad = files.map((f) => [f, secretPath(f)]).filter(([, why]) => why);
  if (bad.length) {
    const list5 = bad.slice(0, 5).map(([f, w]) => `${f} [${w}]`).join(', ');
    throw new Error(`prepWorkdir: bản sao sẽ chứa bí mật (${where}): ${list5}${bad.length > 5 ? ` … (+${bad.length - 5})` : ''} — dùng exclude hoặc mode 'worktree'`);
  }
}
export function prepWorkdir({ src, dest, mode = 'worktree', ref = 'HEAD', copyPaths = [], exclude = [] }) {
  if (!src || !dest) throw new Error('prepWorkdir: thiếu src/dest');
  if (fs.existsSync(dest)) throw new Error(`prepWorkdir: đã tồn tại ${dest}`);
  const cps = (copyPaths || []).map((p) => posix(p).replace(/^\.\//, '').replace(/\/+$/, '')).filter(Boolean);
  const exPre = (exclude || []).map((e) => posix(e).replace(/^\.\//, '').replace(/\/+$/, '').toLowerCase()).filter(Boolean);
  const kept = (f) => !exPre.some((e) => f.toLowerCase() === e || f.toLowerCase().startsWith(e + '/'));
  // copyPaths: liệt kê để kiểm (đường dẫn trong node_modules được secretPath coi là an toàn → khỏi duyệt hàng nghìn tệp)
  const extra = cps.filter((p) => kept(p) && fs.existsSync(path.join(src, p)) && !/(^|\/)node_modules(\/|$)/i.test(p))
    .flatMap((p) => walk(src, p)).filter(kept);
  const git = (...a) => execFileSync('git', ['-C', src, ...a], { encoding: 'utf8', maxBuffer: 256 << 20, stdio: ['ignore', 'pipe', 'ignore'] });
  if (mode === 'worktree') {
    const tracked = git('ls-tree', '-r', '-z', '--name-only', ref).split('\0').filter(Boolean);
    assertNoSecrets([...tracked, ...extra], `worktree ${ref}`);
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    execFileSync('git', ['-C', src, 'worktree', 'add', '--detach', dest, ref], { stdio: 'ignore' });
  } else if (mode === 'copy') {
    const dotGit = path.join(src, '.git');
    const isGit = fs.existsSync(dotGit);
    if (isGit && !fs.statSync(dotGit).isDirectory()) throw new Error(`prepWorkdir: ${src} là git worktree/submodule (.git là tệp) — dùng mode 'worktree'`);
    const files = isGit
      ? git('ls-files', '-z', '--cached', '--others', '--exclude-standard').split('\0').filter(Boolean)
        .filter((f) => kept(f) && fs.existsSync(path.join(src, f)))
      : walk(src).filter(kept);
    assertNoSecrets([...files, ...extra], 'copy');
    fs.mkdirSync(dest, { recursive: true });
    if (isGit) fs.cpSync(dotGit, path.join(dest, '.git'), { recursive: true });
    for (const f of files) {
      const to = path.join(dest, f);
      fs.mkdirSync(path.dirname(to), { recursive: true });
      fs.copyFileSync(path.join(src, f), to);
    }
  } else throw new Error(`prepWorkdir: mode lạ ${mode}`);
  for (const p of cps) {
    const from = path.join(src, p);
    if (kept(p) && fs.existsSync(from)) fs.cpSync(from, path.join(dest, p), { recursive: true });
  }
  return dest;
}
export const headSha = (dir) => execFileSync('git', ['-C', dir, 'rev-parse', 'HEAD'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();

// diff của bản sao so với base (git add -A trước để tính cả tệp mới; KHÔNG commit). Dòng ngoài test = cỡ thay đổi thật.
export const isTestFile = (f) => /(^|\/)(tests?|__tests__)\//.test(f) || /\.test\.m?js$/.test(f);
export function diffStat(dir, base) {
  execFileSync('git', ['-C', dir, 'add', '-A'], { stdio: 'ignore' });
  const num = execFileSync('git', ['-C', dir, 'diff', '--cached', '--numstat', base], { encoding: 'utf8' }).trim().split('\n').filter(Boolean)
    .map((l) => { const [a, d, f] = l.split('\t'); return { file: f, add: +a || 0, del: +d || 0 }; });
  return {
    files: num.map((x) => x.file), testFiles: num.filter((x) => isTestFile(x.file)).map((x) => x.file),
    added: num.reduce((s, x) => s + x.add, 0), deleted: num.reduce((s, x) => s + x.del, 0),
    nonTestLines: num.filter((x) => !isTestFile(x.file)).reduce((s, x) => s + x.add + x.del, 0),
  };
}
export function diffPatch(dir, base) {
  execFileSync('git', ['-C', dir, 'add', '-A'], { stdio: 'ignore' });
  return execFileSync('git', ['-C', dir, 'diff', '--cached', base], { encoding: 'utf8', maxBuffer: 64 << 20 });
}

// ---- MỘT lần DeepSeek (ds_cc.mjs, model flash) ----
// opts: {cwd, profile, task, taskFile, out, tag, maxTurns, timeoutMs, deny (chuỗi "a;b" hoặc mảng), noLessons, dsCc, addDir}
// → {ok, code, timedOut, wallMs, turns, usage, usd, peak, startedAt, out, taskFile, text, permissionDenials, stderrTail}
export async function runDsCc(o) {
  if (o.model && o.model !== 'flash') throw new Error('chỉ dùng --model flash (DeepSeek-V4.1-Flash) — chủ dự án đã chốt');
  if (!o.cwd || !o.profile) throw new Error('runDsCc: thiếu cwd/profile');
  const base = path.join(path.dirname(path.resolve(o.cwd)), slug(o.tag || path.basename(o.cwd)));
  const taskFile = o.taskFile || `${base}.task.md`;      // CẠNH thư mục làm việc, không nằm trong repo
  const out = o.out || `${base}.ds.json`;
  // lá chắn: đề (finding nguyên văn, spec, brief) có thể trích URL tunnel / mã mời / khoá → ném lỗi, KHÔNG gỡ-rồi-gửi.
  // guardText chỉ che IP nội bộ (192.168/10.x); mọi bí mật khác làm việc hỏng (fanout bắt lỗi → việc đó error).
  const raw = o.task != null ? String(o.task) : fs.readFileSync(taskFile, 'utf8');
  const safe = guardText(raw, `đề ${o.tag || path.basename(o.cwd)}`);
  let sendFile = taskFile;   // tệp có sẵn của người gọi: KHÔNG ghi đè; bản đã che IP ghi ra tệp riêng cạnh đó
  if (o.task != null) { fs.mkdirSync(path.dirname(taskFile), { recursive: true }); fs.writeFileSync(taskFile, safe); }
  else if (safe !== raw) { sendFile = `${base}.guarded.task.md`; fs.writeFileSync(sendFile, safe); }
  const deny = Array.isArray(o.deny) ? o.deny.join(';') : (o.deny || '');
  const script = o.dsCc || process.env.DS_CC_SCRIPT || DS_CC;
  const args = [script, '--profile', o.profile, '--cwd', o.cwd, '--task-file', sendFile, '--model', 'flash', '--out', out,
    '--max-turns', String(o.maxTurns || 60), '--tag', o.tag || 'ds'];
  if (deny) args.push('--deny', deny);
  if (o.noLessons) args.push('--no-lessons');
  if (o.addDir) args.push('--add-dir', o.addDir);
  const startedAt = new Date().toISOString();
  const r = await runCmd(process.execPath, args, { cwd: o.runCwd || HERE, timeoutMs: o.timeoutMs || 45 * 60_000 });
  let line = null; try { line = JSON.parse(r.out.trim().split('\n').filter((l) => l.startsWith('{')).pop()); } catch { /* không có */ }
  let full = null; try { full = readJson(out); } catch { /* không có */ }
  const usage = usageFromCc(full);
  return {
    ok: !!line?.ok && !r.timedOut, code: r.code, timedOut: r.timedOut, wallMs: r.ms, turns: full?.result?.num_turns ?? line?.turns ?? null,
    usage, usd: costUsd(usage, startedAt), peak: isPeak(new Date(startedAt)), startedAt, out, taskFile: sendFile,
    text: full?.result?.result ?? '', permissionDenials: (full?.result?.permission_denials || []).length,
    stderrTail: r.code ? r.out.slice(-1500) : undefined,
  };
}

// chạy file này trực tiếp? (so khớp đường dẫn Windows/POSIX)
export const isMain = (metaUrl) => !!process.argv[1] && path.resolve(process.argv[1]).toLowerCase() === path.resolve(fileURLToPath(metaUrl)).toLowerCase();
