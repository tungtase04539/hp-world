import { freeMB } from '../sys.mjs';
import * as HPW from '../env.mjs';
// overflow.mjs — cân bằng + tràn việc giữa các làn hộp (05/11/2026, chủ dự án "tăng tốc tối đa"). Mỗi 5 phút, tối đa một lần chuyển mỗi luật:
//   1) VPS1 ⇄ VPS2: làn nào có việc ĐỦ ĐIỀU KIỆN mà hết chỗ, làn kia còn chỗ ⇒ chuyển việc số nhỏ nhất sang (VPS2 ~9 hộp, VPS1 5 hộp);
//   2) cả hai VPS hết chỗ ⇒ tràn sang hộp laptop (queue2, tối đa MAX_LAPTOP hộp);
//   3) VPS + laptop đều đầy ⇒ tràn sang làn host 9Router (đặc tả được thêm đoạn đầu "LANE: HOST"), tối đa HOST_CX việc host.
// Chuyển = mv nguyên tử trên VPS nguồn (.job → .moved-<đích>; VPS đã kịp chạy thì mv trượt ⇒ bỏ qua), rồi đặt bản đường dẫn laptop
// (<queue>/<b>.sent) vào hàng đích. "Đủ điều kiện" = WAIT_LOG khớp final_gate.log của laptop. Không đụng việc đang chạy. Chạy nền: node overflow.mjs
import {capacity, macEnabled, macOnly, hostLoad} from '../ops2_lane.mjs';
import fs from 'node:fs'; import { execFileSync } from 'node:child_process';
const PD = HPW.HPW_PD, L = `${PD}/final_gate.log`, Q2 = `${PD}/box/queue2`, HQ = `${PD}/jobs/queue`;
const KEY = `${HPW.HPW_SSH_KEY}`, MAX_LAPTOP = Number(process.env.MAX_LAPTOP || 2), HOST_CX = Number(process.env.HOST_CX || 3);
const CAPACITY = capacity(PD);
const LANES = [
  // 06/11: budget = BUDGET_MB của hp-boxq trên máy đó — chỗ trống tính theo CẢ số ô lẫn bộ nhớ (G5a chờ 17 phút: VPS2 còn 1 ô nhưng hết RAM)
  { name: 'vps1', dir: `${PD}/box/queue-vps`, max: CAPACITY.vps1.slots, budget: CAPACITY.vps1.budgetMB, ssh: ['-i', KEY, '-p', '26266', '-o', 'BatchMode=yes', '-o', 'ConnectTimeout=20', 'root@103.161.17.27'] },
  // 06/11 16:24 (§8e #44): VPS2 nâng BUDGET_MB 98304 / CPU_MAX 96 / RESERVE 6000 (drop-in hp-boxq.service.d/scale.conf) — RAM thật còn 47 GB, tải 8/24 — 06/11 21:15: 113664 + RESERVE 8000 + swap 16 GB (§8e #47)
  { name: 'vps2', dir: `${PD}/box/queue-vps2`, max: CAPACITY.vps2.slots, budget: CAPACITY.vps2.budgetMB, ssh: ['-i', KEY, '-p', '6032', '-o', 'BatchMode=yes', '-o', 'ConnectTimeout=20', 'root@160.22.106.84'] },
];
const hm = () => new Date().toTimeString().slice(0, 5), rd = (f) => { try { return fs.readFileSync(f, 'utf8'); } catch { return ''; } };
const state = (lane, log) => {
  const enabled = macEnabled(PD);
  const f = fs.readdirSync(lane.dir), running = f.filter((x) => x.endsWith('.running')).length;
  const pending = f.filter((x) => x.endsWith('.job')).length;   // chưa gửi (vpssync sắp gửi)
  const ready = f.filter((x) => x.endsWith('.sent')).map((x) => x.replace(/\.sent$/, '')).filter((b) => !f.includes(`${b}.running`) && !f.includes(`${b}.done`))
    .filter((b) => !(enabled && macOnly(rd(`${lane.dir}/${b}.sent`))))
    .filter((b) => { const w = (rd(`${lane.dir}/${b}.sent`).match(/^WAIT_LOG='([^']*)'/m) || [])[1]; return !w || new RegExp(w, 'm').test(log); }).sort();
  const need = (x) => Number((rd(`${lane.dir}/${x}`).match(/^NEED_MB=(\d+)/m) || [])[1] || 6144);
  const usedMb = f.filter((x) => x.endsWith('.running') || x.endsWith('.job')).reduce((s, x) => s + need(x), 0);
  const nextMb = ready.length ? need(`${ready[0]}.sent`) : 6144;
  const memFree = Math.floor((lane.budget - usedMb) / nextMb);
  // 06/11: <dir>/DRAIN (maintwatch.mjs đặt trước giờ bảo trì nhà cung cấp) ⇒ làn coi như đầy: không nhận việc chuyển sang, việc sẵn sàng ở đó được chuyển đi
  if (f.includes('DRAIN')) return { running, pending, ready, free: -lane.max };
  return { running, pending, ready, free: Math.min(lane.max - running - pending, memFree) };
};
// 05/11 (bài học G11): WAIT_LOG lấy từ BẢN TRÊN VPS (chuẩn) — Claude giữ việc bằng cách đổi WAIT_LOG trên VPS; .sent ở laptop có thể cũ.
// WAIT_LOG trên VPS chưa thoả ⇒ không chuyển. take trả về dòng WAIT_LOG của VPS ('' nếu không có) hoặc null nếu không lấy được.
let curLog = '';
const take = (lane, b, to) => {
  if (HPW.HPW_DRY_RUN) { console.log(`OVERFLOW_DRY ${lane.name}/${b} -> ${to}`); return null; }
  let j = ''; try { j = execFileSync('ssh', [...lane.ssh, `cat /srv/hp/work/phaseD/box/queue/${b}.job`], { encoding: 'utf8', windowsHide: true, timeout: 60000 }); } catch { return null; }
  const wl = (j.match(/^WAIT_LOG=.*$/m) || [''])[0], w = (wl.match(/^WAIT_LOG='([^']*)'/) || [])[1];
  if ((macEnabled(PD) && macOnly(j)) || !j || (w && !new RegExp(w, 'm').test(curLog))) return null;
  try { execFileSync('ssh', [...lane.ssh, `cd /srv/hp/work/phaseD/box/queue && mv ${b}.job ${b}.moved-${to}`], { stdio: 'ignore', windowsHide: true, timeout: 60000 }); return wl; } catch { return null; }
};
const body = (lane, b, wl) => rd(`${lane.dir}/${b}.sent`).split('\n').filter((l) => !l.startsWith('#') && !(wl !== undefined && l.startsWith('WAIT_LOG='))).concat(wl ? [wl] : []).join('\n');
const done = (lane, b, to, why) => { fs.renameSync(`${lane.dir}/${b}.sent`, `${lane.dir}/${b}.moved-${to}`); fs.appendFileSync(L, `MOVED ${hm()} ${b}: ${lane.name} → ${to} (overflow: ${why})\n`); };
for (;;) {
  try {
    const log = rd(L), S = LANES.map((l) => state(l, log)); curLog = log;
    // 1) cân bằng VPS1 ⇄ VPS2
    for (const [i, j] of [[0, 1], [1, 0]]) {
      const src = LANES[i], s = S[i], d = S[j], waiting = s.ready.length - Math.max(0, s.free);
      if (waiting > 0 && d.free > 0 && d.ready.filter((x) => !/^9xx/.test(x)).length === 0) {   // 07/11: việc dằn chờ ở đích không chặn (việc chính xếp trước nó)
        // việc chưa tới lượt ở nguồn (số lớn nhất); 05/11: sang VPS1 (8 lõi cũ) ưu tiên việc CHỈ Node, sang VPS2 (EPYC) ưu tiên việc chụp Chromium
        const shots = (x) => /--assets lite/.test(rd(`${src.dir}/${x}.sent`)), wantShots = LANES[j].name === 'vps2';
        // 07/11: việc dằn của fillq (tên 9xx…) chỉ chuyển SAU việc chính (tên lớn nhất = việc dằn ⇒ trước đây bị chọn đầu tiên)
        const crit = s.ready.filter((x) => !/^9xx/.test(x)), pool = crit.length ? crit : s.ready;
        const pref = pool.filter((x) => shots(x) === wantShots), b = (pref.length ? pref : pool)[(pref.length ? pref : pool).length - 1];
        const wl = take(src, b, LANES[j].name);
        if (wl !== null) { fs.writeFileSync(`${LANES[j].dir}/${b}.job`, `# LANE: ${LANES[j].name} — cân bằng từ ${src.name} ${hm()} (overflow.mjs)\n${body(src, b, wl)}`); done(src, b, LANES[j].name, `${src.name} hết chỗ, ${LANES[j].name} trống ${d.free}`); break; }
      }
    }
    // 2) + 3) cả hai VPS hết chỗ
    // 07/11: việc dằn (9xx…, box/fillq.mjs) KHÔNG bao giờ tràn sang laptop/host — nó chỉ để lấp ô VPS rảnh, chờ trên VPS
    const backlog = LANES.map((l, i) => ({ l, b: S[i].ready.filter((x) => S[i].free <= 0 && !/^9xx/.test(x)) })).filter((x) => x.b.length);
    if (backlog.length && LANES.every((_, i) => S[i].free <= 0)) {   // 07/11: queue2/PAUSE (vd lowcredit) chỉ chặn tràn sang hộp laptop, không chặn tràn sang host 9Router
      const q2 = fs.readdirSync(Q2), q2wait = q2.filter((f) => f.endsWith('.job')).length, q2run = q2.filter((f) => f.endsWith('.running')).length;
      const { l: src, b: list } = backlog[0], b = list[list.length - 1];
      if (q2wait === 0 && q2run < CAPACITY.laptop.slots && !fs.existsSync(`${Q2}/PAUSE`)) {
        const wl = take(src, b, 'laptop');
        if (wl !== null) { fs.writeFileSync(`${Q2}/${b}.job`, `# LANE: laptop box (queue2) — tràn từ ${src.name} ${hm()} (overflow.mjs)\n${body(src, b, wl)}`); done(src, b, 'laptop', 'hai VPS đầy'); }
      } else {
        const hq = fs.readdirSync(HQ), hrun = hostLoad(hq, f => rd(`${HQ}/${f}`), macEnabled(PD));
        let lanes = {}; try { if (!HPW.HPW_DRY_RUN) lanes = JSON.parse(rd(`${HPW.HPW_CODEX_CX}/lanes.json`)); } catch {}
        const job = rd(`${src.dir}/${b}.sent`), tag = (job.match(/--tag (\S+)/) || [])[1], spec = (job.match(/--task-file (\S+)/) || [])[1];
        // 05/11: chỉ tràn sang host khi laptop còn ≥ 9 GB RAM trống (E15 tràn sang lúc RAM thấp đã chặn G0b đường găng)
        let avail = 0; try { avail = freeMB(); } catch {}
        if (hrun < CAPACITY.host.overflowSlots && avail >= 7500 && lanes.cx_off !== true && tag && spec && fs.existsSync(spec) && take(src, b, 'host') !== null) {
          const shots = /--assets lite/.test(job), timeout = (job.match(/--timeout-min (\d+)/) || [])[1] || '240', port = 18400 + 20 * ((Date.now() / 60000 | 0) % 20), s = rd(spec);
          if (!s.startsWith('**LANE: HOST')) {
            fs.writeFileSync(spec.replace(/\.md$/, '.box.md'), s);
            fs.writeFileSync(spec, `**LANE: HOST via 9Router (Codex, gpt-6-astra max). Moved from the VPS box lane by overflow ${hm()} because every box was busy.** This spec was written for the box lane; on the host: the repo root is your cwd = worktree ${HPW.HPW_WORK}/phaseD/jobs/wt/${tag} (branch fix/${tag} cut from noibo by the runner); /work/repo → your cwd; /work/attach/<dir>/ → ${HPW.HPW_WORK}/box-attach/<dir>/; /work/evidence/ → ${HPW.HPW_WORK}/jobs-out/${tag}/evidence/; /work/base → an untouched base worktree you add with \`git worktree add ${HPW.HPW_WORK}/phaseD/jobs/wt/${tag}-base noibo\` (remove it with \`git worktree remove --force\` before you finish); the box's prebuilt deps do not exist here: \`npm ci\` (root, server/) is allowed; there is no /usr/bin/chromium SwiftShader and no /opt/box/game-shot.mjs: read tools/ai/box/game-shot.mjs in the repo for launch flags and run any Chrome with the host Chrome through tools/qa/gpulock.mjs (one browser session); write the report to docs/${tag}_REPORT.md AND copy it to ${HPW.HPW_WORK}/jobs-out/${tag}/${tag}_REPORT.md (the queue reads STATUS there); use ONLY TCP ports ${port}-${port + 19}; never push, never deploy, never touch other worktrees or containers.\n\n${s}`);
          }
          fs.writeFileSync(`${HQ}/${(b.match(/^(\d+)/) || [])[1] || '90'}-${tag}.job`, `ID=${tag}\nBASE=noibo\nTIMEOUT=${timeout}\nNEED_MB=3000\nGPU=0\nAFTER=''\n`);
          done(src, b, 'host', 'hai VPS + laptop đầy');
        }
      }
    }
  } catch (e) { console.log(`${hm()} lỗi: ${e.message}`); }
  if (HPW.HPW_ONCE) break;
  await new Promise((r) => setTimeout(r, 300000));
}
