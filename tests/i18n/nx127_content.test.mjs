import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { audit as legacyAudit } from '../../tools/check_i18n.mjs';

const root = fileURLToPath(new URL('../../', import.meta.url));
const tool = new URL('../../tools/check_i18n_content.mjs', import.meta.url);
const fixtureDir = new URL('./fixtures/nx127/', import.meta.url);
const read = name => fs.readFileSync(new URL(name, fixtureDir), 'utf8');
const api = async () => {
  assert.ok(fs.existsSync(tool), 'the JSON content audit must be implemented');
  return import(tool);
};
const cli = (dir, args = []) => {
  const result = spawnSync(process.execPath, [fileURLToPath(tool), '--root', dir, '--json', ...args], {
    cwd: root, encoding: 'utf8', timeout: 15000, maxBuffer: 8 * 1024 * 1024,
  });
  assert.ifError(result.error);
  assert.equal(result.signal, null, 'CLI must finish within its subprocess timeout');
  assert.equal(result.stderr, '');
  return { ...result, json: JSON.parse(result.stdout) };
};
function sandbox(t, rows = []) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'nx127-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  fs.mkdirSync(path.join(dir, 'content'), { recursive: true });
  fs.mkdirSync(path.join(dir, 'tools'));
  fs.writeFileSync(path.join(dir, 'content/a.json'), JSON.stringify(rows));
  writePolicy(dir, []);
  return dir;
}
function writePolicy(dir, findings, exclusions = []) {
  const counts = new Map();
  for (const { file } of findings) counts.set(file, (counts.get(file) ?? 0) + 1);
  const policy = { version: 1, exclusions, baseline: { findings,
    perFile: [...counts].sort().map(([file, count]) => ({ file, count })) } };
  fs.writeFileSync(path.join(dir, 'tools/i18n_content_allow.json'), JSON.stringify(policy, null, 2) + '\n');
  return policy;
}

test('content coverage: exactly one missing EN is reported by the available audit', async () => {
  const file = 'content/one-missing.json';
  const source = read('one-missing.json');
  // On the unmodified base, exercise the real legacy audit with content input.
  // The red result must be the coverage assertion below, never a missing import.
  const findings = fs.existsSync(tool)
    ? (await import(tool)).scanContentPairs(JSON.parse(source), { file })
    : legacyAudit({ root, sources: { [file]: source } }).filter(error => error.includes(file));
  assert.equal(findings.length, 1, 'content audit must report the single missing EN pair; legacy audit has no JSON coverage');
  assert.equal(findings[0].code, 'MISSING_EN');
  assert.equal(findings[0].pointer, '/rows/1/label');
});

test('the legacy audit still cannot certify JSON completeness', () => {
  const file = 'content/one-missing.json';
  assert.deepEqual(legacyAudit({ root, sources: { [file]: read('one-missing.json') } })
    .filter(error => error.includes(file)), []);
});

test('empty and non-string EN each produce exactly one missing-language finding', async () => {
  const { scanContentPairs } = await api();
  const findings = scanContentPairs(JSON.parse(read('invalid-en.json')), { file: 'content/invalid-en.json' });
  assert.equal(findings.length, 7);
  assert.ok(findings.every(f => f.code === 'MISSING_EN'));
  assert.deepEqual(findings.map(f => f.pointer), Array.from({ length: 7 }, (_, i) => `/rows/${i}`));
  assert.deepEqual(findings[0], { file: 'content/invalid-en.json', pointer: '/rows/0', code: 'MISSING_EN', vi: 'Chọn', en: '' });
});

test('placeholder comparison is a multiset; repeated tokens and changed tokens fail separately', async () => {
  const { scanContentPairs } = await api();
  const findings = scanContentPairs(JSON.parse(read('placeholders.json')), { file: 'content/slots.json' });
  assert.deepEqual(findings.map(f => [f.pointer, f.code]), [
    ['/rows/1', 'PLACEHOLDER_MISMATCH'], ['/rows/2', 'PLACEHOLDER_MISMATCH'],
  ]);
  const missing = JSON.parse(read('one-missing.json'));
  missing.rows.push({ vi: 'Chào {name} {name}', en: 'Hello {name}' });
  assert.deepEqual(scanContentPairs(missing, { file: 'content/a.json' }).map(f => f.code),
    ['MISSING_EN', 'PLACEHOLDER_MISMATCH']);
});

