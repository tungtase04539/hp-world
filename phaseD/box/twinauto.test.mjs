// twinauto.test.mjs — thử twinauto.mjs trên cây hp-world-work giả trong thư mục tạm (không đụng hàng thật, không ssh, không git).
// Chạy: node --test twinauto.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { config, runOnce, dependents, indexLog, twinModel, laneLimits, laneFree, chooseLane, openAutoTwins, readPairs, SOL, ASTRA, DEFAULT_CRITICAL } from './twinauto.mjs';
import { RedoError } from './redo.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const made = [];
test.after(() => { for (const d of made) fs.rmSync(d, { recursive: true, force: true }); });

const OLD_PAIRS = [['G0bF', 'G0bFB'], ['XB2c', 'XB2cB']];
const RICH = 'BOXQ_START 01-OLD 10:00 availMB=1 usedMB=0 usd=18000 (vps2)\n';
// twinpick.next.mjs ghi nhịp này mỗi phút; twinauto không xếp khi thiếu (sửa 08/11)
const alive = (w, { caps = ['A-lost', 'chain'], at = Date.now() } = {}) => fs.writeFileSync(`${w}/advreview/twinpick.alive.json`, JSON.stringify({ caps, at, pid: 1 }));
function mkWork({ deps = {}, log = RICH, critical = [], pairs = OLD_PAIRS, pick = true } = {}) {
  const w = fs.mkdtempSync(path.join(os.tmpdir(), 'twin-')).replace(/\\/g, '/'); made.push(w);
  for (const d of ['phaseD/box/queue-vps', 'phaseD/box/queue-vps2', 'phaseD/box/queue2', 'phaseD/box/queue', 'phaseD/jobs/queue', 'box',
    'box-attach/primer', 'box-attach/A-in', 'advreview/state']) fs.mkdirSync(`${w}/${d}`, { recursive: true });
  for (const d of ['primer', 'A-in']) fs.writeFileSync(`${w}/box-attach/${d}/x.txt`, 'x');
  fs.writeFileSync(`${w}/phaseD/final_gate.log`, log);
  fs.writeFileSync(`${w}/phaseD/deps.json`, JSON.stringify(deps));
  if (critical !== null) fs.writeFileSync(`${w}/phaseD/critical.json`, JSON.stringify(critical));
  if (pairs !== null) fs.writeFileSync(`${w}/advreview/twins.json`, JSON.stringify(pairs));
  if (pick) alive(w);
  return { w, cfg: config({ work: w, git: null, remoteJob: false }) };
}
function jobText(w, tag, { model = SOL, wait = `^DEPS_OK ${tag} `, need = 6656, noModel = false } = {}) {
  fs.writeFileSync(`${w}/phaseD/jobs/${tag}.md`, `# ${tag}\n`);
  return `# LANE: VPS2 — ghi chú\nNEED_MB=${need}\nCPUS=4\n${wait === null ? '' : `WAIT_LOG='${wait}'\n`}ARGS=(--repo ${w}/phaseC/wt --base noibo --task-file ${w}/phaseD/jobs/${tag}.md --tag ${tag}${noModel ? '' : ` --model ${model}`} --effort max --timeout-min 300 --cpus 4 --memory 6656m --work-mb 2560 --exclude audit --assets lite --deps both --attach ${w}/box-attach/A-in --attach ${w}/box-attach/primer)\n`;
}
const put = (w, rel, text, mtimeMs) => { const f = `${w}/phaseD/box/${rel}`; fs.writeFileSync(f, text); if (mtimeMs != null) fs.utimesSync(f, mtimeMs / 1000, mtimeMs / 1000); return f; };
const addLog = (w, s) => fs.appendFileSync(`${w}/phaseD/final_gate.log`, s);
const logOf = (w) => fs.readFileSync(`${w}/phaseD/final_gate.log`, 'utf8');
const pairsOf = (w) => JSON.parse(fs.readFileSync(`${w}/advreview/twins.json`, 'utf8'));
const opt = (text, n) => { const t = text.match(/^ARGS=\((.*)\)$/m)[1].split(' '); return t[t.indexOf(`--${n}`) + 1]; };
const attaches = (text) => { const t = text.match(/^ARGS=\((.*)\)$/m)[1].split(' '), r = []; t.forEach((x, i) => { if (x === '--attach') r.push(t[i + 1]); }); return r; };
// đồ thị: C1 ← C2 ← C3 (C có 3 việc phụ thuộc bắc cầu), D ← D1 ← D2 (chỉ 2)
const GRAPH = { C1: ['C'], C2: ['C1'], C3: ['C2', 'Z'], D1: ['D'], D2: ['D1'] };

