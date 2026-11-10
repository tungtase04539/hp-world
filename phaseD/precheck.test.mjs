import * as HPW from './env.mjs';
// precheck.test.mjs — kiểm precheck.mjs + depsd.next.mjs (08/11/2026): node --test precheck.test.mjs
// Phần thuần dùng bộ đọc giả; phần tích hợp dựng kho git tạm (nhánh noibo) và thư mục phaseD tạm, chạy depsd.next.mjs / CLI precheck
// với DEPSD_PD/DEPSD_REPO trỏ vào đó — KHÔNG đụng final_gate.log/deps.json thật. Phần so sánh với depsd cũ đọc noibo thật (chỉ đọc).
import test, { after } from 'node:test'; import assert from 'node:assert/strict';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { execFileSync, spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { parseContracts, checkPreconditions, specFor, gitReader, logForContracts } from './precheck.mjs';
const HERE = path.dirname(fileURLToPath(import.meta.url));
const fake = (files) => (p) => (Object.prototype.hasOwnProperty.call(files, p) ? files[p] : null);

test('parseContracts: ba dạng, bọc <!-- -->, CRLF, bỏ qua văn xuôi và PROVIDES, dòng sai dạng ⇒ BAD', () => {
  const spec = [
    'REQUIRES: js/a.js :: export function a\\(',
    '  <!-- REQUIRES_NOT: docs/R.md :: ^STATUS:\\s*GO\\s*$ -->',
    'REQUIRES_LOG: ^NOIBO_MERGED XB5b(?:c|F|B)*\\s  \r',   // khoảng trắng cuối dòng bị cắt (như depsd cũ) ⇒ ranh giới tag viết \s
    'PROVIDES: js/b.js :: export const B',
    'Prose: each spec lists `REQUIRES: <path> :: <regex>` lines.',
    '- REQUIRES: in a bullet is prose too',
    'REQUIRES: js/c.js',
    'REQUIRES_LOGS: ^X',
  ].join('\n');
  const c = parseContracts(spec);
  assert.deepEqual(c.map((x) => [x.kind, x.path, x.re]), [
    ['REQUIRES', 'js/a.js', 'export function a\\('],
    ['REQUIRES_NOT', 'docs/R.md', '^STATUS:\\s*GO\\s*$'],
    ['REQUIRES_LOG', null, '^NOIBO_MERGED XB5b(?:c|F|B)*\\s'],
    ['BAD', null, null],
    ['BAD', null, null],
  ]);
  assert.deepEqual(parseContracts(''), []);
  assert.deepEqual(parseContracts(undefined), []);
});

test('checkPreconditions: REQUIRES / REQUIRES_NOT / REQUIRES_LOG đúng nghĩa, tệp thiếu, regex lỗi, BAD đóng an toàn', () => {
  const files = { 'js/place.js': 'export const PASSES=Object.freeze([poles,wires]);\n', 'docs/R.md': 'x\nSTATUS: PARTIAL\n' };
  const log = 'NOIBO_MERGED XB5bF 1234abcd 18:00\nDEPS_OK Z 18:01 (depsd)\n';
  const run = (spec) => checkPreconditions(spec, { readFile: fake(files), log });
  assert.equal(run('REQUIRES: js/place.js :: export const PASSES\\b').ok, true);
  assert.deepEqual(run('REQUIRES: js/place.js :: PASSES=Object\\.freeze\\(\\[\\s*poles\\s*,\\s*wires(?:\\s*,\\s*\\w+){6}').miss,
    ['js/place.js /PASSES=Object\\.freeze\\(\\[\\s*poles\\s*,\\s*wires(?:\\s*,\\s*\\w+){6}/']);   // nhãn giữ đúng dạng depsd cũ
  const missing = run('REQUIRES: js/none.js :: .');
  assert.equal(missing.ok, false); assert.match(missing.results[0].why, /không có/);
  assert.equal(run('REQUIRES_NOT: docs/R.md :: ^STATUS:\\s*GO\\s*$').ok, true);
  assert.deepEqual(run('REQUIRES_NOT: docs/R.md :: ^STATUS:\\s*PARTIAL').miss, ['NOT docs/R.md /^STATUS:\\s*PARTIAL/']);
  assert.equal(run('REQUIRES_NOT: docs/absent.md :: .').ok, true, 'tệp không có ⇒ REQUIRES_NOT đạt');
  assert.equal(run('REQUIRES_LOG: ^NOIBO_MERGED XB5b(?:c|F|B)*\\s').ok, true);
  assert.equal(run('REQUIRES_LOG: ^NOIBO_MERGED XB5(?:c|F|B)*\\s').ok, false, '\\s chặn XB5 khớp nhầm XB5bF');
  assert.deepEqual(run('REQUIRES_LOG: ^NOIBO_MERGED XB2cH(?:c|F|B)*\\s').miss, ['LOG /^NOIBO_MERGED XB2cH(?:c|F|B)*\\s/']);
  assert.equal(run('REQUIRES_LOG: ^DEPS_OK Z ').ok, true, "cờ 'm': ^ khớp đầu mỗi dòng");
  const badRe = run('REQUIRES: js/place.js :: ([');
  assert.equal(badRe.ok, false); assert.match(badRe.results[0].why, /regex lỗi/);
  assert.equal(run('REQUIRES_NOT: js/place.js :: ([').ok, false, 'regex lỗi ở REQUIRES_NOT cũng là thiếu');
  assert.deepEqual(run('REQUIRES: js/place.js').miss.length, 1);
  // "ends with STATUS: PARTIAL" (dòng cuối) viết được bằng (?![\s\S])
  assert.equal(run('REQUIRES: docs/R.md :: ^STATUS:\\s*PARTIAL\\b[^\\n]*\\s*(?![\\s\\S])').ok, true);
  assert.equal(checkPreconditions('REQUIRES: docs/R.md :: ^STATUS:\\s*PARTIAL\\b[^\\n]*\\s*(?![\\s\\S])', { readFile: fake({ 'docs/R.md': 'STATUS: PARTIAL\nSTATUS: GO\n' }), log }).ok, false);
  // tổng hợp: nhiều dòng, chỉ dòng thiếu vào miss, results giữ thứ tự
  const all = run(['REQUIRES: js/place.js :: poles', 'REQUIRES_NOT: docs/R.md :: GO', 'REQUIRES_LOG: ^ABANDON\\s', 'văn xuôi'].join('\n'));
  assert.deepEqual(all.results.map((r) => r.ok), [true, true, false]);
  assert.deepEqual(all.miss, ['LOG /^ABANDON\\s/']);
  assert.deepEqual(run('không có hợp đồng nào').results, []);
  assert.equal(run('không có hợp đồng nào').ok, true);
});

test('checkPreconditions: bộ đọc ngoài được gọi mỗi dòng; nhật ký không đọc được ⇒ REQUIRES_LOG thiếu', () => {
  let reads = 0; const rd = (p) => { reads++; return p === 'a' ? 'x' : null; };
  const r = checkPreconditions('REQUIRES: a :: x\nREQUIRES: a :: y\nREQUIRES_NOT: a :: z', { readFile: rd, logFile: path.join(os.tmpdir(), 'khong-co-nhat-ky.log') });
  assert.deepEqual(r.results.map((x) => x.ok), [true, false, true]);
  assert.equal(reads, 3, 'bộ đọc giả không cache — gitReader mới cache (xem test git)');
  assert.equal(checkPreconditions('REQUIRES_LOG: ^X', { readFile: rd, logFile: path.join(os.tmpdir(), 'khong-co-nhat-ky.log') }).ok, false, 'không đọc được nhật ký ⇒ thiếu');
});

test('REQUIRES_LOG phải neo ^<tên mốc>; dòng STALL/(depsd) tự sinh không thoả hợp đồng (sửa 08/11: tự mở cổng sau 1 phút)', () => {
  const R = String.raw, kinds = (s) => parseContracts(s).map((c) => c.kind);
  assert.deepEqual(kinds(R`REQUIRES_LOG: OWNER_X_DONE \S`), ['BAD'], 'không neo');
  assert.deepEqual(kinds(R`REQUIRES_LOG: GATE_C_OK\b`), ['BAD']);
  assert.deepEqual(kinds(R`REQUIRES_LOG: ^.*OWNER_X_DONE`), ['BAD'], '^.* là ký tự đại diện');
  assert.deepEqual(kinds(R`REQUIRES_LOG: ^\S*OWNER_X_DONE`), ['BAD']);
  assert.deepEqual(kinds(R`<!-- REQUIRES_LOG: (?:^A_DONE) -->`), ['BAD']);
  assert.deepEqual(kinds([R`REQUIRES_LOG: ^OWNER_X_DONE \S`, R`REQUIRES_LOG: ^(?:OWNER_H2_LISTEN_DONE \S|OWNER_VOICE_SAMPLE_WAIVED\s)`, R`REQUIRES_LOG: ^(A_DONE|B_DONE)\s`, 'REQUIRES_LOG: ^_X'].join('\n')),
    ['REQUIRES_LOG', 'REQUIRES_LOG', 'REQUIRES_LOG', 'REQUIRES_LOG']);
  const bad = checkPreconditions(R`REQUIRES_LOG: OWNER_X_DONE \S`, { readFile: fake({}), log: 'OWNER_X_DONE yes 10:00\n' });
  assert.equal(bad.ok, false, 'BAD ⇒ thiếu dù nhật ký có dòng'); assert.match(bad.results[0].why, /phải neo/);
  // tái hiện: depsd.next ghi STALL chép regex vào nhật ký; vòng sau regex KHÔNG được tự thoả (dòng depsd/twinauto bị lọc)
  for (const re of [R`^OWNER_X_DONE \S`, R`^(?:OWNER_X_DONE|GATE_Z)\b`]) {
    let log = 'NOIBO_MERGED B 1234abcd 18:00\n';
    const r1 = checkPreconditions(`REQUIRES_LOG: ${re}`, { readFile: fake({}), log });
    assert.equal(r1.ok, false);
    log += `STALL contract J: phụ thuộc đã gộp nhưng noibo/nhật ký thiếu ${r1.miss.length} điều kiện: ${r1.miss.join(' ; ')} 20:00 (depsd)\n`;
    log += `DEPS_WAIT_FU J: chờ OWNER_X_DONE xFU gộp 20:01 (depsd)\nTWIN_AUTO_FAIL J: redo từ chối — LOG /${re}/ (twinauto) 20:02\nSTALL twinauto: OWNER_X_DONE x 20:03\n`;
    assert.equal(checkPreconditions(`REQUIRES_LOG: ${re}`, { readFile: fake({}), log }).ok, false, re);
    assert.equal(checkPreconditions(`REQUIRES_LOG: ${re}`, { readFile: fake({}), log: log + 'OWNER_X_DONE by-owner 20:05\n' }).ok, true, 'dấu mốc thật vẫn mở');
  }
  // dòng thật vẫn giữ: DEPS_OK (…; depsd) không bị lọc
  assert.equal(logForContracts('DEPS_OK Z 18:01 (B 1; depsd)\nSTALL x\nDEPS_WAIT_FU J: chờ y 1 (depsd)\r\nNOIBO_MERGED Q 1 1\nDEPS_OK Y 1 (depsd)'), 'DEPS_OK Z 18:01 (B 1; depsd)\nNOIBO_MERGED Q 1 1\nDEPS_OK Y 1 (depsd)');
  assert.equal(checkPreconditions('REQUIRES_LOG: ^DEPS_OK Z ', { readFile: fake({}), log: 'DEPS_OK Z 18:01 (B 1; depsd)\n' }).ok, true);
});

const TMP = [];
const tmp = (p) => { const d = fs.mkdtempSync(path.join(os.tmpdir(), p)); TMP.push(d); return d; };
after(() => { for (const d of TMP) try { fs.rmSync(d, { recursive: true, force: true, maxRetries: 3 }); } catch {} });   // dọn rác thư mục tạm
const git = (repo, ...a) => execFileSync('git', ['-C', repo, ...a], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true });
function makeRepo(files) {
  const repo = tmp('precheck-repo-');
  git(repo, 'init', '-q'); git(repo, 'checkout', '-q', '-b', 'noibo');
  for (const [p, t] of Object.entries(files)) { fs.mkdirSync(path.dirname(path.join(repo, p)), { recursive: true }); fs.writeFileSync(path.join(repo, p), t); }
  git(repo, 'add', '-A'); git(repo, '-c', 'user.name=precheck-test', '-c', 'user.email=precheck@test.invalid', 'commit', '-q', '-m', 'fixture');
  return repo;
}

