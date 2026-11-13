#!/usr/bin/env node
// Node-only: --tier N --json F. No renderer, browser, network or GPU claim.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import {register} from 'node:module';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
register('../cityx_node_loader.mjs', import.meta.url);
const {buildDosonCell, createDosonResources} = await import('../../js/doson.js');
const {dosonBudget, dosonSelect} = await import('../../js/doson_loader.js');
const {cityxBudget} = await import('../../js/cityx_policy.js');
const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const METRICS = ['triangles', 'calls', 'bytes'];
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const read = file => JSON.parse(fs.readFileSync(file, 'utf8'));
const drain = iterator => {let r; do {r = iterator.next();} while (!r.done); return r.value;};

// Run the production worker's complete fetch/gunzip/JSON/buffer decode path
// in an isolated self context. The only injected boundary is local-file IO.
export function createProbeDecoder(directory) {
  let serial = 0;
  const context = {Float32Array, Uint32Array, Uint8Array, Int8Array, AbortController,
    Response, Blob, DecompressionStream, TextDecoder, atob,
    fetch: async (url, {signal}) => {
      if (signal.aborted) throw new DOMException('cancelled', 'AbortError');
      return new Response(fs.readFileSync(fileURLToPath(url)));
    },
  };
  context.self = context;
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'js/cityx_worker.js'), 'utf8'), context);
  return async tile => {
    let result, error;
    context.postMessage = message => {
      if (message.error) error = Object.assign(Error(message.error), {code: message.code});
      if (message.tile) result = message.tile;
    };
    await context.onmessage({data: {id: ++serial, url: pathToFileURL(path.join(directory, tile.file)).href}});
    if (error || !result) throw Error(`CITYX decode ${tile.key}: ${error?.message || 'no decoded tile'}`);
    return result;
  };
}
const sum = (selected, actual) => {
  const used = {cells: selected.length, triangles: 0, calls: 0, bytes: 0};
  for (const tile of selected) for (const k of METRICS) used[k] += actual.get(tile.key)[k];
  return used;
};
function checkSample(selected, actual, limits, label) {
  if (!selected.length) throw Error(`DOSON uncovered ${label}`);
  const used = sum(selected, actual);
  for (const k of ['cells', ...METRICS]) if (used[k] > limits[k]) throw Error(`DOSON ${label} total ${k} exceeds budget`);
  for (const tile of selected) for (const k of METRICS) if (actual.get(tile.key)[k] > limits.perCell[k]) throw Error(`DOSON ${label} ${tile.key} exceeds perCell.${k}`);
  return used;
}
export async function probe(tier, directory = path.join(ROOT, 'content/doson')) {
  const manifest = read(path.join(directory, 'manifest.json')), sidecar = read(path.join(directory, 'budget.json'));
  const limits = dosonBudget(tier, manifest, sidecar), city = cityxBudget(tier), p = sidecar.profiles[`T${tier}`];
  const binding = Object.fromEntries(Object.entries({cells: 'residentCells', triangles: 'triangles', calls: 'calls', bytes: 'bytes', radius: 'radiusM'})
    .map(([key, source]) => [key, p[source] === city[key] ? 'equal' : p[source] < city[key] ? 'sidecar' : 'cityx']));
  binding.sliceMs = 'cityx'; binding.perCell = 'sidecar';
  const resources = createDosonResources(), decode = createProbeDecoder(directory), cells = [], actual = new Map();
  try {
    for (const tile of manifest.cells) {
      const packed = fs.readFileSync(path.join(directory, tile.file));
      if (packed.length !== tile.bytes || sha(packed) !== tile.sha256) throw Error(`DOSON integrity ${tile.key}`);
      const data = await decode(tile);
      if (data.key !== tile.key || data.schema !== 'hp.doson.cell/1') throw Error(`DOSON decoded identity ${tile.key}`);
      const built = drain(buildDosonCell(tile, data, tier, resources));
      try {
        const {cost} = built; actual.set(tile.key, cost);
        cells.push({key: tile.key, ...cost, manifestCost: tile.tier[`T${tier}`], overPerCell: METRICS.some(k => cost[k] > limits.perCell[k]),
          delta: Object.fromEntries(METRICS.map(k => [k, cost[k] - tile.tier[`T${tier}`][k]]))});
      } finally {built.value.dispose();}
    }
    if (!Array.isArray(manifest.corridor?.samples) || !manifest.corridor.samples.length) throw Error('manifest.json: corridor.samples');
    manifest.corridor.samples.forEach((sample, i) => {
      if (!Number.isFinite(sample.s)) throw Error(`manifest.json: corridor.samples.${i}.s`);
      for (const k of [0, 1]) if (!Number.isFinite(sample.median?.[k])) throw Error(`manifest.json: corridor.samples.${i}.median.${k}`);
    });
    const corridor = manifest.corridor.samples.filter(p => Math.abs(p.s / 50 - Math.round(p.s / 50)) < 1e-8);
    if (!corridor.length || corridor[0].s !== 0) throw Error('manifest.json: corridor.samples has no 50 m path');
    const endpoint = manifest.corridor.samples.at(-1);
    if (endpoint.s > corridor.at(-1).s) corridor.push(endpoint);
    const samples = [], residentMaxima = {cells: 0, triangles: 0, calls: 0, bytes: 0}, statelessMaxima = {...residentMaxima};
    let resident = new Set(), minResident = Infinity, strictSubsets = 0;
    const t1 = dosonBudget(1, manifest, sidecar), t3 = dosonBudget(3, manifest, sidecar);
    for (const sample of corridor) {
      const player = {x: sample.median[0], y: 2, z: sample.median[1]};
      const selected = dosonSelect(manifest.cells, player, player, tier, resident, undefined, limits);
      const stateless = dosonSelect(manifest.cells, player, player, tier, new Set(), undefined, limits);
      const used = checkSample(selected, actual, limits, `${sample.s}m`), fresh = checkSample(stateless, actual, limits, `stateless ${sample.s}m`);
      resident = new Set(selected.map(t => t.key)); minResident = Math.min(minResident, selected.length);
      for (const key of Object.keys(residentMaxima)) {residentMaxima[key] = Math.max(residentMaxima[key], used[key]); statelessMaxima[key] = Math.max(statelessMaxima[key], fresh[key]);}
      const low = dosonSelect(manifest.cells, player, player, 1, new Set(), undefined, t1).map(t => t.key);
      const high = dosonSelect(manifest.cells, player, player, 3, new Set(), undefined, t3).map(t => t.key);
      if (!low.length || !low.every(key => high.includes(key))) throw Error(`DOSON T1 is not a subset of T3 at ${sample.s}m`);
      if (low.length < high.length) strictSubsets++;
      samples.push({s: sample.s, position: [player.x, player.z], keys: [...resident], ...used, stateless: {keys: stateless.map(t => t.key), ...fresh}, t1: low, t3: high});
    }
    resources.dispose();
    if (Object.values(resources.stats()).some(Boolean)) throw Error('DOSON resources retained after probe');
    return {schema: 'hp.doson.m1c.probe/1', tier, decoder: 'js/cityx_worker.js (native gzip DecompressionStream)', cellCount: cells.length,
      manifestSha256: sha(fs.readFileSync(path.join(directory, 'manifest.json'))), budgetSha256: sha(fs.readFileSync(path.join(directory, 'budget.json'))),
      dosonBudget: limits, binding, cells, sampleStepM: 50, sampleCount: samples.length, minResident, residentMaxima, statelessMaxima,
      t1SubsetT3: true, strictSubsets, samples, disposed: resources.stats()};
  } finally {resources.dispose();}
}
async function main(args) {
  let tier, output;
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--tier') tier = Number(args[++i]);
    else if (args[i] === '--json') output = args[++i];
    else throw Error(`Unknown argument ${args[i]}`);
  }
  if (!Number.isInteger(tier) || tier < 0 || tier > 3 || !output) throw Error('Usage: m1c_probe.mjs --tier N --json F');
  const result = await probe(tier); fs.writeFileSync(output, JSON.stringify(result, null, 2) + '\n');
  console.log(JSON.stringify({tier, cells: result.cellCount, samples: result.sampleCount, minResident: result.minResident, maxima: result.residentMaxima}));
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main(process.argv.slice(2)).catch(error => {console.error(error.message); process.exitCode = 1;});