test('nhận diện đường găng: ≥ 3 phụ thuộc bắc cầu chưa chạy, chuỗi FU/F/c như depsd, việc đã chạy không tính', () => {
  const idx = indexLog('');
  assert.deepEqual(dependents('C', GRAPH, idx).sort(), ['C1', 'C2', 'C3']);
  assert.deepEqual(dependents('D', GRAPH, idx).sort(), ['D1', 'D2']);
  assert.deepEqual(dependents('CFU', GRAPH, idx).sort(), ['C1', 'C2', 'C3']);   // depsd bắt dependents của C chờ CFU
  assert.deepEqual(dependents('CF', GRAPH, idx).sort(), ['C1', 'C2', 'C3']);
  assert.deepEqual(dependents('Cx', GRAPH, idx), []);                            // hậu tố lạ không thoả dep "C"
  // C1 đã DEPS_OK ⇒ không còn chờ C, và không lan qua C1
  assert.deepEqual(dependents('C', GRAPH, indexLog('DEPS_OK C1 10:00 (x; depsd)\n')), []);
  assert.deepEqual(dependents('C', GRAPH, indexLog('NOIBO_MERGED C2F abc 10:00\n')).sort(), ['C1']);
});

test('tạo song sinh: held + twins.json giữ cặp cũ + TWIN_AUTO + cùng đặc tả/đính kèm/base/WAIT_LOG, model đổi', () => {
  const { w, cfg } = mkWork({ deps: GRAPH, log: RICH + 'DEPS_OK C 10:05 (P abc; depsd)\n' });
  put(w, 'queue-vps2/005-C.sent', jobText(w, 'C'));
  const r = runOnce(cfg);
  assert.equal(r.created.length, 1, JSON.stringify(r));
  const c = r.created[0];
  assert.equal(c.twin, 'CB'); assert.equal(c.model, ASTRA);
  assert.equal(c.lane, 'vps2');   // giới hạn dự phòng của overflow: VPS2 còn 16 ô thực, VPS1 4
  const text = fs.readFileSync(c.path, 'utf8');
  assert.equal(path.basename(c.path), '005b-CB.job');
  assert.equal(opt(text, 'tag'), 'CB'); assert.equal(opt(text, 'model'), ASTRA);
  assert.equal(opt(text, 'task-file'), `${w}/phaseD/jobs/C.md`);
  assert.equal(opt(text, 'base'), 'noibo'); assert.equal(opt(text, 'effort'), 'max');
  assert.deepEqual(attaches(text), [`${w}/box-attach/A-in`, `${w}/box-attach/primer`]);
  assert.match(text, /^WAIT_LOG='\^DEPS_OK C '$/m); assert.match(text, /^NEED_MB=6656$/m);
  assert.equal(fs.readFileSync(`${w}/advreview/state/CB.done`, 'utf8'), 'held');
  assert.deepEqual(pairsOf(w), [...OLD_PAIRS, ['C', 'CB']]);
  assert.match(logOf(w), /^QUEUED CB from C \(redo\.mjs\) \d\d:\d\d\nTWIN_AUTO C -> CB gpt-6-astra \d\d:\d\d$/m);
  assert.deepEqual(fs.readdirSync(`${w}/advreview`).filter((f) => f.includes('tmp')), []);
});

