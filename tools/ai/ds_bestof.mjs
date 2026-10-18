// ds_bestof.mjs — Best-of-N sửa lỗi: k fixer DeepSeek chạy SONG SONG, mỗi người trong bản sao repo riêng;
// chấm bằng (1) kiểm thử chấp nhận độc lập (chép vào bản sao LÚC CHẤM rồi gỡ ngay), (2) suite có sẵn,
// (3) test tự viết của fixer, (4) cỡ diff; chọn ứng viên tốt nhất và xuất patch.
// VÒNG 2 — đa dạng hoá bằng ĐỀ: opts.tasks (mỗi ứng viên một đề) hoặc opts.diverse
// (ứng viên lẻ không spec / chẵn có spec); CLI: --task-files a.md,b.md | --diverse (cần --finding + --spec).
// Không phụ thuộc npm; dùng lại ds_lib.mjs và ds_fanout.mjs (không viết lại). Xem SPEC.md.
import fs from 'fs';
import path from 'path';
import {
  runCmd, runCmdLine, tapSummary, diffPatch, sumUsage, writeJson,
  stamp, parseArgs, list, isMain, WORK,
} from './ds_lib.mjs';
import { fanout } from './ds_fanout.mjs';

// ---- đề sửa lỗi chuẩn gửi fixer (finding/spec chèn NGUYÊN VĂN, không thụt lề) ----
export function fixTask({ finding, spec } = {}) {
  const specBlock = spec != null && String(spec).trim()
    ? `=== FIX SPEC FROM THE LEAD (Claude Opus): root cause + approach + contract ===
${String(spec).trim()}
=== END SPEC ===
`
    : '';
  return `You are fixing ONE defect in the "Hải Phòng 3D" repository (current directory; a git repo).
The defect report is quoted verbatim below. Paths mentioned in its evidence that are outside this repository are NOT available to you.
=== FINDING (verbatim) ===
${String(finding ?? '').trim()}
=== END FINDING ===
${specBlock}Do this:
1. Find the ROOT CAUSE in the source (read the code; do not guess).
2. Implement a root-cause fix. Keep the change focused; keep existing behaviour that honest players rely on; keep existing names/reason codes/return shapes unless the spec says otherwise.
3. ADD a regression test (Node built-in test runner) that FAILS on the old code and PASSES after your fix (server code → server/test/<name>.test.js; client/js → tests/net/<name>.test.mjs; tools → tests/ai/<name>.test.mjs).
4. Run your test and the existing tests that cover the code you touched (node --test ...). Do not delete or weaken existing tests.
- WORKING LIMITS: never prefix commands with cd; allowed shell commands are limited (node --test, node --check, git status/diff/add/commit); if a command is denied do NOT retry variants; write the final answer before you run out of turns.
5. Stage and commit: git add -A, then git commit -m "<short message>".
FINAL message: exactly one JSON object, no prose after it:
{"summary":"what you changed","rootCause":"…","filesChanged":["…"],"testFiles":["…"],"testsRun":"commands + pass/fail counts","lessons":["1–3 short lessons"]}
`;
}

// ---- cách ly kiểm thử chấp nhận: fixer KHÔNG được đọc hợp đồng mình bị chấm ----
// Luật cấm Read cho từng tệp nguồn acceptFiles[].src VÀ thư mục chứa nó, ở cả hai dạng đường dẫn tuyệt đối ds_cc dùng
// (//c/... và //C:/...). Claude Code áp luật Read cho cả Grep/Glob. Lỗ còn lại: test DeepSeek tự viết chạy bằng node --test
// vẫn đọc được đĩa → để tệp chấp nhận NGOÀI repo nguồn và ngoài thư mục bản sao.
export function acceptDeny(acceptFiles = []) {
  const rules = new Set();
  for (const f of acceptFiles || []) {
    if (!f?.src) continue;
    const abs = path.resolve(f.src).replace(/\\/g, '/');
    const m = abs.match(/^([A-Za-z]):(\/.*)$/);
    const forms = m ? [`//${m[1].toLowerCase()}${m[2]}`, `//${m[1].toUpperCase()}:${m[2]}`] : [`/${abs}`];
    for (const p of forms) {
      rules.add(`Read(${p})`);
      rules.add(`Read(${p.slice(0, p.lastIndexOf('/'))}/**)`);
    }
  }
  return [...rules];
}

// ---- chấm điểm ----
const tailOf = (r) => (r.code !== 0 ? { tail: String(r.out || '').slice(-1500) } : {});

// chạy danh sách lệnh (mỗi lệnh một chuỗi), gom kết quả TAP
async function runCmds(cmds, cwd, timeoutMs) {
  const res = [];
  for (const cmd of cmds) {
    const r = await runCmdLine(cmd, { cwd, timeoutMs });
    res.push({ cmd, code: r.code, ms: r.ms, timedOut: r.timedOut, ...tapSummary(r.out), ...tailOf(r) });
  }
  return res;
}

