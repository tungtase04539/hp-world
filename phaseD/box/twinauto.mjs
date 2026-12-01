#!/usr/bin/env node
import * as HPW from '../env.mjs';
// twinauto.mjs — tự xếp SONG SINH (twin B, model kia) cho việc hộp ĐƯỜNG GĂNG (08/11/2026, TASK E; chủ dự án duyệt 08/11).
// Lý do: lượt bị loại → làm lại (~nửa ngày) là rủi ro lịch lớn nhất; chạy song song A/B hai model, twinpick.mjs lấy bản đạt trước.
//
//   node twinauto.mjs                         daemon, mỗi 5 phút (chạy nền)
//   node twinauto.mjs --once [--dry] [--no-ssh]   một vòng rồi thoát (--dry: chỉ in, không ghi gì; --no-ssh: không đọc bản việc trên VPS)
//
// - Đường găng = việc hộp CHƯA XONG trong box/queue-vps, queue-vps2, queue2 (.job, .sent, hoặc .running mới bắt đầu ≤ 20 phút —
//   VPS rảnh thì việc chạy trong ~1 phút, vòng 5 phút sẽ lỡ nếu chỉ xét .sent) đã SẴN SÀNG (WAIT_LOG rỗng/khớp final_gate.log, hoặc
//   "DEPS_OK <tag>" vừa có) VÀ (tag có ≥ 3 việc phụ thuộc bắc cầu CHƯA chạy trong deps.json — quan hệ như depsd: dep d được <tag> thoả khi
//   <tag> = d(c|F|B|FU)*; việc đã DEPS_OK/đã gộp không tính và không lan qua — hoặc tag nằm trong phaseD/critical.json, tạo mặc định nếu thiếu).
// - Chưa có song sinh <tag>B (không tệp ở hàng nào kể cả jobs/queue, không nhắc trong final_gate.log, không trong twins.json, không
//   advreview/state/<tag>B.*) ⇒ ghi advreview/state/<tag>B.done = "held" (advwatch không soát lẻ B — quy ước twinpick), nối [A,B] vào
//   advreview/twins.json (giữ cặp cũ, ghi nguyên tử), rồi redo.mjs viết <tiền tố A>b-<tag>B.job: cùng đặc tả/đính kèm/base/WAIT_LOG,
//   model kia (gpt-6.1-sol ↔ gpt-6-astra; thiếu --model = mặc định box_codex astra ⇒ sol), làn = VPS còn nhiều chỗ hơn (công thức
//   overflow.mjs state() — max/budget đọc từ overflow.mjs — trừ việc .sent sẵn sàng đang chờ ô; hoà ⇒ VPS khác làn của A).
//   Ghi "TWIN_AUTO <tag> -> <tag>B <model> HH:MM" (sau dòng QUEUED của redo). redo lỗi ⇒ gỡ held + cặp vừa thêm.
// - Chặn: số dư apinew (lowcredit.mjs balance) < 3000 USD hoặc không rõ; đã có ≥ 4 song sinh TỰ ĐỘNG còn mở (B chưa BOXQ/HOSTQ_DONE,
//   chưa ABANDON/ADV_SKIP, còn tệp việc sống). Bỏ qua: .job.hold, việc dằn 9xx…, tag đã gộp/ABANDON/ADV_SKIP, bản thân là song sinh.
// - .sent ở làn VPS: đọc bản .job TRÊN VPS qua ssh (Claude giữ việc bằng cách đổi WAIT_LOG trên VPS; .sent laptop có thể cũ — bài học
//   G11); khác bản laptop ⇒ theo bản VPS (phải khớp thật, không nhận lối tắt DEPS_OK) và song sinh mang WAIT_LOG đó. ssh lỗi ⇒ để vòng sau.
// - Dòng báo lỗi/bỏ qua (TWIN_AUTO_SKIP / TWIN_AUTO_FAIL / STALL twinauto) mỗi khoá tối đa 1 lần / 3 giờ (box/twinauto.state.json).
// Sửa 08/11 (soát):
// - CỔNG TWINPICK: chỉ xếp khi advreview/twinpick.alive.json (do twinpick.next.mjs ghi mỗi phút) có caps "A-lost" + "chain" và mới
//   ≤ TWIN_PICK_ALIVE_MIN (10) phút. Thiếu ⇒ "STALL twinauto: twinpick chưa có luật A-lost…" và KHÔNG xếp (twinpick cũ giữ B mãi khi
//   hộp A hỏng rc ≥ 2 — song sinh mất đúng lúc cần). --dry vẫn in kế hoạch.
// - KHÔNG song sinh chồng: bỏ mọi tag thuộc chuỗi song sinh <B>(c|F|B|FU)* (B trong twins.json/TWIN_AUTO, hoặc <P>B… mà <P> có tệp việc),
//   và vòng sửa <A>[cF](c|F|B)* của một A đã có song sinh khi chuỗi đó đã gộp (A/B/vòng sửa) hoặc chuỗi B còn mở (tệp việc sống,
//   advreview/state held/đang soát). Một sản phẩm tối đa 2 hộp trả tiền.
// - CHỈ VIỆC HỘP: việc làn host (jobs/queue, dạng ID=/AFTER=) ngoài phạm vi. Tag trong critical.json không thấy ở làn hộp nào (và chưa
//   gộp/bỏ) ⇒ "STALL twinauto: critical.json có <tag> …" (mỗi 3 giờ) để Claude điều phối biết không có bảo vệ.
// DAEMON MỚI, không thay daemon nào; cần twinpick.next.mjs đã thay twinpick.mjs và đang chạy. Biến môi trường: TWIN_MIN_USD (3000),
// TWIN_CAP (4), TWIN_RUN_WINDOW_MIN (20), TWIN_PICK_ALIVE_MIN (10); thử: HP_REDO_WORK / HP_REDO_GIT như redo.mjs.
// Thử: node --test twinauto.test.mjs
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { config as redoConfig, redo as redoWrite, planRedo, tagFiles, parseJob, splitArgs, RedoError } from './redo.mjs';
import { balance } from './lowcredit.mjs';

