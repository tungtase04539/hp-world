import * as HPW from '../env.mjs';
// fillq.mjs — giữ ô hộp VPS rảnh luôn bận bằng việc "dằn" (ballast) — 07/11/2026.
// Chủ dự án: "Có phương án nào để luôn tận dụng được tối đa không, chứ như này tốn tiền thuê vps quá"
// (util.log 07/11: vps1=0/5, vps2=3–5/12, ready=0 — VPS trả tiền theo tháng mà nằm không chờ phụ thuộc).
//
// Mỗi 5 phút (không bao giờ tự thoát), với từng làn VPS (queue-vps = VPS1, queue-vps2 = VPS2):
//   1) chỗ trống > RESERVE (VPS1: 1, VPS2: 2) — chỗ trống tính theo CẢ số ô lẫn bộ nhớ như overflow.mjs; việc đã gửi/chưa gửi mà
//      WAIT_LOG đã thoả (sắp chạy) cũng chiếm chỗ;
//   2) không có việc CHÍNH (không phải dằn) sẵn sàng ở hai làn VPS liên tục ≥ 10 phút — cùng luật "ready" của stallwatch (.sent chưa
//      .running/.done, WAIT_LOG trống hoặc khớp final_gate.log), cộng .job chưa gửi có WAIT_LOG thoả; mốc "bắt đầu rảnh" lưu ở
//      box/fillq.state.json nên khởi động lại không quên;
//   3) số dư apinew ≥ 300 USD: dòng cuối trong log có "BOXQ_START … usd=N" (hoặc "APINEW_TOPUP|APINEW_LOW … remaining=N" ghi SAU nó);
//      balwatch.hist đọc trong 45 phút thì lấy số NHỎ hơn; không đọc được số dư ⇒ không gửi;
//   ⇒ chuyển (rename nguyên tử) việc dằn phaseD/jobs/ballast/9…-<TAG>.job vào thư mục làn dưới tên 9xx…-<TAG>.job, ghi
//      "FILLQ_SENT <tên> <làn>"; vpssync/vpssync2 gửi như mọi việc, boxq chạy, advwatch soát nhánh box/<TAG>.
// An toàn:
//   - tên gửi luôn bắt đầu "9xx" ⇒ đứng SAU mọi tên việc chính khi boxq `ls | sort` (cả thứ tự byte lẫn en_US); trước khi gửi kiểm
//     lại với tên việc chính đang chờ ở làn đích (đặc tả gọi là "9xx-"; tên số như 905 sẽ đứng TRƯỚC 93-E11 nên được đổi thành 9xx05);
//   - tối đa 4 việc dằn đang bay (chưa gửi + đã gửi chưa xong + đang chạy, mọi làn kể cả khi overflow đã chuyển sang laptop/host);
//   - không gửi việc dằn có SCOPE giao với phạm vi sửa của việc chính đang chạy/đang xếp (đặc tả --task-file: dòng dưới tiêu đề chứa
//     "May edit"/"May create"/"Scope" + bộ đọc allowlist của overlap.mjs; đọc không ra ⇒ mọi đường dẫn đặc tả nhắc tới; không có đặc tả
//     ⇒ "**"), việc chính xong ≤ 24 giờ mà chưa gộp, việc chính đã lên kế hoạch (nháp phaseE, luật deps.json có đặc tả ≤ 72 giờ), và
//     việc dằn khác đang bay;
//   - cờ dừng: box/FILLQ_OFF (của fillq), C:/Users/Admin/hp-world-work/box/BOXFIX_HOLD, box/queue/PAUSE (balwatch hết tiền),
//     <làn>/DRAIN hoặc <làn>/PAUSE.
// Chạy nền: node fillq.mjs    ·  một lượt thật: node fillq.mjs --once    ·  xem quyết định, không ghi gì: node fillq.mjs --dry-run
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { normalizePath, expandBraces, parseAllowlist, sharedPaths } from '../overlap.mjs';

