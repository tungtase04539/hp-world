import * as HPW from '../phaseD/env.mjs';
// twinpick.next.mjs — BẢN KẾ của twinpick.mjs (08/11/2026). CẦN KHỞI ĐỘNG LẠI: dừng tiến trình "node twinpick.mjs" đang chạy (đúng PID),
// chép đè twinpick.next.mjs → twinpick.mjs, chạy lại "node twinpick.mjs" trong advreview/. Không đổi định dạng twins.json/state.
// "Bản nào đạt trước thì dùng" cho cặp chạy song song A/B (05/11, chủ dự án: "đốt tốt hơn càng tốt, cái tôi cần là tốc độ").
// Cặp trong advreview/twins.json: [["G0bF","G0bFB"], ...]. B được giữ từ đầu: state/<B>.done = "held" (advwatch bỏ qua).
// Luật cũ (giữ nguyên):
// - Một bản đã gộp ⇒ giữ bản kia (state/<other>.done = "held:twin-won-…") — không bao giờ gộp trùng.
// - A soát xong mà KHÔNG gộp (ADV_DONE A, không NOIBO_MERGED A) ⇒ thả B khi B xong hộp.
// - B xong hộp TRƯỚC A ⇒ thả B ngay nếu A không đang soát; A bị giữ ("held:B-first") tới khi B có kết quả soát.
// Luật mới 08/11:
// (1) A MẤT: dòng BOXQ_DONE/HOSTQ_DONE CUỐI của A có rc ≥ 2 (hộp hỏng/bị giết 137 — advwatch bỏ qua rc > 1 nên KHÔNG BAO GIỜ có
//     ADV_DONE A; HOSTQ có "STATUS:" vẫn được soát nên không tính) và sau đó không có BOXQ_START/HOSTQ_START A ⇒ thả B khi B xong hộp
//     rc ≤ 1 ("TWIN_RELEASE B A-lost"). Trước đây B bị giữ mãi (nhánh "B-first" không chạy vì A đã có DONE). Cả hai mất ⇒ một dòng
//     "TWIN_BOTH_LOST A B" cho Claude điều phối.
// (2) GỘP THEO CHUỖI: chuỗi A = A | A[cF](c|F|B)* (vòng sửa của A), chuỗi B = B(c|F|B)*. Một chuỗi gộp ⇒ giữ B/A và MỌI tag của chuỗi kia
//     thấy trong nhật ký (QUEUED/BOXQ_*/HOSTQ_*/TWIN_AUTO) — vd XB5b1F gộp thì XB5b1B, XB5b1BF bị giữ. Cả hai chuỗi đều gộp ⇒ một dòng
//     "TWIN_DOUBLE_MERGE <tagA> <tagB>" (không tự sửa). Chuỗi FU (phần 2 sau khi gộp) không thuộc chuỗi thay thế.
// (3) NHỊP SỐNG: mỗi vòng ghi advreview/twinpick.alive.json {caps:["A-lost","chain"], at, pid} — twinauto.mjs chỉ xếp song sinh khi thấy
//     nhịp này (< 10 phút) để không xếp B mà twinpick cũ có thể giữ mãi.
// Chạy nền: node twinpick.mjs (sau khi chép đè). Một vòng để thử: node twinpick.next.mjs --once. Thử: node --test twinpick.next.test.mjs
// Biến môi trường chỉ để thử: TWINPICK_DIR (thư mục advreview), TWINPICK_LOG (final_gate.log).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const CAPS = ['A-lost', 'chain'];
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const hm = () => new Date().toTimeString().slice(0, 5);
const rd = (f) => { try { return fs.readFileSync(f, 'utf8'); } catch { return ''; } };

export function paths(dir = process.env.TWINPICK_DIR || `${HPW.HPW_WORK}/advreview`, log = process.env.TWINPICK_LOG || `${HPW.HPW_WORK}/phaseD/final_gate.log`) {
  return { D: dir, ST: `${dir}/state`, L: log, twins: `${dir}/twins.json`, alive: `${dir}/twinpick.alive.json` };
}

// chuỗi thay thế của mỗi bên (không gồm FU)
export const chainA = (A) => new RegExp(`^${esc(A)}(?:[cF](?:c|F|B)*)?$`);
export const chainB = (B) => new RegExp(`^${esc(B)}(?:c|F|B)*$`);

