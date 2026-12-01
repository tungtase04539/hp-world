import * as HPW from './env.mjs';
// depsweep.mjs — tìm luật deps.json chờ một tên KHÔNG BAO GIỜ thoả (chưa gộp, không có luật, không có việc trong hàng) — 06/11/2026.
// Bài học G16a/b ← "G0". Chạy tay: node depsweep.mjs ; selfcheck gọi nó.
import fs from 'node:fs';
const PD = HPW.HPW_PD;
const lg = fs.readFileSync(`${PD}/final_gate.log`, 'utf8'), rules = JSON.parse(fs.readFileSync(`${PD}/deps.json`, 'utf8'));
const QDIRS = ['box/queue-vps', 'box/queue-vps2', 'box/queue2', 'jobs/queue'].map((d) => `${PD}/${d}`);
const files = QDIRS.flatMap((q) => { try { return fs.readdirSync(q); } catch { return []; } });
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const queuedVariant = (d) => files.some((f) => new RegExp(`^\\d+[a-z0-9]*-${esc(d)}(?:c|F|B)*\\.`).test(f));
const merged = (d) => new RegExp(`^NOIBO_MERGED ${esc(d)}(?:c|F|B)* `, 'm').test(lg);
export const unknownDeps = () => {
  const bad = [];
  for (const [j, ds] of Object.entries(rules)) {
    if (new RegExp(`^DEPS_OK ${esc(j)} `, 'm').test(lg)) continue;
    for (const d of ds) {
      const drafted = ['job.draft', 'job.hold'].some((s) => fs.existsSync(`${PD}/jobs/phaseE/${d}.${s}`));   // 07/11: nháp/hold đợt khác = có thật (specq cùng luật)
      if (!rules[d] && !merged(d) && !queuedVariant(d) && !drafted) bad.push(`${j}←${d}`);
      // 06/11 (§8e #30): tên "ô dù" của một nhóm gói có chữ cái (G21 ← "G16" trong khi gói thật là G16a–d): hậu tố tiếp nối "c" làm G16c trông
      // như biến thể của G16 ⇒ lọt kiểm, và G16c gộp một mình là mở khoá G21 sớm. Tên d mà d+"a" là gói thật ⇒ phải liệt kê từng gói.
      else if (!rules[d] && !merged(d) && (rules[`${d}a`] || merged(`${d}a`) || new RegExp(`^DEPS_OK ${esc(d)}a `, 'm').test(lg))) bad.push(`${j}←${d} (tên ô dù — ghi rõ ${d}a, ${d}b…)`);
    }
  }
  return bad;
};
// 06/11 (§8e #37): "dấu chờ chết" — việc chưa chạy (hộp: .sent/.job chưa .done/.running; host: .job) chờ một dòng log mà KHÔNG AI sinh ra:
// DEPS_OK X không có luật deps.json (G16bFU, G16dFU, X0dFU), NOIBO_MERGED X mà X chưa từng xếp/gộp, hoặc dấu tự đặt (P0_OK G15a) chưa đăng ký
// người ghi trong manual_markers.json ({"<dấu> <id>": "ai ghi / vì sao"}). Dấu đã có trong log thì bỏ qua.
export const deadWaits = () => {
  const bad = [], seen = new Set();
  let manual = {}; try { manual = JSON.parse(fs.readFileSync(`${PD}/manual_markers.json`, 'utf8')); } catch {}
  for (const q of QDIRS) {
    let fl = []; try { fl = fs.readdirSync(q); } catch { continue; }
    for (const f of fl.filter((x) => /\.(sent|job)$/.test(x))) {
      const b = f.replace(/\.(sent|job)$/, ''); if (fl.includes(`${b}.done`) || fl.includes(`${b}.running`)) continue;
      // 07/11 (§8e #54): dấu KHÔNG có id (AFTER='^A20_STORAGE_READY ', '^AV_READY ') trước đây bị bỏ qua ⇒ A20 chờ 7 ngày không ai báo
      const s = fs.readFileSync(`${q}/${f}`, 'utf8'), w = (s.match(/^(?:WAIT_LOG|AFTER)='\^([A-Za-z0-9_]+) ?([A-Za-z0-9._-]*)/m) || []);
      if (!w[1]) continue;
      const [, kind, id] = w, key = id ? `${kind} ${id}` : kind; if (seen.has(`${b}|${key}`)) continue; seen.add(`${b}|${key}`);
      if (new RegExp(`^${esc(kind)} ${esc(id)}`, 'm').test(lg)) continue;   // đã thoả (biến thể hậu tố cũng tính qua regex gốc của việc)
      if (kind === 'DEPS_OK') { if (!rules[id]) bad.push(`${b} chờ DEPS_OK ${id} mà deps.json không có luật "${id}"`); continue; }
      if (kind === 'NOIBO_MERGED') { const base = id.replace(/\[.*$/, ''); if (!rules[base] && !queuedVariant(base) && !merged(base)) bad.push(`${b} chờ NOIBO_MERGED ${base}: chưa từng xếp/gộp`); continue; }
      if (kind === 'APPROACH_OK') { if (!fs.existsSync(`${PD}/jobs/SPEC_${id}.md`)) bad.push(`${b} chờ APPROACH_OK ${id} mà không có SPEC_${id}`); continue; }
      if (!manual[key]) bad.push(`${b} chờ dấu tay "${key}" chưa có người ghi (thêm vào manual_markers.json hoặc giao việc ghi nó)`);
    }
  }
  return bad;
};
// 06/11 (§8e #47): việc hỏng (rc≠0) mà KHÔNG có lượt sau / gộp / ADV_SKIP / ABANDON — 216-G6e rc=2 (thiếu RAM) nằm 10 giờ chặn G6f, G6g
// (stallwatch chỉ báo rc=1, waker lúc đó chưa lưu vị trí). Đóng hẳn một việc: ghi "ABANDON <tag> <lý do>" vào final_gate.log.
// 10/11: soát xong (ADV_DONE rc=0) mà > 3 giờ không gộp / không vòng sửa / không đóng — NX02/03/04/09/14 nằm 31 giờ vì máy chậm + hết hạn khoá.
export const reviewedNotClosed = (hours = 3) => {
  const lines = lg.split('\n'), out = [], now = new Date(), seen = new Set();
  for (let i = lines.length - 1; i >= 0; i--) {
    const m = lines[i].match(/^ADV_DONE (\S+) rc=0 .*?(\d{1,2}):(\d{2})/); if (!m || seen.has(m[1])) continue; seen.add(m[1]);
    if (/^(SPEC_|SPECCHK_|PLAN_|AUDIT|MACKIT|LMAUDIT|OPS\d|MACT)/.test(m[1])) continue;   // việc chỉ viết đặc tả/báo cáo: không gộp
    if (fs.existsSync(`${PD}/jobs/${m[1]}-REJECT.md`)) continue;                            // đã loại (quyết định A)
    const tag = esc(m[1]), after = lines.slice(i + 1).join('\n');
    if (new RegExp(`^HOLD ${tag}(c|F|B|FU)*\\b`, 'm').test(after)) continue;               // giữ có chủ ý (NX28F chờ gpusmoke)
    if (new RegExp(`^(NOIBO_MERGED|REDO_NEEDED|ABANDON|ADV_SKIP|FU_NONBLOCKING) ${tag}(c|F|B|FU)*\\b|^(VPS2?_SENT|BOXQ_START|QUEUED|HOSTQ_START) \\S*${tag}(c|F|B|FU)+\\b`, 'm').test(after)) continue;
    if (new RegExp(`^NOIBO_MERGED ${tag}\\b`, 'm').test(lg)) continue;
    const t = new Date(now); t.setHours(+m[2], +m[3], 0, 0); if (t > now) t.setDate(t.getDate() - 1);
    if ((now - t) / 3600e3 >= hours && lines.length - i < 3000) out.push(`${m[1]} (soát xong ${m[2]}:${m[3]})`);
  }
  return out;
};
export const orphanFails = (grace = 40) => {
  const lines = lg.split('\n'), out = [];
  lines.forEach((l, i) => {
    const m = l.match(/^(?:BOXQ|HOSTQ)_DONE (\S+) rc=(\d+)/); if (!m || m[2] === '0' || i > lines.length - grace) return;
    const b = m[1].replace(/\.job$/, ''), tag = esc(b.replace(/^\d+[a-z0-9]*-/, ''));
    // vòng sửa F / bản B của chính việc đó (G5dB rc=1 → G5dBF chạy) cũng là đã xử lí
    // 09/11: vòng sửa đã gửi VPS (VPS2_SENT …-<tag>F) hoặc xếp bằng redo (QUEUED <tag>…) cũng là đã xử lí (CIFIX7 báo nhầm khi CIFIX7F chờ hộp)
    const re = new RegExp(`^(?:(?:BOXQ|HOSTQ)_START \\S*${tag}(?:c|F|B)*\\b|VPS2?_SENT \\S*-${tag}(?:c|F|B|FU)+\\.job|QUEUED ${tag}(?:c|F|B)+ |REQUEUED \\S*${tag}\\b|NOIBO_MERGED ${tag}(?:c|F|B)* |ADV_SKIP ${tag}\\b|ABANDON ${tag}\\b)`);
    const after = lines.slice(i + 1), inReview = after.some((x) => new RegExp(`^ADV_START ${tag} `).test(x)) && !after.some((x) => new RegExp(`^ADV_DONE ${tag} `).test(x));
    if (!inReview && !after.some((x) => re.test(x))) out.push(`${b} (dòng ${i + 1})`);   // đang soát (ADV_START chưa ADV_DONE) thì chờ
  });
  return out;
};
if (process.argv[1] && process.argv[1].endsWith('depsweep.mjs')) { const b = unknownDeps(), d = deadWaits(), o = orphanFails(); console.log(b.length ? `UNKNOWN: ${b.join(', ')}` : 'all deps known'); console.log(d.length ? `DEAD WAITS:\n  ${d.join('\n  ')}` : 'no dead waits'); console.log(o.length ? `ORPHAN FAILS:\n  ${o.join('\n  ')}` : 'no orphan fails'); }
