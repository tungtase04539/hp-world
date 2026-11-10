// redo.test.mjs — thử redo.mjs trên cây hp-world-work giả trong thư mục tạm (không đụng hàng thật). Chạy: node --test redo.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { config, redo, planRedo, findOriginal, parseJob, parseCli, RedoError } from './redo.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const made = [];
test.after(() => { for (const d of made) fs.rmSync(d, { recursive: true, force: true }); });

function mkWork() {
  const w = fs.mkdtempSync(path.join(os.tmpdir(), 'redo-')).replace(/\\/g, '/'); made.push(w);
  for (const d of ['phaseD/box/queue-vps', 'phaseD/box/queue-vps2', 'phaseD/box/queue2', 'phaseD/box/queue', 'phaseD/jobs/queue', 'box/run1',
    'box-attach/primer', 'box-attach/A-in', 'box-attach/B-in', 'box-attach/C-in', 'box-attach/EMPTY-in']) fs.mkdirSync(`${w}/${d}`, { recursive: true });
  for (const d of ['primer', 'A-in', 'B-in', 'C-in']) fs.writeFileSync(`${w}/box-attach/${d}/x.txt`, 'x');
  fs.writeFileSync(`${w}/phaseD/jobs/ORIG.md`, '# ORIG\n');
  fs.writeFileSync(`${w}/phaseD/jobs/NEW.md`, '# NEW spec\n');
  fs.writeFileSync(`${w}/phaseD/final_gate.log`, 'NOIBO_MERGED P abc1234 10:00\n');
  fs.writeFileSync(`${w}/phaseD/deps.json`, '{"NEWD":["P"]}');
  return { w, cfg: config({ work: w, git: null }) };
}
const att = (w, ...n) => n.map((x) => `${w}/box-attach/${x}`);
function jobText(w, { tag = 'ORIG', attach = att(w, 'A-in', 'B-in', 'primer'), base = 'noibo', deps = 'both', wait = "WAIT_LOG='^NOIBO_MERGED P '", mem = '6656m', need = 6656, extra = '' } = {}) {
  return `# LANE: VPS1 — ghi chú cũ\n# SCOPE: js/foo/**\nNEED_MB=${need}\nCPUS=4\n${wait}\nARGS=(--repo ${w}/phaseC/wt --base ${base} --task-file ${w}/phaseD/jobs/ORIG.md --tag ${tag} --model gpt-6.1-sol --effort max --timeout-min 240 --cpus 4 --memory ${mem} --work-mb 2560 --exclude audit --assets lite --deps ${deps}${extra} ${attach.map((a) => `--attach ${a}`).join(' ')})\n`;
}
function put(w, rel, text, mtimeSec) {
  const f = `${w}/phaseD/box/${rel}`; fs.writeFileSync(f, text);
  if (mtimeSec != null) fs.utimesSync(f, mtimeSec, mtimeSec);
  return f;
}
const base = (o = {}) => ({ from: 'ORIG', tag: 'NEW', taskFile: 'NEW.md', ...o });
const refused = (fn, re) => assert.throws(fn, (e) => e instanceof RedoError && e.errors.some((x) => re.test(x)), `cần từ chối khớp ${re}`);
const argsOf = (text) => text.match(/^ARGS=\((.*)\)$/m)[1].split(' ');
const attachesOf = (text) => { const t = argsOf(text), r = []; t.forEach((x, i) => { if (x === '--attach') r.push(t[i + 1]); }); return r; };
const opt = (text, n) => { const t = argsOf(text); return t[t.indexOf(`--${n}`) + 1]; };
const logOf = (w) => fs.readFileSync(`${w}/phaseD/final_gate.log`, 'utf8');