test('không tạo trùng: vòng sau im lặng; B đã có ở log / hàng / twins.json / state ⇒ bỏ', () => {
  const { w, cfg } = mkWork({ deps: GRAPH, log: RICH + 'DEPS_OK C 10:05 (x; depsd)\n' });
  put(w, 'queue-vps2/005-C.sent', jobText(w, 'C'));
  assert.equal(runOnce(cfg).created.length, 1);
  const before = logOf(w);
  const r2 = runOnce(cfg);
  assert.equal(r2.created.length, 0); assert.equal(logOf(w), before);
  assert.equal(pairsOf(w).filter(([a]) => a === 'C').length, 1);
  assert.ok(r2.skipped.some((s) => s.tag === 'C' && /song sinh/.test(s.why)));
  // các nơi khác báo đã có song sinh
  for (const how of ['log', 'queue', 'pairs', 'state']) {
    const k = mkWork({ deps: GRAPH, log: RICH + 'DEPS_OK C 10:05 (x; depsd)\n' + (how === 'log' ? 'ABANDON CB dừng tay 10:00\n' : '') });
    put(k.w, 'queue-vps2/005-C.sent', jobText(k.w, 'C'));
    if (how === 'queue') fs.writeFileSync(`${k.w}/phaseD/box/queue2/09-CB.moved-host`, 'x');
    if (how === 'pairs') fs.writeFileSync(`${k.w}/advreview/twins.json`, JSON.stringify([...OLD_PAIRS, ['C', 'CB']]));
    if (how === 'state') fs.writeFileSync(`${k.w}/advreview/state/CB.done`, '10:00 rc=0');
    const r = runOnce(k.cfg);
    assert.equal(r.created.length, 0, how);
    assert.ok(fs.readdirSync(`${k.w}/phaseD/box/queue-vps`).every((f) => !/CB/.test(f)), how);
  }
  // song sinh không được xếp song sinh tiếp (CB sẵn sàng + đường găng vẫn bỏ)
  const t = mkWork({ deps: { ...GRAPH }, log: RICH + 'DEPS_OK C 10:05 (x)\n', critical: ['CB'] });
  put(t.w, 'queue-vps2/005-C.done', jobText(t.w, 'C'));
  put(t.w, 'queue-vps/005b-CB.sent', jobText(t.w, 'CB', { wait: '^DEPS_OK C ' }));
  assert.equal(runOnce(t.cfg).created.length, 0);
});

test('đổi model: sol → astra, astra → sol, thiếu --model (mặc định astra) → sol', () => {
  assert.equal(twinModel(SOL), ASTRA); assert.equal(twinModel(ASTRA), SOL); assert.equal(twinModel(undefined), SOL); assert.equal(twinModel('gpt-6.1-terra'), SOL);
  const { w, cfg } = mkWork({ log: RICH + 'DEPS_OK X1 10:00 (x)\nDEPS_OK X2 10:00 (x)\n', critical: ['X1', 'X2'] });
  put(w, 'queue-vps2/010-X1.sent', jobText(w, 'X1', { model: ASTRA }));
  put(w, 'queue-vps2/011-X2.sent', jobText(w, 'X2', { noModel: true }));
  const r = runOnce(cfg);
  assert.deepEqual(r.created.map((c) => [c.twin, c.model]).sort(), [['X1B', SOL], ['X2B', SOL]]);
  for (const c of r.created) assert.equal(opt(fs.readFileSync(c.path, 'utf8'), 'model'), SOL);
});

test('chặn ngân sách: < 3000 USD hoặc không rõ ⇒ không xếp, báo 1 lần; ≥ 3000 ⇒ xếp; nạp tiền (APINEW_TOPUP) được tính', () => {
  const low = mkWork({ log: 'BOXQ_START 01-A 10:00 availMB=1 usd=2999 (vps2)\nDEPS_OK K 10:01 (x)\n', critical: ['K'] });
  put(low.w, 'queue-vps2/020-K.sent', jobText(low.w, 'K'));
  const r1 = runOnce(low.cfg);
  assert.equal(r1.created.length, 0); assert.equal(r1.usd, 2999);
  assert.equal((logOf(low.w).match(/^TWIN_AUTO_SKIP K: apinew còn 2999 USD < 3000/gm) || []).length, 1);
  runOnce(low.cfg);   // không lặp dòng báo
  assert.equal((logOf(low.w).match(/^TWIN_AUTO_SKIP K:/gm) || []).length, 1);
  assert.ok(!fs.existsSync(`${low.w}/advreview/state/KB.done`)); assert.deepEqual(pairsOf(low.w), OLD_PAIRS);
  const none = mkWork({ log: 'DEPS_OK K 10:01 (x)\n', critical: ['K'] });
  put(none.w, 'queue-vps2/020-K.sent', jobText(none.w, 'K'));
  assert.equal(runOnce(none.cfg).created.length, 0);
  addLog(low.w, 'APINEW_TOPUP 1400 remaining=3000 11:00\n');
  assert.equal(runOnce(low.cfg).created.length, 1);
});