// Kiểm thử chấp nhận: chép tệp ẩn vào bản sao → chạy lệnh → LUÔN gỡ đúng tệp/thư mục mình đã tạo.
async function scoreAccept(dir, o, timeoutMs) {
  const cmds = list(o.accept);
  if (!cmds.length) return { acceptOk: null, accept: [] };
  const root = path.resolve(dir);
  const copied = [];     // tệp đã chép (đúng thứ tự)
  const madeDirs = [];   // thư mục đã tạo, từ trên xuống
  const accept = [];
  let acceptOk = true, acceptError;
  try {
    for (const f of o.acceptFiles || []) {
      const dest = path.resolve(root, f.dest);
      if (dest !== root && !dest.startsWith(root + path.sep)) {
        acceptOk = false; acceptError = `dest nằm ngoài thư mục ứng viên: ${f.dest}`; break;
      }
      if (fs.existsSync(dest)) { acceptOk = false; acceptError = `đã tồn tại: ${f.dest}`; break; }
      // ghi nhớ các thư mục còn thiếu (từ trên xuống) để finally chỉ rmdir đúng chúng
      const missing = [];
      let p = path.dirname(dest);
      while (p !== root && !fs.existsSync(p)) {
        missing.unshift(p);
        const up = path.dirname(p);
        if (up === p) break;
        p = up;
      }
      for (const d of missing) { fs.mkdirSync(d); madeDirs.push(d); }
      fs.copyFileSync(f.src, dest);
      copied.push(dest);
    }
    if (acceptOk) accept.push(...(await runCmds(cmds, dir, timeoutMs)));
    if (!accept.every((x) => x.code === 0)) acceptOk = false;
  } catch (e) {
    acceptOk = false; acceptError = String(e?.message || e);
  } finally {
    // chỉ gỡ tệp mình chép và thư mục mình tạo; không đệ quy, không đụng gì khác
    for (const f of copied.reverse()) { try { fs.rmSync(f, { force: true }); } catch { /* bỏ qua */ } }
    for (const d of madeDirs.reverse()) { try { fs.rmdirSync(d); } catch { /* còn tệp lạ thì để nguyên */ } }
  }
  return { acceptOk, accept, ...(acceptError ? { acceptError } : {}) };
}

// Test tự viết của fixer: chỉ các tệp test trong diff còn tồn tại.
async function scoreOwn(dir, o, timeoutMs) {
  if (o.own === false) return { ownOk: null, own: [] };
  const files = (o.diff?.testFiles || [])
    .filter((f) => /\.test\.m?js$/.test(f) && fs.existsSync(path.join(dir, f)));
  const own = [];
  for (const file of files) {
    const args = [];
    const rel = String(file).replace(/\\/g, '/');
    if (rel.startsWith('tests/net/') && fs.existsSync(path.join(dir, 'tests/net/register.mjs'))) {
      args.push('--import', './tests/net/register.mjs');
    }
    args.push('--test', '--test-reporter=tap', '--test-concurrency=1', file);
    const r = await runCmd('node', args, { cwd: dir, timeoutMs });
    own.push({ file, code: r.code, ms: r.ms, timedOut: r.timedOut, ...tapSummary(r.out), ...tailOf(r) });
  }
  return { ownOk: own.length > 0 && own.every((x) => x.code === 0), own };
}

export async function scoreCandidate(dir, o = {}) {
  const timeoutMs = o.timeoutMs;
  const acc = await scoreAccept(dir, o, timeoutMs);
  const suiteCmds = list(o.suite);
  let suiteOk = null, suite = [];
  if (suiteCmds.length) {
    suite = await runCmds(suiteCmds, dir, timeoutMs);
    suiteOk = suite.every((x) => x.code === 0);
  }
  const { ownOk, own } = await scoreOwn(dir, o, timeoutMs);
  return { ...acc, suiteOk, suite, ownOk, own, diff: o.diff };
}

// ---- xếp hạng: không đổi gì cuối; acceptOk=false sau; tầng suite/own; ít dòng; thứ tự gốc ----
export function rankCandidates(cands) {
  const key = (c, i) => {
    const s = c?.score || {};
    const changed = (s.diff?.files?.length || 0) > 0;
    const acceptFail = s.acceptOk === false;
    const tier = s.suiteOk !== false && s.ownOk ? 0 : s.suiteOk !== false ? 1 : s.ownOk ? 2 : 3;
    const lines = s.diff?.nonTestLines ?? 1e9;
    return [changed ? 0 : 1, acceptFail ? 1 : 0, tier, lines, i];
  };
  return cands
    .map((c, i) => ({ c, k: key(c, i) }))
    .sort((a, b) => {
      for (let j = 0; j < a.k.length; j++) { const d = a.k[j] - b.k[j]; if (d) return d; }
      return 0;
    })
    .map((x) => x.c);
}

