await import('../net/register.mjs');

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';

const {brandHits} = await import('../../tools/ci_brand_grep.mjs');
const {selectFiles, compileRules} = await import('../../tools/build_pages.mjs');
const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const D9 = 'docs/v2/design/D9';
const DATA = [
  'boats.json', 'coast.json', 'corridor.json', 'cross_sections.json',
  'dressing_rules.json', 'g6b_visual.json', 'golden_scenes.json', 'index.json',
  'items.json', 'kits_coastal.json', 'landmarks.json', 'materials_coast.json',
  'so_proposal.json', 'vegetation.json',
];
const SHEETS = [
  'ds_beach_profiles.svg', 'ds_boats.svg', 'ds_coast_khu2.svg',
  'ds_corridor_strip.svg', 'ds_items.svg', 'ds_landmarks.svg',
  'ds_map_overview.svg', 'ds_palette.svg', 'ds_xsections.svg',
];
const PAYLOAD = ['SPEC.md', ...DATA.map(file => `data/${file}`), ...SHEETS.map(file => `assets/${file}`)].sort();
const TREE = [...PAYLOAD, 'PROVENANCE.md', 'SHA256SUMS', 'OWNER_ANSWERS_1311.md'].sort();
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');

function read(file) {
  try { return fs.readFileSync(path.join(ROOT, file)); }
  catch (error) { if (error.code === 'ENOENT') return null; throw error; }
}
const readText = file => read(file)?.toString('utf8') ?? null;
const readJson = file => {
  const text = readText(file);
  return text === null ? null : JSON.parse(text);
};
function tree(dir = D9) {
  let entries;
  try { entries = fs.readdirSync(path.join(ROOT, dir), {withFileTypes: true}); }
  catch (error) { if (error.code === 'ENOENT') return []; throw error; }
  return entries.flatMap(entry => {
    const file = `${dir}/${entry.name}`;
    if (entry.isDirectory()) {
      assert.ok([`${D9}/assets`, `${D9}/data`].includes(file), `${file}: unexpected directory`);
      return tree(file);
    }
    assert.ok(entry.isFile(), `${file}: only regular files may be ingested`);
    return [file.slice(D9.length + 1)];
  }).sort();
}

test('D9I corridor cut point is ingested', () => {
  const c = readJson('docs/v2/design/D9/data/corridor.json');
  assert.deepEqual(c?.ringEdge?.pos ?? null, [4780, 8792], 'D9I corridor ringEdge missing');
});

test('D9I source manifest pins all 24 byte-identical files', () => {
  const manifest = read(`${D9}/SHA256SUMS`);
  assert.ok(manifest, 'D9I SHA256SUMS missing');
  assert.equal(sha256(manifest), 'b59fdb4255d26ea9ef8439572a38e1ea7e75534a825bd8d3d809a98e72bebba4');
  const rows = manifest.toString('utf8').trimEnd().split('\n').map(line => {
    const match = /^([0-9a-f]{64})  (\S+)$/.exec(line);
    assert.ok(match, `D9I invalid checksum row: ${line}`);
    return {hash: match[1], file: match[2]};
  });
  assert.deepEqual(rows.map(row => row.file).sort(), PAYLOAD);
  for (const {hash, file} of rows) {
    const bytes = read(`${D9}/${file}`);
    assert.ok(bytes, `D9I source file missing: ${file}`);
    assert.equal(sha256(bytes), hash, `D9I source bytes changed: ${file}`);
  }
});

test('D9I tree contains only the 24 sources, provenance and checksums', () => {
  assert.deepEqual(tree(), TREE, 'D9I exact ingestion tree');
  const directories = fs.readdirSync(path.join(ROOT, D9), {withFileTypes: true})
    .filter(entry => entry.isDirectory()).map(entry => entry.name).sort();
  assert.deepEqual(directories, ['assets', 'data']);
});

test('D9I owner capture paths are excluded while source references remain intact', () => {
  const files = tree();
  assert.equal(files.length, 27, 'D9I ingestion missing');
  assert.deepEqual(files.filter(file => /^sv_coords_doson\./i.test(path.posix.basename(file))), []);
  assert.ok(Object.hasOwn(readJson(`${D9}/data/index.json`).files, 'sv_coords_doson.js'));
  assert.match(readText(`${D9}/SPEC.md`), /data\/sv_coords_doson\.js/);
});

test('D9I all 14 data files parse and preserve their package identity', () => {
  const files = tree().filter(file => file.startsWith('data/'));
  assert.deepEqual(files, DATA.map(file => `data/${file}`).sort());
  for (const file of files) {
    const data = readJson(`${D9}/${file}`);
    assert.ok(data && typeof data === 'object' && !Array.isArray(data), file);
    if (Object.hasOwn(data, 'package')) assert.equal(data.package, 'D9', file);
  }
});

