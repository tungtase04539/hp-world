import * as HPW from '../env.mjs';
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { createInventory } from '../../tests/fixtures/nx87/inventory.mjs';
import {
  parseAllowlist, specCoverage, normalizePath, expandBraces, sharedPath, sharedPaths,
  reaches, holdGuard, dependencyGraph, assignment, donePattern, managed, gateReady,
  buildHeldBody, queueJob, localEntries, replaceLocal, moveExisting, pendingReleases, snapshots, scan,
} from '../overlap.mjs';

// Routing tests use a fresh root even when HPW paths point at a host archive.
const PD = fs.mkdtempSync(path.join(os.tmpdir(), 'overlap-test-routing-')).replace(/\\/g, '/');
assert.ok(path.resolve(PD).startsWith(path.resolve(os.tmpdir()) + path.sep + 'overlap-test-routing-'));
after(() => fs.rmSync(PD, { recursive: true, force: true }));
const real = (file) => {
  assert.equal(path.basename(file), file, 'captured spec must be a basename');
  assert.match(file, /^[A-Za-z0-9_.-]+\.md$/);
  return fs.readFileSync(new URL('../../tests/fixtures/nx87/samples/' + file, import.meta.url), 'utf8');
};
const parseReal = (file) => parseAllowlist(real(file), { resolveSpec: real, name: file });
// Line-preserving historical dispatch specimens; samples.json records provenance.
const cases = [
  ['A1.md', ['tools/build_pages.mjs', 'assets/brand/**', '.gitignore'], ['js/main.js', 'js/assets.js']],
  ['A14F.md', ['js/phone/routes.js', 'tests/uikit*.test.mjs', 'tools/qa/*.mjs'], []],
  ['G0bF-FOLLOWUP.md', ['server/src/game/life.js', 'server/src/game/economy.js', 'js/phone/apps.js'], ['js/phone/routes.js', 'js/shared/v2/**']],
  ['G2.md', ['js/shared/v2/jobs/score_util.js', 'server/test/jobs4_core.test.js', 'knowledge.md'], ['js/main.js', 'server/src/main.js', 'content/**']],
  ['G11.md', ['server/src/game/passive.js', 'tests/v2/g11_*.test.mjs', 'knowledge.md'], ['server/src/main.js', 'js/main.js']],
  ['G14.md', ['assets/v2/d1/icons/*.svg', 'js/ui/v2kit/*.js', 'tests/v2/g14_models.test.mjs'], ['js/main.js', 'server/**']],
  ['E6.md', ['content/cityx/*_*.json.gz', 'tools/qa/e6/**', 'knowledge.md'], ['js/citygen.js', 'js/main.js', 'content/cityx/overture_source.json']],
  ['E7.md', ['js/citygen.js', 'assets/facades/full-mask.png', 'tools/qa/e7/**'], ['js/world.js', 'server/**']],
  ['R0a.md', ['tools/data/ring_common.mjs', 'tools/data/ring/**', 'tests/ring_prep_roads.test.mjs'], ['js/**', 'tools/gen_cityx.mjs']],
  ['R0b.md', ['tools/data/ring/buildings_summary_a.json.gz', 'tools/data/ring/sector_stats.json', 'tools/data/ring_lib/**'], ['js/**', 'server/**']],
  ['XB4c.md', ['js/gfx/light/lamps.js', 'tools/qa/gfx/xb4c_probe.html', 'tests/gfx_xb4c_*.test.mjs'], ['js/props.js', 'js/main.js']],
  ['XB5F.md', ['js/props.js', 'js/gfx/street/wire_material.js', 'tests/gfx_street_hook.test.mjs'], ['js/main.js']],
  ['XB13.md', ['js/world.js', 'js/gfx/diet/merge.js'], ['js/props.js', 'js/trees.js']],
  ['E15-FOLLOWUP.md', ['js/models_kit.js', 'tools/qa/e15/**', 'knowledge.md'], []],
  ['G13a1.md', ['content/v2/npc/*.json', 'tests/v2/content_npc.test.mjs'], ['package.json', 'tools/ci_brand_grep.mjs']],
  ['G3a.md', ['js/shared/v2/jobs/port/common.js', 'tools/qa/g3a_stage.html', 'knowledge.md'], ['g3_rules.md']],
  ['J1.md', ['css/lean-hud.css', 'tests/lean_hud_contrast.test.mjs'], ['js/main.js', 'js/world.js']],
  ['XB8a.md', ['js/gfx/lod/horizon_buffers.js', 'js/horizon_worker.js'], ['budget.js', 'content/horizon/**', 'common.md', 'assets/assets_sha/**']],
  ['XB8b1.md', ['tools/gfx/cityx_build.mjs', 'docs/gfx/xb8_e6_handoff.json'], ['js/**', 'content/**', 'tests/pins/**']],
  ['XB10b.md', ['content/gfx/look.json', 'js/gfx/look.js'], ['js/main.js', 'js/world.js', 'js/lm/**', 'content/cityx/**', 'js/gfx/budget.js']],
  ['E1aF.md', ['js/traffic.js', 'tests/net/**', 'tools/qa/cd10/**', 'knowledge.md'], ['tests/**', 'tools/**', 'js/traffic_control.js']],
  ['G13dF.md', ['content/v2/so/*.json', 'tests/v2/content_so.test.mjs', 'knowledge.md'], ['docs/tu_long_gioi_tre.md']],
  ['E15FUFUF.md', ['js/models_kit.js', 'tests/**', 'tools/qa/e15/**', 'docs/e15_report.md'], []],
  ['E15FU-FOLLOWUP.md', ['js/models_kit.js', 'tests/**', 'tools/qa/e15/**'], []],
  ['XB10h1.md', ['docs/gfx/gate_b_approval.json'], ['tools/qa/gfx/gallery.mjs', 'c:/users/admin/hp-world/**', 'data/galleries/host/**']],
  ['PERF1F.md', ['js/main.js', 'js/warmup.js', 'tools/qa/perf1_*', 'tests/perf1_*'], ['jobs/perf1.md', 'docs/perf1_followup_owner_files.md']],
  ['ACT1.md', ['js/hobby/kite_camera.js', 'css/ui3/touch-fit.css', 'tools/qa/act1_*.mjs', 'knowledge.md'], ['js/**', 'css/**', 'js/act3d/chess-set-data.js', 'server/src/main.js', 'evidence/logs/**']],
  ['ASSET1.md', ['js/models_kit.js', 'js/flowerbeds.js', 'assets/uikit/art/c_job_taxi-128.webp', 'assets/uikit/art/c_job_taxi-256.png'], ['*.glb', 'audit/**', 'server/node_modules/**', '-128.webp', 'js/main.js']],
  ['REL1.md', ['tools/build_pages.mjs', 'js/lm/idle_build.js', 'tests/rel1_audio_cache.test.mjs'], ['tools/pages_manifest.json', 'assets/**', 'js/main.js']],
];
for (const [file, includes, excludes] of cases) test(`real spec: ${file}`, () => {
  const parsed = parseReal(file);
  assert.equal(parsed.unknown, false, file);
  for (const p of includes) assert.ok(parsed.paths.includes(p), `${file} missing ${p}`);
  for (const p of excludes) assert.ok(!parsed.paths.includes(p), `${file} wrongly includes ${p}`);
});

