import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { deflateRawSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';

const id = row => typeof row.view === 'string' ? row.view : row.view.id;
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');
const median = values => {
  const s = [...values].sort((a, b) => a - b), m = Math.floor(s.length / 2);
  return s.length ? s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2 : 0;
};
const p90 = values => [...values].sort((a, b) => a - b)[Math.max(0, Math.ceil(values.length * .9) - 1)] ?? 0;
const round = n => Math.round(n * 1e6) / 1e6;
function indexed(run) {
  const rows = new Map();
  for (const row of run.rows) {
    if (!id(row) || rows.has(id(row))) throw Error('Missing or duplicate view');
    rows.set(id(row), row);
  }
  return rows;
}
function aligned(a, b) {
  const x = indexed(a), y = indexed(b);
  if (x.size !== y.size || [...x.keys()].some(k => !y.has(k))) throw Error('Census view sets differ');
  return [...x].map(([key, row]) => [key, row, y.get(key)]);
}
function metricValue(row, metric) {
  const [part, field] = metric.split('.');
  if (!['shadow', 'main'].includes(part) || !['calls', 'triangles'].includes(field)) throw Error(`Unknown gate metric: ${metric}`);
  const value = (part === 'shadow' ? row.shadow.pass : row.main)[field];
  if (!Number.isFinite(value)) throw Error(`Invalid gate metric: ${metric}`);
  return value;
}

export function noiseEnvelope(a, b) {
  return aligned(a, b).map(([view, x, y]) => {
    const diff = part => Object.fromEntries(['calls', 'triangles'].map(k => [k, Math.abs(metricValue(y, `${part}.${k}`) - metricValue(x, `${part}.${k}`))]));
    const keys = [...new Set([...Object.keys(x.shadow.buckets), ...Object.keys(y.shadow.buckets)])].sort();
    return { view, shadow: diff('shadow'), main: diff('main'), buckets: Object.fromEntries(keys.map(k => [k, Math.abs((y.shadow.buckets[k]?.tris || 0) - (x.shadow.buckets[k]?.tris || 0))])) };
  });
}

export function gateView({ base, repeat, exp }, metric) {
  if (id(base) !== id(repeat) || id(base) !== id(exp)) throw Error('Gate view mismatch');
  const delta = metricValue(exp, metric) - metricValue(base, metric);
  const noise = Math.abs(metricValue(repeat, metric) - metricValue(base, metric));
  return Math.abs(delta) <= noise ? 'noise' : delta < 0 ? 'better' : 'worse';
}

const rules = {
  R_small: { note: 'Upper bound: non-instanced radius < 0.5 m; live rule exclusions are not modelled.', select: b => !b.instanced && b.radiusB < 2 },
  R_tex1: { note: 'Radius < 1 shadow texel; instanced radii are local geometry proxies.', select: b => b.texelB < 1 },
  R_tex2: { note: 'Radius < 2 shadow texels; instanced radii are local geometry proxies.', select: b => b.texelB < 2 },
  R_tex4: { note: 'Radius < 4 shadow texels; instanced radii are local geometry proxies.', select: b => b.texelB < 3 },
  R_rim: { note: 'ndc >= 0.75: visual risk at the box rim.', select: b => b.ndcB >= 3 },
  R_inst: { note: 'Instanced local geometry proxy radius < 0.5 m; no per-instance extent inference.', select: b => b.instanced && b.radiusB < 2 },
};
export function projectRules(run) {
  return Object.fromEntries(Object.entries(rules).map(([name, rule]) => {
    const views = run.rows.map(row => {
      const removed = Object.values(row.shadow.buckets).filter(rule.select).reduce((s, b) => ({ calls: s.calls + b.calls, triangles: s.triangles + b.tris }), { calls: 0, triangles: 0 });
      return { view: id(row), ...removed, share: row.shadow.pass.triangles ? removed.triangles / row.shadow.pass.triangles : 0 };
    });
    const stats = fn => Object.fromEntries(['calls', 'triangles', 'share'].map(k => [k, fn(views.map(v => v[k]))]));
    return [name, { note: rule.note, views, median: stats(median), p90: stats(p90) }];
  }));
}

function groupsFor(row) {
  const groups = new Map();
  for (const b of Object.values(row.shadow.buckets)) {
    const key = `${b.subsystem}|${b.prefix}`, v = groups.get(key) || { calls: 0, triangles: 0 };
    v.calls += b.calls; v.triangles += b.tris; groups.set(key, v);
  }
  return groups;
}
function validate(run) {
  if (run.schema !== 'hp.gfx.shadow-census/1' || !run.completed || run.errors?.length || run.fatal) throw Error('Incomplete or failed shadow census');
  indexed(run);
  for (const row of run.rows) {
    const sum = Object.values(row.shadow.buckets).reduce((s, b) => ({ calls: s.calls + b.calls, triangles: s.triangles + b.tris }), { calls: 0, triangles: 0 });
    if (sum.calls !== row.shadow.pass.calls || sum.triangles !== row.shadow.pass.triangles) throw Error(`Unreconciled shadow view: ${id(row)}`);
    if (row.shadow.stateHash.before !== row.shadow.stateHash.after) throw Error(`Mutated shadow view: ${id(row)}`);
  }
}

export function summarize({ a, a2, d }) {
  for (const run of [a, a2, d]) validate(run);
  aligned(a, a2); aligned(a, d);
  if (a.rows.length !== 24) throw Error('Summary requires 24 complete views per run');
  if ([a2, d].some(run => run.baseSha !== a.baseSha)) throw Error('Census base SHAs differ');
  const envelope = noiseEnvelope(a, a2), envById = new Map(envelope.map(v => [v.view, v]));
  const aGroups = a.rows.map(groupsFor), allGroups = [...new Set(aGroups.flatMap(g => [...g.keys()]))].sort();
  const medianShadowTris = median(a.rows.map(r => r.shadow.pass.triangles));
  const top15 = allGroups.map(key => ({ key,
    medianTris: median(aGroups.map(g => g.get(key)?.triangles || 0)),
    medianCalls: median(aGroups.map(g => g.get(key)?.calls || 0)),
  })).sort((x, y) => y.medianTris - x.medianTris || (x.key < y.key ? -1 : x.key > y.key ? 1 : 0)).slice(0, 15);
  const groupKeys = [...top15.map(g => g.key), '(other groups)'];
  const runs = Object.fromEntries(Object.entries({ a, a2, d }).map(([name, run]) => [name, {
    completed: run.completed, tier: run.tier ?? null, gpu: run.gpu ?? null, chromium: run.chromium ?? null,
    rows: run.rows.map(row => {
      const g = groupsFor(row), sums = groupKeys.slice(0, -1).map((key, i) => [i, g.get(key)?.calls || 0, g.get(key)?.triangles || 0]);
      const other = [...g].filter(([key]) => !groupKeys.includes(key)).reduce((s, [, v]) => [15, s[1] + v.calls, s[2] + v.triangles], [15, 0, 0]);
      return { view: id(row), main: row.main, full: row.full, shadow: row.shadow.pass, stateUnchanged: true,
        groups: [...sums, other].filter(([, calls, tris]) => calls || tris) };
    }),
  }]));
  const projections = projectRules(a);
  for (const projection of Object.values(projections)) {
    projection.aboveNoiseViews = projection.views.filter(v => v.triangles > envById.get(v.view).shadow.triangles).length;
    projection.medianShadowShare = medianShadowTris ? projection.median.triangles / medianShadowTris : 0;
    projection.verdict = projection.aboveNoiseViews >= 20 && projection.medianShadowShare >= .05 ? 'material' : 'not material';
    projection.views = projection.views.map(v => ({ ...v, share: round(v.share) }));
    projection.median.share = round(projection.median.share); projection.p90.share = round(projection.p90.share);
    projection.medianShadowShare = round(projection.medianShadowShare);
  }
  const repeat = indexed(a2), experiment = indexed(d);
  const views = a.rows.map(base => {
    const view = id(base), rep = repeat.get(view), exp = experiment.get(view);
    return { view, calls: gateView({ base, repeat: rep, exp }, 'shadow.calls'), triangles: gateView({ base, repeat: rep, exp }, 'shadow.triangles'),
      deltaCalls: exp.shadow.pass.calls - base.shadow.pass.calls, deltaTriangles: exp.shadow.pass.triangles - base.shadow.pass.triangles,
      dietShadow: exp.dietShadow ?? null, R_small: projections.R_small.views.find(v => v.view === view).triangles };
  });
  const stats = field => ({ ...Object.fromEntries(['better', 'worse', 'noise'].map(k => [k, views.filter(v => v[field] === k).length])),
    medianDelta: median(views.map(v => v[field === 'calls' ? 'deltaCalls' : 'deltaTriangles'])) });
  const result = {
    schema: 'hp.gfx.shadow-attrib/1',
    inputs: { baseSha: a.baseSha, ...Object.fromEntries(Object.entries({ a, a2, d }).map(([name, run]) => [name, { sha256: run.inputSha256 || sha256(JSON.stringify(run)) }])) },
    note: 'Per forced shadow refresh; draw/triangle counts only, no FPS or GPU timing claim. D includes QA merges and live smallCasterRule.',
    buckets: { key: 'subsystem|prefix|type|instanced|radiusB|texelB|ndcB', intervals: 'lower inclusive, upper exclusive; indices start at zero',
      radius: [0, .25, .5, 1, 2, 5, 10, 25, 'inf'], texels: [0, 1, 2, 4, 8, 'inf'], ndc: [0, .25, .5, .75, 1, 'inf'], instanced: 'local geometry proxy' },
    groupKeys, runs,
    envelope: { views: envelope.map(({ buckets, ...totals }) => totals),
      bucketTris: { encoding: 'deflate-raw/base64 of JSON [{view,buckets}]; includes zero deltas and the union of A/A2 keys',
        data: deflateRawSync(Buffer.from(JSON.stringify(envelope.map(({ view, buckets }) => ({ view, buckets })))), { level: 9 }).toString('base64') } },
    top15: top15.map(g => ({ ...g, share: medianShadowTris ? round(g.medianTris / medianShadowTris) : 0 })),
    threshold: { status: 'PROPOSAL: reporting threshold, not production approval', views: '>=20/24 strictly above same-view A/A2 shadow triangle envelope', median: '>=5% of median A shadow triangles', medianShadowTris },
    projections, measuredD: { calls: stats('calls'), triangles: stats('triangles'), views },
  };
  if (Buffer.byteLength(JSON.stringify(result)) > 65535) throw Error('Shadow summary exceeds 64 KB');
  return result;
}

export function main(argv = process.argv.slice(2)) {
  const arg = key => { const i = argv.indexOf(`--${key}`); if (i < 0 || !argv[i + 1]) throw Error(`Missing --${key}`); return argv[i + 1]; };
  const inputs = Object.fromEntries(['a', 'a2', 'd'].map(name => {
    const bytes = fs.readFileSync(arg(name));
    return [name, { ...JSON.parse(bytes), inputSha256: sha256(bytes) }];
  }));
  const out = arg('out'), result = summarize(inputs);
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, JSON.stringify(result) + '\n');
  console.log(`SHADOW_ATTRIB views=24 runs=3 bytes=${fs.statSync(out).size} sha256=${sha256(fs.readFileSync(out))}`);
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
