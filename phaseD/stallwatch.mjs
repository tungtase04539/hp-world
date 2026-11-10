import * as SYS from './sys.mjs';
import * as HPW from './env.mjs';
// stallwatch.mjs — bộ canh "đứng im" (05/11/2026, chủ dự án: "sao lại làm mất thời gian thế"). Hôm nay mất nhiều giờ vì bộ tự động
// hỏng IM LẶNG (depsd chưa từng ghi DEPS_OK, vpssync mất REPO, VPS kẹt trần RAM). Mỗi 5 phút kiểm và ghi "STALL <loại> <chi tiết>" vào
// final_gate.log (mỗi khoá tối đa 1 lần/giờ) — bộ nghe nền của Claude thức dậy khi thấy dòng STALL.
//   proc     tiến trình nền cần có mà không chạy (vpssync, hostq, boxq laptop, depsd, advwatch, x20_pace)
//   deps     mọi gói phụ thuộc đã gộp mà > 10 phút chưa có DEPS_OK
//   vps      VPS chạy < 5 hộp, có việc đã gửi + đủ điều kiện, mà > 20 phút không mở hộp nào
//   host     việc host đủ điều kiện, hostq còn chỗ, > 20 phút chưa chạy (việc x20 bỏ qua khi bộ điều tốc đang giữ)
//   review   BOXQ_DONE/HOSTQ_DONE rc ≤ 1 mà > 25 phút chưa có ADV_START / NOIBO_MERGED / ADV_SKIP cho tag đó
// Chạy nền: node stallwatch.mjs
// 08/11 review of OPS2: the S8 "shared capacity" denominators (lanes_capacity.json host=4, vps2=18) disagree with the RUNNING hostq
// (HOSTQ_UP max=8) and would change stall decisions + util.log ⇒ reverted here to the live constants; only the Mac-aware parts stay.
import {macEnabled, localJob, localLane} from './ops2_lane.mjs';
import {superviseMac} from './mac_supervisor.mjs';
import fs from 'node:fs'; import { execFileSync } from 'node:child_process';
const PD = HPW.HPW_PD, L = `${PD}/final_gate.log`, QV = `${PD}/box/queue-vps`, HQ = `${PD}/jobs/queue`;
const hm = () => new Date().toTimeString().slice(0, 5), rd = (f) => { try { return fs.readFileSync(f, 'utf8'); } catch { return ''; } };
// phần log trước mốc: không xét "chưa soát" (việc cũ, soát tay trước khi có advwatch). 06/11 (§8e #30): mốc LƯU ở stallwatch.off — trước đây
// mốc = độ dài log lúc khởi động ⇒ mỗi lần khởi động lại là quên mọi việc kẹt cũ (OPS1F/E3bF/XB6F nằm 12–21 giờ). Muốn bỏ việc cũ: ghi ADV_SKIP.
const OFF0 = (() => { const f = `${PD}/stallwatch.off`, v = parseInt(rd(f), 10); if (v >= 0) return v; const n = rd(L).length; fs.writeFileSync(f, String(n)); return n; })();
const since = new Map(), lastSent = new Map();   // khoá → lúc điều kiện bắt đầu đúng; khoá → lúc đã ghi STALL
const hold = (key, cond, mins) => { if (!cond) { since.delete(key); return false; } if (!since.has(key)) since.set(key, Date.now()); return Date.now() - since.get(key) >= mins * 60000; };
const stall = (key, msg) => { if (Date.now() - (lastSent.get(key) || 0) < 3600e3) return; lastSent.set(key, Date.now()); fs.appendFileSync(L, `STALL ${msg} ${hm()} (stallwatch)\n`); };
const procs = () => { try { return SYS.procText(); } catch { return null; } };
const hhmmAge = (t) => { if (!t) return Infinity; const [h, m] = t.split(':').map(Number), d = new Date(); d.setHours(h, m, 0, 0); let a = Date.now() - d; if (a < -60000) a += 86400e3; return a / 60000; };
// 05/11 (chủ dự án: "lúc nào cũng tận dụng tối đa"): mẫu mức dùng mỗi 15 phút ⇒ phaseD/util.log; dailyretro tóm tắt % dùng hộp + giờ rảnh.
// ready = việc đã gửi, chưa chạy, WAIT_LOG đã thoả (rảnh mà ready>0 ⇒ lỗi xếp lịch; ready=0 ⇒ thiếu việc/chờ phụ thuộc)
let lastUtil = 0, lastSelf = 0;
const utilSample = (log) => {
  const enabled = macEnabled(PD);
  const hostFiles = fs.readdirSync(HQ).filter(f => f.endsWith('.running'));
  const localHost = hostFiles.filter(f => localJob(rd(`${HQ}/${f}`), enabled));
  const macRun = hostFiles.length - localHost.length;
  const cnt = (d, re) => { try { return fs.readdirSync(`${PD}/${d}`).filter((f) => re.test(f)).length; } catch { return 0; } };
  let ready = 0;
  for (const d of ['box/queue-vps', 'box/queue-vps2']) {
    let fsx = []; try { fsx = fs.readdirSync(`${PD}/${d}`); } catch {}
    for (const f of fsx.filter((x) => x.endsWith('.sent'))) {
      const b = f.slice(0, -5); if (fsx.includes(`${b}.running`) || fsx.includes(`${b}.done`)) continue;
      const w = (rd(`${PD}/${d}/${f}`).match(/^WAIT_LOG='([^']*)'/m) || [])[1]; try { if (!w || new RegExp(w, 'm').test(log)) ready++; } catch {}
    }
  }
  let x20 = 0; try { for (const f of localHost) if (localLane(rd(`${HQ}/${f}`), enabled) === 'x20') x20++; } catch {}
  fs.appendFileSync(`${PD}/util.log`, `UTIL ${new Date().toLocaleString("sv-SE").slice(0, 16).replace(" ", "T")} vps1=${cnt('box/queue-vps', /\.running$/)}/5 vps2=${cnt('box/queue-vps2', /\.running$/)}/12 lap=${cnt('box/queue2', /\.running$/)}/2 host=${localHost.length - x20}/8 x20=${x20} ready=${ready}${enabled ? ` mac=${macRun}/1` : ''}\n`);
};
for (;;) {
  try {
    const log = rd(L);
    if (Date.now() - lastUtil >= 15 * 60000) { lastUtil = Date.now(); try { utilSample(log); } catch {} }
    // 06/11: bất biến dây chuyền (selfcheck --quick: WAIT_LOG VPS↔laptop, làn host treo, tiến trình thiết yếu) mỗi 30 phút
    if (Date.now() - lastSelf >= 30 * 60000) { lastSelf = Date.now();
      let out = ''; try { out = execFileSync('node', [`${HPW.HPW_SCRIPT_PD}/selfcheck.mjs`, '--quick', ...(HPW.HPW_DRY_RUN ? ['--dry'] : [])], { encoding: 'utf8', windowsHide: true, timeout: macEnabled(PD) ? 360000 : 180000 }); } catch (e) { out = String(e.stdout || '');
        // 07/11 (§8e #56): selfcheck lỗi cú pháp từ 06/11 ~20h ⇒ không in "✗", không ai biết suốt ~17 giờ. Chết mà không in kết luận ⇒ STALL.
        if (!/^(✓|✗) /m.test(out)) stall('selfcheck-crash', `selfcheck CHẾT (exit ${e.status ?? '?'}): ${String(e.stderr || e.message).split('\n').find((x) => /Error|error/.test(x)) || 'không rõ'} — sửa phaseD/selfcheck.mjs`); }
      for (const l of out.split('\n').filter((x) => x.startsWith('✗ '))) stall(`self:${l}`, `selfcheck ${l.slice(2)}`); }
    // proc
    const ps = procs();
    // live list kept verbatim (incl. boxq-laptop, which the shared essentialDaemons() list lacks) + OPS2: gpusmoke/twinauto, macq only when enabled
    if (ps !== null) for (const [name, re] of [['vpssync', /vpssync\.sh/], ['vpssync2', /vpssync2\.sh/], ['overflow', /overflow\.mjs/],['hostq', /hostq\.sh/], ['boxq-laptop', /boxq\.sh/], ['depsd', /depsd\.mjs/], ['advwatch', /advwatch\.mjs/], ['x20_pace', /x20_pace\.mjs/], ['specq', /specq\.mjs/],
      ['gpusmoke', /gpusmoke\.mjs/], ['twinauto', /twinauto\.mjs/], ...(macEnabled(PD) ? [['macq', /macq\.mjs/]] : [])].filter(([name]) => name !== 'x20_pace' || HPW.HPW_LOCAL_MAC !== '1' || fs.existsSync(HPW.HPW_CODEX_X20)))
      if (hold(`proc:${name}`, !re.test(ps), 6)) stall(`proc:${name}`, `proc ${name} không chạy`);
    const macWatch = HPW.HPW_DRY_RUN ? {} : superviseMac(PD, ps);
    if (macWatch.issue) stall('mac-start', macWatch.issue);
    // logsync (05/11, bài học: vpssync dừng chép nhật ký VPS ở dòng BOXQ_DONE của việc Claude đã dừng tay ⇒ 1,5 giờ không ai thấy X0aF xong):
    // còn dòng chờ chép (state/new.log khác rỗng) mà con trỏ "off" không đổi 15 phút ⇒ STALL
    for (const [name, st] of [['vps', `${PD}/box/vpssync.state`], ['vps2', `${PD}/box/vpssync2.state`]]) {
      const off = rd(`${st}/off`).trim(), pending = rd(`${st}/new.log`).trim().length > 0;
      const k = `logsync:${name}`, key = `${k}:${off}`;
      if (!since.has(key)) for (const x of [...since.keys()]) if (x.startsWith(`${k}:`)) since.delete(x);
      if (hold(key, pending, 15)) stall(k, `logsync ${name}: nhật ký VPS không về laptop (con trỏ kẹt ở dòng ${off}; xem dòng BOXQ_DONE đầu tiên trong ${st}/new.log)`);
    }
    // deps
    let rules = {}; try { rules = JSON.parse(rd(`${PD}/deps.json`)); } catch {}
    for (const [job, deps] of Object.entries(rules)) {
      if (new RegExp(`^DEPS_OK ${job} `, 'm').test(log)) { since.delete(`deps:${job}`); continue; }
      // 05/11: depsd giữ có chủ đích (chờ việc tiếp nối <tag>FU, ghi DEPS_WAIT_FU) hoặc thiếu hợp đồng (STALL contract) ⇒ không phải depsd chết
      const waitFu = new RegExp(`^(DEPS_WAIT_FU|STALL contract) ${job}:`, 'm').test(log);
      const ok = !waitFu && deps.every((d) => new RegExp(`^NOIBO_MERGED ${d}(?:c|F|B)* \\S+`, 'm').test(log));
      if (hold(`deps:${job}`, ok, 10)) stall(`deps:${job}`, `deps ${job}: mọi gói phụ thuộc đã gộp mà chưa có DEPS_OK (depsd?)`);
    }
    // vps (VPS1: 5 hộp, dòng "(vps)"; VPS2 từ 05/11: ~9 hộp, dòng "(vps2)")
    for (const [name, dir, max, suf] of [['vps', QV, 5, 'vps'], ['vps2', `${PD}/box/queue-vps2`, 17, 'vps2']]) {
      if (!fs.existsSync(dir)) continue;
      const files = fs.readdirSync(dir), running = files.filter((f) => f.endsWith('.running')).length;
      const ready = files.filter((f) => f.endsWith('.sent')).map((f) => f.replace(/\.sent$/, '')).filter((b) => !files.includes(`${b}.running`) && !files.includes(`${b}.done`))
        .filter((b) => { const w = (rd(`${dir}/${b}.sent`).match(/^WAIT_LOG='([^']*)'/m) || [])[1]; return !w || new RegExp(w, 'm').test(log); });
      const lastStart = [...log.matchAll(new RegExp(`^BOXQ_START \\S+ (\\d\\d:\\d\\d) .*\\(${suf}\\)$`, 'gm'))].pop();
      if (hold(name, running < max && ready.length > 0 && hhmmAge(lastStart && lastStart[1]) >= 20, 5)) stall(name, `${name} chạy ${running}/${max} hộp, ${ready.length} việc sẵn sàng (${ready.slice(0, 4).join(' ')}) mà không mở hộp (PAUSE? LOWUSD? trần RAM?)`);
    }
    // host
    const enabled = macEnabled(PD), hfiles = fs.readdirSync(HQ);
    const hrun = hfiles.filter(f => f.endsWith('.running') && localJob(rd(`${HQ}/${f}`), enabled)).length;   // live: every local .running (x20 too)
    let pace = { cap: 1 }; try { pace = JSON.parse(rd(`${PD}/x20_pace.json`)); } catch {}
    const x20run = (() => { try { return fs.readdirSync(`${PD}/x20_runs`).length; } catch { return 0; } })();
    for (const f of hfiles.filter((x) => x.endsWith('.job'))) {
      const j = rd(`${HQ}/${f}`); if (!localJob(j, enabled)) continue;
      const after = (j.match(/^AFTER='([^']*)'/m) || [])[1], x20 = /^CODEX=x20/m.test(j);
      const ok = (!after || new RegExp(after, 'm').test(log)) && hrun < 6 && !(x20 && x20run >= pace.cap);
      if (hold(`host:${f}`, ok, 20)) stall(`host:${f}`, `host ${f} đủ điều kiện mà chưa chạy (hostq?)`);
    }
    // review
    // lượt soát mồ côi: state/<tag>.running mà không còn tiến trình advreview cho tag đó (05/11: E3/E8/PERF1F chết lúc khởi động lại
    // advwatch, tệp .running chặn soát lại 8 giờ và chiếm một suất soát)
    if (ps !== null) for (const f of fs.readdirSync(`${HPW.HPW_WORK}/advreview/state`).filter((x) => x.endsWith('.running'))) {
      const tag = f.replace(/\.running$/, ''), live = new RegExp(`advreview\\.mjs.*args[/\\\\](?:[a-z]+-)?${tag}\\.json`).test(ps);
      if (hold(`orphan:${tag}`, !live, 10)) stall(`orphan:${tag}`, `review-orphan ${tag}: state/${tag}.running mà không có tiến trình advreview (xoá tệp để soát lại)`);
    }
    // log chỉ có giờ:phút (không ngày) ⇒ chỉ xét dòng xong ghi SAU khi bộ canh khởi động; đếm 25 phút từ lúc thấy dòng
    // 06/11 (§8e #30): hậu tố "(vps2)" trước đây KHÔNG khớp "( \(vps\))?$" ⇒ mọi việc VPS2 chưa từng được canh
    for (const m of log.slice(OFF0).matchAll(/^(BOXQ_DONE|HOSTQ_DONE) (\S+) rc=([01])\b.*?(\d\d:\d\d)( \([a-z0-9]+\))?(?: lane=mac[^\n]*)?$/gm)) {
      const tag = m[1] === 'BOXQ_DONE' ? m[2].replace(/^\d[a-z0-9]*-/, '') : m[2];
      // 05/11: bản song song (twin) hay việc đặc tả bị giữ có chủ đích (state/<tag>.done = "held…") không phải lỗi soát
      const held = (() => { try { return fs.readFileSync(`${HPW.HPW_WORK}/advreview/state/${tag}.done`, 'utf8').startsWith('held'); } catch { return false; } })();
      const seen = held || new RegExp(`^(ADV_START ${tag}[ +]|NOIBO_MERGED ${tag} |ADV_SKIP ${tag}[ +]|HOSTQ_CONTINUE ${tag} |ADV_DONE ${tag} )`, 'm').test(log);
      // 06/11 (§8e #28): việc hộp bị TỪ CHỐI lúc nhập (rc=1, "reject" trong log) không có nhánh box/<tag> ⇒ advwatch bỏ qua lặng lẽ; G14/G6a/G16a
      // nằm 5–9 giờ. Báo NGAY (không chờ 25 phút) bằng STALL reject — bộ đánh thức gom của Claude bắt dòng này.
      if (!seen && m[1] === 'BOXQ_DONE') {
        const lg = ['box/queue-vps', 'box/queue-vps2', 'box/queue2'].map((q) => { try { return fs.readFileSync(`${PD}/${q}/${m[2]}.log`, 'utf8'); } catch { return ''; } }).join('');
        const rj = (lg.match(/"reject": "((?:[^"\\]|\\.)*)"/) || [])[1];
        if (m[3] === '1' && rj) { stall(`reject:${tag}`, `reject ${tag}: ${rj.slice(0, 160)} (sửa luật nhập rồi box_codex --reimport <lượt> --repo hp-world, hoặc xếp lại)`); continue; }
        // 06/11 (§8e #30): hộp chết trước/giữa lượt (thiếu nhánh nền, relay ngắt) ⇒ rc=1 không có reject; xong mà không có nhánh ⇒ advwatch bỏ qua lặng lẽ
        const err = (lg.match(/box_codex: Error: ([^\n]{0,140})/) || [])[1];
        // 07/11: ok:false nhưng ĐÃ có nhánh box/<tag> (hết giờ sau khi commit — G5dB, G4dFU, G3hF, G5eFU) thì advwatch soát nhánh đó; không đánh thức
        if (m[3] === '1' && (err || (/"ok": false/.test(lg) && !/"branch": "box\//.test(lg)))) { stall(`boxfail:${tag}`, `boxfail ${m[2]}: ${err || 'ok:false, không có kết quả'} (sửa gốc rồi box/requeue.sh <làn> ${m[2]}; bỏ hẳn: ghi ADV_SKIP ${tag})`); continue; }
        if (lg && /"branch": null/.test(lg)) { stall(`nobranch:${tag}`, `nobranch ${m[2]}: xong mà không có nhánh box/${tag} (đọc "last" trong log; xếp lại hoặc ADV_SKIP ${tag})`); continue; }
      }
      if (hold(`review:${tag}`, !seen, 25)) stall(`review:${tag}`, `review ${tag} xong lúc ${m[4]} mà chưa được soát (advwatch?)`);
    }
    // apinew rate limit (05/11, chủ dự án hỏi "có cần xin thêm rpm không"): mỗi 30 phút đếm lỗi 429/capacity trong hộp đang chạy ở hai VPS
    // (/srv/hp/rl_count.sh); tăng ≥ 20 lỗi 429 hoặc ≥ 10 capacity trong 30 phút ⇒ STALL apinew-rate (cân nhắc xin thêm RPM / đổi sang sol).
    if (Date.now() - (globalThis.rlAt || 0) >= 1800e3) {
      globalThis.rlAt = Date.now(); globalThis.rlPrev ??= {};
      for (const [name, port, host] of [['vps1', '26266', '103.161.17.27'], ['vps2', '6032', '160.22.106.84']]) {
        let out = ''; try { if (HPW.HPW_DRY_RUN) continue; out = execFileSync('ssh', ['-i', `${HPW.HPW_SSH_KEY}`, '-p', port, '-o', 'BatchMode=yes', '-o', 'ConnectTimeout=20', `root@${host}`, 'bash /srv/hp/rl_count.sh'], { encoding: 'utf8', windowsHide: true, timeout: 120000 }); } catch { continue; }
        const [n, r, c] = out.trim().split(/\s+/).map(Number), p = globalThis.rlPrev[name] || { r, c };
        if (r - p.r >= 20 || c - p.c >= 10) stall(`rate:${name}`, `apinew-rate ${name}: +${r - p.r} lỗi 429, +${c - p.c} capacity trong 30 phút (${n} hộp) — cân nhắc xin thêm RPM`);
        globalThis.rlPrev[name] = { r, c };
      }
    }
  } catch (e) { console.log(`${hm()} lỗi: ${e.message}`); }
  if (HPW.HPW_ONCE) break;
  await new Promise((r) => setTimeout(r, 300000));
}
