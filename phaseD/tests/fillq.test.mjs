// fillq.test.mjs — kiểm bộ lấp ô hộp rảnh bằng việc dằn (07/11/2026). Chạy: node --test tests/fillq.test.mjs (trong phaseD)
import test from 'node:test'; import assert from 'node:assert/strict';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { execFileSync } from 'node:child_process';
import {
  config, parseJob, validateBallast, dispatchName, sortsLast, isBallastBase, sectionPaths, specScope, ballastScope, scopeGlobs,
  pathsOf, overlapWith, balance, laneFree, decide, snapshot, tick, sentRecords,
} from '../box/fillq.mjs';

const MIN = 60000, NOW = Date.UTC(2026, 10, 7, 7, 0);
const lane = (o = {}) => ({ name: 'vps2', max: 18, budget: 113664, reserve: 2, pref: 'shots', drain: false, running: 0, soon: 0, usedMb: 0, pendingCritical: [], ...o });
const cand = (o = {}) => ({ file: '9xx01-BA.job', name: '9xx01-BA.job', tag: 'BA', errs: [], need: 4096, shots: false, waitOk: true, paths: ['tools/ballast/ba/**'], how: 'SCOPE', dup: null, ...o });
const cfg0 = () => ({ ...config({ pd: 'X:/pd', env: {} }), holdFlags: [] });
const snap = (o = {}) => ({ now: NOW, usd: { usd: 1000, src: 'boxq' }, flags: [], readyCritical: [], ballastInflight: [], crit: [], candidates: [cand()], unlogged: [],
  state: { noReadySince: NOW - 15 * MIN }, lanes: [lane({ name: 'vps1', max: 5, budget: 29696, reserve: 1, pref: 'node' }), lane()], ...o });

