#!/usr/bin/env node
// tools/ci/test_select_replay.mjs — chạy lại bộ chọn test (tools/ci/test_select.mjs) trên N lần gộp gần nhất của một nhánh,
// đo số test bị chọn / FULL / thời gian dựng đồ thị và KHẲNG ĐỊNH độ phủ (recall):
//   (1) mọi tệp test do lần gộp sửa/thêm đều được chọn;
//   (2) mọi test import TRỰC TIẾP (import/export-from/import()/require) một module js/ bị đổi đều được chọn
//       — kiểm bằng bộ dò regex độc lập, không dùng đồ thị của bộ chọn.
// Thêm (chỉ báo, không khẳng định): test có nhắc nguyên văn đường dẫn tệp bị đổi mà không được chọn.
// Không chạy test nào. Worktree tách rời, sparse (bỏ audit/), chỉ đọc; xoá ở cuối trừ khi --keep-wt.
//   node tools/ci/test_select_replay.mjs --repo C:/Users/Admin/hp-world --branch noibo --n 30 \
//        --wt C:/Users/Admin/hp-world-work/ci/wt-select --out C:/Users/Admin/hp-world-work/ci/select/REPLAY.md
// Thêm (chỉ báo): ở lần gộp mới nhất, mọi chuỗi literal trong tệp mã khớp ĐÚNG MỘT tệp có thật theo hậu tố đường dẫn
// mà tệp đó không có cạnh tới — dấu hiệu bộ chọn bỏ sót cách dựng đường dẫn. Chỉ chạy phần này:
//   node tools/ci/test_select_replay.mjs --literal-dir <cây đã checkout>
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { buildGraph, scanLiterals } from './test_select.mjs';

const args = Object.fromEntries(process.argv.slice(2).reduce((a, x, i, arr) => (x.startsWith('--') ? [...a, [x.slice(2), arr[i + 1] && !arr[i + 1].startsWith('--') ? arr[i + 1] : true]] : a), []));
// --selector <tệp>: replay một bản bộ chọn khác (vd. bản cũ để so số test bị chọn)
const SELECTOR = args.selector ? path.resolve(args.selector) : fileURLToPath(new URL('./test_select.mjs', import.meta.url));