test('facts, REQUIRES and referenced specs without permission do not create an allowlist', () => {
  const text = '# Task\nRead `jobs/X.md`.\nREQUIRES: js/main.js :: foo\n## Facts\n- `js/world.js` is read-only.\n';
  assert.equal(parseAllowlist(text).unknown, true);
  assert.equal(parseReal('INFRA_OVERLAP.md').unknown, true);
});
test('explicit scope boundaries exclude deny/read-only continuations and task prose', () => {
  const scope = parseAllowlist('## Files\n- May edit: `js/yes.js`. Read-only: `js/no.js`\n  `js/also-no.js`\n- May create: `tests/new.mjs`\nDeny every other path: js/**, server/**\n');
  assert.deepEqual(scope.paths, ['js/yes.js', 'tests/new.mjs']);
  assert.equal(parseAllowlist('## Files (read-only)\n`js/no.js`\n## Report\nWrite docs/REPORT.md').unknown, true);
  assert.equal(parseAllowlist('## Task\nFirst write only measuring tools, then read `js/main.js`.\n## Report\nWrite `docs/REPORT.md`.').unknown, true);
  assert.deepEqual(parseAllowlist('## Files\n- js/yes.js\n### Read only\n- js/no.js\n### Notes\n- js/also-no.js').paths, ['js/yes.js']);
  assert.deepEqual(parseAllowlist('## Writes\n- js/yes.js\n### Forbidden\n- js/no.js\n### Files you may edit\n- js/yes2.js').paths, ['js/yes.js', 'js/yes2.js']);
  assert.deepEqual(parseReal('XB10h1.md').paths, ['docs/gfx/gate_b_approval.json']);
});
test('bare Writes section, Windows/repo paths, CRLF, directory and placeholders', () => {
  const p = parseAllowlist('## Writes\r\n- .\\js\\foo.js, /work/repo/js/./foo.js, tools/new/\r\n- content/cityx/<x>_<z>.json.gz\r\n## Read only\r\n`js/no.js`');
  assert.deepEqual(p.paths, ['content/cityx/*_*.json.gz', 'js/foo.js', 'tools/new/**']);
  assert.equal(normalizePath('C:\\Users\\Admin\\hp-world\\JS\\foo.js:23'), 'js/foo.js');
  assert.equal(normalizePath('/work/evidence/test.json'), null);
  assert.equal(normalizePath('../outside.js'), null);
});
test('nested brace cross-products, hidden files and repeated separators', () => {
  assert.deepEqual(expandBraces('js/{a,{b,c}}/{x,y}.js'), ['js/a/x.js', 'js/a/y.js', 'js/b/x.js', 'js/b/y.js', 'js/c/x.js', 'js/c/y.js']);
  assert.equal(normalizePath('./JS//Foo/../bar.js'), 'js/bar.js');
  assert.equal(normalizePath('.gitignore'), '.gitignore');
});
test('explicit inheritance resolves; missing and cyclic parents are unknown', () => {
  assert.deepEqual(parseReal('XB5F.md').inherited, ['XB5.md']);
  const text = 'Allowlist as in A (plus docs/B_REPORT.md).';
  assert.equal(parseAllowlist(text).unknown, true);
  assert.throws(() => real('NX87_MISSING.md'), { code: 'ENOENT' });
  assert.throws(() => real('../A1.md'), /basename/);
  assert.equal(parseAllowlist(undefined).unknown, true);
  assert.equal(parseAllowlist('Allowlist as in MISSING.md', { resolveSpec: () => null }).unknown, true);
  const parents = { 'A.md': 'Same allowed files as B.md', 'B.md': 'Same allowed files as A.md' };
  assert.equal(parseAllowlist(parents['A.md'], { name: 'A.md', resolveSpec: (f) => parents[f] }).unknown, true);
});
test('coverage accounts for every top-level spec, without descending into worktrees', (t) => {
  const jobs = path.join(temp(t), 'jobs');
  const expected = createInventory(jobs);
  const c = specCoverage(jobs);
  assert.equal(c.parsed + c.unknown.length, c.total);
  assert.ok(c.total >= 300);
  assert.ok(c.parsed >= 170);
  assert.ok(c.specs.every((s) => !s.file.includes('/')));
  assert.equal(c.total, 320);
  assert.equal(c.parsed, 200);
  assert.equal(c.unknown.length, 120);
  assert.deepEqual(c.specs.map((s) => s.file), expected.files);
  assert.deepEqual(c.unknown, expected.unknown);
});