// ---------- phạm vi / giao nhau ----------
test('sectionPaths: mục May edit / May create / Scope, bỏ Out of scope và câu cấm', () => {
  const spec = [
    '# TASK X', 'Read `js/main.js` first (context only).',
    '## May edit', '- `js/traffic.js`', '- tools/qa/x_probe.mjs, `docs/{X_REPORT,x_notes}.md`', '- Do not touch `js/roadnet.js`',
    '### Out of scope (do not attempt)', '- `js/cityx.js`',
    '## Tests', 'Run tests green, then docs.',
    '**May create:**', '- tests/x_*.test.mjs', '**Notes:**', '- `server/src/nope.js`',
    'Scope: `css/x.css`, content/x.json. Touch nothing else (no `js/hud.js`).',
  ].join('\n');
  const p = sectionPaths(spec);
  for (const want of ['js/traffic.js', 'tools/qa/x_probe.mjs', 'docs/x_report.md', 'docs/x_notes.md', 'tests/x_*.test.mjs', 'css/x.css', 'content/x.json']) assert.ok(p.includes(want), `thiếu ${want}: ${p}`);
  for (const no of ['js/roadnet.js', 'js/cityx.js', 'server/src/nope.js', 'js/hud.js', 'js/main.js']) assert.ok(!p.includes(no), `thừa ${no}`);
  assert.ok(!p.includes('tests/**') && !p.includes('docs/**'), 'chữ trần "tests"/"docs" trong câu văn không phải cả thư mục');
});
test('specScope: không có đặc tả ⇒ **, không có mục phạm vi ⇒ mọi đường dẫn nhắc tới', () => {
  assert.deepEqual(specScope('').paths, ['**']);
  const s = specScope('Fix the bug in `js/gfx/look.js` and add tests/gfx_look_fix.test.mjs.');
  assert.equal(s.how, 'mentions'); assert.deepEqual(s.paths, ['js/gfx/look.js', 'tests/gfx_look_fix.test.mjs']);
  assert.deepEqual(specScope('Just words, no paths at all.').paths, ['**']);
});
test('ballastScope: # SCOPE trong .job trước, rồi đặc tả; glob ngoặc nhọn; glob lạ bị báo', () => {
  const a = ballastScope('# SCOPE: tools/ballast/ba/**, docs/ballast/{BA_REPORT,ba_notes}.md\nNEED_MB=1\n', '# SCOPE: js/**');
  assert.deepEqual(a.paths, ['docs/ballast/ba_notes.md', 'docs/ballast/ba_report.md', 'tools/ballast/ba/**']);
  assert.equal(ballastScope('NEED_MB=1', '# SCOPE: js/x.js\n').paths[0], 'js/x.js');
  assert.deepEqual(ballastScope('NEED_MB=1', 'no scope here').paths, ['**']);
  assert.deepEqual(scopeGlobs('tools/x.mjs (and)').bad, ['(and)']);
});
test('overlapWith: thư mục, glob, ngoặc nhọn, ** chặn mọi thứ', () => {
  const crit = [{ tag: 'G1', status: 'running', paths: ['js/traffic.js', 'tools/qa/**'] }, { tag: 'G2', status: 'queued', paths: ['docs/ballast/ba_report.md'] }];
  assert.equal(overlapWith(['tools/ballast/ba/**'], crit), null);
  assert.equal(overlapWith(['tools/qa/new_probe.mjs'], crit).tag, 'G1');
  assert.equal(overlapWith(scopeGlobs('docs/ballast/{BA,BB}_REPORT.md').paths, crit).tag, 'G2');
  assert.equal(overlapWith(['js/*.js'], crit).tag, 'G1');
  assert.equal(overlapWith(['tools/ballast/ba/x.mjs'], [{ tag: 'NOSPEC', status: 'running', paths: ['**'] }]).tag, 'NOSPEC');
  assert.deepEqual(pathsOf('see 6.1 and gpt-6.1-sol, 60 fps'), []);
});
test('decide: giao phạm vi với việc chính hoặc việc dằn khác ⇒ không gửi', () => {
  const cfg = cfg0();
  let d = decide(snap({ crit: [{ tag: 'G5', status: 'running', paths: ['tools/ballast/**'] }] }), cfg);
  assert.equal(d.sends.length, 0); assert.equal(d.skips[0].kind, 'overlap'); assert.match(d.skips[0].msg, /G5/);
  d = decide(snap({ ballastInflight: [{ tag: 'BZ', paths: ['tools/ballast/ba/x.mjs'] }] }), cfg);
  assert.equal(d.sends.length, 0); assert.match(d.skips[0].msg, /dằn BZ/);
  // hai việc dằn cùng lượt, cùng phạm vi ⇒ chỉ việc đầu
  d = decide(snap({ candidates: [cand(), cand({ file: '9xx02-BB.job', name: '9xx02-BB.job', tag: 'BB' })] }), cfg);
  assert.deepEqual(d.sends.map((s) => s.c.tag), ['BA']);
  // hai tệp cùng TAG, phạm vi khác nhau, cùng lượt ⇒ chỉ gửi một (nhánh box/<TAG> trùng)
  d = decide(snap({ candidates: [cand(), cand({ file: '9xx09-BA.job', name: '9xx09-BA.job', paths: ['tools/ballast/other/**'] })] }), cfg);
  assert.deepEqual(d.sends.map((s) => s.c.file), ['9xx01-BA.job']); assert.equal(d.skips[0].kind, 'dup');
});
test('specScope: allowlist dạng regex đường dẫn (I1b…) đọc thành glob thật — không sót giao phạm vi', () => {
  const spec = ['## Allowlist (anchored path regexes; everything else denied)', '- `server/src/api/cups\\.js`', '- `tests/v2/i1b_[a-z0-9_]+\\.test\\.mjs`',
    '- `KNOWLEDGE\\.md`', '- `^docs/v2/I1_SERVER\\.md$`', '', '## Provides', 'server/src/game/x.js :: export\\s+function\\s+f\\b'].join('\n');
  const p = specScope(spec).paths;
  for (const want of ['server/src/api/cups.js', 'tests/v2/i1b_*.test.mjs', 'knowledge.md', 'docs/v2/i1_server.md']) assert.ok(p.includes(want), `thiếu ${want}: ${p}`);
  assert.ok(!p.some((x) => x.includes('/.')), `còn đường dẫn hỏng: ${p}`);
  const crit = [{ tag: 'I1b', status: 'queued', paths: p }];
  assert.equal(overlapWith(['server/src/api/cups.js'], crit).tag, 'I1b');
  assert.equal(overlapWith(['tests/v2/i1b_new.test.mjs'], crit).tag, 'I1b');
  assert.equal(overlapWith(['docs/qa/QA1_REPORT.md'.toLowerCase()], crit), null);
  // glob thường không đổi
  assert.deepEqual(specScope('## May edit\n- `tests/gfx_xb8b1_*.test.mjs`, content/cityx/*_*.json.gz\n').paths, ['content/cityx/*_*.json.gz', 'tests/gfx_xb8b1_*.test.mjs']);
});

