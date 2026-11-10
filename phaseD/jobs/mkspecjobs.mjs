import * as HPW from '../env.mjs';
// mkspecjobs.mjs — đặc tả do CODEX viết trên làn host (05/11/2026, chủ dự án: "token claude code rất quan trọng … ưu tiên apinew, 9router, codex").
// Mỗi gói: SPEC_<ID> (viết) rồi SPECCHK_<ID> (soát + sửa một lượt, chạy sau). Model 9Router astra (đặc tả = việc quan trọng). advwatch KHÔNG soát
// các việc này (state/<tag>.done = held:spec-job); Claude chỉ đọc tóm tắt jobs-out/<tag>/<tag>_REPORT.md rồi xếp hàng.
//   node mkspecjobs.mjs G3 "<gợi ý>" G4 "<gợi ý>" …
import fs from 'node:fs';
const PD = HPW.HPW_PD, J = `${PD}/jobs`, Q = `${J}/queue`, ST = `${HPW.HPW_WORK}/advreview/state`;
const COMMON = fs.readFileSync(`${J}/SPEC_COMMON.md`, 'utf8');
const args = process.argv.slice(2); let n = Number(process.env.N0 || 120);   // 05/11: N0=<số> để không đè việc cũ (mặc định 120 đã dùng cho đợt 3)
const X20 = process.env.X20 === '1';   // 05/11: X20=1 ⇒ chạy trên làn ChatGPT Pro x20 (hostq CODEX=x20), không qua 9Router
const LANE = X20 ? "MODEL='gpt-6-astra'\nCODEX=x20" : "MODEL='cx/gpt-6-astra(max)'";
for (let i = 0; i < args.length; i += 2) {
  const id = args[i], hint = args[i + 1] || '';
  const w = `SPEC_${id}`, c = `SPECCHK_${id}`;
  fs.writeFileSync(`${J}/${w}.md`, `# ${w} — write the box spec for package ${id}\n\n${COMMON}\n\n## Package ${id}\n${hint}\n\n## Your task\nWrite ${HPW.HPW_WORK}/phaseD/jobs/${id}.md (or ${id}a.md, ${id}b.md … for a split; parts that can run in parallel should) with REQUIRES lines, prepare attach dirs, and one queue draft per box job at ${HPW.HPW_WORK}/phaseD/jobs/phaseE/<tag>.job.draft (bash -n it). Verify every fact you cite against noibo. Do not modify the repo checkout or any other job's files.\nWhen done write ${HPW.HPW_WORK}/jobs-out/${w}/${w}_REPORT.md: files written, per job (tag, deps, model, timeout, memory, assets, deps flag, attach), owner questions, and a last line "STATUS: GO" (or "STATUS: NO-GO: <why>").\n`);
  fs.writeFileSync(`${J}/${c}.md`, `# ${c} — review ONCE and fix the box spec for package ${id}\n\n${COMMON}\n\n## Package ${id}\n${hint}\n\n## BINDING: Opus solution approach\nRead ${HPW.HPW_WORK}/phaseD/jobs/APPROACH_${id}.md FIRST. It was written by the orchestrator (Claude Opus 5.5) and is BINDING: architecture, data flow, algorithms, file plan, test strategy, pitfalls, acceptance. Revise the spec(s) so they implement exactly that approach; where the draft conflicts with it, the approach wins. List every change you made for it in your report under "Approach applied".\n\n## Your task\nAnother Codex agent wrote the spec(s) ${HPW.HPW_WORK}/phaseD/jobs/${id}*.md and drafts in phaseD/jobs/phaseE/ (report: ${HPW.HPW_WORK}/jobs-out/${w}/${w}_REPORT.md). Adversarially check: every cited fact against noibo; RULES_SPEC.md incl. CONTRACT GATE (REQUIRES regexes must name what the upstream spec promises); MODEL CHOICE; scope vs plans and owner decisions; no overlap with files other queued packages own (read their specs); tests that fail on base first; realistic time/memory; inputs attached; copyright. FIX every high/medium defect directly in the files (cheap lows too). Then write ${HPW.HPW_WORK}/jobs-out/${c}/${c}_REPORT.md: what you changed, final per-job settings (tag, deps, model, timeout, memory, assets, deps flag, attach), owner questions, last line "STATUS: GO" or "STATUS: NO-GO: <why>".\n`);
  fs.writeFileSync(`${Q}/${n}-${w}.job`, `ID=${w}\nBASE=noibo\nTIMEOUT=150\nNEED_MB=2500\nGPU=0\n${LANE}\nAFTER=''\n`);
  // 05/11: soát chạy sau khi Opus chốt APPROACH_<ID>.md — approach_ok.sh ghi "APPROACH_OK <ID>" khi nháp xong + hướng đã có dấu APPROACH_FINAL
  fs.writeFileSync(`${Q}/${n + 1}-${c}.job`, `ID=${c}\nBASE=noibo\nTIMEOUT=120\nNEED_MB=2500\nGPU=0\n${LANE}\nAFTER='^APPROACH_OK ${id} '\n`);
  for (const t of [w, c]) fs.writeFileSync(`${ST}/${t}.done`, 'held:spec-job');
  console.log(`${n}-${w} ${n + 1}-${c}`); n += 2;
}
