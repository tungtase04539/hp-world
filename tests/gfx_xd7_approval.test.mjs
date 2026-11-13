import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {canonical} from '../tools/gfx/xd7_lib/common.mjs';

const DIR = 'content/gfx/xd7';
const MAP_SHA = '2aad9fcf3ad73df077f07420e9f5db9679084e2c5f2302359d523680d85b4361';
const SOURCE_SHAS = {
  district_mix: '158ea1506760042c86dfcf3d835e6689a2fbdb946480977d06418790ded88d35',
  placement: '320de56c412022fbcc489e8fe59bd07a536563e8af89b96bbca5690808b7d570',
};
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const read = name => JSON.parse(fs.readFileSync(`${DIR}/${name}.json`));
const approval = () => {
  assert.ok(fs.existsSync(`${DIR}/approval.json`), 'XD7 owner approval record missing');
  return read('approval');
};
const library = async () => {
  assert.ok(fs.existsSync('tools/gfx/xd7_lib/approval.mjs'), 'XD7 approval library missing');
  return import('../tools/gfx/xd7_lib/approval.mjs');
};
function fixture() {
  const mix = {approved: false, schema: 'hp.xd7.district_mix/1', sectors: [{key: '1,2'}]};
  const pl = {approved: false, schema: 'hp.xd7.placement/1', fronts: [{id: 'front-1'}]};
  const record = {
    schema: 'hp.xd7.approval/1', approved: true,
    approvedAt: '2026-11-13', approvedBy: 'owner (chat 13/11/2026)',
    decision: 'Bản đồ vành 10 km XD7 được duyệt như đề xuất; số liệu chỉnh được sau chơi thử',
    map: {path: 'docs/XD7_MAP.png', sha256: MAP_SHA},
    payloads: {district_mix: sha(canonical(mix)), placement: sha(canonical(pl))},
  };
  return {mix, pl, record};
}
function cli(args) {
  assert.ok(fs.existsSync('tools/gfx/xd7_approve.mjs'), 'XD7 approval CLI missing');
  const result = spawnSync(process.execPath, ['tools/gfx/xd7_approve.mjs', ...args],
    {encoding: 'utf8', timeout: 30_000, maxBuffer: 1024 * 1024});
  assert.ifError(result.error);
  assert.equal(result.signal, null, result.stderr);
  return result;
}

test('XD7 payloads carry the owner approval of 13/11', () => {
  const pl = JSON.parse(fs.readFileSync('content/gfx/xd7/placement.json'));
  assert.equal(pl.approved, true, 'XD7 placement not approved');
  assert.equal(read('district_mix').approved, true, 'XD7 district mix not approved');
  assert.equal(pl.approval.approvedBy, 'owner (chat 13/11/2026)');
  assert.equal(pl.approval.approvedAt, '2026-11-13');
});

test('XD7 canonical approval record pins the exact map and base payload bytes', () => {
  const actual = approval();
  const expected = fixture().record;
  expected.payloads = SOURCE_SHAS;
  assert.deepEqual(actual, expected);
  assert.equal(fs.readFileSync(`${DIR}/approval.json`, 'utf8'), canonical(actual));
  assert.equal(sha(fs.readFileSync(actual.map.path)), MAP_SHA);
});

test('XD7 committed approval passes --check without modifying any bytes', () => {
  approval();
  const names = ['district_mix', 'placement', 'approval'];
  const before = names.map(name => fs.readFileSync(`${DIR}/${name}.json`));
  const result = cli(['--approval', `${DIR}/approval.json`, '--dir', DIR, '--check']);
  assert.equal(result.status, 0, result.stderr);
  names.forEach((name, i) => assert.deepEqual(fs.readFileSync(`${DIR}/${name}.json`), before[i]));
});

test('XD7 unstamping recovers the approved source hashes and stamping is pure', async () => {
  const {unstamp, stamp, checkApproval} = await library();
  const record = approval();
  const originals = [read('district_mix'), read('placement')];
  assert.equal(checkApproval(...originals), true);
  for (const [i, name] of ['district_mix', 'placement'].entries()) {
    const before = structuredClone(originals[i]);
    const source = unstamp(originals[i]);
    assert.equal(source.approved, false);
    assert.equal(Object.hasOwn(source, 'approval'), false);
    assert.equal(sha(canonical(source)), record.payloads[name]);
    assert.deepEqual(stamp(source, record, name), originals[i]);
    assert.deepEqual(originals[i], before);
    assert.equal(source.approved, false);
  }
});