// ---------- dự trữ ----------
test('laneFree + RESERVE: VPS2 cần > 2 ô trống, VPS1 > 1; bộ nhớ và DRAIN cũng tính', () => {
  const cfg = cfg0();
  const only = (l) => snap({ lanes: [l] });
  assert.equal(laneFree(lane({ running: 15 })), 3);
  assert.equal(decide(only(lane({ running: 15 })), cfg).sends.length, 1);
  assert.equal(decide(only(lane({ running: 15, soon: 1 })), cfg).sends.length, 0);          // 2 trống = dự trữ ⇒ không
  assert.equal(decide(only(lane({ running: 16 })), cfg).skips[0].kind, 'nolane');
  const v1 = (o) => lane({ name: 'vps1', max: 5, budget: 29696, reserve: 1, pref: 'node', ...o });
  assert.equal(decide(only(v1({ running: 3 })), cfg).sends.length, 1);
  assert.equal(decide(only(v1({ running: 4 })), cfg).sends.length, 0);
  assert.equal(decide(only(v1({ running: 0, usedMb: 25000 })), cfg).sends.length, 0);       // ô còn, RAM hết
  assert.equal(decide(only(lane({ drain: true })), cfg).sends.length, 0);
  // VPS2 còn 3 ô ⇒ chỉ gửi được 1 (sau đó còn 2 = dự trữ)
  const d = decide(snap({ lanes: [lane({ running: 15 })], candidates: [cand(), cand({ file: '9xx02-BB.job', name: '9xx02-BB.job', tag: 'BB', paths: ['tools/ballast/bb/**'] })] }), cfg);
  assert.deepEqual(d.sends.map((s) => s.c.tag), ['BA']);
});
test('chọn làn: việc chỉ Node ưu tiên VPS1, việc chụp Chromium ưu tiên VPS2', () => {
  const cfg = cfg0();
  assert.equal(decide(snap(), cfg).sends[0].lane, 'vps1');
  assert.equal(decide(snap({ candidates: [cand({ shots: true })] }), cfg).sends[0].lane, 'vps2');
});
test('trần 4 việc dằn đang bay', () => {
  const cfg = cfg0(), fly = (n) => Array.from({ length: n }, (_, i) => ({ tag: `F${i}`, paths: [`tools/ballast/f${i}/**`] }));
  const d4 = decide(snap({ ballastInflight: fly(4) }), cfg);
  assert.ok(d4.holds.some((h) => h.kind === 'max')); assert.equal(d4.sends.length, 0);
  const many = ['BA', 'BB', 'BC'].map((t, i) => cand({ file: `9xx0${i}-${t}.job`, name: `9xx0${i}-${t}.job`, tag: t, paths: [`tools/ballast/${t.toLowerCase()}/**`] }));
  assert.equal(decide(snap({ ballastInflight: fly(3), candidates: many }), cfg).sends.length, 1);
  assert.equal(decide(snap({ candidates: [...many, cand({ file: '9xx09-BD.job', name: '9xx09-BD.job', tag: 'BD', paths: ['tools/ballast/bd/**'] }), cand({ file: '9xx10-BE.job', name: '9xx10-BE.job', tag: 'BE', paths: ['tools/ballast/be/**'] })] }), cfg).sends.length, 4);
});
test('hết việc chính sẵn sàng phải kéo dài ≥ 10 phút; có việc sẵn sàng ⇒ giữ và đặt lại mốc', () => {
  const cfg = cfg0();
  let d = decide(snap({ state: {} }), cfg);
  assert.ok(d.holds.some((h) => h.kind === 'idle')); assert.equal(d.state.noReadySince, NOW);
  d = decide(snap({ state: { noReadySince: NOW - 9 * MIN } }), cfg); assert.ok(d.holds.some((h) => h.kind === 'idle'));
  d = decide(snap({ state: { noReadySince: NOW - 10 * MIN } }), cfg); assert.equal(d.holds.length, 0); assert.equal(d.sends.length, 1);
  d = decide(snap({ readyCritical: ['vps2/266-G9'] }), cfg);
  assert.ok(d.holds.some((h) => h.kind === 'ready')); assert.equal(d.state.noReadySince, null); assert.equal(d.sends.length, 0);
});

