// Reproduce and audit the two remaining X0eS3 rows. Failed binaries stay outside
// the repository; the staging manifest contains only rows passing every gate.
import fs from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { readImage, readRules, processPixels, resizeImage, sharp } from './texproc.mjs';
import { appearanceMetrics, ghostingMetrics, drainStraightness, halfOffset,
  writeChecks, ingestRulesForSeamless, PUBLICATION_SEAM_MAX } from './make_seamless.mjs';
import { repairStone, repairMarket, redetectDrainRails } from './x0es3_repairs.mjs';
import { groutGridMetrics, groutGridSummary } from './grout_grid.mjs';
import { encodeKtx2 } from './ktx2_pack.mjs';
import { verifyKtx2, decodeKtx2 } from './ktx2_verify.mjs';
import { publicationDecision, halfOffsetCoordinate } from './x0es2_rebuild.mjs';
import { outputPath } from './ingest.mjs';
import { reviewProbe } from '../qa/gfx/ktx2_probe_review.mjs';
import { rgbLab, deltaE2000 } from '../qa/gfx/diet_compare.mjs';

const root = fileURLToPath(new URL('../../', import.meta.url));
const names = ['civ_washed_stone_beige', 'mkt_concrete_floor_stained'];
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const json = file => fs.readFile(file, 'utf8').then(JSON.parse);
const write = (file, value) => fs.writeFile(file, JSON.stringify(value, (_k, v) => v === Infinity ? 'Infinity' : v, 2) + '\n');
const sourcePath = (input, name) => path.join(input, 'img_redraw', 'gfx_xd2_' + name + '.png');
const toolHash = async () => sha(Buffer.concat(await Promise.all(['x0es3_rebuild.mjs', 'x0es3_repairs.mjs', 'make_seamless.mjs', 'grout_grid.mjs', 'texproc.mjs', 'ktx2_pack.mjs', 'ktx2_verify.mjs'].map(f => fs.readFile(new URL(f, import.meta.url))))));

// Attribute actual differences to spatial regions. The exterior reference is
// always the same owner-approved pixel; donor coordinates never replace it.
export function differenceRegions(before, after, band, regions) {
  assert.equal(before.w, after.w); assert.equal(before.h, after.h);
  const result = Object.fromEntries([...regions.map(r => r.name), 'elsewhere'].map(name => [name, { pixels: 0, changed: 0, over6: 0, sum: 0 }]));
  for (let y = band; y < before.h - band; y++) for (let x = band; x < before.w - band; x++) {
    const p = (y * before.w + x) * 4, a = before.data.subarray(p, p + 3), b = after.data.subarray(p, p + 3);
    const group = result[regions.find(r => x >= r.x0 && x < r.x1)?.name ?? 'elsewhere'];
    group.pixels++;
    if (a.every((v, c) => v === b[c])) continue;
    group.changed++; const d = deltaE2000(rgbLab(...a), rgbLab(...b)); group.sum += d;
    if (d > 6) group.over6++;
  }
  return Object.fromEntries(Object.entries(result).map(([name, { sum, ...r }]) => [name, { ...r, mean: r.pixels ? sum / r.pixels : null }]));
}

export function strictDecision(row, qc, rules, probe, audit) {
  const result = publicationDecision(row, qc, rules, probe);
  const reasons = new Set(result.reasons);
  if (!audit || audit.sourceSha256 !== row.srcSha256 || audit.toolSha256 !== row.provenance.seamlessRepair.toolSha256) reasons.add('stale_source_audit');
  for (const variant of ['full', 'lite']) for (const stage of ['processed', 'decoded']) {
    const m = audit?.[variant]?.[stage];
    if (!(Number.isFinite(m?.ghosting?.ratio) && m.ghosting.ratio >= .85)) reasons.add('processed_ghosting');
    if (row.provenance.seamlessRepair.operations.method === 'rigid-drain') {
      const s = m?.straightness, size = variant === 'full' ? 1024 : 512;
      if (!s?.detected || !Number.isFinite(s.maxDeviation) || s.maxDeviation > 2 * size / 2048 || s.center !== halfOffsetCoordinate(355.5 * size / 2048, size)) reasons.add('processed_drain_straightness');
    }
  }
  return { ...result, status: reasons.size ? 'rejected' : 'ok', reasons: [...reasons], stages: audit };
}