// ---- Best-of-N ----
export async function bestOf(opts = {}) {
  if (!opts.src) throw new Error('bestOf: thiếu src');
  const t0 = Date.now();
  const startedAt = new Date().toISOString();
  const workRoot = opts.workRoot ?? (WORK + '/bestof/' + stamp());

  // đề + biến thể (VÒNG 2): tasks > diverse > task > taskFile > finding(+spec)
  let tasks, variants, k;
  if (opts.tasks != null) {
    if (!Array.isArray(opts.tasks) || opts.tasks.length === 0) throw new Error('bestOf: tasks phải là mảng không rỗng');
    tasks = opts.tasks.map((x, i) => {
      if (typeof x === 'string') return x;
      if (x && typeof x === 'object' && x.finding != null) return fixTask({ finding: x.finding, spec: x.spec });
      throw new Error(`bestOf: tasks[${i}] phải là chuỗi hoặc { finding, spec? }`);
    });
    k = tasks.length;
    variants = tasks.map((_, i) => `tasks[${i}]`);
  } else if (opts.diverse === true) {
    if (opts.finding == null || opts.spec == null) throw new Error('bestOf: diverse cần cả finding và spec');
    k = Math.max(1, Math.floor(Number(opts.k ?? 2)) || 2);
    tasks = Array.from({ length: k }, (_, i) => (i % 2 === 0
      ? fixTask({ finding: opts.finding })
      : fixTask({ finding: opts.finding, spec: opts.spec })));
    variants = Array.from({ length: k }, (_, i) => (i % 2 === 0 ? 'nospec' : 'spec'));
  } else {
    let task = opts.task;
    if (task == null && opts.taskFile != null) task = fs.readFileSync(opts.taskFile, 'utf8');
    if (task == null) {
      if (opts.finding == null) throw new Error('bestOf: cần task, taskFile hoặc finding');
      task = fixTask({ finding: opts.finding, spec: opts.spec });
    }
    k = Math.max(1, Math.floor(Number(opts.k ?? 3)) || 3);
    tasks = Array.from({ length: k }, () => task);
    variants = Array.from({ length: k }, () => 'same');
  }

  const jobs = Array.from({ length: k }, (_, i) => ({
    id: 'c' + (i + 1),
    profile: 'edit',
    src: opts.src,
    ref: opts.ref ?? 'HEAD',
    mode: opts.mode ?? 'worktree',   // chỉ tệp đã commit: bản sao không có .env / server/data (ds_lib.prepWorkdir)
    copyPaths: opts.copyPaths,
    exclude: opts.exclude,
    task: tasks[i],
    jsonKey: 'summary',
    maxTurns: opts.maxTurns ?? 120,
  }));

  const fo = await fanout(jobs, {
    concurrency: opts.concurrency ?? k,
    workRoot,
    deny: [...list(opts.deny), ...acceptDeny(opts.acceptFiles)],
    dsCc: opts.dsCc,
    timeoutMin: opts.timeoutMin ?? 45,
  });
  const dsWallMs = fo.wallMs;

  // Chấm TUẦN TỰ từng ứng viên có thư mục.
  const tScore = Date.now();
  const scored = [];
  for (const job of fo.jobs) {
    let score;
    if (job.cwd && fs.existsSync(job.cwd)) {
      score = await scoreCandidate(job.cwd, {
        accept: opts.accept,
        acceptFiles: opts.acceptFiles,
        suite: opts.suite,
        own: opts.own ?? true,
        diff: job.diff,
        timeoutMs: (opts.scoreTimeoutMin ?? 15) * 60_000,
      });
    } else {
      score = { acceptOk: false, suiteOk: false, ownOk: false, diff: { files: [], nonTestLines: 0 } };
    }
    scored.push({ id: job.id, score });
  }
  const scoreMs = Date.now() - tScore;

  const ranking = rankCandidates(scored).map((c) => c.id);
  const byId = new Map(scored.map((c) => [c.id, c]));
  const first = ranking.length ? byId.get(ranking[0]) : null;
  const fs0 = first?.score || {};
  const changed = (fs0.diff?.files?.length || 0) > 0;
  const selected = first && changed && fs0.acceptOk !== false && fs0.suiteOk !== false ? first.id : null;

  // patch của ứng viên được chọn (nếu có)
  let patch = null;
  const selJob = selected ? fo.jobs.find((j) => j.id === selected) : null;
  if (selJob?.base && selJob.cwd) {
    patch = path.join(workRoot, 'selected.patch');
    fs.mkdirSync(workRoot, { recursive: true });
    fs.writeFileSync(patch, diffPatch(selJob.cwd, selJob.base));
  }

  const candidates = fo.jobs.map((job, i) => ({
    id: job.id,
    variant: variants[i],
    dir: job.cwd,
    base: job.base,
    ok: job.ok,
    turns: job.turns,
    wallMs: job.wallMs,
    usd: job.usd,
    permissionDenials: job.permissionDenials,
    report: job.json ?? null,
    lessons: job.lessons || [],
    ...(job.error ? { error: job.error } : {}),
    score: byId.get(job.id).score,
  }));

  const summary = {
    runId: path.basename(path.resolve(workRoot)),
    workRoot,
    src: opts.src,
    k,
    startedAt,
    wallMs: Date.now() - t0,
    dsWallMs,
    scoreMs,
    usage: sumUsage(fo.jobs),
    usd: fo.usd ?? 0,
    selected,
    bestEffort: ranking[0] ?? null,
    ranking,
    patch,
    candidates,
  };
  writeJson(path.join(workRoot, 'bestof.json'), summary);
  return summary;
}

