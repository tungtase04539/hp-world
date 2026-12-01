import * as HPW from './env.mjs';
// specq.mjs — tự xếp hàng việc hộp từ đặc tả Codex đã soát (05/11/2026, chủ dự án: "sắp xếp nhịp nhàng, lúc nào cũng tận dụng tối đa").
// Trước: SPECCHK xong ⇒ chờ Claude thức dậy đọc báo cáo rồi xếp tay (mất 10 phút – vài giờ, tốn token Claude).
// Giờ: dòng "HOSTQ_DONE SPECCHK_<ID> rc=[01] STATUS: GO" ⇒ mỗi bản nháp phaseD/jobs/phaseE/<ID>[a-z]?.job.draft (dòng đầu
// "Dependency proposal: <tag>: [..]") được kiểm (bash -n, --tag/--task-file/--attach có thật, WAIT_LOG '^DEPS_OK <tag> ', không "ultra"),
// thêm luật vào deps.json (không ghi đè luật đã có), đánh số theo đường găng (việc mở khoá nhiều việc sau chạy trước: boxq lấy số nhỏ trước)
// rồi đặt vào queue-vps2/<NNN>-<tag>.job (vpssync2 gửi, overflow cân sang VPS1/laptop). Ghi "SPECQ <ID>: …".
// NO-GO / bản nháp lỗi ⇒ "STALL specq <ID>: …" (bộ nghe thất bại của Claude thức dậy). Chạy nền: node specq.mjs
import {MAX_SPEC_BYTES} from './spec_size.mjs';
import fs from 'node:fs'; import { execFileSync } from 'node:child_process';
export const MEM_FLOOR_MB = 6656;   // sàn --memory cho việc --assets lite + --deps (§8e #26, #31)
const PD = HPW.HPW_PD, L = `${PD}/final_gate.log`, DR = `${PD}/jobs/phaseE`, QV2 = `${PD}/box/queue-vps2`, DEPS = `${PD}/deps.json`;
const QDIRS = ['box/queue-vps', 'box/queue-vps2', 'box/queue2', 'jobs/queue'].map((d) => `${PD}/${d}`);
const NFILE = `${PD}/specq.n`;
const hm = () => new Date().toTimeString().slice(0, 5), rd = (f) => { try { return fs.readFileSync(f, 'utf8'); } catch { return ''; } };
const log = (s) => fs.appendFileSync(L, `${s} ${hm()} (specq)\n`);
const queued = (tag) => QDIRS.some((d) => { try { return fs.readdirSync(d).some((f) => new RegExp(`^\\d+[a-z0-9]*-${tag}\\.`).test(f)); } catch { return false; } });