test('giữ MỌI --attach gốc, chép NEED_MB/CPUS, thay --tag/--task-file, ghi nguyên tử + dòng QUEUED', () => {
  const { w, cfg } = mkWork();
  put(w, 'queue-vps/280-ORIG.done', jobText(w));
  const r = redo(base(), cfg);
  assert.equal(r.path, `${w}/phaseD/box/queue-vps/09-NEW.job`);
  assert.equal(r.lane, 'vps');
  const text = fs.readFileSync(r.path, 'utf8');
  assert.equal(text, r.text);
  assert.deepEqual(attachesOf(text), att(w, 'A-in', 'B-in', 'primer'));
  assert.match(text, /^NEED_MB=6656$/m); assert.match(text, /^CPUS=4$/m);
  assert.match(text, /^# SCOPE: js\/foo\/\*\*$/m);
  assert.doesNotMatch(text, /# LANE:/);
  assert.match(text, /^WAIT_LOG='\^NOIBO_MERGED P '$/m);
  assert.equal(opt(text, 'tag'), 'NEW');
  assert.equal(opt(text, 'task-file'), `${w}/phaseD/jobs/NEW.md`);
  assert.equal(argsOf(text).filter((x) => x === '--tag').length, 1);
  for (const k of ['repo', 'base', 'model', 'effort', 'timeout-min', 'cpus', 'memory', 'work-mb', 'exclude', 'assets', 'deps']) assert.ok(argsOf(text).includes(`--${k}`), k);
  assert.match(logOf(w), /^QUEUED NEW from ORIG \(redo\.mjs\) \d\d:\d\d$/m);
  assert.deepEqual(fs.readdirSync(`${w}/phaseD/box/queue-vps`).filter((f) => f.includes('tmp')), []);
  // job phải source được: mọi dòng không chú thích đúng dạng (luật validateBallast của fillq)
  for (const l of text.split('\n')) { const t = l.trim(); if (!t || t.startsWith('#')) continue; assert.match(t, /^(NEED_MB=\d+|CPUS=\d+|WAIT_LOG='[^'`$]*'|ARGS=\([^`$;&|<>]*\))$/); }
});

test('--add-attach (tên trần + đường dẫn) và --drop-attach (tên + đường dẫn); bỏ cái không có ⇒ từ chối', () => {
  const { w, cfg } = mkWork();
  put(w, 'queue-vps2/09-ORIG.sent', jobText(w));
  const r = planRedo(base({ addAttach: ['C-in', `${w}\\box-attach\\EMPTY-in`, 'A-in'], dropAttach: ['B-in'] }), cfg);
  assert.deepEqual(attachesOf(r.text), att(w, 'A-in', 'primer', 'C-in', 'EMPTY-in'));
  assert.ok(r.notes.some((n) => /A-in: đã có/.test(n)));
  assert.ok(r.notes.some((n) => /EMPTY-in: thư mục rỗng/.test(n)));
  const r2 = planRedo(base({ dropAttach: [`${w}/box-attach/A-in/`] }), cfg);
  assert.deepEqual(attachesOf(r2.text), att(w, 'B-in', 'primer'));
  refused(() => planRedo(base({ dropAttach: ['ZZ-in'] }), cfg), /--drop-attach ZZ-in: việc gốc không có/);
});

test('đính kèm thiếu ⇒ từ chối (thêm mới hoặc của gốc đã mất), trong thư mục lượt hộp ⇒ từ chối', () => {
  const { w, cfg } = mkWork();
  put(w, 'queue-vps/280-ORIG.done', jobText(w, { attach: att(w, 'A-in', 'GONE-in', 'primer') }));
  refused(() => planRedo(base(), cfg), /GONE-in: không có thư mục này \(đính kèm của gốc/);
  assert.equal(planRedo(base({ dropAttach: ['GONE-in'] }), cfg).attach.length, 2);
  refused(() => planRedo(base({ dropAttach: ['GONE-in'], addAttach: ['NOPE-in'] }), cfg), /NOPE-in: không có thư mục này/);
  refused(() => planRedo(base({ dropAttach: ['GONE-in'], addAttach: [`${w}/box/run1`] }), cfg), /thư mục lượt hộp/);
  refused(() => planRedo(base({ dropAttach: ['GONE-in'], addAttach: [w] }), cfg), /chứa .*box/);
  assert.ok(!fs.existsSync(`${w}/phaseD/box/queue-vps/09-NEW.job`));
  assert.doesNotMatch(logOf(w), /QUEUED/);
});

test('làn VPS: đường dẫn ngoài hp-world-work ⇒ từ chối; làn laptop nhận', () => {
  const { w, cfg } = mkWork();
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'redo-out-')).replace(/\\/g, '/'); made.push(out);
  fs.writeFileSync(`${out}/f.txt`, 'x');
  put(w, 'queue-vps/280-ORIG.done', jobText(w));
  refused(() => planRedo(base({ addAttach: [out] }), cfg), /vpssync không gửi lên VPS/);
  assert.equal(planRedo(base({ addAttach: [out], lane: 'laptop' }), cfg).dir, cfg.lanes.laptop);
});

