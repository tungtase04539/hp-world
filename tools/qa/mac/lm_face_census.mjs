// CPU diagnostics only. Importing this module does not load builders or start I/O.
// CLI: node tools/qa/mac/lm_face_census.mjs --out docs/gfx/landmark_faces.json
// A small computational subset: --modules rap78,thcsnq --out -
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const FACE_CENSUS_SCHEMA = 'hp.lm.face-census/1';
const CATEGORIES = ['degenerate', 'opposed', 'aligned', 'ambiguous', 'zeroNormal', 'invalidNormal', 'invalidIndex', 'invalidPosition', 'numericOverflow'];
const EXAMPLE_LIMIT = 10;
const CHILD_DEADLINE_MS = 180000;
const CHILD_OUTPUT_BYTES = 512 * 1024 * 1024;
const REPORT_BYTES = 256 * 1024;
const FRAME = 'HP_FACE_CENSUS/1';
const compare = (a, b) => a < b ? -1 : a > b ? 1 : 0;
const emptyCounts = () => Object.fromEntries(CATEGORIES.map(key => [key, 0]));
const numericArray = (value, name) => {
  if (!Array.isArray(value) && !(ArrayBuffer.isView(value) && typeof value.length === 'number')) {
    throw new TypeError(`${name} must be an ordinary or typed array`);
  }
  return value;
};
const canonical = value => Array.isArray(value) ? value.map(canonical)
  : value && typeof value === 'object' ? Object.fromEntries(Object.keys(value).sort().map(key => [key, canonical(value[key])])) : value;

/** Each complete index triple has one category. Structural/attribute validation
 * also covers unreferenced values and trailing scalars, without changing inputs.
 * Degeneracy precedes authored-normal diagnostics; validation retains both.
 * Examples are zero-based triangle ordinals within the supplied buffer.
 */
