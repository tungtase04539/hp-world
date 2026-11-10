import * as HPW from '../phaseD/env.mjs';
// twinwatch.mjs — soát "best-of-2" (05/11/2026): mỗi cặp (A, B) cùng một spec chạy ở hai hộp; chờ CẢ HAI xong (BOXQ_DONE, hoặc một bản
// hỏng rc ≥ 2), rồi chạy MỘT lượt advreview so sánh và chỉ gộp bản tốt hơn. advwatch không soát lẻ các tag này (state/<tag>.done = "held").
// Chạy nền: node twinwatch.mjs   (thoát khi mọi cặp đã soát)
import fs from 'node:fs'; import { spawn } from 'node:child_process';
const D = `${HPW.HPW_WORK}/advreview`, PD = HPW.HPW_PD, L = `${PD}/final_gate.log`;
const PAIRS = [['E1a', 'E1aB'], ['E2a', 'E2aB']], BASE = '3c347219';
const hm = () => new Date().toTimeString().slice(0, 5), rd = (f) => { try { return fs.readFileSync(f, 'utf8'); } catch { return ''; } };
const done = (log, tag) => { const m = log.match(new RegExp(`^BOXQ_DONE (\\S+-${tag}) rc=(\\d+)`, 'm')); return m ? { file: m[1], rc: +m[2] } : null; };
const runDir = (file) => { const lg = rd(`${PD}/box/queue2/${file}.log`) || rd(`${PD}/box/queue-vps/${file}.log`); const m = [...lg.matchAll(/"out": "([^"]+)\/out"/g)].pop(); return m ? m[1] : null; };
const left = new Set(PAIRS.map((p) => p[0]));
for (;;) {
  const log = rd(L);
  for (const [A, B] of PAIRS) {
    if (!left.has(A)) continue;
    const a = done(log, A), b = done(log, B);
    if (!(a && b)) continue;   // chờ CẢ HAI xong (mỗi hộp có --timeout-min nên luôn xong)
    left.delete(A);
    if (a.rc >= 2 && b.rc >= 2) { fs.appendFileSync(L, `ADV_SKIP ${A}+${B} cả hai hộp hỏng ${hm()} (twin)\n`); continue; }
    const ra = a.rc < 2 ? runDir(a.file) : null, rb = b.rc < 2 ? runDir(b.file) : null;
    const notes = [
      'THIS IS A FIRST REVIEW of a BEST-OF-2 pair: rule B (open ONE fix round) is available for medium+/M-L findings.',
      `BEST-OF-2: attempt A = branch box/${A} (rc=${a.rc}, run dir ${ra || 'none'}), attempt B = branch box/${B} (rc=${b.rc}, run dir ${rb || 'none'}); both from base ${BASE} on the same spec (B's spec = ${PD}/jobs/${B}.md = A's spec + an "alternative approach" header). A branch whose box failed (rc ≥ 2) or does not exist is out.`,
      'Review BOTH against the spec (same lenses, same tests). Pick the better one by: spec acceptance met (tests that fail on base and pass), no regression vs the floor, simpler/safer change. You may graft a clearly separable, verified piece of the loser onto the winner on rev/<A tag>.',
      `Merge ONLY the winner (via rev/${A}); write "NOIBO_MERGED ${A} <sha> <HH:MM>" even when B wins (dependents gate on ${A}). Never merge the loser. If a fix round is needed, it is ${A}F based on the winner. Record the A-vs-B comparison (which won, why, numbers) in QUYET_DINH_DEM.md.`,
      'Review against the spec; LEAN (reuse the box reports/evidence, ≤3 test commands per attempt).',
      'Merge into noibo keeping both sides; Activities tabs stay "Đời sống phố / Câu cá & diều / Bàn cờ"; chess Board host API v1 stays compatible; fishing/kite hold split intact.',
      'Traffic: CD9/CD10b/CD11 is the floor — no headline/harness cell worse; the in-box CPU gate is provisional: rerun perf.py --pairs 4,4 on an otherwise idle machine before merge.',
    ].join('\n');
    const args = { tag: A, lane: 'box', branch: `box/${a.rc < 2 ? A : B}`, base: BASE, spec: `${PD}/jobs/${A}.md`, runDir: ra || rb, visual: false, notes };
    const f = `${D}/args/twin-${A}.json`; fs.writeFileSync(f, JSON.stringify(args, null, 1));
    fs.appendFileSync(L, `ADV_START ${A}+${B} ${hm()} (twin)\n`);
    const out = fs.openSync(`${D}/state/${A}.twin.out`, 'w');
    const p = spawn('node', [`${D}/advreview.mjs`, '--args', f], { cwd: D, stdio: ['ignore', out, out], windowsHide: true });
    p.on('close', (code) => fs.appendFileSync(L, `ADV_DONE ${A}+${B} rc=${code} ${hm()} (twin)\n`));
  }
  if (!left.size) break;
  await new Promise((r) => setTimeout(r, 120000));
}