test('nested arrays, escaped JSON pointers, proper names and literal code strings', async () => {
  const { scanContentPairs } = await api();
  const value = JSON.parse(read('nested.json'));
  const before = JSON.stringify(value);
  assert.deepEqual(scanContentPairs(value, { file: './content\\nested.json' }), [
    { file: 'content/nested.json', pointer: '/groups/0/0/a~1b~0c', code: 'MISSING_EN', vi: 'Chọn', en: null },
  ]);
  assert.equal(JSON.stringify(value), before, 'the walker must leave source values unchanged');
  assert.equal(globalThis.__nx127Executed, undefined, 'content strings must never execute');
  assert.deepEqual(scanContentPairs({ vi: 'Hải Phòng', en: 'Hải Phòng' }, { file: 'content/name.json' }), []);
  assert.equal(scanContentPairs({ vi: 'Hải Phòng' }, { file: 'content/name.json' })[0].code, 'MISSING_EN');
});

test('malformed Unicode is found in both languages; valid supplementary and decomposed text pass', async () => {
  const { scanContentPairs } = await api();
  const findings = scanContentPairs(JSON.parse(read('unicode.json')), { file: 'content/unicode.json' });
  assert.deepEqual(findings.map(f => [f.pointer, f.code]), [
    ['/rows/0', 'INVALID_UNICODE_VI'], ['/rows/1', 'INVALID_UNICODE_EN'],
    ['/rows/2', 'INVALID_UNICODE_VI'], ['/rows/3', 'INVALID_UNICODE_EN'],
    ['/rows/4', 'INVALID_UNICODE_VI'],
  ]);
});

test('question punctuation passes without evidence of damaged letters', async () => {
  const { scanContentPairs } = await api();
  const file = 'content/questions.json';
  const fixture = JSON.parse(read('unicode.json'));
  assert.deepEqual(scanContentPairs(fixture.rows.slice(7), { file }), []);
  const rows = [
    { vi: 'Chọn', en: 'Who?Me' },
    { vi: 'Chọn', en: 'Really??' },
    { vi: 'Chọn', en: 'What?Now??' },
    { vi: 'Chọn', en: 'Really?? 😀 —' },
    { vi: 'Chọn?', en: 'Choose?' },
    { vi: 'Hải Phòng ??', en: 'Hải Phòng ??' },
    { vi: 'Bạn khỏe không??', en: 'Are you well??' },
    { vi: 'xChoose ChooseMore', en: 'Ch?ose' },
  ];
  for (const row of rows) {
    assert.deepEqual(scanContentPairs(row, { file }), [], JSON.stringify(row));
    assert.deepEqual(scanContentPairs({ vi: row.en, en: row.vi }, { file }), [], 'punctuation in either language must pass');
  }
});

test('question damage requires non-ASCII letter context or a matching intact twin word', async () => {
  const { scanContentPairs } = await api();
  const file = 'content/questions.json';
  for (const [damaged, twin] of [
    ['Ch?ose', 'Choose'],
    ['Please Ch?ose now', 'Now Choose, please!'],
    ['Ch??se', 'Choose'],
    ['Ch?n', 'Chọn'],
    ['Ch?on Hải Phòng', 'Choose in Hai Phong'],
    ['Chọn??', 'Chọn'],
    ['Cho\u0300?n', 'Choose'],
    ['Ch?ọn'],
  ]) {
    const row = { vi: damaged, en: twin ?? 'Choose' };
    assert.deepEqual(scanContentPairs(row, { file }).map(f => f.code), ['INVALID_UNICODE_VI'], damaged);
    assert.deepEqual(scanContentPairs({ vi: row.en, en: row.vi }, { file }).map(f => f.code), ['INVALID_UNICODE_EN'], damaged);
  }
  assert.deepEqual(scanContentPairs({ vi: 'Ch?ọn' }, { file }).map(f => f.code), ['INVALID_UNICODE_VI', 'MISSING_EN']);
});

test('surrogates, replacement characters and mojibake remain invalid in either language', async () => {
  const { scanContentPairs } = await api();
  const file = 'content/unicode.json';
  for (const damaged of ['\ud800', '\udc00', 'Ch\ufffdn', '\u00e1\u00ba', '\u00e1\u00bb', '\u00c4\u2018']) {
    assert.deepEqual(scanContentPairs({ vi: damaged, en: 'Choose' }, { file }).map(f => f.code), ['INVALID_UNICODE_VI']);
    assert.deepEqual(scanContentPairs({ vi: 'Choose', en: damaged }, { file }).map(f => f.code), ['INVALID_UNICODE_EN']);
  }
});