async function measure(image, stone, out, stem) {
  const grid = groutGridMetrics(image, { required: stone });
  await write(path.join(out, stem + '-grid.json'), grid);
  const result = { grout: groutGridSummary(grid), ghosting: ghostingMetrics(image, image.w / 8) };
  if (!stone) {
    const scale = image.w / 2048;
    const options = { center: halfOffsetCoordinate(355.5 * scale, image.w), width: 76 * scale,
      search: Math.max(3, Math.round(48 * scale)), radius: Math.round(32 * scale) };
    result.straightness = redetectDrainRails(image, options);
    result.signedRailStraightness = drainStraightness(image, options);
    delete result.straightness.centers;
    delete result.signedRailStraightness.centers;
  }
  return result;
}

async function sources(input, out) {
  await fs.mkdir(path.join(out, 'sources'), { recursive: true });
  const upstream = await json(path.join(input, 'x0es/plan.json')), rows = [], identity = await toolHash();
  for (const name of names) {
    const file = sourcePath(input, name), bytes = await fs.readFile(file), source = await readImage(bytes), stone = name.startsWith('civ_');
    const repair = stone ? repairStone(source) : repairMarket(source);
    const row = structuredClone(upstream.rows.find(r => r.id === 'gfx_xd2_' + name)); assert(row);
    row.srcFile = path.join(out, 'sources', row.id + '.png');
    await writeChecks(repair.image, row.srcFile.slice(0, -4)); row.srcSha256 = sha(await fs.readFile(row.srcFile));
    const repeat = stone ? repairStone(source) : repairMarket(source);
    assert.deepEqual(repeat.image.data, repair.image.data, 'Independent source regeneration');
    const measured = await measure(repair.image, stone, out, row.id + '-source');
    row.provenance.seamlessRepair = { version: 5, tool: 'tools/gfx/x0es3_repairs.mjs', toolSha256: identity,
      approvedSourceSha256: sha(bytes), sourceSha256: row.srcSha256, operations: repair.operations,
      appearance: appearanceMetrics(source, repair.image, 256), ...measured,
      effectiveRules: ingestRulesForSeamless(await readRules(), repair.operations), qualityGatesUnchanged: true,
      publicationSeamExclusiveMax: PUBLICATION_SEAM_MAX };
    const audit = { uid: row.uid, sourceSha256: row.srcSha256, toolSha256: identity,
      independentRegenerations: 2, periods: repair.periods, joints: repair.joints, cuts: repair.cuts, strip: repair.strip,
      regions: differenceRegions(source, repair.image, 256, stone ? [] : [{ name: 'oldDrain', x0: 1333, x1: 1453 }, { name: 'newDrain', x0: 296, x1: 416 }]) };
    await write(path.join(out, row.id + '-construction.json'), audit);
    rows.push(row); await write(path.join(out, 'plan.json'), { rows });
    console.log(JSON.stringify({ phase: 'sources', uid: row.uid, appearance: row.provenance.seamlessRepair.appearance, grout: measured.grout.pass, sobel: measured.ghosting.ratio }));
  }
}