export const DEFAULT_CRITICAL = ['XB2cH', 'XB5b', 'XB10bF'];   // NK1d/NK1k là việc làn host ⇒ ngoài phạm vi (08/11)
export const PICK_CAPS = ['A-lost', 'chain'];
export const SOL = 'gpt-6.1-sol', ASTRA = 'gpt-6-astra';
export const twinModel = (m) => (m === SOL ? ASTRA : SOL);
const INTERVAL_MS = 300000, WARN_EVERY_MS = 3 * 3600e3;
const KEY = `${HPW.HPW_SSH_KEY}`, VQ = '/srv/hp/work/phaseD/box/queue';
const SSH = { vps: ['-p', '26266', 'root@103.161.17.27'], vps2: ['-p', '6032', 'root@160.22.106.84'] };
const LIMITS = { vps: { max: 5, budget: 29696 }, vps2: { max: 18, budget: 113664 } };   // dự phòng = overflow.mjs LANES 08/11
const JOB_RE = /^(\d+[a-z0-9]*)-([A-Za-z0-9][A-Za-z0-9._-]*)\.(job|sent|running)$/;
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const rd = (f) => { try { return fs.readFileSync(f, 'utf8'); } catch { return ''; } };
const ls = (d) => { try { return fs.readdirSync(d); } catch { return []; } };
const hm = (d = new Date()) => d.toTimeString().slice(0, 5);
const envNum = (k, d) => (process.env[k] !== undefined && process.env[k] !== '' && Number.isFinite(Number(process.env[k])) ? Number(process.env[k]) : d);
const sleepSync = (ms) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
const getOpt = (toks, name) => { const i = toks.indexOf(`--${name}`); return i >= 0 ? toks[i + 1] : undefined; };
const satisfied = (w, log) => { if (!w) return true; try { return new RegExp(w, 'm').test(log); } catch { return false; } };
const hasDone = (names, base) => names.some((x) => x.startsWith(`${base}.`) && x.endsWith('.done'));

// bản việc trên VPS: chuỗi = nội dung .job, '' = không còn .job trên VPS (đã chạy/bị chuyển), null = ssh lỗi
export function sshRemoteJob(lane, base) {
  if (!SSH[lane] || !/^\d+[a-z0-9]*-[A-Za-z0-9][A-Za-z0-9._-]*$/.test(base)) return null;
  try {
    const out = execFileSync('ssh', ['-i', KEY, '-o', 'BatchMode=yes', '-o', 'ConnectTimeout=15', ...SSH[lane],
      `if [ -e ${VQ}/${base}.job ]; then cat ${VQ}/${base}.job; else echo __NOJOB__; fi`], { encoding: 'utf8', windowsHide: true, timeout: 60000 });
    return out.trim() === '__NOJOB__' ? '' : out;
  } catch { return null; }
}