test('gitReader: đọc tệp trên ref, tệp thiếu ⇒ null, có cache', () => {
  const repo = makeRepo({ 'js/a.js': 'export function a(){}\n' });
  const rd = gitReader(repo, 'noibo');
  assert.equal(rd('js/a.js'), 'export function a(){}\n');
  assert.equal(rd('js/none.js'), null);
  fs.writeFileSync(path.join(repo, 'js/a.js'), 'đổi trong cây làm việc — không ảnh hưởng ref\n');
  assert.equal(rd('js/a.js'), 'export function a(){}\n');
  assert.equal(gitReader(repo, 'khong-co-ref')('js/a.js'), null);
  const r = checkPreconditions('REQUIRES: js/a.js :: export function a\\(\nREQUIRES_NOT: js/a.js :: TODO', { repo, log: '' });
  assert.equal(r.ok, true);
});

test('specFor: jobs/<tag>.md trước; không có thì --task-file của việc mang đúng --tag trong hàng; .done và tag khác bị bỏ qua', () => {
  const pd = tmp('precheck-pd-');
  fs.mkdirSync(`${pd}/jobs`, { recursive: true }); for (const d of ['box/queue-vps2', 'jobs/queue']) fs.mkdirSync(`${pd}/${d}`, { recursive: true });
  fs.writeFileSync(`${pd}/jobs/A.md`, 'spec A'); fs.writeFileSync(`${pd}/jobs/Base.md`, 'spec base');
  assert.equal(specFor('A', pd), `${pd}/jobs/A.md`);
  assert.equal(specFor('AF', pd), null);
  fs.writeFileSync(`${pd}/box/queue-vps2/005-AF.sent`, `NEED_MB=6656\nARGS=(--repo x --base noibo --task-file ${pd}/jobs/Base.md --tag AF --model m)\n`);
  assert.equal(specFor('AF', pd), `${pd}/jobs/Base.md`);
  fs.writeFileSync(`${pd}/box/queue-vps2/006-AFB.done`, `ARGS=(--task-file ${pd}/jobs/Base.md --tag AFB)\n`);
  assert.equal(specFor('AFB', pd), null, '.done không tính');
  fs.writeFileSync(`${pd}/box/queue-vps2/007-AG.job`, `ARGS=(--task-file ${pd}/jobs/Base.md --tag AGX)\n`);
  assert.equal(specFor('AG', pd), null, 'tệp tên AG nhưng --tag khác');
  fs.writeFileSync(`${pd}/box/queue-vps2/008-AH.job`, `ARGS=(--task-file ${pd}/jobs/khong-co.md --tag AH)\n`);
  assert.equal(specFor('AH', pd), null, 'task-file không tồn tại');
  fs.writeFileSync(`${pd}/box/queue-vps2/09-AI.job.hold`, `ARGS=(--task-file ${pd}/jobs/Base.md --tag AI --model m)\n`);
  assert.equal(specFor('AI', pd), `${pd}/jobs/Base.md`);
});

