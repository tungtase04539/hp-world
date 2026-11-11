import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {V2_ICON_CLOSURE_VERSION, auditV2IconClosure, checkV2IconReference} from '../../tools/qa/v2_icon_closure.mjs';

const repo = fileURLToPath(new URL('../../', import.meta.url));
const fixtures = fileURLToPath(new URL('./fixtures/nx163/', import.meta.url));
const hash = data => createHash('sha256').update(data).digest('hex');
const temporary = t => {
  const root = fs.mkdtempSync(path.join(process.env.NX163_TMPDIR || os.tmpdir(), 'nx163-'));
  t.after(() => fs.rmSync(root, {recursive: true, force: true}));
  return root;
};
const put = (root, name, body) => {
  const file = path.join(root, name);
  fs.mkdirSync(path.dirname(file), {recursive: true});
  fs.writeFileSync(file, body);
};
const good = '<svg xmlns="http://www.w3.org/2000/svg"><symbol id="d1-valid"><path d="M1 2h3"/></symbol></svg>';
const context = root => ({root, expectedFile: 'sprite.svg', expectedSymbol: 'd1-valid'});
const rejects = (result, code) => {
  assert.equal(result.ok, false, JSON.stringify(result));
  assert.equal(result.status, 'GAP');
  assert.ok(result.issues.some(issue => issue.code === code), JSON.stringify(result.issues));
};

function trySymlink(target, link) {
  try { fs.symlinkSync(target, link); return true; } catch (error) { if (error.code === 'EPERM') return false; throw error; }
}

test('NX163: import is inert and a local symbol retains byte identity', t => {
  assert.equal(V2_ICON_CLOSURE_VERSION, 'v2-icon-closure/1');
  const root = temporary(t); put(root, 'sprite.svg', good);
  const result = checkV2IconReference('sprite.svg#d1-valid', context(root));
  assert.equal(result.ok, true, JSON.stringify(result));
  assert.equal(result.resolved.sha256, hash(good));
  assert.equal(result.resolved.bytes, Buffer.byteLength(good));
  assert.equal(result.resolved.symbol.id, 'd1-valid');
  assert.match(result.resolved.symbol.sha256, /^[a-f0-9]{64}$/);
  const versioned = checkV2IconReference('sprite.svg?v=2#d1-valid', context(root));
  assert.equal(versioned.ok, true, JSON.stringify(versioned));
  assert.equal(versioned.resolved.sha256, result.resolved.sha256);
  put(root, 'label.svg', good.replace('<svg ', '<svg aria-label="Chỉ số &gt; 1 > 0" '));
  assert.equal(checkV2IconReference('label.svg#d1-valid', {root}).ok, true, 'accessible attributes permit Vietnamese and quoted comparison signs');
  const guard = path.join(fixtures, 'deny_browser.mjs');
  const run = spawnSync(process.execPath, ['--import', pathToFileURL(guard).href, '--input-type=module', '-e', `await import(${JSON.stringify(pathToFileURL(path.join(repo, 'tools/qa/v2_icon_closure.mjs')).href)})`], {encoding: 'utf8', timeout: 15000});
  assert.equal(run.status, 0, run.stderr);
  assert.equal(run.stdout, '');
});

test('NX163: missing files, absent and duplicate symbols, and wrong sprites fail', t => {
  const root = temporary(t); put(root, 'sprite.svg', good); put(root, 'other.svg', good);
  rejects(checkV2IconReference('absent.svg#d1-valid', {root}), 'MISSING_FILE');
  rejects(checkV2IconReference('sprite.svg#absent', {root}), 'MISSING_SYMBOL');
  rejects(checkV2IconReference('other.svg#d1-valid', context(root)), 'WRONG_SPRITE');
  put(root, 'sprite.svg', good.replace('</svg>', '<symbol id="d1-valid"/></svg>'));
  rejects(checkV2IconReference('sprite.svg#d1-valid', context(root)), 'DUPLICATE_ID');
  put(root, 'sprite.svg', good.replace('symbol', 'g').replace('</symbol>', '</g>'));
  rejects(checkV2IconReference('sprite.svg#d1-valid', context(root)), 'NOT_A_SYMBOL');
});