test('trần 4 song sinh tự động còn mở; song sinh đã xong hộp/bị bỏ không tính', () => {
  const tags = ['K1', 'K2', 'K3', 'K4', 'K5', 'K6'];
  const { w, cfg } = mkWork({ log: RICH + tags.map((t) => `DEPS_OK ${t} 10:00 (x)\n`).join(''), critical: tags });
  tags.forEach((t, i) => put(w, `queue-vps2/03${i}-${t}.sent`, jobText(w, t)));
  const r = runOnce(cfg);
  assert.equal(r.created.length, 4);
  assert.equal(r.skipped.filter((s) => s.why === 'trần').length, 2);
  assert.equal(openAutoTwins(cfg, indexLog(logOf(w))).length, 4);
  assert.equal(runOnce(cfg).created.length, 0);
  // một B xong hộp, một B bị ABANDON ⇒ còn 2 mở ⇒ xếp được 2 cái còn lại
  const [b1, b2] = r.created.map((c) => c.twin);
  addLog(w, `BOXQ_DONE 030b-${b1} rc=0  11:00 (vps)\nABANDON ${b2} dừng tay 11:01\n`);
  assert.equal(runOnce(cfg).created.length, 2);
  assert.equal(pairsOf(w).length, OLD_PAIRS.length + 6);
});

test('sẵn sàng: WAIT_LOG chưa khớp ⇒ chờ; DEPS_OK vừa có ⇒ xếp; .running mới ⇒ xếp, cũ ⇒ không; .job.hold ⇒ không', () => {
  const { w, cfg } = mkWork({ deps: GRAPH });
  put(w, 'queue-vps2/005-C.sent', jobText(w, 'C', { wait: '^NOIBO_MERGED Q ' }));
  put(w, 'queue-vps2/006-H.job.hold', jobText(w, 'H'));
  fs.writeFileSync(`${w}/phaseD/critical.json`, JSON.stringify(['H']));
  let r = runOnce(cfg);
  assert.equal(r.created.length, 0); assert.ok(r.skipped.some((s) => s.tag === 'C' && /chưa sẵn sàng/.test(s.why)));
  addLog(w, 'DEPS_OK C 10:10 (x; depsd)\n');   // "sắp sẵn sàng": DEPS_OK của chính nó vừa có
  r = runOnce(cfg);
  assert.deepEqual(r.created.map((c) => c.twin), ['CB']);
  assert.match(fs.readFileSync(r.created[0].path, 'utf8'), /^WAIT_LOG='\^NOIBO_MERGED Q '$/m);   // giữ WAIT_LOG gốc
  // .running
  const k = mkWork({ log: RICH, critical: ['R1', 'R2'] });
  const now = Date.now();
  put(k.w, 'queue-vps2/040-R1.sent', jobText(k.w, 'R1', { wait: '^NEVER ' }));
  put(k.w, 'queue-vps2/040-R1.running', jobText(k.w, 'R1', { wait: '^NEVER ' }), now - 5 * 60e3);
  put(k.w, 'queue-vps2/041-R2.sent', jobText(k.w, 'R2', { wait: '^NEVER ' }));
  put(k.w, 'queue-vps2/041-R2.running', jobText(k.w, 'R2', { wait: '^NEVER ' }), now - 45 * 60e3);
  r = runOnce(k.cfg);
  assert.deepEqual(r.created.map((c) => c.twin), ['R1B']);
  assert.ok(r.skipped.some((s) => s.tag === 'R2' && /đã chạy/.test(s.why)));
  // việc đã xong / đã gộp / bỏ thì không xét
  const d = mkWork({ log: RICH + 'DEPS_OK M1 10:00\nDEPS_OK M2 10:00\nNOIBO_MERGED M2 abc 11:00\nDEPS_OK M3 10:00\nABANDON M3 x\n', critical: ['M1', 'M2', 'M3'] });
  put(d.w, 'queue-vps2/050-M1.sent', jobText(d.w, 'M1')); put(d.w, 'queue-vps2/050-M1.done', 'x');
  put(d.w, 'queue-vps2/051-M2.sent', jobText(d.w, 'M2'));
  put(d.w, 'queue-vps2/052-M3.sent', jobText(d.w, 'M3'));
  assert.equal(runOnce(d.cfg).created.length, 0);
});

