import * as HPW from './env.mjs';
// modelwatch.mjs — so chất lượng theo model của việc hộp/host (05/11/2026, chủ dự án: "thực sự cần astra thì mới dùng … cứ 6.1 sol và terra
// thì ưu tiên" + "theo dõi quá trình nếu dùng như thế không phù hợp thì đổi về astra").
// Mỗi 2 giờ: với mọi việc đã xong (box: queue2/queue-vps/queue-vps2 *.done; host: jobs/queue *.done có MODEL=), lấy model + kết quả soát:
//   merged  = NOIBO_MERGED <tag> (gộp ngay lần đầu)     fix   = có vòng sửa <tag>F (soát mở vòng sửa)
//   reject  = jobs/<tag>-REJECT.md                       fail  = BOXQ/HOSTQ_DONE rc ≥ 2 (hỏng môi trường — không tính vào chất lượng)
// Ghi "MODEL_STATS …" vào final_gate.log; khi sol/terra có ≥ 6 việc mà tỉ lệ gộp ngay lần đầu thấp hơn astra ≥ 20 điểm % ⇒
// "STALL model <m>: … — cân nhắc đổi về astra" (bộ nghe của Claude thức). Vòng sửa F của việc sol/terra tự leo thang astra (advreview luật B).
import fs from 'node:fs';
const PD = HPW.HPW_PD, L = `${PD}/final_gate.log`;
const DIRS = [`${PD}/box/queue2`, `${PD}/box/queue-vps`, `${PD}/box/queue-vps2`, `${PD}/jobs/queue`];
const hm = () => new Date().toTimeString().slice(0, 5), rd = (f) => { try { return fs.readFileSync(f, 'utf8'); } catch { return ''; } };
const norm = (m) => (m || 'gpt-6-astra').replace(/^cx\//, '').replace(/\(.*\)$/, '');
let lastAlert = {};
const once = () => {
  const log = rd(L), stats = {}, seen = new Set();
  for (const d of DIRS) for (const f of (fs.existsSync(d) ? fs.readdirSync(d) : []).filter((x) => x.endsWith('.done'))) {
    const job = rd(`${d}/${f}`), base = f.replace(/\.done$/, '');
    const tag = (job.match(/--tag (\S+)/) || job.match(/^ID=(\S+)/m) || [])[1]; if (!tag || seen.has(tag)) continue; seen.add(tag);
    if (/(F|c|B)$/.test(tag) && !/^G0bF$/.test(tag)) continue;   // chỉ xét lượt ĐẦU của gói (vòng sửa/làm tiếp/bản B tính riêng sau)
    const model = norm((job.match(/--model (\S+)/) || job.match(/^MODEL='?([^'\n]+)'?/m) || [])[1]);
    const rc = Number((log.match(new RegExp(`^(?:BOXQ|HOSTQ)_DONE (?:\\S*-)?${tag} rc=(\\d+)`, 'm')) || [])[1] ?? -1); if (rc < 0) continue;
    const s = (stats[model] ??= { n: 0, merged: 0, fix: 0, reject: 0, fail: 0, pending: 0 });
    if (rc >= 2) { s.fail++; continue; }
    s.n++;
    if (new RegExp(`^NOIBO_MERGED ${tag} `, 'm').test(log)) s.merged++;
    else if (fs.existsSync(`${PD}/jobs/${tag}-REJECT.md`)) s.reject++;
    else if (fs.existsSync(`${PD}/jobs/${tag}F.md`)) s.fix++;
    else s.pending++;
  }
  const rate = (s) => (s && s.n - s.pending > 0 ? s.merged / (s.n - s.pending) : null);
  const line = Object.entries(stats).map(([m, s]) => `${m}: ${s.n} việc, gộp ngay ${s.merged}, vòng sửa ${s.fix}, loại ${s.reject}, chờ ${s.pending}, hỏng môi trường ${s.fail}`).join(' | ');
  fs.appendFileSync(L, `MODEL_STATS ${hm()} ${line}\n`);
  const ra = rate(stats['gpt-6-astra']);
  for (const m of ['gpt-6.1-sol', 'gpt-6.1-terra']) {
    const s = stats[m], r = rate(s);
    if (ra !== null && r !== null && s.n - s.pending >= 6 && ra - r >= 0.2 && Date.now() - (lastAlert[m] || 0) > 12 * 3600e3) {
      lastAlert[m] = Date.now();
      fs.appendFileSync(L, `STALL model ${m}: gộp ngay ${(r * 100).toFixed(0)} % vs astra ${(ra * 100).toFixed(0)} % (${s.n - s.pending} việc đã soát) — cân nhắc đổi về astra ${hm()} (modelwatch)\n`);
    }
  }
};
for (;;) { try { once(); } catch (e) { console.log(`${hm()} lỗi: ${e.message}`); } await new Promise((r) => setTimeout(r, 2 * 3600e3)); }
