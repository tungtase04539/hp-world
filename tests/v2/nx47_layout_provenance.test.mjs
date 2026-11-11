import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { compileRules, selectFiles, releaseText } from '../../tools/build_pages.mjs';
import { checkReleaseAssetRefs } from '../../tools/release_asset_refs.mjs';
import { generateDesign } from '../../tools/v2/gen_g3_design.mjs';
import { PORT_DESIGN } from '../../js/shared/v2/jobs/port/design.js';
import { SERVICE_DESIGN } from '../../js/shared/v2/jobs/service/design.js';

const root = fileURLToPath(new URL('../../', import.meta.url));
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const json = file => JSON.parse(read(file));
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const port = json('content/v2/jobs_port.json');
const service = json('content/v2/jobs_service.json');
const shipped = ['content/v2/jobs_port.json', 'js/shared/v2/jobs/port/design.js', 'content/v2/jobs_service.json'];
const pointer = (value, ptr) => ptr ? ptr.slice(1).split('/').reduce((v, k) => v[k.replace(/~1/g, '/').replace(/~0/g, '~')], value) : value;
const escape = key => key.replace(/~/g, '~0').replace(/\//g, '~1');

function trackedFiles() {
  // Source exports have no Git metadata; use the same working-tree files there.
  if (fs.existsSync(path.join(root, '.git'))) {
    return execFileSync('git', ['ls-files', '-z'], { cwd: root, maxBuffer: 16 * 1024 * 1024 }).toString().split('\0').filter(Boolean);
  }
  const walk = dir => fs.readdirSync(path.join(root, dir), { withFileTypes: true }).flatMap(entry => {
    if (['.git', 'node_modules'].includes(entry.name)) return [];
    const file = dir ? `${dir}/${entry.name}` : entry.name;
    return entry.isDirectory() ? walk(file) : entry.isFile() ? [file] : [];
  });
  return walk('');
}

function releaseInputs() {
  const publicManifest = json('tools/pages_manifest.json');
  const overlay = json('tools/v2/i1_internal_manifest.json');
  const rules = compileRules({ ...publicManifest, include: [...publicManifest.include, ...overlay.include] });
  const paths = new Set(selectFiles(trackedFiles(), rules).files);
  for (const file of shipped) assert.ok(paths.has(file), `owned output selected: ${file}`);
  const text = new Map(shipped.map(file => [file, releaseText(file, read(file)).check]));
  return { paths, text };
}

test('NX47 shipped port/service outputs have no missing runtime asset references', () => {
  const { paths, text } = releaseInputs();
  assert.deepEqual(checkReleaseAssetRefs(text, paths).missing, []);
});

test('NX47 runtime leaf removal still fails the unchanged release checker', () => {
  const { paths, text } = releaseInputs();
  const leaf = 'assets/v2/d5/service/fresh-leaf.svg';
  const serviceText = new Map([['content/v2/jobs_service.json', text.get('content/v2/jobs_service.json')]]);
  assert.ok(checkReleaseAssetRefs(serviceText, paths).checked.includes(leaf), 'leaf is genuinely referenced by shipped JSON');
  assert.equal(paths.delete(leaf), true, 'leaf is selected by the real manifests');
  assert.ok(checkReleaseAssetRefs(serviceText, paths).missing.includes(`content/v2/jobs_service.json → ${leaf} không có trong bản dựng`));
});

test('NX47 port JSON equals ESM and each job retains per-field pointers plus source-only sheet provenance', () => {
  assert.deepEqual(PORT_DESIGN, port);
  assert.ok(Object.isFrozen(PORT_DESIGN.source));
  assert.deepEqual(Object.keys(port.source.layoutSheets ?? {}), Object.keys(port.jobs));
  for (const [id, job] of Object.entries(port.jobs)) {
    assert.equal(Object.hasOwn(job, 'layoutSvg'), false, id);
    const sheet = port.source.layoutSheets[id];
    assert.deepEqual(Object.keys(sheet), ['source', 'sha256', 'shipping', 'sourcePointer']);
    assert.equal(sheet.source, `D5/assets/layouts/${id}.svg`);
    assert.match(sheet.sha256, /^[a-f0-9]{64}$/);
    assert.equal(sheet.shipping, false);
    assert.match(sheet.sourcePointer, /^\/jobs\/\d+\/layoutSvg$/);
    assert.equal(Object.hasOwn(port.source.files, sheet.source), false, 'SVGs do not enter JSON-only source.files');
    const prefix = `/jobs/${id}`;
    assert.equal(Object.hasOwn(port.source.pointers, prefix), false);
    assert.equal(Object.hasOwn(port.source.pointers, `${prefix}/layoutSvg`), false);
    const expected = Object.keys(job).map(key => `${prefix}/${escape(key)}`);
    assert.deepEqual(Object.keys(port.source.pointers).filter(key => key.startsWith(`${prefix}/`)), expected);
    for (const key of Object.keys(job)) assert.deepEqual(port.source.pointers[`${prefix}/${escape(key)}`], {
      file: 'D5/data/minigames.json', pointer: sheet.sourcePointer.replace(/layoutSvg$/, escape(key)),
    });
    assert.ok(Object.isFrozen(PORT_DESIGN.jobs[id]));
  }
});

test('NX47 service sheet hashes remain D5 provenance while JSON operative rows agree with runtime ESM', () => {
  assert.deepEqual(service.rows.map(row => row.id), SERVICE_DESIGN.rows.map(row => row.id));
  for (const row of service.rows) {
    assert.equal(Object.hasOwn(row, 'layoutSvg'), false, row.id);
    if (!row.provisional) {
      assert.deepEqual(Object.keys(row.layout), ['source', 'sha256', 'referencePng', 'shipping']);
      assert.equal(row.layout.source, `D5/assets/layouts/${row.id}.svg`);
      assert.equal(row.layout.referencePng, `D5/reference/${row.id}.png`);
      assert.equal(row.layout.shipping, false);
      assert.match(row.layout.sha256, /^[a-f0-9]{64}$/);
      assert.equal(row.layout.sha256, service.sources[row.layout.source].sha256);
      assert.match(service.sources[row.layout.referencePng].sha256, /^[a-f0-9]{64}$/);
      assert.equal(service.assetCopies.some(copy => copy.source === row.layout.source), false);
    }
    const runtime = SERVICE_DESIGN.rows.find(value => value.id === row.id);
    assert.deepEqual(runtime, {
      id: row.id, name: row.name, rankCap: row.rankCap, venueKind: row.venueKind, shiftMinutes: row.shiftMinutes,
      provisional: Boolean(row.provisional), beats: row.beats.map(beat => ({ id: beat.id, weight: beat.weight.value,
        tolerances: Object.fromEntries(Object.entries(beat.tolerances).map(([grade, rule]) => [grade, {
          predicates: rule.predicates.map(({ source: _source, ...predicate }) => predicate),
        }])) })), controls: row.controls, props: row.props, camera: row.camera || null, budget: row.budget, rankContent: row.rankContent,
    });
  }
  for (const key of ['sources', 'budgets', 'checkins', 'fishingSpots', 'tourStops', 'landmarks', 'periodHours', 'weatherMap'])
    assert.deepEqual(SERVICE_DESIGN[key], service[key], key);
});

function withPortInput(run) {
  // Small synthetic input assembled from the current owned table, not an archived
  // pack or unrelated byte pins. Raw CRLF sheets exercise byte-exact SHA256.
  const temporary = fs.mkdtempSync(path.join(os.tmpdir(), 'nx47-port-'));
  const input = path.join(temporary, 'design');
  const jobs = Object.values(port.jobs).map(job => ({ ...job, layoutSvg: `assets/layouts/${job.id}.svg` }));
  const { sourceLabels, approachDefaultKeys, ...defaults } = port.ownerDefaults;
  const files = {
    'D5/data/minigames.json': { jobs, frame: port.frame, groupTasks: port.groupTasks },
    'D5/data/port_props.json': port.props,
    'D5/data/budgets.json': port.budgets,
    'D7/data/vehicles.json': port.vehicles,
    'XD1/data/materials_tk.json': { materials: Object.values(port.materials) },
    'XD1/data/lamps.json': { lamps: Object.values(port.lamps) },
    'XD1/data/palettes.json': { families: port.palettes },
    'OWNER_DEFAULTS.json': { ownerDecided: Object.fromEntries(Object.entries(defaults).filter(([key]) => !approachDefaultKeys.includes(key))),
      approachDefaultsOwnerMayChange: Object.fromEntries(approachDefaultKeys.map(key => [key, defaults[key]])), provenance: sourceLabels },
    'TUNING.json': { recorder: {}, stevedore: {}, pilot: {}, shipShift: {} },
  };
  const manifest = { snapshot: 'nx47-synthetic', files: [] };
  const write = (file, bytes) => {
    fs.mkdirSync(path.dirname(path.join(input, file)), { recursive: true });
    fs.writeFileSync(path.join(input, file), bytes);
    manifest.files.push({ path: `design/${file}`, sha256: sha(bytes), sourceSha256: sha(bytes) });
  };
  try {
    for (const [file, value] of Object.entries(files)) write(file, JSON.stringify(value));
    for (const job of jobs) write(`D5/${job.layoutSvg}`, `<svg xmlns="http://www.w3.org/2000/svg"><!-- ${job.id} --></svg>\r\n`);
    const manifestPath = path.join(temporary, 'SOURCE_MANIFEST.json');
    const saveManifest = () => fs.writeFileSync(manifestPath, JSON.stringify(manifest));
    saveManifest();
    return run({ input, jobs, files, manifest, saveManifest });
  } finally { fs.rmSync(temporary, { recursive: true, force: true }); }
}

test('NX47 generator omits sheets, hashes raw bytes, resolves every retained pointer and repeats exactly', () => withPortInput(({ input, jobs, files }) => {
  const a = generateDesign(input), b = generateDesign(input);
  assert.equal(a.json, b.json);
  assert.equal(a.module, b.module);
  for (const [i, authored] of jobs.entries()) {
    const { layoutSvg, ...retained } = authored;
    assert.deepEqual(a.data.jobs[authored.id], retained);
    assert.deepEqual(Object.keys(a.data.jobs[authored.id]), Object.keys(retained));
    const source = `D5/${layoutSvg}`;
    assert.deepEqual(a.data.source.layoutSheets[authored.id], {
      source, sha256: sha(fs.readFileSync(path.join(input, source))), shipping: false, sourcePointer: `/jobs/${i}/layoutSvg`,
    });
  }
  for (const [dest, origin] of Object.entries(a.data.source.pointers))
    assert.deepEqual(pointer(a.data, dest), pointer(files[origin.file], origin.pointer), dest);
  assert.ok(Object.keys(a.data.source.files).every(file => file.endsWith('.json')));
}));

test('NX47 generator refuses an unmanifested, changed or missing source sheet', () => withPortInput(({ input, jobs, manifest, saveManifest }) => {
  const file = `D5/${jobs[0].layoutSvg}`;
  const entry = manifest.files.find(row => row.path === `design/${file}`);
  const hash = entry.sha256;
  entry.sha256 = '0'.repeat(64); saveManifest();
  assert.throws(() => generateDesign(input), /source_hash_mismatch.*D5\/assets\/layouts/);
  entry.sha256 = hash; saveManifest();
  const sheet = fs.readFileSync(path.join(input, file));
  fs.writeFileSync(path.join(input, file), Buffer.concat([sheet, Buffer.from(' ')]));
  assert.throws(() => generateDesign(input), /source_hash_mismatch.*D5\/assets\/layouts/);
  fs.writeFileSync(path.join(input, file), sheet);
  manifest.files = manifest.files.filter(row => row !== entry); saveManifest();
  assert.throws(() => generateDesign(input), /source_manifest_missing.*D5\/assets\/layouts/);
  manifest.files.push(entry); saveManifest();
  fs.unlinkSync(path.join(input, file));
  assert.throws(() => generateDesign(input), /ENOENT/);
}));