// Audit every map even after the first failure; all eight files are quarantine
// evidence. The browser probe uses this local manifest, never the runtime one.
async function encode(out) {
  const { rows } = await json(path.join(out, 'plan.json')), results = [], manifest = { version: 1, rows: [], files: [] };
  const identity = await toolHash();
  for (const row of rows) {
    const repair = row.provenance.seamlessRepair;
    assert.equal(repair.toolSha256, identity, 'Source recipe is stale');
    assert.equal(sha(await fs.readFile(row.srcFile)), row.srcSha256);
    const rules = repair.effectiveRules; assert.deepEqual(rules.quality, (await readRules()).quality);
    const processed = processPixels(await readImage(row.srcFile), row, rules), qc = processed.qc, metrics = {}, maps = {}, files = [];
    const audit = { sourceSha256: row.srcSha256, toolSha256: identity };
    for (const [variant, size] of [['full', 1024], ['lite', 512]]) {
      metrics[variant] = {}; audit[variant] = {};
      for (const map of ['albedo', 'nrao']) {
        const image = await resizeImage(processed.maps[map], size, size, map !== 'albedo'); image.hasAlpha = map === 'nrao';
        const bytes = await encodeKtx2([image], map, rules, { tiling: true });
        const repeat = await encodeKtx2([image], map, rules, { tiling: true }); assert.equal(sha(bytes), sha(repeat), 'Encode determinism');
        const verification = await verifyKtx2(bytes, image, map, rules, { kind: row.kind, alphaMeaning: qc.alphaMeaning });
        metrics[variant][map] = { ...verification, deterministic: true };
        const rel = outputPath(row, map, variant), file = path.join(out, 'quarantine', rel);
        await fs.mkdir(path.dirname(file), { recursive: true }); await fs.writeFile(file, bytes);
        files.push({ path: rel, sha256: sha(bytes), bytes: bytes.length });
        maps[map] ??= { w: 1024, h: 1024, levels: 11, layers: 1 }; maps[map][variant] = rel;
        if (map === 'albedo') {
          const stone = row.uid.endsWith('civ_washed_stone_beige');
          audit[variant].processed = await measure(image, stone, out, row.id + '-' + variant + '-processed');
          const decoded = (await decodeKtx2(bytes, [0]))[0];
          audit[variant].decoded = await measure(decoded, stone, out, row.id + '-' + variant + '-decoded');
          await sharp(decoded.data, { raw: { width: size, height: size, channels: 4 } }).removeAlpha().png().toFile(path.join(out, row.id + '-' + variant + '-decoded.png'));
        }
        console.log(JSON.stringify({ phase: 'encode', uid: row.uid, variant, map, pass: verification.pass, metrics: verification.metrics }));
      }
    }
    qc.metrics = metrics; qc.grout = Object.fromEntries(['full', 'lite'].map(v => [v, Object.fromEntries(['processed', 'decoded'].map(s => [s, audit[v][s].grout]))]));
    const result = { uid: row.uid, input: row, qc, audit, files,
      row: { uid: row.uid, kind: row.kind, class: row.class, tiling: true, tileM: row.tileM, hero: row.hero, lite: row.lite, alphaMeaning: qc.alphaMeaning, maps, provenance: row.provenance } };
    results.push(result); await write(path.join(out, 'encode-results.json'), results);
    manifest.rows.push(result.row); manifest.files.push(...files);
    await write(path.join(out, 'quarantine/textures_manifest.json'), manifest);
  }
}