// ---- CLI: stdout ĐÚNG MỘT dòng JSON; thoát 0 có selected, 1 không, 2 sai tham số ----
if (isMain(import.meta.url)) {
  const args = parseArgs();
  const bad = (m) => { console.error(m); process.exit(2); };
  const str = (v) => (typeof v === 'string' ? v : undefined);
  const num = (v, name) => {
    if (v === undefined || v === false) return undefined;
    const x = Number(v);
    if (!Number.isFinite(x)) bad(`--${name} phải là số: ${v}`);
    return x;
  };
  const csv = (v) => list(v).flatMap((s) => String(s).split(',')).map((s) => s.trim()).filter(Boolean);

  const src = str(args.src);
  if (!src) bad('thiếu --src <repo>');
  const taskFile = str(args['task-file']);
  const taskFiles = csv(args['task-files']);        // danh sách tệp đề (VÒNG 2), tương đối theo cwd
  const findingFile = str(args.finding);
  const specFile = str(args.spec);
  const diverse = !!args.diverse;
  if (!taskFile && !findingFile && !taskFiles.length) bad('cần --task-file, --finding hoặc --task-files');
  if (diverse && !taskFiles.length && (!findingFile || !specFile)) bad('--diverse cần --finding và --spec');

  let finding, spec, tasks;
  try {
    if (findingFile) finding = fs.readFileSync(findingFile, 'utf8');
    if (specFile) spec = fs.readFileSync(specFile, 'utf8');
    if (taskFiles.length) tasks = taskFiles.map((p) => fs.readFileSync(path.resolve(p), 'utf8'));
  } catch (e) { bad(`không đọc được tệp đề: ${e.message}`); }

  // tách ở dấu '=' CUỐI CÙNG (đường dẫn Windows có ':')
  const acceptFiles = list(args['accept-file']).map((s) => {
    const i = String(s).lastIndexOf('=');
    if (i < 0) bad(`--accept-file phải là <src>=<dest>: ${s}`);
    return { src: String(s).slice(0, i), dest: String(s).slice(i + 1) };
  });

  let summary;
  try {
    summary = await bestOf({
      src,
      ...(taskFiles.length ? { tasks } : {}),
      diverse,
      taskFile,
      finding,
      spec,
      k: num(args.k, 'k'),
      accept: list(args.accept),
      acceptFiles,
      suite: list(args.suite),
      own: !args['no-own'],
      mode: str(args.mode) ?? 'worktree',
      ref: str(args.ref) ?? 'HEAD',
      copyPaths: csv(args['copy-paths']),
      exclude: csv(args.exclude),
      concurrency: num(args.concurrency, 'concurrency'),
      maxTurns: num(args['max-turns'], 'max-turns'),
      timeoutMin: num(args['timeout-min'], 'timeout-min'),
      scoreTimeoutMin: num(args['score-timeout-min'], 'score-timeout-min'),
      deny: args.deny,
      workRoot: str(args['work-root']),
    });
  } catch (e) { bad(String(e?.message || e)); }

  const line = {
    ok: summary.selected !== null,
    selected: summary.selected,
    bestEffort: summary.bestEffort,
    ranking: summary.ranking,
    acceptOk: Object.fromEntries(summary.candidates.map((c) => [c.id, c.score.acceptOk])),
    usd: summary.usd,
    wallS: +(summary.wallMs / 1000).toFixed(1),
    out: path.join(summary.workRoot, 'bestof.json'),
    patch: summary.patch,
  };
  console.log(JSON.stringify(line));
  process.exitCode = line.ok ? 0 : 1;
}
