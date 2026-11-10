#!/usr/bin/env node
import * as HPW from '../env.mjs';
// redo.mjs — viết việc LÀM LẠI (redo) từ việc hộp gốc, không quên --attach (08/11/2026, TASK D; chủ dự án duyệt 08/11).
// Lý do: viết tay việc làm lại hay quên đính kèm (XB8c1FF thiếu R0-ov, XB2cFF thiếu XB2-in) ⇒ mất nguyên một lượt (~nửa ngày).
//
//   node redo.mjs --from <origTag> --tag <newTag> --task-file <path> [--lane vps|vps2|laptop] [--base <ref>]
//        [--add-attach <dir>]… [--drop-attach <dir>]… [--wait '<regex>' | --no-wait] [--model <m>] [--memory <8g|6656m>]
//        [--timeout-min <n>] [--num <prefix>] [--gate | --force-unmet] [--dry]
//
// - Việc gốc = tệp MỚI NHẤT (mtime; hoà thì .done > .failed-/.killed-*.done > .sent > .running > .job > .job.hold) tên
//   <NNN[a-z0-9]*>-<origTag>.<đuôi> trong box/queue-vps, queue-vps2, queue2 (và queue/ cũ). .moved-*/.cancelled… không tính.
// - Chép NEED_MB/CPUS/ARGS y nguyên; thay --tag, --task-file (+ --base/--model/--memory/--timeout-min nếu đưa). Giữ MỌI --attach gốc
//   trừ cái --drop-attach nêu (đường dẫn đầy đủ hoặc tên thư mục; nêu cái không có ⇒ từ chối), thêm --add-attach (tên trần
//   = box-attach/<tên>), tự thêm box-attach/primer nếu thiếu (trừ khi --drop-attach primer). --task-file tên trần = phaseD/jobs/<tên>.
//   Giữ dòng "# SCOPE:" của gốc (fillq đọc); bỏ các chú thích khác (LANE… của gốc đã cũ).
// - WAIT_LOG: mặc định giữ của gốc; --wait '<re>' thay; --wait '' hoặc --no-wait bỏ (PowerShell 5.1 nuốt chuỗi rỗng ⇒ dùng --no-wait).
// - NEED_MB luôn = --memory của ARGS tính ra MB (không có --memory ⇒ mặc định box_codex 6g = 6144).
// - TỪ CHỐI (mã 2) khi: thiếu thư mục --attach/tệp --task-file; đường dẫn có khoảng trắng/ký tự shell; --attach trong thư mục lượt
//   hộp (hp-world-work/box) hoặc chứa nó; làn VPS mà đường dẫn ngoài hp-world-work (vpssync không gửi được); --base box/* cùng
//   --deps root|server|both (box_codex từ chối); --memory ngoài 512m..10g, < --work-mb hoặc dưới cổng bộ nhớ của box_codex;
//   --deps mà đặc tả có lệnh npm ci/install trong khối mã (trừ --allow-npm-task); WAIT_LOG không biên dịch được hoặc có dấu ';
//   tag mới đã có tệp ở BẤT KỲ hàng nào (box/queue-vps, queue-vps2, queue2, queue, jobs/queue); nhánh box/<newTag> đã có;
//   --base không phân giải được trong C:/Users/Admin/hp-world.
// - ĐIỀU KIỆN TIÊN QUYẾT (sửa 08/11): chạy precheck.checkPreconditions trên --task-file (REQUIRES/REQUIRES_NOT trên noibo của
//   C:/Users/Admin/hp-world, REQUIRES_LOG trên final_gate.log). Thiếu ⇒ TỪ CHỐI, trừ khi:
//     --gate         WAIT_LOG='^DEPS_OK <newTag> ' — depsd.next giữ việc tới khi đủ; cần luật deps.json "<newTag>" (thiếu ⇒ từ chối,
//                    in luật gợi ý; "<newTag>": [] = chỉ cổng hợp đồng). Không đi cùng --wait/--no-wait/--force-unmet.
//     --force-unmet  vẫn ghi (Claude điều phối tự chịu; ghi CHÚ Ý). WAIT_LOG sẵn là ^DEPS_OK <newTag> + có luật ⇒ như --gate.
//   Lý do: giữ WAIT_LOG gốc (thường "^DEPS_OK <gốc> " đã thoả) ⇒ hộp mở ngay trên upstream dở, dừng ở phút 0.
// - CHÚ Ý (không chặn): đặc tả trùng gốc, WAIT_LOG đã thoả/chưa thoả, DEPS_OK <newTag> mà deps.json không có luật, thư mục
//   đính kèm rỗng, CPUS ≠ --cpus, --assets lite + --deps dưới 6656m.
// - Ghi <hàng của làn>/<num>-<newTag>.job NGUYÊN TỬ (tệp tạm + link không đè; làn mặc định = làn của tệp gốc; num mặc định 09 =
//   đứng trước việc số như vòng sửa F/FU), thêm "QUEUED <newTag> from <origTag> (redo.mjs) HH:MM" vào final_gate.log, in việc.
//   --dry: chỉ in, không ghi gì.
// Mã thoát: 0 xong · 2 từ chối · 1 lỗi khác.
// Dùng trong công cụ khác: import { redo, planRedo, findOriginal, parseJob } from './redo.mjs'
//   redo(opts, cfg?) → { path, name, lane, text, orig, notes, written } hoặc ném RedoError (.errors = mảng lý do).
//   opts = { from, tag, taskFile, lane?, base?, addAttach?: [], dropAttach?: [], wait?: string ('' = bỏ), model?, memory?,
//            timeoutMin?, num?, gate?, forceUnmet?, dry? }; cfg = config({ work, git, readFile? }) (thử nghiệm: thư mục tạm,
//            git: null = bỏ kiểm git — khi đó REQUIRES/REQUIRES_NOT không đọc được noibo ⇒ tính thiếu, trừ khi đưa readFile(path)).
// Biến môi trường (chỉ để thử): HP_REDO_WORK = gốc hp-world-work, HP_REDO_GIT = kho git ('' = bỏ kiểm git).
// Không phải daemon — không cần khởi động lại gì. Thử: node --test redo.test.mjs
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { checkPreconditions, gitReader } from '../precheck.mjs';