function waitFor(file, re, ms) {
  const end = Date.now() + ms;
  return new Promise((resolve) => { const t = setInterval(() => { let s = ''; try { s = fs.readFileSync(file, 'utf8'); } catch {} if (re.test(s) || Date.now() > end) { clearInterval(t); resolve(s); } }, 200); });
}

test('depsd.next.mjs (tích hợp, thư mục tạm): DEPS_OK khi đủ cả ba dạng; STALL contract khi REQUIRES_NOT khớp / REQUIRES_LOG thiếu; việc tag F đọc đặc tả gốc', async () => {
  const repo = makeRepo({ 'js/gfx/street/place.js': 'export const PASSES=Object.freeze([poles,wires]);\n', 'docs/X_REPORT.md': 'r\nSTATUS: PARTIAL\n' });
  const pd = tmp('precheck-depsd-');
  for (const d of ['jobs', 'box/queue-vps2', 'box/queue-vps', 'box/queue2', 'box/queue', 'jobs/queue']) fs.mkdirSync(`${pd}/${d}`, { recursive: true });
  fs.writeFileSync(`${pd}/deps.json`, JSON.stringify({ A: ['B'], C: ['B'], DF: ['B'], E: ['B'], W: ['NOPE'] }));
  fs.writeFileSync(`${pd}/final_gate.log`, 'NOIBO_MERGED B 1234abcd 18:00\n');
  fs.writeFileSync(`${pd}/jobs/A.md`, 'REQUIRES: js/gfx/street/place.js :: export const PASSES\\b\nREQUIRES_NOT: docs/X_REPORT.md :: ^STATUS:\\s*GO\\s*$\nREQUIRES_LOG: ^NOIBO_MERGED B(?:c|F|B)* \n');
  fs.writeFileSync(`${pd}/jobs/C.md`, '<!-- REQUIRES_NOT: docs/X_REPORT.md :: ^STATUS:\\s*PARTIAL -->\n');
  fs.writeFileSync(`${pd}/jobs/D.md`, 'REQUIRES_LOG: ^NOIBO_MERGED XB2cH(?:c|F|B)*\\s\n');
  fs.writeFileSync(`${pd}/box/queue-vps2/005-DF.sent`, `NEED_MB=6656\nCPUS=4\nWAIT_LOG='^DEPS_OK DF '\nARGS=(--repo r --base noibo --task-file ${pd}/jobs/D.md --tag DF --model gpt-6.1-sol)\n`);
  fs.writeFileSync(`${pd}/jobs/E.md`, 'chỉ văn xuôi, không hợp đồng\n');
  const child = spawn(process.execPath, [path.join(HERE, 'depsd.mjs')], { env: { ...process.env, DEPSD_PD: pd, DEPSD_REPO: repo }, stdio: 'ignore', windowsHide: true });
  try {
    const log = await waitFor(`${pd}/final_gate.log`, /^DEPS_OK E /m, 20000);   // một vòng xét A, C, DF, E, W theo thứ tự ⇒ E là dòng cuối
    assert.match(log, /^DEPS_OK A \d\d:\d\d \(B 1234abcd; depsd\)$/m);
    assert.match(log, /^DEPS_OK E /m, 'đặc tả không có hợp đồng ⇒ DEPS_OK như cũ');
    assert.match(log, /^STALL contract C: .*thiếu 1 điều kiện: NOT docs\/X_REPORT\.md /m);
    assert.match(log, /^STALL contract DF: .*LOG \/\^NOIBO_MERGED XB2cH/m, 'tag F không có jobs/DF.md ⇒ đọc --task-file D.md');
    assert.doesNotMatch(log, /DEPS_OK (C|DF|W) /);
  } finally { child.kill(); }
});