// ---------- số dư ----------
test('balance: dòng cuối BOXQ_START usd=, TOPUP ghi sau thắng, balwatch.hist mới thì lấy số nhỏ hơn', () => {
  const log = 'BOXQ_START 01-A 10:00 usd=900 (vps2)\nX\nBOXQ_START 02-B 10:05 usd=299 (vps)\n';
  assert.deepEqual(balance(log, '', NOW), { usd: 299, src: 'boxq' });
  assert.equal(balance(`${log}APINEW_TOPUP 11:02 remaining=4980 (trước 363)\n`, '', NOW).usd, 4980);
  assert.equal(balance(`${log}APINEW_TOPUP 11:02 remaining=4980\n`, `${NOW / 1000 - 600} 4700\n`, NOW).usd, 4700);
  assert.equal(balance(`${log}APINEW_TOPUP 11:02 remaining=4980\n`, `${NOW / 1000 - 3 * 3600} 100\n`, NOW).usd, 4980);   // hist cũ ⇒ bỏ
  assert.deepEqual(balance('nothing\n', '', NOW), { usd: null, src: null });
});
test('sàn 300 USD: dưới sàn hoặc không rõ số dư ⇒ không gửi; đúng 300 ⇒ gửi', () => {
  const cfg = cfg0();
  for (const [usd, sends] of [[299, 0], [null, 0], [300, 1], [4800, 1]]) {
    const d = decide(snap({ usd: { usd, src: 'boxq' } }), cfg);
    assert.equal(d.sends.length, sends, `usd=${usd}`);
    if (!sends) assert.ok(d.holds.some((h) => h.kind === 'balance'));
  }
});

// ---------- thứ tự ----------
test('tên gửi luôn 9xx… và đứng sau mọi việc chính (byte + en-US)', () => {
  assert.equal(dispatchName('905-FOO.job'), '9xx05-FOO.job');
  assert.equal(dispatchName('9xx01-FOO.job'), '9xx01-FOO.job');
  assert.equal(dispatchName('9-FOO.job'), '9xx-FOO.job');
  assert.equal(dispatchName('FOO.job'), null); assert.equal(dispatchName('905-FOO.sent'), null);
  assert.ok(isBallastBase('9xx05-FOO') && !isBallastBase('96-E10') && !isBallastBase('905-FOO'));
  const crit = ['93-E11.job', '96-E10.job', '09-XB2bcFUFU.job', '266b-E5bF.job', '999-Z.job', '002d-XB2bcB.job', '9-XB1.job', '99b-Q.job', '09c-J6F.job'];
  assert.ok(sortsLast('9xx05-FOO.job', crit));
  assert.ok(!sortsLast('905-FOO.job', crit), 'tên số 905 đứng trước 93-E11 ⇒ phải đổi sang 9xx');
  // lưới an toàn: tên việc chính hiếm "9-Z…" đứng sau 9xx theo en_US (bỏ dấu câu) ⇒ sortsLast phải báo false để decide bỏ làn đó
  assert.ok(!sortsLast('9xx05-FOO.job', ['9-ZONE.job']));
  // đối chiếu với `sort` thật (Git Bash), cả locale C lẫn en_US.UTF-8 nếu có
  const list = [...crit, '9xx05-FOO.job'].join(' ');
  let out = ''; try { out = execFileSync('bash', ['-c', `for l in C en_US.UTF-8; do printf '%s\\n' ${list} | LC_ALL=$l sort | tail -1; done`], { encoding: 'utf8', windowsHide: true }); } catch {}
  for (const last of out.trim().split('\n').filter(Boolean)) assert.equal(last.trim(), '9xx05-FOO.job', 'sort thật');
});
test('decide: việc dằn xét theo tên; làn có tên việc chính đứng sau ⇒ không gửi vào làn đó', () => {
  const cfg = cfg0();
  const c1 = cand({ file: '9xx01-BA.job', name: '9xx01-BA.job' }), c2 = cand({ file: '9xx02-BB.job', name: '9xx02-BB.job', tag: 'BB', paths: ['tools/ballast/bb/**'] });
  const d = decide(snap({ ballastInflight: [{ tag: 'F0', paths: ['x/**'] }, { tag: 'F1', paths: ['y/**'] }, { tag: 'F2', paths: ['z/**'] }], candidates: [c1, c2] }), cfg);
  assert.deepEqual(d.sends.map((s) => s.c.tag), ['BA']);
  const odd = lane({ name: 'vps1', max: 5, budget: 29696, reserve: 1, pref: 'node', pendingCritical: ['9zz-ODD.job'] });
  const d2 = decide(snap({ lanes: [odd, lane()] }), cfg);
  assert.equal(d2.sends[0].lane, 'vps2');
});

