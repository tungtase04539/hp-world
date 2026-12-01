import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {generate} from '../../tools/v2/gen_so16.mjs';
import {compileRules, selectFiles, releaseText, checkContent} from '../../tools/build_pages.mjs';
import {checkReleaseAssetRefs} from '../../tools/release_asset_refs.mjs';
import {scanBrandText} from '../../tools/ci_brand_grep.mjs';
import {buildSoCatalog} from '../../js/shared/v2/so16/catalog.js';

const root = fileURLToPath(new URL('../../', import.meta.url));
const read = p => fs.readFileSync(path.join(root, p), 'utf8');
const json = p => JSON.parse(read(p));
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const cataloguePath = 'assets/v2/d2-icons.json';
const spritePath = 'assets/v2/d2-icons.svg';
const titlePath = 'content/v2/so16/titles.json';
const fixturePath = 'tests/v2/fixtures/nx46/original_source_paths.json';
const titleFixturePath = 'tests/v2/fixtures/nx46/original_titles.json';
const production = ['tools/v2/gen_so16.mjs', cataloguePath, titlePath];
const sources = json('tests/v2/fixtures/g16a_sources.json');
const packages = [
  ['D2', sources.d2Manifest.icons],
  ['D5', sources.d5Manifest.icons],
  ['ICN1', sources.icn1Manifest.icons],
];

function trackedFiles() {
  try {
    return execFileSync('git', ['ls-files', '-z'], {
      cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'],
      maxBuffer: 16 * 1024 * 1024,
    }).split('\0').filter(Boolean);
  } catch {
    const walk = dir => fs.readdirSync(path.join(root, dir), {withFileTypes: true})
      .filter(e => !['.git', 'node_modules'].includes(e.name))
      .flatMap(e => {
        const p = path.posix.join(dir, e.name);
        return e.isDirectory() ? walk(p) : e.isFile() ? [p] : [];
      });
    return walk('');
  }
}

function releaseHarness() {
  const publicManifest = json('tools/pages_manifest.json');
  const overlay = json('tools/v2/i1_internal_manifest.json');
  const rules = compileRules({...publicManifest, include: [...publicManifest.include, ...overlay.include]});
  const paths = new Set(selectFiles(trackedFiles(), rules).files);
  for (const p of [cataloguePath, titlePath, spritePath]) assert.ok(paths.has(p), `selected: ${p}`);
  const text = new Map(production.filter(p => paths.has(p)).map(p => [p, releaseText(p, read(p)).check]));
  assert.deepEqual([...text.keys()], [cataloguePath, titlePath]);
  return {rules, paths, text};
}

test('NX46 owned release text has no dangling catalogue asset references', t => {
  const {paths, text} = releaseHarness();
  const result = checkReleaseAssetRefs(text, paths);
  t.diagnostic(JSON.stringify({checked: result.checked, missingCount: result.missing.length, firstMissing: result.missing.slice(0, 3)}));
  assert.ok(result.checked.includes(spritePath), 'the shipped catalogue references its actual sprite');
  assert.equal(result.missing.length, 0, result.missing.slice(0, 3).join('\n'));
});

test('NX46 removing the real runtime sprite still fails the unchanged release checker', t => {
  const {paths, text} = releaseHarness();
  paths.delete(spritePath);
  const result = checkReleaseAssetRefs(text, paths);
  const runtimeMissing = result.missing.filter(message => message.startsWith(`${cataloguePath} → ${spritePath} `));
  assert.ok(runtimeMissing.length > 0, 'real owned text must fail when its sprite is absent');
  t.diagnostic(JSON.stringify({runtimeMissing: runtimeMissing.length, example: runtimeMissing[0]}));
});

test('NX46 shipped title passes content and brand gates with only the approved English edit', t => {
  const {rules, text} = releaseHarness();
  const results = [...text].map(([p, src]) => ({path: p, ...checkContent(p, src, rules)}));
  t.diagnostic(JSON.stringify(results));
  for (const result of results) assert.deepEqual(result.errors, [], result.path);
  assert.deepEqual(scanBrandText(titlePath, read(titlePath)).hits, []);
  const titles = json(titlePath);
  const expected = json(titleFixturePath);
  expected.rows.find(row => row.id === 'so_landmarks_8').title.en = 'Collector of City Sketches';
  assert.deepEqual(titles, expected, 'Vietnamese, bodies, IDs, row order and other English titles stay intact');
  for (const language of ['vi', 'en']) {
    assert.equal(new Set(titles.rows.map(row => row.title[language])).size, titles.rows.length, language);
  }
});