test('XD7 rebuilt proposals remain unapproved and cannot retain an approval record', async () => {
  const {checkApproval} = await library();
  const {mix, pl} = fixture();
  assert.equal(checkApproval(mix, pl), false);
  assert.throws(() => checkApproval({...mix, approved: 'false'}, pl));
});

test('XD7 reports retain proposal copy after rebuild and format the recorded approval date', async () => {
  const {unstamp} = await library();
  const {renderReport} = await import('../tools/gfx/xd7_lib/report.mjs');
  const mix = read('district_mix'), pl = read('placement'), params = read('params');
  const proposal = renderReport(unstamp(mix), unstamp(pl), params, '2026-11-06');
  assert.match(proposal, /Ngày chạy: 2026-11-06\. Dữ liệu đề xuất, approved:false; chờ chủ dự án duyệt một bản đồ tổng\./);
  mix.approval.approvedAt = '2026-12-01';
  assert.match(renderReport(mix, pl, params, '2026-11-06'), /được chủ dự án duyệt ngày 01\/12\/2026/);
});

const broken = [
  ['mismatch', (mix, pl) => { pl.approved = false; delete pl.approval; }],
  ['missing record', mix => { delete mix.approval; }],
  ['record when false', (mix, pl) => { mix.approved = pl.approved = false; }],
  ['bad date', (mix, pl) => { mix.approval.approvedAt = pl.approval.approvedAt = '13/11/2026'; }],
  ['extra key', (mix, pl) => { mix.approval.extra = pl.approval.extra = true; }],
  ['wrong source sha', mix => { mix.approval.sourceSha256 = '0'.repeat(64); }],
  ['different owner records', (mix, pl) => { pl.approval.decision += ' altered'; }],
  ['bad map sha', (mix, pl) => { mix.approval.mapSha256 = pl.approval.mapSha256 = 'xyz'; }],
];
for (const [name, mutate] of broken) test(`XD7 checkApproval rejects ${name}`, async () => {
  const {stamp, checkApproval} = await library();
  const f = fixture();
  const mix = stamp(f.mix, f.record, 'district_mix');
  const pl = stamp(f.pl, f.record, 'placement');
  assert.equal(checkApproval(mix, pl), true);
  mutate(mix, pl);
  assert.throws(() => checkApproval(mix, pl));
});

test('XD7 stamp refuses altered proposal data', async () => {
  const {stamp} = await library();
  const {mix, pl, record} = fixture();
  mix.sectors[0].key = 'changed';
  assert.throws(() => stamp(mix, record, 'district_mix'), /source|sha|hash/i);
  pl.fronts.push({id: 'front-2'});
  assert.throws(() => stamp(pl, record, 'placement'), /source|sha|hash/i);
});