// ---------- kiểm tệp việc ----------
test('validateBallast: từ chối dòng lạ, thiếu trường, ultra, FU, base box/*, task-file sai', () => {
  const ok = (tag) => `# SCOPE: tools/ballast/x/**\nNEED_MB=4096\nCPUS=4\nARGS=(--base noibo --task-file X:/pd/jobs/${tag}.md --tag ${tag} --model gpt-6.1-sol --effort max)\n`;
  const v = (file, text) => validateBallast(file, text, { specDir: 'X:/pd/jobs', exists: () => true });
  assert.deepEqual(v('9xx01-BA.job', ok('BA')).errs, []);
  assert.equal(v('9xx01-BA.job', ok('BA')).name, '9xx01-BA.job');
  assert.ok(v('9xx01-BA.job', `${ok('BA')}X=$(rm -rf /)\n`).errs.some((e) => e.startsWith('dòng lạ')));
  assert.ok(v('9xx01-BA.job', ok('BA').replace('NEED_MB=4096\n', '')).errs.some((e) => e.includes('NEED_MB')));
  assert.ok(v('9xx01-BA.job', ok('BA').replace('max', 'ultra')).errs.some((e) => e.includes('ultra')));
  assert.ok(v('9xx01-BAFU.job', ok('BAFU')).errs.some((e) => e.includes('FU')));
  assert.ok(v('9xx01-BA.job', ok('BA').replace('--base noibo', '--base box/BA')).errs.some((e) => e.includes('box/')));
  assert.ok(v('9xx01-BA.job', ok('BB')).errs.some((e) => e.includes('--tag')));
  assert.ok(v('9xx01-BA.job', ok('BA').replace('gpt-6.1-sol', 'gpt-4o')).errs.some((e) => e.includes('model')));
  assert.ok(v('9xx01-BA.job', ok('BA').replace(/ARGS=\((.*)\)/, 'ARGS=(\n$1\n)')).errs.length > 0, 'ARGS nhiều dòng');
  assert.ok(validateBallast('9xx01-BA.job', ok('BA'), { specDir: 'X:/pd/jobs', exists: () => false }).errs.some((e) => e.includes('thiếu đặc tả')));
  assert.ok(v('BA.job', ok('BA')).errs.length === 1);
  assert.equal(parseJob(ok('BA')).tag, 'BA');
});

