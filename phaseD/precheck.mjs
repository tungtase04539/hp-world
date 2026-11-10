import * as HPW from './env.mjs';
// precheck.mjs — điều kiện tiên quyết KIỂM BẰNG MÁY trước khi mở hộp (08/11/2026, chủ dự án duyệt 08/11).
// Bài học 08/11: XB2aART, XB10b, XB8c1 mở hộp rồi dừng ở phút 0 vì "Stop rules / preconditions" chỉ viết bằng lời trong đặc tả
// (vd "docs/XB2c_REPORT.md có và STATUS là GO …") — chỉ tác tử hộp đọc. Ngôn ngữ hợp đồng (mỗi dòng một điều kiện, đầu dòng,
// có thể bọc trong <!-- -->):
//   REQUIRES: <đường dẫn trong repo> :: <regex JS>      regex PHẢI khớp nội dung tệp trên noibo (tệp không có ⇒ thiếu)
//   REQUIRES_NOT: <đường dẫn trong repo> :: <regex JS>  regex KHÔNG được khớp (tệp không có ⇒ đạt; cần "tệp phải có" thì thêm REQUIRES)
//   REQUIRES_LOG: <regex JS>                             regex PHẢI khớp phaseD/final_gate.log (vd ^NOIBO_MERGED XB5b(?:c|F|B)* )
// Regex dịch với cờ 'm' (^/$ theo dòng; [\s\S] để vượt dòng). Regex lỗi hoặc dòng REQUIRES* viết sai dạng ⇒ tính là THIẾU (đóng an toàn).
// REQUIRES_LOG PHẢI neo đầu dòng vào tên dấu mốc: ^ rồi chữ cái/_ (cho phép ^( hoặc ^(?: trước) — vd ^NOIBO_MERGED X…, ^(?:A_DONE|B_WAIVED)…;
// không neo (OWNER_X_DONE \S) hay ký tự đại diện (^.*X, ^\S*X) ⇒ BAD (sửa 08/11: dòng "STALL contract … LOG /<regex>/" của chính depsd
// từng làm regex không neo tự thoả). Thêm nữa, khi xét REQUIRES_LOG bỏ các dòng tự sinh chép lại regex: bắt đầu STALL / DEPS_WAIT_FU /
// TWIN_AUTO_SKIP / TWIN_AUTO_FAIL (logForContracts).
// Dùng:
//   import { checkPreconditions, parseContracts, specFor } from './precheck.mjs';
//   checkPreconditions(specText, { log, ref, repo, readFile }) → { ok, miss: [chuỗi], results: [{ kind, path, re, ok, why }] }
//   specFor(tag) → đặc tả của việc: phaseD/jobs/<tag>.md, không có thì --task-file của tệp việc --tag <tag> trong hàng (vd XB10bF → XB10b.md)
// CLI (chỉ đọc): node precheck.mjs <tag|đường/dẫn/đặc-tả.md> [...] [--json] [--ref noibo]   → mã thoát 0 = mọi điều kiện đạt, 1 = có thiếu, 2 = lỗi dùng
// Kiểm thử: node --test precheck.test.mjs
import fs from 'node:fs'; import { execFileSync } from 'node:child_process';
const PD = process.env.DEPSD_PD || HPW.HPW_PD;
const REPO = process.env.DEPSD_REPO || `${HPW.HPW_REPO}`;
export const QDIRS = ['box/queue-vps', 'box/queue-vps2', 'box/queue2', 'box/queue', 'jobs/queue'];