async function sheet(input, out, dest, decisions) {
  const panels = [], width = 990, rowHeight = 530;
  for (let y = 0; y < names.length; y++) {
    const name = names[y], d = decisions.find(d => d.uid.endsWith('gfx_xd2_' + name));
    const fmt = v => v == null ? 'pending' : Number(v).toFixed(3);
    const label = Buffer.from(`<svg width="990" height="80"><rect width="990" height="80" fill="#202020"/>
      <text x="10" y="18" font-size="14" fill="#ffbd99">${name}: ${d.status.toUpperCase()}</text>
      <text x="10" y="39" font-size="12" fill="white">dE ${fmt(d.appearance.mean)} / ${fmt(d.appearance.p95)} | Sobel ${fmt(d.ghosting.ratio)} | PSNR min ${fmt(d.albedoMinPsnr)} | RGBA ${fmt(d.rgbaMinPsnr)}</text>
      <text x="10" y="59" font-size="11" fill="white">${d.reasons.join(', ') || 'All measured gates pass; laptop storage/GPU pending'}</text>
      <text x="10" y="76" font-size="11" fill="#cccccc">Owner-approved source</text><text x="515" y="76" font-size="11" fill="#cccccc">X0eS3F candidate, half-offset (NOT published if rejected)</text></svg>`);
    panels.push({ input: label, left: 0, top: y * rowHeight });
    for (let x = 0; x < 2; x++) {
      const a = await readImage(x ? path.join(out, 'sources/gfx_xd2_' + name + '.png') : sourcePath(input, name)), image = x ? halfOffset(a) : a;
      panels.push({ input: await sharp(image.data, { raw: { width: a.w, height: a.h, channels: 4 } }).resize(450, 450).png().toBuffer(), left: x ? 515 : 10, top: y * rowHeight + 80 });
    }
  }
  await sharp({ create: { width, height: rowHeight * names.length, channels: 3, background: '#202020' } }).composite(panels).jpeg({ quality: 92 }).toFile(path.join(dest, 'owner_seams_after.jpg'));
}