/** Literal khớp đúng 1 tệp theo hậu tố nhưng không có cạnh. Trả [{file, lit, target, kind: 'path'|'name'}]. */
export async function literalMisses(root) {
  const g = await buildGraph(root, { cache: false });
  const real = g.ctx.sorted.filter((f) => !/^audit\//.test(f));
  const idx = new Map(); // hậu tố → tệp duy nhất | '' (nhiều tệp)
  for (const f of real) for (let s = f; ;) { const p = idx.get(s); idx.set(s, p === undefined || p === f ? f : ''); const k = s.indexOf('/'); if (k < 0) break; s = s.slice(k + 1); }
  const out = [];
  const code = real.filter((f) => /\.(?:mjs|cjs|js)$/.test(f) && !/^(?:assets|lib)\/|(?:^|\/)node_modules\//.test(f));
  for (const f of code) {
    let src;
    try { src = fs.readFileSync(path.join(root, f), 'utf8'); } catch { continue; }
    if (g.any.has(f)) continue; // tệp quét cả repo: mọi tệp đã là phụ thuộc
    const targets = new Set((g.edges.get(f) || []).map((e) => e.t));
    const seen = new Set();
    for (const L of scanLiterals(src)) {
      let v = L.v;
      if (v.includes('\0') || v.length < 4 || v.length > 200 || /[\s:*<>|"'`$]/.test(v)) continue;
      v = v.replace(/[?#].*$/, '').replace(/^(?:\.{1,2}\/)+/, '').replace(/^\/+/, '').replace(/\/+$/, '');
      if (!v || seen.has(v) || !(v.includes('/') || /\.[A-Za-z0-9]{1,8}$/.test(v))) continue;
      seen.add(v);
      const t = idx.get(v);
      if (!t || t === f || targets.has(t)) continue;
      out.push({ file: f, lit: L.v, target: t, kind: v.includes('/') ? 'path' : 'name' });
    }
  }
  return out;
}

if (args['literal-dir']) {
  const ms = await literalMisses(path.resolve(args['literal-dir']));
  for (const m of ms) console.log(`${m.kind}\t${m.file}\t${JSON.stringify(m.lit)}\t→ ${m.target}`);
  console.log(`LITERAL_MISSES ${ms.length} (path ${ms.filter((m) => m.kind === 'path').length}, name ${ms.filter((m) => m.kind === 'name').length})`);
  process.exit(0);
}
const REPO = path.resolve(args.repo || process.cwd());
const BRANCH = args.branch || 'noibo';
const N = Number(args.n || 30);
const WT = path.resolve(args.wt || path.join(os.tmpdir(), 'test_select_wt'));
const OUT = args.out ? path.resolve(args.out) : null;

const env = { ...process.env, MSYS_NO_PATHCONV: '1' };
function git(cwd, a, opt = {}) {
  const r = spawnSync('git', ['-c', 'core.quotepath=false', ...a], { cwd, encoding: 'utf8', maxBuffer: 1 << 28, env, timeout: opt.timeout || 600000, windowsHide: true });
  if (r.status !== 0 && !opt.allowFail) throw new Error(`git ${a.join(' ')} → ${r.status}: ${r.stderr}`);
  return r.stdout ?? '';
}
function ensureWorktree(at) {
  if (fs.existsSync(path.join(WT, '.git'))) return false;
  git(REPO, ['worktree', 'add', '--no-checkout', '--detach', WT, at]);
  git(WT, ['sparse-checkout', 'set', '--no-cone', '/*', '!/audit/']);
  git(WT, ['checkout', '--detach', '-q', at]);
  return true;
}
const isTest = (p) => /\.test\.(?:mjs|cjs|js)$/.test(p) && (p.startsWith('tests/') || p.startsWith('server/test/'));

// Bộ dò độc lập: import trực tiếp của một tệp test (không dùng lexer của bộ chọn).
const IMPORT_RE = /(?:\bfrom\s*|\bimport\s*\(\s*|\bimport\s+|\brequire\s*\(\s*)(['"`])([^'"`\n$]+)\1/g;
function directImports(file, src) {
  const dir = path.posix.dirname(file);
  const out = new Set();
  for (const m of src.matchAll(IMPORT_RE)) {
    let s = m[2].replace(/[?#].*$/, '');
    if (s === 'three') s = '/lib/three.module.js';
    else if (s.startsWith('three/addons/')) s = '/lib/jsm/' + s.slice(13);
    if (!s.startsWith('.') && !s.startsWith('/')) continue;
    const r = s.startsWith('/') ? path.posix.normalize(s.slice(1)) : path.posix.normalize(path.posix.join(dir, s));
    out.add(r);
  }
  return out;
}

function runSelector(cwd, listFile, noCache) {
  const t0 = Date.now();
  const a = [SELECTOR, '--files-from', listFile, '--json'];
  if (noCache) a.push('--no-cache');
  const r = spawnSync(process.execPath, a, { cwd, encoding: 'utf8', maxBuffer: 1 << 28, timeout: 120000, windowsHide: true });
  if (r.status !== 0) throw new Error(`selector lỗi (${r.status}): ${r.stderr}`);
  return { j: JSON.parse(r.stdout), wall: Date.now() - t0 };
}

const merges = git(REPO, ['log', '--first-parent', '--merges', `-${N}`, '--format=%H%x09%s', BRANCH]).trim().split('\n').map((l) => { const [sha, ...s] = l.split('\t'); return { sha, subj: s.join('\t') }; });
const created = ensureWorktree(merges[0].sha);
const tmpList = path.join(os.tmpdir(), `test_select_replay_${process.pid}.txt`);
const rows = [];
let recallFail = 0;
let lit = [];
try {
  for (const m of merges.slice().reverse()) {
    git(WT, ['checkout', '--detach', '-q', '--force', m.sha]);
    const changed = git(REPO, ['diff', '--name-only', '--no-renames', `${m.sha}^1`, m.sha]).split('\n').filter(Boolean);
    fs.writeFileSync(tmpList, changed.join('\n'));
    const cold = runSelector(WT, tmpList, true);
    const warm = runSelector(WT, tmpList, false);
    const j = warm.j;
    const sel = new Set(j.selected.map((s) => s.file));
    const coldSel = new Set(cold.j.selected.map((s) => s.file));
    const cacheSame = coldSel.size === sel.size && [...sel].every((f) => coldSel.has(f));
    const exists = (p) => fs.existsSync(path.join(WT, p));
    const problems = [];
    // (1) test bị đổi
    for (const c of changed) if (isTest(c) && exists(c) && !sel.has(c)) problems.push(`test đổi không được chọn: ${c}`);
    // (2) import trực tiếp module js/ bị đổi
    const changedJs = new Set(changed.filter((c) => /^js\/.*\.(?:m|c)?js$/.test(c)));
    const allTests = git(WT, ['ls-files']).split('\n').filter((p) => isTest(p) && exists(p));
    let directPairs = 0;
    const mention = [];
    const changedOther = changed.filter((c) => !isTest(c) && !/\.md$/.test(c) && c.includes('/'));
    for (const t of allTests) {
      let src;
      try { src = fs.readFileSync(path.join(WT, t), 'utf8'); } catch { continue; }
      if (changedJs.size) for (const d of directImports(t, src)) if (changedJs.has(d)) { directPairs++; if (!sel.has(t)) problems.push(`import trực tiếp ${d} nhưng không được chọn: ${t}`); }
      if (!j.full && !sel.has(t)) for (const c of changedOther) if (src.includes(c)) { mention.push(`${t} nhắc ${c}`); break; }
    }
    if (!cacheSame) problems.push('kết quả có cache ≠ không cache');
    recallFail += problems.length;
    rows.push({ sha: m.sha.slice(0, 8), subj: m.subj, changed: changed.length, changedTests: changed.filter(isTest).length, selected: j.full ? j.total : j.selected.length, before: j.selectedBeforeFull, total: j.total, full: j.full, coldMs: cold.j.graphMs, warmMs: j.graphMs, coldWall: cold.wall, directPairs, problems, mention });
    console.log(`${m.sha.slice(0, 8)} changed=${changed.length} selected=${j.full ? 'FULL' : j.selected.length}/${j.total} before=${j.selectedBeforeFull} graph=${cold.j.graphMs}/${j.graphMs}ms direct=${directPairs} problems=${problems.length} mention=${mention.length}${j.full ? ' full=' + j.full : ''}`);
    for (const p of problems) console.log('   ✗ ' + p);
  }
  lit = await literalMisses(WT); // cây đang ở lần gộp mới nhất
  console.log(`LITERAL_MISSES ${lit.length} (path ${lit.filter((m) => m.kind === 'path').length}, name ${lit.filter((m) => m.kind === 'name').length})`);
} finally {
  try { fs.rmSync(tmpList, { force: true }); } catch { /* bỏ */ }
  if (!args['keep-wt']) {
    git(REPO, ['worktree', 'remove', '--force', WT], { allowFail: true, timeout: 600000 });
    git(REPO, ['worktree', 'prune'], { allowFail: true });
  }
}

const avg = (a) => a.reduce((x, y) => x + y, 0) / Math.max(1, a.length);
const nFull = rows.filter((r) => r.full).length;
const share = avg(rows.map((r) => r.selected / r.total));
const shareNonFull = avg(rows.filter((r) => !r.full).map((r) => r.selected / r.total));
const maxCold = Math.max(...rows.map((r) => r.coldMs));
const maxWarm = Math.max(...rows.map((r) => r.warmMs));
const summary = { merges: rows.length, avgSelected: Math.round(avg(rows.map((r) => r.selected))), avgTotal: Math.round(avg(rows.map((r) => r.total))), avgShare: share, avgShareNonFull: shareNonFull, fullRuns: nFull, fullShare: nFull / rows.length, maxColdMs: maxCold, maxWarmMs: maxWarm, avgColdMs: Math.round(avg(rows.map((r) => r.coldMs))), recallFail, mentionMiss: rows.reduce((a, r) => a + r.mention.length, 0) };
console.log('REPLAY_SUMMARY ' + JSON.stringify(summary));
if (OUT) {
  const pct = (x) => (100 * x).toFixed(1) + ' %';
  const esc = (s) => String(s).replace(/\|/g, '\\|');
  let md = `# Replay bộ chọn test — ${rows.length} lần gộp first-parent gần nhất của \`${BRANCH}\`\n\n`;
  md += `Sinh bởi \`node tools/ci/test_select_replay.mjs\` lúc ${new Date().toISOString()} (không chạy test; worktree tách rời, sparse bỏ \`audit/\`).\n`;
  md += `Mỗi lần gộp M: \`--files\` = \`git diff --name-only M^1 M\`, chạy bộ chọn trong worktree ở M, 2 lần (không cache = lạnh; có cache = ấm) — kết quả 2 lần phải trùng.\n\n`;
  md += `## Tóm tắt\n\n| chỉ số | giá trị |\n|---|---|\n`;
  md += `| số lần gộp | ${rows.length} |\n| test bị chọn trung bình | ${summary.avgSelected} / ${summary.avgTotal} (${pct(share)}; FULL tính là toàn bộ) |\n`;
  md += `| — chỉ tính lần không FULL | ${pct(shareNonFull)} |\n| lần chạy FULL | ${nFull}/${rows.length} (${pct(summary.fullShare)}) |\n`;
  md += `| dựng đồ thị lạnh (không cache): TB / max | ${summary.avgColdMs} ms / ${maxCold} ms |\n| dựng đồ thị ấm (cache): max | ${maxWarm} ms |\n`;
  md += `| khẳng định recall (test đổi + import trực tiếp js/ đổi + cache=không cache) | ${recallFail === 0 ? 'ĐẠT (0 vi phạm)' : `TRƯỢT: ${recallFail} vi phạm`} |\n`;
  md += `| test nhắc nguyên văn đường dẫn tệp đổi mà không được chọn (chỉ báo) | ${summary.mentionMiss} |\n`;
  md += `| literal khớp đúng 1 tệp theo hậu tố mà không có cạnh (chỉ báo; có '/' / chỉ tên) | ${lit.filter((m) => m.kind === 'path').length} / ${lit.filter((m) => m.kind === 'name').length} |\n\n`;
  md += `## Từng lần gộp (cũ → mới)\n\n| gộp | việc | tệp đổi (test) | chọn / tổng | FULL? lý do | đồ thị lạnh / ấm | import trực tiếp js/ đổi | recall |\n|---|---|---|---|---|---|---|---|\n`;
  for (const r of rows) {
    const tag = (r.subj.match(/merge\(([^)]+)\)/) || [])[1] || r.subj.slice(0, 30);
    md += `| \`${r.sha}\` | ${esc(tag)} | ${r.changed} (${r.changedTests}) | ${r.full ? `FULL ${r.total}` : `${r.selected} / ${r.total}`} | ${r.full ? esc(r.full) : `không (trước ngưỡng: ${r.before})`} | ${r.coldMs} / ${r.warmMs} ms | ${r.directPairs} | ${r.problems.length ? '✗ ' + r.problems.length : 'đạt'} |\n`;
  }
  const probs = rows.flatMap((r) => r.problems.map((p) => `- \`${r.sha}\` ${p}`));
  if (probs.length) md += `\n## Vi phạm recall\n\n${probs.join('\n')}\n`;
  const ment = rows.flatMap((r) => r.mention.map((p) => `- \`${r.sha}\` ${p}`));
  if (ment.length) md += `\n## Test nhắc đường dẫn tệp đổi nhưng không được chọn (chỉ báo — thường là chú thích/nhãn, hoặc đọc qua thư mục)\n\n${ment.slice(0, 80).join('\n')}${ment.length > 80 ? `\n- … thêm ${ment.length - 80}` : ''}\n`;
  const litPath = lit.filter((m) => m.kind === 'path'), litName = lit.filter((m) => m.kind === 'name');
  const litRow = (m) => `- \`${m.file}\` ${esc(JSON.stringify(m.lit))} → \`${m.target}\``;
  md += `\n## Literal khớp đúng 1 tệp theo hậu tố nhưng không có cạnh (chỉ báo, cây \`${rows.at(-1)?.sha}\`)\n\n`;
  md += `Mọi chuỗi literal trong tệp mã (trừ \`assets/\`, \`lib/\`, tệp quét cả repo) mà bỏ \`./\`, \`../\`, \`/\` đầu thì là hậu tố đường dẫn của đúng một tệp có thật, nhưng tệp không có cạnh tới tệp đó: **${lit.length}** (có '/': ${litPath.length}; chỉ tên tệp: ${litName.length}).\n\n`;
  md += `### Có '/' (${litPath.length})\n\n${litPath.map(litRow).join('\n') || '- (không có)'}\n\n`;
  md += `### Chỉ tên tệp (${litName.length}; 40 đầu trong \`tests/\`, \`server/\`, \`js/\`)\n\n${litName.filter((m) => /^(?:tests|server|js)\//.test(m.file)).slice(0, 40).map(litRow).join('\n') || '- (không có)'}\n`;
  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  fs.writeFileSync(OUT, md + (args.append ? fs.readFileSync(args.append, 'utf8') : ''));
  console.log('Đã ghi ' + OUT);
}
process.exitCode = recallFail ? 1 : 0;