test('CLI: mã thoát 0 khi đạt, 1 khi thiếu, 2 khi thiếu đối số; --json', () => {
  const repo = makeRepo({ 'a.txt': 'hello\n' });
  const pd = tmp('precheck-cli-'); fs.mkdirSync(`${pd}/jobs`, { recursive: true });
  fs.writeFileSync(`${pd}/final_gate.log`, 'NOIBO_MERGED B 1 1\n');
  fs.writeFileSync(`${pd}/jobs/OK.md`, 'REQUIRES: a.txt :: hello\nREQUIRES_LOG: ^NOIBO_MERGED B ');
  fs.writeFileSync(`${pd}/jobs/NO.md`, 'REQUIRES_NOT: a.txt :: hello');
  const run = (...a) => { try { return { code: 0, out: execFileSync(process.execPath, [path.join(HERE, 'precheck.mjs'), ...a], { env: { ...process.env, DEPSD_PD: pd, DEPSD_REPO: repo }, encoding: 'utf8', windowsHide: true }) }; } catch (e) { return { code: e.status, out: String(e.stdout) }; } };
  const ok = run('OK'); assert.equal(ok.code, 0); assert.match(ok.out, /ĐẠT/);
  const no = run('NO'); assert.equal(no.code, 1); assert.match(no.out, /MISS NOT a\.txt/);
  assert.equal(run().code, 2);
  const js = JSON.parse(run('OK', 'NO', '--json').out); assert.deepEqual(js.map((x) => x.ok), [true, false]);
  assert.equal(run('KHONGCO').code, 1);
});