export function config({ work, git, remoteJob, now, redo } = {}) {
  const c = redoConfig({ work, git });
  return { ...c, heldDir: `${c.work}/advreview/state`, twins: `${c.work}/advreview/twins.json`, critical: `${c.pd}/critical.json`,
    overflowSrc: `${c.pd}/box/overflow.mjs`, stateFile: `${c.pd}/box/twinauto.state.json`, alive: `${c.work}/advreview/twinpick.alive.json`,
    minUsd: envNum('TWIN_MIN_USD', 3000), cap: envNum('TWIN_CAP', 4), runWindowMin: envNum('TWIN_RUN_WINDOW_MIN', 20),
    aliveMaxMin: envNum('TWIN_PICK_ALIVE_MIN', 10),
    remoteJob: remoteJob === undefined ? sshRemoteJob : remoteJob,   // false = không đọc VPS (thử / --no-ssh)
    now: now || (() => Date.now()), redo: redo || redoWrite };
}

// ---------- đọc final_gate.log ----------
export function indexLog(log) {
  const depsOk = new Set(), merged = new Set(), dead = new Set(), boxDone = new Set(), auto = [];
  for (const line of String(log).split('\n')) {
    let m;
    if ((m = line.match(/^DEPS_OK (\S+) /))) depsOk.add(m[1]);
    else if ((m = line.match(/^NOIBO_MERGED (\S+) /))) merged.add(m[1]);
    else if ((m = line.match(/^(?:ABANDON|ADV_SKIP) (\S+)/))) m[1].split('+').forEach((t) => t && dead.add(t));
    else if ((m = line.match(/^(?:BOXQ|HOSTQ)_DONE (\S+) rc=/))) boxDone.add(m[1].replace(/^\d[a-z0-9]*-/, ''));
    else if ((m = line.match(/^TWIN_AUTO (\S+) -> (\S+) (\S+) /))) auto.push([m[1], m[2], m[3]]);
  }
  return { depsOk, merged, dead, boxDone, auto };
}
const mergedAs = (idx, t) => { const re = new RegExp(`^${esc(t)}(?:c|F|B)*$`); for (const x of idx.merged) if (re.test(x)) return true; return false; };
const pending = (idx, t) => !idx.depsOk.has(t) && !mergedAs(idx, t);
// <t> gộp thì thoả dep d (depsd: NOIBO_MERGED d(c|F|B)*) hoặc là chuỗi FU mà depsd bắt d chờ (fuPending)
const feeds = (t, d) => new RegExp(`^${esc(d)}(?:c|F|B|FU)*$`).test(t);

// việc phụ thuộc bắc cầu CHƯA chạy của tag (deps.json = { việc: [phụ thuộc] })
export function dependents(tag, rules, idx) {
  const out = [], seen = new Set([tag]), queue = [tag];
  while (queue.length) {
    const t = queue.shift();
    for (const [x, deps] of Object.entries(rules || {})) {
      if (seen.has(x) || !Array.isArray(deps) || !deps.some((d) => typeof d === 'string' && feeds(t, d))) continue;
      seen.add(x);
      if (!pending(idx, x)) continue;   // đã DEPS_OK/đã gộp: không còn chờ tag này
      out.push(x); queue.push(x);
    }
  }
  return out;
}