test('CLI and API agree on the strict fixture and output is byte stable', async t => {
  const { auditContent } = await api();
  const dir = sandbox(t);
  fs.writeFileSync(path.join(dir, 'content/a.json'), read('one-missing.json'));
  const first = cli(dir, ['--files', './content/a.json,content/a.json']);
  const second = cli(dir, ['--files', 'content/a.json']);
  assert.equal(first.status, 1);
  assert.equal(first.stdout, second.stdout);
  assert.deepEqual(first.json, auditContent({ root: dir, files: ['content/a.json'] }));
  assert.equal(first.json.findings.length, 1);
  assert.equal(first.json.findings[0].code, 'MISSING_EN');
  const withSlots = JSON.parse(read('one-missing.json'));
  withSlots.rows.push({ vi: 'Chào {name} {name}', en: 'Hello {name}' });
  fs.writeFileSync(path.join(dir, 'content/a.json'), JSON.stringify(withSlots));
  const slots = cli(dir);
  assert.equal(slots.status, 1);
  assert.deepEqual(slots.json.findings.map(f => f.code), ['MISSING_EN', 'PLACEHOLDER_MISMATCH']);
  assert.deepEqual(slots.json, auditContent({ root: dir }));
  fs.writeFileSync(path.join(dir, 'content/a.json'), read('unicode.json'));
  const unicode = cli(dir);
  assert.equal(unicode.status, 1);
  assert.deepEqual(unicode.json, auditContent({ root: dir }));
  assert.equal(unicode.json.findings.length, 5);
  const policyBefore = fs.readFileSync(path.join(dir, 'tools/i18n_content_allow.json'), 'utf8');
  cli(dir);
  assert.equal(fs.readFileSync(path.join(dir, 'tools/i18n_content_allow.json'), 'utf8'), policyBefore);
});

test('invalid JSON and UTF-8 are named errors, including in excluded authoring data', async t => {
  await api();
  const dir = sandbox(t);
  fs.writeFileSync(path.join(dir, 'content/b.json'), read('malformed.json'));
  const bad = cli(dir);
  assert.equal(bad.status, 1);
  assert.deepEqual(bad.json.errors.map(e => [e.file, e.code, e.name]),
    [['content/b.json', 'INVALID_JSON', 'ContentJSONError']]);
  assert.equal(cli(dir, ['--ci']).status, 1, 'parse errors cannot be tolerated as debt');
  const originalPolicy = fs.readFileSync(path.join(dir, 'tools/i18n_content_allow.json'), 'utf8');
  assert.equal(cli(dir, ['--capture-baseline']).status, 1, 'parse errors cannot be captured');
  assert.equal(fs.readFileSync(path.join(dir, 'tools/i18n_content_allow.json'), 'utf8'), originalPolicy);
  assert.equal(cli(dir, ['--files', 'content/a.json']).status, 0, 'explicit files limit the scan');
  fs.writeFileSync(path.join(dir, 'content/b.json'), Buffer.from([0x7b, 0x22, 0x76, 0x69, 0x22, 0x3a, 0x22, 0xc3, 0x28, 0x22, 0x7d]));
  assert.equal(cli(dir).json.errors[0].code, 'INVALID_UTF8');
  fs.rmSync(path.join(dir, 'content/b.json'));
  fs.mkdirSync(path.join(dir, 'content/v2'));
  fs.writeFileSync(path.join(dir, 'content/v2/look_kit.json'), read('malformed.json'));
  writePolicy(dir, [], [{ file: 'content/v2/look_kit.json', reason: 'Reviewed authoring labels' }]);
  assert.equal(cli(dir).json.errors[0].name, 'ContentJSONError');
});