test('bản .job trên VPS là chuẩn: đang giữ (WAIT_LOG khác, chưa khớp) / đã chạy / ssh lỗi ⇒ không xếp; khác mà khớp ⇒ song sinh mang WAIT_LOG VPS', () => {
  const mk = (remote) => {
    const k = mkWork({ log: RICH + 'DEPS_OK V 10:00 (x)\nNOIBO_MERGED P abc 10:01\n', critical: ['V'] });
    put(k.w, 'queue-vps2/060-V.sent', jobText(k.w, 'V'));
    const seen = [];
    const cfg = config({ work: k.w, git: null, remoteJob: (lane, base) => { seen.push([lane, base]); return typeof remote === 'function' ? remote(k.w) : remote; } });
    return { ...k, cfg, seen };
  };
  const held = mk((w) => jobText(w, 'V', { wait: '^HOLD V ' }));
  let r = runOnce(held.cfg);
  assert.equal(r.created.length, 0); assert.deepEqual(held.seen, [['vps2', '060-V']]);
  assert.ok(r.skipped.some((s) => /đang giữ/.test(s.why)));
  for (const remote of ['', null]) assert.equal(runOnce(mk(remote).cfg).created.length, 0);
  const same = mk((w) => jobText(w, 'V'));
  assert.equal(runOnce(same.cfg).created.length, 1);
  const moved = mk((w) => jobText(w, 'V', { wait: '^NOIBO_MERGED P ' }));
  r = runOnce(moved.cfg);
  assert.equal(r.created.length, 1);
  assert.match(fs.readFileSync(r.created[0].path, 'utf8'), /^WAIT_LOG='\^NOIBO_MERGED P '$/m);
});

test('chọn làn: max/budget đọc từ overflow.mjs; làn đầy hơn bị tránh; DRAIN; hai làn DRAIN ⇒ không xếp', () => {
  const src = "  { name: 'vps1', dir: `${PD}/box/queue-vps`, max: 3, budget: 20000, ssh: ['-i'] },\n  { name: 'vps2', dir: `${PD}/box/queue-vps2`, max: 7, budget: 50000, ssh: [] },\n";
  assert.deepEqual(laneLimits(src), { vps: { max: 3, budget: 20000 }, vps2: { max: 7, budget: 50000 } });
  assert.deepEqual(laneLimits('rác'), { vps: { max: 5, budget: 29696 }, vps2: { max: 18, budget: 113664 } });
  const { w, cfg } = mkWork({ log: RICH + 'DEPS_OK L 10:00 (x)\n', critical: ['L'] });
  fs.writeFileSync(`${w}/phaseD/box/overflow.mjs`, src.replace('max: 3, budget: 20000', 'max: 7, budget: 50000'));
  assert.equal(chooseLane(cfg, logOf(w), 6656, 'vps2').lane, 'vps');   // hoà ⇒ máy khác làn của A
  assert.equal(chooseLane(cfg, logOf(w), 6656, 'laptop').lane, 'vps2');
  fs.writeFileSync(`${w}/phaseD/box/overflow.mjs`, src);
  // VPS1: 2 đang chạy + 1 .sent sẵn sàng ⇒ hết chỗ thực; VPS2 trống
  for (const n of ['070-Y1', '071-Y2']) { put(w, `queue-vps/${n}.sent`, jobText(w, n.slice(4), { wait: '' })); put(w, `queue-vps/${n}.running`, jobText(w, n.slice(4), { wait: '' })); }
  put(w, 'queue-vps/072-Y3.sent', jobText(w, 'Y3', { wait: null }));
  const s = laneFree(`${w}/phaseD/box/queue-vps`, { max: 3, budget: 20000 }, logOf(w), 6656);
  assert.deepEqual([s.free, s.eff, s.ready], [1, 0, 1]);
  put(w, 'queue-vps/080-L.sent', jobText(w, 'L'));
  assert.equal(chooseLane(cfg, logOf(w), 6656, 'vps').lane, 'vps2');
  fs.writeFileSync(`${w}/phaseD/box/queue-vps2/DRAIN`, 'maint\n');
  assert.equal(chooseLane(cfg, logOf(w), 6656, 'vps').lane, 'vps');
  fs.writeFileSync(`${w}/phaseD/box/queue-vps/DRAIN`, 'lowusd\n');
  const r = runOnce(cfg);
  assert.equal(r.created.length, 0); assert.match(logOf(w), /^TWIN_AUTO_SKIP L: cả hai VPS đang DRAIN/m);
});