test('NX163: authored URLs and encoded traversal never escape the explicit root', t => {
  const root = temporary(t); put(root, 'sprite.svg', good);
  const cases = ['https://invalid.example/sprite.svg#d1-valid', '//invalid.example/a.svg', 'data:image/svg+xml,<svg/>', 'javascript:alert(1)', '../sprite.svg', '%2e%2e/sprite.svg', '%252e%252e%252fsprite.svg', 'a/../sprite.svg', 'a%5c..%5csprite.svg', '%68%74%74%70%73%3a//invalid.example/a.svg', 'file:///sprite.svg', 'sprite.svg%00', 'sprite.svg?redirect=../other.svg'];
  for (const reference of cases) {
    const result = checkV2IconReference(reference, {root});
    assert.equal(result.ok, false, reference); assert.ok(result.issues.length, reference);
  }
  if (!trySymlink(path.join(root, 'sprite.svg'), path.join(root, 'link.svg'))) return t.skip('symlink privilege unavailable (EPERM on win32)');
  rejects(checkV2IconReference('link.svg#d1-valid', {root}), 'SYMLINK_PATH');
  fs.mkdirSync(path.join(root, 'directory'));
  trySymlink(path.join(root, 'directory'), path.join(root, 'linked-directory'));
  rejects(checkV2IconReference('linked-directory/a.svg', {root}), 'SYMLINK_PATH');
});

test('NX163: nested SVG links, CSS references, cycles and executable markup are checked', t => {
  const root = temporary(t); put(root, 'sprite.svg', good);
  const wrap = body => `<svg xmlns="http://www.w3.org/2000/svg">${body}</svg>`;
  const cases = [
    ['<use href="https://invalid.example/a.svg#x"/>', 'UNSAFE_URL'],
    ['<use xlink:href="&#x2e;&#x2e;/a.svg#x"/>', 'TRAVERSAL'],
    ['<path fill="url(//invalid.example/a.svg#x)"/>', 'UNSAFE_URL'],
    ['<style>@import "https://invalid.example/style.css";</style>', 'UNSAFE_SVG_STYLE'],
    ['<path style="fill:u\\72l(https://invalid.example/a.svg#x)"/>', 'UNSAFE_SVG_STYLE'],
    ['<script>alert(1)</script>', 'UNSAFE_SVG_ELEMENT'],
    ['<foreignObject><div/></foreignObject>', 'UNSAFE_SVG_ELEMENT'],
    ['<path onclick="alert(1)"/>', 'UNSAFE_SVG_ATTRIBUTE'],
    ['<path aria-label="bare & value"/>', 'UNSAFE_XML_ENTITY'],
    ['<use href="missing.svg#x"/>', 'MISSING_FILE'],
    ['<symbol id="loop"><use href="#loop"/></symbol><use href="#loop"/>', 'SVG_REFERENCE_CYCLE'],
  ];
  for (const [body, code] of cases) {
    put(root, 'nested.svg', wrap(body)); rejects(checkV2IconReference('nested.svg', {root}), code);
  }
  put(root, 'nested.svg', wrap('<use href="sprite.svg#d1-valid"/>'));
  const result = checkV2IconReference('nested.svg', {root});
  assert.equal(result.ok, true, JSON.stringify(result)); assert.equal(result.dependencies.length, 1);
  put(root, 'nested.svg', wrap('<symbol id="a"><path fill="url(#paint)"/></symbol><linearGradient id="paint"><stop offset="1"/></linearGradient><use href="#a"/>'));
  assert.equal(checkV2IconReference('nested.svg', {root}).ok, true);
  put(root, 'nested.svg', '<?xml-stylesheet type="text/css" href="https://invalid.example/a.css"?>' + wrap('<path/>'));
  rejects(checkV2IconReference('nested.svg', {root}), 'UNSAFE_XML_DECLARATION');
  for (let index = 0; index < 6; index++) put(root, `chain-${index}.svg`, wrap(`<symbol id="item">${index === 5 ? '<path d="M1 2h3"/>' : `<use href="chain-${index + 1}.svg#item"/>`}</symbol>`));
  rejects(checkV2IconReference('chain-0.svg#item', {root, maxDepth: 2}), 'SVG_REFERENCE_LIMIT');
});

