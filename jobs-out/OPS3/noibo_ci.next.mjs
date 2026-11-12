// noibo_ci.mjs — CI của noibo (07/11/2026; sửa vòng 1 08/11). Chủ dự án duyệt: mỗi việc chỉ chạy test BỊ ẢNH HƯỞNG bởi thay đổi của nó; bộ
// test ĐẦY ĐỦ chạy MỘT lần sau mỗi lần gộp noibo, song song, NGOÀI khoá gộp; tệp mới hỏng được lọc chập chờn, truy merge thủ phạm và tự xếp việc sửa.
// Mỗi 60 s: tip noibo ≠ sha đã kiểm (ci/state.json), 3 phút qua không có dòng NOIBO_MERGED (gộp dồn) và tip đứng yên một vòng ⇒ một lượt:
//   1. cây: volume docker Linux hp-ci-w (KHÔNG bind thư mục Windows: 9p drvfs không phân biệt hoa/thường, mọi tệp 777, I/O chậm 4–8×).
//      Container --network none (người dùng agent 10001): git init + alternates trỏ /repo.git/objects (.git gốc gắn CHỈ ĐỌC), chép refs,
//      checkout -f --detach <sha> + clean -ffdx (giữ node_modules) — đổi sha chỉ ghi tệp khác nhau. Không ghi gì vào repo gốc.
//   2. phụ thuộc: băm package(-lock).json đổi ⇒ lấy node_modules từ cache ĐÃ KIỂM của làn hộp (tools/ai/box_deps.mjs: npm ci --ignore-scripts
//      trong container dựng cô lập, proxy danh sách trắng) rồi giải vào volume hp-ci-nm-<phần> (server/; gốc nếu có package.json). tools/qa
//      (esbuild, playwright-core ghim) = bản toàn cục của ảnh qua NODE_PATH/PW_PATH, chỉ kiểm phiên bản khớp tools/qa/package.json.
//   3. ảnh = ảnh hộp hp-box:2 (box_codex IMG: Chromium SwiftShader + playwright-core + esbuild) — hp-box:1 không có Chromium ⇒ test trình duyệt
//      tự skip mà vẫn "đạt". Container (--cpus 8 --memory 5g --rm --init): CHÍNH tệp này ở chế độ --runner chạy TỪNG tệp test đúng cờ lệnh
//      primer §5 (--import register cho tests/*.test.mjs + tests/net; server/ chạy trong server/; tệp ngoài primer: tests/** "extra",
//      tools/** "tools", còn lại "other" — --list báo và trả 1), 8 tệp song song; tệp dùng trình duyệt (tự dò: chromium/playwright/PW_PATH/
//      CHROME_PATH trong tệp hoặc trợ thủ nó gọi) chạy sau, browserConc (2) một lúc; ci/serial.json "serialOnly" chạy cuối, một cái một;
//      "strict" chạy với HP_TEST_STRICT=1. Mỗi tệp: junit + tap → ci/runs/<sha>/, giới hạn giờ riêng (treo ⇒ giết cả nhóm tiến trình).
//   4. trạng thái mỗi tệp: pass | fail | skip — skip = mã 0 nhưng lần trước chạy test mà giờ không chạy cái nào, hoặc số test bị skip tăng
//      (so với mốc đếm của lần đạt gần nhất) ⇒ tính như hỏng (CI_SKIP). Tệp có ở sha trước mà mất ⇒ CI_GONE (kèm merge đã xoá, không xếp việc).
//   5. lần đầu = mốc (CI_BASELINE + ci/baseline_failures.txt, không xếp việc). Sau đó: hỏng mới ⇒ chạy lại riêng (lọc chập chờn: CI_FLAKY)
//      ⇒ chạy lại ở sha trước (vẫn hỏng ⇒ CI_DRIFT: môi trường/ảnh/thời gian, không đổ lỗi) ⇒ bisect các merge first-parent prev..tip (tập lớn:
//      bisect mẫu rồi kiểm phần còn lại ở merge tìm được + cha của nó) ⇒ CI_FAIL/CI_SKIP … do <TAG> ⇒ việc CIFIX<k> (tối đa 2 mở; dư thì chờ).
//      CIFIX đã gộp mà tệp vẫn hỏng ⇒ vòng 2 (CI_STILL), hết 2 vòng ⇒ CI_GIVEUP. CIFIX mang culprit.diff + culprit_log.txt + orig_spec.md
//      (hộp không có lịch sử git, không thấy đường dẫn máy chủ). Số CIFIX đặt chỗ trong state TRƯỚC khi ghi tệp; tệp hàng đợi ghi cuối.
// Bảo vệ: RAM trống < CI_MIN_FREE_MB (6000) hoặc ổ C < 15 GB ⇒ chờ (CI_STALL tối đa 1 lần/giờ). > 50 % tệp hỏng cùng lúc ⇒ chạy lại ~10 tệp
// mẫu ở sha trước: mẫu đạt ⇒ hồi quy mã (bisect bình thường); mẫu cũng hỏng ⇒ lỗi môi trường, không đổ lỗi; 2 lần môi trường trên cùng tip ⇒
// ngừng tới khi tip đổi (một dòng "STALL ci env …"). KHÔNG giữ/đụng khoá gộp, không sửa nhánh noibo, không push, không chạy test ngoài container.
// Chạy nền: node noibo_ci.mjs  |  --once [sha]: một lượt rồi thoát  |  --dry: không xếp việc, không ghi state, không ghi final_gate.log (in ra)
// |  --files a,b: chỉ các tệp này (thử; không ghi state)  |  --list: in kế hoạch theo nhóm, không docker; có tệp test không nhóm nào nhận ⇒ mã 1.
import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os'; import zlib from 'node:zlib'; import crypto from 'node:crypto';
import { execFileSync, spawn, spawnSync } from 'node:child_process'; import { fileURLToPath, pathToFileURL } from 'node:url';
import readline from 'node:readline';

const SELF = fileURLToPath(import.meta.url).replace(/\\/g, '/');
const WORKER = process.argv[2] === '--remote-worker';
const W = WORKER ? '/srv/hp/work' : 'C:/Users/Admin/hp-world-work', PD = `${W}/phaseD`, REPO = WORKER ? '/srv/hp/repo' : 'C:/Users/Admin/hp-world', REPO_GIT = `${REPO}/.git`;
// khoá một phiên bản, dấu container luôn ở ci/ thật (dùng chung cả khi --sandbox); phần còn lại đổi được bằng --sandbox <thư mục>
const CI0 = `${W}/ci`, PIDF = `${CI0}/noibo_ci.pid`, RUNFILE = WORKER ? `${path.posix.dirname(SELF)}/running` : `${CI0}/running`;
const SPEC_QUEUES = [`${PD}/box/queue-vps2`, `${PD}/box/queue-vps`, `${PD}/box/queue2`, `${PD}/jobs/queue`];   // chỉ đọc: tìm đặc tả gốc của tag
let L = `${PD}/final_gate.log`, CI = CI0, STATE = `${CI}/state.json`, RUNS = `${CI}/runs`, SERIAL = `${CI}/serial.json`, BASEF = `${CI}/baseline_failures.txt`;
let JOBS = `${PD}/jobs`, ATT = `${W}/box-attach`, QV2 = `${PD}/box/queue-vps2`, QUEUES = SPEC_QUEUES, SANDBOX = false;
// Ảnh = ảnh của làn hộp (tools/ai/box_codex.mjs: IMG mặc định hp-box:2) — CI phải thấy đúng môi trường hộp thấy (Chromium cho test trình duyệt).
const IMAGE = process.env.CI_IMAGE || 'hp-box:2', AGENT_UID = 10001, WVOL = 'hp-ci-w', CONC = 8, BROWSER_CONC = 2, CAP = 2, KEEP_DAYS = 3;
const FILE_TIMEOUT_S = Number(process.env.CI_FILE_TIMEOUT_S || 900), RUN_TIMEOUT_MIN = Number(process.env.CI_RUN_TIMEOUT_MIN || 240);
const CI_MEMORY_MIB = Number(process.env.CI_MEMORY_MB ?? 5120);
const MIN_FREE_MB = Number(process.env.CI_MIN_FREE_MB || 6000), MIN_DISK_GB = 15, ENV_STOP = 2, BIG = 40, SAMPLE = 12, ENV_SAMPLE = 10;
const REMOTE_CONC = Math.max(1, Math.min(16, Math.floor(Number(process.env.CI_CONCURRENCY) || 16)));
const GIT_ENV = ['GIT_CONFIG_COUNT=1', 'GIT_CONFIG_KEY_0=safe.directory', 'GIT_CONFIG_VALUE_0=*', 'GIT_OPTIONAL_LOCKS=0'].flatMap((e) => ['-e', e]);
const hm = () => new Date().toTimeString().slice(0, 5), rd = (f) => { try { return fs.readFileSync(f, 'utf8'); } catch { return ''; } };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms)), s7 = (s) => String(s || '?').slice(0, 7);