// đọc nhật ký một lần: tag đã gộp, tag đã thấy, DONE/START cuối của mỗi tag
export function indexLog(log) {
  const merged = new Set(), seen = new Set(), advDone = new Set(), lastDone = new Map(), lastStart = new Map(), lines = new Set();
  const TAG = '(?:\\d[a-z0-9]*-)?([A-Za-z0-9][A-Za-z0-9._-]*)';
  const reDone = new RegExp(`^(BOXQ|HOSTQ)_DONE ${TAG} rc=(\\d+)(.*)$`), reStart = new RegExp(`^(?:BOXQ|HOSTQ)_START ${TAG}\\s`);
  String(log).split('\n').forEach((raw, i) => {
    const line = raw.replace(/\r$/, ''); let m;
    if ((m = line.match(/^NOIBO_MERGED (\S+) /))) { merged.add(m[1]); seen.add(m[1]); }
    else if ((m = line.match(/^ADV_DONE (\S+) /))) advDone.add(m[1]);
    else if ((m = line.match(reDone))) { lastDone.set(m[2], { i, rc: Number(m[3]), lane: m[1], rest: m[4] }); seen.add(m[2]); }
    else if ((m = line.match(reStart))) { lastStart.set(m[1], i); seen.add(m[1]); }
    else if ((m = line.match(/^QUEUED ([A-Za-z0-9][A-Za-z0-9._-]*) from /))) seen.add(m[1]);
    else if ((m = line.match(/^TWIN_AUTO (\S+) -> (\S+) /))) { seen.add(m[1]); seen.add(m[2]); }
    if ((m = line.match(/^(TWIN_BOTH_LOST|TWIN_DOUBLE_MERGE) (\S+) (\S+)/))) lines.add(`${m[1]} ${m[2]} ${m[3]}`);
  });
  return { merged, seen, advDone, lastDone, lastStart, lines };
}
export const boxDone = (ix, t) => ix.lastDone.has(t);
// hộp hỏng không ai soát: DONE cuối rc ≥ 2 (HOSTQ có STATUS: vẫn được advwatch soát), chưa chạy lại sau đó
export function lost(ix, t) {
  const d = ix.lastDone.get(t);
  if (!d || d.rc < 2 || (d.lane === 'HOSTQ' && /STATUS:/.test(d.rest))) return false;
  const s = ix.lastStart.get(t);
  return !(s !== undefined && s > d.i);
}
const firstMerged = (ix, re) => [...ix.merged].find((t) => re.test(t)) || null;

// một vòng: trả về danh sách hành động đã làm (để thử)
export function step(p = paths(), { now = Date.now() } = {}) {
  const acts = [];
  const log = rd(p.L); let pairs = []; try { pairs = JSON.parse(rd(p.twins)); } catch {}
  const ix = indexLog(log);
  const stateOf = (t) => rd(`${p.ST}/${t}.done`);
  const held = (t) => stateOf(t).startsWith('held');
  const running = (t) => fs.existsSync(`${p.ST}/${t}.running`);
  const append = (s) => { fs.appendFileSync(p.L, `${s} ${hm()} (twinpick)\n`); acts.push(s); };
  const hold = (t, why) => { if (!fs.existsSync(`${p.ST}/${t}.done`) && !running(t)) { fs.mkdirSync(p.ST, { recursive: true }); fs.writeFileSync(`${p.ST}/${t}.done`, `held:${why}`); append(`TWIN_HOLD ${t} ${why}`); } };
  const release = (t, why) => { if (held(t)) { fs.rmSync(`${p.ST}/${t}.done`); append(`TWIN_RELEASE ${t} ${why}`); } };
  const once = (kind, a, b, extra) => { if (!ix.lines.has(`${kind} ${a} ${b}`)) { ix.lines.add(`${kind} ${a} ${b}`); append(`${kind} ${a} ${b} ${extra}`); } };
  for (const pr of Array.isArray(pairs) ? pairs : []) {
    if (!Array.isArray(pr) || pr.length !== 2) continue;
    const [A, B] = pr; if (typeof A !== 'string' || typeof B !== 'string') continue;
    const reA = chainA(A), reB = chainB(B);
    const mA = firstMerged(ix, reA), mB = firstMerged(ix, reB);
    if (mA && mB) { once('TWIN_DOUBLE_MERGE', mA, mB, '— cả hai chuỗi song sinh đã gộp, Claude soát trùng'); continue; }
    if (mA) { hold(B, `twin-won-${mA}`); for (const t of ix.seen) if (t !== B && reB.test(t)) hold(t, `twin-won-${mA}`); continue; }
    if (mB) { hold(A, `twin-won-${mB}`); for (const t of ix.seen) if (t !== A && reA.test(t)) hold(t, `twin-won-${mB}`); continue; }
    if (ix.advDone.has(A)) { if (boxDone(ix, B)) release(B, 'A-not-merged'); continue; }
    if (lost(ix, A)) {
      if (lost(ix, B)) { once('TWIN_BOTH_LOST', A, B, `— cả hai hộp rc ≥ 2 (A rc=${ix.lastDone.get(A).rc}, B rc=${ix.lastDone.get(B).rc}), cần làm lại`); continue; }
      if (boxDone(ix, B)) release(B, 'A-lost');
      continue;
    }
    if (boxDone(ix, B) && !boxDone(ix, A) && !running(A)) { hold(A, 'B-first'); release(B, 'B-finished-first'); continue; }
    if (ix.advDone.has(B) && !ix.merged.has(B) && held(A) && stateOf(A) === 'held:B-first') release(A, 'B-not-merged');
  }
  try { fs.writeFileSync(p.alive, JSON.stringify({ caps: CAPS, at: now, pid: process.pid, src: 'twinpick.next.mjs 08/11' })); } catch {}
  return acts;
}

async function main() {
  const argv = process.argv.slice(2);
  if (argv.includes('--help') || argv.includes('-h')) { console.log('node twinpick.mjs [--once]'); return 0; }
  if (argv.some((a) => a !== '--once')) { console.error(`twinpick: tham số lạ ${argv.join(' ')}`); return 2; }
  const p = paths();
  if (argv.includes('--once')) { console.log(JSON.stringify(step(p))); return 0; }
  for (;;) {
    try { step(p); } catch (e) { console.log(`${hm()} lỗi: ${e.message}`); }
    await new Promise((r) => setTimeout(r, 60000));
  }
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main().then((c) => { if (c !== undefined) process.exitCode = c; });