test('D9I corridor sections span 0 to 11041 with normalized family mixes', () => {
  const c = readJson(`${D9}/data/corridor.json`);
  assert.equal(c?.lengthM ?? null, 11041, 'D9I corridor length missing');
  assert.equal(c.sections.length, 6);
  let end = 0;
  for (const section of c.sections) {
    assert.equal(section.from, end, `${section.id}: contiguous chainage`);
    assert.ok(Number.isFinite(section.to) && section.to > section.from, section.id);
    const weights = Object.values(section.familyMix);
    assert.ok(weights.length > 0 && weights.every(value => Number.isFinite(value) && value >= 0 && value <= 1), section.id);
    assert.ok(Math.abs(weights.reduce((sum, value) => sum + value, 0) - 1) <= 1e-6, `${section.id}: familyMix sum`);
    end = section.to;
  }
  assert.equal(end, c.lengthM);
});

test('D9I path50 has increasing chainage from the ring cut to the corridor end', () => {
  const c = readJson(`${D9}/data/corridor.json`);
  assert.ok(c?.path50, 'D9I path50 missing');
  assert.equal(c.path50.length, 222);
  assert.deepEqual(c.path50[0], [4780, 8792, 0]);
  let previous = -1;
  for (const row of c.path50) {
    assert.equal(row.length, 3);
    assert.ok(row.every(Number.isFinite), 'D9I finite x/z/chainage');
    assert.ok(row[2] > previous, 'D9I strictly increasing path50 chainage');
    previous = row[2];
  }
  assert.equal(previous, c.lengthM);
  assert.deepEqual(c.path50.at(-1).slice(0, 2), [11676, 16437]);
  assert.deepEqual(c.end.pos, [11676, 16437]);
  assert.equal(c.kmPosts.length, 10);
});

test('D9I corridor dressing caps retain every TIER value', () => {
  const caps = readJson(`${D9}/data/dressing_rules.json`)?.caps;
  assert.ok(caps, 'D9I dressing caps missing');
  assert.deepEqual(Object.fromEntries(Object.entries(caps).map(([tier, cap]) => [tier, cap.corridorItemsPerCell])),
    {T3: 220, T2: 180, T2M: 90, T1: 50, T0: 20});
});

test('D9I review SVGs contain no text, scripts, images or remote hrefs', () => {
  const files = tree().filter(file => file.startsWith('assets/'));
  assert.deepEqual(files, SHEETS.map(file => `assets/${file}`).sort());
  for (const file of files) {
    const text = readText(`${D9}/${file}`);
    assert.match(text, /<svg\b/i, file);
    assert.doesNotMatch(text, /<(?:text|tspan|script|image)|href\s*=\s*["']\s*http/i, file);
  }
});

test('D9I every ingested text file passes the repository brand gate', () => {
  const files = tree();
  assert.deepEqual(files, TREE, 'D9I brand scan requires the complete tree');
  for (const file of files) {
    const bytes = read(`${D9}/${file}`);
    assert.ok(!bytes.includes(13), `${file}: source remains LF-only`);
    assert.deepEqual(brandHits(bytes.toString('utf8')), [], `D9I brand finding: ${file}`);
  }
});

test('D9I provenance records source, geometry rights, exclusions and no edits', () => {
  const text = readText(`${D9}/PROVENANCE.md`);
  assert.ok(text, 'D9I provenance missing');
  assert.ok(text.trimEnd().split('\n').length <= 8);
  for (const pattern of [
    /Source: Claude Design D9, 2026-11-05, self-made\./,
    /© OpenStreetMap contributors \(ODbL\)/,
    /1 spec \/ 14 data \/ 9 sheets/,
    /SHA256SUMS sha256: b59fdb4255d26ea9ef8439572a38e1ea7e75534a825bd8d3d809a98e72bebba4/,
    /sv_coords_doson\.\*.*owner-only capture list.*SPEC §12b\.4/,
    /img\/\*\*.*_check\/.*src\//,
    /no visual or data edits by D9I/,
  ]) assert.match(text, pattern);
});

test('D9I docs add no files to the Pages payload', () => {
  assert.deepEqual(tree(), TREE, 'D9I payload exclusion requires the ingested files');
  const candidates = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard', '-z'],
    {cwd: ROOT, encoding: 'utf8', timeout: 30_000, maxBuffer: 32 * 1024 * 1024}).split('\0').filter(Boolean);
  for (const file of TREE) assert.ok(candidates.includes(`${D9}/${file}`), `${file}: tracked or new path`);
  const rules = compileRules(readJson('tools/pages_manifest.json'));
  const selected = selectFiles(candidates, rules);
  assert.deepEqual(selected.files.filter(file => file.startsWith(`${D9}/`)), []);
  assert.deepEqual(selected.refused.filter(entry => entry.path.startsWith(`${D9}/`)), []);
  assert.deepEqual(selected.files, selectFiles(candidates.filter(file => !file.startsWith(`${D9}/`)), rules).files);
});