test('--base box/* cùng --deps ⇒ từ chối; --deps none thì được', () => {
  const { w, cfg } = mkWork();
  put(w, 'queue-vps/280-ORIG.done', jobText(w));
  refused(() => planRedo(base({ base: 'box/ORIG' }), cfg), /--base box\/ORIG cùng --deps both/);
  put(w, 'queue-vps/281-ORIGB.done', jobText(w, { tag: 'ORIGB', base: 'box/ORIG' }));
  refused(() => planRedo(base({ from: 'ORIGB' }), cfg), /cùng --deps both/);   // base box/ của chính gốc
  const { w: w2, cfg: c2 } = mkWork();
  put(w2, 'queue-vps/280-ORIG.done', jobText(w2, { deps: 'none', mem: '6g', need: 6144 }));
  assert.equal(opt(planRedo(base({ base: 'box/ORIG' }), c2).text, 'base'), 'box/ORIG');
});

test('tag mới đã có ở bất kỳ hàng nào ⇒ từ chối, không ghi gì', () => {
  const { w, cfg } = mkWork();
  put(w, 'queue-vps/280-ORIG.done', jobText(w));
  fs.writeFileSync(`${w}/phaseD/box/queue2/207-NEW.log`, 'x');
  refused(() => redo(base(), cfg), /tag NEW đã có việc: queue2\/207-NEW\.log/);
  fs.rmSync(`${w}/phaseD/box/queue2/207-NEW.log`);
  fs.writeFileSync(`${w}/phaseD/jobs/queue/482-NEW.job`, 'x');
  refused(() => redo(base(), cfg), /queue\/482-NEW\.job/);
  fs.rmSync(`${w}/phaseD/jobs/queue/482-NEW.job`);
  fs.writeFileSync(`${w}/phaseD/box/queue-vps2/09-NEWX.sent`, 'x');   // tag khác (NEWX) không tính
  refused(() => redo(base({ tag: 'ORIG' }), cfg), /--tag phải khác --from/);
  assert.equal(redo(base(), cfg).written, true);
  refused(() => redo(base({ num: '300' }), cfg), /tag NEW đã có việc: queue-vps\/09-NEW\.job/);
  assert.equal(logOf(w).match(/^QUEUED/gm).length, 1);
});

test('gốc = tệp MỚI NHẤT trong .done/.failed-*.done/.sent ở mọi hàng; .moved-*/.cancelled không tính; hoà ⇒ .done', () => {
  const { w, cfg } = mkWork();
  const t0 = 1_800_000_000;
  put(w, 'queue-vps/280-ORIG.failed-11081222.done', jobText(w, { attach: att(w, 'A-in') }), t0 + 100);
  put(w, 'queue-vps/280-ORIG.sent', jobText(w, { attach: att(w, 'A-in', 'B-in') }), t0 + 200);
  put(w, 'queue-vps2/281-ORIG.moved-vps1', jobText(w, { attach: att(w, 'C-in') }), t0 + 900);
  put(w, 'queue-vps/280-ORIG.cancelled', jobText(w, { attach: att(w, 'C-in') }), t0 + 950);
  let { orig } = findOriginal('ORIG', cfg);
  assert.equal(orig.name, '280-ORIG.sent');
  assert.deepEqual(attachesOf(planRedo(base(), cfg).text), [...att(w, 'A-in', 'B-in'), cfg.primer]);
  put(w, 'queue-vps/280-ORIG.done', jobText(w, { attach: att(w, 'A-in', 'B-in', 'C-in') }), t0 + 300);
  assert.equal(findOriginal('ORIG', cfg).orig.name, '280-ORIG.done');
  put(w, 'queue-vps2/282-ORIG.failed-11090101.done', jobText(w, { attach: att(w, 'B-in') }), t0 + 400);
  ({ orig } = findOriginal('ORIG', cfg));
  assert.equal(orig.name, '282-ORIG.failed-11090101.done'); assert.equal(orig.lane, 'vps2');
  assert.equal(planRedo(base(), cfg).lane, 'vps2');   // làn mặc định = làn của gốc
  put(w, 'queue-vps2/282-ORIG.done', jobText(w), t0 + 400);   // hoà mtime ⇒ .done thắng
  assert.equal(findOriginal('ORIG', cfg).orig.name, '282-ORIG.done');
  assert.equal(findOriginal('ORI', cfg).orig, null);   // tiền tố tag khác không khớp
  refused(() => planRedo(base({ from: 'NOPE' }), cfg), /không thấy việc gốc NOPE/);
});