test('XD7 CLI stamps both payloads, checks bytes, and rejects map or source changes before writing', async () => {
  const {checkApproval} = await library();
  const temp = fs.mkdtempSync(path.resolve('.xd7-approval-'));
  try {
    const {mix, pl, record} = fixture();
    const map = path.join(temp, 'map.png');
    fs.writeFileSync(map, Buffer.from([0, 128, 255, 1]));
    record.map = {path: map, sha256: sha(fs.readFileSync(map))};
    const recordPath = path.join(temp, 'approval.json');
    const mixPath = path.join(temp, 'district_mix.json');
    const plPath = path.join(temp, 'placement.json');
    fs.writeFileSync(recordPath, canonical(record));
    fs.writeFileSync(mixPath, canonical(mix));
    fs.writeFileSync(plPath, canonical(pl));
    const args = ['--approval', recordPath, '--dir', temp];
    assert.equal(cli([...args, '--check']).status, 1);
    assert.equal(fs.readFileSync(mixPath, 'utf8'), canonical(mix));
    assert.equal(fs.readFileSync(plPath, 'utf8'), canonical(pl));
    assert.equal(cli(args).status, 0);
    assert.equal(checkApproval(JSON.parse(fs.readFileSync(mixPath)), JSON.parse(fs.readFileSync(plPath))), true);
    const stampedMix = fs.readFileSync(mixPath);
    const stampedPl = fs.readFileSync(plPath);
    assert.equal(cli([...args, '--check']).status, 0);
    assert.equal(cli(args).status, 0);
    assert.deepEqual(fs.readFileSync(mixPath), stampedMix);
    fs.writeFileSync(plPath, fs.readFileSync(plPath, 'utf8') + '\n');
    assert.equal(cli([...args, '--check']).status, 1, 'check compares canonical bytes');
    fs.writeFileSync(plPath, stampedPl);
    fs.appendFileSync(map, 'altered');
    assert.equal(cli(args).status, 1, 'map hash mismatch');
    assert.deepEqual(fs.readFileSync(mixPath), stampedMix);
    assert.deepEqual(fs.readFileSync(plPath), stampedPl);
    fs.writeFileSync(map, Buffer.from([0, 128, 255, 1]));
    fs.writeFileSync(mixPath, canonical(mix));
    fs.writeFileSync(plPath, canonical({...pl, fronts: []}));
    assert.equal(cli(args).status, 1, 'second source mismatch');
    assert.equal(fs.readFileSync(mixPath, 'utf8'), canonical(mix), 'no partial first-payload write');
  } finally {
    fs.rmSync(temp, {recursive: true, force: true});
  }
});

test('XD7 remains absent from runtime consumers', () => {
  const result = spawnSync('git', ['grep', '-n', 'content/gfx/xd7', '--', 'js', 'server', 'index.html', 'sw.js'],
    {encoding: 'utf8', timeout: 30_000});
  assert.ifError(result.error);
  assert.equal(result.status, 1, result.stdout + result.stderr);
  assert.equal(result.stdout, '');
});

test('D9 records all ten owner answers with their consumers', () => {
  const file = 'docs/v2/design/D9/OWNER_ANSWERS_1311.md';
  assert.ok(fs.existsSync(file), 'D9 owner answers missing');
  const text = fs.readFileSync(file, 'utf8');
  assert.ok(text.trimEnd().split('\n').length <= 60);
  assert.ok(!text.includes('\r'));
  assert.match(text, /owner, chat 13\/11\/2026/);
  assert.match(text, /^\| # \| answer \| consumers \|$/m);
  const rows = [...text.matchAll(/^\| (OQ\d+) \| ([^\n]+) \| ([^|\n]+) \|$/gm)];
  assert.deepEqual(rows.map(row => row[1]), Array.from({length: 10}, (_, i) => `OQ${i + 1}`));
  const answers = Object.fromEntries(rows.map(row => [row[1], row[2]]));
  for (const id of ['lm_doson', 'lm_hondau', 'lm_baodai', 'lm_tuonglong']) assert.ok(answers.OQ1.includes(`so.landmarks.${id}`));
  for (const phrase of ['23 + 4 = 27', 'Quán Hoa', 'Nhà hát lớn', 'Cát Bà', 'OFF']) assert.ok(answers.OQ1.includes(phrase));
  assert.match(answers.OQ2, /194.*internal.*never.*textures.*committed.*published/i);
  assert.match(answers.OQ3, /§5\.2.*confidence.*khu3_a/i);
  assert.match(answers.OQ4, /y 0.*wet band.*no tide/i);
  assert.match(answers.OQ5, /wave 3.*lot id pattern unchanged/i);
  assert.match(answers.OQ6, /green.*Đồ Sơn \+ km.*drawn by the game/i);
  assert.match(answers.OQ7, /13\/5\/1955.*never copy the inscription/i);
  assert.match(answers.OQ8, /skiff.*trawler.*passenger.*red.*yellow five-point star.*game-drawn/);
  assert.match(answers.OQ8, /orange pennant/);
  assert.match(answers.OQ9, /OFF/);
  assert.match(answers.OQ10, /OUT/);
});