export class RedoError extends Error {
  constructor(errors) { super(errors.join('\n')); this.errors = errors; this.name = 'RedoError'; }
}

export function config({ work = process.env.HP_REDO_WORK || `${HPW.HPW_WORK}`,
  git = process.env.HP_REDO_GIT !== undefined ? (process.env.HP_REDO_GIT || null) : `${HPW.HPW_REPO}`, readFile = null } = {}) {
  const w = String(work).replace(/\\/g, '/').replace(/\/+$/, ''), pd = `${w}/phaseD`;
  const lanes = { vps: `${pd}/box/queue-vps`, vps2: `${pd}/box/queue-vps2`, laptop: `${pd}/box/queue2` };
  const sources = [['vps', lanes.vps], ['vps2', lanes.vps2], ['laptop', lanes.laptop], [null, `${pd}/box/queue`]];
  return {
    work: w, pd, log: `${pd}/final_gate.log`, deps: `${pd}/deps.json`, jobs: `${pd}/jobs`,
    attachRoot: `${w}/box-attach`, primer: `${w}/box-attach/primer`, runs: `${w}/box`,
    lanes, sources, dupDirs: [...sources.map(([, d]) => d), `${pd}/jobs/queue`], git, readFile,
  };
}

const TAG_RE = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;
const NUM_RE = /^\d+[a-z0-9]*$/;
const REF_RE = /^[A-Za-z0-9][A-Za-z0-9._/-]*$/;
const TOKEN_OK = /^[^\s'"`$;&|<>()\\]+$/;   // ARGS được `source` + vpssync grep "[^ )]+" ⇒ không khoảng trắng, không ký tự shell
const MEM_RE = /^(\d+(?:\.\d+)?)([mg])$/i;
const VALUE_OPTS = ['from', 'tag', 'task-file', 'lane', 'base', 'add-attach', 'drop-attach', 'wait', 'model', 'memory', 'timeout-min', 'num'];
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const fwd = (p) => path.resolve(String(p)).replace(/\\/g, '/');
const real = (p) => { try { return fs.realpathSync.native(p); } catch { return p; } };
const key = (p) => fwd(real(p)).replace(/\/+$/, '').toLowerCase();
const inside = (p, root) => { const a = key(p), b = key(root); return a === b || a.startsWith(b + '/'); };
const ls = (d) => { try { return fs.readdirSync(d); } catch { return []; } };
const rd = (f) => { try { return fs.readFileSync(f, 'utf8'); } catch { return ''; } };
const isDir = (p) => { try { return fs.statSync(p).isDirectory(); } catch { return false; } };
const isFile = (p) => { try { return fs.statSync(p).isFile(); } catch { return false; } };
const bare = (s) => !/[\\/]/.test(s);
const hm = (d = new Date()) => d.toTimeString().slice(0, 5);
const dm = (d = new Date()) => `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`;

// ---------- tệp việc ----------
// Kiểu đuôi của tệp việc gốc (cao = ưu tiên khi mtime hoà). .log/.rc/.moved-*/.cancelled/.invalid/.bad… không phải việc gốc.
const KINDS = [[/^done$/, 5], [/^(failed|killed)-[a-z0-9]+\.done$/, 4], [/^sent$/, 3], [/^running$/, 2], [/^job$/, 1], [/^job\.hold$/, 0]];
export function tagFiles(dir, tag) {
  const re = new RegExp(`^\\d+[a-z0-9]*-${esc(tag)}\\.(.+)$`);
  return ls(dir).map((f) => [f, f.match(re)]).filter(([, m]) => m).map(([f, m]) => ({ name: f, suffix: m[1], file: `${dir}/${f}` }));
}
export function findOriginal(tag, cfg = config()) {
  const cands = [], skipped = [];
  for (const [lane, dir] of cfg.sources) for (const t of tagFiles(dir, tag)) {
    const k = KINDS.find(([re]) => re.test(t.suffix));
    if (!k) { if (!/\.(log|rc)$/.test(t.suffix) && !/^(log|rc)$/.test(t.suffix)) skipped.push(t.name); continue; }
    let mtime = 0; try { mtime = fs.statSync(t.file).mtimeMs; } catch { continue; }
    cands.push({ ...t, lane, dir, rank: k[1], mtime, prefix: t.name.slice(0, t.name.indexOf('-')) });
  }
  cands.sort((a, b) => b.mtime - a.mtime || b.rank - a.rank);
  return { orig: cands[0] || null, candidates: cands, skipped };
}
export function parseJob(text) {
  const out = { need: undefined, cpus: undefined, wait: undefined, argsLine: undefined, scope: [], errors: [] };
  const lines = String(text).replace(/^\uFEFF/, '').replace(/\r/g, '').split('\n');
  for (const l of lines) {
    const t = l.trim(); let m;
    if (!t) continue;
    if (t.startsWith('#')) { if (/^#\s*SCOPE:/.test(t)) out.scope.push(t); continue; }
    if ((m = t.match(/^NEED_MB=(\d+)$/))) { if (out.need !== undefined) out.errors.push('NEED_MB lặp'); out.need = Number(m[1]); continue; }
    if ((m = t.match(/^CPUS=(\d+)$/))) { if (out.cpus !== undefined) out.errors.push('CPUS lặp'); out.cpus = Number(m[1]); continue; }
    if ((m = t.match(/^WAIT_LOG='([^']*)'\s*(?:#.*)?$/)) || (m = t.match(/^WAIT_LOG=()\s*(?:#.*)?$/))) { out.wait = m[1]; continue; }
    if ((m = t.match(/^ARGS=\(([^()]*)\)\s*(?:#.*)?$/))) { if (out.argsLine !== undefined) out.errors.push('ARGS lặp'); out.argsLine = m[1]; continue; }
    if (/^ARGS=\(/.test(t)) { out.errors.push('ARGS không nằm trên một dòng (vpssync cần một dòng)'); continue; }
    out.errors.push(`dòng lạ: ${t.slice(0, 80)}`);
  }
  if (!(out.need > 0)) out.errors.push('thiếu NEED_MB');
  if (!(out.cpus > 0)) out.errors.push('thiếu CPUS');
  if (out.argsLine === undefined) out.errors.push('thiếu ARGS=( … )');
  return out;
}
export const splitArgs = (s) => String(s).trim().split(/\s+/).filter(Boolean);
const getOpt = (toks, name) => { const i = toks.indexOf(`--${name}`); return i >= 0 ? toks[i + 1] : undefined; };
// đặt --name value: thay lần đầu, xoá lần lặp sau; chưa có ⇒ chèn trước --attach đầu tiên (đính kèm luôn ở cuối)
function setOpt(toks, name, value) {
  const out = []; let done = false;
  for (let i = 0; i < toks.length; i++) {
    if (toks[i] === `--${name}`) { if (!done) out.push(toks[i], value); done = true; i++; continue; }
    out.push(toks[i]);
  }
  if (!done) { const a = out.indexOf('--attach'); out.splice(a >= 0 ? a : out.length, 0, `--${name}`, value); }
  return out;
}
export const memToMb = (s) => { const m = MEM_RE.exec(String(s)); return m ? Number(m[1]) * (m[2].toLowerCase() === 'g' ? 1024 : 1) : NaN; };
// = box_codex npmInstallInTask: lệnh cài npm TRONG khối ``` / ~~~ ⇒ box_codex --deps chết ngay (npm ci xoá node_modules, hộp không mạng)
const NPM_INSTALL_RE = /\bnpm\s+(ci|install|isntall|i|in|add|update|up|upgrade|uninstall|un|remove|rm|r|prune|dedupe|ddp|rebuild|rb|link|ln)\b/;
export function npmInCode(text) {
  const code = []; let fence = false;
  for (const l of String(text).split(/\r?\n/)) { if (/^\s*(```|~~~)/.test(l)) { fence = !fence; continue; } if (fence && NPM_INSTALL_RE.test(l)) code.push(l.trim()); }
  return code;
}
// cổng bộ nhớ tĩnh của box_codex memGate (need ≥ 128): /tmp,/home 2048 + Chrome (lite 2048 | full 4096) + test --deps 1024
const memFloor = (assets, deps) => (assets === 'none' && deps === 'none' ? 512 : 128 + 2048 + ({ lite: 2048, full: 4096 }[assets] || 0) + (deps !== 'none' ? 1024 : 0));
function git(cfg, args) {
  const r = spawnSync('git', ['-C', cfg.git, ...args], { encoding: 'utf8', timeout: 20000, windowsHide: true });
  return r.error ? { err: r.error.message } : { status: r.status };
}

// ---------- kế hoạch (không ghi gì) ----------
export function planRedo(opts, cfg = config()) {
  const errs = [], notes = [];
  const o = { addAttach: [], dropAttach: [], num: '09', ...opts };
  for (const k of ['from', 'tag', 'taskFile']) if (!o[k]) errs.push(`thiếu --${k === 'taskFile' ? 'task-file' : k}`);
  if (o.from && !TAG_RE.test(o.from)) errs.push(`--from ${o.from}: tag lạ`);
  if (o.tag && !TAG_RE.test(o.tag)) errs.push(`--tag ${o.tag}: tag lạ (chữ, số, . _ -)`);
  if (o.tag && o.tag === o.from) errs.push('--tag phải khác --from');
  if (o.lane != null && !Object.hasOwn(cfg.lanes, o.lane)) errs.push(`--lane ${o.lane}: chỉ vps | vps2 | laptop`);
  if (!NUM_RE.test(String(o.num))) errs.push(`--num ${o.num}: cần dạng 09, 281, 002b`);
  if (o.model != null && !TAG_RE.test(o.model)) errs.push(`--model ${o.model}: tên lạ`);
  if (o.base != null && (!REF_RE.test(o.base) || o.base.includes('..') || o.base.endsWith('/'))) errs.push(`--base ${o.base}: tên ref lạ`);
  if (o.timeoutMin != null && !(Number.isInteger(Number(o.timeoutMin)) && Number(o.timeoutMin) >= 1 && Number(o.timeoutMin) <= 720)) errs.push('--timeout-min 1..720');
  if (o.memory != null) { const mb = memToMb(o.memory); if (!(mb >= 512 && mb <= 10240)) errs.push(`--memory ${o.memory}: cần 512m..10g (vd 8g, 6656m)`); }
  if (o.gate && o.wait != null) errs.push('--gate tự đặt WAIT_LOG=^DEPS_OK <newTag> — không đi cùng --wait/--no-wait');
  if (o.gate && o.forceUnmet) errs.push('--gate và --force-unmet: chọn một');
  if (o.wait != null) {
    if (/['`\r\n]/.test(o.wait)) errs.push("--wait: không được có ' ` hay xuống dòng (WAIT_LOG nằm trong '…' và được source)");
    else if (o.wait) { try { new RegExp(o.wait, 'm'); } catch (e) { errs.push(`--wait: regex hỏng (${e.message})`); } }
  }
  if (errs.length) throw new RedoError(errs);

  const { orig, skipped } = findOriginal(o.from, cfg);
  if (!orig) throw new RedoError([`không thấy việc gốc ${o.from} (NNN-${o.from}.done|.sent|.job|.running|.failed-*.done) trong ${cfg.sources.map(([, d]) => path.basename(d)).join(', ')}${skipped.length ? ` — bỏ qua: ${skipped.join(' ')}` : ''}`]);
  const job = parseJob(rd(orig.file));
  if (job.errors.length) throw new RedoError(job.errors.map((e) => `việc gốc ${orig.name}: ${e}`));
  let toks = splitArgs(job.argsLine);
  const badTok = toks.filter((t) => !TOKEN_OK.test(t));
  if (badTok.length) throw new RedoError([`việc gốc ${orig.name}: ARGS có token lạ ${badTok.slice(0, 3).join(' ')} (sửa tay)`]);
  const lane = o.lane ?? orig.lane;
  if (!lane) errs.push(`việc gốc ở ${path.basename(orig.dir)}/ (hàng cũ) — cần --lane vps|vps2|laptop`);
  const vpsLane = lane === 'vps' || lane === 'vps2';
  notes.push(`gốc: ${path.basename(orig.dir)}/${orig.name}`);

  // --- đính kèm ---
  const origAtt = []; const rest = [];
  for (let i = 0; i < toks.length; i++) { if (toks[i] === '--attach') { if (toks[i + 1] !== undefined) origAtt.push(toks[i + 1]); i++; } else rest.push(toks[i]); }
  const dropped = new Set();
  for (const d of o.dropAttach) {
    const hit = origAtt.filter((a) => (bare(d) ? path.basename(a.replace(/\/+$/, '')) === d : key(a) === key(d)));
    if (!hit.length) errs.push(`--drop-attach ${d}: việc gốc không có (có: ${origAtt.map((a) => path.basename(a)).join(' ') || 'không đính kèm nào'})`);
    hit.forEach((a) => dropped.add(a));
  }
  const att = origAtt.filter((a) => !dropped.has(a));
  for (const a of o.addAttach) {
    const p = bare(a) ? `${cfg.attachRoot}/${a}` : fwd(a);
    if (att.some((x) => key(x) === key(p))) { notes.push(`--add-attach ${a}: đã có trong gốc`); continue; }
    att.push(p);
  }
  const primerDropped = [...dropped].some((a) => path.basename(a.replace(/\/+$/, '')) === 'primer');
  if (!primerDropped && !att.some((a) => path.basename(a.replace(/\/+$/, '')) === 'primer')) { att.push(cfg.primer); notes.push(`tự thêm --attach ${cfg.primer} (mọi việc hộp kèm PRIMER)`); }
  for (const a of att) {
    if (!TOKEN_OK.test(a)) { errs.push(`--attach ${a}: có khoảng trắng/ký tự shell`); continue; }
    if (!isDir(a)) { errs.push(`--attach ${a}: không có thư mục này${origAtt.includes(a) ? ' (đính kèm của gốc — tạo lại hoặc --drop-attach)' : ''}`); continue; }
    if (inside(a, cfg.runs)) errs.push(`--attach ${a}: nằm trong ${cfg.runs} (thư mục lượt hộp — box_codex từ chối)`);
    else if (inside(cfg.runs, a)) errs.push(`--attach ${a}: chứa ${cfg.runs} (box_codex từ chối)`);
    if (vpsLane && !inside(a, cfg.work)) errs.push(`--attach ${a}: ngoài ${cfg.work} — vpssync không gửi lên VPS được`);
    if (!ls(a).length) notes.push(`CHÚ Ý --attach ${a}: thư mục rỗng`);
  }

  // --- đặc tả ---
  const taskFile = o.taskFile ? (bare(o.taskFile) ? `${cfg.jobs}/${o.taskFile}` : fwd(o.taskFile)) : '';
  let task = '';
  if (taskFile) {
    if (!TOKEN_OK.test(taskFile)) errs.push(`--task-file ${taskFile}: có khoảng trắng/ký tự shell`);
    else if (!isFile(taskFile)) errs.push(`--task-file ${taskFile}: không có tệp này`);
    else { task = rd(taskFile); if (!task.trim()) errs.push(`--task-file ${taskFile}: tệp rỗng`); }
    if (vpsLane && !inside(taskFile, cfg.work)) errs.push(`--task-file ${taskFile}: ngoài ${cfg.work} — vpssync không gửi lên VPS được`);
    const ot = getOpt(rest, 'task-file'); if (ot && key(ot) === key(taskFile)) notes.push(`CHÚ Ý: --task-file trùng đặc tả của gốc (${path.basename(taskFile)}) — đã viết đặc tả làm lại chưa?`);
  }

  // --- tuỳ chọn ---
  toks = setOpt(rest, 'tag', o.tag);
  if (taskFile) toks = setOpt(toks, 'task-file', taskFile);
  if (o.base != null) toks = setOpt(toks, 'base', o.base);
  if (o.model != null) toks = setOpt(toks, 'model', o.model);
  if (o.timeoutMin != null) toks = setOpt(toks, 'timeout-min', String(Number(o.timeoutMin)));
  if (o.memory != null) toks = setOpt(toks, 'memory', String(o.memory).toLowerCase());
  const memStr = getOpt(toks, 'memory') ?? '6g', memMb = memToMb(memStr);
  if (!(memMb >= 512 && memMb <= 10240)) errs.push(`--memory ${memStr}: cần 512m..10g`);
  const needMb = Math.ceil(memMb);
  if (Number.isFinite(needMb) && needMb !== job.need) notes.push(`NEED_MB ${job.need} → ${needMb} (= --memory ${memStr})`);
  const workMb = getOpt(toks, 'work-mb');
  if (workMb !== undefined && Number(workMb) > memMb) errs.push(`--work-mb ${workMb} > --memory ${memStr} (${memMb} MB) — box_codex từ chối; tăng --memory`);
  const assets = getOpt(toks, 'assets') ?? 'none', deps = getOpt(toks, 'deps') ?? 'none';
  const floor = memFloor(assets, deps);
  if (memMb < floor) errs.push(`--memory ${memStr} < ${floor} MB tối thiểu cho --assets ${assets} --deps ${deps} (cổng bộ nhớ box_codex)`);
  else if (assets === 'lite' && deps !== 'none' && memMb < 6656) notes.push(`CHÚ Ý --memory ${memStr}: --assets lite + --deps quen dùng ≥ 6656m (§8e #31)`);
  const base = getOpt(toks, 'base');
  if (!base) errs.push('ARGS không có --base (thêm --base)');
  if (base && /^box\//.test(base) && /^(root|server|both)$/.test(deps)) errs.push(`--base ${base} cùng --deps ${deps}: box_codex từ chối (manifest nhánh relay không tin cậy) — dùng --base noibo + đính git diff của ${base} làm bước 0`);
  const cpusOpt = getOpt(toks, 'cpus');
  if (cpusOpt !== undefined && Number(cpusOpt) !== job.cpus) notes.push(`CHÚ Ý: CPUS=${job.cpus} khác --cpus ${cpusOpt}`);
  if (deps !== 'none' && task && !toks.includes('--allow-npm-task')) {
    const hits = npmInCode(task);
    if (hits.length) errs.push(`--deps ${deps}: đặc tả có lệnh cài npm trong khối mã (${hits.slice(0, 2).map((h) => JSON.stringify(h.slice(0, 60))).join(', ')}) — box_codex từ chối`);
  }
  const bad = toks.filter((t) => !TOKEN_OK.test(t));
  if (bad.length) errs.push(`ARGS mới có token lạ: ${bad.slice(0, 3).join(' ')}`);

  // --- WAIT_LOG ---
  const wait = o.gate ? `^DEPS_OK ${o.tag} ` : o.wait != null ? o.wait : (job.wait || '');
  if (wait && o.wait == null) { try { new RegExp(wait, 'm'); } catch (e) { errs.push(`WAIT_LOG của gốc hỏng (${e.message}) — đưa --wait hoặc --no-wait`); } }
  if (wait && !errs.some((e) => e.startsWith('WAIT_LOG') || e.startsWith('--wait'))) {
    const log = rd(cfg.log); let sat = false; try { sat = new RegExp(wait, 'm').test(log); } catch {}
    notes.push(`WAIT_LOG '${wait}'${o.gate ? ' (--gate)' : o.wait == null ? ' (giữ của gốc)' : ''}:${sat ? 'ĐÃ thoả — chạy ngay khi làn rảnh' : 'chưa thoả — chờ'}`);
    if (new RegExp(`DEPS_OK\\s+${esc(o.tag)}\\b`).test(wait)) {
      let rules = {}; try { rules = JSON.parse(rd(cfg.deps) || '{}'); } catch {}
      if (!Object.hasOwn(rules, o.tag)) notes.push(`CHÚ Ý: chờ DEPS_OK ${o.tag} mà deps.json chưa có luật "${o.tag}" — depsd sẽ không bao giờ ghi`);
      if (taskFile && key(taskFile) !== key(`${cfg.jobs}/${o.tag}.md`)) notes.push(`CHÚ Ý: depsd CŨ chỉ kiểm REQUIRES trong jobs/${o.tag}.md — đặc tả đang là ${path.basename(taskFile)} (depsd.next đọc --task-file)`);
    }
  } else if (!wait) notes.push(`không WAIT_LOG${job.wait ? ` (bỏ '${job.wait}' của gốc)` : ''} — chạy ngay khi làn rảnh${vpsLane && /FU$/.test(o.tag) ? ` (vpssync tự thêm chờ NOIBO_MERGED ${o.tag.replace(/FU$/, '')})` : ''}`);

  // --- điều kiện tiên quyết của đặc tả (precheck, như depsd.next) ---
  if (task) {
    const readFile = cfg.readFile || (cfg.git ? gitReader(cfg.git, 'noibo') : () => null);
    const pre = checkPreconditions(task, { log: rd(cfg.log), readFile });
    let rules = null; try { rules = JSON.parse(rd(cfg.deps) || '{}'); } catch { rules = null; }
    const hasRule = !!rules && Object.hasOwn(rules, o.tag);
    const gated = !!wait && new RegExp(`^\\^DEPS_OK(?: |\\\\s)${esc(o.tag)}(?: |\\\\s|\\\\b|$)`).test(wait);
    const rule = `"${o.tag}": ${JSON.stringify(rules && Array.isArray(rules[o.from]) ? rules[o.from] : [])}`;
    if (o.gate && !hasRule) errs.push(`--gate: deps.json chưa có luật "${o.tag}" — depsd sẽ không bao giờ ghi DEPS_OK ${o.tag}; thêm ${rule} vào ${cfg.deps} rồi chạy lại`);
    if (!pre.ok) {
      const what = `precheck ${path.basename(taskFile)}: thiếu ${pre.miss.length}/${pre.results.length} điều kiện: ${pre.miss.slice(0, 3).join(' ; ')}${pre.miss.length > 3 ? ' …' : ''}${cfg.git || cfg.readFile ? '' : ' (không có kho git ⇒ REQUIRES trên noibo tính thiếu)'}`;
      if (gated && hasRule) notes.push(`${what} — depsd.next giữ ${o.tag} tới khi đủ (depsd cũ chỉ đọc REQUIRES trong jobs/${o.tag}.md)`);
      else if (o.forceUnmet) notes.push(`CHÚ Ý --force-unmet: ${what} — hộp có thể dừng ở phút 0`);
      else if (!o.gate) errs.push(`${what} — hộp sẽ mở trên upstream dở. Chờ cho đủ, hoặc --gate (WAIT_LOG '^DEPS_OK ${o.tag} ' + luật deps.json ${rule}), hoặc --force-unmet`);
    } else if (pre.results.length) notes.push(`precheck ${path.basename(taskFile)}: đủ ${pre.results.length}/${pre.results.length} điều kiện`);
  }

  // --- trùng tag / git ---
  if (o.tag && TAG_RE.test(o.tag)) {
    const dup = cfg.dupDirs.flatMap((d) => tagFiles(d, o.tag).map((t) => `${path.basename(d)}/${t.name}`));
    if (dup.length) errs.push(`tag ${o.tag} đã có việc: ${dup.slice(0, 4).join(' ')}${dup.length > 4 ? ' …' : ''} — chọn tag khác`);
    if (cfg.git) {
      const b = git(cfg, ['rev-parse', '--verify', '-q', `refs/heads/box/${o.tag}`]);
      if (b.err) notes.push(`CHÚ Ý: không kiểm được nhánh box/${o.tag} (${b.err})`);
      else if (b.status === 0) errs.push(`nhánh box/${o.tag} đã có — box_codex sẽ chết "nhánh box/${o.tag} đã có"; chọn tag khác`);
      if (base && REF_RE.test(base)) {
        const r = git(cfg, ['rev-parse', '--verify', '-q', `${base}^{commit}`]);
        if (r.err) notes.push(`CHÚ Ý: không kiểm được --base ${base} (${r.err})`);
        else if (r.status !== 0) errs.push(`--base ${base}: không có trong ${cfg.git}`);
      }
    }
  }
  if (errs.length) throw new RedoError(errs);

  const now = new Date();
  const text = [
    `# REDO ${o.tag} from ${o.from} (${orig.name}) - redo.mjs ${dm(now)} ${hm(now)}`,
    ...job.scope,
    `NEED_MB=${needMb}`,
    `CPUS=${job.cpus}`,
    ...(wait ? [`WAIT_LOG='${wait}'`] : []),
    `ARGS=(${[...toks, ...att.flatMap((a) => ['--attach', a])].join(' ')})`,
    '',
  ].join('\n');
  const name = `${o.num}-${o.tag}.job`;
  return { lane, dir: cfg.lanes[lane], name, path: `${cfg.lanes[lane]}/${name}`, text, orig, attach: att, notes,
    logLine: `QUEUED ${o.tag} from ${o.from} (redo.mjs) ${hm(now)}`, written: false };
}

// ---------- ghi ----------
export function redo(opts, cfg = config()) {
  const plan = planRedo(opts, cfg);
  if (opts.dry) return plan;
  if (!isDir(plan.dir)) throw new RedoError([`không có thư mục hàng ${plan.dir}`]);
  const tmp = `${plan.dir}/.redo-${opts.tag}-${process.pid}.tmp`;   // không khớp *.job ⇒ vpssync/boxq không đọc nhầm
  fs.writeFileSync(tmp, plan.text, { flag: 'wx' });
  try {
    try { fs.linkSync(tmp, plan.path); } // nguyên tử + không đè
    catch (e) {
      if (e.code === 'EEXIST') throw new RedoError([`${plan.path} đã có`]);
      if (fs.existsSync(plan.path)) throw new RedoError([`${plan.path} đã có`]);
      fs.renameSync(tmp, plan.path);
    }
  } finally { fs.rmSync(tmp, { force: true }); }
  // hai lần chạy song song cùng tag ⇒ lần sau rút lại
  const other = cfg.dupDirs.flatMap((d) => tagFiles(d, opts.tag).map((t) => t.file)).filter((f) => key(f) !== key(plan.path));
  if (other.length) { fs.rmSync(plan.path, { force: true }); throw new RedoError([`tag ${opts.tag} vừa xuất hiện ở ${other.join(' ')} — đã rút ${plan.name}`]); }
  fs.appendFileSync(cfg.log, plan.logLine + '\n');
  return { ...plan, written: true };
}

// ---------- CLI ----------
export function parseCli(argv) {
  const o = { addAttach: [], dropAttach: [] }, errs = [];
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--dry') { o.dry = true; continue; }
    if (a === '--no-wait') { o.wait = ''; continue; }
    if (a === '--gate') { o.gate = true; continue; }
    if (a === '--force-unmet') { o.forceUnmet = true; continue; }
    if (a === '--help' || a === '-h') { o.help = true; continue; }
    const n = a.startsWith('--') ? a.slice(2) : null;
    if (!n || !VALUE_OPTS.includes(n)) { errs.push(`tham số lạ: ${a}${a === '--attach' ? ' (dùng --add-attach)' : ''}`); continue; }
    const v = argv[i + 1];
    // giá trị trông như một cờ ⇒ thiếu giá trị (vd PowerShell 5.1 bỏ đối số '' nên "--wait '' --dry" thành "--wait --dry")
    const isFlag = v !== undefined && v.startsWith('--') && (n !== 'wait' || [...VALUE_OPTS, 'dry', 'no-wait', 'help', 'gate', 'force-unmet'].includes(v.slice(2)));
    if (v === undefined || isFlag) { errs.push(`--${n}: thiếu giá trị${n === 'wait' ? ' (PowerShell 5.1 nuốt chuỗi rỗng — dùng --no-wait)' : ''}`); continue; }
    i++;
    const k = n.replace(/-([a-z])/g, (_, c) => c.toUpperCase());
    if (n === 'add-attach' || n === 'drop-attach') o[k].push(v); else o[k] = v;
  }
  return { opts: o, errors: errs };
}

const USAGE = `node redo.mjs --from <origTag> --tag <newTag> --task-file <path|tên trong phaseD/jobs> [--lane vps|vps2|laptop] [--base <ref>]
     [--add-attach <dir|tên trong box-attach>]… [--drop-attach <dir|tên>]… [--wait '<regex>' | --no-wait] [--model <m>]
     [--memory <8g|6656m>] [--timeout-min <n>] [--num <prefix, mặc định 09>] [--gate | --force-unmet] [--dry]
  Đặc tả còn thiếu điều kiện tiên quyết (precheck) ⇒ từ chối; --gate = chờ DEPS_OK <newTag> (cần luật deps.json), --force-unmet = vẫn ghi.`;

async function main() {
  const { opts, errors } = parseCli(process.argv.slice(2));
  if (opts.help) { console.log(USAGE); return 0; }
  if (errors.length) { for (const e of errors) console.error(`redo: TỪ CHỐI: ${e}`); console.error(USAGE); return 2; }
  try {
    const r = redo(opts);
    for (const n of r.notes) console.error(`redo: ${n}`);
    console.log(`# ${r.written ? 'ĐÃ GHI' : '(--dry, không ghi)'} ${r.path} — làn ${r.lane}`);
    process.stdout.write(r.text);
    if (r.written) console.log(`# log: ${r.logLine}`);
    return 0;
  } catch (e) {
    if (e instanceof RedoError) { for (const x of e.errors) console.error(`redo: TỪ CHỐI: ${x}`); return 2; }
    console.error(`redo: lỗi: ${e.stack || e.message}`); return 1;
  }
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main().then((c) => { process.exitCode = c; });
