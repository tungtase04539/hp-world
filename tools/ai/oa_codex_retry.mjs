#!/usr/bin/env node
// oa_codex_retry.mjs — chạy tools/ai/oa_codex.mjs có (1) cổng số tác tử đồng thời và (2) tự chạy tiếp khi lượt bị ngắt vì giới hạn token/phút.
// Bối cảnh 24/10/2026: 6 tác tử gpt-6.1-sol song song (mỗi yêu cầu ~375k token ngữ cảnh) vượt TPM 4.000.000 của tổ chức → sóng R4 Đợt 3 "turn.failed".
// Dùng như oa_codex.mjs: node tools/ai/oa_codex_retry.mjs --cwd <worktree> --task-file <đề> --tag <tên> [--timeout-min N] [--max-agents 4] [--retries 3]
import fs from 'fs';
import path from 'path';
import { spawnSync, execFileSync } from 'child_process';

const argv = process.argv.slice(2);
const val = (n, d) => { const i = argv.indexOf(`--${n}`); return i >= 0 ? argv[i + 1] : d; };
const strip = (names) => { const a = [...argv]; for (const n of names) { const i = a.indexOf(`--${n}`); if (i >= 0) a.splice(i, 2); } return a; };
const MAX = Number(val('max-agents', '4'));
const RETRIES = Number(val('retries', '3'));
const tag = val('tag', 'codex');
const taskFile = val('task-file');
const base = strip(['max-agents', 'retries']);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Đếm tác tử oa_codex đang chạy CÙNG model (trừ chính lượt này chưa khởi động). Mỗi model có hạn mức TPM riêng
// (25/10/2026: header x-ratelimit-limit-tokens = 4.000.000 cho cả gpt-6.1-sol lẫn gpt-6-sol) ⇒ cổng tính theo model.
const MODEL = val('model', 'gpt-6.1-sol');
// Windows: so đường dẫn không phân biệt hoa/thường, nhận cả dạng Git Bash /c/… (phản biện 05/11: 'c:/Users/Admin/.codex-hp' bị coi là x20).
const normHome = (p) => path.resolve(String(p).replace(/^\/([a-zA-Z])\//, '$1:/')).toLowerCase();
const DIRECT = !!process.env.HP_CODEX_HOME && normHome(process.env.HP_CODEX_HOME) !== normHome('C:/Users/Admin/.codex-hp');
// Trần số lượt x20 cùng lúc do bộ điều tốc phaseD/x20_pace.mjs ghi (chia đều 100 % hạn mức tuần); tệp cũ hơn 40 phút / không có ⇒ 1.
const x20Cap = () => { try { const p = JSON.parse(fs.readFileSync('C:/Users/Admin/hp-world-work/phaseD/x20_pace.json', 'utf8'));
  return Date.now() - Date.parse(p.at) < 40 * 60000 && Number.isInteger(p.cap) ? p.cap : 1; } catch { return 1; } };
// Lượt x20 đang chạy = tệp <pid>.run của wrapper còn sống (mọi model; running() chỉ đếm theo một model).
const X20_RUNS = 'C:/Users/Admin/hp-world-work/phaseD/x20_runs';
const x20Running = () => { try { return fs.readdirSync(X20_RUNS).filter((f) => { const pid = Number(f.replace(/\.run$/, ''));
  if (!pid) return false; try { process.kill(pid, 0); return true; } catch { fs.rmSync(`${X20_RUNS}/${f}`, { force: true }); return false; } }).length; } catch { return 0; } };
function running() {
  try {
    const out = execFileSync('powershell', ['-NoProfile', '-Command',
      "Get-CimInstance Win32_Process | Where-Object { $_.Name -eq 'node.exe' -and $_.CommandLine -match 'oa_codex\\.mjs' } | ForEach-Object { $_.CommandLine }"], { encoding: 'utf8', windowsHide: true });
    return out.split(/\r?\n/).filter(Boolean).filter((c) => ((c.match(/--model\s+(\S+)/) || [])[1] || 'gpt-6.1-sol') === MODEL).length;
  } catch { return 0; }
}

// Luồng 3 (25/10): khi luồng chính thức của model đã đầy thì TRÀN sang bộ chuyển tiếp cục bộ "cx/<model>" (tối đa CX_MAX tác tử cx cùng lúc);
// lượt cx thất bại (không phải lỗi việc) thì lượt sau quay về model chính thức.
const lanes = () => { try { return JSON.parse(fs.readFileSync('C:/Users/Admin/.codex-hp/lanes.json', 'utf8')); } catch { return {}; } };
const CX_MAX = Number(process.env.HPW_CX_MAX || lanes().cx_max || 10);   // 25/10: chủ dự án tăng luồng cục bộ (có thể bổ sung nhiều)
const countModel = (m) => { try { return execFileSync('powershell', ['-NoProfile', '-Command',
  "Get-CimInstance Win32_Process | Where-Object { $_.Name -eq 'node.exe' -and $_.CommandLine -match 'oa_codex\\.mjs' } | ForEach-Object { $_.CommandLine }"], { encoding: 'utf8', windowsHide: true })
  .split(/\r?\n/).filter(Boolean).filter((c) => (m === 'cx' ? /--model\s+cx\//.test(c) : ((c.match(/--model\s+(\S+)/) || [])[1] || 'gpt-6.1-sol') === m)).length; } catch { return 99; } };
const cxUp = async () => { try { const r = await fetch('http://localhost:20127/v1/models', { signal: AbortSignal.timeout(5000) }); if (!r.ok) return false; } catch { return false; }
  // Hạn mức 9Router (chủ dự án 25/10): không mở việc mới khi mọi tài khoản sắp cạn; số việc cx tối đa ≈ 3 × số tài khoản còn khoẻ.
  // Nhịp theo hạn mức (chủ dự án 25/10: "nhiều quota thì đẩy nhanh, ít quota thì đẩy chậm, quan trọng là chất lượng"): KHÔNG đổi model/chất lượng,
  // chỉ đổi SỐ VIỆC song song: ~1 việc cho mỗi 40% hạn mức 5h còn lại (cộng các tài khoản khoẻ), tuần dùng > 80% thì giảm nửa; tối thiểu 1, tối đa cx_max.
  try { const { cxQuota } = await import('./cx_quota.mjs'); const q = await cxQuota(); if (q.accounts.length) {
      if (q.healthy === 0) return false;
      const wk = q.accounts.filter((a) => !a.err && a.w != null); const wAvg = wk.length ? wk.reduce((t, a) => t + a.w, 0) / wk.length : 0;
      // 04/11 đo thật: 1 việc gpt-6-astra(max) tiêu ~3,5–5 % hạn mức 5h mỗi phút (2 việc rút 4 tài khoản trong ~40 phút) ⇒ mỗi việc cần
      // ~120 % (≈30 phút việc) mới mở; mở nhiều hơn không thêm việc làm được, chỉ làm các việc cùng cạn rồi nối phiên tốn ngữ cảnh.
      let cap = Math.floor(q.sessionLeft / (Number(lanes().cx_job_pct) || 120)); if (wAvg > 80) cap = Math.floor(cap / 2);
      const Lc = lanes(); if (Number.isFinite(Lc.cx_cap) && Date.now() - Date.parse(Lc.cx_cap_at || 0) < 30 * 60e3) cap = Lc.cx_cap;   // bộ điều tốc cx_pacer
      cap = Math.max(1, Math.min(CX_MAX, cap));
      if (countModel('cx') >= cap) return false; } } catch { /* không đọc được hạn mức → theo cx_max */ }
  return true; };
let useModel = MODEL, cxFailed = false;
const failedProv = new Set();
const providers = () => { try { return JSON.parse(fs.readFileSync('C:/Users/Admin/.codex-hp/providers.json', 'utf8')).filter((p) => p.enabled !== false); } catch { return []; } };
const countTag = (mm) => { try { return execFileSync('powershell', ['-NoProfile', '-Command',
  "Get-CimInstance Win32_Process | Where-Object { $_.Name -eq 'node.exe' -and $_.CommandLine -match 'oa_codex\\.mjs' } | ForEach-Object { $_.CommandLine }"], { encoding: 'utf8', windowsHide: true })
  .split(/\r?\n/).filter((c) => c.includes('--model ' + mm)).length; } catch { return 99; } };
const provUp = async (P) => { try { const key = P.key_file ? fs.readFileSync(P.key_file, 'utf8').trim() : ''; const r = await fetch(P.base_url.replace(/\/$/, '') + '/models', { headers: key ? { Authorization: 'Bearer ' + key } : {}, signal: AbortSignal.timeout(8000) }); return r.ok; } catch { return false; } };
const withModel = (a, m) => { const b = [...a]; const i = b.indexOf('--model'); if (i >= 0) b[i + 1] = m; else b.push('--model', m); return b; };

// 04/11: lượt cx bị ngắt vì CẠN hạn mức 9Router (mọi tài khoản hết 5h) KHÔNG tính vào số lần thử — vòng chờ cxUp() giữ việc tới khi
// có tài khoản reset rồi nối phiên (trước đây 3 lần cạn là việc chết giữa chừng). Tối đa QUOTA_WAITS lần như vậy.
const QUOTA_WAITS = Number(process.env.HPW_CX_QUOTA_WAITS || 40);
const cxDrained = async (r) => {
  if (/\b429\b|usage[_ ]limit|rate[_ ]limit|quota/i.test(String(r.stderrTail || ''))) return true;
  try { if (/usage[_ ]limit|rate[_ ]limit|\b429\b/i.test(fs.readFileSync(`${r.out}.jsonl`, 'utf8').slice(-6000))) return true; } catch {}
  try { const { cxQuota } = await import('./cx_quota.mjs'); const q = await cxQuota(true); return q.healthy === 0 || q.sessionLeft < 10; } catch { return false; }
};
let last = null, runs = 0, quotaWaits = 0;
for (let attempt = 0; attempt <= RETRIES; attempt++) {
  useModel = MODEL;
  for (;;) {
    // 05/11: làn x20 (HP_CODEX_HOME khác .codex-hp = tài khoản ChatGPT Pro của chủ dự án, đăng nhập trực tiếp) KHÔNG chuyển sang 9Router/
    // provider và KHÔNG bị lanes.official=false chặn: chạy đúng MODEL trên tài khoản đó, chỉ giữ cổng số tác tử đồng thời.
    if (DIRECT) { if (x20Running() < Math.min(MAX, x20Cap())) break; await sleep(60000); continue; }
    // 25/10 chủ dự án: luồng cục bộ "uy tín" ⇒ ƯU TIÊN cx trước (đỡ tiền API), đầy/hỏng mới dùng luồng chính thức.
    if (!MODEL.startsWith('cx/') && !MODEL.includes('@') && !cxFailed && process.env.HPW_NO_CX !== '1' && lanes().cx_off !== true && countModel('cx') < CX_MAX && await cxUp()) { useModel = 'cx/' + (lanes().cx_model || MODEL); break; }
    // các provider khác trong providers.json (theo thứ tự, mỗi cái tối đa "max"), chỉ provider có map model này và đang sống
    let picked = null;
    if (!MODEL.includes('@') && process.env.HPW_NO_CX !== '1') for (const P of providers()) {
      if (failedProv.has(P.name) || !(P.models && P.models[MODEL])) continue;
      if (countTag(`${MODEL}@${P.name}`) < (P.max || 4) && await provUp(P)) { picked = `${MODEL}@${P.name}`; break; }
    }
    if (picked) { useModel = picked; break; }
    // lanes.json (chủ dự án 25/10): official=false ⇒ KHÔNG dùng luồng OpenAI chính thức, chờ luồng cục bộ còn chỗ
    if (lanes().official === false) { if (!MODEL.startsWith('cx/') && !MODEL.includes('@')) { await sleep(30000); continue; } }
    if (running() < MAX) break;
    // Làn tràn (chủ dự án 26/10 "tăng tối đa tốc độ"): model chính thức đầy → dùng overflow_model (hạn mức TPM riêng), TRỪ việc viết chữ (overflow_exclude) vẫn chờ gpt-6.1-sol.
    { const L = lanes(), ov = L.overflow_model;
      if (ov && ov !== MODEL && !MODEL.startsWith('cx/') && !MODEL.includes('@') && !new RegExp(L.overflow_exclude || '^(W-|WRITE)|STORY').test(tag) && countModel(ov) < (L.overflow_max || MAX)) { useModel = ov; break; } }
    await sleep(60000);
  }
  let args = useModel === MODEL ? base : withModel(base, useModel);
  if (runs > 0 && taskFile) {
    // Lượt tiếp: đề gốc + ghi chú để tác tử đọc trạng thái hiện có thay vì làm lại.
    const cont = path.join(path.dirname(taskFile), `${path.basename(taskFile, '.md')}.cont${runs}.md`);
    fs.writeFileSync(cont, `LƯỢT TIẾP THEO (${runs}) — lượt trước bị NGẮT vì giới hạn token/phút hoặc hết hạn mức tài khoản, không phải vì lỗi việc. ĐỌC trạng thái hiện có trước
(git log, git status, báo cáo/tệp dở trong thư mục việc), KHÔNG làm lại phần đã commit, làm NỐT phần còn thiếu theo đề gốc dưới đây. Giữ ngữ cảnh gọn (đọc đúng phần cần).
CONTINUATION: any pre-flight check of the form "git rev-parse HEAD must print <base>" applies to the FIRST run only — HEAD now carries your own
earlier commits on top of that base; check \`git merge-base --is-ancestor <base> HEAD\` instead and carry on. Base-vs-final comparisons still use <base>.

${fs.readFileSync(taskFile, 'utf8')}`, 'utf8');
    args = withModel([...base], useModel); args[args.indexOf('--task-file') + 1] = cont;
    const ti = args.indexOf('--tag'); if (ti >= 0) args[ti + 1] = `${tag}-cont${runs}`;
  }
  if (DIRECT) { fs.mkdirSync(X20_RUNS, { recursive: true }); fs.writeFileSync(`${X20_RUNS}/${process.pid}.run`, tag); }
  const r = spawnSync(process.execPath, ['tools/ai/oa_codex.mjs', ...args], { encoding: 'utf8', windowsHide: true, maxBuffer: 64 << 20 });
  if (DIRECT) fs.rmSync(`${X20_RUNS}/${process.pid}.run`, { force: true });
  runs++;
  const line = (r.stdout || '').trim().split('\n').pop() || '{}';
  try { last = JSON.parse(line); } catch { last = { ok: false, raw: line.slice(0, 400) }; }
  if (last.ok) break;
  // 05/11: làn x20 chạm hạn mức ChatGPT (Codex in "You've hit your usage limit … try again at …", hoặc 429 hết lượt thử) ⇒ chờ 15 phút rồi
  // nối phiên (lượt tiếp đọc trạng thái); không tính là lần thử, tối đa QUOTA_WAITS lần — trước đây việc bị bỏ dở giữa chừng.
  if (DIRECT && quotaWaits < QUOTA_WAITS) {
    let tail = String(last.stderrTail || ''); try { tail += fs.readFileSync(`${last.out}.jsonl`, 'utf8').slice(-6000); } catch {}
    if (/hit your usage limit|usage[_ ]limit|\b429\b/i.test(tail)) { quotaWaits++; attempt--; console.error(`[oa_codex_retry] ${tag}: x20 chạm hạn mức ChatGPT (lần ${quotaWaits}) — chờ 15 phút rồi nối phiên`); await sleep(15 * 60000 + Math.floor(Math.random() * 60000)); continue; }
    // 06/11: "Selected model is at capacity" (server_overloaded) là lỗi tạm của máy chủ, không phải lỗi việc — SPEC_G4 trên x20 bị bỏ sau 17 phút
    // vì coi là hỏng. Chờ 5 phút rồi nối phiên (cùng model), tính vào QUOTA_WAITS để không lặp vô hạn.
    if (/at capacity|server_overloaded|overloaded/i.test(tail)) { quotaWaits++; attempt--; console.error(`[oa_codex_retry] ${tag}: model quá tải tạm thời (lần ${quotaWaits}) — chờ 5 phút rồi nối phiên`); await sleep(5 * 60000 + Math.floor(Math.random() * 60000)); continue; }
  }
  if (useModel.startsWith('cx/') && quotaWaits < QUOTA_WAITS && await cxDrained(last)) { quotaWaits++; attempt--; console.error(`[oa_codex_retry] ${tag}: cạn hạn mức 9Router (lần ${quotaWaits}) — chờ tài khoản reset rồi nối phiên`); continue; }
  // Lượt qua bộ chuyển tiếp cục bộ hỏng → lượt sau dùng model chính thức (không tính là lỗi việc).
  if (useModel !== MODEL && useModel !== lanes().overflow_model) { if (useModel.includes('@')) failedProv.add(useModel.split('@')[1]); else if (lanes().official !== false) cxFailed = true; continue; }
  // Chỉ chạy tiếp khi bị ngắt vì giới hạn tốc độ (đọc nhật ký sự kiện của lượt).
  let rate = /rate limit/i.test(String(last.stderrTail || ''));
  try { rate = rate || /"turn\.failed"[^\n]*rate limit/i.test(fs.readFileSync(`${last.out}.jsonl`, 'utf8').slice(-4000)); } catch {}
  if (!rate) break;
  await sleep(90000 + Math.floor(Math.random() * 60000));
}
console.log(JSON.stringify(last));
process.exitCode = last && last.ok ? 0 : 1;