// ---------- chạy thật trên cây thư mục tạm ----------
function tree() {
  const pd = fs.mkdtempSync(path.join(os.tmpdir(), 'fillq-')).replace(/\\/g, '/');
  for (const d of ['box/queue-vps', 'box/queue-vps2', 'box/queue2', 'box/queue', 'jobs/queue', 'jobs/ballast', 'jobs/phaseE']) fs.mkdirSync(`${pd}/${d}`, { recursive: true });
  const w = (f, s) => fs.writeFileSync(`${pd}/${f}`, s);
  w('final_gate.log', 'BOXQ_START 09-A 09:00 usd=1500 (vps2)\nNOIBO_MERGED OLD abc\n');
  w('deps.json', '{}');
  const job = (tag, extra = '') => `${extra}NEED_MB=4096\nCPUS=4\nARGS=(--repo R --base noibo --task-file ${pd}/jobs/${tag}.md --tag ${tag} --model gpt-6.1-sol --effort max --timeout-min 90)\n`;
  // việc chính đang chạy trên VPS2: sửa js/traffic.js + tools/qa/**
  w('jobs/G9.md', '# G9\n## May edit\n- `js/traffic.js`\n- `tools/qa/**`\n');
  w('box/queue-vps2/266-G9.sent', job('G9')); w('box/queue-vps2/266-G9.running', job('G9'));
  // việc chính đang chờ phụ thuộc (không sẵn sàng)
  w('jobs/G10.md', '# G10\nScope: `docs/g10_report.md`\n');
  w('box/queue-vps2/267-G10.sent', `${job('G10')}WAIT_LOG='^DEPS_OK G10 '\n`);
  // việc dằn: BA (thư mục riêng) gửi được; BB giao với G9 (tools/qa)
  w('jobs/BA.md', '# BA\n'); w('jobs/ballast/901-BA.job', job('BA', '# SCOPE: tools/ballast/ba/**, docs/ballast/BA_REPORT.md\n'));
  w('jobs/BB.md', '# BB\n'); w('jobs/ballast/9xx02-BB.job', job('BB', '# SCOPE: tools/qa/bb_probe.mjs\n'));
  w('jobs/ballast/README.md', 'không phải việc');
  const cfg = { ...config({ pd, env: {} }), holdFlags: [`${pd}/BOXFIX_HOLD`] };
  fs.writeFileSync(cfg.state, JSON.stringify({ noReadySince: NOW - 20 * MIN }));
  return { pd, cfg, w };
}
const quiet = () => {};

test('tick --dry-run không ghi gì; tick thật chuyển việc, ghi FILLQ_SENT, lần sau không trùng', (t) => {
  const { pd, cfg } = tree(); t.after(() => fs.rmSync(pd, { recursive: true, force: true }));
  const log0 = fs.readFileSync(cfg.log, 'utf8'), st0 = fs.readFileSync(cfg.state, 'utf8'), lines = [];
  const dry = tick(cfg, { dry: true, now: NOW, print: (s) => lines.push(s) });
  assert.equal(fs.readFileSync(cfg.log, 'utf8'), log0); assert.equal(fs.readFileSync(cfg.state, 'utf8'), st0);
  assert.ok(fs.existsSync(`${pd}/jobs/ballast/901-BA.job`));
  assert.ok(lines.some((l) => /SEND 901-BA\.job → vps1\/9xx01-BA\.job/.test(l)), lines.join('\n'));
  assert.ok(lines.some((l) => /SKIP 9xx02-BB\.job overlap: .*G9/.test(l)), lines.join('\n'));
  assert.equal(dry.sends.length, 1);

  const r = tick(cfg, { now: NOW });
  assert.equal(r.sent.length, 1);
  assert.ok(!fs.existsSync(`${pd}/jobs/ballast/901-BA.job`) && fs.existsSync(`${pd}/box/queue-vps/9xx01-BA.job`));
  let log = fs.readFileSync(cfg.log, 'utf8');
  assert.match(log, /^FILLQ_SENT 9xx01-BA\.job vps1 free=\d+ usd=1500 scope=docs\/ballast\/ba_report\.md,tools\/ballast\/ba\/\*\* \d\d:\d\d \(fillq\)$/m);
  assert.match(log, /^FILLQ_SKIP 9xx02-BB\.job overlap: .*G9.*\(fillq\)$/m);
  assert.ok(fs.existsSync(`${pd}/jobs/ballast/9xx02-BB.job`));
  assert.equal(sentRecords(log).get('9xx01-BA').tag, 'BA');

  // lượt 2: BA đã bay (tính vào trần, không gửi lại), SKIP của BB không ghi lại trong 6 giờ
  const r2 = tick(cfg, { now: NOW + 5 * MIN });
  assert.equal(r2.sent.length, 0); assert.equal(r2.snap.ballastInflight.length, 1);
  log = fs.readFileSync(cfg.log, 'utf8');
  assert.equal(log.match(/^FILLQ_SENT /gm).length, 1); assert.equal(log.match(/^FILLQ_SKIP /gm).length, 1);
  // việc dằn đã bay được nhận là dằn (không phải việc chính sẵn sàng) ⇒ không tự chặn chính nó
  assert.equal(r2.snap.readyCritical.length, 0);
});