const PD0 = HPW.HPW_PD;
const hm = () => new Date().toTimeString().slice(0, 5);
const rd = (f) => { try { return fs.readFileSync(f, 'utf8'); } catch { return ''; } };
const ls = (d) => { try { return fs.readdirSync(d); } catch { return []; } };
const mtime = (f) => { try { return fs.statSync(f).mtimeMs; } catch { return 0; } };
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export function config({ pd = PD0, env = process.env } = {}) {
  const n = (k, d) => (env[k] !== undefined && env[k] !== '' && Number.isFinite(Number(env[k])) ? Number(env[k]) : d);
  return {
    pd, log: `${pd}/final_gate.log`, ballast: `${pd}/jobs/ballast`, specs: `${pd}/jobs`, drafts: `${pd}/jobs/phaseE`, deps: `${pd}/deps.json`,
    state: `${pd}/box/fillq.state.json`, off: `${pd}/box/FILLQ_OFF`, lock: `${pd}/box/fillq.lock`, hist: `${pd}/box/balwatch.hist`,
    holdFlags: [`${path.posix.dirname(pd)}/box/BOXFIX_HOLD`, `${pd}/box/queue/PAUSE`],
    // max/budget = overflow.mjs (BUDGET_MB của hp-boxq trên từng máy)
    lanes: [
      { name: 'vps1', dir: `${pd}/box/queue-vps`, max: n('FILLQ_VPS1_MAX', 5), budget: n('FILLQ_VPS1_BUDGET', 29696), reserve: n('FILLQ_VPS1_RESERVE', 1), pref: 'node' },
      { name: 'vps2', dir: `${pd}/box/queue-vps2`, max: n('FILLQ_VPS2_MAX', 18), budget: n('FILLQ_VPS2_BUDGET', 113664), reserve: n('FILLQ_VPS2_RESERVE', 2), pref: 'shots' },
    ],
    // làn khác: chỉ đọc (phạm vi việc chính + việc dằn overflow đã chuyển sang)
    others: [{ name: 'laptop', dir: `${pd}/box/queue2` }, { name: 'laptop-legacy', dir: `${pd}/box/queue` }, { name: 'host', dir: `${pd}/jobs/queue`, host: true }],
    usdFloor: n('FILLQ_USD_FLOOR', 300), maxBallast: n('FILLQ_MAX', 4), idleMin: n('FILLQ_IDLE_MIN', 10),
    doneWindowH: n('FILLQ_DONE_WINDOW_H', 24), plannedH: n('FILLQ_PLANNED_H', 72), histFreshMin: n('FILLQ_HIST_FRESH_MIN', 45),
    loopMs: n('FILLQ_LOOP_MS', 300000), relogH: 6, noEditTags: /^SPEC(?:CHK|FIX)?_/,
  };
}

// ---------- tệp việc ----------
export function parseJob(text) {
  const g = (re) => (text.match(re) || [])[1];
  const argsLine = g(/^ARGS=\((.*)\)[ \t]*\r?$/m);
  const args = argsLine ?? (text.match(/^ARGS=\(([\s\S]*?)\)[ \t]*\r?$/m) || [])[1] ?? '';
  return {
    need: Number(g(/^NEED_MB=(\d+)/m) || 0), cpus: Number(g(/^CPUS=(\d+)/m) || 0), args, oneLineArgs: argsLine !== undefined,
    tag: g(/--tag ([^\s)]+)/), taskFile: g(/--task-file ([^\s)]+)/), base: g(/--base ([^\s)]+)/), model: g(/--model ([^\s)]+)/),
    waitLog: g(/^WAIT_LOG='([^']*)'/m), shots: /--assets lite/.test(args), scope: g(/^#\s*SCOPE:\s*(.+?)\s*$/m),
    id: g(/^ID=(\S+)/m), after: g(/^AFTER='([^']*)'/m),
  };
}
// "ready" của stallwatch: WAIT_LOG trống hoặc khớp log (regex sai ⇒ chưa sẵn sàng)
export const gateOk = (w, log) => { if (!w) return true; try { return new RegExp(w, 'm').test(log); } catch { return false; } };

export const BALLAST_FILE = /^9([0-9a-z]*)-([A-Za-z0-9][A-Za-z0-9_]*)\.job$/;
export const isBallastBase = (b) => /^9xx[0-9a-z]*-/.test(b);
// tên gửi: luôn "9xx…" (905-FOO.job → 9xx05-FOO.job; 9xx01-FOO.job giữ nguyên)
export function dispatchName(file) {
  const m = String(file).match(BALLAST_FILE); if (!m) return null;
  return m[1].startsWith('xx') ? file : `9xx${m[1]}-${m[2]}.job`;
}
// boxq trên VPS: `ls "$Q"/*.job | sort` — locale C (byte) hoặc en_US (bỏ dấu câu) tuỳ máy ⇒ phải đứng sau theo cả ba cách so
const COLL = [new Intl.Collator('en-US'), new Intl.Collator('en-US', { ignorePunctuation: true })];
export const sortsLast = (name, others) => others.every((o) => o === name || (o < name && COLL.every((c) => c.compare(o, name) < 0)));

