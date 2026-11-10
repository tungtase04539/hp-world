import * as HPW from '../phaseD/env.mjs';
// advwatch.mjs — TỰ ĐỘNG soát + gộp: cứ có việc hộp apinew (BOXQ_DONE) hoặc việc 9Router (HOSTQ_DONE) xong là tạo args và chạy
// advreview.mjs (Sonnet 5.5 + Opus advisor qua khoá API), tối đa N lượt song song. Không tốn token gói Claude Code (chủ dự án 04/11:
// tối đa luồng, tối ưu chi phí, chất lượng cao nhất). Chạy nền: node advwatch.mjs [--n 2]
import fs from 'node:fs'; import { spawn, execFileSync } from 'node:child_process';
const D = `${HPW.HPW_WORK}/advreview`, ST = `${D}/state`, PD = HPW.HPW_PD;
const L = `${PD}/final_gate.log`, BQ = `${PD}/box/queue2`, BQV = `${PD}/box/queue-vps`, BQV2 = `${PD}/box/queue-vps2`, HQ = `${PD}/jobs/queue`, REPO = `${HPW.HPW_REPO}`;
const N = Number(process.argv[process.argv.indexOf('--n') + 1]) || 2;
// Đã thay bằng bản làm tiếp / đã xử lý tay / chuỗi cũ — không soát tự động.
const SKIP = new Set(['A1', 'A1b', 'J12bI', 'J12bH', 'J12bG', 'J12bF', 'TRAFFIC-CD10', 'TRAFFIC-CD9', 'J13a', 'J13aF', 'J2FF', 'J14', 'J15', 'J6F', 'J12aF']);
// Bản làm tiếp: soát cả chuỗi so với nền GỐC (không phải nền dở dang).
const BASE_OVERRIDE = { A1c: '3df64070', J12bI2: 'a493d177' };
fs.mkdirSync(ST, { recursive: true }); fs.mkdirSync(`${D}/args`, { recursive: true });
const hm = () => new Date().toTimeString().slice(0, 5);
const git = (...a) => { try { return execFileSync('git', ['-C', REPO, ...a], { encoding: 'utf8' }).trim(); } catch { return ''; } };
const readSafe = (f) => { try { return fs.readFileSync(f, 'utf8'); } catch { return ''; } };
const running = () => fs.readdirSync(ST).filter((f) => f.endsWith('.running')).length;