// ---------- tệp ----------
export function readCritical(cfg, { write = true } = {}) {
  if (!fs.existsSync(cfg.critical)) { if (write) fs.writeFileSync(cfg.critical, JSON.stringify(DEFAULT_CRITICAL, null, 1) + '\n'); return { list: [...DEFAULT_CRITICAL], bad: false }; }
  try { const v = JSON.parse(rd(cfg.critical)); if (Array.isArray(v) && v.every((x) => typeof x === 'string')) return { list: v, bad: false }; } catch {}
  return { list: [], bad: true };
}
export function readPairs(cfg) {
  if (!fs.existsSync(cfg.twins)) return [];
  const v = JSON.parse(rd(cfg.twins));   // hỏng ⇒ ném: KHÔNG ghi đè tệp twinpick đang dùng
  if (!Array.isArray(v) || !v.every((p) => Array.isArray(p) && p.length === 2 && p.every((x) => typeof x === 'string'))) throw new Error('twins.json không phải mảng cặp [A,B]');
  return v;
}
function writePairs(cfg, pairs) {
  const tmp = `${cfg.twins}.tmp-${process.pid}`;
  fs.writeFileSync(tmp, JSON.stringify(pairs));
  for (let i = 0; ; i++) {
    try { fs.renameSync(tmp, cfg.twins); return; }
    catch (e) { if (i >= 5) { fs.rmSync(tmp, { force: true }); throw e; } sleepSync(200); }   // Windows: twinpick đang đọc ⇒ EPERM/EBUSY thoáng qua
  }
}
export function addPair(cfg, [a, b]) { const p = readPairs(cfg); if (!p.some(([x, y]) => x === a && y === b)) { p.push([a, b]); writePairs(cfg, p); } }
export function removePair(cfg, [a, b]) { const p = readPairs(cfg), q = p.filter(([x, y]) => !(x === a && y === b)); if (q.length !== p.length) writePairs(cfg, q); }

// việc hộp chưa xong (mỗi tên một mục; running > sent > job). .job.hold, .moved-*, .cancelled… không tính.
export function liveJobs(cfg) {
  const out = [], rank = { running: 3, sent: 2, job: 1 };
  for (const lane of ['vps', 'vps2', 'laptop']) {
    const dir = cfg.lanes[lane], names = ls(dir), by = new Map();
    for (const f of names) {
      const m = f.match(JOB_RE); if (!m) continue;
      const base = `${m[1]}-${m[2]}`; if (hasDone(names, base)) continue;
      const cur = by.get(base); if (cur && rank[cur.state] >= rank[m[3]]) continue;
      let mtime = 0; try { mtime = fs.statSync(`${dir}/${f}`).mtimeMs; } catch { continue; }
      by.set(base, { lane, dir, base, prefix: m[1], tag: m[2], state: m[3], file: `${dir}/${f}`, mtime });
    }
    for (const j of by.values()) { const p = parseJob(rd(j.file)); if (!p.errors.length) out.push({ ...j, job: p }); }
  }
  return out;
}
const liveTag = (cfg, tag) => cfg.dupDirs.some((d) => { const names = ls(d); return tagFiles(d, tag).some((t) => /^(job|sent|running|job\.hold)$/.test(t.suffix) && !hasDone(names, t.name.slice(0, t.name.length - t.suffix.length - 1))); });

