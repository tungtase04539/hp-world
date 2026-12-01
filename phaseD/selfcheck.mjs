import * as SYS from './sys.mjs';
import * as HPW from './env.mjs';
// selfcheck.mjs — kiểm "bất biến" của dây chuyền sau MỌI thao tác tay của Claude và mỗi 30 phút (stallwatch gọi) — 06/11/2026.
// Chủ dự án: "cố gắng xử lí tốt hơn". 4 sự cố tối 05/11 đều do thao tác tay để lại trạng thái lệch mà không ai kiểm ngay:
// (giữ việc trên VPS nhưng .sent laptop cũ; dừng việc làm kẹt chép nhật ký; làn chết mà việc vẫn chờ). In từng vi phạm, mã thoát 1 nếu có.
//   1. WAIT_LOG của việc chưa chạy: bản .job trên VPS ≠ bản .sent ở laptop
//   2. con trỏ chép nhật ký VPS (vpssync*.state/off) còn dòng chờ mà không tăng sau 2 lần đọc cách 70 s (--quick: bỏ qua)
//   3. việc host đang chạy mà tệp phiên Codex của làn đó không ghi thêm > 20 phút (làn treo/cạn hạn mức)
//   4. tiến trình nền thiết yếu không chạy
import {eventbusIssues} from './eventbus.mjs';
import {macEnabled, localLane, essentialDaemons, checkMac} from './ops2_lane.mjs';
import fs from 'node:fs'; import path from 'node:path'; import { execFileSync } from 'node:child_process';
const PD = HPW.HPW_PD, K = `${HPW.HPW_SSH_KEY}`;
const LANES = [{ name: 'vps', dir: `${PD}/box/queue-vps`, st: `${PD}/box/vpssync.state`, ssh: ['-p', '26266', 'root@103.161.17.27'] },
  { name: 'vps2', dir: `${PD}/box/queue-vps2`, st: `${PD}/box/vpssync2.state`, ssh: ['-p', '6032', 'root@160.22.106.84'] }];