test('NX163: SVG words need review, Vietnamese fails, digit labels and accessible labels pass', t => {
  const root = temporary(t);
  const wrap = body => `<svg xmlns="http://www.w3.org/2000/svg" aria-label="Chỉ số">${body}</svg>`;
  for (const body of ['<text>Chỉ số</text>', '<text><tspan>Quà</tspan></text>', '<textPath>Qua&#x0300;</textPath>', '<text><![CDATA[Đồ]]></text>']) {
    put(root, 'text.svg', wrap(body)); rejects(checkV2IconReference('text.svg', {root}), 'VIETNAMESE_SVG_TEXT');
  }
  put(root, 'text.svg', wrap('<text>Review</text>'));
  const review = checkV2IconReference('text.svg', {root});
  assert.equal(review.ok, true); assert.equal(review.reviews[0].code, 'ASCII_SVG_TEXT_REVIEW');
  put(root, 'text.svg', wrap(Array.from({length: 12}, (_, i) => `<text>${i + 1}</text>`).join('')));
  const digits = checkV2IconReference('text.svg', {root});
  assert.equal(digits.ok, true); assert.deepEqual(digits.reviews, []);
});

test('NX163: invalid requested keys fail before kit and world fallbacks', t => {
  const root = temporary(t);
  put(root, 'assets/v2/D1/icons.svg', '<svg><symbol id="d1-app-viec-lam"/></svg>');
  put(root, 'assets/v2/d2-icons.svg', '<svg><symbol id="d2-tr-lich-gio"/></svg>');
  const kit = checkV2IconReference({route: 'kit', key: 'd1-missing', href: 'assets/v2/D1/icons.svg#d1-app-viec-lam'}, {root, d1Glyphs: ['d1-app-viec-lam']});
  rejects(kit, 'INVALID_KIT_KEY'); assert.equal(kit.fallbackRejected, 'd1-app-viec-lam');
  for (const key of [null, 42, {}, []]) {
    rejects(checkV2IconReference({route: 'kit', key}, {root, d1Glyphs: ['d1-app-viec-lam']}), 'INVALID_KIT_KEY');
    rejects(checkV2IconReference({route: 'ui3', key}, {root, iconNames: ['gift'], aliases: {}}), 'INVALID_KIT_KEY');
  }
  const world = checkV2IconReference({route: 'world', key: 'missing', href: 'assets/v2/d2-icons.svg#d2-tr-lich-gio'}, {root, d2Icons: [{id: 'tr-lich-gio', symbol: 'd2-tr-lich-gio'}]});
  rejects(world, 'INVALID_WORLD_KEY'); assert.equal(world.fallbackRejected, 'tr-lich-gio');
  const data = checkV2IconReference('data:image/svg+xml,<svg/>', {root, derivedFromLocalSymbol: true});
  rejects(data, 'UNSAFE_URL');
});