test('twins.json hỏng ⇒ không ghi đè, không xếp, STALL; redo lỗi khi ghi ⇒ gỡ held + cặp; critical.json thiếu ⇒ tạo mặc định', () => {
  const bad = mkWork({ log: RICH + 'DEPS_OK K 10:00 (x)\n', critical: ['K'] });
  put(bad.w, 'queue-vps2/020-K.sent', jobText(bad.w, 'K'));
  fs.writeFileSync(`${bad.w}/advreview/twins.json`, '[["A","AB"],');
  assert.equal(runOnce(bad.cfg).created.length, 0);
  assert.equal(fs.readFileSync(`${bad.w}/advreview/twins.json`, 'utf8'), '[["A","AB"],');
  assert.match(logOf(bad.w), /^STALL twinauto: .*twins\.json hỏng/m);
  assert.throws(() => readPairs(bad.cfg));
  const k = mkWork({ log: RICH + 'DEPS_OK K 10:00 (x)\n', critical: ['K'] });
  put(k.w, 'queue-vps2/020-K.sent', jobText(k.w, 'K'));
  const cfg = { ...k.cfg, redo: () => { throw new RedoError(['giả lập: tag vừa xuất hiện']); } };
  const r = runOnce(cfg);
  assert.equal(r.created.length, 0);
  assert.ok(!fs.existsSync(`${k.w}/advreview/state/KB.done`)); assert.deepEqual(pairsOf(k.w), OLD_PAIRS);
  assert.match(logOf(k.w), /^TWIN_AUTO_FAIL K: giả lập/m); assert.doesNotMatch(logOf(k.w), /^TWIN_AUTO K /m);
  // twins.json chưa có ⇒ tạo mới
  const fresh = mkWork({ log: RICH + 'DEPS_OK XB5b 10:00 (x)\n', critical: null, pairs: null });
  put(fresh.w, 'queue-vps2/289-XB5b.sent', jobText(fresh.w, 'XB5b'));
  assert.equal(runOnce(fresh.cfg).created.length, 1);
  assert.deepEqual(JSON.parse(fs.readFileSync(`${fresh.w}/phaseD/critical.json`, 'utf8')), DEFAULT_CRITICAL);
  assert.ok(!DEFAULT_CRITICAL.includes('NK1d') && !DEFAULT_CRITICAL.includes('NK1k'), 'việc host không trong mặc định');
  assert.deepEqual(pairsOf(fresh.w), [['XB5b', 'XB5bB']]);
});

test('cổng twinpick: thiếu nhịp / thiếu luật A-lost / nhịp cũ ⇒ STALL một lần, không xếp; --dry vẫn in kế hoạch; có nhịp ⇒ xếp', () => {
  for (const [how, why] of [['none', /không có/], ['caps', /thiếu luật A-lost/], ['stale', /nhịp twinpick cũ/]]) {
    const k = mkWork({ deps: GRAPH, log: RICH + 'DEPS_OK C 10:05 (x)\n', pick: false });
    put(k.w, 'queue-vps2/005-C.sent', jobText(k.w, 'C'));
    if (how === 'caps') alive(k.w, { caps: ['chain'] });
    if (how === 'stale') alive(k.w, { at: Date.now() - 30 * 60e3 });
    const dry = runOnce(k.cfg, { dry: true });
    assert.equal(dry.created.length, 1, `${how}: --dry vẫn lập kế hoạch`); assert.equal(dry.twinpick.ok, false);
    const r = runOnce(k.cfg);
    assert.equal(r.created.length, 0, how); assert.match(r.twinpick.why, why);
    assert.equal((logOf(k.w).match(/^STALL twinauto: twinpick chưa có luật A-lost/gm) || []).length, 1, how);
    runOnce(k.cfg);
    assert.equal((logOf(k.w).match(/^STALL twinauto: twinpick/gm) || []).length, 1, `${how}: không lặp`);
    assert.ok(!fs.existsSync(`${k.w}/advreview/state/CB.done`)); assert.deepEqual(pairsOf(k.w), OLD_PAIRS);
    alive(k.w);
    assert.equal(runOnce(k.cfg).created.length, 1, `${how}: twinpick mới chạy ⇒ xếp`);
  }
});