test('glob intersection works for files which do not exist yet', () => {
  for (const [a, b] of [
    ['js/**', 'js/new/nested.js'], ['js/**/new.js', 'js/new.js'],
    ['tests/gfx_*.test.mjs', 'tests/*_hooks.test.mjs'], ['js/a?.js', 'js/*a.js'],
    ['js/[a-c]*.js', 'js/b?.js'], ['tools/**/a*.mjs', 'tools/new/*z.mjs'],
    ['content/cityx/*_*.json.gz', 'content/cityx/10_3.json.gz'],
  ]) assert.ok(sharedPath(a, b), `${a} vs ${b}`);
  for (const [a, b] of [['js/*.js', 'js/new/x.js'], ['js/a.js', 'js/b.js'], ['js/[ab].js', 'js/c.js'], ['tools/**', 'js/**']]) assert.equal(sharedPath(a, b), null);
  assert.equal(sharedPaths(['a.js', 'b.js', 'c.js', 'd.js', 'e.js', 'f.js'], ['*.js']).length, 5);
});
test('all guards: self, twins in both directions, existing deps and transitive cycles', () => {
  const graph = new Map([['B', new Set(['C'])], ['C', new Set(['D'])]]);
  assert.equal(holdGuard('A', 'A', graph), 'self');
  assert.equal(holdGuard('G2', 'G2B', graph), 'twin');
  assert.equal(holdGuard('G2B', 'G2', graph), 'twin');
  assert.equal(holdGuard('B', 'D', graph), 'existing dependency');
  assert.equal(holdGuard('D', 'B', graph), 'cycle');
  assert.equal(holdGuard('A', 'B', graph), null);
  assert.equal(reaches(graph, 'B', 'D'), true);
  graph.set('D', new Set(['B'])); // A pre-existing cycle must not hang traversal.
  assert.equal(reaches(graph, 'B', 'missing'), false);
});
const lane = { name: 'laptop' }, host = { name: 'host', host: true };
const job = (tag, body = '', state = 'job', l = lane) => ({ tag, body, state, lane: l, base: `09-${tag}` });
test('dependency graph expands DEPS_OK rules, inline gates and follow-up aliases', () => {
  const jobs = [job('A', "WAIT_LOG='^DEPS_OK A '\n"), job('B', "WAIT_LOG='^NOIBO_MERGED C[FBc]* '\n"), job('C'), job('CFU')];
  const g = dependencyGraph(jobs, { A: ['B'] });
  assert.equal(holdGuard('A', 'CFU', g), 'existing dependency');
  assert.equal(holdGuard('CFU', 'A', g), 'cycle');
  const after = dependencyGraph([job('X', "AFTER='^HOSTQ_DONE Y '\n", 'job', host), job('Y')]);
  assert.equal(holdGuard('Y', 'X', after), 'cycle');
});
test('dependency graph probes actual queue IDs and does not infer dependencies from names alone', () => {
  const jobs = [
    { ...job('A'), base: '31-A' },
    { ...job('B', "WAIT_LOG='^BOXQ_DONE 31-A '\n"), base: '42-B' },
    job('C', "WAIT_LOG='^BOXQ_DONE 42-B '\n"), job('AF'),
  ];
  const g = dependencyGraph(jobs);
  assert.equal(holdGuard('B', 'A', g), 'existing dependency');
  assert.equal(holdGuard('A', 'B', g), 'cycle');
  assert.equal(holdGuard('C', 'A', g), 'existing dependency');
  assert.equal(holdGuard('A', 'C', g), 'cycle');
  assert.equal(holdGuard('A', 'AF', g), null);
  assert.equal(holdGuard('AF', 'A', g), null);
  const declared = dependencyGraph(jobs, { C: ['A'] });
  assert.equal(holdGuard('C', 'AF', declared), 'existing dependency');
});
test('queue shell assignments are read without executing code', () => {
  assert.equal(assignment("WAIT_LOG='^DEPS_OK A ' # comment\n", 'WAIT_LOG'), '^DEPS_OK A ');
  assert.equal(assignment("ID='A'\"'\"'B'\n", 'ID'), "A'B");
  assert.throws(() => assignment('WAIT_LOG="$(touch bad)"\n', 'WAIT_LOG'), /dynamic/);
  assert.throws(() => assignment('WAIT_LOG=$(touch bad)\n', 'WAIT_LOG'), /dynamic/);
});
test('WAIT_LOG and host AFTER readiness respect the original gate', () => {
  assert.equal(gateReady(job('A', "WAIT_LOG='^DEPS_OK A '\n"), ''), false);
  assert.equal(gateReady(job('A', "WAIT_LOG='^DEPS_OK A '\n"), 'DEPS_OK A 00:00\n'), true);
  assert.equal(gateReady(job('A', "AFTER='^APPROACH_OK A '\n", 'job', host), ''), false);
  assert.equal(gateReady(job('A', "WAIT_LOG='^X [[:digit:]]+ '\n"), 'X 12 yes\n'), true);
});
test('completion gates use a tag boundary (A does not match AB or XA)', () => {
  const re = new RegExp(donePattern('A'), 'm');
  for (const s of ['BOXQ_DONE 09-A rc=0', 'HOSTQ_DONE A rc=1']) assert.ok(re.test(s));
  for (const s of ['BOXQ_DONE 09-AB rc=0', 'HOSTQ_DONE XA rc=0', 'BOXQ_DONE 09-XA rc=0']) assert.ok(!re.test(s));
});
test('hold requires ALL blockers and original gate, and ignores old DONE on reruns', () => {
  const before = 'BOXQ_DONE 09-B rc=0\n';
  const j = job('A', "WAIT_LOG='^DEPS_OK A '\nARGS=(--tag A)\n");
  const offset = Buffer.byteLength(before);
  j.body = buildHeldBody(j, ['B', 'C'].map((tag) => ({ tag, pattern: donePattern(tag), offset })));
  assert.equal(gateReady(j, before + 'DEPS_OK A x\nBOXQ_DONE 09-C rc=0\n'), false);
  assert.equal(gateReady(j, before + 'BOXQ_DONE 09-C rc=0\nBOXQ_DONE 09-B rc=1\n'), false);
  assert.equal(gateReady(j, before + 'DEPS_OK A x\nBOXQ_DONE 09-C rc=0\nBOXQ_DONE 09-B rc=1\n'), true);
  const again = buildHeldBody(j, [{ tag: 'D', pattern: donePattern('D'), offset }]);
  assert.equal(managed(again).blockers.length, 3);
  assert.equal((again.match(/OVERLAP_BEGIN/g) || []).length, 1);
});
test('managed blocks preserve translated current paths and owner fields across added holds', () => {
  const original = `WAIT_LOG='^ORIGINAL '\nARGS=(--tag A --task-file ${HPW.HPW_WORK}/phaseD/jobs/A.md)\nNEED_MB=123\n`;
  const j = job('A', original);
  let body = buildHeldBody(j, [{ tag: 'B', pattern: donePattern('B'), offset: 0 }]);
  // This is the visible replacement performed by vpssync; base64 metadata stays
  // byte-identical, as it does in the actual transport.
  body = body.replaceAll(HPW.HPW_PD, '/srv/hp/work/phaseD');
  body += 'CODEX=x20\nOWNER_NOTE=keep\n';
  const recovered = managed(body).base;
  assert.ok(recovered.includes('--task-file /srv/hp/work/phaseD/jobs/A.md'));
  assert.ok(!recovered.includes(`${HPW.HPW_WORK}/phaseD/jobs/A.md`));
  assert.ok(recovered.includes('CODEX=x20\nOWNER_NOTE=keep'));
  assert.equal(assignment(recovered, 'WAIT_LOG'), '^ORIGINAL ');
  j.body = body;
  const next = buildHeldBody(j, [{ tag: 'C', pattern: donePattern('C'), offset: 0 }]);
  assert.ok(next.includes('--task-file /srv/hp/work/phaseD/jobs/A.md'));
  assert.ok(next.includes('CODEX=x20\nOWNER_NOTE=keep'));
  assert.equal(assignment(managed(next).base, 'NEED_MB'), '123');
  assert.equal(gateReady({ ...j, body: next }, 'ORIGINAL yes\nBOXQ_DONE 31-B rc=0\nHOSTQ_DONE C rc=0\n'), true);
  const hostJob = job('A', "AFTER='^HOST_ORIGINAL '\nID=A\n", 'job', host);
  const heldHost = buildHeldBody(hostJob, [{ tag: 'B', pattern: donePattern('B'), offset: 0 }]);
  assert.equal(assignment(managed(heldHost).base, 'AFTER'), '^HOST_ORIGINAL ');
  assert.equal(assignment(managed(heldHost + "AFTER='^OWNER_NEW '\n").base, 'AFTER'), '^OWNER_NEW ');
});
test('managed blocks reject missing, misplaced, repeated or malformed delimiters', () => {
  const body = buildHeldBody(job('A', 'ID=A\n'), [{ tag: 'B', pattern: donePattern('B'), offset: 0 }]);
  for (const malformed of [body.replace('# OVERLAP_END', '# removed end'), body + '# OVERLAP_END\n', '# OVERLAP_END\n' + body,
    body.replace(/# OVERLAP_BEGIN [^\n]+/, '# OVERLAP_BEGIN invalid!'), '# OVERLAP_END\n']) assert.throws(() => managed(malformed));
});

function temp(t) {
  const p = fs.mkdtempSync(path.join(os.tmpdir(), 'overlap-test-'));
  assert.ok(path.resolve(p).startsWith(`${path.resolve(os.tmpdir())}${path.sep}overlap-test-`));
  t.after(() => fs.rmSync(p, { recursive: true, force: true }));
  return p;
}
const bash = process.platform === 'win32' ? `${HPW.HPW_BASH}` : 'bash';
test('actual Bash runner sources the AND gate, for box and host, with valid grep ERE', (t) => {
  const p = temp(t), log = `${p}/log`.replace(/\\/g, '/'), file = `${p}/A.job`;
  for (const l of [lane, host, { name: 'vps2', ssh: [] }]) {
    const original = `${l.host ? 'AFTER' : 'WAIT_LOG'}='^ORIGINAL '\nID=A\nARGS=(--tag A)\n`;
    const j = { ...job('A', original, 'job', l), logPath: log };
    const newBody = buildHeldBody(j, ['B', 'C'].map((tag) => ({ tag, pattern: donePattern(tag), offset: 0 })));
    fs.writeFileSync(file, newBody);
    const check = `source "$1"; g=$WAIT_LOG; ${l.host ? 'g=$AFTER;' : ''} if grep -qE "$g" "$2"; then echo ready; else echo held; fi`;
    const script = `printf 'ORIGINAL x\\nBOXQ_DONE 09-B rc=0\\n' > "$2"\n${check}\nprintf 'HOSTQ_DONE C rc=1\\n' >> "$2"\n${check}\nprintf 'BOXQ_DONE 09-B rc=0\\nHOSTQ_DONE C rc=1\\n' > "$2"\n${check}`;
    assert.equal(execFileSync(bash, ['-c', script, 'test', file, log], { encoding: 'utf8', windowsHide: true, timeout: 5000, killSignal: 'SIGKILL' }).trim(), 'held\nready\nheld');
  }
});
test('releases are reconstructed across restarts, exactly once, after the HOLD', () => {
  const oldDone = 'BOXQ_DONE 09-B rc=0\n';
  const hold = 'OVERLAP_HOLD A behind B: js/x.js\n';
  assert.equal(pendingReleases(oldDone + hold).length, 0);
  const log = oldDone + hold + 'HOSTQ_DONE B rc=1\n';
  assert.deepEqual(pendingReleases(log).map((r) => [r.ready, r.running]), [['A', 'B']]);
  assert.equal(pendingReleases(log + 'OVERLAP_RELEASE A behind B 00:00 (overlap)\n').length, 0);
});
test('completion between queue rewrite and HOLD logging still releases; UTF-8/CRLF cursors are byte offsets', () => {
  const before = 'BOXQ_DONE 09-B rc=0\r\nGHI_CHU chữ Việt\r\n', offset = Buffer.byteLength(before);
  const log = before + 'BOXQ_DONE 09-B rc=0\r\n' + `OVERLAP_HOLD A behind B: js/x.js (overlap from=${offset})\r\n`;
  assert.equal(pendingReleases(log).length, 1);
  const j = job('A'); j.body = buildHeldBody(j, [{ tag: 'B', pattern: donePattern('B'), offset }]);
  assert.equal(gateReady(j, before), false);
  assert.equal(gateReady(j, log), true);
});
test('local states ignore .sent, .done, moved and stale .job siblings of .running', (t) => {
  const p = temp(t);
  for (const f of ['09-A.job', '09-A.running', '09-B.job', '09-B.done', '09-C.sent', '09-D.moved-vps1']) fs.writeFileSync(`${p}/${f}`, 'ARGS=(--tag A)');
  assert.deepEqual(localEntries(p).map((j) => [j.base, j.state]), [['09-A', 'running']]);
});
test('local replacement preserves queue fields and refuses starts/edits racing a scan', (t) => {
  const p = temp(t), file = `${p}/09-A.job`, body = 'NEED_MB=5\nARGS=(--tag A)\n';
  fs.writeFileSync(file, body);
  const j = { file, body };
  assert.ok(replaceLocal(j, body + "WAIT_LOG='a^'\n"));
  assert.ok(!replaceLocal(j, 'stale write'));
  fs.writeFileSync(file, body);
  assert.ok(!replaceLocal(j, 'unsafe', { beforeCommit: () => fs.renameSync(file, `${p}/09-A.running`) }));
  assert.equal(fs.readFileSync(`${p}/09-A.running`, 'utf8'), body);
  assert.ok(!fs.existsSync(file));
  assert.ok(!fs.readdirSync(p).some((n) => n.includes('.tmp')));
});
test('atomic move never recreates a queue target already claimed by the runner', (t) => {
  const p = temp(t), tmp = `${p}/new.tmp`, file = `${p}/A.job`;
  fs.writeFileSync(tmp, 'new hold');
  assert.equal(moveExisting(tmp, file), false);
  assert.equal(fs.existsSync(file), false);
  assert.equal(fs.readFileSync(tmp, 'utf8'), 'new hold');
});
test('VPS snapshot is authoritative; .sent is never used to override WAIT_LOG', async (t) => {
  const p = temp(t);
  fs.writeFileSync(`${p}/09-A.sent`, 'WAIT_LOG=\'\'\n');
  fs.writeFileSync(`${p}/09-U.job`, 'ARGS=(--tag U)\n');
  const result = await snapshots([{ name: 'vps1', ssh: [], dir: p }], { log: '', remoteRead: async () => JSON.stringify({ log: '', entries: [{ base: '09-A', state: 'job', body: "WAIT_LOG='^NEVER '\n" }] }) });
  const entries = result.snapshots[0].entries;
  assert.equal(entries[0].body, "WAIT_LOG='^NEVER '\n");
  assert.ok(entries.find((j) => j.base === '09-U').unsent);
  const failed = await snapshots([{ name: 'vps1', ssh: [], dir: p }], { log: '', remoteRead: async () => { throw new Error('unreachable'); } });
  assert.equal(failed.errors.length, 1);
  assert.equal(failed.snapshots[0].entries.length, 0);
});
test('remote task-file paths map to jobs/; outside specs are refused', () => {
  const e = { base: '09-A', state: 'job', body: 'ARGS=(--tag A --task-file /srv/hp/work/phaseD/jobs/A.md)' };
  assert.equal(queueJob(e, lane, { pd: PD }).spec, `${PD}/jobs/A.md`);
  assert.throws(() => queueJob({ ...e, body: 'ARGS=(--tag A --task-file C:/elsewhere/A.md)' }, lane, { pd: PD }), /outside/);
});

test('scan plans across lanes, persists holds/releases, unknown once, dry writes nothing', async (t) => {
  const pd = temp(t).replace(/\\/g, '/'); fs.mkdirSync(`${pd}/jobs`);
  const spec = '## Files\n- May edit: `js/shared.js`, `js/other.js`.\n';
  for (const name of ['A', 'B', 'C']) fs.writeFileSync(`${pd}/jobs/${name}.md`, spec);
  fs.writeFileSync(`${pd}/jobs/U.md`, '# No allowlist\nRead js/shared.js');
  const logFile = `${pd}/final_gate.log`; fs.writeFileSync(logFile, '');
  const local = { name: 'laptop', dir: pd }, remote = { name: 'vps2', ssh: [], dir: pd };
  let entries = [
    { lane: local, entry: { base: '09-A', body: `ARGS=(--tag A --task-file ${pd}/jobs/A.md)\n`, state: 'job', file: `${pd}/09-A.job` } },
    ...['B', 'C'].map((tag) => ({ lane: remote, entry: { base: `09-${tag}`, body: `ARGS=(--tag ${tag} --task-file ${pd}/jobs/${tag}.md)\n`, state: 'running' } })),
    { lane: local, entry: { base: '09-U', body: `ARGS=(--tag U --task-file ${pd}/jobs/U.md)\n`, state: 'job' } },
  ];
  fs.writeFileSync(entries[0].entry.file, entries[0].entry.body);
  const collect = async () => ({ errors: [], snapshots: [local, remote].map((l) => ({ lane: l, log: fs.readFileSync(logFile, 'utf8'), entries: entries.filter((e) => e.lane === l).map((e) => e.entry) })) });
  let remoteWrites = 0;
  const run = (dry) => scan({ pd, dry, lanes: [local, remote], collect, writeRemote: () => { remoteWrites++; throw new Error('never edit running'); } });
  const before = fs.readFileSync(entries[0].entry.file, 'utf8');
  assert.equal((await run(true)).holds, 2);
  assert.equal(fs.readFileSync(logFile, 'utf8'), '');
  assert.equal(fs.readFileSync(entries[0].entry.file, 'utf8'), before);
  assert.equal((await run(false)).holds, 2);
  entries[0].entry.body = fs.readFileSync(entries[0].entry.file, 'utf8');
  assert.ok(entries[0].entry.body.includes(`${pd}/final_gate.log`));
  assert.equal((await run(false)).holds, 0);
  let log = fs.readFileSync(logFile, 'utf8');
  assert.equal((log.match(/OVERLAP_UNKNOWN/g) || []).length, 1);
  assert.equal((log.match(/OVERLAP_HOLD/g) || []).length, 2);
  entries = entries.filter((e) => e.entry.state !== 'running');
  fs.appendFileSync(logFile, 'BOXQ_DONE 09-B rc=0\nHOSTQ_DONE C rc=1\n');
  await run(false); await run(false);
  log = fs.readFileSync(logFile, 'utf8');
  assert.equal((log.match(/OVERLAP_RELEASE/g) || []).length, 2);
  assert.equal(remoteWrites, 0);
});

test('a READY VPS job is rewritten on that VPS; existing dependencies and twins are skipped', async (t) => {
  const pd = temp(t).replace(/\\/g, '/'); fs.mkdirSync(`${pd}/jobs`);
  for (const tag of ['A', 'B', 'AB', 'D']) fs.writeFileSync(`${pd}/jobs/${tag}.md`, '## Files\n- May edit: `js/conflict.js`');
  fs.writeFileSync(`${pd}/final_gate.log`, ''); fs.writeFileSync(`${pd}/deps.json`, JSON.stringify({ A: ['D'] }));
  const remote = { name: 'vps2', ssh: [], dir: pd }, local = { name: 'host', host: true, dir: pd };
  const body = `ARGS=(--tag A --task-file ${pd}/jobs/A.md)\n`;
  const remoteEntry = { base: '09-A', state: 'job', body, file: '/srv/hp/work/phaseD/box/queue/09-A.job' };
  let captured;
  const result = await scan({ pd, dry: false, lanes: [remote, local], emit: () => {},
    collect: async () => ({ errors: [], snapshots: [
      { lane: remote, log: '', entries: [remoteEntry] },
      { lane: local, log: '', entries: ['B', 'AB', 'D'].map((tag) => ({ base: `09-${tag}`, state: 'running', body: `ID=${tag}\n` })) },
    ] }),
    writeRemote: (j, text) => { captured = { j, text }; return true; },
    writeLocal: () => assert.fail('VPS hold must not write a laptop queue'),
  });
  assert.equal(result.holds, 1);
  assert.equal(captured.j.lane.name, 'vps2');
  assert.deepEqual(managed(captured.text).blockers.map((b) => b.tag), ['B']);
  assert.ok(captured.text.includes('/srv/hp/work/phaseD/final_gate.laptop.log'));
  assert.ok(!captured.text.includes(`${HPW.HPW_WORK}/phaseD/final_gate.log`));
});

test('an unsent VPS job is edited locally but its gates read the VPS laptop log', async (t) => {
  const pd = temp(t).replace(/\\/g, '/'); fs.mkdirSync(`${pd}/jobs`);
  for (const tag of ['A', 'B']) fs.writeFileSync(`${pd}/jobs/${tag}.md`, '## Files\n- May edit: `js/conflict.js`');
  fs.writeFileSync(`${pd}/final_gate.log`, '');
  const remote = { name: 'vps1', ssh: [], dir: pd }, local = { name: 'host', host: true, dir: pd };
  let captured;
  const result = await scan({ pd, dry: false, lanes: [remote, local], emit: () => {},
    collect: async () => ({ errors: [], snapshots: [
      { lane: remote, log: '', entries: [{ base: '09-A', state: 'job', unsent: true, file: `${pd}/09-A.job`, body: `ARGS=(--tag A --task-file ${pd}/jobs/A.md)\n` }] },
      { lane: local, log: '', entries: [{ base: '31-B', state: 'running', body: 'ID=B\n' }] },
    ] }),
    writeLocal: (j, body) => { captured = { j, body }; return true; },
    writeRemote: () => assert.fail('an unsent .job is still a local file'),
  });
  assert.equal(result.holds, 1);
  assert.ok(captured.j.unsent);
  assert.ok(captured.body.includes('/srv/hp/work/phaseD/final_gate.laptop.log'));
  assert.ok(!captured.body.includes(`${pd}/final_gate.log`));
});

test('completion records distinguish hyphenated tags and host IDs from box priorities', () => {
  const re = new RegExp(donePattern('A'), 'm');
  for (const line of ['BOXQ_DONE 09-X-A rc=0', 'HOSTQ_DONE X-A rc=0', 'HOSTQ_DONE 09-A rc=0']) assert.equal(re.test(line), false, line);
  assert.ok(re.test('BOXQ_DONE 31b-A rc=1'));
  assert.ok(new RegExp(donePattern('X-A')).test('BOXQ_DONE 09-X-A rc=0'));
});

test('queue identity comes from ARGS tokens, excluding comments and option-like values', () => {
  const body = `# Example --tag B --task-file ${PD}/jobs/B.md\nARGS=(--note '--tag B --task-file ${PD}/jobs/B.md'\n # --tag C\n --tag 'A' --task-file=/srv/hp/work/phaseD/jobs/A.md)\n`;
  const parsed = queueJob({ base: '31-A', state: 'job', body }, lane, { pd: PD });
  assert.equal(parsed.tag, 'A');
  assert.equal(parsed.spec, `${PD}/jobs/A.md`);
});

test('dependency suffix conditions cannot hide rc- or SHA-gated cycles', () => {
  for (const gate of ['^BOXQ_DONE 31-A rc=1 ', '^NOIBO_MERGED A [0-9a-f]+ ', '^HOSTQ_DONE A .*22:13$']) {
    const g = dependencyGraph([{ ...job('A'), base: '31-A' }, job('D', `WAIT_LOG='${gate}'\n`, 'running')]);
    assert.equal(holdGuard('A', 'D', g), 'cycle', gate);
  }
});

test('dynamic dependency gates isolate uncertain nodes while unrelated guards still work', () => {
  const g = dependencyGraph([job('D', 'WAIT_LOG="$RUN_GATE"\n', 'running'), job('C'), job('A')]);
  assert.equal(g.errors.length, 1);
  assert.equal(holdGuard('A', 'D', g), 'unknown dependency');
  assert.equal(holdGuard('A', 'C', g), null);
});

test('POSIX whitespace gates cannot match across log lines, like grep -E', (t) => {
  const p = temp(t), file = `${p}/log`, log = 'X\nY ready\n';
  fs.writeFileSync(file, log);
  assert.equal(gateReady(job('A', "WAIT_LOG='^X[[:space:]]+Y '\n"), log), false);
  assert.throws(() => execFileSync(bash, ['-c', 'grep -qE \'^X[[:space:]]+Y \' "$1"', 'test', file], { windowsHide: true, timeout: 5000, killSignal: 'SIGKILL' }), (e) => e.status === 1);
});

test('unreadable specs are unknown, and inaccessible queue directories report errors', async (t) => {
  const pd = temp(t), jobs = path.join(pd, 'jobs'); fs.mkdirSync(jobs);
  const file = path.join(jobs, 'A.md'); fs.writeFileSync(file, '## Files\n- `js/a.js`');
  const originalRead = fs.readFileSync;
  fs.readFileSync = (f, ...args) => {
    if (path.resolve(String(f)) === path.resolve(file)) throw Object.assign(new Error('denied'), { code: 'EACCES' });
    return originalRead(f, ...args);
  };
  try { assert.deepEqual(specCoverage(jobs).unknown, ['A.md']); }
  finally { fs.readFileSync = originalRead; }
  const originalNames = fs.readdirSync;
  fs.readdirSync = (d, ...args) => {
    if (path.resolve(String(d)) === path.resolve(pd)) throw Object.assign(new Error('queue denied'), { code: 'EACCES' });
    return originalNames(d, ...args);
  };
  try {
    const result = await snapshots([{ name: 'laptop', dir: pd }], { log: '' });
    assert.ok(result.errors.some((s) => s.includes('queue denied')));
  } finally { fs.readdirSync = originalNames; }
});

test('explicit root files survive normalization and excessive brace scopes become unknown', () => {
  assert.deepEqual(parseAllowlist('## Files\n- `bun.lock`, `LICENSE`, `.env.example`, `js/a.js`').paths, ['.env.example', 'bun.lock', 'js/a.js', 'license']);
  const glob = `js/{${Array.from({ length: 1025 }, (_, i) => `f${i}`).join(',')}}.js`;
  assert.throws(() => expandBraces(glob), /1024/);
  assert.equal(parseAllowlist(`## Files\n- \`${glob}\`\n- \`js/a.js\``).unknown, true);
});

test('Unicode glob class intersections include interior characters', () => {
  const witness = sharedPath('js/[一-丐].js', 'js/[!一丐].js');
  assert.ok(witness);
  assert.match(witness, /^js\/[一-丐]\.js$/);
  assert.doesNotMatch(witness, /^js\/[一丐]\.js$/);
});

test('completed managed holds receive a new cursor when their writer runs again', async (t) => {
  const pd = temp(t).replace(/\\/g, '/'); fs.mkdirSync(`${pd}/jobs`);
  for (const tag of ['A', 'B']) fs.writeFileSync(`${pd}/jobs/${tag}.md`, '## Files\n- `js/shared.js`');
  const before = 'BOXQ_DONE 09-B rc=0\n'; fs.writeFileSync(`${pd}/final_gate.log`, before);
  const local = { name: 'laptop', dir: pd };
  const original = `ARGS=(--tag A --task-file ${pd}/jobs/A.md)\n`;
  const held = buildHeldBody(job('A', original), [{ tag: 'B', pattern: donePattern('B'), offset: 0 }]);
  let rewritten;
  const result = await scan({ pd, lanes: [local], emit: () => {}, writeLocal: (j, body) => { rewritten = body; return true; },
    collect: async () => ({ errors: [], snapshots: [{ lane: local, log: before, entries: [
      { base: '09-A', state: 'job', file: `${pd}/09-A.job`, body: held },
      { base: '09-B', state: 'running', body: `ARGS=(--tag B --task-file ${pd}/jobs/B.md)` },
    ] }] }),
  });
  assert.equal(result.holds, 1);
  const j = job('A', rewritten);
  assert.equal(gateReady(j, before), false);
  assert.equal(gateReady(j, before + 'BOXQ_DONE 09-X-B rc=0\n'), false);
  assert.equal(gateReady(j, before + 'BOXQ_DONE 09-B rc=0\n'), true);
  assert.equal(managed(rewritten).blockers.at(-1).offset, Buffer.byteLength(before));
});

test('a committed queue hold recovers its HOLD/RELEASE records after log failure', async (t) => {
  const pd = temp(t).replace(/\\/g, '/'); fs.mkdirSync(`${pd}/jobs`);
  fs.writeFileSync(`${pd}/jobs/A.md`, '## Files\n- `js/shared.js`');
  const file = `${pd}/final_gate.log`; fs.writeFileSync(file, 'BOXQ_DONE 09-B rc=0\n');
  const local = { name: 'laptop', dir: pd };
  const body = buildHeldBody(job('A', `ARGS=(--tag A --task-file ${pd}/jobs/A.md)\n`), [{ tag: 'B', pattern: donePattern('B'), offset: 0, shared: ['js/shared.js'] }]);
  const collect = async () => ({ errors: [], snapshots: [{ lane: local, log: fs.readFileSync(file, 'utf8'), entries: [{ base: '09-A', state: 'job', body }] }] });
  await scan({ pd, lanes: [local], collect }); await scan({ pd, lanes: [local], collect });
  const log = fs.readFileSync(file, 'utf8');
  assert.equal((log.match(/^OVERLAP_HOLD/gm) || []).length, 1);
  assert.equal((log.match(/^OVERLAP_RELEASE/gm) || []).length, 1);
});

test('current service and transport scopes exclude COMMON denylist references', () => {
  for (const file of ['G5a.md', 'G5b.md', 'G6a.md']) {
    const parsed = parseReal(file);
    assert.equal(parsed.unknown, false, file);
    assert.ok(parsed.paths.includes('knowledge.md'), file);
    for (const denied of ['common.md', 'models_kit.js', 'move.js', 'validate.js', 'remote_avatars.js']) assert.ok(!parsed.paths.includes(denied), `${file}: ${denied}`);
  }
});

test('unsupported dependency identity syntax fails closed for cycle protection', () => {
  for (const gate of ['^HOSTQ_DONE[[:blank:]]+A[[:blank:]]+rc=1 ', '^(HOSTQ_DONE A rc=1 |BOXQ_DONE 31-A rc=1 )', '^HOSTQ_DONE[[:space:]]A rc=1 ']) {
    const g = dependencyGraph([job('A'), job('D', `WAIT_LOG='${gate}'\n`, 'running')]);
    assert.equal(holdGuard('A', 'D', g), 'unknown dependency', gate);
    assert.ok(g.errors.length);
  }
});