test('NX163: static dispatch inventory uses real source counts and preserves consumer gaps', async t => {
  const root = temporary(t);
  const result = await auditV2IconClosure({source: repo, out: path.join(root, 'out')});
  const d2 = JSON.parse(fs.readFileSync(path.join(repo, 'assets/v2/d2-icons.json')));
  const gifts = JSON.parse(fs.readFileSync(path.join(repo, 'content/v2/gifts.json')));
  assert.equal(result.schema, V2_ICON_CLOSURE_VERSION);
  assert.equal(result.counts.d2Rows, d2.icons.length);
  assert.equal(result.counts.d2Symbols, new Set(d2.icons.map(row => row.symbol)).size);
  assert.equal(result.counts.gifts, gifts.items.length);
  assert.equal(result.artifact.status, 'UNMEASURED'); assert.equal(result.artifact.errors, null);
  assert.equal(result.browser.status, 'UNMEASURED'); assert.equal(result.browser.launches, null);
  assert.equal(result.browser.pageErrors, null);
  const shared = result.sharedSymbols.map(row => row.keys.slice().sort().join('+'));
  assert.ok(shared.includes('job-sua-xe+svc-sua-xe'));
  assert.ok(shared.includes('need-nghi+obj-ghe-da'));
  assert.ok(result.gaps.some(row => row.code === 'NEEDS_ICON_NOT_INSTALLED'));
  assert.ok(result.gaps.some(row => row.code === 'GIFT_ACTION_UNAVAILABLE'));
  assert.ok(result.inventory.some(row => row.subsystem === 'so' && row.requestedKey.startsWith('so.rare.')));
  assert.ok(result.inventory.some(row => row.classification === 'CSS_BORDER_IMAGE'));
  assert.ok(result.inventory.some(row => row.classification === 'HTML_TEXT_REWARD'));
  assert.ok(result.inventory.filter(row => row.check?.resolved).every(row => row.producer.sha256 && row.consumer.line > 0 && row.check.resolved.sha256));
  const jsonSources = new Map();
  for (const row of result.inventory) for (const producer of [row.producer, ...(row.composedFrom ?? [])]) {
    if (!producer.path.endsWith('.json') || !producer.pointer) continue;
    if (!jsonSources.has(producer.path)) jsonSources.set(producer.path, JSON.parse(fs.readFileSync(path.join(repo, producer.path))));
    const value = producer.pointer.slice(1).split('/').reduce((current, key) => current?.[key.replace(/~1/g, '/').replace(/~0/g, '~')], jsonSources.get(producer.path));
    assert.notEqual(value, undefined, producer.path + '#' + producer.pointer);
  }
  assert.equal(fs.existsSync(path.join(root, 'out/closure.json')), true);
});

test('NX163: supplied internal artifact is inspected independently, including missing includes', async t => {
  const root = temporary(t), source = path.join(root, 'source'), artifact = path.join(root, 'artifact');
  fs.cpSync(path.join(fixtures, 'source'), source, {recursive: true});
  fs.cpSync(source, artifact, {recursive: true});
  put(root, 'artifact.build.json', JSON.stringify({internalOnly: true, files: []}));
  const first = await auditV2IconClosure({source, artifact, out: path.join(root, 'first')});
  assert.equal(first.artifact.status, 'PASS', JSON.stringify(first.artifact.gaps));
  assert.match(first.artifact.treeSha256, /^[a-f0-9]{64}$/);
  assert.ok(first.artifact.receipt.some(row => row.file === 'BUILD_RECEIPT.json' && row.sha256));
  assert.ok(first.artifact.receipt.some(row => row.scope === 'ADJACENT_BUILD_RECEIPT' && row.sha256));
  assert.equal(first.artifact.receiptStatus, 'MEASURED');
  const before = hash(fs.readFileSync(path.join(artifact, 'assets/v2/D1/icons.svg')));
  fs.rmSync(path.join(artifact, 'assets/v2/D1/icons.svg'));
  const second = await auditV2IconClosure({source, artifact, out: path.join(root, 'second')});
  assert.equal(second.artifact.status, 'FAIL');
  assert.ok(second.artifact.gaps.some(row => row.code === 'MISSING_FILE' || row.code === 'MISSING_INTERNAL_ASSET'));
  assert.equal(hash(fs.readFileSync(path.join(source, 'assets/v2/D1/icons.svg'))), before);
  assert.equal(fs.existsSync(path.join(artifact, 'closure.json')), false);
});

test('NX163: CLI distinguishes detected gaps from tool failure without a browser', t => {
  const root = temporary(t), source = path.join(root, 'source');
  fs.cpSync(path.join(fixtures, 'source'), source, {recursive: true});
  put(source, 'assets/v2/D1/icons.svg', '<svg><symbol id="deleted"/></svg>');
  const cli = path.join(repo, 'tools/qa/v2_icon_closure.mjs');
  const run = spawnSync(process.execPath, [cli, '--source', source, '--out', path.join(root, 'out')], {encoding: 'utf8', timeout: 30000});
  assert.equal(run.status, 1, run.stdout + run.stderr);
  const report = JSON.parse(fs.readFileSync(path.join(root, 'out/closure.json')));
  assert.ok(report.gaps.some(row => row.code === 'MISSING_SYMBOL'));
  const invalid = spawnSync(process.execPath, [cli, '--source', path.join(root, 'absent'), '--out', path.join(root, 'bad')], {encoding: 'utf8', timeout: 15000});
  assert.equal(invalid.status, 2);
});