export function auditFaces(packet) {
  const p = numericArray(packet?.p, 'p'), n = numericArray(packet?.n, 'n'), i = numericArray(packet?.i, 'i');
  const vertexCount = Math.floor(p.length / 3), counts = emptyCounts();
  const examples = Object.fromEntries(CATEGORIES.map(key => [key, []]));
  const validation = { errors: [], nonFinitePositions: 0, nonFiniteNormals: 0, invalidIndexValues: 0,
    trailingPositionValues: p.length % 3, trailingNormalValues: n.length % 3, trailingIndexValues: i.length % 3 };
  if (p.length % 3) validation.errors.push(`p.length must be a multiple of 3 (${p.length})`);
  if (n.length % 3) validation.errors.push(`n.length must be a multiple of 3 (${n.length})`);
  if (n.length !== p.length) validation.errors.push(`n.length must equal p.length (${n.length} != ${p.length})`);
  if (i.length % 3) validation.errors.push(`i.length must be a multiple of 3 (${i.length})`);
  for (let j = 0; j < p.length; j++) if (!Number.isFinite(p[j])) validation.nonFinitePositions++;
  for (let j = 0; j < n.length; j++) if (!Number.isFinite(n[j])) validation.nonFiniteNormals++;
  const validIndex = value => Number.isInteger(value) && value >= 0 && value < vertexCount;
  for (let j = 0; j < i.length; j++) if (!validIndex(i[j])) validation.invalidIndexValues++;

  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  let finiteVertices = 0;
  for (let v = 0; v < vertexCount; v++) {
    const at = v * 3;
    if (![p[at], p[at + 1], p[at + 2]].every(Number.isFinite)) continue;
    finiteVertices++;
    for (let axis = 0; axis < 3; axis++) { lo[axis] = Math.min(lo[axis], p[at + axis]); hi[axis] = Math.max(hi[axis], p[at + axis]); }
  }
  // Invalid vertices are counted above; only finite complete vertices can bound
  // evaluable faces. A missing/overflowed bound is explicit, never Infinity in JSON.
  const diagonal = finiteVertices ? Math.hypot(...hi.map((value, axis) => value - lo[axis])) : vertexCount ? NaN : 0;
  const threshold = Math.max(1e-24, diagonal ** 4 * 1e-24);
  let minCross = Infinity, maxCross = -Infinity, minDot = Infinity, maxDot = -Infinity;
  const record = (category, triangle) => {
    counts[category]++;
    if (category !== 'aligned' && examples[category].length < EXAMPLE_LIMIT) examples[category].push(triangle);
  };
  for (let at = 0; at + 2 < i.length; at += 3) {
    const triangle = at / 3, indices = [i[at], i[at + 1], i[at + 2]];
    if (!indices.every(validIndex)) { record('invalidIndex', triangle); continue; }
    const offsets = indices.map(value => value * 3);
    if (!offsets.every(offset => Number.isFinite(p[offset]) && Number.isFinite(p[offset + 1]) && Number.isFinite(p[offset + 2]))) {
      record('invalidPosition', triangle); continue;
    }
    const [a, b, c] = offsets;
    const ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2];
    const vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2];
    const cx = uy * vz - uz * vy, cy = uz * vx - ux * vz, cz = ux * vy - uy * vx;
    const crossLengthSquared = cx * cx + cy * cy + cz * cz;
    if (!Number.isFinite(crossLengthSquared) || !Number.isFinite(threshold)) { record('numericOverflow', triangle); continue; }
    minCross = Math.min(minCross, crossLengthSquared); maxCross = Math.max(maxCross, crossLengthSquared);
    if (crossLengthSquared <= threshold) { record('degenerate', triangle); continue; }
    if (!offsets.every(offset => Number.isFinite(n[offset]) && Number.isFinite(n[offset + 1]) && Number.isFinite(n[offset + 2]))) {
      record('invalidNormal', triangle); continue;
    }
    // Divide before summing, then scale the mean before normalization. This
    // avoids overflowing otherwise finite authored normals and preserves weights.
    const mean = [0, 1, 2].map(axis => n[a + axis] / 3 + n[b + axis] / 3 + n[c + axis] / 3);
    const scale = Math.max(...mean.map(Math.abs));
    if (scale === 0) { record('zeroNormal', triangle); continue; }
    const authored = mean.map(value => value / scale), normalLength = Math.hypot(...authored);
    const crossLength = Math.hypot(cx, cy, cz);
    const geometricNormal = [cx / crossLength, cy / crossLength, cz / crossLength];
    const agreement = geometricNormal.reduce((sum, value, axis) => sum + value * authored[axis] / normalLength, 0);
    if (!Number.isFinite(agreement)) { record('numericOverflow', triangle); continue; }
    minDot = Math.min(minDot, agreement); maxDot = Math.max(maxDot, agreement);
    record(agreement < -.05 ? 'opposed' : agreement > .05 ? 'aligned' : 'ambiguous', triangle);
  }
  return { rawTris: i.length / 3, vertexCount, indexCount: i.length,
    bboxDiagonal: Number.isFinite(diagonal) ? diagonal : null,
    degenerateCrossLengthSquared: Number.isFinite(threshold) ? threshold : null,
    finiteVertices, counts, validation,
    examples: Object.fromEntries(CATEGORIES.filter(key => examples[key].length).map(key => [key, examples[key]])),
    ranges: { crossLengthSquared: Number.isFinite(minCross) ? [minCross, maxCross] : null,
      agreement: Number.isFinite(minDot) ? [minDot, maxDot] : null } };
}

/** Rows carry {tier,module,file,material,band,builder,metadata,audit}. The audit
 * is an auditFaces result. Aggregate every buffer, retaining builder ordinals
 * so example triangle numbers stay useful when multiple builders share a bucket.
 */
