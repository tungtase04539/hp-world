// ds_fanout.mjs — chạy N việc DeepSeek SONG SONG có trần, mỗi việc edit trong BẢN SAO riêng, gom kết quả thành MỘT JSON.
// Là nền cho ds_panel.mjs / ds_bestof.mjs. Không phụ thuộc npm; dùng lại toàn bộ tiện ích từ ds_lib.mjs (không viết lại).
//
// API:  fanout(jobs, opts) → summary (đồng thời ghi <workRoot>/fanout.json)
//   jobs: [{ id, profile, task | taskFile, cwd?, src?, mode?, ref?, copyPaths?, exclude?, dedicated?,
//            maxTurns?, timeoutMin?, deny?, jsonKey?, tag?, model? }]
//   opts: { concurrency = 6, workRoot = WORK + '/fanout/' + stamp(), deny, dsCc, keepLessons = false,
//           maxTurns = 60, timeoutMin = 45, jsonKey, model }
//
// CLI:
//   node tools/ai/ds_fanout.mjs --jobs <jobs.json> [--concurrency 6] [--work-root <dir>] [--deny "a;b"]
//        [--json-key summary] [--max-turns 60] [--timeout-min 45] [--keep-lessons]
//   jobs.json = mảng việc, hoặc { defaults: {...}, jobs: [...] } (mỗi việc = {...defaults, ...job}).
//   taskFile/src/cwd tương đối tính từ thư mục chứa jobs.json.
//   stdout: ĐÚNG MỘT dòng JSON { ok, n, okCount, parsedCount, usd, wallS, out }; log (nếu có) ra stderr.
//   Mã thoát: 0 mọi việc ok, 1 có việc hỏng, 2 sai tham số/đầu vào.
import path from 'path';
import {
  runDsCc, pool, prepWorkdir, headSha, diffStat, extractJson, sumUsage,
  writeJson, readJson, stamp, slug, parseArgs, list, isMain, WORK,
} from './ds_lib.mjs';

const PROFILES = new Set(['read', 'research', 'test', 'edit']);

// Kiểm tra đầu vào NGAY, trước khi chạy việc nào (lỗi ném ra cho cả lô).
function validate(jobs, opts) {
  if (!Array.isArray(jobs)) throw new Error('jobs phải là mảng');
  const ids = new Set();
  for (const [i, j] of jobs.entries()) {
    if (!j || typeof j !== 'object') throw new Error(`việc #${i} không phải object`);
    if (!j.id) throw new Error(`việc #${i} thiếu id`);
    if (ids.has(j.id)) throw new Error(`id trùng: ${j.id}`);
    ids.add(j.id);
    if (!PROFILES.has(j.profile)) throw new Error(`profile lạ: ${j.profile} (chỉ read|research|test|edit)`);
    if (j.task == null && j.taskFile == null) throw new Error(`việc ${j.id} thiếu task hoặc taskFile`);
    if (j.model != null && j.model !== 'flash') throw new Error(`chỉ dùng model flash (DeepSeek-V4.1-Flash): ${j.id}`);
  }
  if (opts.model != null && opts.model !== 'flash') throw new Error('chỉ dùng model flash (DeepSeek-V4.1-Flash)');
  // Hai việc edit sửa CÙNG thư mục thật (không có bản sao src) → từ chối cả lô.
  const seen = new Map();
  for (const j of jobs) {
    if (j.profile !== 'edit' || j.src || j.cwd == null) continue;
    const k = path.resolve(j.cwd).toLowerCase();
    if (seen.has(k)) throw new Error(`hai việc edit dùng chung cwd: ${seen.get(k)} và ${j.id}`);
    seen.set(k, j.id);
  }
}

