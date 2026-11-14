import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { run, workspace, readJson, writeJson, fill, nqPack } from './helpers.mjs';
import { validate, validateSite, textChunks } from '../../tools/schoolpack/validate.mjs';
import { main as scaffoldMain } from '../../tools/schoolpack/scaffold.mjs';
import { main as validateMain } from '../../tools/schoolpack/validate.mjs';

const createArgs = ['--id', 'thpt_mau', '--short', 'mu', '--level', 'THPT', '--name', 'Trường mẫu'];

// Exercise the CLI entry functions in one process so the moderator can reuse
// unchanged draft text. The usage tests below also check real process exits.
function invoke(tool, args, root) {
  const output = [], previous = { log: console.log, error: console.error };
  console.log = console.error = (...parts) => output.push(parts.join(' '));
  try { return { status: (tool === 'scaffold' ? scaffoldMain : validateMain)([...args, '--root', root]), output: output.join('\n') }; }
  finally { console.log = previous.log; console.error = previous.error; }
}

test('scaffold, draft validation, TODO refusal, fill, registration and duplicate-short refusal', () => {
  const root = workspace(), dir = path.join(root, 'content/schoolpacks/thpt_mau');
  let r = invoke('scaffold', createArgs, root);
  assert.equal(r.status, 0, r.output);
  const pack = readJson(path.join(dir, 'pack.json'));
  assert.equal(pack.id, 'thpt_mau'); assert.equal(pack.short, 'mu'); assert.equal(pack.gradeSpan, 3);
  assert.equal(pack.map.lmKey, null); assert.equal(pack.logo, null);
  assert.equal(pack.uniforms[0].assets.male, 'mu_hs_male');
  assert.deepEqual(readJson(path.join(root, 'content/schoolpacks/index.json')).packs.map(p => p.id), ['thpt_ngo_quyen']);
  const original = fs.readFileSync(path.join(dir, 'pack.json'), 'utf8');
  r = invoke('scaffold', createArgs, root);
  assert.equal(r.status, 1, r.output); assert.match(r.output, /exists/);
  assert.equal(fs.readFileSync(path.join(dir, 'pack.json'), 'utf8'), original);
  r = invoke('validate', ['thpt_mau'], root);
  assert.equal(r.status, 0, r.output); assert.match(r.output, /unregistered warn/);
  const indexFile = path.join(root, 'content/schoolpacks/index.json');
  const oldIndex = fs.readFileSync(indexFile, 'utf8');
  r = invoke('scaffold', ['--id', 'thpt_mau', '--register'], root);
  assert.equal(r.status, 1, r.output); assert.match(r.output, /todo_left/);
  assert.equal(fs.readFileSync(indexFile, 'utf8'), oldIndex);
  fill(dir);
  r = invoke('scaffold', ['--id', 'thpt_mau', '--register'], root);
  assert.equal(r.status, 0, r.output);
  const rawIndex = fs.readFileSync(indexFile, 'utf8'), index = JSON.parse(rawIndex);
  assert.equal(index.packs.length, 2);
  assert.deepEqual(index.packs.map(p => p.id), ['thpt_mau', 'thpt_ngo_quyen']);
  assert.equal(rawIndex, JSON.stringify(index, null, 2) + '\n');
  r = invoke('validate', ['--all'], root);
  assert.equal(r.status, 0, r.output); assert.doesNotMatch(r.output, /unregistered/);
  r = invoke('scaffold', ['--id', 'thcs_khac', '--short', 'mu', '--level', 'THCS', '--name', 'Trường khác'], root);
  assert.equal(r.status, 1, r.output); assert.match(r.output, /dup_short/);
  assert.equal(fs.existsSync(path.join(root, 'content/schoolpacks/thcs_khac')), false);
  assert.equal(fs.readFileSync(indexFile, 'utf8'), rawIndex);
});

test('THCS, landmark, JSON-safe name substitution, force and create-with-register refusal', () => {
  const root = workspace();
  const args = ['--id', 'thcs_mau', '--short', 'ma', '--level', 'THCS', '--name', 'Trường "Mẫu"', '--lm', 'lm_mau'];
  let r = invoke('scaffold', [...args, '--register'], root);
  assert.equal(r.status, 1, r.output); assert.match(r.output, /todo_left/);
  const file = path.join(root, 'content/schoolpacks/thcs_mau/pack.json'), pack = readJson(file);
  assert.equal(pack.gradeSpan, 4); assert.equal(pack.map.lmKey, 'lm_mau');
  assert.ok(pack.names.full.vi.includes('Trường "Mẫu"'));
  pack.founded = 1900; writeJson(file, pack);
  r = invoke('scaffold', [...args, '--force'], root);
  assert.equal(r.status, 0, r.output); assert.equal(readJson(file).founded, 2000);
});

test('CLI usage errors are 2 and cannot traverse outside the pack directory', () => {
  const root = workspace();
  for (const args of [[], ['--id', '../escape'], ['--id', 'abc', '--short'], ['--unknown']]) {
    const r = run('scaffold', args, root); assert.equal(r.status, 2, r.output);
  }
  for (const args of [['--bad'], ['--all', 'thpt_mau'], ['../escape'], ['--refs']]) {
    const r = run('validate', args, root); assert.equal(r.status, 2, r.output);
  }
});