export function summarizeFaces(rows) {
  const sorted = [...rows].sort((a, b) => compare(a.tier, b.tier) || compare(a.module, b.module) || compare(a.file, b.file)
    || compare(a.material, b.material) || compare(a.band, b.band) || compare(a.builder, b.builder)
    || compare(JSON.stringify(canonical(a)), JSON.stringify(canonical(b))));
  const buckets = new Map();
  for (const row of sorted) {
    const key = JSON.stringify([row.tier, row.module, row.file, row.material, row.band]);
    if (!buckets.has(key)) buckets.set(key, { tier: row.tier, module: row.module, file: row.file,
      material: row.material, band: row.band, rawTris: 0, counts: emptyCounts(), examples: {}, buffers: [], metadata: [] });
    const bucket = buckets.get(key), a = row.audit, metadata = canonical(row.metadata || {});
    bucket.rawTris += a.rawTris;
    for (const category of CATEGORIES) {
      bucket.counts[category] += a.counts[category];
      if (category === 'aligned' || !a.examples[category]?.length) continue;
      const examples = bucket.examples[category] ||= [];
      for (const triangle of a.examples[category]) if (examples.length < EXAMPLE_LIMIT) examples.push({ builder: row.builder, triangle });
    }
    const buffer = { builder: row.builder, vertices: a.vertexCount, indices: a.indexCount,
      bboxDiagonal: a.bboxDiagonal, degenerateCrossLengthSquared: a.degenerateCrossLengthSquared };
    if (a.validation.errors.length || Object.entries(a.validation).some(([key, value]) => key !== 'errors' && value)) {
      buffer.validation = canonical(a.validation);
    }
    bucket.buffers.push(buffer);
    if (!bucket.metadata.some(value => JSON.stringify(value) === JSON.stringify(metadata))) bucket.metadata.push(metadata);
  }
  for (const bucket of buckets.values()) {
    bucket.metadata.sort((a, b) => compare(JSON.stringify(a), JSON.stringify(b)));
    bucket.examples = Object.fromEntries(CATEGORIES.filter(key => bucket.examples[key]?.length).map(key => [key, bucket.examples[key]]));
  }
  return [...buckets.values()];
}