// ───────────────────────── hàm thuần (noibo_ci.test.mjs) ─────────────────────────
const TAG_OK = /^[A-Za-z0-9][A-Za-z0-9._-]{0,47}$/;
// Tag việc từ tiêu đề commit first-parent: "merge(<TAG>): …" (chuẩn gộp); sửa tay trên noibo "fix(<TAG>): …"/"<TAG>: …" (tag viết hoa).
export function parseTag(subject) {
  const s = String(subject || '').trim();
  const m = s.match(/^merge\(([^()\s]+)\)\s*:/i) || s.match(/^(?:fix|test|docs|chore|feat|refactor|perf|revert|style|build)\(([A-Z][A-Za-z0-9._-]*)\)\s*:/)
    || s.match(/^([A-Z][A-Za-z0-9._-]*\d[A-Za-z0-9._-]*|[A-Z]{2,}[A-Z0-9._-]*)\s*:/);
  return m && TAG_OK.test(m[1]) ? m[1] : null;
}
const fileOf = (id) => String(id).split('#')[0];
export const isBad = (s) => s === 'fail' || s === 'skip';
// Engineering budgets: four server lanes were clean in 5 GiB; these are not per-file peak measurements.
export function planMemoryLanes({ memoryMiB, requested, reserveMiB = 1024, laneMiB = { normal: 1024, server: 1024, browser: 1536 } } = {}) {
  if (!Number.isSafeInteger(memoryMiB) || !Number.isSafeInteger(reserveMiB) || reserveMiB < 0 || memoryMiB <= reserveMiB) throw new Error('CI memory: invalid memory/reserve MiB');
  const out = { serial: 1, memoryMiB, notes: [] };
  for (const phase of ['normal', 'server', 'browser']) {
    const request = requested?.[phase], lane = laneMiB?.[phase];
    if (!Number.isSafeInteger(request) || request < 1 || !Number.isSafeInteger(lane) || lane < 1) throw new Error(`CI memory: invalid ${phase} lanes/budget`);
    out[phase] = Math.min(request, Math.max(1, Math.floor((memoryMiB - reserveMiB) / lane)));
    out.notes.push(`${phase}: requested=${request} cap=${out[phase]} budget=${lane}MiB reserve=${reserveMiB}MiB (engineering limit)`);
  }
  return out;
}
// Parse only the root object's literal fields in Node's inspected Error. Never evaluate a detail or search its nested TAP/stack text.
function nodeFailureFields(detail) {
  const text = String(detail || '').trim(), prefix = text.match(/^(?:\[Error: test failed\]|Error \[ERR_TEST_FAILURE\]: test failed(?:\r?\n[ \t]+at [^\r\n{]*)*)\s*\{/);
  if (!prefix) return null;
  const fields = Object.create(null); let start = prefix[0].length, depth = 0, quote = null;
  const field = (part) => {
    const m = part.trim().match(/^(\w+):\s*([\s\S]+)$/);
    if (!m || Object.hasOwn(fields, m[1])) return false;
    fields[m[1]] = m[2].trim(); return true;
  };
  for (let i = start; i < text.length; i++) {
    const ch = text[i];
    if (quote) { if (ch === '\\') i++; else if (ch === quote) quote = null; continue; }
    if (ch === "'" || ch === '"' || ch === '`') { quote = ch; continue; }
    if (ch === '}' && depth === 0) return field(text.slice(start, i)) && !text.slice(i + 1).trim() ? fields : null;
    if ('{[('.includes(ch)) depth++;
    else if ('}])'.includes(ch)) { if (--depth < 0) return null; }
    else if (ch === ',' && depth === 0) { if (!field(text.slice(start, i))) return null; start = i + 1; }
  }
  return null;
}
function structuredNodeKill(f) {
  if (f?.type !== 'testCodeFailure') return false;
  if (f.code === 'ERR_TEST_FAILURE' && f.message === 'test failed' && f.exitCode === null && f.signal === 'SIGKILL') return true; // TAP's own YAML fields
  const p = nodeFailureFields(f.detail), literal = (k, value) => p?.[k] === `'${value}'` || p?.[k] === `"${value}"`;
  return !!p && literal('code', 'ERR_TEST_FAILURE') && literal('failureType', 'testCodeFailure') && literal('cause', 'test failed') && p.exitCode === 'null' && literal('signal', 'SIGKILL');
}
export function classifyResourceOutcome({ result, failures = [], container = {} } = {}) {
  if (!result || result.missing) return null; // container metadata never invents a result for a missing row
  if (result.timedOut === true) return { kind: 'TIMEOUT', source: 'deadline', confidence: 'confirmed' };
  const source = result.signal === 'SIGKILL' ? 'outer-signal' : failures.some(structuredNodeKill) ? 'node-test-signal' : null;
  if (!source) return null;
  return { kind: 'OOM', source: container?.oomKilled === true ? 'docker-oom' : source, confidence: container?.oomKilled === true ? 'confirmed' : 'suspected' };
}
// now/prev: { id: 'pass'|'fail'|'skip' } (tệp vắng = không có khoá). Hỏng mới = đang hỏng/skip mà trước đạt HOẶC trước chưa có (tệp mới đã đỏ).
// gone = có ở prev mà không còn ở now (tệp test bị xoá/đổi tên).
export function classify({ now = {}, prev = {}, flaky = [], resource = {}, prevResource = {} } = {}) {
  const fl = new Set(flaky.map(fileOf)), out = { newFail: [], fixed: [], still: [], flakyIgnored: [], gone: [] };
  for (const [id, s] of Object.entries(now)) {
    if (isBad(s)) {
      if (s === 'fail' && prevResource[id] && !resource[id]) out.newFail.push(id);
      else if (isBad(prev[id])) out.still.push(id);
      else if (fl.has(fileOf(id)) && !resource[id]) out.flakyIgnored.push(id);
      else out.newFail.push(id);
    } else if (s === 'pass' && isBad(prev[id]) && !fl.has(fileOf(id))) out.fixed.push(id);   // tệp chập chờn: không báo "sửa xong"
  }
  for (const id of Object.keys(prev)) if (!(id in now)) out.gone.push(id);
  for (const k of Object.keys(out)) out[k].sort();
  return out;
}
// Đếm test của một tệp (junit/tap): ran = pass + fail (đã thực chạy), skipped = bị bỏ qua (không tính todo). null = không đọc được.
export const countsOf = (x) => (x && (x.pass != null || x.fail != null) ? { ran: (x.pass || 0) + (x.fail || 0), skipped: x.skipped || 0 } : null);
// Tệp mã 0 mà lần đạt trước (mốc ref) chạy test còn giờ không chạy cái nào, hoặc số skip tăng ⇒ lý do (chuỗi); không so được ⇒ null.
export function skipRegressed(ref, cur) {
  if (!ref || !cur) return null;
  if (ref.ran > 0 && cur.ran <= 0) return `không chạy test nào (lần đạt trước chạy ${ref.ran}, skip ${cur.skipped})`;
  if (cur.skipped > ref.skipped) return `số test bị skip tăng ${ref.skipped}→${cur.skipped} (chạy ${ref.ran}→${cur.ran})`;
  return null;
}
// info (từ collect): tệp 'pass' bị skip hồi quy so với mốc đếm ⇒ 'skip' + lý do. Trả bản đồ trạng thái (bỏ tệp vắng).
export function judgeSkips(info, ref = {}) {
  for (const x of info) {
    if (x.status !== 'pass') continue;
    const why = skipRegressed(ref[x.id], countsOf(x));
    if (why) { x.status = 'skip'; x.why = why; }
  }
  return Object.fromEntries(info.filter((x) => x.status !== 'missing').map((x) => [x.id, x.status]));
}
// Hỏng hàng loạt (nghi môi trường): ≥ 20 tệp, > 50 % hỏng, lần trước < 25 % hỏng.
export const isMass = ({ fail, total, prevFail = 0 }) => total >= 20 && fail / total > 0.5 && prevFail < 0.25;
// Mẫu tệp hỏng chạy lại ở sha trước: một nửa trở lên cũng hỏng ⇒ môi trường; còn lại ⇒ hồi quy mã. Không có mẫu ⇒ môi trường.
export const envVerdict = (n, badAtPrev) => (!n || badAtPrev * 2 >= n ? 'env' : 'code');
// Lấy n phần tử rải đều (đã sắp xếp) — mẫu đại diện cho các nhóm/thư mục.
export function spread(ids, n) {
  const a = [...new Set(ids)].sort(); if (a.length <= n) return a;
  return Array.from({ length: n }, (_, i) => a[Math.floor((i * a.length) / n)]);
}
// Dòng NOIBO_MERGED cuối cùng ghi HH:MM ở cuối; < min phút trước ⇒ còn đang gộp dồn (qua nửa đêm tính theo vòng 24 giờ).
export function mergedRecently(log, now = new Date(), min = 3) {
  let t = null;
  for (const m of String(log).matchAll(/^NOIBO_MERGED\b.*?\b(\d{1,2}):(\d{2})\s*$/gm)) t = Number(m[1]) * 60 + Number(m[2]);
  if (t === null) return false;
  return ((now.getHours() * 60 + now.getMinutes()) - t + 1440) % 1440 < min;
}
export function shouldRun({ tip, tested, log = '', now = new Date(), seen = null, force = false, envFail = null }) {
  if (!tip) return { run: false, why: 'không đọc được tip' };
  if (force) return { run: true, why: 'ép' };
  if (tip === tested) return { run: false, why: 'đã kiểm' };
  if (envFail && envFail.tip === tip && envFail.n >= ENV_STOP) return { run: false, why: `môi trường hỏng ${envFail.n} lần trên tip này — chờ tip mới` };
  if (mergedRecently(log, now)) return { run: false, why: 'gộp dồn (NOIBO_MERGED < 3 phút)' };
  if (seen !== tip) return { run: false, why: 'tip vừa đổi — chờ đứng yên một vòng' };
  return { run: true, why: 'tip mới' };
}
// Bisect tập tệp trên n commit first-parent (chỉ số -1 = sha trước: mọi tệp đạt; n-1 = tip: mọi tệp hỏng). testAt(i, files) → tệp hỏng tại
// commit i. Tách tập theo kết quả ⇒ mỗi nhóm tệp có merge hỏng ĐẦU TIÊN riêng; ≤ (số nhóm) × log2(n) lần chạy.
export async function bisect(n, files, testAt) {
  const out = [];
  const go = async (fs_, lo, hi) => {
    if (hi - lo <= 1) { out.push({ index: hi, files: fs_ }); return; }
    const mid = Math.floor((lo + hi) / 2), bad = new Set(await testAt(mid, fs_));
    const b = fs_.filter((f) => bad.has(f)), g = fs_.filter((f) => !bad.has(f));
    if (b.length) await go(b, lo, mid);
    if (g.length) await go(g, mid, hi);
  };
  if (n > 0 && files.length) await go([...files].sort(), -1, n - 1);
  return out.sort((a, b) => a.index - b.index);
}
// Tập lớn (vd register.mjs hỏng ⇒ hàng trăm tệp): bisect MẪU rải đều, rồi với mỗi merge tìm được i chạy phần còn lại ở i (hỏng?) và ở i-1
// (đạt?) ⇒ hỏng ở i mà đạt ở i-1 thuộc nhóm i (đúng như bisect đầy đủ, giả thiết đơn điệu); hỏng cả ở i-1 ⇒ đệ quy trên đoạn trước i; không
// hỏng ở merge nào tìm được ⇒ đệ quy trên cả đoạn. Mỗi tầng đệ quy nhỏ hơn hẳn (đã bớt mẫu) ⇒ dừng. Kết quả cùng dạng bisect.
export async function bisectSampled(n, files, testAt, { max = 16 } = {}) {
  const all = [...new Set(files)].sort();
  if (all.length <= max || n <= 1) return bisect(n, all, testAt);
  const S = spread(all, max), sset = new Set(S), by = new Map();
  const add = (i, fs_) => { if (fs_.length) by.set(i, [...(by.get(i) || []), ...fs_]); };
  let rest = all.filter((f) => !sset.has(f));
  for (const g of (await bisect(n, S, testAt)).sort((a, b) => b.files.length - a.files.length || a.index - b.index)) {   // nhóm mẫu lớn nhất trước: hút gần hết phần còn lại
    add(g.index, g.files);
    if (!rest.length) continue;
    const i = g.index, badI = i === n - 1 ? new Set(rest) : new Set(await testAt(i, rest)), cand = rest.filter((f) => badI.has(f));
    if (!cand.length) continue;
    const badBefore = i === 0 ? new Set() : new Set(await testAt(i - 1, cand)), earlier = cand.filter((f) => badBefore.has(f));
    add(i, cand.filter((f) => !badBefore.has(f)));
    if (earlier.length) for (const e of await bisectSampled(i, earlier, testAt, { max })) add(e.index, e.files);
    const cs = new Set(cand); rest = rest.filter((f) => !cs.has(f));
  }
  if (rest.length) for (const e of await bisectSampled(n, rest, testAt, { max })) add(e.index, e.files);
  return [...by].map(([index, fs_]) => ({ index, files: [...new Set(fs_)].sort() })).sort((a, b) => a.index - b.index);
}
export const nextCifix = (names = []) => 1 + names.reduce((m, n) => { const x = String(n).match(/CIFIX(\d+)/); return x ? Math.max(m, Number(x[1])) : m; }, 0);
// CIFIX còn mở = chưa đóng trong state, chưa có NOIBO_MERGED/ABANDON/CI_CLOSE CIFIX<k>[hậu tố chữ] trong nhật ký, tệp của nó chưa xanh hết.
// ('creating' = đã đặt chỗ số, đang ghi tệp ⇒ tính là mở.)
export function openCifix(cifix = {}, log = '', results = {}) {
  return Object.entries(cifix).filter(([k, c]) => c.state !== 'closed'
    && !new RegExp(`^(?:NOIBO_MERGED|ABANDON|CI_CLOSE) CIFIX${k}(?![0-9])`, 'm').test(log)
    && !((c.ids || []).length && c.ids.every((id) => !isBad(results[id])))).map(([k]) => Number(k)).sort((a, b) => a - b);
}
export const fixSlots = (open, cap = CAP) => Math.max(0, cap - open.length);
// git log --first-parent --diff-merges=first-parent --diff-filter=D --name-only --format=@@%H%x09%s ⇒ { tệp: {sha, subject} } (mới nhất trước).
export function parseDeletions(text) {
  const out = {}; let cur = null;
  for (const l of String(text || '').split(/\r?\n/)) {
    const m = l.match(/^@@([0-9a-f]{7,40})\t(.*)$/);
    if (m) { cur = { sha: m[1], subject: m[2] }; continue; }
    if (cur && l.trim() && !(l.trim() in out)) out[l.trim()] = cur;
  }
  return out;
}
const unx = (s) => String(s).replace(/&(lt|gt|amp|quot|apos|#(\d+)|#x([0-9a-f]+));/gi, (m, n, d, h) => d ? String.fromCodePoint(Number(d)) : h ? String.fromCodePoint(parseInt(h, 16)) : ({ lt: '<', gt: '>', amp: '&', quot: '"', apos: "'" })[n.toLowerCase()]);
const attrs = (s) => { const o = {}; for (const m of String(s).matchAll(/([\w:.-]+)="([^"]*)"/g)) o[m[1]] = unx(m[2]); return o; };
// JUnit của node --test (Node 24): <testcase name file …> có <failure message type>chi tiết</failure> hoặc <skipped type message/>; tổng ở
// <!-- pass N --> cuối tệp. Giá trị thuộc tính không thoát '>' ⇒ tách thuộc tính theo "…", không theo [^>].
export function parseJunit(xml) {
  const x = String(xml || ''), r = { tests: null, pass: null, fail: null, skipped: null, todo: null, cancelled: null, cases: 0, failures: [], skips: [], complete: /<\/testsuites>\s*$/.test(x) };
  for (const m of x.matchAll(/<!-- (tests|pass|fail|skipped|todo|cancelled) (\d+) -->/g)) r[m[1]] = Number(m[2]);
  const re = /<testcase((?:\s+[\w:.-]+="[^"]*")*)\s*(\/?)>/g; let m;
  while ((m = re.exec(x))) {
    r.cases++; if (m[2]) continue;
    const end = x.indexOf('</testcase>', re.lastIndex), body = x.slice(re.lastIndex, end < 0 ? undefined : end);
    const a = attrs(m[1]), sk = body.match(/^\s*<skipped((?:\s+[\w:.-]+="[^"]*")*)\s*\/?>/);
    if (sk) { const sa = attrs(sk[1]); if (sa.type !== 'todo' && r.skips.length < 50) r.skips.push({ name: a.name || '', message: sa.message || '' }); continue; }
    const f = body.match(/<failure((?:\s+[\w:.-]+="[^"]*")*)\s*(?:\/>|>([\s\S]*?)<\/failure>)/);
    if (!f) continue;
    const fa = attrs(f[1]);
    r.failures.push({ name: a.name || '', file: a.file || '', message: fa.message || a.failure || '', type: fa.type || '', detail: unx(f[2] || '').trim() });
  }
  return r;
}
// TAP của node --test: tổng "# pass N"; "not ok" + khối YAML (error/location/failureType); "ok N - tên # SKIP lý do". Bỏ suite "subtestsFailed".
export function parseTap(text) {
  const r = { tests: null, pass: null, fail: null, skipped: null, todo: null, cancelled: null, failures: [], skips: [] }, lines = String(text || '').split(/\r?\n/);
  for (const l of lines) {
    const m = l.match(/^# (tests|pass|fail|skipped|todo|cancelled) (\d+)\s*$/); if (m) { r[m[1]] = Number(m[2]); continue; }
    const s = l.match(/^\s*ok \d+ - (.*?)\s+# SKIP\b\s*(.*)$/); if (s && r.skips.length < 50) r.skips.push({ name: s[1].replace(/\\#/g, '#'), message: s[2] });
  }
  const ind = (l) => l.length - l.trimStart().length;
  for (let i = 0; i < lines.length; i++) {
    const m = lines[i].match(/^(\s*)not ok \d+ - (.*?)(?:\s+# (?:SKIP|TODO)\b.*)?$/);
    if (!m) continue;
    const k = m[1].length + 2, y = {}, scalars = {};
    let j = i + 1;
    if ((lines[j] || '').trim() === '---' && ind(lines[j]) === k) {
      for (j++; j < lines.length && !(ind(lines[j]) === k && lines[j].trim() === '...'); j++) {
        const kv = lines[j].match(/^\s*(\w+): ?(.*)$/);
        if (!kv || ind(lines[j]) !== k) continue;
        let v = kv[2];
        scalars[kv[1]] = v; // preserve YAML's unquoted null/number versus quoted strings
        if (/^[|>][-+]?$/.test(v)) { const buf = []; while (j + 1 < lines.length && (ind(lines[j + 1]) > k || !lines[j + 1].trim())) buf.push(lines[++j].trim()); v = buf.join('\n'); }
        else v = v.replace(/^'([\s\S]*)'$/, '$1').replace(/''/g, "'");
        y[kv[1]] = v;
      }
      i = j; // YAML error/stack strings may themselves contain arbitrary TAP; never parse those as test events.
    }
    if (y.failureType === 'subtestsFailed') continue;
    r.failures.push({ name: m[2].replace(/\\#/g, '#').replace(/\\\\/g, '\\'), message: y.error || '', location: (y.location || '').replace(/\\\\/g, '\\'), type: y.failureType || '',
      ...(Object.hasOwn(y, 'code') ? { code: y.code } : {}),
      ...(Object.hasOwn(y, 'exitCode') ? { exitCode: /^(?:~|null)$/.test(scalars.exitCode) ? null : /^-?\d+$/.test(scalars.exitCode) ? Number(scalars.exitCode) : y.exitCode } : {}),
      ...(Object.hasOwn(y, 'signal') ? { signal: /^(?:~|null)$/.test(scalars.signal) ? null : y.signal } : {}) });
  }
  r.complete = /^1\.\.\d+\s*$/m.test(String(text || '')) && r.tests !== null && r.pass !== null && r.fail !== null
    && r.tests === r.pass + r.fail + (r.skipped || 0) + (r.todo || 0) + (r.cancelled || 0);
  return r;
}
// Nhóm = lệnh primer §5 (cùng cờ, cùng thư mục chạy); tệp các lệnh đó KHÔNG chạy (lệnh không đệ quy) vào nhóm extra (tests/**), server+
// (server/test/**), tools (tools/**: cf_ops kiểm worker Cloudflare thật…); "other" bắt mọi tệp test còn lại (vẫn chạy từ gốc, --list báo lỗi).
// tests/wave7*.test.mjs và tests/mapdata_repro.test.mjs nằm trong HAI lệnh primer (có và không --import register) ⇒ chạy cả hai, id "<tệp>#<nhóm>".
const TEST_RE = /\.test\.(?:mjs|cjs|js)$/, SKIP_DIR_RE = /(^|\/)(?:node_modules|fixtures)\//;
export const isTestFile = (f) => TEST_RE.test(f) && !SKIP_DIR_RE.test(f);
export const GROUPS = [
  // 08/11: v2 cần register (thiếu nó: 'three' không tìm thấy ⇒ CIFIX2/3 đổ lỗi oan). Đo: 0 tệp đạt thường mà hỏng khi có register.
  { name: 'v2', re: /^tests\/v2\/[^/]+\.test\.mjs$/, args: ['--import', './tests/net/register.mjs'] },
  { name: 'net', re: /^tests\/(?:net\/)?[^/]+\.test\.mjs$/, args: ['--import', './tests/net/register.mjs'] },
  { name: 'pages', re: /^tests\/(?:pages\/[^/]+|wave7[^/]*)\.test\.mjs$/ },
  { name: 'mapdata', re: /^tests\/mapdata_repro\.test\.mjs$/ },
  { name: 'server', re: /^server\/test\/[^/]+\.test\.js$/, cwd: 'server' },
  { name: 'server+', re: /^server\/test\/.+\.test\.(?:mjs|cjs|js)$/, cwd: 'server', extra: true },
  { name: 'extra', re: /^tests\/.+\.test\.(?:mjs|cjs|js)$/, extra: true },
  { name: 'tools', re: /^tools\/.+\.test\.(?:mjs|cjs|js)$/, extra: true },
  { name: 'other', re: TEST_RE, extra: true, other: true },
];
// Tệp test không nhóm thật nào nhận (chỉ rơi vào "other") — --list in ra và trả 1.
export const ungrouped = (files) => [...new Set(files)].filter(isTestFile).filter((f) => !GROUPS.some((g) => !g.other && g.re.test(f))).sort();
export function buildPlan(files, { serialOnly = [], only = null, byId = false, durations = {}, browser = new Set(), strict = [] } = {}) {
  const ser = new Set(serialOnly), str = new Set(strict), want = only ? new Set(only) : null, seen = new Set(), entries = [];
  const list = [...new Set(files)].filter(isTestFile).sort();
  for (const g of GROUPS) for (const f of list) {
    if (!g.re.test(f) || (g.extra && seen.has(f))) continue;
    const id = seen.has(f) ? `${f}#${g.name}` : f;
    seen.add(f);
    if (want && !(want.has(id) || (!byId && want.has(f)))) continue;
    entries.push({ id, file: f, group: g.name, cwd: g.cwd ? `/w/${g.cwd}` : '/w', rel: g.cwd ? f.slice(g.cwd.length + 1) : f, args: g.args || [],
      serial: ser.has(id) || ser.has(f), browser: browser.has(f), strict: str.has(id) || str.has(f) });
  }
  const dur = (e) => durations[e.id] ?? 30000;   // chậm nhất trước ⇒ các làn kết thúc gần nhau
  return entries.sort((a, b) => dur(b) - dur(a) || (a.id < b.id ? -1 : 1)).map((e, n) => ({ ...e, n }));
}
export const reproCmd = (e) => `${e.cwd === '/w' ? '' : `cd ${e.cwd.slice(3)} && `}${e.strict ? 'HP_TEST_STRICT=1 ' : ''}node ${e.args.length ? `${e.args.join(' ')} ` : ''}--test --test-concurrency=1 ${e.rel}`;
export const listFiles = (ids, max = 6) => ids.slice(0, max).join(' ') + (ids.length > max ? ` +${ids.length - max}` : '');
export function jobText({ k, tag, merge, n, now = hm() }) {
  const T = `CIFIX${k}`;
  return `# LANE: VPS2 — ${T}: sửa hồi quy test noibo (${n} tệp mới hỏng) do ${tag || '?'} (${s7(merge)}). Xếp tự động bởi phaseD/noibo_ci.mjs ${now}; đặc tả + failures.txt sinh từ lượt CI.\n`
    + 'NEED_MB=6656\nCPUS=4\n'
    + `ARGS=(--repo ${W}/phaseC/wt --base noibo --task-file ${JOBS}/${T}.md --tag ${T} --model gpt-6.1-sol --effort max --timeout-min 120 --cpus 4 --memory 6656m --work-mb 2560 --exclude audit --assets lite --deps both --attach ${ATT}/${T}-in --attach ${ATT}/primer)\n`;
}
export function specText({ k, tag, merge, subject, tip, prev, entries, hasSpec = false, round = 1, prevFix = null, note = '' }) {
  const T = `CIFIX${k}`, A = `/work/attach/${T}-in`, MAXL = 60;   // vụ hàng loạt (hàng trăm tệp): đặc tả liệt kê 60, đủ ở ids.txt
  const cmds = entries.slice(0, MAXL).map((e) => `- \`${e.id}\` — \`${e.cmd}\`${e.skip ? ' **[SKIP]**' : ''}${e.fresh ? ' **[MỚI]**' : ''}${e.why ? ` (${e.why})` : ''}`).join('\n')
    + (entries.length > MAXL ? `\n- … và ${entries.length - MAXL} tệp nữa — danh sách đủ (id, lệnh, lý do) ở ${A}/ids.txt` : '');
  const nSkip = entries.filter((e) => e.skip).length, nFresh = entries.filter((e) => e.fresh).length;
  return `# ${T} — sửa hồi quy test trên noibo do CI phát hiện (tự sinh bởi phaseD/noibo_ci.mjs, ${new Date().toLocaleString('sv-SE').slice(0, 16)})

CI noibo chạy bộ test ĐẦY ĐỦ sau mỗi lần gộp (container hp-box:2 như hộp, --network none, mỗi tệp chạy riêng bằng đúng lệnh dưới). ${entries.length} tệp dưới đây ĐẠT ở ${s7(prev)} và HỎNG${nSkip ? ' hoặc BỊ BỎ QUA (skip)' : ''} ở ${s7(tip)}; chạy lại riêng vẫn vậy (không phải chập chờn) và chạy lại ở ${s7(prev)} vẫn đạt (không phải môi trường). Bisect theo các merge first-parent của noibo ⇒ merge làm hỏng đầu tiên: **${s7(merge)}** "${subject || '?'}" — việc **${tag || '?'}**${hasSpec ? ` (đặc tả gốc: ${A}/orig_spec.md — đọc để biết ý định của thay đổi)` : ' (không tìm thấy đặc tả gốc)'}.${round > 1 ? `\n\n**Vòng ${round}:** ${prevFix || 'CIFIX trước'} đã gộp mà các tệp này vẫn hỏng — đọc docs/${prevFix}_REPORT.md trước, đừng lặp lại cách cũ.` : ''}${note ? `\n\nGhi chú CI: ${note}` : ''}${nSkip ? `\n\n**[SKIP]** = tệp thoát mã 0 nhưng lần đạt trước có chạy test mà giờ không chạy test nào, hoặc số test bị skip tăng (lý do skip trong failures.txt). Hộp và CI có Chromium + playwright-core (PW_PATH/CHROME_PATH) và esbuild (NODE_PATH): tìm vì sao điều kiện bỏ qua giờ bật và sửa để test CHẠY lại — skip không phải là đạt.` : ''}${nFresh ? `\n\n**[MỚI]** = tệp test CHƯA CÓ ở ${s7(prev)} (thêm sau đó) mà đã đỏ ngay từ merge thêm nó vào noibo — lỗi thường nằm ngay trong merge đó (thiếu tệp/phụ thuộc, lệnh chạy khác lệnh CI ở trên).` : ''}

Tệp mới hỏng + lệnh chạy lại (từ gốc repo):
${cmds}

Tư liệu (hộp KHÔNG có lịch sử git của noibo — đừng tìm merge thủ phạm bằng git, đừng dựng lại tổ tiên):
- ${A}/failures.txt — junit/tap từng tệp, lý do skip, đuôi nhật ký thô; ${A}/logs/ — nhật ký thô đầy đủ hơn; ${A}/ids.txt — mọi tệp + lệnh.
- ${A}/culprit.diff — \`git diff --stat --patch ${s7(merge)}^1 ${s7(merge)}\` (thay đổi của merge thủ phạm so với noibo trước nó; không có nhị phân; cắt ở 2 MB).
- ${A}/culprit_log.txt — các merge first-parent của noibo từ ${s7(prev)} tới ${s7(tip)} (dòng "=>" là thủ phạm).${hasSpec ? `\n- ${A}/orig_spec.md — đặc tả gốc của ${tag}.` : ''}

Việc:
1. Tái hiện từng tệp bằng đúng lệnh trên trên base noibo HIỆN TẠI. Tệp nào đã xanh (có người sửa rồi) ⇒ không đụng, ghi "đã xanh trên <sha>".
2. Tìm nguyên nhân gốc trong thay đổi của ${tag || 'merge thủ phạm'} (culprit.diff) và SỬA HỒI QUY ở mã chạy để test cũ xanh lại, giữ ý định của ${tag || 'thay đổi đó'} nếu được.
3. KHÔNG làm yếu, xoá, skip, nới ngưỡng, đổi kỳ vọng hay thêm điều kiện bỏ qua cho test — TRỪ KHI chính test sai (vd ghim giá trị cũ mà ${tag || 'thay đổi'} đổi có chủ đích và được duyệt). Khi đó báo cáo phải CHỨNG MINH cho từng test: trích yêu cầu/đặc tả, giá trị cũ → mới, vì sao kỳ vọng mới đúng. Không chứng minh được ⇒ sửa mã, không sửa test.
4. Chỉ chạy test BỊ ẢNH HƯỞNG: các tệp trên + test của khu vực bạn sửa (không chạy cả bộ — CI noibo chạy cả bộ sau khi gộp). Ghi số đạt/hỏng/skip trước và sau.
5. Phạm vi hẹp: không refactor, không đổi asset/ASSETS_SHA, không đổi tools/ai, không push/deploy. Có kiến thức mới (nguyên nhân gốc, bẫy) ⇒ thêm vào KNOWLEDGE.md cùng commit.

Báo cáo: docs/${T}_REPORT.md — nguyên nhân gốc, sửa gì (tệp:dòng), lệnh test đã chạy + kết quả trước/sau, test nào đổi và bằng chứng. Dòng CUỐI CÙNG đúng một trong: \`STATUS: GO\` hoặc \`STATUS: NO-GO: <lý do>\`.
`;
}

// ───────────────────────── chế độ --runner (TRONG container) ─────────────────────────
async function runner(planFile, { runFile = null, exit = (code) => process.exit(code) } = {}) {
  const plan = JSON.parse(fs.readFileSync(planFile, 'utf8')), out = path.posix.dirname(String(planFile).replace(/\\/g, '/')), res = `${out}/results.ndjson`, total = plan.entries.length;
  const lanes = planMemoryLanes({ memoryMiB: plan.memoryMiB, requested: { normal: plan.conc, server: plan.serverConc, browser: plan.browserConc } });
  for (const d of ['f', 'j']) fs.mkdirSync(`${out}/${d}`, { recursive: true });
  let fin0 = 0;
  const one = (e) => new Promise((resolve) => {
    const rec = (o) => { fs.appendFileSync(res, `${JSON.stringify({ n: e.n, id: e.id, ...o })}\n`); console.log(`${++fin0}/${total} ${e.id} ${o.missing ? 'vắng' : `rc=${o.code}${o.signal ? ` ${o.signal}` : ''}${o.timedOut ? ' HẾT GIỜ' : ''} ${o.ms}ms`}`); resolve(); };
    if (!fs.existsSync(`/w/${e.file}`)) return rec({ missing: true });
    const fd = fs.openSync(`${out}/f/${e.n}.log`, 'w'), t0 = Date.now();
    let done = false, timedOut = false, p = null;
    const timer = setTimeout(() => { timedOut = true; try { process.kill(-p.pid, 'SIGKILL'); } catch {} }, plan.fileTimeoutS * 1000);
    const fin = (code, signal, err) => {
      if (done) return; done = true; clearTimeout(timer);
      try { process.kill(-p.pid, 'SIGKILL'); } catch {}   // dọn tiến trình con còn sót trong nhóm (máy chủ test, trình duyệt…)
      try { fs.closeSync(fd); } catch {}
      rec({ code, signal, timedOut, ms: Date.now() - t0, ...(err ? { err } : {}) });
    };
    try {
      p = spawn(process.execPath, [...e.args, '--test', '--test-reporter=tap', '--test-reporter-destination=stdout', '--test-reporter=junit', `--test-reporter-destination=${out}/j/${e.n}.xml`, e.rel],
        { cwd: e.cwd, stdio: ['ignore', fd, fd], detached: true, env: e.strict ? { ...process.env, HP_TEST_STRICT: '1' } : process.env });
    } catch (er) { return fin(null, null, er.message); }
    p.on('error', (er) => fin(null, null, er.message)); p.on('exit', (c, s) => fin(c, s));
  });
  const pool = async (list, n) => { let i = 0; await Promise.all(Array.from({ length: Math.min(n, list.length) }, async () => { while (i < list.length) await (runFile || one)(list[i++]); })); };
  // thường: conc làn; trình duyệt (Chromium SwiftShader ăn CPU/RAM): sau đó, browserConc làn; serialOnly: cuối cùng, một cái một
  // 08/11: server/ ở 8 làn tranh nhau (61–67 tệp "chập chờn" mỗi lượt) — đo: 5 GB chỉ sạch ở 4 ⇒ chạy riêng sau, serverConc (4) làn
  const srv = (e) => /\/server$/.test(e.cwd);
  await pool(plan.entries.filter((e) => !e.serial && !e.browser && !srv(e)), lanes.normal);
  await pool(plan.entries.filter((e) => !e.serial && !e.browser && srv(e)), lanes.server);
  await pool(plan.entries.filter((e) => !e.serial && e.browser), lanes.browser);
  await pool(plan.entries.filter((e) => e.serial), lanes.serial);
  fs.writeFileSync(`${out}/DONE`, `${new Date().toISOString()}\n`);
  exit(0);
}

// ───────────────────────── máy chủ (laptop) ─────────────────────────
let DRY = false, FILES = null, lastStall = 0;
const NOWRITE = () => DRY || (FILES && !SANDBOX);   // --dry, hoặc --files ngoài --sandbox: không ghi state/nhật ký/việc
const writeLine = (line) => { if (NOWRITE()) console.log(`[không ghi nhật ký] ${line}`); else { fs.appendFileSync(L, `${line}\n`); console.log(line); } };
const log = (s) => writeLine(`${s} ${hm()}`);
const stall = (why) => { if (Date.now() - lastStall >= 3600e3) { lastStall = Date.now(); log(`CI_STALL ${why}`); } else console.log(`${hm()} (đã báo trong giờ) CI_STALL ${why}`); };
const git = (cwd, args, timeout = 120000) => execFileSync('git', ['-C', cwd, ...args], { encoding: 'utf8', windowsHide: true, timeout, maxBuffer: 64 << 20, stdio: ['ignore', 'pipe', 'pipe'] });
const gitOk = (cwd, args) => spawnSync('git', ['-C', cwd, ...args], { windowsHide: true, timeout: 120000 }).status === 0;
const gitShowBuf = (sha, p) => { const r = spawnSync('git', ['-C', REPO, 'show', `${sha}:${p}`], { windowsHide: true, maxBuffer: 256 << 20, timeout: 60000 }); return r.status === 0 ? r.stdout : null; };
const docker = (args, timeout = 120000) => spawnSync('docker', args, { encoding: 'utf8', windowsHide: true, timeout, maxBuffer: 16 << 20 });
const subjectOf = (sha) => { try { return git(REPO, ['log', '-1', '--format=%s', sha]).trim(); } catch { return ''; } };
const readdir = (d) => { try { return fs.readdirSync(d); } catch { return []; } };
const isDir = (d) => { try { return fs.statSync(d).isDirectory(); } catch { return false; } };
function loadState() { try { return JSON.parse(fs.readFileSync(STATE, 'utf8')); } catch { return {}; } }
function saveState(st) { if (NOWRITE()) return; const t = `${STATE}.tmp`; fs.writeFileSync(t, JSON.stringify(st, null, 1)); fs.renameSync(t, STATE); }
function readSerial() {
  const t = rd(SERIAL), arr = (v) => (Array.isArray(v) ? v.map(String) : []), none = { serialOnly: [], flaky: [], strict: [], notBrowser: [], browserConc: BROWSER_CONC };
  if (!t.trim()) return none;
  try { const j = JSON.parse(t); return { serialOnly: arr(j.serialOnly), flaky: arr(j.flaky), strict: arr(j.strict), notBrowser: arr(j.notBrowser), browserConc: Math.max(1, Math.min(CONC, Number(j.browserConc) || BROWSER_CONC)) }; }
  catch (e) { stall(`ci/serial.json hỏng (${e.message.slice(0, 60)}) — coi như rỗng`); return none; }
}
const listTests = (sha) => git(REPO, ['ls-tree', '-r', '-z', '--name-only', sha]).split('\0').filter(isTestFile);
// Tệp test dùng trình duyệt: chính nó nhắc chromium/playwright/PW_PATH/CHROME_PATH, hoặc nhắc tới (2 thành phần cuối đường dẫn) một trợ thủ
// .mjs/.js có các từ đó (tests/j13aG_browser.mjs, tools/qa/*_browser.mjs…). Thừa vài tệp chỉ đọc mã tĩnh: vô hại (chỉ chạy ở làn trình duyệt).
const BROWSER_RE = 'chromium|playwright|PW_PATH|CHROME_PATH', browserCache = new Map();
function gitGrepL(sha, pat) {
  const r = spawnSync('git', ['-C', REPO, 'grep', '-l', '-I', ...pat, sha, '--', 'tests', 'server/test', 'tools'], { encoding: 'utf8', windowsHide: true, timeout: 120000, maxBuffer: 16 << 20 });
  if (r.status === 1) return [];
  if (r.status !== 0) throw new Error(`git grep: ${(r.stderr || r.error?.message || '').trim().slice(0, 200)}`);
  return r.stdout.split('\n').filter(Boolean).map((l) => l.slice(sha.length + 1));
}
function browserTests(sha) {
  if (browserCache.has(sha)) return browserCache.get(sha);
  const hits = gitGrepL(sha, ['-E', BROWSER_RE]), helpers = hits.filter((f) => !isTestFile(f) && /\.(?:mjs|cjs|js)$/.test(f) && !SKIP_DIR_RE.test(f));
  const frags = [...new Set(helpers.map((f) => f.split('/').slice(-2).join('/')))];
  const set = new Set([...hits.filter(isTestFile), ...(frags.length ? gitGrepL(sha, ['-F', ...frags.flatMap((x) => ['-e', x])]).filter(isTestFile) : [])]);
  browserCache.set(sha, set); if (browserCache.size > 20) browserCache.delete(browserCache.keys().next().value);
  return set;
}

// Cây trong volume Linux hp-ci-w: chạy bằng người dùng agent (10001) của ảnh; volume mới (gốc root) hoặc tệp test để lại quyền lạ ⇒ một
// container root chown/chmod rồi thử lại một lần. core.trustctime/checkStat: chỉ số git không bị coi bẩn vì ctime ⇒ "git status" trong test nhanh.
const CHECKOUT_SH = [
  'set -e', 'cd /w', '[ -O /w ] || { echo HPCI_NEEDROOT; exit 3; }', '[ -d .git ] || git init -q /w',
  'git config core.autocrlf false; git config core.trustctime false; git config core.checkStat minimal; git config gc.auto 0; git config advice.detachedHead false',
  'mkdir -p .git/objects/info; echo /repo.git/objects > .git/objects/info/alternates',
  'rm -rf .git/refs .git/packed-refs; mkdir -p .git/refs/heads .git/refs/tags',
  'cp -r /repo.git/refs/. .git/refs/ 2>/dev/null || true; find .git/refs -name "*.lock" -delete 2>/dev/null || true',
  'cp /repo.git/packed-refs .git/packed-refs 2>/dev/null || true',
  ...(WORKER ? ['git update-ref refs/heads/noibo "$1"'] : []), // chỉ volume CI; noibo trên mirror vẫn do vpssync2 quản lý
  'git checkout -q -f --detach "$1"', 'git clean -q -ffdx -e node_modules', 'test "$(git rev-parse HEAD)" = "$1"',
  'git update-index -q --refresh >/dev/null 2>&1 || true',
  'echo "HPCI_HEAD=$(git rev-parse HEAD) HPCI_DIRTY=$(git status --porcelain --untracked-files=no | wc -l)"'].join('\n');
function checkout(sha) {
  if (docker(['volume', 'inspect', WVOL]).status !== 0) {
    const c = docker(['volume', 'create', '--label', 'hp-ci=1', WVOL]); if (c.status !== 0) throw new Error(`worktree: tạo volume ${WVOL} lỗi: ${(c.stderr || '').trim().slice(-200)}`);
  }
  const base = ['run', '--rm', '--network', 'none', '--label', 'hp-ci=1', '--mount', `type=volume,source=${WVOL},target=/w`];
  const run = () => docker([...base, '--user', `${AGENT_UID}:${AGENT_UID}`, '--entrypoint', 'bash', '--mount', `type=bind,source=${REPO_GIT},target=/repo.git,readonly`, ...GIT_ENV, IMAGE, '-c', CHECKOUT_SH, 'x', sha], 1800000);
  let r = run();
  if (r.status !== 0) {
    const f = docker([...base, '--user', '0:0', '--entrypoint', 'bash', IMAGE, '-c', `chown -R ${AGENT_UID}:${AGENT_UID} /w && chmod -R u+rwX /w`], 900000);
    if (f.status !== 0) throw new Error(`worktree: sửa quyền volume ${WVOL} lỗi: ${(f.stderr || f.error?.message || '').trim().slice(-200)}`);
    r = run();
  }
  const m = (r.stdout || '').match(/HPCI_HEAD=([0-9a-f]{40}) HPCI_DIRTY=(\d+)/);
  if (r.status !== 0 || !m || m[1] !== sha) throw new Error(`worktree: dựng cây ${s7(sha)} trong volume ${WVOL} lỗi (mã ${r.status}): ${((r.stderr || '') + (r.stdout || '') + (r.error?.message || '')).trim().slice(-300)}`);
  if (m[2] !== '0') console.log(`${hm()} cảnh báo: cây ${s7(sha)} có ${m[2]} tệp lệch chỉ mục sau checkout (thuộc tính eol?)`);
}

// Ảnh: phải có Chromium + playwright-core (test trình duyệt) — thiếu thì mọi test đó tự skip mà vẫn "đạt" ⇒ dừng, không chạy giả.
let imgOk = null;
function imageId() { return (docker(['image', 'inspect', IMAGE, '--format', '{{.Id}}']).stdout || '').trim(); }
function imageCheck() {
  const iid = imageId(); if (!iid) throw new Error(`môi trường: không có ảnh ${IMAGE} (dựng: node tools/ai/box_codex.mjs --ensure)`);
  if (imgOk === iid) return iid;
  const r = docker(['run', '--rm', '--network', 'none', '--entrypoint', 'node', IMAGE, '-e',
    "const fs=require('fs');console.log(JSON.stringify({chrome:fs.existsSync(process.env.CHROME_PATH||'/usr/bin/chromium'),pw:fs.existsSync(process.env.PW_PATH||'/usr/local/lib/node_modules/playwright-core/index.mjs')}))"]);
  let j = {}; try { j = JSON.parse(r.stdout.trim()); } catch {}
  if (!j.chrome || !j.pw) throw new Error(`môi trường: ảnh ${IMAGE} thiếu ${[!j.chrome && 'Chromium', !j.pw && 'playwright-core'].filter(Boolean).join(' + ')} — test trình duyệt sẽ tự skip; dùng ảnh hộp hp-box:2`);
  imgOk = iid; return iid;
}

// Phụ thuộc: volume hp-ci-nm-<phần> mang dấu khoá cache box_deps; chỉ giải lại khi khoá đổi (băm lockfile + package.json + Node).
let BD = null, BNODE = null; const volKey = {};
const readVolKey = (vol) => {
  if (docker(['volume', 'inspect', vol]).status !== 0) return null;
  const r = docker(['run', '--rm', '--network', 'none', '--label', 'hp-ci=1', '--entrypoint', 'cat', '--mount', `type=volume,source=${vol},target=/nm,readonly`, IMAGE, '/nm/.hp-ci-key']);
  return r.status === 0 ? r.stdout.trim() : null;
};
// qa = tools/qa (esbuild + playwright-core ghim): ảnh hộp có sẵn bản toàn cục (NODE_PATH cho require, PW_PATH cho import) ⇒ không gắn
// volume; chỉ kiểm phiên bản khớp tools/qa/package.json (lệch ⇒ dừng: test đỏ giả sẽ bị đổ cho merge nâng phiên bản).
const DEP_PARTS = [['root', ''], ['server', 'server'], ['qa', 'tools/qa']];
// box_deps.ensureDeps khi trượt cache gọi ensureDepsInfra, hàm này GỠ proxy hp-box-deps-proxy nếu lệch cấu hình (vd ảnh cũ) — daemon không
// gỡ container không phải của mình ⇒ trượt cache mà proxy lệch: dừng chờ (việc hộp --deps kế tiếp sẽ dựng lại proxy + cache), không tự dựng.
function infraWouldRecreate() {
  const img = docker(['image', 'inspect', 'hp-box:proxy1', '--format', '{{.Id}}']);
  const c = docker(['container', 'inspect', BD.DEPS_PROXY, '--format', '{{.State.Running}} {{.Image}} {{range .Config.Env}}{{if eq (index (split . "=") 0) "BOX_ALLOW"}}{{.}}{{end}}{{end}}']);
  if (c.status !== 0) return null;   // chưa có ⇒ box_deps tạo mới (không gỡ gì)
  const n = docker(['container', 'inspect', BD.DEPS_PROXY, '--format', '{{range $k, $v := .NetworkSettings.Networks}}{{$k}} {{end}}']);
  const [running, im, allow] = c.stdout.trim().split(' '), nets = n.stdout.trim().split(' ').filter(Boolean).sort().join(',');
  return running === 'true' && im === img.stdout.trim() && allow === `BOX_ALLOW=${BD.DEPS_PROXY_ALLOW}` && nets === `bridge,${BD.DEPS_NET}` ? null
    : `proxy ${BD.DEPS_PROXY} lệch cấu hình (ảnh/env/mạng) — box_deps sẽ gỡ và dựng lại nó; daemon không gỡ container không phải của mình: chờ việc hộp --deps kế tiếp dựng cache`;
}
async function fillVolume(vol, key, mountArgs, script, img = IMAGE) {
  docker(['volume', 'create', '--label', 'hp-ci=1', vol]);
  const r = docker(['run', '--rm', '--network', 'none', '--user', '0:0', '--label', 'hp-ci=1', '--entrypoint', 'bash', '--mount', `type=volume,source=${vol},target=/nm`, ...mountArgs, img, '-c',
    `set -e; find /nm -mindepth 1 -delete; ${script}; chmod -R a+rX /nm; printf %s "$1" > /nm/.hp-ci-key`, 'x', key], 900000);
  if (r.status !== 0) throw new Error(`deps: đổ ${vol} lỗi: ${(r.stderr || r.error?.message || '').trim().slice(-200)}`);
  volKey[vol] = readVolKey(vol);
  if (volKey[vol] !== key) throw new Error(`deps: volume ${vol} không mang khoá ${key.slice(0, 16)} sau khi đổ`);
}
async function prepDeps(sha, st) {
  const mounts = []; st.deps ??= {};
  for (const [name, dir] of DEP_PARTS) {
    const pre = dir ? `${dir}/` : '', pkg = gitShowBuf(sha, `${pre}package.json`), lock = gitShowBuf(sha, `${pre}package-lock.json`);
    if (!pkg || !lock) continue;   // noibo không có package.json gốc
    const hash = crypto.createHash('sha256').update(lock).update('\0').update(pkg).digest('hex'), vol = `hp-ci-nm-${name}`;
    if (name === 'qa') {
      const iid = imageId(), key = `img:${iid.replace(/^sha256:/, '').slice(0, 12)}:${hash.slice(0, 16)}`;
      if (st.deps.qa?.key === key) continue;
      const want = JSON.parse(String(pkg)).dependencies || {}, names = Object.keys(want).filter((p) => /^(@[a-z0-9._-]+\/)?[a-z0-9._-]+$/.test(p));
      const v = docker(['run', '--rm', '--network', 'none', '--entrypoint', 'node', IMAGE, '-e', `const o={};for(const p of ${JSON.stringify(names)}){try{o[p]=require('/usr/local/lib/node_modules/'+p+'/package.json').version}catch{o[p]=null}}console.log(JSON.stringify(o))`]);
      let got = {}; try { got = JSON.parse(v.stdout.trim()); } catch {}
      const bad = names.filter((p) => got[p] !== want[p]);
      if (bad.length) throw new Error(`deps: tools/qa cần ${bad.map((p) => `${p}@${want[p]}`).join(' ')} mà ${IMAGE} có ${bad.map((p) => `${p}@${got[p]}`).join(' ')} — dựng lại ảnh (box_codex --ensure)`);
      console.log(`${hm()} phụ thuộc qa: ${names.map((p) => `${p}@${want[p]}`).join(' ')} = bản toàn cục của ${IMAGE}`);
      st.deps.qa = { hash, key }; continue;
    }
    mounts.push('--mount', `type=volume,source=${vol},target=${dir ? `/w/${dir}` : '/w'}/node_modules,readonly`);
    if (st.deps[name]?.hash === hash && volKey[vol] && volKey[vol] === st.deps[name].key) continue;
    BD ??= await import(pathToFileURL(WORKER ? `${path.posix.dirname(SELF)}/box_deps.mjs` : `${REPO}/tools/ai/box_deps.mjs`).href);
    if (volKey[vol] === undefined) volKey[vol] = readVolKey(vol);
    BNODE ??= BD.nodeVersionOfImage(BD.builderImage());
    if (!BNODE) throw new Error('deps: không đọc được NODE_VERSION của ảnh dựng box_deps');
    const key = BD.depsKey({ lock, pkg, node: BNODE });
    if (volKey[vol] !== key) {
      // cùng các kiểm như readDepsManifests của box_codex: nội dung manifest, base không chỉ trên box/*, lịch sử lockfile không có commit
      // hộp, base không theo dõi tệp dưới node_modules
      const entry = { name, dir, pkg, lock }, tracked = git(REPO, ['ls-tree', '-r', '--name-only', '--full-tree', sha, '--', `${pre}node_modules`]).trim();
      const why = BD.validateDepsManifest(entry) || BD.depsBaseRefReject(REPO, sha, 'noibo') || BD.depsTrust(REPO, sha, entry, []) || (tracked ? `${pre}node_modules có tệp được theo dõi` : null);
      if (why) throw new Error(`deps: ${why}`);
      if (!BD.loadCacheEntry(`${BD.DEPS_CACHE}/${key}`, { key, node: BNODE })) { const busy = infraWouldRecreate(); if (busy) throw new Error(`deps: ${name} chưa có trong cache (khoá ${key.slice(0, 12)}); ${busy}`); }
      const m = await BD.ensureDeps({ entry, node: BNODE, log: (s) => console.log(`${hm()} box_deps: ${s}`) });
      const tar = `${CI}/deps-${name}.tar`; fs.rmSync(tar, { force: true });
      try { fs.linkSync(m.tar, tar); } catch { fs.copyFileSync(m.tar, tar); }   // liên kết cứng: dọn cache không làm mất tar đang giải
      try { await fillVolume(vol, m.key, ['--mount', `type=bind,source=${tar},target=/in/deps.tar,readonly`], 'tar --no-same-owner --no-same-permissions -xf /in/deps.tar -C /nm --strip-components=1'); }
      finally { fs.rmSync(tar, { force: true }); }
      console.log(`${hm()} phụ thuộc ${name}: khoá ${m.key.slice(0, 12)} (${m.cached ? 'cache' : 'mới dựng'}) → ${vol}`);
    }
    st.deps[name] = { hash, key };
  }
  return mounts;
}

function container(sha, dir, mounts) {
  const plan = JSON.parse(fs.readFileSync(`${dir}/plan.json`, 'utf8'));
  const name = WORKER ? path.posix.basename(path.posix.dirname(SELF)) : `hp-ci-${s7(sha)}-${process.pid}-${Date.now() % 1e6}`;
  const args = ['run', '--rm', '--init', '--name', name, '--label', 'hp-ci=1', '--network', 'none', '--cpus', String(WORKER ? REMOTE_CONC : CONC), '--memory', `${plan.memoryMiB}m`, '--memory-swap', `${plan.memoryMiB}m`,
    '--pids-limit', '8192', '--cap-drop', 'ALL', '--security-opt', 'no-new-privileges', '--user', `${AGENT_UID}:${AGENT_UID}`, '--entrypoint', 'node', '-w', '/w',
    '--mount', `type=volume,source=${WVOL},target=/w`, '--mount', `type=bind,source=${REPO_GIT},target=/repo.git,readonly`, '--mount', `type=bind,source=${dir},target=/out`,
    '--mount', `type=bind,source=${SELF},target=/ci/noibo_ci.mjs,readonly`, ...mounts, ...GIT_ENV, IMAGE, '/ci/noibo_ci.mjs', '--runner', '/out/plan.json'];
  fs.writeFileSync(RUNFILE, JSON.stringify({ name, pid: process.pid, sha }));
  return new Promise((resolve) => {
    const out = fs.openSync(`${dir}/container.log`, 'w'); let timedOut = false, done = false;
    const p = spawn('docker', args, { windowsHide: true, stdio: ['ignore', out, out] });
    const timer = setTimeout(() => { timedOut = true; docker(['rm', '-f', name], 60000); }, RUN_TIMEOUT_MIN * 60000);
    const fin = (code, err) => { if (done) return; done = true; clearTimeout(timer); try { fs.closeSync(out); } catch {} fs.rmSync(RUNFILE, { force: true }); resolve({ code, timedOut, err }); };
    p.on('error', (e) => fin(null, e.message)); p.on('exit', (c) => fin(c));
  });
}
function collect(dir, entries) {
  const byN = new Map(rd(`${dir}/results.ndjson`).split('\n').filter(Boolean).map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean).map((x) => [x.n, x]));
  const info = [];
  for (const e of entries) {
    const x = byN.get(e.n); let s, why = '';
    if (!x) { s = 'fail'; why = 'không có kết quả (container dừng/hết giờ)'; }
    else if (x.missing) s = 'missing';
    else if (x.code === 0) s = 'pass';
    else { s = 'fail'; why = x.timedOut ? `quá ${FILE_TIMEOUT_S}s — đã giết` : x.signal ? `tín hiệu ${x.signal}${x.signal === 'SIGKILL' ? ' (hết RAM?)' : ''}` : x.err ? `không chạy được: ${x.err}` : `mã thoát ${x.code}`; }
    const pj = parseJunit(rd(`${dir}/j/${e.n}.xml`)), completeJunit = pj.complete && pj.tests !== null && pj.pass !== null && pj.fail !== null
      && pj.tests === pj.pass + pj.fail + (pj.skipped || 0) + (pj.todo || 0) + (pj.cancelled || 0);
    const pt = s === 'fail' || !completeJunit ? parseTap(rd(`${dir}/f/${e.n}.log`)) : null, c = completeJunit ? pj : (pt || pj);
    const failures = pj.failures.length ? pj.failures : (pt?.failures || []), resource = classifyResourceOutcome({ result: x, failures });
    if (resource) s = 'fail';
    if (s === 'pass' && (!(completeJunit || pt?.complete) || failures.length || c.fail > 0 || c.cancelled > 0)) { s = 'fail'; why = 'báo cáo thiếu/chưa hoàn tất hoặc có test hỏng (container dừng?)'; }
    info.push({ id: e.id, n: e.n, file: e.file, group: e.group, cmd: reproCmd(e), status: s, why, ms: x?.ms ?? null, code: x?.code ?? null, signal: x?.signal ?? null,
      tests: c.tests, pass: c.pass, fail: c.fail, skipped: c.skipped, todo: c.todo, skips: (c.skips || []).slice(0, 10),
      failures: s === 'fail' ? failures.slice(0, 20) : [], ...(resource ? { resource } : {}) });
  }
  return info;
}
// Nhật ký thô: mọi f/<n>.log gộp thành raw.log.gz (giữ hết, nhỏ); tệp đạt bỏ bản rời, tệp hỏng/skip giữ bản rời cho failures.txt.
function pack(dir, info) {
  const parts = [];
  for (const x of info) { const t = rd(`${dir}/f/${x.n}.log`); if (!t && x.status === 'missing') continue; parts.push(`===== ${x.id} [${x.status}${x.why ? `: ${x.why}` : ''}] ${x.cmd}\n${t}\n`); }
  fs.writeFileSync(`${dir}/raw.log.gz`, zlib.gzipSync(Buffer.from(parts.join(''))));
  for (const x of info) if (!isBad(x.status)) fs.rmSync(`${dir}/f/${x.n}.log`, { force: true });
}
// Một lượt container trên sha. Trạng thái đã xét skip theo mốc đếm st.counts (của lần đạt gần nhất, KHÔNG phải sha này).
function makeSuitePlan(sha, st, { only = null, byId = false, conc = CONC } = {}, fixture = null) {
  const ser = fixture?.serial || readSerial(), nb = new Set(ser.notBrowser), br = new Set([...(fixture?.browser || browserTests(sha))].filter((f) => !nb.has(f)));
  const entries = buildPlan(fixture?.files || listTests(sha), { serialOnly: ser.serialOnly, strict: ser.strict, browser: br, only, byId, durations: st.durations || {} });
  const memoryLanes = planMemoryLanes({ memoryMiB: CI_MEMORY_MIB, requested: { normal: conc, server: Math.min(conc, 4), browser: Math.min(conc, ser.browserConc) } });
  return { sha, conc: memoryLanes.normal, serverConc: memoryLanes.server, browserConc: memoryLanes.browser, memoryMiB: memoryLanes.memoryMiB, memoryLanes, fileTimeoutS: FILE_TIMEOUT_S, entries };
}
async function localSuite(sha, dir, st, opts = {}) {
  st.imageId = imageCheck();
  checkout(sha);
  const mounts = await prepDeps(sha, st), plan = makeSuitePlan(sha, st, opts), { entries, conc } = plan;
  fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(`${dir}/plan.json`, JSON.stringify(plan));
  const t0 = Date.now(), c = entries.length ? await container(sha, dir, mounts) : { code: 0 };
  return finishSuite(sha, dir, st, entries, c, conc, t0);
}
function finishSuite(sha, dir, st, entries, c, conc, t0) {
  if (entries.length && !fs.existsSync(`${dir}/DONE`) && !rd(`${dir}/results.ndjson`)) throw new Error(`docker: container ${c.timedOut ? 'quá giờ' : `thoát ${c.code}`}${c.err ? ` ${c.err}` : ''}: ${rd(`${dir}/container.log`).trim().slice(-200)}`);
  const info = collect(dir, entries), r = { info, status: judgeSkips(info, st.counts || {}), seconds: Math.round((Date.now() - t0) / 1000), entries, dir };
  for (const x of info) if (x.resource?.kind === 'OOM' && c.oomKilled === true) x.resource = { kind: 'OOM', source: 'docker-oom', confidence: 'confirmed' };
  r.resource = Object.fromEntries(info.filter((x) => x.resource).map((x) => [x.id, x.resource]));
  if (c.timedOut) r.note = `container quá ${RUN_TIMEOUT_MIN} phút — đã gỡ`;
  fs.writeFileSync(`${dir}/summary.json`, JSON.stringify({ sha, at: new Date().toISOString(), seconds: r.seconds, image: IMAGE, imageId: st.imageId, conc, note: r.note || '', entries: info }, null, 1));
  pack(dir, info);
  return r;
}

// VPS2: chỉ chuyển SHA ghim + runner tin cậy; parser/CIFIX luôn ở laptop. Không ghi refs/heads/noibo.
const VPS2 = { target: 'root@160.22.106.84', key: 'C:/Users/Admin/.ssh/hp_vps_ed25519' };
const SSH_ARGS = ['-p', '6032', '-i', VPS2.key, '-o', 'BatchMode=yes', '-o', 'ConnectTimeout=15', '-o', 'ServerAliveInterval=30', '-o', 'ServerAliveCountMax=2'];
const shq = (s) => `'${String(s).replace(/'/g, `'"'"'`)}'`;
const shellCmd = (args) => args.map(shq).join(' ');
class RemoteHostError extends Error { constructor(stage) { super(`docker: VPS2 ${stage}`); this.stage = stage; } }
// Injectable exec: argv (không shell laptop), stdin, thời hạn và trần output. Tuyệt đối không log argv/env/stderr SSH.
export function ciExec(cmd, args, { timeout = 120000, input = null, stdinFile = null, stdoutFile = null, env = process.env, maxBytes = 16 << 20 } = {}) {
  return new Promise((resolve) => {
    let p, bytes = 0, timedOut = false, over = false, chunks = [], fd = null;
    if (stdoutFile) fd = fs.openSync(stdoutFile, 'w');
    try { p = spawn(cmd, args, { env, windowsHide: true, stdio: ['pipe', 'pipe', 'pipe'] }); }
    catch { if (fd !== null) fs.closeSync(fd); resolve({ code: null }); return; }
    const timer = setTimeout(() => { timedOut = true; p.kill(); }, timeout);
    p.stdout.on('data', (b) => {
      bytes += b.length;
      if (bytes > maxBytes) { over = true; p.kill(); return; }
      try { if (fd !== null) fs.writeSync(fd, b); else chunks.push(b); } catch { over = true; p.kill(); }
    });
    p.stderr.resume(); // đường lỗi có thể chứa khoá/URL: không đưa ra nhật ký hoặc thông báo lỗi
    p.stdin.on('error', () => {});
    p.on('error', () => {});
    p.on('close', (code) => { clearTimeout(timer); if (fd !== null) fs.closeSync(fd); resolve({ code, timedOut, over, stdout: Buffer.concat(chunks).toString('utf8') }); });
    if (stdinFile) { const source = fs.createReadStream(stdinFile); source.on('error', () => p.kill()); p.on('close', () => source.destroy()); source.pipe(p.stdin); }
    else p.stdin.end(input);
  });
}
// Fetch từ bundle (delta với noibo của mirror): cùng SSH của vpssync2, không cần vượt pre-push HPW_NO_PUSH của tác tử.
async function syncCommit(sha, ref, root, repo, exec, ssh) {
  const probe = await ssh(`if git -C /srv/hp/repo cat-file -e ${shq(`${sha}^{commit}`)} 2>/dev/null; then git -C /srv/hp/repo update-ref ${shq(ref)} ${shq(sha)} && echo HPCI_PRESENT; else git -C /srv/hp/repo rev-parse refs/heads/noibo; fi`, { timeout: 60000 });
  if (probe.code !== 0 || probe.timedOut || probe.over) throw new RemoteHostError('git');
  if (probe.stdout.trim() === 'HPCI_PRESENT') return;
  const anchor = probe.stdout.trim(); if (!/^[0-9a-f]{40}$/.test(anchor)) throw new RemoteHostError('git');
  const scratch = fs.mkdtempSync(path.join(os.tmpdir(), 'hp-ci-sync-'));
  const g = async (args) => { const r = await exec('git', args, { timeout: 180000 }); if (r.code !== 0 || r.timedOut || r.over) throw new RemoteHostError('git'); return r.stdout.trim(); };
  try {
    await g(['-C', repo, 'cat-file', '-e', `${anchor}^{commit}`]);
    const objects = await g(['-C', repo, 'rev-parse', '--path-format=absolute', '--git-path', 'objects']);
    if (!path.isAbsolute(objects)) throw new RemoteHostError('git');
    await g(['init', '--bare', '-q', scratch]);
    fs.writeFileSync(path.join(scratch, 'objects/info/alternates'), objects.replace(/\\/g, '/') + '\n');
    await g(['-C', scratch, 'update-ref', ref, sha]);
    const bundle = path.join(scratch, 'pin.bundle');
    await g(['-C', scratch, 'bundle', 'create', bundle, ref, `^${anchor}`]);
    const r = await ssh(`umask 077; mkdir -p ${shq(root)} && cat > ${shq(`${root}/pin.bundle`)} && { umask 022; git -c core.sharedRepository=all -C /srv/hp/repo fetch -q --no-tags ${shq(`${root}/pin.bundle`)} ${shq(`${ref}:${ref}`)}; } && test "$(git -C /srv/hp/repo rev-parse ${shq(ref)})" = ${shq(sha)}`, { timeout: 180000, stdinFile: bundle });
    if (r.code !== 0 || r.timedOut || r.over) throw new RemoteHostError('git');
  } finally { fs.rmSync(scratch, { recursive: true, force: true }); }
}
const remoteFiles = () => Object.fromEntries([
  ['noibo_ci.mjs', SELF], ['box_deps.mjs', `${REPO}/tools/ai/box_deps.mjs`],
  ['box/Dockerfile.2', `${REPO}/tools/ai/box/Dockerfile.2`], ['box/deps-build.mjs', `${REPO}/tools/ai/box/deps-build.mjs`],
].map(([n, f]) => [n, fs.readFileSync(f, 'utf8')]));
const UPLOAD_JS = `const fs=require('fs'),p=require('path');let b='';process.stdin.setEncoding('utf8');process.stdin.on('data',c=>b+=c);process.stdin.on('end',()=>{const j=JSON.parse(b),d=process.argv[1];fs.mkdirSync(d,{recursive:true,mode:0o700});for(const [n,v] of Object.entries(j)){if(!['noibo_ci.mjs','box_deps.mjs','box/Dockerfile.2','box/deps-build.mjs','out/plan.json'].includes(n))throw Error('name');const f=p.join(d,n);fs.mkdirSync(p.dirname(f),{recursive:true});fs.writeFileSync(f,v,{mode:n==='noibo_ci.mjs'||n==='out/plan.json'?0o644:0o600})}fs.chmodSync(d+'/out',0o777)});`;
function artifactNames(plan) { return ['DONE', 'container.log', 'results.ndjson', ...plan.entries.flatMap((e) => [`f/${e.n}.log`, `j/${e.n}.xml`])]; }
export async function importRemoteArtifacts(streamFile, dir, plan) {
  const allowed = new Set(artifactNames(plan)), seen = new Set(); let meta = null, end = false;
  const lines = readline.createInterface({ input: fs.createReadStream(streamFile), crlfDelay: Infinity });
  try {
    for await (const line of lines) {
      if (end) throw new RemoteHostError('artifacts');
      const x = JSON.parse(line);
      if (x.meta) { if (meta || seen.size) throw new RemoteHostError('artifacts'); meta = x.meta; continue; }
      if (x.end === plan.sha) { end = true; continue; }
      if (!meta || !allowed.has(x.name) || seen.has(x.name) || typeof x.data !== 'string' || !/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(x.data)) throw new RemoteHostError('artifacts');
      seen.add(x.name); const f = path.join(dir, x.name); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, Buffer.from(x.data, 'base64'));
    }
    if (!end || meta?.sha !== plan.sha || !/^sha256:[0-9a-f]{64}$/.test(meta.imageId || '') || !meta.container || !seen.has('container.log') || (plan.entries.length && !seen.has('results.ndjson') && !seen.has('DONE'))) throw new RemoteHostError('artifacts');
    return meta;
  } catch { throw new RemoteHostError('artifacts'); }
  finally { lines.close(); }
}
export function createRemoteRunner({ exec = ciExec, local = localSuite, plan = makeSuitePlan, files = remoteFiles, finish = finishSuite,
  logLine = log, resourceCheck = resourcesFor, requested = process.env.CI_HOST, repo = REPO, recordFile = RUNFILE } = {}) {
  let host = requested === 'vps2' ? 'vps2' : 'laptop';
  const ssh = async (cmd, opts = {}) => exec('ssh', [...SSH_ARGS, VPS2.target, cmd], opts);
  return {
    get host() { return host; },
    async run(sha, dir, st, opts = {}) {
      if (!/^[0-9a-f]{40}$/.test(sha)) throw new Error('worktree: CI cần SHA đầy đủ');
      if (host === 'vps2') {
        const p = plan(sha, st, { ...opts, conc: Math.max(1, Math.min(16, opts.conc ?? REMOTE_CONC)) });
        for (let attempt = 1; attempt <= 2; attempt++) {
          const name = `hp-ci-${s7(sha)}-${crypto.randomBytes(8).toString('hex')}`, root = `/srv/hp/work/ci/ops3/${name}`, ref = `refs/heads/hp-ci/${name}`;
          const t0 = Date.now(), transport = `${dir}/remote-artifacts.ndjson`;
          let stage = 'git', failed = null;
          const checked = async (r) => { const v = await r; if (v.code !== 0 || v.timedOut || v.over) throw new RemoteHostError(stage); return v; };
          try {
            fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
            fs.writeFileSync(`${dir}/plan.json`, JSON.stringify(p));
            // Ref riêng của lượt: vpssync2 đổi noibo đồng thời cũng không đổi SHA đang kiểm.
            await syncCommit(sha, ref, root, repo, exec, ssh);
            stage = 'upload';
            await checked(ssh(shellCmd(['node', '-e', UPLOAD_JS, root]), { input: JSON.stringify({ ...files(), 'out/plan.json': JSON.stringify(p) }), timeout: 60000 }));
            if (recordFile) fs.writeFileSync(recordFile, JSON.stringify({ name, host: 'vps2', root, ref, pid: process.pid, sha }));
            stage = 'ssh/docker';
            const worker = shellCmd(['env', 'CI_HOST=laptop', `HP_WORK=/srv/hp/work`, `CI_IMAGE=${IMAGE}`, `CI_CONCURRENCY=${REMOTE_CONC}`, `CI_FILE_TIMEOUT_S=${FILE_TIMEOUT_S}`, `CI_RUN_TIMEOUT_MIN=${RUN_TIMEOUT_MIN}`,
              'timeout', '--signal=TERM', '--kill-after=60s', `${RUN_TIMEOUT_MIN * 60 + 3600}s`, 'flock', '-n', '/srv/hp/work/ci/noibo-ci.lock', 'node', `${root}/noibo_ci.mjs`, '--remote-worker', `${root}/out/plan.json`]);
            await checked(ssh(`trap ${shq(`docker rm -f ${shq(name)} >/dev/null 2>&1 || true`)} EXIT HUP INT TERM; ${worker}`, { timeout: (RUN_TIMEOUT_MIN * 60 + 3660) * 1000 }));
            stage = 'download';
            await checked(ssh(shellCmd(['node', `${root}/noibo_ci.mjs`, '--remote-export', `${root}/out/plan.json`]), { timeout: 180000, stdoutFile: transport, maxBytes: 512 << 20 }));
            const meta = await importRemoteArtifacts(transport, dir, p);
            st.imageId = meta.imageId; st.deps = meta.deps;
            return finish(sha, dir, st, p.entries, meta.container, p.conc, t0);
          } catch (e) { failed = e instanceof RemoteHostError ? e.stage : stage; }
          finally {
            // Chỉ tài nguyên tên ngẫu nhiên của lượt này. CANCEL ngăn worker bắt đầu test sau khi mất SSH.
            await ssh(`if test -d ${shq(root)}; then touch ${shq(`${root}/CANCEL`)}; fi; docker rm -f ${shq(name)} >/dev/null 2>&1 || true; git -C /srv/hp/repo update-ref -d ${shq(ref)} ${shq(sha)}; flock -n /srv/hp/work/ci/noibo-ci.lock sh -c ${shq(`rm -rf -- ${shq(root)}`)}`, { timeout: 60000 }).catch(() => {});
            fs.rmSync(transport, { force: true });
            if (recordFile) { try { if (JSON.parse(rd(recordFile)).name === name) fs.rmSync(recordFile, { force: true }); } catch {} }
          }
          if (attempt === 2) { host = 'laptop'; logLine(`CI_HOST_FALLBACK vps2 -> laptop failures=2 stage=${failed}`); }
        }
      }
      const busy = resourceCheck('laptop'); if (busy) throw new Error(`docker: fallback laptop — ${busy}`);
      return local(sha, dir, st, opts);
    },
  };
}
let suiteRunner = null;
const getSuiteRunner = () => suiteRunner ??= createRemoteRunner();
const suite = (...args) => getSuiteRunner().run(...args); // lượt chính, rerun, prev và bisect đều đi cùng đường
async function remoteWorker(planFile) {
  const root = path.posix.dirname(SELF), plan = JSON.parse(rd(planFile));
  let stage = 'plan';
  try {
    if (!/^[0-9a-f]{40}$/.test(plan.sha)) throw new Error('worktree');
    setSandbox(`${root}/sandbox`);
    stage = 'resources'; const busy = resourcesFor('worker'); if (busy) throw new Error('resources');
    stage = 'image';
    const st = { imageId: imageCheck() };
    stage = 'checkout';
    checkout(plan.sha);
    stage = 'deps';
    const mounts = await prepDeps(plan.sha, st);
    if (fs.existsSync(`${root}/CANCEL`)) throw new Error('cancelled');
    stage = 'container';
    const c = plan.entries.length ? await container(plan.sha, path.posix.dirname(planFile), mounts) : { code: 0 };
    if (plan.entries.length && !rd(`${path.posix.dirname(planFile)}/DONE`) && !rd(`${path.posix.dirname(planFile)}/results.ndjson`)) throw new Error('docker');
    fs.writeFileSync(`${root}/result.json`, JSON.stringify({ sha: plan.sha, imageId: st.imageId, deps: st.deps || {}, container: c }));
  } catch { console.log(`HPCI_REMOTE_ERROR stage=${stage}`); process.exitCode = 71; }
}
async function remoteExport(planFile) {
  const root = path.posix.dirname(planFile), plan = JSON.parse(rd(planFile));
  // Container chỉ ghi /out; metadata worker ở ngoài mount đó.
  console.log(JSON.stringify({ meta: JSON.parse(rd(`${path.posix.dirname(root)}/result.json`)) }));
  for (const name of artifactNames(plan)) {
    const f = `${root}/${name}`, parent = path.posix.dirname(f);
    if (!fs.existsSync(f)) continue;
    if (!fs.lstatSync(parent).isDirectory() || fs.lstatSync(parent).isSymbolicLink() || !fs.lstatSync(f).isFile()) throw new Error('artifact type');
    const fd = fs.openSync(f, fs.constants.O_RDONLY | fs.constants.O_NOFOLLOW);
    try { console.log(JSON.stringify({ name, data: fs.readFileSync(fd).toString('base64') })); } finally { fs.closeSync(fd); }
  }
  console.log(JSON.stringify({ end: plan.sha }));
}
const counts = (status) => { const v = Object.values(status); return { pass: v.filter((s) => s === 'pass').length, fail: v.filter((s) => s === 'fail').length, skip: v.filter((s) => s === 'skip').length }; };

// Đặc tả gốc của tag: --task-file của việc mang --tag <TAG> trong các hàng; không có ⇒ phaseD/jobs/<TAG>.md.
function findSpec(tag) {
  if (!tag) return null;
  for (const q of SPEC_QUEUES) for (const f of readdir(q)) {
    const t = rd(`${q}/${f}`); if (!new RegExp(`--tag ${tag.replace(/[.]/g, '\\.')}[\\s)]`).test(t) && !new RegExp(`^ID=${tag}\\s*$`, 'm').test(t)) continue;
    const tf = (t.match(/--task-file (\S+?)[\s)]/) || [])[1]; if (tf && fs.existsSync(tf)) return tf;
  }
  for (const c of [`${PD}/jobs/${tag}.md`, `${PD}/jobs/${tag}-FOLLOWUP.md`]) if (fs.existsSync(c)) return c;
  return null;
}
function excerpt(p) {
  let sum = null; try { sum = JSON.parse(fs.readFileSync(`${p.run}/summary.json`, 'utf8')); } catch {}
  const byId = new Map((sum?.entries || []).map((x) => [x.id, x])), head = `# Tệp test mới hỏng/skip trên noibo — CI phaseD/noibo_ci.mjs\n# tip ${p.tip} | sha trước (các tệp này đạt) ${p.prev || '?'} | merge thủ phạm ${p.merge} "${p.subject || ''}" (tag ${p.tag || '?'})\n# Môi trường: container ${IMAGE} --network none (Chromium + playwright-core + esbuild như hộp), Node 24, mỗi tệp chạy riêng bằng lệnh ghi dưới (từ gốc repo).\n`;
  const parts = [head];
  for (const id of p.ids) {
    const x = byId.get(id); let s = `\n===== ${id}${x ? ` — ${x.status === 'skip' ? 'SKIP: ' : ''}${x.why || x.status} (${x.ms ?? '?'} ms)` : ' — (không còn chi tiết lượt chạy)'}\nlệnh: ${x?.cmd || id}\n`;
    if (x) {
      s += `kết quả: tests=${x.tests ?? '?'} pass=${x.pass ?? '?'} fail=${x.fail ?? '?'} skipped=${x.skipped ?? '?'}\n`;
      for (const f of x.failures || []) s += `* ${f.name}: ${String(f.message).slice(0, 400)}\n${String(f.detail || f.location || '').split('\n').slice(0, 25).map((l) => `    ${l}`).join('\n')}\n`;
      for (const k of x.skips || []) s += `- skip "${k.name}": ${String(k.message).slice(0, 300)}\n`;
      const raw = rd(`${p.run}/f/${x.n}.log`).split('\n'); s += `--- đuôi nhật ký thô (${Math.min(80, raw.length)}/${raw.length} dòng) ---\n${raw.slice(-80).join('\n')}\n`;
    }
    parts.push(s.length > 16000 ? `${s.slice(0, 16000)}\n…(cắt)\n` : s);
  }
  return { text: parts.join('').slice(0, 250000), byId };
}
const DIFF_CAP = 2 << 20;
function culpritFiles(p, inDir) {
  let diff;
  try {
    diff = git(REPO, ['-c', 'core.quotepath=false', 'diff', '--stat=200', '--patch', '--no-color', '--no-ext-diff', '--no-textconv', '-M', `${p.merge}^1`, p.merge], 300000);
    if (diff.length > DIFF_CAP) diff = `${diff.slice(0, DIFF_CAP)}\n…(CẮT ở 2 MB — toàn bộ ${diff.length} ký tự; phần --stat ở đầu liệt kê đủ tệp)\n`;
  } catch (e) { diff = `(không lấy được diff ${p.merge}^1..${p.merge}: ${String(e.message).split('\n')[0].slice(0, 200)})\n`; }
  fs.writeFileSync(`${inDir}/culprit.diff`, diff);
  let lg = '';
  try {
    const anc = p.prev && gitOk(REPO, ['merge-base', '--is-ancestor', p.prev, p.tip]);
    lg = git(REPO, ['log', '--first-parent', '--format=%H %ad %s', '--date=format:%m-%d %H:%M', ...(anc ? [`${p.prev}..${p.tip}`] : ['-n', '40', p.tip])])
      .split('\n').filter(Boolean).map((l) => `${l.startsWith(p.merge) ? '=> ' : '   '}${l.slice(0, 12)}${l.slice(40)}`).join('\n');
    lg = `# merge first-parent noibo ${anc ? `${s7(p.prev)}..${s7(p.tip)}` : `(40 cuối tới ${s7(p.tip)}; ${s7(p.prev)} không còn là tổ tiên)`}, mới nhất trước; "=>" = thủ phạm ${s7(p.merge)}\n${lg}\n`;
  } catch (e) { lg = `(không lấy được nhật ký: ${String(e.message).split('\n')[0].slice(0, 200)})\n`; }
  fs.writeFileSync(`${inDir}/culprit_log.txt`, lg);
  const sp = findSpec(p.tag);
  if (sp) fs.writeFileSync(`${inDir}/orig_spec.md`, rd(sp).slice(0, 256 * 1024)); else fs.rmSync(`${inDir}/orig_spec.md`, { force: true });
  return !!sp;
}
// CIFIX: số đặt chỗ trong state ('creating' + bản ghi p) TRƯỚC khi ghi tệp nào; hàng đợi ghi CUỐI (vpssync2 chỉ đọc *.job); xong ⇒ 'open' + lưu.
// Dừng giữa chừng ⇒ lượt sau làm nốt đúng số đó (đã có tệp hàng đợi ⇒ chỉ đánh dấu mở), không cấp số mới, không xếp trùng.
const queuedFile = (T) => readdir(QV2).find((f) => new RegExp(`^\\d+-${T}\\.`).test(f));
export function openFollowup(T, queues = QUEUES) {
  if (!T || !/^[A-Za-z0-9]+$/.test(T)) return null;
  // 09/11: việc đã gửi VPS chỉ có .sent trên laptop (CIFIX11 trùng XB5b6FFU) ⇒ .sent chưa .done/.rc cũng là đang mở
  const re = new RegExp(`^(\\d+[a-z]?-${T}(?:F|FU|c|B)+)\\.(job|running|sent)$`);
  for (const q of queues) {
    const fl = readdir(q);
    // hộp xong (.done) mà chưa soát xong (ADV_DONE/ABANDON/ADV_SKIP) vẫn là đang mở (CIFIX11 mở lúc XB5b6FFU đang được soát)
    const reviewed = (base) => { const t = base.replace(/^\d+[a-z]?-/, ''); const g = rd(L); return new RegExp(`^((ADV_DONE|ABANDON|ADV_SKIP|NOIBO_MERGED) ${t}|NOIBO_MERGED ${t}B) `, 'm').test(g) || (t.endsWith('B') && new RegExp(`^NOIBO_MERGED ${t.slice(0, -1)} `, 'm').test(g)); };   // bản song sinh B đã gộp ⇒ A bị giữ = đóng
    const f = fl.find((x) => { const m = x.match(re); return m && !fl.includes(`${m[1]}.cancelled`) && !((fl.includes(`${m[1]}.done`) || fl.includes(`${m[1]}.rc`)) && reviewed(m[1])); });
    if (f) return f;
  }
  return null;
}
function reserveFix(p, st) {
  const names = [...readdir(JOBS), ...readdir(ATT), ...QUEUES.flatMap(readdir), ...Object.keys(st.cifix || {}).map((k) => `CIFIX${k}`)];
  const k = nextCifix(names);
  (st.cifix ??= {})[k] = { ids: p.ids, tag: p.tag, merge: p.merge, subject: p.subject, tip: p.tip, round: p.round || 1, at: new Date().toISOString(), state: 'creating', p };
  saveState(st);
  return k;
}
function writeFix(k, st) {
  const c = st.cifix[k], p = c.p, T = `CIFIX${k}`, inDir = `${ATT}/${T}-in`;
  if (!isDir(QV2)) throw new Error(`hàng đợi ${QV2} không có — ${T} chờ`);
  if (!queuedFile(T)) {
    const { text, byId } = excerpt(p);
    fs.mkdirSync(`${inDir}/logs`, { recursive: true });
    fs.writeFileSync(`${inDir}/failures.txt`, text);
    let budget = 8 << 20, nlog = 0;   // ≤ 40 nhật ký, tổng ≤ 8 MB (vụ hàng loạt: hàng trăm tệp)
    for (const id of p.ids) {
      if (nlog >= 40 || budget <= 0) break;
      const x = byId.get(id), raw = x ? rd(`${p.run}/f/${x.n}.log`) : ''; if (!raw) continue;
      const t = raw.slice(-Math.min(512 * 1024, budget)); fs.writeFileSync(`${inDir}/logs/${id.replace(/[^A-Za-z0-9._-]+/g, '_')}.log`, t); budget -= t.length; nlog++;
    }
    const hasSpec = culpritFiles(p, inDir);
    const entries = p.ids.map((id) => ({ id, cmd: byId.get(id)?.cmd || id, why: byId.get(id)?.why || '', skip: byId.get(id)?.status === 'skip', fresh: (p.fresh || []).includes(id) }));
    fs.writeFileSync(`${inDir}/ids.txt`, entries.map((e) => `${e.id}\t${e.cmd}\t${e.skip ? 'SKIP ' : ''}${e.fresh ? 'MỚI ' : ''}${e.why}`).join('\n') + '\n');
    fs.writeFileSync(`${JOBS}/${T}.md`, specText({ k, tag: p.tag, merge: p.merge, subject: p.subject, tip: p.tip, prev: p.prev, entries, hasSpec, round: p.round || 1, prevFix: p.prevFix, note: p.note }));
    const tmp = `${QV2}/.${T}.tmp`; fs.writeFileSync(tmp, jobText({ k, tag: p.tag, merge: p.merge, n: p.ids.length })); fs.renameSync(tmp, `${QV2}/09-${T}.job`);
    log(`CI_FIXJOB ${T} ${p.tag || '?'}`);
  } else console.log(`${hm()} ${T}: đã có ${queuedFile(T)} trong hàng — chỉ đánh dấu mở`);
  c.state = 'open'; delete c.p; saveState(st);
}
// CIFIX đã gộp và CI đã chạy trên tip chứa nó: tệp vẫn hỏng ⇒ vòng 2 (tối đa 2 vòng/nhóm), sau đó CI_GIVEUP cho người quyết.
// Đóng bằng ABANDON/CI_CLOSE (người quyết) ⇒ tệp skip của nó nhận số đếm hiện tại làm mốc mới (chấp nhận skip).
function reviewFixes(st, glog) {
  for (const [k, c] of Object.entries(st.cifix || {})) {
    if (c.state === 'closed' || c.state === 'creating') continue;
    const still = (c.ids || []).filter((id) => isBad(st.results?.[id])), byHand = new RegExp(`^(?:ABANDON|CI_CLOSE) CIFIX${k}(?![0-9])`, 'm').test(glog);
    if (!still.length || byHand) {
      c.state = 'closed';
      if (byHand) for (const id of still) if (st.results[id] === 'skip' && st.skipCur?.[id]) { (st.counts ??= {})[id] = st.skipCur[id]; delete st.skipCur[id]; }
      continue;
    }
    const ordinary = still.filter((id) => !st.resource?.[id]);
    if (!ordinary.length) continue; // no follow-up code job while only resource evidence remains
    const ms = [...glog.matchAll(new RegExp(`^NOIBO_MERGED CIFIX${k}[A-Za-z]*\\s+([0-9a-f]{7,40})\\b`, 'gm'))], sha = ms.length ? ms[ms.length - 1][1] : null;
    if (!sha || !st.tested || !gitOk(REPO, ['merge-base', '--is-ancestor', sha, st.tested])) continue;
    c.state = 'closed';
    if ((c.round || 1) < 2) {
      (st.pending ??= []).push({ ids: ordinary, tag: c.tag, merge: c.merge, subject: c.subject, tip: st.tested, prev: c.tip, run: `${RUNS}/${st.tested}`, round: (c.round || 1) + 1, prevFix: `CIFIX${k}` });
      log(`CI_STILL ${s7(st.tested)} CIFIX${k} đã gộp mà ${ordinary.length} tệp vẫn hỏng: ${listFiles(ordinary)} — xếp vòng 2`);
    } else log(`CI_GIVEUP CIFIX${k}: ${ordinary.length} tệp vẫn hỏng sau 2 vòng sửa: ${listFiles(ordinary)} — cần người quyết (CI_CLOSE CIFIX${k} = chấp nhận)`);
  }
}
function flushPending(st, glog) {
  if (NOWRITE()) return;
  for (const [k, c] of Object.entries(st.cifix || {})) {
    if (c.state !== 'creating') continue;
    const T = `CIFIX${k}`;
    if (queuedFile(T) || !c.p) { c.state = 'open'; delete c.p; saveState(st); continue; }
    if (!(c.ids || []).some((id) => isBad(st.results?.[id]))) { c.state = 'closed'; c.dropped = 'tệp đã xanh trước khi xếp xong'; delete c.p; saveState(st); console.log(`${hm()} ${T}: bỏ (tệp đã xanh)`); continue; }
    c.ids = c.ids.filter((id) => !st.resource?.[id]); c.p.ids = c.p.ids.filter((id) => !st.resource?.[id]);
    if (!c.ids.length) { c.state = 'closed'; c.dropped = 'resource-only; no code regression confirmed'; delete c.p; saveState(st); continue; }
    writeFix(Number(k), st);
  }
  if (!st.pending?.length) return;
  const open = openCifix(st.cifix, glog, st.results || {}), covered = new Set(open.flatMap((k) => st.cifix[k].ids || []));
  st.pending = st.pending.map((p) => ({ ...p, ids: p.ids.filter((id) => !covered.has(id) && isBad(st.results?.[id]) && !st.resource?.[id]) })).filter((p) => p.ids.length);
  let slots = fixSlots(open);
  if (slots > 0 && st.pending.length && !isDir(QV2)) throw new Error(`hàng đợi ${QV2} không có — ${st.pending.length} nhóm CIFIX chờ (không cấp số)`);
  // 09/11: việc gây lỗi đang có vòng sửa (<tag>F/FU/c/B) chạy hoặc chờ ⇒ chưa mở CIFIX (CIFIX5/6 trùng XB5b9FU/XB5b5FU); CI lượt sau tự xét lại.
  const held = [];
  while (slots > 0 && st.pending.length) {
    const p = st.pending.shift(), fu = openFollowup(p.tag);
    if (fu) { held.push(p); if (!(st.fuNote ??= {})[`${p.tag}:${fu}`]) { st.fuNote[`${p.tag}:${fu}`] = 1; log(`CI_COVERED ${p.tag}: vòng sửa ${fu} đang chạy/chờ — chưa mở CIFIX, CI lượt sau xét lại`); } continue; }
    slots--; const k = reserveFix(p, st); writeFix(k, st);
  }
  st.pending.unshift(...held);
  const sig = st.pending.map((p) => p.ids.join(',')).join('|');
  if (st.pending.length && st.holdSig !== sig) { st.holdSig = sig; log(`CI_FIXJOB_HOLD ${st.pending.length} nhóm chờ — đã có ${CAP} CIFIX mở (${openCifix(st.cifix, glog, st.results || {}).map((k) => `CIFIX${k}`).join(' ')})`); }
}
// Tệp test có ở sha trước mà không còn ⇒ một dòng CI_GONE theo merge đã xoá (không xếp việc: xoá có thể có chủ đích — người xem).
function reportGone(prev, tip, gone) {
  const files = [...new Set(gone.map(fileOf))];
  let del = {};
  try { if (gitOk(REPO, ['merge-base', '--is-ancestor', prev, tip])) del = parseDeletions(git(REPO, ['log', '--first-parent', '--diff-merges=first-parent', '--diff-filter=D', '--name-only', '--format=@@%H%x09%s', `${prev}..${tip}`, '--', ...files.slice(0, 300)])); } catch {}
  const by = new Map();
  for (const f of files) { const d = del[f], key = d ? d.sha : ''; by.set(key, [...(by.get(key) || []), f]); }
  for (const [sha, fs_] of by) log(`CI_GONE ${s7(tip)} ${fs_.length} tệp test không còn: ${listFiles(fs_)} — ${sha ? `xoá bởi ${parseTag(del[fs_[0]].subject) || '?'} (${s7(sha)})` : 'không rõ merge (đổi tên/viết lại lịch sử?)'}`);
}

async function cycle(tip, st) {
  const t0 = Date.now(), dir = `${RUNS}/${tip}`, flaky = readSerial().flaky, prev = st.tested, prevRes = st.results || {};
  const r = await suite(tip, dir, st, { only: FILES });
  const now = { ...r.status }, resource = { ...(r.resource || {}) }, prevResource = st.resource || {}, c0 = counts(now), total = c0.pass + c0.fail + c0.skip;
  const pv = Object.values(prevRes), prevFail = pv.length ? pv.filter(isBad).length / pv.length : 0;
  let massNote = '';
  if (isMass({ fail: c0.fail, total, prevFail })) {   // nghi môi trường: kiểm mẫu ở sha trước cùng ảnh, cùng volume
    if (!prev) throw new Error(`môi trường: mốc ${s7(tip)} có ${c0.fail}/${total} tệp hỏng — không có sha trước để so (xem ${dir}/container.log)`);
    const sample = spread(Object.keys(now).filter((id) => now[id] === 'fail' && prevRes[id] === 'pass'), ENV_SAMPLE);
    const pr = sample.length ? await suite(prev, `${dir}/envcheck-${s7(prev)}`, st, { only: sample, byId: true }) : null;
    const badPrev = sample.filter((id) => isBad(pr?.status[id]));
    if (envVerdict(sample.length, badPrev.length) === 'env') throw new Error(`môi trường: ${c0.fail}/${total} tệp hỏng ở ${s7(tip)} và ${badPrev.length}/${sample.length} tệp mẫu cũng hỏng ở ${s7(prev)} — không đổ lỗi (xem ${dir}/container.log)`);
    massNote = `hỏng hàng loạt ${c0.fail}/${total} nhưng ${sample.length - badPrev.length}/${sample.length} tệp mẫu đạt ở ${s7(prev)} ⇒ hồi quy mã`;
    log(`CI_MASS ${s7(tip)} ${massNote} — lọc + bisect`);
  }
  if (!prev) {   // mốc: chỉ ghi lỗi đã biết
    const bad = r.info.filter((x) => isBad(x.status));
    if (!NOWRITE()) fs.writeFileSync(BASEF, `# CI noibo mốc ${tip} ${new Date().toISOString()} (ảnh ${IMAGE}): ${bad.length} tệp hỏng sẵn (không xếp việc sửa). Cột: id, lý do, lỗi đầu tiên.\n`
      + bad.map((x) => `${x.id}\t${x.why}\t${String(x.failures[0]?.message || '').replace(/\s+/g, ' ').slice(0, 200)}`).join('\n') + '\n');
    log(`CI_BASELINE ${s7(tip)} pass=${c0.pass} fail=${c0.fail} (known failures: ci/baseline_failures.txt)`);
    Object.assign(st, { tested: tip, baseline: tip, results: now, testedAt: new Date().toISOString() });
  } else {
    const cl = classify({ now, prev: prevRes, flaky, resource, prevResource });
    const R = cl.newFail.filter((id) => resource[id]), resourceConfirmed = [];
    let newFail = cl.newFail.filter((id) => !resource[id]), drift = [];
    if (R.length) {
      const ids = R.length > BIG ? spread(R, SAMPLE) : R;
      const rr = await suite(tip, `${dir}/rerun-resource`, st, { only: ids, byId: true, conc: 1 });
      for (const id of ids) {
        if (rr.resource?.[id]) resource[id] = rr.resource[id];
        else if (rr.status[id] === 'fail' && rr.info.some((x) => x.id === id && x.code != null && x.failures?.length)) { delete resource[id]; resourceConfirmed.push(id); }
        // A passing rerun cannot prove a resource failure was flaky. Unsampled ids also remain fail.
        now[id] = 'fail';
      }
    }
    if (newFail.length) {   // lọc chập chờn: chạy lại riêng (≤ 8 tệp: từng tệp một; nhiều hơn: 4 song song; > 40: mẫu 12 xác nhận cả tập)
      let confirmed = null;
      if (newFail.length > BIG) {
        const sm = spread(newFail, SAMPLE), rs = await suite(tip, `${dir}/rerun-sample`, st, { only: sm, byId: true, conc: 4 });
        if (sm.filter((id) => isBad(rs.status[id])).length >= sm.length - 1) confirmed = newFail;
      }
      if (!confirmed) {
        const rr = await suite(tip, `${dir}/rerun`, st, { only: newFail, byId: true, conc: newFail.length > 8 ? 4 : 1 });
        const flk = newFail.filter((id) => !isBad(rr.status[id]));
        confirmed = newFail.filter((id) => isBad(rr.status[id]));
        if (flk.length) { for (const id of flk) { now[id] = 'pass'; (st.flakeSeen ??= {})[id] = (st.flakeSeen[id] || 0) + 1; } log(`CI_FLAKY ${s7(tip)} ${flk.length} tệp hỏng rồi đạt khi chạy lại riêng: ${listFiles(flk)} (cân nhắc ci/serial.json serialOnly/flaky)`); }
      }
      newFail = confirmed;
    }
    newFail.push(...resourceConfirmed); // ordinary assertion on the resource rerun is already confirmed
    // bisect coi sha trước là ĐẠT — kiểm lại thật ở sha trước (cùng ảnh, cùng phụ thuộc hiện tại): vẫn hỏng ⇒ môi trường/ảnh/thời gian, không do merge
    if (newFail.length && !massNote && gitOk(REPO, ['cat-file', '-e', `${prev}^{commit}`])) {
      const vs = newFail.length > BIG ? spread(newFail, SAMPLE) : newFail;
      const vr = await suite(prev, `${dir}/prev-${s7(prev)}`, st, { only: vs, byId: true, conc: vs.length > 8 ? 4 : 1 });
      const badPrev = vs.filter((id) => isBad(vr.status[id]));
      drift = newFail.length > BIG ? (envVerdict(vs.length, badPrev.length) === 'env' ? newFail : badPrev) : badPrev;
      if (drift.length) { const ds = new Set(drift); newFail = newFail.filter((id) => !ds.has(id)); log(`CI_DRIFT ${s7(tip)} ${drift.length} tệp mới hỏng mà chạy lại ở ${s7(prev)} cũng hỏng (môi trường/ảnh/thời gian, không do merge — không xếp CIFIX): ${listFiles(drift)}`); }
    }
    if (newFail.length) {
      let commits = [], note = massNote;
      if (gitOk(REPO, ['merge-base', '--is-ancestor', prev, tip])) commits = git(REPO, ['rev-list', '--first-parent', '--reverse', `${prev}..${tip}`]).split('\n').filter(Boolean);
      else note = `${s7(prev)} không còn là tổ tiên của tip (noibo bị viết lại) — không bisect được`;
      let groups = [{ index: commits.length - 1, files: newFail }];
      if (commits.length > 1) {
        let bn = 0;
        try { groups = await bisectSampled(commits.length, newFail, async (i, ids) => { const b = await suite(commits[i], `${dir}/bisect${++bn}-${s7(commits[i])}`, st, { only: ids, byId: true }); return ids.filter((id) => isBad(b.status[id])); }); }
        catch (e) {   // docker/worktree chập chờn ⇒ bỏ lượt, thử lại (không đổ lỗi sai); không dựng được phụ thuộc của commit cũ ⇒ đổ cho tip, ghi chú
          if (!/^deps:/.test(e.message)) throw e;
          note = `bisect dừng (${e.message.slice(0, 120)}) — đổ cho tip`; groups = [{ index: commits.length - 1, files: newFail }];
        }
      }
      for (const g of groups) {
        const merge = commits[g.index] || tip, subject = subjectOf(merge), tag = parseTag(subject), fl = g.files.filter((id) => now[id] === 'fail'), sk = g.files.filter((id) => now[id] === 'skip');
        if (fl.length) log(`CI_FAIL ${s7(tip)} ${fl.length} tệp mới hỏng: ${listFiles(fl)} — do ${tag || '?'} (${s7(merge)})`);
        if (sk.length) log(`CI_SKIP ${s7(tip)} ${sk.length} tệp mới bị bỏ qua (skip tăng/không chạy test nào): ${listFiles(sk)} — do ${tag || '?'} (${s7(merge)})`);
        if (!NOWRITE()) (st.pending ??= []).push({ ids: g.files, fresh: g.files.filter((id) => !(id in prevRes)), tag, merge, subject, tip, prev, run: dir, round: 1, note });
      }
    }
    if (!FILES && cl.gone.length) reportGone(prev, tip, cl.gone);
    if (cl.fixed.length) log(`CI_GREEN ${s7(tip)} sửa xong: ${listFiles(cl.fixed, 12)}`);
    if (!newFail.length && !drift.length && !cl.fixed.length && !Object.keys(resource).length) { const c1 = counts(now); log(`CI_OK ${s7(tip)} pass=${c1.pass} fail=${c1.fail} skip=${c1.skip} ${Math.round((Date.now() - t0) / 1000)}s`); }
    Object.assign(st, { tested: tip, results: now, testedAt: new Date().toISOString() });
  }
  // Every resource row, including baseline/still and unsampled ids; no abbreviated list.
  for (const kind of ['OOM', 'TIMEOUT']) {
    const ids = Object.keys(resource).filter((id) => resource[id].kind === kind && now[id] === 'fail').sort();
    if (ids.length) log(`CI_${kind} ${s7(tip)} n=${ids.length} confirmed=${ids.filter((id) => resource[id].confidence === 'confirmed').length}: ${ids.join(' ')}`);
  }
  st.resource = Object.fromEntries(Object.entries(resource).filter(([id]) => now[id] === 'fail').map(([id, r]) => [id, r.kind]));
  // mốc đếm cho phát hiện skip: chỉ tệp ĐẠT thật ở lượt chính (giữ mốc tốt khi đang skip/hỏng/chập chờn); skipCur = số đếm hiện tại của tệp skip
  st.counts ??= {}; st.skipCur ??= {};
  for (const x of r.info) {
    const c = countsOf(x); if (!c) continue;
    if (x.status === 'pass') { st.counts[x.id] = c; delete st.skipCur[x.id]; } else if (x.status === 'skip') st.skipCur[x.id] = c;
  }
  if (!FILES) for (const m of [st.counts, st.skipCur]) for (const id of Object.keys(m)) if (!(id in now)) delete m[id];
  const ug = FILES ? [] : ungrouped(r.entries.map((e) => e.file)), ugSig = ug.join(',');
  if (ug.length && st.ungroupedSig !== ugSig) log(`CI_UNGROUPED ${s7(tip)} ${ug.length} tệp test ngoài mọi nhóm (chạy từ gốc repo — thêm nhóm trong noibo_ci GROUPS): ${listFiles(ug)}`);
  st.ungroupedSig = ugSig;
  st.durations ??= {}; for (const x of r.info) if (x.ms != null) st.durations[x.id] = x.ms;
  st.lastRun = { sha: tip, seconds: Math.round((Date.now() - t0) / 1000), suiteSeconds: r.seconds, ...counts(now), at: new Date().toISOString(), note: r.note || '' };
  console.log(`${hm()} lượt ${s7(tip)} xong: ${JSON.stringify(st.lastRun)} — ${dir}`);
}

function pruneRuns() {
  for (const d of readdir(RUNS)) { const p = `${RUNS}/${d}`; try { if (Date.now() - fs.statSync(p).mtimeMs > KEEP_DAYS * 86400e3) fs.rmSync(p, { recursive: true, force: true }); } catch {} }
}
function resourcesFor(host, { freeMb = Math.round(os.freemem() / 2 ** 20), statfs = fs.statfsSync } = {}) {
  if (host !== 'vps2' && freeMb < MIN_FREE_MB) return `RAM trống ${freeMb} MB < ${MIN_FREE_MB} — chờ`;
  const disk = host === 'worker' ? '/srv/hp/work' : 'C:/', minDisk = host === 'vps2' ? 1 : MIN_DISK_GB;
  try { const s = statfs(disk), gb = (s.bavail * s.bsize) / 2 ** 30; if (gb < minDisk) return `ổ ${disk} còn ${gb.toFixed(1)} GB < ${minDisk} — chờ`; } catch {}
  return null;
}
const resources = () => resourcesFor(getSuiteRunner().host);
function takeLock() {
  const old = Number(rd(PIDF).trim());
  if (old && old !== process.pid) {
    // PID Windows hay bị dùng lại ⇒ phải đúng tiến trình noibo_ci.mjs, không chỉ "còn sống"
    let alive = false; try { process.kill(old, 0); alive = /noibo_ci\.mjs/.test(execFileSync('powershell', ['-NoProfile', '-Command', `(Get-CimInstance Win32_Process -Filter "ProcessId=${old}").CommandLine`], { encoding: 'utf8', windowsHide: true, timeout: 60000 })); } catch {}
    if (alive) return old;
  }
  fs.writeFileSync(PIDF, String(process.pid));
  const bye = () => { try { if (Number(rd(PIDF).trim()) === process.pid) fs.rmSync(PIDF, { force: true }); } catch {} };
  process.on('exit', bye); for (const s of ['SIGINT', 'SIGTERM', 'SIGBREAK', 'SIGHUP']) process.on(s, () => { bye(); process.exit(130); });
  return 0;
}
function cleanupStale() {   // container của lần chạy trước của CHÍNH daemon này (ghi trong ci/running) mà tiến trình đó đã chết
  let j = null; try { j = JSON.parse(rd(RUNFILE)); } catch {} if (!j?.name || !/^hp-ci-/.test(j.name)) return;
  let alive = false; try { process.kill(j.pid, 0); alive = j.pid !== process.pid; } catch {}
  if (alive) return;
  if (j.host === 'vps2') {
    // Record cũ chỉ được dọn đúng tên của nó, kể cả khởi động lại với CI_HOST=laptop.
    if (!/^hp-ci-[0-9a-f]{7}-[0-9a-f]{16}$/.test(j.name)) return;
    const cmd = `if test "$(docker inspect --format '{{index .Config.Labels "hp-ci"}}' ${shq(j.name)} 2>/dev/null)" = 1; then docker rm -f ${shq(j.name)}; fi`;
    const r = spawnSync('ssh', [...SSH_ARGS, VPS2.target, cmd], { windowsHide: true, timeout: 60000, stdio: 'ignore' });
    if (r.status !== 0) return;
    fs.rmSync(RUNFILE, { force: true }); return;
  }
  const i = docker(['inspect', '--format', '{{index .Config.Labels "hp-ci"}}', j.name]);
  if (i.status === 0 && i.stdout.trim() === '1') { docker(['rm', '-f', j.name], 60000); console.log(`${hm()} gỡ container sót ${j.name}`); }
  fs.rmSync(RUNFILE, { force: true });
}
function listPlan() {
  const tip = git(REPO, ['rev-parse', 'noibo']).trim(), files = listTests(tip), ser = readSerial(), nb = new Set(ser.notBrowser);
  const br = new Set([...browserTests(tip)].filter((f) => !nb.has(f))), e = buildPlan(files, { serialOnly: ser.serialOnly, strict: ser.strict, browser: br }), by = {};
  for (const x of e) (by[x.group] ??= []).push(x.id);
  console.log(`noibo ${s7(tip)}: ${files.length} tệp test, ${e.length} lượt chạy tệp (trình duyệt ${e.filter((x) => x.browser).length}, serialOnly ${e.filter((x) => x.serial).length}, strict ${e.filter((x) => x.strict).length})`);
  for (const g of GROUPS) if (by[g.name]) console.log(`  ${g.name}${g.extra ? ' (lệnh primer KHÔNG chạy)' : ''}: ${by[g.name].length}`);
  const dirs = {}; for (const g of GROUPS.filter((x) => x.extra)) for (const id of by[g.name] || []) { const d = path.posix.dirname(fileOf(id)); dirs[d] = (dirs[d] || 0) + 1; }
  if (Object.keys(dirs).length) console.log(`  thư mục ngoài primer: ${Object.entries(dirs).map(([d, n]) => `${d} (${n})`).join(', ')}`);
  const ug = ungrouped(files);
  if (ug.length) { console.log(`LỖI: ${ug.length} tệp test không nhóm nào nhận (chạy tạm ở nhóm "other" từ gốc repo — thêm nhóm trong GROUPS):\n  ${ug.join('\n  ')}`); process.exitCode = 1; }
}

function setSandbox(d) {
  SANDBOX = true; L = `${d}/final_gate.log`; CI = `${d}/ci`; STATE = `${CI}/state.json`; RUNS = `${CI}/runs`; SERIAL = `${CI}/serial.json`; BASEF = `${CI}/baseline_failures.txt`;
  JOBS = `${d}/jobs`; ATT = `${d}/box-attach`; QV2 = `${d}/queue-vps2`; QUEUES = [QV2];
  for (const x of [CI, JOBS, ATT, QV2]) fs.mkdirSync(x, { recursive: true });
}
// chỉ cho noibo_ci.test.mjs: đường ghi CIFIX trong thư mục tạm (không docker; git chỉ đọc)
export const _test = { setSandbox, flushPending, reviewFixes, loadState, saveState, collect, pack, finishSuite, resourcesFor, cycle,
  setRunner: (r) => { suiteRunner = r; }, paths: () => ({ L, STATE, JOBS, ATT, QV2 }) };

async function main(A) {
  DRY = A.includes('--dry');
  const fi = A.indexOf('--files'); FILES = fi >= 0 ? (A[fi + 1] || '').split(',').map((s) => s.trim().replace(/\\/g, '/')).filter(Boolean) : null;
  if (fi >= 0 && !FILES.length) { console.log('--files cần danh sách tệp, cách nhau bằng dấu phẩy'); process.exit(2); }
  // --sandbox <thư mục>: thử trọn đường ghi (state, nhật ký, CIFIX + hàng đợi) trong thư mục riêng; volume cây + khoá vẫn là của CI thật
  const sb = A.indexOf('--sandbox');
  if (sb >= 0) {
    const d = String(A[sb + 1] || '').replace(/\\/g, '/'); if (!d || d.startsWith('--') || path.resolve(d) === path.resolve(W)) { console.log('--sandbox cần thư mục riêng'); process.exit(2); }
    setSandbox(d);
  }
  const oi = A.indexOf('--once'), ONCE = oi >= 0, onceRef = ONCE && A[oi + 1] && !A[oi + 1].startsWith('--') ? A[oi + 1] : null;
  if (A.includes('--list')) return listPlan();
  fs.mkdirSync(RUNS, { recursive: true });
  const other = takeLock(); if (other) { console.log(`noibo_ci đang chạy (pid ${other}) — không chạy hai bộ test cùng lúc, thoát`); process.exit(2); }
  cleanupStale();
  let seen = null, fails = 0, waitUntil = 0, failTip = null, rc = 0, mem = null;
  const fx = { fails: 0, until: 0 };   // phía CIFIX (reviewFixes/flushPending): lùi riêng, không chặn lượt test
  const fixSide = (st, glog) => {
    if (NOWRITE() || Date.now() < fx.until) return;
    try { reviewFixes(st, glog); flushPending(st, glog); saveState(st); fx.fails = 0; }
    catch (e) { fx.fails++; fx.until = Date.now() + Math.min(60000 * 2 ** fx.fails, 3600e3); stall(`fix: ${String(e.message || e).split('\n')[0].slice(0, 250)} (thử lại sau ${Math.round((fx.until - Date.now()) / 60000)} phút)`); }
  };
  for (;;) {
    const st = NOWRITE() ? (mem ??= loadState()) : loadState();   // khô: giữ state trong bộ nhớ (không chạy lại cùng tip mỗi phút)
    let runTip = null;
    try {
      pruneRuns();
      const glog = rd(L);
      fixSide(st, glog);
      const tip = git(REPO, ['rev-parse', '--verify', `${onceRef || 'noibo'}^{commit}`]).trim();
      const dec = shouldRun({ tip, tested: st.tested, log: glog, now: new Date(), seen, force: ONCE, envFail: st.envFail });
      seen = tip;
      if (failTip && tip !== failTip) { fails = 0; waitUntil = 0; failTip = null; }   // tip mới ⇒ bỏ chờ lùi của lượt hỏng trước
      if (dec.run && Date.now() >= waitUntil) {
        const busy = resources();
        if (busy) { stall(busy); if (ONCE) rc = 1; }
        else {
          console.log(`${hm()} chạy ${s7(tip)} (${dec.why}${FILES ? `, chỉ ${FILES.length} tệp` : ''}${DRY ? ', khô' : ''})`);
          failTip = runTip = tip; await cycle(tip, st); delete st.envFail; saveState(st); fails = 0; failTip = null;
          fixSide(st, rd(L));
        }
      }
    } catch (e) {
      fails++; waitUntil = Date.now() + Math.min(60000 * 2 ** fails, 1800000); rc = 1;
      const m = String(e.message || e).split('\n')[0], kind = /^(docker|deps|worktree|môi trường)/.test(m) ? '' : /git|worktree/i.test(m) ? 'worktree: ' : '';
      if (runTip && /^môi trường/.test(m)) {   // đếm lỗi môi trường theo tip (bền qua khởi động lại); đủ ENV_STOP ⇒ ngừng tới khi tip đổi
        const s2 = NOWRITE() ? st : loadState(), n = s2.envFail?.tip === runTip ? s2.envFail.n + 1 : 1;
        s2.envFail = { tip: runTip, n, at: new Date().toISOString(), why: m.slice(0, 300) }; saveState(s2);
        if (n >= ENV_STOP) { writeLine(`STALL ci env ${s7(runTip)}: ${m.slice(0, 260)} — ${n} lần trên tip này, ngừng chạy lại tới khi noibo có tip mới ${hm()} (noibo_ci)`); if (ONCE) break; await sleep(60000); continue; }
      }
      stall(`${kind}${m.slice(0, 300)} (thử lại sau ${Math.round((waitUntil - Date.now()) / 60000)} phút)`);
    }
    if (ONCE) break;
    await sleep(60000);
  }
  if (Number(rd(PIDF).trim()) === process.pid) fs.rmSync(PIDF, { force: true });
  process.exit(rc);
}

const ARGV = process.argv.slice(2);
if (ARGV[0] === '--runner') await runner(ARGV[1]);
else if (ARGV[0] === '--remote-worker') await remoteWorker(ARGV[1]);
else if (ARGV[0] === '--remote-export') await remoteExport(ARGV[1]);
else if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) await main(ARGV);