// song sinh tự động còn mở (đang tiêu tiền hoặc sắp): B chưa xong hộp, chưa bị bỏ, còn tệp việc sống
export function openAutoTwins(cfg, idx) {
  const open = [];
  for (const [a, b] of idx.auto) {
    if (open.some((o) => o[1] === b) || idx.boxDone.has(b) || idx.dead.has(b) || !liveTag(cfg, b)) continue;
    open.push([a, b]);
  }
  return open;
}
export function twinExists(cfg, tag, log, pairs) {
  const b = `${tag}B`;
  if (pairs.some(([x, y]) => x === tag || y === b)) return 'twins.json';
  const f = cfg.dupDirs.flatMap((d) => tagFiles(d, b).map((t) => t.name));
  if (f.length) return `hàng (${f[0]})`;
  if (new RegExp(`(?<![A-Za-z0-9])${esc(b)}(?![A-Za-z0-9_])`).test(log)) return 'final_gate.log';
  const s = ['done', 'running', 'fail'].find((x) => fs.existsSync(`${cfg.heldDir}/${b}.${x}`));
  return s ? `advreview/state/${b}.${s}` : null;
}
// tag thuộc chuỗi song sinh <B>(c|F|B|FU)* ⇒ trả về B (B đã biết từ twins.json/TWIN_AUTO, hoặc <P>B… mà <P> có tệp việc), không ⇒ null
const CHAIN_SUF = /^(?:c|F|B|FU)*$/;
export function twinChainOf(cfg, tag, pairs, idx) {
  const known = new Set([...pairs.map(([, y]) => y), ...idx.auto.map(([, y]) => y)]);
  for (const b of known) if (tag.startsWith(b) && CHAIN_SUF.test(tag.slice(b.length))) return b;
  for (let i = tag.indexOf('B', 1); i > 0; i = tag.indexOf('B', i + 1)) {
    const p = tag.slice(0, i);
    if (CHAIN_SUF.test(tag.slice(i + 1)) && cfg.dupDirs.some((d) => tagFiles(d, p).length > 0)) return `${p}B`;
  }
  return null;
}
// chuỗi B còn mở: có tệp việc sống, hoặc advreview/state giữ (held — chờ twinpick) / đang soát; tag đã ABANDON/ADV_SKIP không tính
export function chainOpen(cfg, idx, b) {
  const re = new RegExp(`^${esc(b)}(?:c|F|B|FU)*$`);
  for (const d of cfg.dupDirs) {
    const names = ls(d);
    for (const f of names) {
      const m = f.match(/^(\d+[a-z0-9]*)-([A-Za-z0-9][A-Za-z0-9._-]*)\.(job|sent|running|job\.hold)$/);
      if (m && re.test(m[2]) && !idx.dead.has(m[2]) && !hasDone(names, `${m[1]}-${m[2]}`)) return true;
    }
  }
  for (const f of ls(cfg.heldDir)) {
    const m = f.match(/^(.+)\.(done|running)$/);
    if (!m || !re.test(m[1]) || idx.dead.has(m[1])) continue;
    if (m[2] === 'running' || rd(`${cfg.heldDir}/${f}`).startsWith('held')) return true;
  }
  return false;
}
// vòng sửa <A>[cF](c|F|B)* của một A đã có song sinh B: không xếp song sinh thứ hai khi chuỗi B đã gộp (twinpick giữ chuỗi A) hoặc
// chuỗi B còn mở. Chuỗi A đã gộp trước (vd XB10b gộp PARTIAL, XB10bF làm tiếp) ⇒ twinpick đã giữ B ⇒ B không còn là bản dự phòng ⇒ được xếp.
const inChain = (idx, b) => { const re = new RegExp(`^${esc(b)}(?:c|F|B)*$`); for (const x of idx.merged) if (re.test(x)) return x; return null; };
export function altChainBlock(cfg, tag, pairs, idx) {
  for (const [a, b] of [...pairs, ...idx.auto.map(([x, y]) => [x, y])]) {
    if (tag === a || !tag.startsWith(a) || !/^[cF](?:c|F|B)*$/.test(tag.slice(a.length))) continue;
    const mb = inChain(idx, b);
    if (mb) return `song sinh ${b} của ${a} đã gộp (${mb}) — twinpick giữ ${tag}`;
    const aMerged = [...idx.merged].some((x) => x === a || (x.startsWith(a) && /^[cF](?:c|F|B)*$/.test(x.slice(a.length))));
    if (!aMerged && chainOpen(cfg, idx, b)) return `${a} đã có song sinh ${b} còn mở — ${tag} không xếp song sinh thứ hai`;
  }
  return null;
}
// twinpick có luật A-lost + gộp theo chuỗi và đang chạy (nhịp ≤ aliveMaxMin phút)
export function twinpickReady(cfg) {
  let v = null; try { v = JSON.parse(rd(cfg.alive)); } catch { v = null; }
  if (!v || !Array.isArray(v.caps)) return { ok: false, why: `${cfg.alive} không có — twinpick.next.mjs chưa thay twinpick.mjs` };
  const miss = PICK_CAPS.filter((c) => !v.caps.includes(c));
  if (miss.length) return { ok: false, why: `twinpick thiếu luật ${miss.join(', ')}` };
  const age = (cfg.now() - Number(v.at)) / 60e3;
  if (!(age <= cfg.aliveMaxMin)) return { ok: false, why: `nhịp twinpick cũ ${Number.isFinite(age) ? Math.round(age) : '?'} phút (> ${cfg.aliveMaxMin}) — twinpick không chạy?` };
  return { ok: true };
}