test('NX163: copied producer mutants give actionable nonzero CLI results', async t => {
  const cases = [
    ['file-deleted', source => fs.rmSync(path.join(source, 'assets/v2/D1/icons.svg')), 'MISSING_FILE'],
    ['symbol-deleted', source => put(source, 'assets/v2/D1/icons.svg', '<svg/>'), 'MISSING_SYMBOL'],
    ['wrong-sprite', source => {
      put(source, 'assets/ui3/icons.svg', '<svg><symbol id="u3-gift"/><symbol id="d2-tr-lich-gio"/></svg>');
      const file = path.join(source, 'assets/v2/d2-icons.json'), data = JSON.parse(fs.readFileSync(file));
      data.icons[0].file = 'assets/ui3/icons.svg#d2-tr-lich-gio'; put(source, 'assets/v2/d2-icons.json', JSON.stringify(data));
    }, 'WRONG_SPRITE'],
    ...['https://invalid.example/a.svg#d2-tr-lich-gio', '../a.svg#d2-tr-lich-gio', '%252e%252e%252fa.svg#d2-tr-lich-gio'].map((reference, index) => ['unsafe-' + index, source => {
      const data = JSON.parse(fs.readFileSync(path.join(source, 'assets/v2/d2-icons.json'))); data.icons[0].file = reference;
      put(source, 'assets/v2/d2-icons.json', JSON.stringify(data));
    }, index === 0 ? 'UNSAFE_URL' : 'TRAVERSAL']),
    ['vietnamese-text', source => put(source, 'assets/v2/D1/icons.svg', '<svg><symbol id="d1-app-viec-lam"><text>Quà</text></symbol></svg>'), 'VIETNAMESE_SVG_TEXT'],
    ['kit-hidden-fallback', source => {
      const file = path.join(source, 'js/ui/v2kit.js'); fs.writeFileSync(file, fs.readFileSync(file, 'utf8').replace("({glyph: 'd1-app-viec-lam'})", "({glyph: 'd1-missing-request'})"));
    }, 'INVALID_KIT_KEY'],
    ['world-hidden-fallback', source => {
      const file = path.join(source, 'js/v2/street_events.js'); fs.writeFileSync(file, fs.readFileSync(file, 'utf8').replace("fixture_event: 'tr-lich-gio'", "fixture_event: 'missing-world-request'"));
    }, 'INVALID_WORLD_KEY'],
  ];
  for (const [name, mutate, code] of cases) await t.test(name, child => {
    const root = temporary(child), source = path.join(root, 'source'); fs.cpSync(path.join(fixtures, 'source'), source, {recursive: true}); mutate(source);
    const run = spawnSync(process.execPath, [path.join(repo, 'tools/qa/v2_icon_closure.mjs'), '--source', source, '--out', path.join(root, 'out')], {encoding: 'utf8', timeout: 30000});
    assert.equal(run.status, 1, run.stdout + run.stderr);
    const result = JSON.parse(fs.readFileSync(path.join(root, 'out/closure.json')));
    assert.ok(result.gaps.some(gap => gap.code === code && (gap.consumer || gap.producer)), JSON.stringify(result.gaps));
  });
});

test('NX163: output ownership prevents writes through source and artifact paths', async t => {
  const root = temporary(t), source = path.join(root, 'source'); fs.cpSync(path.join(fixtures, 'source'), source, {recursive: true});
  await assert.rejects(auditV2IconClosure({source, out: path.join(source, 'out')}), /separate/);
  if (trySymlink(source, path.join(root, 'source-link'))) {
    await assert.rejects(auditV2IconClosure({source, out: path.join(root, 'source-link/output')}), /resolves/);
    assert.equal(fs.existsSync(path.join(source, 'output')), false);
  }
  const out = path.join(root, 'out'); fs.mkdirSync(out); put(out, 'unrelated.txt', 'owned by someone else');
  await assert.rejects(auditV2IconClosure({source, out}), /ownership/);
  assert.equal(fs.readFileSync(path.join(out, 'unrelated.txt'), 'utf8'), 'owned by someone else');
});