test('NX46 the original English title still triggers the provenance gate', t => {
  const {rules} = releaseHarness();
  const src = JSON.stringify({title: {en: 'Collector of Street Views'}});
  const result = checkContent(titlePath, src, rules);
  assert.equal(result.errors.length, 1);
  assert.match(result.errors[0], /còn chữ 'Street View'/);
  assert.deepEqual(scanBrandText(titlePath, src).hits, [], 'brand and provenance are distinct gates');
  t.diagnostic(JSON.stringify(result));
});

test('NX46 all 198 icons retain their semantics with resolvable source identities and hashes', () => {
  const manifest = json(cataloguePath);
  const archived = json(fixturePath);
  assert.equal(archived.format, 'nx46.original-source-paths/1');
  assert.deepEqual(packages.map(([pkg, rows]) => [pkg, rows.length]), [['D2', 161], ['D5', 24], ['ICN1', 13]]);
  assert.equal(manifest.icons.length, 198);
  assert.equal(new Set(manifest.icons.map(row => row.id)).size, 198);
  const inputRows = packages.flatMap(([pkg, rows]) => rows.map(row => [pkg, row]));
  assert.deepEqual(archived.icons, inputRows.map(([, row]) => ({
    id: row.id, symbol: row.symbol, sourceFile: row.file,
    ...(row.srcFile ? {sourceSrcFile: row.srcFile} : {}),
  })));
  for (const [index, [pkg, input]] of inputRows.entries()) {
    const {srcFile, file, ...semantics} = input;
    const row = manifest.icons[index];
    const sourceHashKey = pkg === 'D2' ? 'D2/assets/d2-icons.svg' : `${pkg}/${srcFile}`;
    assert.equal(row.sourceId, `${pkg}:${input.id}`, input.id);
    assert.equal(row.sourceHashKey, sourceHashKey, input.id);
    assert.ok(Object.hasOwn(manifest.ingestion.sourceHashes, sourceHashKey), input.id);
    assert.equal(manifest.ingestion.sourceHashes[sourceHashKey], sources.inputs[sourceHashKey], input.id);
    assert.deepEqual(row, {...semantics, file: `${spritePath}#${input.symbol}`, sourceId: `${pkg}:${input.id}`, sourceHashKey}, input.id);
    assert.deepEqual(Object.keys(row).slice(-2), ['sourceId', 'sourceHashKey']);
    assert.equal(Object.hasOwn(row, 'sourceFile'), false);
    assert.equal(Object.hasOwn(row, 'sourceSrcFile'), false);
    if (row.aliasOf) assert.equal(manifest.icons.find(other => other.id === row.aliasOf).symbol, row.symbol);
  }
  const sourceKeys = ['D2/icons.json', 'D2/assets/d2-icons.svg', 'D5/data/d2_icons_add.json',
    'ICN1/data/d2_icons_add.json', 'ICN1/data/so_art.json',
    ...Object.keys(sources.d5Vectors), ...Object.keys(sources.icn1Vectors)];
  const {icons, ...metadata} = manifest;
  const {icons: originalIcons, ...originalMetadata} = sources.d2Manifest;
  assert.deepEqual(metadata, {...originalMetadata, sprite: spritePath, files: `${spritePath}#d2-<id>`,
    counts: {job: 20, tier: 4, need: 8, event: 12, transit: 15, service: 10, object: 8, dish: 42,
      fish: 22, kite: 14, rare: 43, total: 198, drawn: 196},
    ingestion: {symbols: 196, ids: 198, sourceHashes: Object.fromEntries(sourceKeys.map(p => [p, sources.inputs[p]]))}});
});

