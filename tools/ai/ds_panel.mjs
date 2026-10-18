// ds_panel.mjs — HỘI ĐỒNG PHẢN BIỆN MÃ: N "người phản biện" DeepSeek chạy SONG SONG, mỗi người một LĂNG KÍNH,
// trên cùng một bản chụp repo (hồ sơ `test`: chỉ đọc + chạy test), rồi GỘP + KHỬ TRÙNG phát hiện thành danh sách
// D1, D2… cho Claude chấm. Brief chỉ là DANH SÁCH SOI THÊM (không thu hẹp phạm vi). Xem SPEC.md.
// Dùng lại fanout (ds_fanout.mjs) và tiện ích ds_lib.mjs — không viết lại.
import fs from 'fs';
import path from 'path';
import { extractJson, readJson, writeJson, stamp, parseArgs, list, isMain, WORK } from './ds_lib.mjs';
import { fanout } from './ds_fanout.mjs';

// Ba lăng kính mặc định — giữ NGUYÊN VĂN theo SPEC.
export const LENSES = {
  security: 'SECURITY & ABUSE — authentication/authorisation, rate limits and DoS, cheating/exploits a malicious client can script, injection/XSS, privacy, secrets, child-safety controls (chat filter, report/block/mute)',
  correctness: 'CORRECTNESS, NETCODE & PERFORMANCE — protocol/state-machine bugs, reconnect/resume, movement validation, interpolation/time bases, edge cases and boundary values, races, per-frame/per-tick cost and allocations',
  uxops: 'UX, OPERATIONS & DOCS — player-visible text (Vietnamese) and formatting, mobile/portrait/landscape layout, operator scripts (PowerShell, Docker compose), deployment/versioning, documentation that is wrong or misleading for a non-programmer owner',
};

// Văn bản đề gửi MỘT người phản biện. Các khối [nếu có …] chỉ chèn khi có dữ liệu.
export function reviewTask({ title, scope, lens, brief, diffFile = 'CHANGE.diff' }) {
  const sc = (scope || []).filter(Boolean);
  const lines = [
    'You are an ADVERSARIAL CODE REVIEWER for the "Hải Phòng 3D" project (browser Three.js game + Node.js multiplayer server, players include teenagers).',
    'The current directory is a snapshot of the repository at the HEAD of the change under review.',
    `Change under review: ${title}.`,
    `${diffFile} (repository root) is the full diff base→head${sc.length ? ` restricted to ${sc.join(' and ')}` : ''}: read it first, then read the surrounding code to judge it.`,
  ];
  if (sc.length) lines.push(`SCOPE: report only defects located in ${sc.join('/** or ')}/** (other files are context only).`);
  if (lens) lines.push(`YOUR LENS: ${lens}. Concentrate on this lens; other reviewers cover the rest.`);
  lines.push(
    'Rules:',
    '- Find defects that MUST be fixed before this ships to real players. Assume the author is wrong until the code proves otherwise.',
    '- Every finding needs evidence: file:line, and preferably something you RAN or a precise trace through the code.',
    '- You may run existing tests with node --test (...). Do not modify files.',
    '- Do not invent APIs or line numbers; if unsure, say "(chưa chắc)" inside the issue text.',
    '- WORKING LIMITS: the current directory is already the repository root — never prefix commands with cd. Allowed shell commands are limited (node --test, node --check, git status/diff); if a command is denied, do NOT retry variants of it — read the code instead. You have a limited number of turns: stop exploring and write your final answer before you run out (a run that ends without the final JSON scores zero).',
  );
  if (brief && String(brief).trim()) {
    lines.push(
      'BRIEF TỪ CLAUDE OPUS (danh sách soi THÊM — KHÔNG thu hẹp phạm vi; vẫn báo mọi lỗi khác bạn thấy):',
      '-----',
      String(brief).trim(),   // nguyên văn, mỗi dòng không thụt lề
      '-----',
    );
  }
  lines.push(
    'OUTPUT (mandatory): your FINAL message must contain exactly one JSON object, no prose after it:',
    '{"mustFix":[{"id":"SHORT-SLUG","severity":1-4,"issue":"what is wrong and its concrete impact","evidence":"path/to/file.js:LINE (+ what you ran/read that proves it)","fix":"how to fix (approach, not a patch)"}],',
    ' "niceToHave":["short items"], "lessons":["1–3 short lessons for the shared Claude⇄DeepSeek logbook"]}',
    'severity: 4 = critical (exploit, data loss, child-safety failure, game-breaking), 3 = high, 2 = medium, 1 = low.',
    'Order mustFix by severity. Report every must-fix defect you can substantiate — there is no upper limit, but no speculation.',
  );
  return lines.join('\n');
}