test('không song sinh chồng: chuỗi của B (XB5b1BF, XB5b1BFU) bỏ; vòng sửa của A (XB5b1F) bỏ khi B còn mở/đã gộp, xếp được khi chuỗi B đã đóng', () => {
  const tags = ['XB5b1F', 'XB5b1BF', 'XB5b1BFU', 'XB5b1FU'];
  const k = mkWork({ log: RICH + tags.map((t) => `DEPS_OK ${t} 10:00 (x)\n`).join('') + 'TWIN_AUTO XB5b1 -> XB5b1B gpt-6-astra 09:00\n', critical: tags, pairs: OLD_PAIRS });
  put(k.w, 'queue-vps2/280-XB5b1.done', jobText(k.w, 'XB5b1'));
  put(k.w, 'queue-vps/280b-XB5b1B.sent', jobText(k.w, 'XB5b1B', { wait: '^DEPS_OK XB5b1 ' }));
  tags.forEach((t, i) => put(k.w, `queue-vps2/09${i}-${t}.sent`, jobText(k.w, t)));
  let r = runOnce(k.cfg, { dry: true });
  assert.deepEqual(r.created.map((c) => c.tag), ['XB5b1FU'], 'chỉ FU (sản phẩm mới) được song sinh');
  const why = Object.fromEntries(r.skipped.map((s) => [s.tag, s.why]));
  assert.match(why.XB5b1BF, /thuộc chuỗi song sinh XB5b1B/); assert.match(why.XB5b1BFU, /thuộc chuỗi song sinh XB5b1B/);
  assert.match(why.XB5b1F, /đã có song sinh XB5b1B còn mở/);
  // chuỗi B đóng (B xong hộp, đã soát, không còn tệp sống của B, BF bị bỏ) ⇒ vòng sửa của A được song sinh
  fs.renameSync(`${k.w}/phaseD/box/queue-vps/280b-XB5b1B.sent`, `${k.w}/phaseD/box/queue-vps/280b-XB5b1B.done`);
  fs.writeFileSync(`${k.w}/advreview/state/XB5b1B.done`, '11:00 rc=0');
  addLog(k.w, 'ABANDON XB5b1BF thay bằng XB5b1F 11:30\nABANDON XB5b1BFU x 11:31\n');
  r = runOnce(k.cfg, { dry: true });
  assert.deepEqual(r.created.map((c) => c.tag).sort(), ['XB5b1F', 'XB5b1FU']);
  // B đang bị giữ (chờ twinpick) ⇒ còn mở
  fs.writeFileSync(`${k.w}/advreview/state/XB5b1B.done`, 'held');
  assert.ok(runOnce(k.cfg, { dry: true }).skipped.some((s) => s.tag === 'XB5b1F' && /còn mở/.test(s.why)));
  // chuỗi B đã gộp (B thắng) ⇒ vòng sửa của A bỏ
  const k2 = mkWork({ log: RICH + 'DEPS_OK XB5b1F 10:00 (x)\nTWIN_AUTO XB5b1 -> XB5b1B gpt-6-astra 09:00\nNOIBO_MERGED XB5b1BF 1234abcd 12:00\n', critical: ['XB5b1F'] });
  put(k2.w, 'queue-vps2/090-XB5b1F.sent', jobText(k2.w, 'XB5b1F'));
  assert.ok(runOnce(k2.cfg, { dry: true }).skipped.some((s) => s.tag === 'XB5b1F' && /song sinh XB5b1B của XB5b1 đã gộp \(XB5b1BF\)/.test(s.why)));
  // chuỗi A đã gộp trước (A gộp PARTIAL, AF làm tiếp; B đang bị twinpick giữ "held:twin-won") ⇒ AF được song sinh (như XB10b → XB10bF)
  const k3 = mkWork({ log: RICH + 'DEPS_OK XB10bF 10:00 (x)\nNOIBO_MERGED XB10b 08275a75 16:21\n', critical: ['XB10bF'], pairs: [['XB10b', 'XB10bB']] });
  put(k3.w, 'queue-vps2/005-XB10bF.sent', jobText(k3.w, 'XB10bF'));
  put(k3.w, 'queue-vps/280b-XB10bB.sent', jobText(k3.w, 'XB10bB'));
  fs.writeFileSync(`${k3.w}/advreview/state/XB10bB.done`, 'held:twin-won-XB10b');
  assert.deepEqual(runOnce(k3.cfg, { dry: true }).created.map((c) => c.twin), ['XB10bFB']);
  // không qua twins.json/TWIN_AUTO: <P>B… mà P có tệp việc vẫn nhận ra
  const h = mkWork({ log: RICH + 'DEPS_OK QBF 10:00 (x)\n', critical: ['QBF'] });
  put(h.w, 'queue-vps2/050-Q.done', jobText(h.w, 'Q')); put(h.w, 'queue-vps2/09-QBF.sent', jobText(h.w, 'QBF'));
  assert.equal(runOnce(h.cfg).created.length, 0);
});