export function validateBallast(file, text, { specDir, exists = fs.existsSync } = {}) {
  const m = String(file).match(BALLAST_FILE);
  if (!m) return { errs: ['tên tệp phải là 9<số hoặc xx…>-<TAG>.job (TAG: chữ, số, _)'], tag: null, name: null, job: parseJob(text) };
  const errs = [], tag = m[2], name = dispatchName(file), j = parseJob(text), lines = text.replace(/\r/g, '').split('\n');
  // tệp được `source` trên VPS ⇒ chỉ nhận đúng các dạng dòng của việc hộp, không $( ), ` `, ; & | < >
  for (const l of lines) {
    const t = l.trim(); if (!t || t.startsWith('#')) continue;
    if (/^NEED_MB=\d+$/.test(t) || /^CPUS=\d+$/.test(t) || /^WAIT_LOG='[^'`$]*'$/.test(t) || /^ARGS=\([^`$;&|<>]*\)$/.test(t)) continue;
    errs.push(`dòng lạ: ${t.slice(0, 60)}`);
  }
  const count = (re) => lines.filter((l) => re.test(l.trim())).length;
  if (count(/^NEED_MB=/) !== 1 || !(j.need > 0)) errs.push('cần đúng một dòng NEED_MB=<MB>');
  if (count(/^CPUS=/) !== 1 || !(j.cpus > 0)) errs.push('cần đúng một dòng CPUS=<n>');
  if (count(/^ARGS=\(/) !== 1 || !j.oneLineArgs) errs.push('cần đúng một dòng ARGS=( … ) (một dòng: vpssync chèn primer vào dòng này)');
  if (j.tag !== tag) errs.push(`--tag phải là ${tag}`);
  if (/FU$/.test(tag)) errs.push('TAG không được tận cùng "FU" (vpssync tự đổi WAIT_LOG sang chờ gói cha)');
  const spec = `${specDir}/${tag}.md`;
  if (!j.taskFile || j.taskFile.replace(/\\/g, '/').toLowerCase() !== spec.toLowerCase()) errs.push(`--task-file phải là ${spec}`);
  else if (!exists(spec)) errs.push(`thiếu đặc tả ${spec}`);
  if (j.base && /^box\//.test(j.base)) errs.push('--base box/* không dùng cho việc dằn (dùng --base noibo)');
  if (/ultra/i.test(j.args)) errs.push('không dùng ultra');
  if (!/^(?:gpt-6\.1-(?:sol|terra)|gpt-6-astra)$/.test(j.model || '')) errs.push(`model lạ: ${j.model || '(không có)'}`);
  for (const a of j.args.matchAll(/--attach ([^\s)]+)/g)) if (!exists(a[1])) errs.push(`--attach không có: ${a[1]}`);
  return { errs, tag, name, job: j };
}