// ---- gộp + khử trùng phát hiện (thuật toán lấy từ bộ đo, đã kiểm trên 9 lần chạy thật) ----
const LOC_RE = /([\w./-]+\.(?:js|mjs|ps1|yml|yaml|md|css|json|sql|html))(?::(\d+))?/g;

// Mọi vị trí file[:dòng] nêu trong evidence/issue; file chỉ giữ 3 đoạn cuối đường dẫn.
function locs(f) {
  LOC_RE.lastIndex = 0;
  const out = [];
  for (const m of `${f.evidence || ''} ${f.issue || ''}`.matchAll(LOC_RE)) {
    out.push([m[1].replace(/^\.\//, '').split('/').slice(-3).join('/'), m[2] ? +m[2] : null]);
  }
  return out;
}

// Tập từ có nghĩa (dài > 3) để so độ giống lời mô tả.
function words(s) {
  return new Set(String(s || '').toLowerCase().normalize('NFC').split(/[^\p{L}\p{N}_]+/u).filter((w) => w.length > 3));
}
function jacc(a, b) {
  let inter = 0;
  for (const x of a) if (b.has(x)) inter++;
  return inter / Math.max(1, a.size + b.size - inter);
}
// Trùng khi: cùng file và hai dòng cách nhau ≤ 12, HOẶC lời mô tả giống ≥ 0,45.
function dup(a, b) {
  const la = locs(a), lb = locs(b);
  if (la.some(([fa, na]) => lb.some(([fb, nb]) => fa === fb && na !== null && nb !== null && Math.abs(na - nb) <= 12))) return true;
  return jacc(words(a.issue), words(b.issue)) >= 0.45;
}

// raw = [{ lens, mustFix: [...] }, ...] → findings có dsId D1.., giảm dần theo severity (ổn định).
export function mergeFindings(raw) {
  const groups = [];
  for (const r of raw || []) {
    const lens = r?.lens;
    for (const f of r?.mustFix || []) {
      const g = groups.find((x) => !x.lenses.includes(lens) && dup(x, f));
      if (!g) {
        groups.push({ ...f, lens, lenses: [lens], mergedIds: [f.id] });
        continue;
      }
      g.lenses.push(lens);              // tìm ở trên đã bảo đảm chưa có lens này
      g.mergedIds.push(f.id);
      if (+f.severity > +g.severity) {  // giữ mức nặng nhất + mô tả của finding nặng hơn
        Object.assign(g, { id: f.id, severity: f.severity, issue: f.issue, evidence: f.evidence, fix: f.fix });
      }
    }
  }
  return groups
    .slice()
    .sort((a, b) => (+b.severity || 0) - (+a.severity || 0))
    .map((g, i) => ({ ...g, dsId: `D${i + 1}` }));
}

// Cứu JSON từ văn bản người phản biện khi họ hết lượt trước khi viết JSON. Mạng chỉ chạm khi thực sự gọi.
async function defaultSalvage(text) {
  const { chat } = await import('./ds_min.mjs');
  const r = await chat({
    messages: [
      { role: 'system', content: 'Extract the code-review findings from the reviewer\'s notes into JSON {mustFix:[{id,severity,issue,evidence,fix}],niceToHave:[]}; output {"mustFix":[]} if there are none. Do not invent findings.' },
      { role: 'user', content: text },
    ],
    json: true, thinking: false, maxTokens: 96000, tag: 'panel-salvage',
  });
  return { ...extractJson(r.text, 'mustFix'), usd: r.usd };
}

// Chuẩn hoá danh sách lăng kính: chuỗi ∈ LENSES, hoặc { name, lens } tự định nghĩa. Tên lạ → ném lỗi.
function resolveLenses(spec) {
  return (spec && spec.length ? spec : Object.keys(LENSES)).map((x) => {
    if (typeof x === 'string') {
      if (!LENSES[x]) throw new Error(`lăng kính lạ: ${x}`);
      return { name: x, lens: LENSES[x] };
    }
    if (x && typeof x === 'object' && x.name && typeof x.lens === 'string' && x.lens) return { name: x.name, lens: x.lens };
    throw new Error(`lăng kính không hợp lệ: ${JSON.stringify(x)}`);
  });
}

// opts: { cwd, title, scope, lenses, brief, diffFile, concurrency, maxTurns, timeoutMin, deny, dsCc,
//         workRoot, salvage, salvageFn } → summary (đồng thời ghi <workRoot>/panel.json)
export async function panel(opts = {}) {
  const {
    cwd, title, scope, brief, diffFile = 'CHANGE.diff', concurrency,
    maxTurns = 150, timeoutMin = 45, deny, dsCc,
    workRoot = path.join(WORK, 'panel', stamp()),
    salvage = true, salvageFn,
  } = opts;
  if (!cwd) throw new Error('panel: thiếu cwd');
  const lenses = resolveLenses(opts.lenses);
  const t0 = Date.now();

  // Mỗi lăng kính = một việc fanout, hồ sơ test, tag kết thúc bằng tên lăng kính (fake test dựa vào đó).
  const jobs = lenses.map(({ name, lens }) => ({
    id: name,
    tag: name,
    profile: 'test',
    cwd,
    task: reviewTask({ title, scope, lens, brief, diffFile }),
    jsonKey: 'mustFix',
    maxTurns,
  }));
  const f = await fanout(jobs, { concurrency: concurrency ?? jobs.length, workRoot, deny, dsCc, timeoutMin });
  const runSalvage = salvageFn || defaultSalvage;

  const raw = [], niceToHave = [], lessons = [], reviewers = [];
  let salvageUsd = 0;
  for (let i = 0; i < lenses.length; i++) {
    const { name } = lenses[i];
    const r = f.jobs?.[i] || {};
    let json = r.json ?? null;
    let parsed = !!r.parsed;
    let salvaged = false;
    // Không ra JSON nhưng còn văn bản → thử cứu; lỗi cứu chỉ bỏ qua, không ném.
    if (!parsed && salvage !== false && typeof r.textTail === 'string' && r.textTail.trim()) {
      try {
        // fanout chỉ giữ 2.000 ký tự cuối; ghi chú của người phản biện thường dài hơn → đọc TOÀN VĂN từ tệp --out (≤ 60.000 ký tự cuối)
        let full = r.textTail;
        try { const t = readJson(r.out)?.result?.result; if (typeof t === 'string' && t.length > full.length) full = t.slice(-60000); } catch { /* giữ đuôi */ }
        const s = await runSalvage(full, name);
        if (s && Array.isArray(s.mustFix)) {
          json = s;
          salvaged = true;
          if (Number.isFinite(+s.usd)) salvageUsd += +s.usd;
        }
      } catch { /* cứu hỏng → coi như không có */ }
    }
    const mustFix = Array.isArray(json?.mustFix) ? json.mustFix : [];
    raw.push({ lens: name, mustFix });
    if (Array.isArray(json?.niceToHave)) niceToHave.push(...json.niceToHave);
    if (Array.isArray(json?.lessons)) lessons.push(...json.lessons);
    reviewers.push({
      lens: name,
      ok: !!r.ok,
      parsed,
      salvaged,
      count: mustFix.length,
      turns: r.turns ?? null,
      wallMs: r.wallMs ?? 0,
      usd: r.usd ?? 0,
      permissionDenials: r.permissionDenials ?? 0,
      out: r.out,
      ...(parsed ? {} : { textTail: r.textTail }),   // chỉ kèm đuôi văn bản khi KHÔNG parse được
    });
  }

  const summary = {
    runId: path.basename(workRoot),
    title,
    workRoot,
    startedAt: f.startedAt || new Date(t0).toISOString(),
    wallMs: Date.now() - t0,
    usage: f.usage,
    usd: +((f.usd || 0) + salvageUsd).toFixed(5),
    reviewers,
    findings: mergeFindings(raw),
    niceToHave,
    lessons,
  };
  writeJson(path.join(workRoot, 'panel.json'), summary);
  return summary;
}

// ---- CLI: stdout ĐÚNG MỘT dòng JSON; thoát 0 nếu mọi người parsed/salvaged, 1 nếu không, 2 nếu sai tham số ----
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

  const cwdArg = str(args.cwd);
  if (!cwdArg) bad('thiếu --cwd <repo>');
  const title = str(args.title);
  if (title === undefined) bad('thiếu --title "<thay đổi>"');

  // Lăng kính tự định nghĩa từ --lens-file { tên: mô tả }.
  let extra = {};
  const lensFile = str(args['lens-file']);
  if (lensFile) {
    try { extra = JSON.parse(fs.readFileSync(lensFile, 'utf8')); }
    catch (e) { bad(`không đọc được --lens-file ${lensFile}: ${e.message}`); }
    if (!extra || typeof extra !== 'object' || Array.isArray(extra)) bad('--lens-file phải là JSON { tên: mô tả }');
    for (const [k, v] of Object.entries(extra)) if (typeof v !== 'string' || !v) bad(`--lens-file: "${k}" phải là chuỗi mô tả`);
  }
  const lensNames = csv(args.lenses);
  const lenses = lensNames.map((n) => {
    if (LENSES[n]) return n;
    if (extra[n]) return { name: n, lens: extra[n] };
    return bad(`lăng kính lạ: ${n}`);
  });

  const briefPath = str(args.brief);
  let brief;
  if (briefPath) {
    try { brief = fs.readFileSync(briefPath, 'utf8'); }
    catch (e) { bad(`không đọc được --brief ${briefPath}: ${e.message}`); }
  }

  let summary;
  try {
    summary = await panel({
      cwd: path.resolve(cwdArg),
      title,
      scope: csv(args.scope),
      lenses: lenses.length ? lenses : undefined,
      brief,
      diffFile: str(args['diff-file']),
      concurrency: num(args.concurrency, 'concurrency'),
      maxTurns: num(args['max-turns'], 'max-turns'),
      timeoutMin: num(args['timeout-min'], 'timeout-min'),
      deny: args.deny,
      workRoot: str(args['work-root']),
      salvage: !args['no-salvage'],
    });
  } catch (e) { bad(String(e?.message || e)); }

  const ok = summary.reviewers.every((x) => x.parsed || x.salvaged);
  const perLens = Object.fromEntries(summary.reviewers.map((x) => [x.lens, x.count]));
  const parsed = Object.fromEntries(summary.reviewers.map((x) => [x.lens, !!x.parsed]));
  console.log(JSON.stringify({
    ok,
    findings: summary.findings.length,
    perLens,
    parsed,
    usd: summary.usd,
    wallS: +(summary.wallMs / 1000).toFixed(1),
    out: path.join(summary.workRoot, 'panel.json'),
  }));
  process.exitCode = ok ? 0 : 1;
}