test('critical.json chỉ bảo vệ việc hộp: tag ở làn host / không có ở đâu ⇒ STALL twinauto một lần; đã gộp hoặc có ở làn hộp ⇒ im', () => {
  const k = mkWork({ log: RICH + 'NOIBO_MERGED XB2cH ff29c3ae 20:00\n', critical: ['XB2cH', 'NK1d', 'NOPE', 'XB5b'] });
  fs.writeFileSync(`${k.w}/phaseD/jobs/queue/471-NK1d.job`, "ID=NK1d\nAFTER='^DEPS_OK NK1d '\n");
  put(k.w, 'queue-vps2/289-XB5b.sent', jobText(k.w, 'XB5b', { wait: '^NEVER ' }));
  runOnce(k.cfg); runOnce(k.cfg);
  const log = logOf(k.w);
  assert.equal((log.match(/^STALL twinauto: critical\.json có NK1d là việc làn HOST \(jobs\/queue\)/gm) || []).length, 1);
  assert.equal((log.match(/^STALL twinauto: critical\.json có NOPE nhưng không thấy việc hộp/gm) || []).length, 1);
  assert.doesNotMatch(log, /critical\.json có (XB2cH|XB5b) /);
});

test('CLI --once --dry --no-ssh: in kế hoạch, không ghi gì', () => {
  const { w } = mkWork({ deps: GRAPH, log: RICH + 'DEPS_OK C 10:05 (x)\n' });
  put(w, 'queue-vps2/005-C.sent', jobText(w, 'C'));
  const before = logOf(w);
  const p = spawnSync(process.execPath, [`${HERE}/twinauto.mjs`, '--once', '--dry', '--no-ssh'], { encoding: 'utf8', env: { ...process.env, HP_REDO_WORK: w, HP_REDO_GIT: '' }, timeout: 60000 });
  assert.equal(p.status, 0, p.stderr);
  const out = JSON.parse(p.stdout.trim().split('\n').pop());
  assert.deepEqual(out.created.map((c) => [c.tag, c.twin, c.model, c.dry]), [['C', 'CB', ASTRA, true]]);
  assert.equal(logOf(w), before);
  assert.ok(!fs.existsSync(`${w}/advreview/state/CB.done`)); assert.deepEqual(pairsOf(w), OLD_PAIRS);
  assert.deepEqual(fs.readdirSync(`${w}/phaseD/box/queue-vps`), []);
  const bad = spawnSync(process.execPath, [`${HERE}/twinauto.mjs`, '--bogus'], { encoding: 'utf8', timeout: 60000 });
  assert.equal(bad.status, 2);
});