function cleanMessage(error, root) {
  root = root.replace(/[\\/]$/, '');
  let message = String(error?.message ?? error);
  for (const prefix of [pathToFileURL(root + path.sep).href, '/' + root.split(path.sep).join('/') + '/', root + path.sep, root.split(path.sep).join('/') + '/']) {
    message = message.split(prefix).join('');
  }
  message = message.split(/\r?\n/).filter(line => !/^\s*at\s/.test(line)).join('\n');
  // Retain repo-relative locations; redact unrelated native/URL absolute paths.
  return message.replace(/(?:file:\/\/\/|[A-Za-z]:[\\/]|\/)(?:[^\s'"<>()[\]]+[\\/])*[^\s'"<>()[\]]*/g,
    (match, offset, text) => offset && /[\w.]/.test(text[offset - 1]) ? match : '[external-path]');
}

function options(argv) {
  const result = { modules: null, out: null, child: null };
  for (let at = 0; at < argv.length; at++) {
    const flag = argv[at];
    if (!['--out', '--modules', '--child'].includes(flag) || !argv[at + 1] || argv[at + 1].startsWith('--')) throw Error(`Invalid argument ${flag}`);
    const key = flag.slice(2);
    if (result[key] !== null) throw Error(`Duplicate argument ${flag}`);
    result[key] = argv[++at];
  }
  if (result.child !== null && !['1', '3'].includes(result.child)) throw Error('--child must be 1 or 3');
  if (result.child === null && !result.out) throw Error('Required: --out <json> (or --out -)');
  return result;
}

function moduleList(registry, requested) {
  const entries = Object.entries(registry.LM_MODULES).sort(([a], [b]) => compare(a, b));
  for (const [name, file] of entries) {
    if (!/^[a-zA-Z0-9_-]+$/.test(name) || (file !== null && (typeof file !== 'string' || !/^(?:[\w-]+\/)*[\w.-]+\.js$/.test(file) || file.split('/').includes('..')))) {
      throw Error('Invalid builder registry entry');
    }
  }
  const names = requested === null ? entries.map(([name]) => name) : requested.split(',');
  if (!names.length || names.some(name => !name || !Object.hasOwn(registry.LM_MODULES, name)) || new Set(names).size !== names.length) throw Error('Unknown, empty or duplicate --modules entry');
  const wanted = new Set(names);
  return entries.filter(([name]) => wanted.has(name)).map(([module, file]) => ({ module, file, optIn: registry.LM_OPT_IN.includes(module) }));
}

function materialMetadata(builder, buffer) {
  const source = builder.custom.get(buffer.mk)?.m;
  const metadata = { source: source ? 'custom' : 'unmaterialized-kit',
    side: source ? ['FRONT_SIDED', 'BACK_SIDED', 'DOUBLE_SIDED'][source.side] ?? null : null,
    alphaTest: Number.isFinite(source?.alphaTest) ? source.alphaTest : null,
    opacity: Number.isFinite(source?.opacity) ? source.opacity : null,
    transparent: typeof source?.transparent === 'boolean' ? source.transparent : null,
    nearR: buffer.bk === 'near' && Number.isFinite(builder.nearR) ? builder.nearR : null };
  if (buffer.e?.length) {
    let low = Infinity, high = -Infinity;
    for (let at = 1; at < buffer.e.length; at += 2) if (Number.isFinite(buffer.e[at])) { low = Math.min(low, buffer.e[at]); high = Math.max(high, buffer.e[at]); }
    if (Number.isFinite(low)) metadata.coverageRange = [low, high];
  }
  return metadata;
}

async function childCensus(rootURL, opt) {
  const root = fileURLToPath(rootURL), tier = Number(opt.child);
  process.env.HP_TIER = String(tier);
  // Same preload/terrain/context as lm_check; its worker marker suppresses the
  // index's eager active-module imports. No scene, flush, cache or world boot.
  globalThis.__LM_WORKER = true;
  await import(new URL('tests/net/register.mjs', rootURL));
  const denied = () => { throw Error('CPU face census forbids network, assets, workers and WebGL'); };
  globalThis.fetch = denied;
  globalThis.XMLHttpRequest = globalThis.WebSocket = globalThis.Worker = class { constructor() { denied(); } };
  const createElement = document.createElement.bind(document);
  document.createElement = tag => {
    if (tag !== 'canvas') return denied();
    const canvas = createElement(tag), getContext = canvas.getContext.bind(canvas);
    canvas.getContext = kind => kind === '2d' ? getContext(kind) : denied();
    return canvas;
  };
  document.createElementNS = denied;
  console.log = console.info = (...args) => console.error(...args);
  const registry = await import(new URL('js/lm/registry.js', rootURL));
  const list = moduleList(registry, opt.modules);
  const { makeCtx, TARGETS } = await import(new URL('js/lm/index.js', rootURL));
  const terrain = await import(new URL('js/terrain.js', rootURL));
  const attempts = [], rows = [];
  for (const entry of list) {
    const attempt = { tier, ...entry, status: entry.file ? 'OK' : 'NO_BUILDER', buildInvocations: 0,
      builders: 0, buffers: 0, rawTris: entry.file ? 0 : null };
    let pending = null;
    if (entry.file) {
      try {
        const mod = (await import(new URL('js/lm/' + entry.file, rootURL))).default;
        const world = { lmMasses: [], facadeMats: [], roadNet: null };
        const { k, pend } = makeCtx(entry.module, TARGETS[mod.target || entry.module],
          { world, LAND_H: 2, groundHeightNoDeck: terrain.groundHeightNoDeck }, null);
        pending = pend;
        attempt.buildInvocations++;
        await mod.build(k);
      } catch (error) {
        attempt.status = 'BUILD_ERROR'; attempt.rawTris = null; attempt.message = cleanMessage(error, root);
      }
      let observedRawTris = 0;
      if (pending) {
        attempt.builders = pending.builders.length;
        try {
          for (let builder = 0; builder < pending.builders.length; builder++) {
            const B = pending.builders[builder];
            for (const [, buffer] of B.bufs) {
              const audit = auditFaces(buffer);
              attempt.buffers++; observedRawTris += audit.rawTris;
              rows.push({ tier, module: entry.module, file: entry.file, material: buffer.mk, band: buffer.bk,
                builder, metadata: materialMetadata(B, buffer), audit });
            }
          }
        } catch (error) {
          attempt.auditMessage = cleanMessage(error, root);
          if (attempt.status === 'OK') attempt.status = 'AUDIT_ERROR';
        }
      }
      if (attempt.status === 'OK') attempt.rawTris = observedRawTris;
      else { attempt.rawTris = null; if (attempt.buffers) attempt.observedRawTris = observedRawTris; }
    }
    attempts.push(attempt);
  }
  const { createHash } = await import('node:crypto');
  const body = JSON.stringify({ schema: FACE_CENSUS_SCHEMA, tier, modules: list, attempts, rows });
  const bytes = Buffer.byteLength(body);
  if (bytes > CHILD_OUTPUT_BYTES - 128) throw Error('Child serialized output exceeds 512 MiB');
  process.stdout.write(`${FRAME} ${bytes} ${createHash('sha256').update(body).digest('hex')}\n${body}\n`);
}

function parseFrame(stdout, hash, tier, list) {
  const lineEnd = stdout.indexOf(10);
  if (lineEnd < 0) throw Error('Missing child frame header');
  const header = new RegExp(`^${FRAME} (\\d+) ([a-f0-9]{64})$`).exec(stdout.subarray(0, lineEnd).toString('utf8'));
  if (!header) throw Error('Invalid child frame header');
  const length = Number(header[1]);
  if (!Number.isSafeInteger(length) || length > CHILD_OUTPUT_BYTES || stdout.length !== lineEnd + 1 + length + 1 || stdout.at(-1) !== 10) throw Error('Invalid child frame length');
  const body = stdout.subarray(lineEnd + 1, -1);
  if (hash(body) !== header[2]) throw Error('Invalid child frame hash');
  const data = JSON.parse(body.toString('utf8'));
  if (data.schema !== FACE_CENSUS_SCHEMA || data.tier !== tier || JSON.stringify(data.modules) !== JSON.stringify(list)
    || !Array.isArray(data.attempts) || data.attempts.length !== list.length || !Array.isArray(data.rows)) throw Error('Incomplete child module coverage');
  for (let at = 0; at < list.length; at++) {
    const expected = list[at], attempt = data.attempts[at];
    if (!attempt || attempt.tier !== tier || attempt.module !== expected.module || attempt.file !== expected.file || attempt.optIn !== expected.optIn
      || !['OK', 'BUILD_ERROR', 'AUDIT_ERROR', 'NO_BUILDER'].includes(attempt.status)
      || (attempt.status === 'OK' && (attempt.buildInvocations !== 1 || !Number.isFinite(attempt.rawTris)))
      || (attempt.status !== 'OK' && attempt.rawTris !== null)
      || (attempt.status === 'BUILD_ERROR' && typeof attempt.message !== 'string')) throw Error('Invalid child attempt row');
    const buffers = data.rows.filter(row => row.module === expected.module);
    if (buffers.length !== attempt.buffers || (attempt.status === 'OK' && buffers.reduce((sum, row) => sum + row.audit.rawTris, 0) !== attempt.rawTris)) throw Error('Incomplete child buffer coverage');
  }
  for (const row of data.rows) {
    const entry = list.find(entry => entry.module === row.module);
    if (!entry || row.tier !== tier || row.file !== entry.file || typeof row.material !== 'string' || typeof row.band !== 'string'
      || !Number.isInteger(row.builder) || row.builder < 0 || !row.audit || !row.audit.validation || !row.audit.examples
      || CATEGORIES.some(key => !Number.isInteger(row.audit.counts?.[key]) || row.audit.counts[key] < 0)
      || CATEGORIES.reduce((sum, key) => sum + row.audit.counts[key], 0) !== Math.floor(row.audit.indexCount / 3)) throw Error('Invalid child buffer row');
  }
  return data;
}

function rankFindings(attempts, buckets) {
  const kinds = ['CHILD_ERROR', 'AUDIT_ERROR', 'BUILD_ERROR', 'NO_BUILDER', 'invalidIndex', 'invalidPosition', 'numericOverflow', 'invalidNormal', 'zeroNormal', 'degenerate', 'opposed', 'ambiguous', 'validation'];
  const findings = [];
  for (const row of attempts) if (row.status !== 'OK' || row.auditMessage) findings.push({ kind: row.status === 'OK' ? 'AUDIT_ERROR' : row.status,
    tier: row.tier, module: row.module, file: row.file, ...(row.message ? { message: row.message } : {}), ...(row.auditMessage ? { auditMessage: row.auditMessage } : {}) });
  for (const bucket of buckets) {
    for (const kind of CATEGORIES) if (kind !== 'aligned' && bucket.counts[kind]) findings.push({ kind,
      tier: bucket.tier, module: bucket.module, material: bucket.material, band: bucket.band,
      count: bucket.counts[kind], examples: bucket.examples[kind] });
    const invalidBuffers = bucket.buffers.filter(buffer => buffer.validation);
    if (invalidBuffers.length) findings.push({ kind: 'validation', tier: bucket.tier, module: bucket.module,
      material: bucket.material, band: bucket.band, count: invalidBuffers.length, builders: invalidBuffers.map(buffer => buffer.builder) });
  }
  findings.sort((a, b) => compare(kinds.indexOf(a.kind), kinds.indexOf(b.kind)) || compare(b.count || 0, a.count || 0)
    || compare(a.tier, b.tier) || compare(a.module, b.module) || compare(a.material || '', b.material || '') || compare(a.band || '', b.band || ''));
  return findings.map((row, at) => ({ rank: at + 1, ...row }));
}

async function main() {
  const rootURL = new URL('../../../', import.meta.url), root = fileURLToPath(rootURL).replace(/[\\/]$/, '');
  try {
    const opt = options(process.argv.slice(2));
    if (opt.child !== null) { await childCensus(rootURL, opt); return; }
    const { spawnSync } = await import('node:child_process');
    const fs = await import('node:fs');
    const { createHash } = await import('node:crypto');
    const hash = value => createHash('sha256').update(value).digest('hex');
    const registry = await import(new URL('js/lm/registry.js', rootURL));
    const list = moduleList(registry, opt.modules);
    const files = [...new Set(['js/lm/registry.js', 'js/lm/index.js', 'js/lm/kit.js', 'js/terrain.js',
      'tests/net/register.mjs', 'tests/net/loader.mjs', 'tests/net/stubs/device.js', 'tools/lm_check.mjs',
      'tools/qa/mac/lm_face_census.mjs', ...list.filter(entry => entry.file).map(entry => 'js/lm/' + entry.file)])].sort();
    const sources = Object.fromEntries(files.map(file => [file, hash(fs.readFileSync(new URL(file, rootURL)))]));
    const attempts = [], rows = [];
    let complete = true;
    for (const tier of [1, 3]) {
      const child = spawnSync(process.execPath, ['--import', new URL('tests/net/register.mjs', rootURL).href,
        fileURLToPath(import.meta.url), '--child', String(tier), '--modules', list.map(entry => entry.module).join(',')],
      { cwd: root, env: { ...process.env, HP_TIER: String(tier) }, timeout: CHILD_DEADLINE_MS,
        killSignal: 'SIGKILL', maxBuffer: CHILD_OUTPUT_BYTES, stdio: ['ignore', 'pipe', 'pipe'] });
      try {
        if (child.error || child.status !== 0) throw Error(child.error?.code === 'ETIMEDOUT' ? 'Child exceeded 180s deadline'
          : child.error ? `Child failed: ${child.error.code || child.error.message}` : `Child exited ${child.status ?? child.signal}`);
        if (!child.stdout?.length || child.stdout.length + (child.stderr?.length || 0) > CHILD_OUTPUT_BYTES) throw Error('Missing or oversized child output');
        const data = parseFrame(child.stdout, hash, tier, list);
        attempts.push(...data.attempts); rows.push(...data.rows);
        if (data.attempts.some(row => row.status === 'AUDIT_ERROR' || row.auditMessage)) complete = false;
      } catch (error) {
        complete = false;
        for (const entry of list) attempts.push({ tier, ...entry, status: 'CHILD_ERROR', rawTris: null, message: cleanMessage(error, root) });
      }
    }
    for (const file of files) if (sources[file] !== hash(fs.readFileSync(new URL(file, rootURL)))) throw Error(`Source changed during census: ${file}`);
    const buckets = summarizeFaces(rows);
    const report = { schema: FACE_CENSUS_SCHEMA, sources,
      tolerances: { degenerate: 'crossLengthSquared <= max(1e-24, bboxDiagonal^4 * 1e-24)', opposed: 'normalizedDot < -0.05', aligned: 'normalizedDot > 0.05',
        ambiguous: '-0.05 <= normalizedDot <= 0.05', authoredNormal: 'Normalize the mean of the three authored normals; zero and nonfinite normals are separate categories',
        purpose: 'Engineering diagnostics, not owner look or geometry gates; an opposed decorative card is a finding, not automatically a model defect' },
      virtual: { webgl: false, worldBoot: false, network: false, assetPayload: false,
        context: 'tests/net/register.mjs + lm_check makeCtx/terrain setup; no flush or live cache',
        metadata: 'Custom materials are inspected directly; unmaterialized kit material side/alpha stay unknown; nearR and vertex coverage are retained when available' },
      limits: { childDeadlineMs: CHILD_DEADLINE_MS, childOutputBytes: CHILD_OUTPUT_BYTES, reportBytes: REPORT_BYTES },
      complete, modules: list, tiers: [1, 3], attempts, buckets,
      examples: { limit: EXAMPLE_LIMIT, truncated: buckets.some(bucket => CATEGORIES.some(key => key !== 'aligned' && bucket.counts[key] > (bucket.examples[key]?.length || 0))), sizeReduction: false },
      findings: rankFindings(attempts, buckets) };
    let json = JSON.stringify(report) + '\n';
    if (Buffer.byteLength(json) > REPORT_BYTES) {
      report.examples = { limit: 3, truncated: true, sizeReduction: true };
      for (const bucket of report.buckets) for (const key of Object.keys(bucket.examples)) bucket.examples[key] = bucket.examples[key].slice(0, 3);
      report.findings = rankFindings(attempts, buckets);
      json = JSON.stringify(report) + '\n';
    }
    if (Buffer.byteLength(json) > REPORT_BYTES) throw Error('Report exceeds 256 KiB even with three examples; no rows dropped');
    if (opt.out === '-') process.stdout.write(json);
    else {
      fs.writeFileSync(path.resolve(opt.out), json);
      console.log(`FACE_CENSUS complete=${complete} attempts=${attempts.length} buckets=${buckets.length} bytes=${Buffer.byteLength(json)} findings=${report.findings.length}`);
    }
    process.exitCode = complete ? 0 : 2;
  } catch (error) {
    console.error('FACE_CENSUS ' + cleanMessage(error, root)); process.exitCode = 2;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) await main();