test('ratchet rejects exchanging debt within a file or across files; pure removal passes', async t => {
  const { scanContentPairs, compareContentBaseline, auditContent } = await api();
  const old = [{ vi: 'Chọn' }, { vi: 'Mở' }];
  const dir = sandbox(t, old);
  const baseline = scanContentPairs(old, { file: 'content/a.json' });
  const policy = writePolicy(dir, baseline);
  const baselineBytes = fs.readFileSync(path.join(dir, 'tools/i18n_content_allow.json'), 'utf8');
  assert.equal(cli(dir, ['--ci']).status, 0);
  assert.deepEqual(cli(dir, ['--ci']).json, auditContent({ root: dir, ci: true }));
  const swapped = [{ vi: 'Chọn', en: 'Choose' }, { vi: 'Mở' }, { vi: 'Đóng' }];
  fs.writeFileSync(path.join(dir, 'content/a.json'), JSON.stringify(swapped));
  const diff = compareContentBaseline(scanContentPairs(swapped, { file: 'content/a.json' }), policy.baseline);
  assert.deepEqual([diff.new.length, diff.fixed.length, diff.outstanding.length], [1, 1, 1]);
  assert.equal(diff.perFile[0].current, diff.perFile[0].baseline);
  assert.equal(diff.ok, false);
  const exchange = cli(dir, ['--ci']);
  assert.equal(exchange.status, 1);
  assert.deepEqual(exchange.json.comparison, diff);
  fs.writeFileSync(path.join(dir, 'content/a.json'), JSON.stringify([{ vi: 'Chọn', en: 'Choose' }, { vi: 'Mở' }]));
  fs.writeFileSync(path.join(dir, 'content/b.json'), JSON.stringify({ vi: 'Đóng' }));
  const moved = cli(dir, ['--ci']);
  assert.equal(moved.status, 1);
  assert.deepEqual(moved.json.comparison.perFile.find(r => r.file === 'content/b.json'),
    { file: 'content/b.json', baseline: 0, current: 1, new: 1, fixed: 0, outstanding: 0, increased: true });
  fs.rmSync(path.join(dir, 'content/b.json'));
  const removal = cli(dir, ['--ci']);
  assert.equal(removal.status, 0);
  assert.deepEqual([removal.json.comparison.new.length, removal.json.comparison.fixed.length,
    removal.json.comparison.outstanding.length], [0, 1, 1]);
  assert.equal(fs.readFileSync(path.join(dir, 'tools/i18n_content_allow.json'), 'utf8'), baselineBytes,
    'CI must never capture or rewrite its baseline');
});

test('fingerprints include text and EN values, preserve multiplicity and ignore object key order', async () => {
  const { scanContentPairs, compareContentBaseline } = await api();
  const first = scanContentPairs({ vi: 'Chọn', en: { a: 1, b: 2 } }, { file: 'content/a.json' });
  const reordered = scanContentPairs({ vi: 'Chọn', en: { b: 2, a: 1 } }, { file: 'content/a.json' });
  assert.equal(compareContentBaseline(reordered, first).ok, true);
  assert.equal(compareContentBaseline([...first, ...first], first).ok, false);
  const changed = scanContentPairs({ vi: 'Đóng', en: { a: 1, b: 2 } }, { file: 'content/a.json' });
  assert.equal(compareContentBaseline(changed, first).new.length, 1);
  assert.equal(compareContentBaseline(changed, first).fixed.length, 1);
});

test('full CI reports debt from deleted files as fixed; scoped CI does not claim unrelated fixes', async t => {
  const { scanContentPairs } = await api();
  const dir = sandbox(t, { vi: 'Chọn' });
  const debt = [...scanContentPairs({ vi: 'Chọn' }, { file: 'content/a.json' }),
    ...scanContentPairs({ vi: 'Mở' }, { file: 'content/b.json' })];
  writePolicy(dir, debt);
  const scoped = cli(dir, ['--ci', '--files', 'content/a.json']);
  assert.equal(scoped.status, 0);
  assert.equal(scoped.json.comparison.fixed.length, 0);
  assert.equal(scoped.json.comparison.outstanding.length, 1);
  const full = cli(dir, ['--ci']);
  assert.equal(full.status, 0);
  assert.deepEqual(full.json.comparison.fixed.map(f => f.file), ['content/b.json']);
});