test('tick: cờ dừng / số dư thấp ghi FILLQ_HOLD một lần, gỡ cờ ghi FILLQ_OPEN; ghi bù FILLQ_SENT; tag trùng bị bỏ', (t) => {
  const { pd, cfg, w } = tree(); t.after(() => fs.rmSync(pd, { recursive: true, force: true }));
  w('box/FILLQ_OFF', '');
  tick(cfg, { now: NOW }); tick(cfg, { now: NOW + 5 * MIN });
  let log = fs.readFileSync(cfg.log, 'utf8');
  assert.equal(log.match(/^FILLQ_HOLD .*FILLQ_OFF/gm).length, 1); assert.ok(fs.existsSync(`${pd}/jobs/ballast/901-BA.job`));
  fs.unlinkSync(`${pd}/box/FILLQ_OFF`);
  fs.appendFileSync(cfg.log, 'BOXQ_START 10-B 09:30 usd=120 (vps)\n');
  tick(cfg, { now: NOW + 10 * MIN });
  log = fs.readFileSync(cfg.log, 'utf8');
  assert.match(log, /^FILLQ_HOLD số dư 120 USD < 300/m); assert.ok(fs.existsSync(`${pd}/jobs/ballast/901-BA.job`));
  fs.appendFileSync(cfg.log, 'BOXQ_START 11-C 09:35 usd=110 (vps)\n');
  tick(cfg, { now: NOW + 12 * MIN });
  assert.equal(fs.readFileSync(cfg.log, 'utf8').match(/^FILLQ_HOLD số dư/gm).length, 1, 'số dư đổi mà vẫn thấp ⇒ không ghi lại');
  fs.appendFileSync(cfg.log, 'APINEW_TOPUP 09:40 remaining=2000 (trước 120)\n');
  // việc dằn đã nằm ở làn mà chưa có FILLQ_SENT (dừng giữa chừng) ⇒ ghi bù; BA trùng tag với việc đã có ⇒ dup
  w('box/queue-vps2/9xx07-BZ.job', 'NEED_MB=1\n'); w('box/queue2/50-BA.done', 'x');
  const r = tick(cfg, { now: NOW + 15 * MIN });
  log = fs.readFileSync(cfg.log, 'utf8');
  assert.match(log, /^FILLQ_OPEN /m);
  assert.match(log, /^FILLQ_SENT 9xx07-BZ\.job vps2 recovered/m);
  assert.match(log, /^FILLQ_SKIP 901-BA\.job dup: tag BA đã có ở laptop\/50-BA/m);
  assert.equal(r.sent.length, 0);
});

test('snapshot: việc chính sẵn sàng (WAIT_LOG thoả) chặn; việc SPEC_ ở host không tính phạm vi; việc đã gộp không tính', (t) => {
  const { pd, cfg, w } = tree(); t.after(() => fs.rmSync(pd, { recursive: true, force: true }));
  w('jobs/G11.md', '## May edit\n- `tools/ballast/ba/x.mjs`\n');
  w('box/queue-vps/270-G11.sent', `NEED_MB=4096\nCPUS=4\nARGS=(--task-file ${pd}/jobs/G11.md --tag G11)\nWAIT_LOG='^NOIBO_MERGED OLD '\n`);
  w('jobs/SPEC_Z.md', '## May edit\n- `tools/**`\n'); w('jobs/queue/300-SPEC_Z.job', 'ID=SPEC_Z\n');
  w('jobs/OLD.md', '## May edit\n- `docs/**`\n'); w('box/queue-vps/10-OLD.sent', `NEED_MB=1\nCPUS=1\nARGS=(--task-file ${pd}/jobs/OLD.md --tag OLD)\nWAIT_LOG='^NEVER '\n`);
  const s = snapshot(cfg, { now: NOW, state: {} });
  assert.deepEqual(s.readyCritical, ['vps1/270-G11']);
  assert.ok(s.crit.some((c) => c.tag === 'G11') && !s.crit.some((c) => c.tag === 'SPEC_Z') && !s.crit.some((c) => c.tag === 'OLD'));
  assert.ok(s.crit.some((c) => c.tag === 'G10' && c.status === 'queued'));
  const d = decide(s, cfg);
  assert.ok(d.holds.some((h) => h.kind === 'ready'));
  const lanes = Object.fromEntries(s.lanes.map((l) => [l.name, l]));
  assert.equal(lanes.vps2.running, 1); assert.equal(lanes.vps1.soon, 1);   // G11 sẵn sàng chiếm chỗ; G10 đang chờ thì không
});