test('NX163: packet manifests compare current bytes and reject undeclared files', async t => {
  const root = temporary(t), source = path.join(root, 'source'); fs.cpSync(path.join(fixtures, 'source'), source, {recursive: true});
  const declared = [];
  function list(folder) {
    for (const entry of fs.readdirSync(folder, {withFileTypes: true})) {
      const file = path.join(folder, entry.name);
      if (entry.isDirectory()) list(file);
      else { const bytes = fs.readFileSync(file); declared.push({path: path.relative(source, file).split(path.sep).join('/'), bytes: bytes.length, sha256: hash(bytes)}); }
    }
  }
  list(source); put(source, 'SOURCE_MANIFEST.json', JSON.stringify({sourceSha: 'synthetic-history', files: declared}));
  const first = await auditV2IconClosure({source, out: path.join(root, 'first')});
  assert.equal(first.identities.packet.status, 'PASS');
  put(source, 'assets/v2/extra.svg', '<svg/>');
  const next = await auditV2IconClosure({source, artifact: path.join(root, 'missing-optional'), out: path.join(root, 'next')});
  assert.equal(next.identities.packet.status, 'FAIL');
  assert.ok(next.identities.packet.mismatches.some(row => row.file === 'assets/v2/extra.svg' && row.error === 'UNLISTED_SOURCE_FILE'));
  assert.equal(next.artifact.status, 'UNMEASURED'); assert.equal(next.artifact.errors, null);
  assert.equal(next.gaps.some(row => row.owner === 'internal-artifact'), false);
});

test('NX163: layout file fields reject authored unsafe URLs regardless of extension', async t => {
  const root = temporary(t), source = path.join(root, 'source'); fs.cpSync(path.join(fixtures, 'source'), source, {recursive: true});
  const references = ['data:image/svg+xml,<svg/>', 'javascript:alert(1)', 'https://invalid.example/plate.png'];
  for (const [index, reference] of references.entries()) {
    put(source, 'content/v2/so16/layout.json', JSON.stringify({layouts: {header: {files: {fixture: reference}}}}));
    const result = await auditV2IconClosure({source, out: path.join(root, 'case-' + index)});
    assert.equal(result.exitCode, 1);
    assert.ok(result.gaps.some(gap => gap.code === 'UNSAFE_URL' && gap.producer.path === 'content/v2/so16/layout.json' && gap.producer.pointer === '/layouts/header/files/fixture'), JSON.stringify(result.gaps));
  }
});

test('NX163: real versioned fonts resolve locally and rare scroll selection reaches icon art', async () => {
  const font = checkV2IconReference('/assets/fonts/baloo-2-latin-700-normal.woff2?v=2', {root: repo});
  assert.equal(font.ok, true, JSON.stringify(font));
  const [{buildSoCatalog}, {tileRange}] = await Promise.all([import('../../js/shared/v2/so16/catalog.js'), import('../../js/v2/so_view.js')]);
  const read = file => JSON.parse(fs.readFileSync(path.join(repo, 'content/v2/' + file + '.json')));
  const catalog = buildSoCatalog({index: read('so_index'), rows16: read('so16/rows'), overlay: read('so16/overlay'), missions: read('so16/missions_src'), kites: read('so16/kites_extra'), art: {...read('so16/art'), layout: read('so16/layout'), frames: read('so16/frames'), rewards: read('so16/rewards')}});
  const rare = catalog.rows.filter(row => row.page === 'rare'), firstIcon = rare.findIndex(row => row.art.icon);
  assert.ok(firstIcon >= 0);
  const viewport = {count: rare.length, width: 560, height: 360};
  const initial = tileRange({...viewport, scrollTop: 0});
  assert.equal(rare.slice(initial.start, initial.end).some(row => row.art.icon), false, 'the initial flower tiles do not prove rare glyph installation');
  const scrollTop = Math.floor(firstIcon / 3) * initial.rowHeight, visible = tileRange({...viewport, scrollTop});
  assert.ok(visible.start <= firstIcon && visible.end > firstIcon, JSON.stringify({firstIcon, visible}));
});