test('only reviewed exact authoring classes are excluded; names, food looks and future subdirectories stay covered', async t => {
  await api();
  const dir = sandbox(t, { vi: 'Hải Phòng' });
  const exclusions = JSON.parse(fs.readFileSync(path.join(root, 'tools/i18n_content_allow.json'), 'utf8')).exclusions;
  assert.deepEqual(exclusions.map(e => e.file).sort(),
    ['content/gfx/kits/*.json', 'content/gfx/veg/species.json', 'content/v2/look_kit.json']);
  assert.ok(exclusions.every(e => typeof e.reason === 'string' && e.reason.trim()));
  writePolicy(dir, [], exclusions);
  for (const file of ['content/v2/look_kit.json', 'content/gfx/kits/civic.json', 'content/gfx/veg/species.json',
    'content/gfx/kits/future/labels.json', 'content/gfx/veg/understory.json', 'content/v2/jobs_food_look.json']) {
    fs.mkdirSync(path.dirname(path.join(dir, file)), { recursive: true });
    fs.writeFileSync(path.join(dir, file), JSON.stringify({ vi: 'Chọn' }));
  }
  const result = cli(dir);
  assert.equal(result.status, 1);
  assert.deepEqual(result.json.findings.map(f => f.file), ['content/a.json', 'content/gfx/kits/future/labels.json',
    'content/gfx/veg/understory.json', 'content/v2/jobs_food_look.json']);
  assert.equal(result.json.inventory.length, 7);
  assert.equal(result.json.inventory.filter(r => r.excluded).length, 3);
  writePolicy(dir, [], [{ file: 'content/gfx/**', reason: 'Too broad' }]);
  assert.equal(cli(dir, ['--ci']).json.errors[0].name, 'ContentPolicyError');
});

test('baseline capture is explicit, complete, deterministic and separate from CI', async t => {
  await api();
  const dir = sandbox(t, [{ vi: 'Chọn' }]);
  assert.equal(cli(dir, ['--ci']).status, 1);
  assert.equal(cli(dir, ['--capture-baseline']).status, 0);
  const file = path.join(dir, 'tools/i18n_content_allow.json');
  const captured = fs.readFileSync(file, 'utf8');
  assert.equal(JSON.parse(captured).baseline.findings.length, 1);
  assert.equal(cli(dir, ['--ci']).status, 0);
  assert.equal(cli(dir).status, 1, 'strict mode still reports captured legacy debt');
  assert.equal(cli(dir, ['--capture-baseline']).status, 0);
  assert.equal(fs.readFileSync(file, 'utf8'), captured);
  assert.notEqual(cli(dir, ['--ci', '--capture-baseline']).status, 0);
  assert.notEqual(cli(dir, ['--capture-baseline', '--files', 'content/a.json']).status, 0);
  assert.equal(fs.readFileSync(file, 'utf8'), captured);
});

test('missing files, invalid policy, invalid arguments and corrupt baseline counts fail closed', async t => {
  await api();
  const dir = sandbox(t);
  const missing = cli(dir, ['--files', 'content/missing.json']);
  assert.equal(missing.status, 1);
  assert.equal(missing.json.errors[0].name, 'ContentFileError');
  for (const args of [['--files', '../outside.json'], ['--files', ''], ['--unknown'], ['--root']])
    assert.notEqual(cli(dir, args).status, 0);
  const policy = writePolicy(dir, []);
  policy.baseline.perFile.push({ file: 'content/a.json', count: 10 });
  fs.writeFileSync(path.join(dir, 'tools/i18n_content_allow.json'), JSON.stringify(policy));
  assert.equal(cli(dir, ['--ci']).json.errors[0].name, 'ContentPolicyError');
  fs.rmSync(path.join(dir, 'tools/i18n_content_allow.json'));
  assert.equal(cli(dir).status, 0, 'strict fixtures do not need a debt baseline');
  assert.equal(cli(dir, ['--ci']).json.errors[0].name, 'ContentPolicyError');
});

test('committed ratchet covers current debt and preserves the full per-file inventory', async () => {
  const { auditContent, compareContentBaseline } = await api();
  const source = fs.readFileSync(path.join(root, 'tools/i18n_content_allow.json'), 'utf8');
  assert.match(source, /"version"\s*:\s*1/);
  const policy = JSON.parse(source);
  const strict = auditContent({ root });
  const ci = auditContent({ root, ci: true });
  assert.deepEqual(strict.errors, []);
  assert.equal(strict.ok, strict.findings.length === 0, 'strict mode must expose all remaining debt');
  assert.deepEqual(compareContentBaseline(strict.findings, policy.baseline), ci.comparison);
  assert.equal(ci.ok, true);
  assert.deepEqual(ci.comparison.new, []);
  assert.equal(ci.comparison.outstanding.length, strict.findings.length);
  assert.equal(ci.inventory.length, ci.files);
  assert.equal(ci.scannedFiles + ci.excludedFiles, ci.files);
  assert.equal(ci.inventory.reduce((n, row) => n + row.count, 0), ci.findings.length);
  for (const file of ['content/v2/jobs_food_look.json', 'content/gfx/veg/understory.json'])
    assert.equal(ci.inventory.find(row => row.file === file).excluded, false, file + ' must stay covered');
});