test('NX46 portable ICN1-complete generation is deterministic and matches all 182 current outputs', t => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'nx46-sources-'));
  const write = (p, bytes) => {
    const target = path.join(tmp, p);
    fs.mkdirSync(path.dirname(target), {recursive: true});
    fs.writeFileSync(target, bytes);
  };
  try {
    for (const [p, src] of Object.entries(sources.rawJson)) {
      assert.equal(sha(src), sources.inputs[p], p);
      write(p, src);
    }
    for (const [p, hash] of Object.entries(sources.svgs)) {
      const bytes = fs.readFileSync(path.join(root, p.replace('assets/', 'assets/v2/d6/')));
      assert.equal(sha(bytes), hash, p);
      write(`D6/${p}`, bytes);
    }
    for (const [p, src] of Object.entries({...sources.d5Vectors, ...sources.icn1Vectors})) {
      assert.equal(sha(src), sources.inputs[p], p);
      write(p, src);
    }
    assert.equal(sha(sources.d2Sprite), sources.inputs['D2/assets/d2-icons.svg']);
    write('D2/assets/d2-icons.svg', sources.d2Sprite);
    const first = generate(tmp), second = generate(tmp);
    assert.equal(first.size, 182);
    assert.deepEqual([...first.keys()], [...second.keys()]);
    assert.equal(first.has(titlePath), false, 'authored titles stay outside the generator');
    for (const [p, bytes] of first) {
      assert.ok(bytes.equals(second.get(p)), `deterministic: ${p}`);
      assert.ok(bytes.equals(fs.readFileSync(path.join(root, p))), `current output: ${p}`);
    }
    const sprite = first.get(spritePath).toString();
    const symbols = [...sprite.matchAll(/<symbol\b[^>]*\bid="([^"]+)"/g)].map(match => match[1]);
    assert.equal(symbols.length, 196);
    assert.equal(new Set(symbols).size, 196);
    const manifest = JSON.parse(first.get(cataloguePath));
    for (const icon of manifest.icons) assert.ok(symbols.includes(icon.symbol), icon.id);
    assert.equal(Object.keys(sources.icn1Vectors).length, 13);
    assert.equal(sources.icn1Art.rows.length, 13);
    assert.equal(manifest.icons.filter(row => row.source === 'ICN1').length, 13);
    const generated = name => JSON.parse(first.get(`content/v2/so16/${name}.json`));
    const art = generated('art');
    assert.deepEqual(art.iconGaps, []);
    const catalog = buildSoCatalog({index: json('content/v2/so_index.json'), rows16: generated('rows'),
      overlay: generated('overlay'), missions: json('content/v2/so16/missions_src.json'),
      kites: json('content/v2/so16/kites_extra.json'),
      art: {...art, layout: generated('layout'), frames: generated('frames'), rewards: generated('rewards')}});
    assert.ok(catalog.rows, JSON.stringify(catalog));
    const kites = catalog.rows.filter(row => row.page === 'dieu' && row.kind === 'model');
    assert.equal(kites.length, 14);
    assert.deepEqual(kites.filter(row => row.legacy).map(row => [row.id, row.legacy]), [
      ['so.dieu.dk01', 'life2_kite_song'], ['so.dieu.dk02', 'life2_kite_phuong'], ['so.dieu.dk03', 'life2_kite_sao'],
      ['so.dieu.dk04', 'life2_kite_dk04'], ['so.dieu.dk05', 'life2_kite_dk05'], ['so.dieu.dk06', 'life2_kite_dk06'],
      ['so.dieu.dk07', 'life2_kite_dk07'], ['so.dieu.dk08', 'life2_kite_dk08'],
    ]);
    for (const p of ['js/shared/life2.js', 'content/v2/so/dieu.json']) assert.equal(art.provenance.repoAnchors[p], sha(read(p)), p);
    assert.equal(kites.filter(row => row.countsTowardProgress === false).length, 6);
    assert.deepEqual(kites.map(row => row.art.icon).sort(), manifest.icons.filter(row => row.group === 'kite').map(row => row.id).sort());
    const fish = catalog.rows.filter(row => row.page === 'ca');
    assert.equal(fish.length, 16);
    const usedFish = new Set(fish.map(row => row.art.icon));
    const reserved = manifest.icons.filter(row => row.group === 'fish' && !usedFish.has(row.id)).map(row => row.id);
    assert.deepEqual(reserved, ['fish-ca-vuoc', 'fish-ca-chinh', 'fish-ca-lang', 'fish-ca-thoi-loi', 'fish-ca-keo', 'fish-ca-he']);
    t.diagnostic(JSON.stringify({outputs: first.size, otherOutputs: first.size - 1, symbols: symbols.length,
      ids: manifest.icons.length, icn1: sources.icn1Art.rows.length, collectibleKites: kites.length, reservedSeaIcons: reserved}));
  } finally {
    fs.rmSync(tmp, {recursive: true, force: true});
  }
});

test('NX46 all owned changed text passes the unchanged brand scanner', t => {
  const files = [...production, 'tests/v2/nx46_so_release_metadata.test.mjs', fixturePath, titleFixturePath];
  if (fs.existsSync(path.join(root, 'docs/NX46_REPORT.md'))) files.push('docs/NX46_REPORT.md');
  const results = files.map(p => ({path: p, hits: scanBrandText(p, read(p)).hits}));
  t.diagnostic(JSON.stringify(results));
  for (const result of results) assert.deepEqual(result.hits, [], result.path);
});