// ---------- phạm vi (đường dẫn được sửa) ----------
const splitTop = (s) => {   // tách theo khoảng trắng / , / ; ngoài ngoặc nhọn
  const out = []; let cur = '', d = 0;
  for (const c of s) {
    if (c === '{') d++; else if (c === '}') d = Math.max(0, d - 1);
    if (d === 0 && /[\s,;]/.test(c)) { if (cur) out.push(cur); cur = ''; } else cur += c;
  }
  if (cur) out.push(cur); return out;
};
const expand = (s) => { try { return expandBraces(s); } catch { return [s.replace(/\{[^}]*\}/g, '*')]; } };
// mọi đường dẫn trong một đoạn văn (trong `…` và dạng trần); normalizePath của overlap.mjs lọc chữ thường, số phiên bản…
// Chỉ nhận mẩu có "/" hoặc "." — chữ trần "tests", "docs", "tools" trong câu văn ("both full suites, tests green") KHÔNG phải cả thư mục
// (bộ đọc allowlist của overlap.mjs vẫn nhận "tests" khi nó đứng trong danh sách cho phép).
export function pathsOf(s) {
  const toks = [...s.matchAll(/`([^`\n]+)`/g)].map((m) => m[1]);
  toks.push(...(s.replace(/`[^`\n]*`/g, ' ').match(/[\w.*?[\]{}<>/,+-]+/g) || []));
  const out = new Set();
  for (const t of toks) for (const piece of splitTop(t)) {
    if (!/[/.]/.test(piece)) continue;
    for (const e of expand(piece)) { const p = normalizePath(e); if (p) out.add(p); }
  }
  return [...out];
}
export function scopeGlobs(line) {
  const paths = new Set(), bad = [];
  for (const tok of splitTop(String(line).replace(/`/g, ' ').trim())) {
    if (tok === '**' || tok === '*') { paths.add('**'); continue; }
    const ex = expand(tok).map((e) => normalizePath(e));
    if (ex.some((p) => !p)) bad.push(tok); else ex.forEach((p) => paths.add(p));
  }
  return { paths: [...paths].sort(), bad };
}
const SEC = /may (?:edit|create|append|touch)|\bscope\b|allow[- ]?list|files you may|allowed (?:files|paths|writes)/i;
const NOSEC = /out[- ]of[- ]scope|not in scope|outside (?:the )?scope|no new scope|must not|do not|forbidden|read[- ]only|\bdeny/i;
const cutDeny = (s) => s.split(/\b(?:must not|do not|don't|never (?:edit|touch|create)|forbidden|read[- ]only|denied|deny(?:list)?|out of scope|not allowed|nothing else|no existing)\b/i)[0];
// dòng dưới tiêu đề (#… hoặc **…**) chứa May edit / May create / Scope, và dòng "May edit: …", "Scope: …"
export function sectionPaths(text) {
  const out = new Set(); let inSec = false, lvl = 0, fenced = false;
  const take = (s) => pathsOf(cutDeny(s)).forEach((p) => out.add(p));
  for (const line of String(text).replace(/\r/g, '').split('\n')) {
    if (/^\s*```/.test(line)) { fenced = !fenced; continue; }
    if (fenced) continue;
    const h = line.match(/^(#{1,6})\s+(.*)$/), b = !h && line.match(/^\s*\*\*([^*]+?)\*\*\s*:?\s*(.*)$/);
    if (h) {
      if (inSec && h[1].length <= lvl) inSec = false;
      if (SEC.test(h[2]) && !NOSEC.test(h[2].split(':')[0])) { inSec = true; lvl = h[1].length; const c = h[2].indexOf(':'); if (c >= 0) take(h[2].slice(c + 1)); }
      else if (NOSEC.test(h[2])) inSec = false;   // "### Out of scope", "### Forbidden" lồng trong mục May edit
      continue;
    }
    if (b) {
      if (SEC.test(b[1]) && !NOSEC.test(b[1])) { inSec = true; lvl = 7; take(b[2]); continue; }
      if (inSec && lvl === 7) inSec = false;   // nhãn đậm mới kết thúc mục nhãn đậm
    }
    const inl = line.match(/^\s*(?:[-*+]\s+)?(?:\*\*)?\s*((?:may (?:edit|create|append|touch)|(?:write )?scope)[^:]{0,40}):\s*(?:\*\*)?\s*(.*)$/i);
    if (inl && !NOSEC.test(inl[1])) { take(inl[2]); continue; }
    if (inSec) take(line);
  }
  return [...out].sort();
}
// 07/11 (soát fillq): đặc tả "Allowlist (anchored path regexes)" (I1b/I1e/I1f/I1g/I1h: `server/src/api/cups\.js`,
// `tests/v2/i1b_[a-z0-9_]+\.test\.mjs`, `KNOWLEDGE\.md`) — normalizePath đổi "\" thành "/" ⇒ "server/src/api/cups/.js" không khớp gì
// ⇒ SÓT giao phạm vi. Đổi regex đường dẫn về glob trước khi đọc: .* → *, [lớp]+ → *, \. → ., bỏ ^ đầu / $ cuối mẫu.
export const deRegex = (s) => String(s)
  .replace(/(?<!\\)\.\*/g, '*')
  .replace(/\[[^\]\n]{1,40}\][+*]/g, '*')
  .replace(/\\([./_-])/g, '$1')
  .replace(/(^|[\s`(])\^(?=[\w.*{[])/gm, '$1')
  .replace(/(?<=[\w*}\]])\$(?=[\s`),]|$)/gm, '');
// phạm vi việc chính — thà rộng còn hơn sót (giao nhầm chỉ làm hoãn việc dằn; sót thì xung đột khi gộp)
export function specScope(text, { resolveSpec, name = '' } = {}) {
  if (typeof text !== 'string' || !text.trim()) return { paths: ['**'], how: 'nospec' };
  text = deRegex(text);
  const set = new Set(sectionPaths(text));
  try { parseAllowlist(text, { resolveSpec, name }).paths.forEach((p) => set.add(p)); } catch {}
  if (set.size) return { paths: [...set].sort(), how: 'sections' };
  const all = pathsOf(text);
  return all.length ? { paths: all.sort(), how: 'mentions' } : { paths: ['**'], how: 'unknown' };
}
// phạm vi việc dằn: "# SCOPE:" trong tệp .job, rồi trong đặc tả; không có ⇒ mục May edit/Scope của đặc tả; vẫn không có ⇒ "**"
export function ballastScope(jobText, specText) {
  const line = (String(jobText).match(/^#\s*SCOPE:\s*(.+?)\s*$/m) || String(specText).match(/^#\s*SCOPE:\s*(.+?)\s*$/m) || [])[1];
  if (line) { const g = scopeGlobs(line); return { paths: g.paths.length ? g.paths : ['**'], bad: g.bad, how: 'SCOPE' }; }
  const s = sectionPaths(specText || '');
  return s.length ? { paths: s, bad: [], how: 'spec' } : { paths: ['**'], bad: [], how: 'all' };
}
export function overlapWith(paths, others) {
  for (const o of others) { const s = sharedPaths(paths, o.paths, 1); if (s.length) return { tag: o.tag, status: o.status, shared: s[0] }; }
  return null;
}

// ---------- số dư ----------
export function balance(log, hist = '', nowMs = Date.now(), freshMin = 45) {
  let usd = null, src = null;
  for (const line of String(log).split('\n')) {
    let m = line.match(/^BOXQ_START .*\busd=(\d+(?:\.\d+)?)/);
    if (m) { usd = Number(m[1]); src = 'boxq'; continue; }
    m = line.match(/^APINEW_(?:TOPUP|LOW) .*\bremaining=(\d+(?:\.\d+)?)/);
    if (m) { usd = Number(m[1]); src = 'balwatch-log'; }
  }
  const last = String(hist).trim().split('\n').pop() || '', h = last.match(/^(\d+) (\d+(?:\.\d+)?)$/);
  if (h && nowMs - Number(h[1]) * 1000 <= freshMin * 60000 && (usd === null || Number(h[2]) < usd)) { usd = Number(h[2]); src = 'balwatch'; }
  return { usd, src };
}

// ---------- ảnh chụp trạng thái ----------
export function sentRecords(log) {
  const m = new Map();
  for (const x of String(log).matchAll(/^FILLQ_SENT (\S+?)(?:\.job)? (\S+)/gm)) { const t = (x[1].match(/^9[0-9a-z]*-(.+)$/) || [])[1]; if (t) m.set(x[1], { lane: x[2], tag: t }); }
  return m;
}
const closedRe = (tag) => new RegExp(`^(?:NOIBO_MERGED ${esc(tag)}(?:c|F|B)* |ADV_SKIP ${esc(tag)}\\b|ABANDON ${esc(tag)}\\b)`, 'm');
function laneEntries(lane) {
  const files = ls(lane.dir), set = new Set(files), out = [];
  const bases = new Set(files.filter((f) => /\.(job|sent|running|done)$/.test(f)).map((f) => f.replace(/\.(job|sent|running|done)$/, '')));
  for (const b of bases) {
    if (b.startsWith('.') || /\.(killed|moved)/.test(b)) continue;
    const has = (e) => set.has(`${b}.${e}`);
    const status = has('running') && !has('done') ? 'running' : has('job') ? 'unsent' : has('sent') && !has('done') ? 'queued' : has('done') ? 'done' : null;
    if (!status) continue;
    const ext = has('job') ? 'job' : has('sent') ? 'sent' : has('running') ? 'running' : 'done', body = rd(`${lane.dir}/${b}.${ext}`), j = parseJob(body);
    const tag = lane.host ? (j.id || b.replace(/^\d+[a-z0-9]*-/, '')) : (j.tag || b.replace(/^\d[a-z0-9]*-/, ''));
    out.push({ lane: lane.name, dir: lane.dir, base: b, status, tag, job: j, host: !!lane.host,
      spec: lane.host ? null : j.taskFile, doneAt: status === 'done' ? mtime(`${lane.dir}/${b}.done`) : 0 });
  }
  return out;
}

export function snapshot(cfg, { now = Date.now(), state = {} } = {}) {
  const log = rd(cfg.log), sent = sentRecords(log), ballastTags = new Set([...sent.values()].map((x) => x.tag));
  const specCache = new Map(), resolveSpec = (f) => { const t = rd(`${cfg.specs}/${path.basename(f)}`); return t || null; };
  const scopeOfSpec = (file) => {
    if (!specCache.has(file)) { const t = file ? rd(file) : ''; specCache.set(file, specScope(t, { resolveSpec, name: file ? path.basename(file) : '' })); }
    return specCache.get(file);
  };
  const isClosed = (tag) => closedRe(tag).test(log);
  const all = [...cfg.lanes, ...cfg.others].flatMap((l) => laneEntries(l));
  for (const e of all) e.ballast = isBallastBase(e.base) || sent.has(e.base) || ballastTags.has(e.tag);
  const active = (e) => e.status === 'running' || e.status === 'unsent' || e.status === 'queued';
  const vpsNames = new Set(cfg.lanes.map((l) => l.name));
  const ready = (e) => !e.host && gateOk(e.job.waitLog, log);
  // việc chính sẵn sàng (cùng luật stallwatch) ở hai làn VPS
  const readyCritical = all.filter((e) => vpsNames.has(e.lane) && !e.ballast && (e.status === 'queued' || e.status === 'unsent') && ready(e)).map((e) => `${e.lane}/${e.base}`);
  const lanes = cfg.lanes.map((l) => {
    const es = all.filter((e) => e.lane === l.name), files = new Set(ls(l.dir));
    const run = es.filter((e) => e.status === 'running'), soon = es.filter((e) => (e.status === 'queued' || e.status === 'unsent') && ready(e));
    const usedMb = [...run, ...soon].reduce((s, e) => s + (e.job.need || 6144), 0);
    return { ...l, drain: files.has('DRAIN') || files.has('PAUSE'), running: run.length, soon: soon.length, usedMb,
      pendingCritical: es.filter((e) => !e.ballast && (e.status === 'queued' || e.status === 'unsent')).map((e) => `${e.base}.job`) };
  });
  const ballastInflight = all.filter((e) => e.ballast && active(e)).map((e) => {
    const s = ballastScope(rd(`${e.dir}/${e.base}.${e.status === 'unsent' ? 'job' : e.status === 'queued' ? 'sent' : 'running'}`), rd(`${cfg.specs}/${e.tag}.md`));
    return { tag: e.tag, base: e.base, lane: e.lane, status: e.status, paths: s.paths };
  });
  // việc chính: đang chạy (luôn), đang xếp/chưa gửi (trừ tag đã gộp/bỏ), xong ≤ doneWindowH mà chưa gộp, đã lên kế hoạch
  const crit = [], seenTags = new Set();
  for (const e of all) {
    if (e.ballast) continue;
    if (active(e)) seenTags.add(e.tag);
    // SPEC_/SPECCHK_/SPECFIX_ (làn host) chỉ viết/soát đặc tả ngoài kho ("Your cwd is a throw-away worktree — do not edit it");
    // đặc tả của chúng nhắc mọi tệp của gói tương lai ⇒ tính vào thì chặn oan 24 giờ. Gói thật có mặt qua nháp phaseE/deps.json (planned).
    if (cfg.noEditTags.test(e.tag)) continue;
    const keep = e.status === 'running' || (active(e) && !isClosed(e.tag)) || (e.status === 'done' && now - e.doneAt <= cfg.doneWindowH * 3600e3 && !isClosed(e.tag));
    if (!keep) continue;
    const spec = e.host ? `${cfg.specs}/${e.tag}.md` : e.spec, s = scopeOfSpec(spec);
    crit.push({ tag: e.tag, base: e.base, lane: e.lane, status: e.status === 'done' ? 'recent' : e.status, how: s.how, paths: s.paths });
  }
  const plannedTags = new Set();
  for (const f of ls(cfg.drafts)) { const m = f.match(/^([A-Za-z0-9_]+)\.job\.(?:draft|hold)$/); if (m) plannedTags.add(m[1]); }
  try { Object.keys(JSON.parse(rd(cfg.deps) || '{}')).forEach((k) => plannedTags.add(k)); } catch {}
  for (const tag of plannedTags) {
    if (seenTags.has(tag) || ballastTags.has(tag) || isClosed(tag) || all.some((e) => e.tag === tag)) continue;
    const spec = `${cfg.specs}/${tag}.md`, mt = mtime(spec);
    if (!mt || now - mt > cfg.plannedH * 3600e3) continue;
    const s = scopeOfSpec(spec); crit.push({ tag, base: tag, lane: 'planned', status: 'planned', how: s.how, paths: s.paths });
  }
  // ứng viên trong thư mục dằn
  const candidates = ls(cfg.ballast).filter((f) => f.endsWith('.job')).sort().map((file) => {
    const text = rd(`${cfg.ballast}/${file}`), v = validateBallast(file, text, { specDir: cfg.specs });
    const errs = [...v.errs]; let paths = ['**'], how = 'all';
    if (v.tag) { const s = ballastScope(text, rd(`${cfg.specs}/${v.tag}.md`)); paths = s.paths; how = s.how; if (s.bad.length) errs.push(`SCOPE không hiểu: ${s.bad.join(' ')}`); }
    const dup = v.tag ? all.find((e) => e.tag === v.tag) || (ballastTags.has(v.tag) ? { lane: 'log', base: [...sent].find(([, x]) => x.tag === v.tag)[0], status: 'sent' } : null) : null;
    return { file, name: v.name, tag: v.tag, errs, need: v.job.need || 6144, shots: v.job.shots, waitOk: gateOk(v.job.waitLog, log), paths, how,
      dup: dup ? `${dup.lane}/${dup.base} (${dup.status})` : null };
  });
  // việc dằn đã nằm ở làn mà log chưa có FILLQ_SENT (dừng giữa rename và ghi log) ⇒ ghi bù
  const unlogged = all.filter((e) => isBallastBase(e.base) && active(e) && !sent.has(e.base) && cfg.lanes.some((l) => l.name === e.lane)).map((e) => ({ name: `${e.base}.job`, lane: e.lane }));
  const flags = [fs.existsSync(cfg.off) ? cfg.off : null, ...cfg.holdFlags.filter((f) => fs.existsSync(f))].filter(Boolean);
  return { now, usd: balance(log, rd(cfg.hist), now, cfg.histFreshMin), flags, readyCritical, lanes, ballastInflight, crit, candidates, unlogged, state };
}

// ---------- quyết định (thuần, không I/O) ----------
export function laneFree(lane, need = 6144) {
  if (lane.drain) return -lane.max;
  return Math.min(lane.max - lane.running - lane.soon, Math.floor((lane.budget - lane.usedMb) / need));
}
export function decide(snap, cfg, { ignoreHolds = false } = {}) {
  const st = { ...snap.state };
  st.noReadySince = snap.readyCritical.length ? null : (st.noReadySince ?? snap.now);
  const holds = [];
  for (const f of snap.flags) holds.push({ kind: f === cfg.off ? 'off' : 'flag', msg: `cờ ${f}` });
  if (snap.usd.usd === null) holds.push({ kind: 'balance', msg: 'không đọc được số dư apinew' });
  else if (snap.usd.usd < cfg.usdFloor) holds.push({ kind: 'balance', msg: `số dư ${snap.usd.usd} USD < ${cfg.usdFloor}` });
  if (snap.readyCritical.length) holds.push({ kind: 'ready', msg: `việc chính sẵn sàng: ${snap.readyCritical.slice(0, 4).join(' ')}` });
  else { const idle = (snap.now - st.noReadySince) / 60000; if (idle < cfg.idleMin) holds.push({ kind: 'idle', msg: `hết việc chính sẵn sàng mới ${idle.toFixed(1)}/${cfg.idleMin} phút` }); }
  let inflight = snap.ballastInflight.length;
  if (inflight >= cfg.maxBallast) holds.push({ kind: 'max', msg: `${inflight}/${cfg.maxBallast} việc dằn đang bay` });
  const sends = [], skips = [];
  if (holds.length && !ignoreHolds) return { holds, sends, skips, state: st };
  const lanes = snap.lanes.map((l) => ({ ...l, pendingCritical: [...l.pendingCritical] })), flying = [...snap.ballastInflight];
  for (const c of snap.candidates) {
    if (inflight >= cfg.maxBallast) break;
    if (c.errs.length) { skips.push({ c, kind: 'bad', msg: c.errs.join('; ') }); continue; }
    if (c.dup) { skips.push({ c, kind: 'dup', msg: `tag ${c.tag} đã có ở ${c.dup}` }); continue; }
    // hai tệp dằn cùng TAG (901-X.job + 909-X.job) trong một lượt: snapshot chưa thấy bản đầu ⇒ chặn ở đây (nhánh box/<TAG> trùng)
    if (sends.some((s) => s.c.tag === c.tag)) { skips.push({ c, kind: 'dup', msg: `tag ${c.tag} vừa gửi trong lượt này` }); continue; }
    if (!c.waitOk) { skips.push({ c, kind: 'wait', msg: 'WAIT_LOG chưa thoả' }); continue; }
    const ov = overlapWith(c.paths, snap.crit);
    if (ov) { skips.push({ c, kind: 'overlap', key: ov.tag, msg: `giao phạm vi với ${ov.tag} (${ov.status}): ${ov.shared}` }); continue; }
    const ovb = overlapWith(c.paths, flying);
    if (ovb) { skips.push({ c, kind: 'overlap', key: ovb.tag, msg: `giao phạm vi với việc dằn ${ovb.tag}: ${ovb.shared}` }); continue; }
    const order = [...lanes].sort((a, b) => (b.pref === (c.shots ? 'shots' : 'node')) - (a.pref === (c.shots ? 'shots' : 'node')) || (laneFree(b, c.need) - b.reserve) - (laneFree(a, c.need) - a.reserve));
    let lane = null, why = [];
    for (const l of order) {
      const spare = laneFree(l, c.need) - l.reserve;
      if (l.drain) { why.push(`${l.name} DRAIN/PAUSE`); continue; }
      if (c.need > l.budget) { why.push(`${l.name} NEED_MB > budget`); continue; }
      if (spare < 1) { why.push(`${l.name} trống ${laneFree(l, c.need)} ≤ dự trữ ${l.reserve}`); continue; }
      if (!sortsLast(c.name, l.pendingCritical)) { why.push(`${l.name}: ${c.name} không đứng sau mọi việc chính`); continue; }
      lane = l; break;
    }
    if (!lane) { skips.push({ c, kind: 'nolane', msg: why.join('; ') }); continue; }
    sends.push({ c, lane: lane.name, free: laneFree(lane, c.need) });
    lane.soon++; lane.usedMb += c.need; inflight++; flying.push({ tag: c.tag, paths: c.paths });
  }
  return { holds, sends, skips, state: st };
}

// ---------- áp dụng ----------
const loadState = (cfg) => { try { return JSON.parse(rd(cfg.state) || '{}'); } catch { return {}; } };
const saveState = (cfg, st) => { fs.writeFileSync(`${cfg.state}.tmp`, JSON.stringify(st)); fs.renameSync(`${cfg.state}.tmp`, cfg.state); };
export function tick(cfg, { dry = false, now = Date.now(), print = console.log } = {}) {
  const state = loadState(cfg), snap = snapshot(cfg, { now, state }), d = decide(snap, cfg);
  const out = (s) => fs.appendFileSync(cfg.log, `${s} ${hm()} (fillq)\n`);
  if (dry) {
    const idle = d.state.noReadySince === null ? '-' : `${((now - d.state.noReadySince) / 60000).toFixed(1)} phút${state.noReadySince == null ? ' (chưa có mốc lưu — lượt thật đầu tiên bắt đầu đếm)' : ''}`;
    print(`FILLQ dry-run ${hm()} usd=${snap.usd.usd} (${snap.usd.src}) readyCritical=${snap.readyCritical.length} idle=${idle} ballast=${snap.ballastInflight.length}/${cfg.maxBallast}`);
    for (const l of snap.lanes) print(`  lane ${l.name}: running=${l.running} soon=${l.soon} usedMB=${l.usedMb}/${l.budget} free=${laneFree(l)} reserve=${l.reserve}${l.drain ? ' DRAIN' : ''}`);
    const by = (k) => snap.crit.filter((c) => c.status === k).length, wide = snap.crit.filter((c) => c.how !== 'sections');
    print(`  việc chính tính phạm vi: running=${by('running')} queued=${by('queued') + by('unsent')} recent=${by('recent')} planned=${by('planned')}; đọc rộng (mentions/**): ${wide.map((c) => `${c.tag}:${c.how}`).join(' ') || '-'}`);
    for (const h of d.holds) print(`  HOLD ${h.kind}: ${h.msg}`);
    const v = d.holds.length ? decide(snap, cfg, { ignoreHolds: true }) : d;
    if (d.holds.length) print('  — nếu hết HOLD:');
    for (const s of v.sends) print(`  SEND ${s.c.file} → ${s.lane}/${s.c.name} (trống ${s.free}, phạm vi ${s.c.how}: ${s.c.paths.join(' ')})`);
    for (const s of v.skips) print(`  SKIP ${s.c.file} ${s.kind}: ${s.msg}`);
    if (!snap.candidates.length) print(`  (không có việc dằn trong ${cfg.ballast})`);
    for (const u of snap.unlogged) print(`  sẽ ghi bù FILLQ_SENT ${u.name} ${u.lane}`);
    return { snap, ...d };
  }
  for (const u of snap.unlogged) out(`FILLQ_SENT ${u.name} ${u.lane} recovered`);
  const st = d.state, seen = st.seen || {}, fresh = (k) => now - (seen[k] || 0) >= cfg.relogH * 3600e3;
  // chỉ cờ dừng + số dư được ghi (ready/idle/max là nhịp thường); ghi khi LOẠI giữ đổi (số dư 120 → 110 không ghi lại mỗi 5 phút)
  const loud = d.holds.filter((h) => ['off', 'flag', 'balance'].includes(h.kind)), key = loud.map((h) => (h.kind === 'balance' ? 'balance' : h.msg)).join('|');
  if (key && key !== st.lastHold) out(`FILLQ_HOLD ${loud.map((h) => h.msg).join('; ')}`);
  if (!key && st.lastHold) out('FILLQ_OPEN');
  st.lastHold = key || null;
  const sent = [];
  for (const s of d.sends) {
    const src = `${cfg.ballast}/${s.c.file}`, dst = `${cfg.lanes.find((l) => l.name === s.lane).dir}/${s.c.name}`;
    if (!fs.existsSync(src) || fs.existsSync(dst)) continue;
    try { fs.renameSync(src, dst); } catch { continue; }   // một bản khác đã lấy trước
    out(`FILLQ_SENT ${s.c.name} ${s.lane} free=${s.free} usd=${snap.usd.usd} scope=${s.c.paths.join(',').slice(0, 160)}`); sent.push(s);
  }
  for (const s of d.skips) {
    if (s.kind === 'wait' || s.kind === 'nolane') continue;   // trạng thái thường, không ghi log
    const k = `${s.kind}:${s.c.file}:${s.key || s.msg}`; if (!fresh(k)) continue;
    seen[k] = now; out(s.kind === 'bad' ? `FILLQ_BAD ${s.c.file}: ${s.msg}` : `FILLQ_SKIP ${s.c.file} ${s.kind}: ${s.msg}`);
  }
  for (const [k, t] of Object.entries(seen)) if (now - t > 24 * 3600e3) delete seen[k];
  st.seen = seen; saveState(cfg, st);
  return { snap, ...d, sent };
}

// ---------- chạy ----------
const alive = (pid) => { try { process.kill(pid, 0); return true; } catch (e) { return e.code === 'EPERM'; } };
async function main(args) {
  const bad = args.filter((a) => !['--dry-run', '--once', '--help'].includes(a));
  if (bad.length || args.includes('--help')) { console.log('node fillq.mjs [--dry-run | --once]  (mặc định: chạy nền, mỗi 5 phút)'); if (bad.length) process.exitCode = 2; return; }
  const cfg = config();
  if (args.includes('--dry-run')) { tick(cfg, { dry: true }); return; }
  const old = parseInt(rd(cfg.lock), 10);
  if (old && old !== process.pid && alive(old)) { console.log(`fillq đang chạy (pid ${old}) — thoát`); process.exitCode = 1; return; }
  fs.writeFileSync(cfg.lock, String(process.pid));
  if (!args.includes('--once')) fs.appendFileSync(cfg.log, `FILLQ_UP ${hm()} max=${cfg.maxBallast} floor=${cfg.usdFloor} reserve=${cfg.lanes.map((l) => `${l.name}:${l.reserve}`).join(',')} (fillq)\n`);
  for (;;) {
    try { tick(cfg); } catch (e) { console.log(`${hm()} lỗi: ${e.message}`); }
    if (args.includes('--once')) { try { if (parseInt(rd(cfg.lock), 10) === process.pid) fs.unlinkSync(cfg.lock); } catch {} return; }
    await new Promise((r) => setTimeout(r, cfg.loopMs));
  }
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main(process.argv.slice(2)).catch((e) => { console.error(e.message); process.exitCode = 1; });