function candidates() {
  // Chỉ xét việc xong SAU lúc chạy lại hàng (01/11 20:39); việc cũ hơn đã soát bằng verify-merge.
  const all = readSafe(L), i0 = all.indexOf('BOXQ_START 150b-TRAFFIC-CD10b'), log = i0 >= 0 ? all.slice(i0) : all, out = [];
  for (const m of log.matchAll(/^BOXQ_DONE (\S+) rc=(\d+)/gm)) {
    const file = m[1], rc = +m[2], tag = file.replace(/^\d[a-z0-9]*-/, '');
    if (rc > 1) continue;
    const job = readSafe(`${BQ}/${file}.done`) || readSafe(`${BQV}/${file}.done`) || readSafe(`${BQV2}/${file}.done`); if (!job) continue;   // 04/11: việc chạy trên VPS (vpssync kéo về queue-vps)
    const base = (job.match(/--base (\S+)/) || [])[1], spec = (job.match(/--task-file (\S+)/) || [])[1];
    const lg = readSafe(`${BQ}/${file}.log`) || readSafe(`${BQV}/${file}.log`) || readSafe(`${BQV2}/${file}.log`), rd = [...lg.matchAll(/"out": "([^"]+)\/out"/g)].pop();
    out.push({ tag, lane: 'box', branch: `box/${tag}`, base: BASE_OVERRIDE[tag] || base, spec, runDir: rd ? rd[1] : null });
  }
  // 07/11 (§8e #61): chỉ xét dòng HOSTQ_DONE CUỐI của mỗi tag — dòng cũ không STATUS (lượt 9Router treo 17:53) đã sinh A22c thừa
  // sau khi lượt xếp lại A22 ghi xong "STATUS: NO-GO"
  const lastHost = new Map(); for (const m of log.matchAll(/^HOSTQ_DONE (\S+) rc=(\d+)(.*)$/gm)) lastHost.set(m[1], m);
  for (const m of lastHost.values()) {
    // 06/11: cùng tag có thể có nhiều .done (xếp lại sang làn khác: 122-SPEC_G4 9Router, 151-SPEC_G4 x20) ⇒ lấy bản MỚI NHẤT
    const tag = m[1]; const jf = fs.readdirSync(HQ).filter((f) => new RegExp(`^\\d+-${tag}\\.done$`).test(f)).sort((a, b) => fs.statSync(`${HQ}/${b}`).mtimeMs - fs.statSync(`${HQ}/${a}`).mtimeMs)[0]; if (!jf) continue;
    const job = readSafe(`${HQ}/${jf}`), base = (job.match(/^ORIG_BASE=(\S+)/m) || job.match(/^BASE=(\S+)/m) || [])[1];
    // 04/11: việc 9Router dừng giữa chừng (không có dòng STATUS, thường vì cạn hạn mức) → không soát bản dở, xếp lượt làm tiếp.
    if (!/STATUS:/.test(m[3])) { if (+m[2] <= 1 && !new RegExp(`^(REQUEUED|ABANDON) ${tag} `, 'm').test(log.slice(m.index))) continueHost(tag, jf, job, base); continue; }
    out.push({ tag, lane: 'host', branch: `fix/${tag}`, base, spec: `${PD}/jobs/${tag}.md`, runDir: null });
  }
  return out;
}
function continueHost(tag, jf, job, base) {
  const nt = `${tag}c`, J = `${PD}/jobs`;
  if (/cc$/.test(tag) || fs.existsSync(`${J}/${nt}.md`) || !git('rev-parse', '--verify', '--quiet', `fix/${tag}`)) return;
  const root = tag.replace(/c+$/, ''), spec = readSafe(`${J}/${root}.md`); if (!spec || !base) return;
  fs.writeFileSync(`${J}/${nt}.md`, `CONTINUATION RUN ${nt} of host job ${root} (orchestrator ${new Date().toISOString().slice(0, 16)}). The previous run stopped before writing its STATUS line
(9Router quota ran out or the run was cut). Your worktree branch fix/${nt} starts at fix/${tag}, which already holds the earlier commits on top of the ORIGINAL base ${base}.
First read git log ${base}..HEAD, git status and the draft report/evidence under ${HPW.HPW_WORK}/jobs-out/${root}/; do NOT redo committed work; finish the rest.
Any pre-flight "git rev-parse HEAD must print <base>" applies to the first run only: check git merge-base --is-ancestor ${base} HEAD instead. All base-vs-final comparisons,
fails-on-base tests and "git diff --stat <base>" use ${base}. Write the final report where the spec says (jobs-out/${root}/${root}_REPORT.md) AND copy it to
${HPW.HPW_WORK}/jobs-out/${nt}/${nt}_REPORT.md (the queue reads STATUS there).

${spec}`);
  // 06/11: giữ cả MODEL/CODEX (bài học SPEC_G4c: rơi model ⇒ chạy làn mặc định 9Router đang cạn, treo 70 phút)
  const keep = ['TIMEOUT', 'NEED_MB', 'GPU', 'KEEP_AUDIT', 'MODEL', 'CODEX'].map((k) => (job.match(new RegExp(`^${k}=.*$`, 'm')) || [''])[0]).filter(Boolean).join('\n');
  fs.writeFileSync(`${HQ}/${jf.replace(/\.done$/, '').replace(/^(\d+)-.*/, '$1')}-${nt}.job`, `ID=${nt}\nBASE=fix/${tag}\nORIG_BASE=${base}\n${keep}\nAFTER=''\n`);
  fs.appendFileSync(L, `HOSTQ_CONTINUE ${tag} -> ${nt} ${hm()}\n`);
}
function notes(c) {
  const spec = readSafe(c.spec.split(' ')[0]);
  const fix = /F$/.test(c.tag) || /^J12bI/.test(c.tag) || /\bfix round\b|LAST FIX ROUND/i.test(spec.slice(0, 3000));
  return [
    fix ? 'THIS IS A FIX ROUND (review-once rule: 1 review + 1 fix): NOTES OVERRIDE — no new fix job; no HIGH -> fix the small items and merge; HIGH -> REJECT file. PARTIAL IMPROVEMENT allowed only if nothing regressed.'
        : 'FIRST REVIEW of this job: rule B (open ONE fix round) is available for medium+/M-L findings.',
    /CONTINUATION RUN/.test(spec) ? `CONTINUATION: review the WHOLE branch against base ${c.base} (all earlier partial runs included).` : '',
    'Review against the spec; LEAN (reuse the box report/evidence, ≤3 test commands, ≤4 real-GPU shots).',
    'Merge into noibo keeping both sides; Activities tabs stay "Đời sống phố / Câu cá & diều / Bàn cờ"; chess Board host API v1 stays compatible; fishing/kite hold split intact.',
    c.tag === 'A13F' ? `A13F = fix round of A13 (first commit = A13S.patch, A13 re-imported without its 4 new -720 images; review that commit too). New hero -720 files come ONLY as out-assets: regenerate them with the branch tools/recompress_2d.mjs --originals ${HPW.HPW_WORK}/box-attach/A13F-in/originals inside a --network none container (never on the host), require SHA-256 == evidence out-assets/MANIFEST.json, then commit them on the branch before merge; then DEPS_OK for A14 is written by Claude.` : '',
    /^A\d/.test(c.tag) ? 'Asset-fix job (31/10 audit, design/asset-audit/FIX_PLAN.md, merge order in phaseD/jobs/INDEX.md): merge CODE only; list the out-assets path for the A20 storage wave.' : '',
    /TRAFFIC/.test(c.tag) ? 'Traffic: CD9/CD10b is the floor — no headline/harness cell worse; verify with the box matrix + a small rerun sample in the no-network container.' : `Save 2–4 owner frames under ${HPW.HPW_WORK}/jobs-out/${c.tag}/owner/.`,
  ].filter(Boolean).join('\n');
}
function launch(c) {
  const f = `${D}/args/auto-${c.tag}.json`;
  fs.writeFileSync(f, JSON.stringify({ ...c, visual: !/TRAFFIC/.test(c.tag), notes: notes(c) }, null, 1));
  fs.writeFileSync(`${ST}/${c.tag}.running`, hm()); fs.appendFileSync(L, `ADV_START ${c.tag} ${hm()} (auto)\n`);
  const out = fs.openSync(`${ST}/${c.tag}.out`, 'w');
  const p = spawn('node', [`${D}/advreview.mjs`, '--args', f], { cwd: D, stdio: ['ignore', out, out], windowsHide: true });
  p.on('close', (code) => {
    fs.rmSync(`${ST}/${c.tag}.running`, { force: true });
    fs.writeFileSync(`${ST}/${c.tag}.${code === 0 ? 'done' : 'fail'}`, `${hm()} rc=${code}`);
    let cost = '?'; try { const s = readSafe(`${ST}/${c.tag}.out`); cost = JSON.parse(s.slice(s.indexOf('{'))).cost; } catch {}
    fs.appendFileSync(L, `ADV_DONE ${c.tag} rc=${code} cost=${cost} ${hm()} (auto)\n`);
  });
}
for (;;) {
  const log = readSafe(L);
  for (const c of candidates()) {
    if (running() >= N) break;
    if (SKIP.has(c.tag) || new RegExp(`^NOIBO_MERGED ${c.tag} `, 'm').test(log)) continue;
    if (['done', 'running', 'fail'].some((s) => fs.existsSync(`${ST}/${c.tag}.${s}`))) continue;
    if (!git('rev-parse', '--verify', '--quiet', c.branch) || !c.base || !c.spec) continue;
    // 07/11 (chủ dự án "Theo bạn đề xuất đi"): việc ballast CHỈ BÁO CÁO (mọi tệp đổi nằm trong docs/qa/) không cần soát/gộp — chép báo cáo sang
    // jobs-out/QA/, ghi QA_REPORT (waker bắt) + ADV_SKIP. Tiết kiệm lượt soát Claude; Claude chuyển phát hiện thành việc sửa.
    if (/^(QA\d+|TST\d+)$/.test(c.tag) || /^QA/.test(c.tag)) {
      const files = git('diff', '--name-only', `${c.branch}^`, c.branch).split('\n').filter(Boolean);
      if (files.length && files.every((p) => p.startsWith('docs/qa/'))) {
        const QD = `${HPW.HPW_WORK}/jobs-out/QA`; fs.mkdirSync(QD, { recursive: true });
        for (const p of files) fs.writeFileSync(`${QD}/${p.split('/').pop()}`, git('show', `${c.branch}:${p}`));
        fs.writeFileSync(`${ST}/${c.tag}.done`, `${hm()} report-only`);
        fs.appendFileSync(L, `QA_REPORT ${c.tag} ${files.length} tệp → jobs-out/QA ${hm()} (advwatch)\nADV_SKIP ${c.tag} báo cáo QA chỉ tài liệu — không soát/gộp, Claude phân loại phát hiện ${hm()} (advwatch)\n`);
        continue;
      }
    }
    launch(c);
  }
  await new Promise((r) => setTimeout(r, 120000));
}