test('validator checks owned files, author text, provenance, NFC, teachers and all-pack uniqueness', () => {
  const root = workspace();
  assert.equal(invoke('scaffold', createArgs, root).status, 0);
  const dir = path.join(root, 'content/schoolpacks/thpt_mau'), file = path.join(dir, 'pack.json');
  const clean = readJson(file);
  function expect(code, mutate, restore = () => {}) {
    const pack = structuredClone(clean); mutate(pack); writeJson(file, pack);
    const result = validate({ root, id: 'thpt_mau' });
    assert.ok(result.issues.some(e => !e.warning && e.code === code), JSON.stringify(result));
    restore(); writeJson(file, clean);
  }
  expect('missing_file', p => { p.content.texts = 'content/schoolpacks/thpt_mau/missing.json'; });
  expect('moderator_profanity', p => { p.names.full.vi = 'dcm'; });
  expect('moderator_profanity', p => { p.legacy = nqPack().legacy; p.legacy.notes = 'dcm'; });
  expect('not_nfc', p => { p.names.full.vi = String.fromCodePoint(0x65, 0x301); });
  expect('teacher_not_fictional', p => { p.teachers.fictional = false; });
  expect('grade_span', p => { p.gradeSpan = 4; });
  expect('string', p => { p.sources.photos = [{ licence: 'CC0' }]; });
  expect('founded', p => { p.founded = 1900; });
  expect('dup_short', p => { p.short = 'nq'; });
  const teachersFile = path.join(dir, 'teachers.json'), teachers = readJson(teachersFile);
  expect('teacher_not_fictional', () => { const bad = structuredClone(teachers); bad.teachers[0].fictional = false; writeJson(teachersFile, bad); }, () => writeJson(teachersFile, teachers));
  for (const [name, value, code] of [['history.json', false, 'founded'], ['teachers.json', false, 'teacher_not_fictional'], ['site.json', false, 'site_poly'], ['rooms/lop_hoc.json', null, 'room_contract']]) {
    const table = path.join(dir, name), before = fs.readFileSync(table);
    try {
      writeJson(table, value);
      assert.ok(validate({ root, id: 'thpt_mau' }).issues.some(e => !e.warning && e.code === code), name);
    } finally { fs.writeFileSync(table, before); }
  }
  const md = path.join(dir, 'extra.md'); fs.writeFileSync(md, String.fromCodePoint(0x65, 0x301));
  assert.ok(validate({ root, id: 'thpt_mau' }).issues.some(e => e.file.endsWith('extra.md') && e.code === 'not_nfc'));
  fs.rmSync(md);
  const svg = path.join(dir, 'bad.svg'); fs.writeFileSync(svg, '<svg><text>bad</text></svg>');
  assert.ok(validate({ root, id: 'thpt_mau' }).issues.some(e => e.code === 'svg_text'));
  fs.rmSync(svg);
  const hidden = path.join(root, 'content/schoolpacks/_draft'); fs.mkdirSync(hidden);
  writeJson(path.join(hidden, 'pack.json'), { arbitrary: 'TODO dcm' });
  assert.equal(validate({ root, id: 'thpt_mau' }).ok, true);
  fs.writeFileSync(path.join(hidden, 'pack.json'), '{');
  assert.ok(validate({ root, id: 'thpt_mau' }).issues.some(e => e.file.includes('_draft') && e.code === 'json'));
});

test('site orientation, simple polygon and 0.5 metre containment tolerance', () => {
  const base = { poly: [[-10, -10], [-10, 10], [10, 10], [10, -10]], gate: { x: 10.49, z: 0 }, flagpole: { x: 0, z: 0 }, yard: { corners: [{ x: -5, z: -5 }, { x: -5, z: 5 }, { x: 5, z: 5 }, { x: 5, z: -5 }] } };
  assert.deepEqual(validateSite(base), []);
  const closed = structuredClone(base); closed.poly.push(closed.poly[0]); assert.deepEqual(validateSite(closed), []);
  const reversed = structuredClone(base); reversed.poly.reverse(); assert.ok(validateSite(reversed).some(e => e.code === 'site_orientation'));
  const outside = structuredClone(base); outside.gate.x = 10.51; assert.ok(validateSite(outside).some(e => e.code === 'site_outside'));
  const bow = structuredClone(base); bow.poly = [[-10, -10], [10, 10], [-10, 10], [10, -10]];
  assert.ok(validateSite(bow).some(e => e.code === 'site_simple'));
  assert.deepEqual(validateSite({ poly: [[0, 0]] }), [{ path: '/poly', code: 'site_poly' }]);
});

test('moderator chunks respect code points and retain long tokens', () => {
  const text = 'word '.repeat(40).trim(), chunks = textChunks(text);
  assert.equal(chunks.join(' '), text); assert.ok(chunks.every(s => [...s].length <= 140));
  const long = String.fromCodePoint(0x1f33f).repeat(300), parts = textChunks(long);
  assert.equal(parts.join(''), long); assert.deepEqual(parts.map(s => [...s].length), [140, 140, 20]);
});