const rd = (f) => { try { return fs.readFileSync(f, 'utf8'); } catch { return ''; } };
const ssh = (l, cmd) => execFileSync('ssh', ['-i', K, '-o', 'BatchMode=yes', '-o', 'ConnectTimeout=15', ...l.ssh, cmd], { encoding: 'utf8', windowsHide: true, timeout: 60000 });
const quick = HPW.HPW_DRY_RUN || process.argv.includes('--quick'), bad = [];
const wl = (s) => (s.match(/^WAIT_LOG=('[^']*')/m) || [])[1] || '(không)';

// 1
for (const l of HPW.HPW_DRY_RUN ? [] : LANES) {
  let remote = ''; try { remote = ssh(l, 'cd /srv/hp/work/phaseD/box/queue && for f in *.job; do [ -f "$f" ] && printf "%s\\t%s\\n" "${f%.job}" "$(grep -m1 ^WAIT_LOG= "$f")"; done; true'); } catch { bad.push(`${l.name}: không ssh được`); continue; }
  for (const line of remote.split('\n').filter(Boolean)) {
    const [b, w] = line.split('\t'), loc = rd(`${l.dir}/${b}.sent`);
    if (!loc) continue;   // việc tạo thẳng trên VPS (xếp lại tay) — không có bản laptop để so
    if (wl(w || '') !== wl(loc)) bad.push(`WAIT_LOG lệch ${l.name}/${b}: VPS ${wl(w || '')} ≠ laptop ${wl(loc)} (overflow đọc VPS, nhưng sửa cả hai)`);
  }
}
// 2
if (!quick) {
  const o1 = LANES.map((l) => rd(`${l.st}/off`).trim());
  await new Promise((r) => setTimeout(r, 70000));
  LANES.forEach((l, i) => { if (rd(`${l.st}/new.log`).trim() && rd(`${l.st}/off`).trim() === o1[i]) bad.push(`chép nhật ký ${l.name} đứng ở dòng ${o1[i]} (xem BOXQ_DONE đầu ${l.st}/new.log)`); });
}
// 3
const HQ = `${PD}/jobs/queue`, running = fs.readdirSync(HQ).filter((f) => f.endsWith('.running')).map((f) => rd(`${HQ}/${f}`));
const newest = (home) => { let m = 0; const walk = (d, n) => { let es = []; try { es = fs.readdirSync(d, { withFileTypes: true }); } catch { return; }
  for (const e of es) { const p = path.join(d, e.name); if (e.isDirectory() && n < 4) walk(p, n + 1); else if (e.name.endsWith('.jsonl')) m = Math.max(m, fs.statSync(p).mtimeMs); } }; walk(home, 0); return m; };
const MAC_ENABLED = macEnabled(PD);
const STATE = `${PD}/selfcheck.state.json`;
let progress = {}; try { progress = JSON.parse(fs.readFileSync(STATE, 'utf8')); } catch {}
const totalBytes = (home) => { let s = 0; const walk = (d, n) => { let es = []; try { es = fs.readdirSync(d, { withFileTypes: true }); } catch { return; }
  for (const e of es) { const p = path.join(d, e.name); if (e.isDirectory() && n < 4) walk(p, n + 1); else if (e.name.endsWith('.jsonl') && Date.now() - fs.statSync(p).birthtimeMs < 2 * 86400e3) s += fs.statSync(p).size; } };
  walk(home, 0); return s; };
for (const [lane, home, test] of HPW.HPW_DRY_RUN ? [] : HPW.HPW_LOCAL_MAC === '1' ? [['mac', `${HPW.HPW_WORK}/openai/codex`, () => true]] : [['x20', `${HPW.HPW_CODEX_X20}/sessions`, (s) => localLane(s, MAC_ENABLED) === 'x20'], ['9Router', `${HPW.HPW_CODEX_CX}/sessions`, (s) => localLane(s, MAC_ENABLED) === '9Router']]) {
  const n = running.filter(test).length; if (!n) { delete progress[lane]; continue; }
  // 06/11: đo theo TỔNG KÍCH THƯỚC tệp phiên, không theo giờ sửa — Windows cập nhật giờ sửa của tệp đang mở rất trễ (báo nhầm "x20 treo 21 phút"
  // trong khi 4 phiên vẫn lớn thêm ~70 KB). Lưu mốc ở selfcheck.state.json; "treo" = tổng không tăng > 20 phút.
  const bytes = totalBytes(home), p = progress[lane];
  if (!p || bytes !== p.bytes) progress[lane] = { bytes, changedAt: Date.now() };
  const idleMin = (Date.now() - progress[lane].changedAt) / 60000;
  if (idleMin > 20) bad.push(`làn ${lane}: ${n} việc host (${running.filter(test).map((s) => (s.match(/^ID=(\S+)/m) || [])[1]).join(",")}) đang chạy mà phiên Codex không lớn thêm ${Math.round(idleMin)} phút (treo/cạn hạn mức?)`);
}
try { fs.writeFileSync(STATE, JSON.stringify(progress)); } catch {}
if (!HPW.HPW_DRY_RUN) checkMac(PD, execFileSync, bad);
bad.push(...eventbusIssues(`${PD}/events`));
// 4
let ps = ''; try { ps = SYS.procText(); } catch {}
if (ps) for (const name of essentialDaemons(MAC_ENABLED))
  if (!ps.includes(name)) bad.push(`tiến trình ${name} không chạy`);
// 4b (08/11 §8e #65): waker.sh tự thoát sau 1790 s; vòng nào sống > 32 phút là mồ côi (có từ trước luật tự thoát, hoặc TaskStop chỉ giết vỏ)
// — nó đọc trước final_gate.log, đẩy waker.off và in vào ống không ai nghe ⇒ Claude mất cảnh báo (A2GR rc=2 01:48). Giết đúng PID + báo.
if (!HPW.HPW_DRY_RUN) try {
  const out = SYS.killMatching({type: 'bash', match: ['waker\\.sh'], olderMinutes: 32});
  if (out.length) bad.push(`stopped orphan waker PID ${out.join(',')}`);
} catch {}
// 4c (08/11 §8e #68): container soát việc (ảnh hp-box:1, tên ngẫu nhiên) chạy test treo không bao giờ thoát — 10 cái từ 06/11 giữ ~3,4 GB, laptop
// tụt dưới 6 GB nên hàng host đứng. Giết cái nào sống > 4 giờ (soát dài nhất ~1,5 giờ) + báo. Không đụng hp-ci-*, phocang-*, hộp box_codex.
if (!HPW.HPW_DRY_RUN) try { const lines = execFileSync('docker', ['ps', '--filter', 'ancestor=hp-box:1', '--format', '{{.ID}}|{{.Names}}|{{.CreatedAt}}'], { encoding: 'utf8', windowsHide: true, timeout: 60000 }).trim().split('\n').filter(Boolean);
  const old = lines.map((l) => l.split('|')).filter(([, n, c]) => !/^(hp-ci-|phocang-)/.test(n) && Date.now() - Date.parse(c.replace(/ \+0700 \+07$/, '+07:00').replace(' ', 'T').replace(' ', '')) > 4 * 3600e3);
  if (old.length) { execFileSync('docker', ['kill', ...old.map(([id]) => id)], { stdio: 'ignore', windowsHide: true, timeout: 120000 }); bad.push(`đã giết ${old.length} container soát việc treo > 4 giờ: ${old.map(([, n]) => n).join(',')}`); } } catch {}
// 5 (06/11): luật deps.json chờ một tên không bao giờ thoả (G16a ← "G0", XB10b ← "XB5F-FOLLOWUP")
try { const { unknownDeps, deadWaits, orphanFails, reviewedNotClosed } = await import('./depsweep.mjs');
  for (const r of reviewedNotClosed ? reviewedNotClosed() : []) bad.push(`đã soát mà chưa gộp/đóng > 3 giờ: ${r} (bash phaseD/remerge.sh <tag> nếu đã duyệt C, hoặc ghi ABANDON)`); for (const u of unknownDeps()) bad.push(`phụ thuộc không có thật: ${u} (sửa deps.json)`);
  for (const d of deadWaits()) bad.push(`dấu chờ chết: ${d}`);
  for (const o of orphanFails()) bad.push(`việc hỏng chưa xử lí: ${o} (box/requeue.sh, hoặc ghi "ABANDON <tag> <lý do>")`);   // 06/11 §8e #47
} catch (e) { bad.push(`depsweep lỗi: ${e.message}`); }   // 06/11 §8e #37
// 6 (07/11 §8e #62): SPEC_<ID> đã GO mà APPROACH_<ID>.md chưa chốt ⇒ SPECCHK_<ID> chờ mãi (H2Q kẹt 01:27→22:5x không ai báo). Bỏ qua SPEC_PARKED.
{ const glog = rd(`${PD}/final_gate.log`);
  for (const f of fs.readdirSync(HQ).filter((x) => x.endsWith('.job'))) {
    const id = (rd(`${HQ}/${f}`).match(/^AFTER='\^APPROACH_OK ([A-Za-z0-9]+) /m) || [])[1];
    if (!id || new RegExp(`^(APPROACH_OK|SPEC_PARKED) ${id}\\b`, 'm').test(glog) || !new RegExp(`^HOSTQ_DONE SPEC_${id} rc=0 STATUS: GO`, 'm').test(glog)) continue;
    if (!rd(`${PD}/jobs/APPROACH_${id}.md`).includes('<!-- APPROACH_FINAL -->')) bad.push(`APPROACH_${id}.md chưa chốt mà SPEC_${id} đã GO — SPECCHK_${id} đang chờ (viết qua cl_api Opus)`);
  } }
// 7 (08/11 §8e #69): việc làm lại/hậu tố (XB2cFF, XB2cH…) THIẾU --attach mà việc gốc có (XB2cFF quên XB2-in ⇒ hook bị gỡ, Gate B trễ).
// Bỏ qua thư mục -in riêng của chính tag gốc (việc mới có -in của nó) và primer.
{ const QS = [`${PD}/box/queue-vps`, `${PD}/box/queue-vps2`, `${PD}/box/queue2`], att = (s) => [...s.matchAll(/--attach (\S+?)(?=[\s)])/g)].map((m) => m[1].replace(/\/$/, ''));
  const files = QS.flatMap((q) => { try { return fs.readdirSync(q).map((f) => [q, f]); } catch { return []; } });
  const doneOf = (root) => files.filter(([, f]) => new RegExp(`^\\d+[a-z0-9]*-${root}\\.done$`).test(f)).map(([q, f]) => rd(`${q}/${f}`)).pop();
  for (const [q, f] of files.filter(([, f]) => /\.(job|sent)$/.test(f))) {
    const b = f.replace(/\.(job|sent)$/, ''); if (/\.sent$/.test(f) && files.some(([q2, g]) => q2 === q && (g === `${b}.done` || g.startsWith(`${b}.failed`)))) continue;
    const tag = b.replace(/^\d+[a-z0-9]*-/, ''), m = tag.match(/^(.+?)(?:[cFBHR]+)$/); if (!m) continue;
    const orig = doneOf(m[1]); if (!orig) continue;
    const mine = att(rd(`${q}/${f}`)), miss = att(orig).filter((a) => !mine.includes(a) && !/\/primer$/.test(a) && !new RegExp(`/${m[1]}[A-Za-z]*-(in|base|basetar)$`).test(a));
    if (miss.length) bad.push(`${f}: thiếu --attach mà việc gốc ${m[1]} có: ${miss.map((a) => a.split('/').pop()).join(', ')}`);
  } }
// 8 (08/11 §8e #69): đặc tả hứa "phiên sau/session 2 (<TAG>…)" do Claude viết mà <TAG> chưa từng có trong log/deps/hàng đợi (XB5b bỏ sót 3 ngày)
{ const glog = rd(`${PD}/final_gate.log`), deps = rd(`${PD}/deps.json`);
  for (const f of fs.readdirSync(`${PD}/jobs`).filter((x) => /\.md$/.test(x))) {
    for (const mm of rd(`${PD}/jobs/${f}`).matchAll(/(?:Next session|session 2|Phiên 2|phiên 2)[^(\n]{0,20}\(?\*{0,2}([A-Z]{1,4}\d+[A-Za-z0-9]*)\b/g)) {
      const t = mm[1]; if (t.length < 3 || /^(XB|G|E)$/.test(t)) continue;
      const known = new RegExp(`\\b${t}[a-z0-9]*\\b`).test(glog) || deps.includes(`"${t}`) || fs.existsSync(`${PD}/jobs/${t}.md`) || fs.existsSync(`${PD}/jobs/SPEC_${t}.md`);
      if (!known) bad.push(`${f} hứa phiên sau "${t}" mà chưa có đặc tả/việc nào (viết SPEC_${t} hoặc ghi ABANDON ${t})`);
    } } }

// 9 (09/11 §8e #73): ghim kho (ASSETS_SHA của noibo) KHÔNG được chứa commit kho đã loại — X0eS2F kéo commit tổ tiên 2bb08dd0 ghim 8dd7e1ca
// (nằm trên A20G/X0eR/X0eRF) vào noibo mà người soát không thấy. Danh sách loại: phaseD/storage_rejected.txt (mỗi dòng một sha đầy đủ).
try { const pin = (rd(`${PD}/noibo/js/assets.js`).match(/ASSETS_SHA\s*=\s*['"]([0-9a-f]{40})/) || [])[1];
  const rej = rd(`${PD}/storage_rejected.txt`).split('\n').map((x) => x.trim()).filter((x) => /^[0-9a-f]{40}$/.test(x));
  if (pin) for (const r of rej) { try { execFileSync('git', ['-C', `${HPW.HPW_REPO}`, 'merge-base', '--is-ancestor', r, pin], { stdio: 'ignore', windowsHide: true, timeout: 60000 });
    bad.push(`ghim kho noibo ${pin.slice(0, 8)} chứa commit kho đã loại ${r.slice(0, 8)} — dựng lại commit kho trên ghim sạch (STORAGE RULE) rồi ghim lại`); } catch {} }
} catch (e) { bad.push(`kiểm ghim kho lỗi: ${e.message}`); }

if (HPW.HPW_DRY_RUN) console.log('SELFCHECK_DRY local state only; SSH, accounts and cleanup disabled');
console.log(bad.length ? bad.map((b) => `✗ ${b}`).join('\n') : '✓ dây chuyền nhất quán');
process.exit(bad.length ? 1 : 0);
