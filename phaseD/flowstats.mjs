import * as HPW from './env.mjs';
// flowstats.mjs — đo thời gian từng khâu của mỗi gói từ final_gate.log (05/11/2026, "tối ưu quy trình làm việc"):
// chờ chạy (DEPS_OK/QUEUED → START), chạy hộp (START → DONE), chờ soát (DONE → ADV_START), soát (ADV_START → ADV_DONE), vòng sửa có/không.
// Log chỉ có giờ:phút ⇒ chỉ xét các dòng sau mốc --since "<chuỗi>" (mặc định lần BOXQ_UP vps đầu tiên = 04/11 tối) và coi thời gian tăng dần.
import fs from 'node:fs';
const L = `${HPW.HPW_WORK}/phaseD/final_gate.log`;
const all = fs.readFileSync(L, 'utf8').split('\n'), sinceArg = process.argv[2] || 'BOXQ_UP vps ';
let i0 = all.findIndex((l) => l.startsWith(sinceArg)); if (i0 < 0) i0 = 0;
let day = 0, prev = -1; const ev = [];
for (const l of all.slice(i0)) {
  const m = l.match(/ (\d\d):(\d\d)(?: |$)/); if (!m) continue;
  let t = +m[1] * 60 + +m[2]; if (prev >= 0 && t < prev - 180) day++; prev = t; t += day * 1440;
  ev.push({ t, l });
}
const tag = (s) => s.replace(/^\d[a-z0-9]*-/, '');
const J = {};
for (const { t, l } of ev) {
  let m;
  if ((m = l.match(/^DEPS_OK (\S+) /))) (J[m[1]] ??= {}).ready ??= t;
  else if ((m = l.match(/^(?:BOXQ|HOSTQ)_START (\S+) /))) { const k = tag(m[1]); (J[k] ??= {}).start ??= t; }
  else if ((m = l.match(/^(?:BOXQ|HOSTQ)_DONE (\S+) rc=(\d+)/))) { const k = tag(m[1]); (J[k] ??= {}).done ??= t; J[k].rc = +m[2]; }
  else if ((m = l.match(/^ADV_START (\S+?)(?:\+\S+)? /))) (J[m[1]] ??= {}).adv ??= t;
  else if ((m = l.match(/^ADV_DONE (\S+?)(?:\+\S+)? /))) (J[m[1]] ??= {}).advDone ??= t;
  else if ((m = l.match(/^NOIBO_MERGED (\S+) /))) (J[m[1]] ??= {}).merged ??= t;
}
const avg = (a) => (a.length ? Math.round(a.reduce((x, y) => x + y, 0) / a.length) : null), med = (a) => (a.length ? a.sort((x, y) => x - y)[a.length >> 1] : null);
const wait = [], run = [], revWait = [], rev = [], total = [];
for (const [k, j] of Object.entries(J)) {
  if (j.ready != null && j.start != null && j.start >= j.ready) wait.push(j.start - j.ready);
  if (j.start != null && j.done != null && j.done >= j.start && j.rc <= 1) run.push(j.done - j.start);
  if (j.done != null && j.adv != null && j.adv >= j.done) revWait.push(j.adv - j.done);
  if (j.adv != null && j.advDone != null && j.advDone >= j.adv) rev.push(j.advDone - j.adv);
  if (j.start != null && j.merged != null && j.merged >= j.start) total.push(j.merged - j.start);
}
const row = (n, a) => `${n.padEnd(34)} n=${String(a.length).padStart(3)}  TB ${String(avg(a)).padStart(4)} phút  trung vị ${String(med([...a])).padStart(4)} phút`;
console.log(row('chờ chạy (đủ điều kiện → mở hộp)', wait)); console.log(row('chạy hộp (mở → xong)', run));
console.log(row('chờ soát (xong → bắt đầu soát)', revWait)); console.log(row('soát (bắt đầu → xong)', rev)); console.log(row('mở hộp → gộp (có thể gồm vòng sửa)', total));
const fixes = Object.keys(J).filter((k) => /F$/.test(k) && J[k].start != null).length, firsts = Object.keys(J).filter((k) => !/F$/.test(k) && J[k].start != null).length;
console.log(`lượt đầu ${firsts}, vòng sửa ${fixes} (${firsts ? Math.round((100 * fixes) / firsts) : 0} %)`);