test('gốc chỉ ở hàng cũ queue/ ⇒ cần --lane; --lane laptop ghi vào queue2', () => {
  const { w, cfg } = mkWork();
  put(w, 'queue/07-ORIG.done', jobText(w));
  refused(() => planRedo(base(), cfg), /cần --lane/);
  const r = redo(base({ lane: 'laptop', num: '283' }), cfg);
  assert.equal(r.path, `${w}/phaseD/box/queue2/283-NEW.job`);
});

test('--memory: NEED_MB theo --memory; gốc lệch được sửa; < --work-mb hoặc dưới cổng box_codex ⇒ từ chối', () => {
  const { w, cfg } = mkWork();
  put(w, 'queue-vps/280-ORIG.done', jobText(w, { need: 6144 }));   // gốc lệch: NEED 6144, --memory 6656m
  let r = planRedo(base(), cfg);
  assert.match(r.text, /^NEED_MB=6656$/m); assert.ok(r.notes.some((n) => /NEED_MB 6144 → 6656/.test(n)));
  r = planRedo(base({ memory: '8g', timeoutMin: '420', model: 'gpt-6-astra' }), cfg);
  assert.match(r.text, /^NEED_MB=8192$/m);
  assert.equal(opt(r.text, 'memory'), '8g'); assert.equal(opt(r.text, 'timeout-min'), '420'); assert.equal(opt(r.text, 'model'), 'gpt-6-astra');
  refused(() => planRedo(base({ memory: '2g' }), cfg), /< --work-mb|--work-mb 2560 > --memory/);
  refused(() => planRedo(base({ memory: '3g' }), cfg), /tối thiểu cho --assets lite --deps both/);
  refused(() => planRedo(base({ memory: '12g' }), cfg), /512m\.\.10g/);
  assert.ok(planRedo(base({ memory: '6g' }), cfg).notes.some((n) => /6656m/.test(n)));
  refused(() => planRedo(base({ timeoutMin: '0' }), cfg), /--timeout-min 1\.\.720/);
});

test('--dry chỉ in, không ghi tệp lẫn log', () => {
  const { w, cfg } = mkWork();
  put(w, 'queue-vps/280-ORIG.done', jobText(w));
  const r = redo(base({ dry: true }), cfg);
  assert.equal(r.written, false); assert.match(r.text, /--tag NEW/);
  assert.ok(!fs.existsSync(r.path)); assert.doesNotMatch(logOf(w), /QUEUED/);
});

test('primer tự thêm khi thiếu; --drop-attach primer thì tôn trọng', () => {
  const { w, cfg } = mkWork();
  put(w, 'queue2/207-ORIG.done', jobText(w, { attach: att(w, 'A-in') }));
  let r = planRedo(base(), cfg);
  assert.deepEqual(attachesOf(r.text), [...att(w, 'A-in'), cfg.primer]);
  assert.ok(r.notes.some((n) => /tự thêm --attach .*primer/.test(n)));
  put(w, 'queue2/208-ORIGP.done', jobText(w, { tag: 'ORIGP' }));
  r = planRedo(base({ from: 'ORIGP', dropAttach: ['primer'] }), cfg);
  assert.deepEqual(attachesOf(r.text), att(w, 'A-in', 'B-in'));
});