const LINE_PATH = /^\s*(?:<!--\s*)?(REQUIRES|REQUIRES_NOT):\s*(\S+)\s*::\s*(.+?)\s*(?:-->)?\s*$/;
const LINE_LOG = /^\s*(?:<!--\s*)?REQUIRES_LOG:\s*(.+?)\s*(?:-->)?\s*$/;
const LINE_ANY = /^\s*(?:<!--\s*)?REQUIRES[A-Z_]*\s*:/;   // mọi dòng trông như hợp đồng — không parse được ⇒ BAD
export const LOG_ANCHOR = /^\^\(?(?:\?:)?[A-Za-z_]/;      // REQUIRES_LOG: ^ + tên dấu mốc
const SELF_LINE = /^(?:STALL|DEPS_WAIT_FU|TWIN_AUTO_SKIP|TWIN_AUTO_FAIL)\b/;   // DEPS_OK/NOIBO_MERGED… luôn giữ
// nhật ký dùng cho REQUIRES_LOG: bỏ dòng do depsd/twinauto/stallwatch tự sinh (chúng chép lại regex của hợp đồng)
export const logForContracts = (log) => String(log || '').split('\n').filter((l) => !SELF_LINE.test(l)).join('\n');

export function parseContracts(specText) {
  const out = [];
  for (const raw of String(specText || '').split(/\r?\n/)) {
    if (!LINE_ANY.test(raw)) continue;
    let m = raw.match(LINE_PATH);
    if (m) { out.push({ kind: m[1], path: m[2], re: m[3], line: raw.trim() }); continue; }
    m = raw.match(LINE_LOG);
    if (m && !LOG_ANCHOR.test(m[1])) { out.push({ kind: 'BAD', path: null, re: m[1], line: raw.trim(), why: 'REQUIRES_LOG phải neo: ^ rồi tên dấu mốc (vd ^NOIBO_MERGED X(?:c|F|B)*\\s, ^(?:A_DONE|B_WAIVED)\\s) — không neo/^.*/^\\S* tự khớp dòng STALL của depsd' }); continue; }
    if (m) { out.push({ kind: 'REQUIRES_LOG', path: null, re: m[1], line: raw.trim() }); continue; }
    out.push({ kind: 'BAD', path: null, re: null, line: raw.trim() });
  }
  return out;
}

export function gitReader(repo = REPO, ref = 'noibo') {
  const cache = new Map();
  return (p) => {
    if (cache.has(p)) return cache.get(p);
    let text = null;
    try { text = execFileSync('git', ['-C', repo, 'show', `${ref}:${p}`], { encoding: 'utf8', maxBuffer: 64 << 20, stdio: ['ignore', 'pipe', 'ignore'], windowsHide: true, timeout: 60000 }); } catch { text = null; }
    cache.set(p, text); return text;
  };
}

const label = (c) => (c.kind === 'REQUIRES' ? `${c.path} /${c.re}/` : c.kind === 'REQUIRES_NOT' ? `NOT ${c.path} /${c.re}/` : c.kind === 'REQUIRES_LOG' ? `LOG /${c.re}/` : `BAD "${c.line.slice(0, 120)}"`);

export function checkPreconditions(specText, ctx = {}) {
  const readFile = ctx.readFile || gitReader(ctx.repo || REPO, ctx.ref || 'noibo');
  let log = ctx.log;
  let clean = null;
  const getLog = () => {
    if (clean === null) { if (typeof log !== 'string') { try { log = fs.readFileSync(ctx.logFile || `${PD}/final_gate.log`, 'utf8'); } catch { log = ''; } } clean = logForContracts(log); }
    return clean;
  };
  const results = [];
  for (const c of parseContracts(specText)) {
    let ok = false, why = '';
    if (c.kind === 'BAD') why = c.why || 'dòng hợp đồng sai dạng (REQUIRES[_NOT]: <path> :: <regex> | REQUIRES_LOG: ^<regex>)';
    else {
      let re = null; try { re = new RegExp(c.re, 'm'); } catch (e) { why = `regex lỗi: ${e.message}`; }
      if (re) {
        if (c.kind === 'REQUIRES_LOG') { ok = re.test(getLog()); if (!ok) why = 'nhật ký chưa có dòng khớp'; }
        else {
          const text = readFile(c.path);
          if (c.kind === 'REQUIRES') { ok = text !== null && re.test(text); if (!ok) why = text === null ? 'tệp không có trên ref' : 'không khớp'; }
          else { ok = text === null || !re.test(text); if (!ok) why = 'khớp (bị cấm)'; }
        }
      }
    }
    results.push({ kind: c.kind, path: c.path, re: c.re, ok, why, label: label(c) });
  }
  const miss = results.filter((r) => !r.ok).map((r) => r.label);
  return { ok: miss.length === 0, miss, results };
}

const escRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
// đặc tả của một việc: jobs/<tag>.md (như depsd cũ), không có thì --task-file của tệp việc trong hàng mang --tag <tag>
export function specFor(tag, pd = PD) {
  const own = `${pd}/jobs/${tag}.md`;
  if (fs.existsSync(own)) return own;
  const name = new RegExp(`^\\d+[a-z0-9]*-${escRe(tag)}\\.(?:job|sent|running|hold|job\\.hold)$`), hasTag = new RegExp(`--tag ${escRe(tag)}(?:[\\s)]|$)`, 'm');
  for (const d of QDIRS) {
    let names = []; try { names = fs.readdirSync(`${pd}/${d}`); } catch {}
    for (const f of names.filter((n) => name.test(n)).sort()) {
      let text = ''; try { text = fs.readFileSync(`${pd}/${d}/${f}`, 'utf8'); } catch { continue; }
      if (!hasTag.test(text)) continue;
      const tf = (text.match(/--task-file (\S+?)(?=[\s)]|$)/m) || [])[1];
      if (tf && fs.existsSync(tf)) return tf;
    }
  }
  return null;
}

// ---- CLI ----
if (process.argv[1] && /precheck\.mjs$/.test(process.argv[1].replace(/\\/g, '/'))) {
  const args = process.argv.slice(2), json = args.includes('--json');
  const ri = args.indexOf('--ref'), ref = ri >= 0 ? args[ri + 1] : 'noibo';
  const targets = args.filter((a, i) => !a.startsWith('--') && !(ri >= 0 && i === ri + 1));
  if (!targets.length) { console.error('dùng: node precheck.mjs <tag|spec.md> [...] [--json] [--ref noibo]'); process.exit(2); }
  const readFile = gitReader(REPO, ref); let log; try { log = fs.readFileSync(`${PD}/final_gate.log`, 'utf8'); } catch { log = ''; }
  let bad = false; const all = [];
  for (const t of targets) {
    const f = /\.md$/.test(t) ? t : specFor(t);
    if (!f || !fs.existsSync(f)) { bad = true; all.push({ target: t, spec: null, ok: false, miss: ['không tìm thấy đặc tả'], results: [] }); if (!json) console.log(`## ${t}: không tìm thấy đặc tả`); continue; }
    const r = checkPreconditions(fs.readFileSync(f, 'utf8'), { readFile, log });
    if (!r.ok) bad = true;
    all.push({ target: t, spec: f, ...r });
    if (!json) { console.log(`## ${t} (${f}) ${r.ok ? 'ĐẠT' : `THIẾU ${r.miss.length}`}/${r.results.length}`); for (const x of r.results) console.log(`  ${x.ok ? 'OK  ' : 'MISS'} ${x.label}${x.ok ? '' : `  — ${x.why}`}`); }
  }
  if (json) console.log(JSON.stringify(all, null, 1));
  process.exit(bad ? 1 : 0);
}