export function parseDraft(text, tag) {
  let norm = text;
  const errs = [];
  const dm = text.match(new RegExp(`Dependency proposal:\\s*${tag}:\\s*(\\[[^\\]]*\\])`));
  let deps = null; try { deps = dm ? JSON.parse(dm[1]) : null; } catch {}
  if (!Array.isArray(deps) || deps.some((d) => !/^[A-Za-z0-9-]+$/.test(d))) errs.push('thiếu/sai "Dependency proposal"');
  // 06/11: việc HOST (chụp GPU qua gpulock / việc chỉ máy nhà) viết theo dạng hostq (ID=…, AFTER=…) ⇒ xếp vào phaseD/jobs/queue
  if (/^ID=/m.test(text) && !/^ARGS=\(/m.test(text)) {
    if ((text.match(/^ID=(\S+)/m) || [])[1] !== tag) errs.push('ID phải bằng tag');
    if ((text.match(/^AFTER='([^']*)'/m) || [])[1] !== `^DEPS_OK ${tag} `) errs.push(`AFTER phải là '^DEPS_OK ${tag} '`);
    if (!/^BASE=\S+/m.test(text) || !/^TIMEOUT=\d+/m.test(text)) errs.push('thiếu BASE/TIMEOUT');
    if (!fs.existsSync(`${PD}/jobs/${tag}.md`)) errs.push(`thiếu đề phaseD/jobs/${tag}.md`);
    if (/ultra/i.test(text)) errs.push('không dùng ultra');
    return { deps: deps || [], errs, host: true };
  }
  const wl = (text.match(/^WAIT_LOG='([^']*)'/m) || [])[1];
  if (wl !== `^DEPS_OK ${tag} `) errs.push(`WAIT_LOG phải là '^DEPS_OK ${tag} '`);
  // 06/11: ARGS=( … ) có thể viết nhiều dòng (G15) ⇒ đọc cả khối, gộp về một dòng khi xếp (vpssync chèn --attach primer vào dòng ARGS)
  const am = text.match(/^ARGS=\(([\s\S]*?)\)[ \t]*$/m);
  const args = am ? am[1].split('\n').filter((l) => !/^\s*#/.test(l)).join(' ').replace(/\s+/g, ' ').trim() : '';
  if (am) norm = text.replace(am[0], `ARGS=(${args})`);
  // 06/11 (G15v rc=2 ngay khi mở hộp): --assets lite + --deps cần ≥ 5248 MB (box_codex: /work 128 + /tmp,/home 2048 + Chromium 2048 + test 1024)
  // ⇒ tự nâng --memory và NEED_MB lên MEM_FLOOR_MB. 06/11 09:20 (§8e #31): repo lớn thêm (assets/v2) đẩy /work lên 1026 MB ⇒ cần 6146 MB > 6g,
  // 5 việc rc=2 ngay khi mở hộp ⇒ sàn 6656 MB (chừa ~500 MB cho repo lớn dần).
  if (/--assets lite/.test(args) && /--deps/.test(args)) {
    const mm = args.match(/--memory (\d+)(g|m)?\b/i), mb = mm ? (mm[2] && mm[2].toLowerCase() === 'g' ? +mm[1] * 1024 : +mm[1]) : 0;
    if (mb && mb < MEM_FLOOR_MB) norm = norm.replace(/--memory \d+(g|m)?\b/i, `--memory ${MEM_FLOOR_MB}m`);
    norm = norm.replace(/^NEED_MB=(\d+)$/m, (s, v) => (+v < MEM_FLOOR_MB ? `NEED_MB=${MEM_FLOOR_MB}` : s));
  }
  if (!new RegExp(`--tag ${tag}(\\s|$)`).test(args)) errs.push('ARGS thiếu --tag đúng');
  const tf = (args.match(/--task-file (\S+)/) || [])[1];
  if (!tf || !fs.existsSync(tf)) errs.push(`--task-file không có: ${tf}`);
  for (const m of args.matchAll(/--attach (\S+)/g)) if (!fs.existsSync(m[1])) errs.push(`--attach không có: ${m[1]}`);
  if (/ultra/i.test(args)) errs.push('không dùng ultra cho việc hộp');
  if (!/--model gpt-6\.1-(sol|terra)|--model gpt-6-astra/.test(args)) errs.push('model lạ');
  return { deps: deps || [], errs, norm };
}

// đường găng: số việc (trong đợt + deps.json) phụ thuộc bắc cầu vào tag ⇒ nhiều hơn thì số nhỏ hơn (chạy trước)
export function order(tags, depsOf) {
  const kids = new Map(); for (const [t, ds] of Object.entries(depsOf)) for (const d of ds) { if (!kids.has(d)) kids.set(d, new Set()); kids.get(d).add(t); }
  const down = (t, seen = new Set()) => { for (const k of kids.get(t) || []) if (!seen.has(k)) { seen.add(k); down(k, seen); } return seen; };
  const level = (t, s = new Set()) => (s.has(t) ? 0 : (s.add(t), 1 + Math.max(0, ...(depsOf[t] || []).filter((d) => tags.includes(d)).map((d) => level(d, s)))));
  return [...tags].sort((a, b) => level(a) - level(b) || down(b).size - down(a).size || a.localeCompare(b));
}

const warned = new Set();
export const tick = () => {
  const lg = rd(L);
  // 06/11: cả SPECFIX_<tag> (Codex sửa đặc tả MỘT việc con bị giữ sau khi gói phía trên gộp, vd SPECFIX_G5e) — id = tag việc con
  // 06/11 (§8e #32): "SPECCHK_OPUS <id> <ghi chú>" = đặc tả đã qua MỘT lượt soát độc lập bằng Opus (workflow viết + kiểm, nguyên tắc 5),
  // tương đương SPECCHK GO — dùng cho gói gỡ chặn đường găng, không chờ thêm một lượt x20.
  for (const m of lg.matchAll(/^(?:HOSTQ_DONE (?:SPECCHK|SPECFIX)_(\S+) rc=(\d+)\s*(STATUS: \S+)?|SPECCHK_OPUS (\S+) )/gm)) {
    const id = m[1] || m[4], rc = m[4] ? '0' : m[2], st = m[4] ? 'STATUS: GO' : m[3];
    if (new RegExp(`^SPECQ ${id}:`, 'm').test(lg)) continue;
    // 06/11: NO-GO chỉ được thả khi Opus đã xử lý và ghi "SPECCHK_RESOLVED <ID> <lý do>" (vd G3: chặn duy nhất là G5b phía trên, depsd tự giữ)
    const resolved = new RegExp(`^SPECCHK_RESOLVED ${id} `, 'm').test(lg);
    const warn = (k, s) => { if (!warned.has(`${id}:${k}`) && !lg.includes(`STALL specq ${id}: ${s}`)) { warned.add(`${id}:${k}`); log(`STALL specq ${id}: ${s}`); } };
    if (!resolved && (!(rc === '0' || rc === '1') || st !== 'STATUS: GO')) { warn('status', `SPECCHK rc=${rc} ${st || 'không STATUS'} — chưa xếp`); continue; }
    // 06/11: tên con có thể có số (XB8b1, XB8b2)
    const drafts = fs.readdirSync(DR).filter((f) => new RegExp(`^${id}[a-z]?\\d?\\.job\\.draft$`).test(f));
    if (!drafts.length) { warn('nodraft', `không thấy bản nháp phaseE/${id}*.job.draft`); continue; }
    const items = drafts.map((f) => { const tag = f.replace(/\.job\.draft$/, ''), text = rd(`${DR}/${f}`); return { tag, text, ...parseDraft(text, tag) }; });
    for (const x of items) try { execFileSync('bash', ['-n', `${DR}/${x.tag}.job.draft`], { stdio: 'ignore', windowsHide: true, timeout: 60000 }); } catch { x.errs.push('bash -n lỗi'); }
    const bad = items.filter((x) => x.errs.length);
    if (bad.length) { warn('drafts', `${bad.map((x) => `${x.tag} (${x.errs.join('; ')})`).join(' · ')}`); continue; }
    // C5 (07/11 RULES_SPEC "JOB SIZE"): exact UTF-8 bytes (no KB rounding), host AND box specs. 08/11 review of OPS2: WARN + still queue,
    // like the live specq — an already-approved (SPECCHK GO) batch is never blocked by the size check; the warning wakes the orchestrator to split.
    for (const x of items) {
      const tf = x.host ? `${PD}/jobs/${x.tag}.md` : (x.text.match(/--task-file (\S+?)[)\s]/) || [])[1];
      let bytes = 0; try { bytes = tf ? fs.statSync(tf).size : 0; } catch {}
      if (bytes > MAX_SPEC_BYTES) warn(`big:${x.tag}`, `SPEC_TOO_BIG ${x.tag} ${bytes} bytes (> ${MAX_SPEC_BYTES}: tách theo RULES_SPEC "JOB SIZE" nếu còn kịp; vẫn xếp)`);
    }
    const rules = JSON.parse(rd(DEPS) || '{}'), depsOf = { ...rules };
    for (const x of items) if (!rules[x.tag]) depsOf[x.tag] = x.deps;
    // 06/11 (G16a/b chờ "G0" — tên chưa từng gộp, G0 đã tách G0a/G0a2/G0b): phụ thuộc phải là tên có thật — đã gộp, có luật deps.json,
    // nằm trong đợt này, hoặc có việc trong hàng — nếu không, việc đó sẽ chờ mãi ⇒ dừng gói, báo Claude
    const queuedVariant = (d) => QDIRS.some((q) => { try { return fs.readdirSync(q).some((f) => new RegExp(`^\\d+[a-z0-9]*-${d}(?:c|F|B)*\\.`).test(f)); } catch { return false; } });
    // 07/11: nháp/hold của đợt khác (vd E5b ← CD12Ra–c còn chờ SPECCHK_CD12R) cũng là tên có thật — depsd giữ việc tới khi nó gộp;
    // nếu nháp đó không bao giờ được nhả thì depsweep.unknownDeps/selfcheck báo.
    const drafted = (d) => ['job.draft', 'job.hold'].some((s) => fs.existsSync(`${DR}/${d}.${s}`));
    const known = (d) => !!rules[d] || items.some((y) => y.tag === d) || new RegExp(`^NOIBO_MERGED ${d}(?:c|F|B)* `, 'm').test(lg) || queuedVariant(d) || drafted(d);
    const unk = items.flatMap((x) => x.deps.filter((d) => !known(d)).map((d) => `${x.tag}←${d}`));
    if (unk.length) { warn('unknown', `phụ thuộc không có thật: ${unk.join(', ')} (sửa tên trong bản nháp hoặc ghi SPECCHK_RESOLVED sau khi sửa deps)`); continue; }
    let n = Number(rd(NFILE).trim() || 200); const done = [];
    for (const tag of order(items.map((x) => x.tag), depsOf)) {
      const x = items.find((y) => y.tag === tag);
      if (queued(tag)) { done.push(`${tag}(đã có)`); continue; }
      // 07/11 (§8e #49): GỘP (hợp) đề xuất của nháp với luật đã có, không bỏ qua — luật có trước có thể chỉ là mảnh thêm tay (vd R1a: ["XB1R"])
      // và bỏ qua đề xuất đầy đủ thì việc chạy sớm khi phụ thuộc thật chưa gộp.
      rules[tag] = [...new Set([...(rules[tag] || []), ...x.deps])];
      const body = (x.norm || x.text).split('\n').filter((l) => !l.startsWith('# DRAFT ONLY')).join('\n');
      const QD = x.host ? `${PD}/jobs/queue` : QV2;
      fs.writeFileSync(`${QD}/.${tag}.tmp`, `# LANE: ${x.host ? 'HOST (hostq)' : 'VPS2'} — từ SPECCHK_${id} (specq ${hm()}); phụ thuộc ${JSON.stringify(rules[tag])}\n${body}`);
      fs.renameSync(`${QD}/.${tag}.tmp`, `${QD}/${n}-${tag}.job`); done.push(`${n}-${tag}←${rules[tag].join('+') || '∅'}`); n++;
    }
    fs.writeFileSync(`${DEPS}.tmp`, JSON.stringify(rules, null, 1)); fs.renameSync(`${DEPS}.tmp`, DEPS); fs.writeFileSync(NFILE, String(n));
    log(`SPECQ ${id}: ${done.join(' ')}`);
  }
};
if (process.argv[1] && process.argv[1].match(/specq(?:\.next)?\.mjs$/) && !process.argv.includes('--test')) for (;;) { try { tick(); } catch (e) { console.log(`${hm()} lỗi: ${e.message}`); } if (HPW.HPW_ONCE) break; await new Promise((r) => setTimeout(r, 120000)); }