async function stage(input, out, dest) {
  const results = await json(path.join(out, 'encode-results.json')), rules = await readRules(), identity = await toolHash();
  assert.deepEqual(results.map(r => r.input.id).sort(), names.map(n => 'gfx_xd2_' + n).sort(), 'Both target rows must be audited');
  const probe = await json(path.join(out, 'probe/probe.json'));
  await write(path.join(out, 'probe/review.json'), await reviewProbe(path.join(out, 'probe/probe.json')));
  const decisions = [];
  for (const r of results) {
    assert.equal(r.input.provenance.seamlessRepair.toolSha256, identity);
    assert.equal(r.input.srcSha256, sha(await fs.readFile(r.input.srcFile)));
    const stone = r.uid.endsWith('civ_washed_stone_beige'), name = stone ? names[0] : names[1];
    const approved = await fs.readFile(sourcePath(input, name)), repair = r.input.provenance.seamlessRepair;
    assert.equal(sha(approved), repair.approvedSourceSha256, 'Approved source is stale');
    assert.deepEqual(repair.effectiveRules.quality, rules.quality);
    const source = await readImage(r.input.srcFile), regenerated = stone ? repairStone(await readImage(approved)) : repairMarket(await readImage(approved));
    assert.deepEqual(regenerated.image.data, source.data, 'Source recipe cannot be replayed');
    Object.assign(repair, await measure(source, stone, out, r.input.id + '-source'));
    repair.appearance = appearanceMetrics(await readImage(approved), source, 256);
    const processed = processPixels(source, r.input, repair.effectiveRules), metrics = {};
    r.audit = { sourceSha256: r.input.srcSha256, toolSha256: identity };
    for (const [variant, size] of [['full', 1024], ['lite', 512]]) {
      metrics[variant] = {}; r.audit[variant] = {};
      for (const map of ['albedo', 'nrao']) {
        const bytes = new Uint8Array(await fs.readFile(path.join(out, 'quarantine', r.row.maps[map][variant])));
        const reference = await resizeImage(processed.maps[map], size, size, map !== 'albedo');
        metrics[variant][map] = { ...await verifyKtx2(bytes, reference, map, repair.effectiveRules, { kind: r.input.kind, alphaMeaning: processed.qc.alphaMeaning }), deterministic: r.qc.metrics[variant][map].deterministic };
        if (map === 'albedo') {
          r.audit[variant].processed = await measure(reference, stone, out, r.input.id + '-' + variant + '-processed');
          r.audit[variant].decoded = await measure((await decodeKtx2(bytes, [0]))[0], stone, out, r.input.id + '-' + variant + '-decoded');
        }
      }
    }
    r.qc = { ...processed.qc, metrics, grout: Object.fromEntries(['full', 'lite'].map(v => [v, Object.fromEntries(['processed', 'decoded'].map(s => [s, r.audit[v][s].grout]))])) };
    for (const f of r.files) assert.equal(sha(await fs.readFile(path.join(out, 'quarantine', f.path))), f.sha256);
    for (const c of probe.nodeComparisons.filter(c => c.uid === r.uid)) assert.equal(c.sourceKtx2Sha256, r.files.find(f => f.path === r.row.maps[c.map][c.variant])?.sha256);
    decisions.push(strictDecision(r.input, r.qc, rules, probe, r.audit));
  }
  await write(path.join(out, 'stage-reverified.json'), results);
  await fs.mkdir(dest, { recursive: true });
  const accepted = results.filter(r => decisions.find(d => d.uid === r.uid)?.status === 'ok');
  const subset = { version: 1, rows: accepted.map(r => r.row), files: accepted.flatMap(r => r.files) };
  // Refuse stale previously staged binaries instead of silently leaving them.
  const staged = path.join(dest, 'ktx2');
  try { assert.equal((await fs.readdir(staged)).length, 0, 'Use a fresh staging directory'); } catch (e) { if (e.code !== 'ENOENT') throw e; }
  for (const f of subset.files) { const target = path.join(staged, f.path); await fs.mkdir(path.dirname(target), { recursive: true }); await fs.copyFile(path.join(out, 'quarantine', f.path), target); }
  await fs.writeFile(path.join(dest, 'SHA256SUMS'), subset.files.map(f => f.sha256 + '  ktx2/' + f.path).sort().join('\n') + (subset.files.length ? '\n' : ''));
  await write(path.join(dest, 'textures_manifest.json'), subset);
  await write(path.join(dest, 'publication-decisions.json'), { passing: accepted.length, releaseAllowed: false,
    gates: { seamExclusiveMax: PUBLICATION_SEAM_MAX, exposureMax: 2, deltaEMeanMax: 2, deltaEP95Max: 6, ghostingMin: .85, albedoMinDb: 32, rgbaMinDb: 45, groutMaxPxAt1024: 2, drainMaxPxAt2048: 2 }, decisions });
  await write(path.join(dest, 'storage-handoff.json'), { parent: 'current noibo ASSETS_SHA (STORAGE RULE; laptop resolves exact object)',
    observedPin: '0120be106238e95d8db230ce960061a1defa15ec', onlyPaths: subset.files.map(f => f.path).sort(), releaseAllowed: false,
    instructions: accepted.length ? 'Review catalogue integration, build storage on noibo pin, repin, check_assets and real-GPU T3/T1.' : 'No passing rows: no storage commit, catalogue edit or repin.' });
  await sheet(input, out, dest, decisions);
  console.log(JSON.stringify({ phase: 'stage', passing: accepted.length, decisions: decisions.map(({ uid, status, reasons }) => ({ uid, status, reasons })) }));
  return accepted.length;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2), get = (key, fallback) => args.includes(key) ? args[args.indexOf(key) + 1] : fallback;
  const input = path.resolve(get('--input', '/work/attach/X0eSF-in')), out = path.resolve(get('--out', '/work/evidence/x0es3/build'));
  const dest = path.resolve(get('--dest', 'docs/X0eS3_out')), phase = get('--phase', 'all');
  assert(['all', 'sources', 'encode', 'probe', 'stage'].includes(phase)); await fs.mkdir(out, { recursive: true });
  if (phase === 'all' || phase === 'sources') await sources(input, out);
  if (phase === 'all' || phase === 'encode') await encode(out);
  if (phase === 'all' || phase === 'probe') execFileSync(process.execPath, [path.join(root, 'tools/qa/gfx/ktx2_probe.mjs'), '--out', path.join(out, 'quarantine'), '--evidence', path.join(out, 'probe')], { stdio: 'inherit' });
  if (phase === 'all' || phase === 'stage') if (await stage(input, out, dest) !== names.length) process.exitCode = 1;
}