// MỘT việc: chuẩn bị thư mục → chạy ds_cc → gom kết quả. Mọi lỗi chỉ ảnh hưởng việc này.
async function runOne(job, ctx) {
  const { workRoot, maxTurns, timeoutMin, opts } = ctx;
  try {
    // 1) thư mục làm việc: bản sao riêng nếu có src, ngược lại dùng cwd (edit phải dedicated).
    let dir;
    if (job.src) {
      dir = prepWorkdir({
        src: job.src,
        dest: path.join(workRoot, slug(job.id)),
        mode: job.mode || 'worktree',   // worktree = chỉ tệp đã commit (không .env/server/data); xem ds_lib.prepWorkdir
        ref: job.ref,
        copyPaths: job.copyPaths,
        exclude: job.exclude,
      });
    } else {
      if (job.profile === 'edit' && !job.dedicated) {
        return { id: job.id, ok: false, error: 'edit cần src (bản sao riêng) hoặc dedicated:true' };
      }
      if (!job.cwd) return { id: job.id, ok: false, error: `việc ${job.id} thiếu cwd (không có src)` };
      dir = job.cwd;
    }

    // 2) mốc git TRƯỚC khi DeepSeek sửa (không phải repo git thì bỏ qua).
    let base;
    try { base = headSha(dir); } catch { /* không phải repo git */ }

    // 3) chạy DeepSeek (flash); taskFile có sẵn thì KHÔNG ghi đè.
    const deny = [...list(opts.deny), ...list(job.deny)]
      .flatMap((s) => String(s).split(';'))
      .map((s) => s.trim())
      .filter(Boolean);
    const r = await runDsCc({
      cwd: dir,
      profile: job.profile,
      ...(job.taskFile
        ? { taskFile: job.taskFile }
        : { task: job.task, taskFile: path.join(workRoot, slug(job.id) + '.task.md') }),
      out: path.join(workRoot, slug(job.id) + '.ds.json'),
      tag: job.tag || job.id,
      maxTurns: job.maxTurns ?? maxTurns,
      timeoutMs: (job.timeoutMin ?? timeoutMin) * 60_000,
      deny,
      noLessons: !opts.keepLessons,
      dsCc: opts.dsCc,
    });

    // 4) gom kết quả việc.
    const text = r.text || '';
    const json = extractJson(text, job.jsonKey ?? opts.jsonKey);
    const parsed = !!json;
    const res = {
      id: job.id,
      profile: job.profile,
      cwd: dir,
      ...(base ? { base } : {}),
      ok: !!r.ok,
      timedOut: !!r.timedOut,
      wallMs: r.wallMs,
      turns: r.turns,
      usage: r.usage,
      usd: r.usd,
      permissionDenials: r.permissionDenials,
      out: r.out,
      json,
      parsed,
      lessons: Array.isArray(json?.lessons) ? json.lessons : [],
      ...(parsed ? {} : { textTail: text.slice(-2000) }),
    };
    if (job.profile === 'edit' && base) res.diff = diffStat(dir, base);
    return res;
  } catch (e) {
    return { id: job.id, ok: false, error: String(e?.message || e) };
  }
}

export async function fanout(jobs, opts = {}) {
  validate(jobs, opts);
  const workRoot = opts.workRoot ?? (WORK + '/fanout/' + stamp());
  const maxTurns = opts.maxTurns ?? 60;
  const timeoutMin = opts.timeoutMin ?? 45;
  const n = jobs.length;
  const req = opts.concurrency ?? 6;
  const concurrency = Math.max(1, Math.min(Number.isFinite(+req) ? +req : 6, n));
  const startedAt = new Date().toISOString();
  const t0 = Date.now();

  // Kết quả luôn đúng thứ tự đầu vào (pool giữ thứ tự).
  const results = await pool(jobs, concurrency, (job) => runOne(job, { workRoot, maxTurns, timeoutMin, opts }));

  const summary = {
    runId: path.basename(workRoot),
    workRoot,
    startedAt,
    wallMs: Date.now() - t0,
    concurrency,
    n,
    okCount: results.filter((j) => j.ok).length,
    parsedCount: results.filter((j) => j.parsed).length,
    usage: sumUsage(results),
    usd: +results.reduce((s, j) => s + (j.usd || 0), 0).toFixed(5),
    jobs: results,
  };
  writeJson(path.join(workRoot, 'fanout.json'), summary);
  return summary;
}

// ---- CLI ----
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

  const jobsArg = str(args.jobs);
  if (!jobsArg) bad('thiếu --jobs <jobs.json>');
  let raw, baseDir;
  try {
    const p = path.resolve(jobsArg);
    baseDir = path.dirname(p);
    raw = readJson(p);
  } catch (e) { bad(`không đọc được ${jobsArg}: ${e.message}`); }

  let jobsIn;
  if (Array.isArray(raw)) jobsIn = raw;
  else if (raw && Array.isArray(raw.jobs)) jobsIn = raw.jobs.map((j) => ({ ...(raw.defaults || {}), ...j }));
  else bad('jobs.json phải là mảng việc hoặc { defaults, jobs }');

  // Đường dẫn tương đối tính từ thư mục chứa jobs.json.
  for (const j of jobsIn) {
    for (const k of ['taskFile', 'src', 'cwd']) {
      if (typeof j[k] === 'string' && j[k] && !path.isAbsolute(j[k])) j[k] = path.resolve(baseDir, j[k]);
    }
  }

  const cliOpts = {
    concurrency: num(args.concurrency, 'concurrency'),
    workRoot: str(args['work-root']),
    deny: args.deny,
    jsonKey: str(args['json-key']),
    keepLessons: !!args['keep-lessons'],
    maxTurns: num(args['max-turns'], 'max-turns'),
    timeoutMin: num(args['timeout-min'], 'timeout-min'),
  };

  let summary;
  try { summary = await fanout(jobsIn, cliOpts); }
  catch (e) { bad(String(e?.message || e)); }

  const line = {
    ok: summary.okCount === summary.n,
    n: summary.n,
    okCount: summary.okCount,
    parsedCount: summary.parsedCount,
    usd: summary.usd,
    wallS: +(summary.wallMs / 1000).toFixed(1),
    out: path.join(summary.workRoot, 'fanout.json'),
  };
  console.log(JSON.stringify(line));
  process.exitCode = line.ok ? 0 : 1;
}