test('WAIT_LOG: giữ của gốc / thay bằng --wait / bỏ bằng --wait \'\'; regex hỏng hoặc có dấu \' ⇒ từ chối', () => {
  const { w, cfg } = mkWork();
  put(w, 'queue-vps/280-ORIG.done', jobText(w));
  let r = planRedo(base(), cfg);
  assert.match(r.text, /^WAIT_LOG='\^NOIBO_MERGED P '$/m); assert.ok(r.notes.some((n) => /ĐÃ thoả/.test(n)));
  r = planRedo(base({ wait: '^NOIBO_MERGED Q ' }), cfg);
  assert.match(r.text, /^WAIT_LOG='\^NOIBO_MERGED Q '$/m); assert.ok(r.notes.some((n) => /chưa thoả/.test(n)));
  r = planRedo(base({ wait: '' }), cfg);
  assert.doesNotMatch(r.text, /WAIT_LOG/);
  refused(() => planRedo(base({ wait: '^DEPS_OK (' }), cfg), /regex hỏng/);
  refused(() => planRedo(base({ wait: "^X'" }), cfg), /không được có '/);
  r = planRedo(base({ wait: '^DEPS_OK NEW ' }), cfg);
  assert.ok(r.notes.some((n) => /deps\.json chưa có luật "NEW"/.test(n)));
  assert.ok(r.notes.some((n) => /REQUIRES/.test(n)) === false);   // đặc tả là jobs/NEW.md ⇒ không nhắc
  r = planRedo(base({ tag: 'NEWD', wait: '^DEPS_OK NEWD ' }), cfg);
  assert.ok(!r.notes.some((n) => /chưa có luật/.test(n)));
  assert.ok(r.notes.some((n) => /REQUIRES trong jobs\/NEWD\.md/.test(n)));
});

test('gốc CRLF + WAIT_LOG có chú thích đuôi đọc được; ARGS nhiều dòng / dòng lạ ⇒ từ chối', () => {
  const { w, cfg } = mkWork();
  put(w, 'queue-vps/280-ORIG.done', jobText(w, { wait: "WAIT_LOG='^NOIBO_MERGED P[FBc]* '   # 05/11 chú thích" }).replace(/\n/g, '\r\n'));
  const r = planRedo(base(), cfg);
  assert.doesNotMatch(r.text, /\r/); assert.match(r.text, /^WAIT_LOG='\^NOIBO_MERGED P\[FBc\]\* '$/m);
  put(w, 'queue-vps/281-ML.done', `NEED_MB=6656\nCPUS=4\nARGS=(--repo x --base noibo\n --tag ML)\n`);
  refused(() => planRedo(base({ from: 'ML' }), cfg), /ARGS không nằm trên một dòng/);
  put(w, 'queue-vps/282-ODD.done', jobText(w, { tag: 'ODD' }) + 'rm -rf /tmp/x\n');
  refused(() => planRedo(base({ from: 'ODD' }), cfg), /dòng lạ/);
  assert.deepEqual(parseJob('NEED_MB=1\nCPUS=2\nWAIT_LOG=\nARGS=(--tag A)\n').wait, '');
});

test('--deps mà đặc tả có npm install trong khối mã ⇒ từ chối (trừ --allow-npm-task trong ARGS)', () => {
  const { w, cfg } = mkWork();
  fs.writeFileSync(`${w}/phaseD/jobs/NPM.md`, '# x\nKhông chạy npm ci.\n```sh\ncd server && npm ci\n```\n');
  put(w, 'queue-vps/280-ORIG.done', jobText(w));
  refused(() => planRedo(base({ taskFile: 'NPM.md' }), cfg), /lệnh cài npm trong khối mã/);
  put(w, 'queue-vps/281-ORIGA.done', jobText(w, { tag: 'ORIGA', extra: ' --allow-npm-task' }));
  assert.ok(planRedo(base({ from: 'ORIGA', taskFile: 'NPM.md' }), cfg));
  refused(() => planRedo(base({ taskFile: 'MISSING.md' }), cfg), /MISSING\.md: không có tệp này/);
});

test('git: nhánh box/<newTag> đã có ⇒ từ chối; --base không có ⇒ từ chối', () => {
  const g = spawnSync('git', ['--version'], { encoding: 'utf8' });
  if (g.status !== 0) return;
  const { w } = mkWork();
  const repo = `${w}/repo`; fs.mkdirSync(repo);
  const run = (...a) => { const r = spawnSync('git', ['-C', repo, ...a], { encoding: 'utf8' }); assert.equal(r.status, 0, r.stderr); };
  run('init', '-q', '-b', 'noibo'); fs.writeFileSync(`${repo}/a.txt`, 'a'); run('add', 'a.txt');
  run('-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-q', '-m', 'a'); run('branch', 'box/TAKEN');
  const cfg = config({ work: w, git: repo });
  put(w, 'queue-vps/280-ORIG.done', jobText(w));
  assert.ok(planRedo(base(), cfg));
  refused(() => planRedo(base({ tag: 'TAKEN' }), cfg), /nhánh box\/TAKEN đã có/);
  refused(() => planRedo(base({ base: 'rv/none' }), cfg), /--base rv\/none: không có/);
});

// sửa 08/11: redo giữ WAIT_LOG gốc (đã thoả) ⇒ phải tự kiểm điều kiện tiên quyết của --task-file, không thì hộp mở trên upstream dở
const PRE_SPEC = ['# NEW spec (redo)', 'REQUIRES: js/a.js :: export function a\\(', 'REQUIRES_NOT: docs/R.md :: ^STATUS:\\s*GO\\s*$',
  'REQUIRES_LOG: ^NOIBO_MERGED UP(?:c|F|B)*\\s', 'Prose.'].join('\n');
const FILES = { 'js/a.js': 'export function a() {}\n', 'docs/R.md': 'STATUS: PARTIAL\n' };
const reader = (files) => (p) => (Object.hasOwn(files, p) ? files[p] : null);
test('precheck: --task-file thiếu điều kiện ⇒ từ chối (dù WAIT_LOG gốc đã thoả), không ghi gì; đủ ⇒ ghi + ghi chú', () => {
  const { w } = mkWork();
  const cfg = config({ work: w, git: null, readFile: reader(FILES) });
  put(w, 'queue-vps2/005-ORIG.sent', jobText(w, { wait: "WAIT_LOG='^DEPS_OK ORIG '" }));
  fs.appendFileSync(`${w}/phaseD/final_gate.log`, 'DEPS_OK ORIG 10:01 (P abc1234; depsd)\n');
  fs.writeFileSync(`${w}/phaseD/jobs/NEW.md`, PRE_SPEC);
  refused(() => redo(base(), cfg), /precheck NEW\.md: thiếu 1\/3 điều kiện: LOG \/\^NOIBO_MERGED UP.*--gate .*"NEW": \[\].*--force-unmet/);
  assert.deepEqual(fs.readdirSync(`${w}/phaseD/box/queue-vps2`), ['005-ORIG.sent']); assert.doesNotMatch(logOf(w), /QUEUED/);
  // STALL của depsd chép regex vào nhật ký — không được tự thoả
  fs.appendFileSync(`${w}/phaseD/final_gate.log`, 'STALL contract NEW: thiếu 1 điều kiện: LOG /^NOIBO_MERGED UP(?:c|F|B)*\\s/ 10:02 (depsd)\n');
  refused(() => planRedo(base(), cfg), /thiếu 1\/3/);
  // REQUIRES_NOT khớp / REQUIRES thiếu tệp cũng chặn
  const c2 = config({ work: w, git: null, readFile: reader({ 'docs/R.md': 'STATUS: GO\n' }) });
  fs.appendFileSync(`${w}/phaseD/final_gate.log`, 'NOIBO_MERGED UPF 1234abcd 10:05\n');
  refused(() => planRedo(base(), c2), /thiếu 2\/3 điều kiện: js\/a\.js \/export function a\\\(\/ ; NOT docs\/R\.md/);
  // không có kho git và không readFile ⇒ REQUIRES tính thiếu (đóng an toàn)
  refused(() => planRedo(base(), config({ work: w, git: null })), /không có kho git/);
  // đủ ⇒ ghi, WAIT_LOG gốc giữ nguyên
  const r = redo(base(), cfg);
  assert.equal(r.written, true); assert.ok(r.notes.some((n) => /precheck NEW\.md: đủ 3\/3/.test(n)));
  assert.match(fs.readFileSync(r.path, 'utf8'), /^WAIT_LOG='\^DEPS_OK ORIG '$/m);
  // đặc tả không hợp đồng ⇒ không ghi chú precheck
  assert.ok(!planRedo(base({ tag: 'NEW2', taskFile: 'ORIG.md' }), cfg).notes.some((n) => /precheck/.test(n)));
});

test('precheck: --force-unmet vẫn ghi (CHÚ Ý); --gate ⇒ WAIT_LOG ^DEPS_OK <newTag> + cần luật deps.json; không đi cùng --wait/--force-unmet', () => {
  const { w } = mkWork();
  const cfg = config({ work: w, git: null, readFile: reader(FILES) });
  put(w, 'queue-vps2/005-ORIG.sent', jobText(w, { wait: "WAIT_LOG='^DEPS_OK ORIG '" }));
  fs.writeFileSync(`${w}/phaseD/jobs/NEW.md`, PRE_SPEC); fs.writeFileSync(`${w}/phaseD/jobs/NEWD.md`, PRE_SPEC);
  let r = planRedo(base({ forceUnmet: true }), cfg);
  assert.ok(r.notes.some((n) => /CHÚ Ý --force-unmet: precheck NEW\.md: thiếu 1\/3/.test(n)));
  // --gate, deps.json chưa có luật NEW ⇒ từ chối và in luật gợi ý (gốc có luật thì chép phụ thuộc của gốc)
  refused(() => planRedo(base({ gate: true }), cfg), /--gate: deps\.json chưa có luật "NEW" .*thêm "NEW": \[\]/);
  fs.writeFileSync(`${w}/phaseD/deps.json`, '{"NEWD":["P"],"ORIG":["P","Q"]}');
  refused(() => planRedo(base({ gate: true }), cfg), /thêm "NEW": \["P","Q"\]/);
  // --gate có luật ⇒ ghi, WAIT_LOG mới, ghi chú depsd.next giữ
  r = redo(base({ tag: 'NEWD', taskFile: 'NEWD.md', gate: true }), cfg);
  assert.match(fs.readFileSync(r.path, 'utf8'), /^WAIT_LOG='\^DEPS_OK NEWD '$/m);
  assert.ok(r.notes.some((n) => /thiếu 1\/3.*depsd\.next giữ NEWD/.test(n)));
  // WAIT_LOG ^DEPS_OK <newTag> đưa bằng --wait + có luật ⇒ như --gate
  fs.writeFileSync(`${w}/phaseD/deps.json`, '{"NEWD":["P"],"NEWE":[]}');
  assert.ok(planRedo(base({ tag: 'NEWE', taskFile: 'NEWD.md', wait: '^DEPS_OK NEWE ' }), cfg).notes.some((n) => /depsd\.next giữ NEWE/.test(n)));
  refused(() => planRedo(base({ tag: 'NEWF', taskFile: 'NEWD.md', wait: '^DEPS_OK NEWF ' }), cfg), /precheck NEWD\.md: thiếu/);   // không luật
  refused(() => planRedo(base({ gate: true, wait: '^X ' }), cfg), /--gate .*không đi cùng --wait/);
  refused(() => planRedo(base({ gate: true, forceUnmet: true }), cfg), /chọn một/);
  assert.deepEqual(parseCli(['--gate', '--force-unmet', '--dry']).opts, { addAttach: [], dropAttach: [], gate: true, forceUnmet: true, dry: true });
});

test('CLI: --dry in việc (mã 0); từ chối (mã 2); tham số lạ / --wait thiếu giá trị', () => {
  const { w } = mkWork();
  put(w, 'queue-vps/280-ORIG.done', jobText(w));
  const env = { ...process.env, HP_REDO_WORK: w, HP_REDO_GIT: '' };
  const cli = (...a) => spawnSync(process.execPath, [path.join(HERE, 'redo.mjs'), ...a], { encoding: 'utf8', env });
  let r = cli('--from', 'ORIG', '--tag', 'NEW', '--task-file', 'NEW.md', '--add-attach', 'C-in', '--dry');
  assert.equal(r.status, 0, r.stderr); assert.match(r.stdout, /^ARGS=\(.*--attach \S+\/C-in\)$/m); assert.match(r.stdout, /--dry, không ghi/);
  assert.ok(!fs.existsSync(`${w}/phaseD/box/queue-vps/09-NEW.job`));
  r = cli('--from', 'ORIG', '--tag', 'NEW', '--task-file', 'NEW.md', '--num', '290');
  assert.equal(r.status, 0, r.stderr); assert.ok(fs.existsSync(`${w}/phaseD/box/queue-vps/290-NEW.job`));
  assert.match(r.stdout, /# log: QUEUED NEW from ORIG \(redo\.mjs\)/);
  r = cli('--from', 'ORIG', '--tag', 'NEW', '--task-file', 'NEW.md');
  assert.equal(r.status, 2); assert.match(r.stderr, /TỪ CHỐI: tag NEW đã có việc/);
  r = cli('--from', 'ORIG', '--tag', 'NEW2', '--task-file', 'NEW.md', '--attach', 'C-in');
  assert.equal(r.status, 2); assert.match(r.stderr, /tham số lạ: --attach \(dùng --add-attach\)/);
  assert.deepEqual(parseCli(['--wait', '--dry']).errors.length, 1);
  assert.equal(parseCli(['--wait', '^X ', '--no-wait']).opts.wait, '');
  assert.equal(parseCli(['--wait', '--weird']).opts.wait, '--weird');
  assert.deepEqual(parseCli(['--add-attach', 'a', '--add-attach', 'b', '--drop-attach', 'c']).opts, { addAttach: ['a', 'b'], dropAttach: ['c'] });
});