test('tương thích depsd cũ: đặc tả chỉ có REQUIRES ⇒ cùng danh sách thiếu như requiresMissing cũ (đọc noibo thật, chỉ đọc)', { skip: !fs.existsSync(`${HPW.HPW_REPO}/.git`) && 'không có kho thật' }, () => {
  const REPO = `${HPW.HPW_REPO}`, J = `${HERE}/jobs`;
  const oldMissing = (spec) => {   // chép nguyên văn vòng lặp của depsd.mjs (05/11)
    const miss = [];
    for (const m of spec.matchAll(/^\s*(?:<!--\s*)?REQUIRES:\s*(\S+)\s*::\s*(.+?)\s*(?:-->)?\s*$/gm)) {
      let text = null; try { text = execFileSync('git', ['-C', REPO, 'show', `noibo:${m[1]}`], { encoding: 'utf8', maxBuffer: 64 << 20, stdio: ['ignore', 'pipe', 'ignore'], windowsHide: true }); } catch {}
      let ok = false; try { ok = text !== null && new RegExp(m[2], 'm').test(text); } catch { ok = false; }
      if (!ok) miss.push(`${m[1]} /${m[2]}/`);
    }
    return miss;
  };
  let n = 0;
  for (const t of ['NK1c', 'NK1n', 'XB10h2', 'XB8H', 'XB5b3']) {
    let spec; try { spec = fs.readFileSync(`${J}/${t}.md`, 'utf8'); } catch { continue; }
    const onlyReq = spec.split(/\r?\n/).filter((l) => !/^\s*(?:<!--\s*)?REQUIRES_(?:NOT|LOG):/.test(l)).join('\n');
    assert.deepEqual(checkPreconditions(onlyReq, { repo: REPO, log: '' }).miss, oldMissing(onlyReq), t); n++;
  }
  assert.ok(n >= 1);
});
