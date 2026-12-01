import * as HPW from './env.mjs';
// depsd.mjs — tự ghi "DEPS_OK <việc> <giờ> (...)" vào final_gate.log khi MỌI việc phụ thuộc đã gộp (NOIBO_MERGED <tag> với tag = tên gốc
// hoặc bản sửa/làm tiếp: <tag>F, <tag>c, <tag>cF…). Luật trong phaseD/deps.json: { "REL2": ["ACT1","A14","REL1"], ... }. Chạy nền: node depsd.mjs
// (04/11/2026: thay việc Claude ghi tay — 04/11 A14 mở trễ 1 giờ 36 phút vì chờ Claude ghi DEPS_OK.)
// 05/11 CỔNG HỢP ĐỒNG (bài học G0b: G0a2 gộp mà thiếu 3 hợp đồng ⇒ G0b chạy 11 phút rồi NO-GO, mất ~4 giờ đường găng): đặc tả của việc ghi
// các dòng "REQUIRES: <đường dẫn trong repo> :: <regex>" (RULES_SPEC.md). Phụ thuộc đã gộp nhưng noibo CHƯA có đủ ⇒ KHÔNG ghi DEPS_OK,
// ghi "STALL contract <việc>: …" (tối đa 1 lần/giờ/việc) để Claude mở việc bổ sung hợp đồng trước, không đốt một lượt chạy.
// 08/11 (depsd.next): điều kiện tiên quyết kiểm bằng máy qua precheck.mjs — thêm REQUIRES_NOT: <path> :: <regex> (KHÔNG được khớp trên noibo)
// và REQUIRES_LOG: <regex> (phải khớp final_gate.log); đặc tả tìm theo specFor (jobs/<tag>.md, không có thì --task-file của việc trong hàng,
// vd XB10bF → XB10b.md — trước đây việc tag F dùng đặc tả gốc bỏ qua cổng hợp đồng). DEPSD_PD/DEPSD_REPO chỉ để kiểm thử.
// Dòng STALL dưới đây chép lại regex hợp đồng vào nhật ký: precheck chỉ nhận REQUIRES_LOG neo ^<MỐC> và bỏ dòng STALL/DEPS_WAIT_FU khi xét,
// nên STALL của chính depsd không bao giờ tự mở cổng (sửa 08/11).
import fs from 'node:fs'; import { checkPreconditions, specFor } from './precheck.mjs';
const PD = process.env.DEPSD_PD || HPW.HPW_PD, L = `${PD}/final_gate.log`, R = `${PD}/deps.json`, REPO = process.env.DEPSD_REPO || `${HPW.HPW_REPO}`;
const hm = () => new Date().toTimeString().slice(0, 5);
const lastWarn = new Map();
const requiresMissing = (job, log) => {
  const f = specFor(job, PD); let spec = ''; try { spec = fs.readFileSync(f, 'utf8'); } catch { return []; }
  return checkPreconditions(spec, { log, repo: REPO }).miss;
};
// 05/11 CỔNG VIỆC TIẾP NỐI (bài học G0bF: gộp Phần 1, Phần 2 sang G0bFFU, depsd vẫn mở 8 gói ⇒ G2/G10/G20 chạy thiếu móc, phải dừng):
// phụ thuộc <tag> đã gộp nhưng còn việc <tag>FU (bất kỳ hàng nào) chưa gộp ⇒ CHƯA đủ, trừ khi soát ghi "FU_NONBLOCKING <tag>FU <lý do>".
const QDIRS = ['box/queue-vps', 'box/queue-vps2', 'box/queue2', 'box/queue', 'jobs/queue'].map((d) => `${PD}/${d}`);
const fuTags = (tag) => {
  const re = new RegExp(`^\\d+[a-z0-9]*-(${tag}(?:c|F|B)*FU)\\.(?:job|sent|running|done|moved-[a-z0-9]+)$`), out = new Set();
  for (const d of QDIRS) { let names = []; try { names = fs.readdirSync(d); } catch {} for (const f of names) { const m = f.match(re); if (m) out.add(m[1]); } }
  return [...out];
};
const fuPending = (tag, log, depth = 0) => {
  if (depth > 4) return [];
  const out = [];
  for (const fu of fuTags(tag)) {
    const mg = log.match(new RegExp(`^NOIBO_MERGED (${fu}(?:c|F|B)*) `, 'm'));
    if (mg) { out.push(...fuPending(mg[1], log, depth + 1)); continue; }
    if (new RegExp(`^FU_NONBLOCKING ${fu} `, 'm').test(log)) continue;
    // 07/11 (§8e #49): chuỗi đánh bóng đã bị bỏ có chủ ý (ADV_SKIP/ABANDON của chính FU hoặc vòng sửa F/B của nó) thì không bao giờ gộp —
    // trước đây XB7 chờ "E15FUFU gộp" mãi vì E15FUFUF bị ADV_SKIP lúc 09:15 (chặn XB10b ⇒ Gate B).
    if (new RegExp(`^(?:ADV_SKIP|ABANDON) ${fu}(?:c|F|B)*\\b`, 'm').test(log)) continue;
    out.push(fu);
  }
  return out;
};
for (;;) {
  try {
    const log = fs.readFileSync(L, 'utf8'), rules = JSON.parse(fs.readFileSync(R, 'utf8'));
    // 05/11: phải viết (\\S+) — (\S+) trong chuỗi template thành (S+), không bao giờ khớp sha ⇒ depsd chưa từng ghi được DEPS_OK nào.
    for (const [job, deps] of Object.entries(rules)) {
      if (new RegExp(`^DEPS_OK ${job} `, 'm').test(log)) continue;
      const got = deps.map((d) => (log.match(new RegExp(`^NOIBO_MERGED (${d}(?:c|F|B)*) (\\S+)`, 'm')) || [])).filter((m) => m.length);
      if (got.length !== deps.length) continue;
      // 06/11 (§8e #42): bỏ CHÍNH việc đang xét (và chuỗi FU của nó) khỏi cổng FU — luật "X0dFU ← X0d" làm X0dFU chờ chính X0dFU gộp (khoá chết)
      const fus = got.flatMap((m) => fuPending(m[1], log)).filter((fu) => fu !== job && !fu.startsWith(job));
      if (fus.length) {
        if (Date.now() - (lastWarn.get(`fu:${job}`) || 0) > 3600e3) { lastWarn.set(`fu:${job}`, Date.now()); fs.appendFileSync(L, `DEPS_WAIT_FU ${job}: chờ ${fus.join(', ')} gộp ${hm()} (depsd)\n`); }
        continue;
      }
      const miss = requiresMissing(job, log);
      if (miss.length) {
        if (Date.now() - (lastWarn.get(job) || 0) > 3600e3) { lastWarn.set(job, Date.now()); fs.appendFileSync(L, `STALL contract ${job}: phụ thuộc đã gộp nhưng noibo/nhật ký thiếu ${miss.length} điều kiện: ${miss.slice(0, 3).join(' ; ')} ${hm()} (depsd)\n`); }
        continue;
      }
      fs.appendFileSync(L, `DEPS_OK ${job} ${hm()} (${got.map((m) => `${m[1]} ${m[2]}`).join(' + ')}; depsd)\n`);
    }
  } catch (e) { console.log(`${hm()} lỗi: ${e.message}`); }
  if (HPW.HPW_ONCE) break;
  await new Promise((r) => setTimeout(r, 60000));
}