// ---------- chọn làn (công thức overflow.mjs state()) ----------
export function laneLimits(src) {
  const out = { vps: { ...LIMITS.vps }, vps2: { ...LIMITS.vps2 } };
  for (const [name, key] of [['vps1', 'vps'], ['vps2', 'vps2']]) {
    const m = String(src).match(new RegExp(`name: '${name}',[^\\n]*?max: (\\d+), budget: (\\d+)`));
    if (m) out[key] = { max: Number(m[1]), budget: Number(m[2]) };
  }
  return out;
}
export function laneFree(dir, lim, log, needMb = 6144) {
  const f = ls(dir), has = new Set(f);
  if (has.has('DRAIN')) return { free: -lim.max, eff: -lim.max, drain: true, ready: 0 };
  const running = f.filter((x) => x.endsWith('.running')).length, queued = f.filter((x) => x.endsWith('.job')).length;
  const need = (x) => Number((rd(`${dir}/${x}`).match(/^NEED_MB=(\d+)/m) || [])[1] || 6144);
  const usedMb = f.filter((x) => x.endsWith('.running') || x.endsWith('.job')).reduce((s, x) => s + need(x), 0);
  const free = Math.min(lim.max - running - queued, Math.floor((lim.budget - usedMb) / (needMb || 6144)));
  const ready = f.filter((x) => x.endsWith('.sent')).map((x) => x.slice(0, -5))
    .filter((b) => !has.has(`${b}.running`) && !hasDone(f, b) && !/^9xx/.test(b))
    .filter((b) => satisfied((rd(`${dir}/${b}.sent`).match(/^WAIT_LOG='([^']*)'/m) || [])[1], log)).length;
  return { free, eff: free - ready, drain: false, ready };
}
export function chooseLane(cfg, log, needMb, origLane) {
  const lim = laneLimits(rd(cfg.overflowSrc));
  const s = { vps: laneFree(cfg.lanes.vps, lim.vps, log, needMb), vps2: laneFree(cfg.lanes.vps2, lim.vps2, log, needMb) };
  let lane = null;
  if (s.vps.drain && s.vps2.drain) lane = null;
  else if (s.vps.drain) lane = 'vps2';
  else if (s.vps2.drain) lane = 'vps';
  else if (s.vps.eff !== s.vps2.eff) lane = s.vps.eff > s.vps2.eff ? 'vps' : 'vps2';
  else lane = origLane === 'vps2' ? 'vps' : 'vps2';   // hoà ⇒ máy khác A (một VPS chết thì bản kia vẫn chạy)
  return { lane, stats: s };
}

// ---------- một vòng ----------
function warnOnce(cfg, key, line, dry, res) {
  res.warnings.push(line);
  if (dry) return;
  let st = {}; try { st = JSON.parse(rd(cfg.stateFile) || '{}'); } catch {}
  const now = cfg.now();
  if (now - (st[key] || 0) < WARN_EVERY_MS) return;
  st[key] = now;
  for (const k of Object.keys(st)) if (now - st[k] > 2 * WARN_EVERY_MS) delete st[k];
  try { fs.writeFileSync(cfg.stateFile, JSON.stringify(st)); } catch {}
  fs.appendFileSync(cfg.log, `${line} ${hm()}\n`);
}

export function runOnce(cfg = config(), { dry = false, print = () => {} } = {}) {
  const res = { created: [], skipped: [], warnings: [], usd: null, open: 0 };
  const log = rd(cfg.log), idx = indexLog(log), now = cfg.now();
  const crit = readCritical(cfg, { write: !dry });
  if (crit.bad) warnOnce(cfg, 'critical-bad', `STALL twinauto: ${cfg.critical} hỏng (cần mảng tag) — chỉ dùng deps.json`, dry, res);
  let rules = {}; try { rules = JSON.parse(rd(cfg.deps) || '{}'); } catch { warnOnce(cfg, 'deps-bad', `STALL twinauto: ${cfg.deps} hỏng — chỉ dùng critical.json`, dry, res); }
  let pairs; try { pairs = readPairs(cfg); } catch (e) { warnOnce(cfg, 'twins-bad', `STALL twinauto: ${cfg.twins} hỏng (${e.message}) — không xếp song sinh tới khi sửa`, dry, res); return res; }
  for (const t of crit.list) {   // critical.json chỉ bảo vệ được việc hộp
    if (mergedAs(idx, t) || idx.dead.has(t) || cfg.sources.some(([, d]) => tagFiles(d, t).length)) continue;
    const host = tagFiles(`${cfg.pd}/jobs/queue`, t).length > 0;
    warnOnce(cfg, `crit:${t}`, host ? `STALL twinauto: critical.json có ${t} là việc làn HOST (jobs/queue) — twinauto chỉ xếp song sinh việc hộp; theo dõi tay hoặc bỏ khỏi critical.json`
      : `STALL twinauto: critical.json có ${t} nhưng không thấy việc hộp ${t} ở làn nào (chưa xếp / gõ sai?) — chưa có bảo vệ song sinh`, dry, res);
  }
  const pick = res.twinpick = twinpickReady(cfg);
  if (!pick.ok) {
    warnOnce(cfg, 'twinpick-old', `STALL twinauto: twinpick chưa có luật A-lost/gộp theo chuỗi (${pick.why}) — chép advreview/twinpick.next.mjs → twinpick.mjs, khởi động lại twinpick; tới lúc đó không xếp song sinh`, dry, res);
    if (!dry) return res;
  }
  const usd = res.usd = balance(log), critSet = new Set(crit.list);
  const open = openAutoTwins(cfg, idx); res.open = open.length;
  const skip = (tag, why) => { res.skipped.push({ tag, why }); print(`bỏ qua ${tag}: ${why}`); };

  const cands = [];
  for (const j of liveJobs(cfg)) {
    const { tag } = j;
    if (/^9xx/.test(j.base) || mergedAs(idx, tag) || idx.dead.has(tag)) continue;
    const tb = twinChainOf(cfg, tag, pairs, idx);
    if (tb) { res.skipped.push({ tag, why: `thuộc chuỗi song sinh ${tb}` }); continue; }
    const blk = altChainBlock(cfg, tag, pairs, idx);
    if (blk) { res.skipped.push({ tag, why: blk }); continue; }
    const deps = dependents(tag, rules, idx), listed = critSet.has(tag);
    if (!listed && deps.length < 3) continue;
    cands.push({ ...j, deps, listed, why: listed ? 'critical.json' : `${deps.length} việc phụ thuộc chưa chạy (${deps.slice(0, 4).join(' ')}${deps.length > 4 ? ' …' : ''})` });
  }
  cands.sort((a, b) => Number(b.listed) - Number(a.listed) || b.deps.length - a.deps.length || a.base.localeCompare(b.base));

  for (const c of cands) {
    const { tag } = c, twin = `${tag}B`, wait = c.job.wait || '';
    const ready = c.state === 'running' ? now - c.mtime <= cfg.runWindowMin * 60e3 : satisfied(wait, log) || idx.depsOk.has(tag);
    if (!ready) { skip(tag, c.state === 'running' ? `đã chạy > ${cfg.runWindowMin} phút` : `chưa sẵn sàng (WAIT_LOG '${wait}')`); continue; }
    const ex = twinExists(cfg, tag, log, pairs);
    if (ex) { res.skipped.push({ tag, why: `đã có song sinh (${ex})` }); continue; }
    if (usd === null || usd < cfg.minUsd) { skip(tag, 'ngân sách'); warnOnce(cfg, `budget:${tag}`, `TWIN_AUTO_SKIP ${tag}: apinew còn ${usd ?? '?'} USD < ${cfg.minUsd} (twinauto)`, dry, res); continue; }
    if (open.length + res.created.length >= cfg.cap) { skip(tag, 'trần'); warnOnce(cfg, `cap:${tag}`, `TWIN_AUTO_SKIP ${tag}: đã ${open.length + res.created.length} song sinh tự động còn mở (trần ${cfg.cap}: ${[...open.map((o) => o[1]), ...res.created.map((x) => x.twin)].join(' ')}) (twinauto)`, dry, res); continue; }

    // bản .job trên VPS là chuẩn cho việc đã gửi (Claude giữ việc bằng WAIT_LOG trên VPS)
    let waitOpt;
    if (c.state === 'sent' && c.lane !== 'laptop' && cfg.remoteJob) {
      const remote = cfg.remoteJob(c.lane, c.base);
      if (remote === null) { skip(tag, `không đọc được bản trên ${c.lane} (ssh) — vòng sau`); continue; }
      if (remote === '') { skip(tag, `không còn .job trên ${c.lane} (đã chạy/bị chuyển) — vòng sau`); continue; }
      const vw = (remote.match(/^WAIT_LOG='([^']*)'/m) || [])[1] || '';
      if (vw !== wait) {
        if (!satisfied(vw, log)) { skip(tag, `WAIT_LOG trên ${c.lane} '${vw}' khác laptop và chưa khớp (đang giữ?)`); continue; }
        waitOpt = vw;
      }
    }
    const toks = splitArgs(c.job.argsLine), model = getOpt(toks, 'model') || ASTRA, tm = twinModel(model);
    const { lane, stats } = chooseLane(cfg, log, c.job.need, c.lane);
    if (!lane) { skip(tag, 'cả hai VPS DRAIN'); warnOnce(cfg, `drain:${tag}`, `TWIN_AUTO_SKIP ${tag}: cả hai VPS đang DRAIN (twinauto)`, dry, res); continue; }
    const opts = { from: tag, tag: twin, taskFile: getOpt(toks, 'task-file'), lane, model: tm, num: `${c.prefix}b`, ...(waitOpt !== undefined ? { wait: waitOpt } : {}) };
    let plan;
    try { plan = planRedo(opts, cfg); }
    catch (e) { skip(tag, `redo từ chối: ${e.errors ? e.errors.join(' | ') : e.message}`); warnOnce(cfg, `fail:${tag}`, `TWIN_AUTO_FAIL ${tag}: redo từ chối — ${(e.errors || [e.message])[0]} (twinauto)`, dry, res); continue; }
    const info = { tag, twin, model: tm, from: model, lane, path: plan.path, why: c.why, free: { vps: stats.vps.eff, vps2: stats.vps2.eff } };
    if (dry) { res.created.push({ ...info, dry: true, text: plan.text }); print(`(--dry) ${tag} -> ${twin} ${tm} làn ${lane}: ${c.why}`); continue; }

    const heldF = `${cfg.heldDir}/${twin}.done`;
    fs.mkdirSync(cfg.heldDir, { recursive: true });
    try { fs.writeFileSync(heldF, 'held', { flag: 'wx' }); } catch { res.skipped.push({ tag, why: `đã có ${heldF}` }); continue; }
    let paired = false;
    try {
      addPair(cfg, [tag, twin]); paired = true;
      const r = cfg.redo(opts, cfg);
      fs.appendFileSync(cfg.log, `TWIN_AUTO ${tag} -> ${twin} ${tm} ${hm()}\n`);
      res.created.push({ ...info, path: r.path });
      print(`TWIN_AUTO ${tag} -> ${twin} ${tm} (gốc ${model}) làn ${lane} [ô trống vps ${stats.vps.eff} / vps2 ${stats.vps2.eff}] — ${c.why} — ${r.path}`);
      for (const n of r.notes || []) print(`  redo: ${n}`);
    } catch (e) {
      try { if (paired) removePair(cfg, [tag, twin]); } catch {}
      if (rd(heldF) === 'held') fs.rmSync(heldF, { force: true });
      skip(tag, `ghi lỗi: ${e.message}`);
      warnOnce(cfg, `fail:${tag}`, `TWIN_AUTO_FAIL ${tag}: ${e instanceof RedoError ? e.errors[0] : e.message} (twinauto; đã gỡ held + cặp)`, dry, res);
    }
  }
  return res;
}

// ---------- CLI ----------
const USAGE = 'node twinauto.mjs [--once [--dry] [--no-ssh]]';
async function main() {
  const argv = process.argv.slice(2), bad = argv.filter((a) => !['--once', '--dry', '--no-ssh', '--help', '-h'].includes(a));
  if (argv.includes('--help') || argv.includes('-h')) { console.log(USAGE); return 0; }
  if (bad.length) { console.error(`twinauto: tham số lạ ${bad.join(' ')}\n${USAGE}`); return 2; }
  if (argv.includes('--dry') && !argv.includes('--once')) { console.error(`twinauto: --dry chỉ đi cùng --once\n${USAGE}`); return 2; }
  const cfg = config({ remoteJob: argv.includes('--no-ssh') ? false : undefined }), print = (s) => console.log(`${hm()} ${s}`);
  if (argv.includes('--once')) {
    const r = runOnce(cfg, { dry: argv.includes('--dry'), print });
    console.log(JSON.stringify({ usd: r.usd, open: r.open, twinpick: r.twinpick, created: r.created.map(({ text, ...x }) => x), skipped: r.skipped, warnings: r.warnings }));
    return 0;
  }
  const pick = twinpickReady(cfg);
  print(`twinauto: bắt đầu — mỗi ${INTERVAL_MS / 60000} phút, sàn ${cfg.minUsd} USD, trần ${cfg.cap} song sinh tự động${pick.ok ? '' : ` — CHƯA XẾP: ${pick.why}`}`);
  for (;;) {
    try { runOnce(cfg, { print }); } catch (e) { print(`lỗi: ${e.stack || e.message}`); }
    await new Promise((r) => setTimeout(r, INTERVAL_MS));
  }
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main().then((c) => { process.exitCode = c; });
