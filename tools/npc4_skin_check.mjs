#!/usr/bin/env node
// A2GF: independent, bidirectional nearest-vertex distances in animated world
// space. No rasterizer, texture decoder, animation resampling or GPU required.
import fs from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { gzipSync, gunzipSync } from 'node:zlib';
import { Matrix4, Quaternion, Vector3 } from '../lib/three.core.js';
import { readGlb } from './lib/glb_io.mjs';
import { accessorData, headVertexMask } from './npc4_lite_geom.mjs';
import { VARIANTS, sha256 } from './npc4_lite_rebuild.mjs';

export function nearestDistances(source, target) {
  if (!source.length || !target.length || source.length % 3 || target.length % 3) throw new Error('Empty/invalid point set');
  const build = (ids, depth = 0) => {
    if (!ids.length) return null;
    const axis = depth % 3; ids.sort((a, b) => target[a * 3 + axis] - target[b * 3 + axis]);
    const mid = ids.length >> 1;
    return { id: ids[mid], axis, left: build(ids.slice(0, mid), depth + 1), right: build(ids.slice(mid + 1), depth + 1) };
  };
  const tree = build(Array.from({ length: target.length / 3 }, (_, i) => i));
  return Float64Array.from({ length: source.length / 3 }, (_, i) => {
    let best = Infinity;
    const visit = node => {
      if (!node) return;
      let d = 0; for (let k = 0; k < 3; k++) d += (source[i * 3 + k] - target[node.id * 3 + k]) ** 2;
      best = Math.min(best, d);
      const delta = source[i * 3 + node.axis] - target[node.id * 3 + node.axis];
      visit(delta < 0 ? node.left : node.right);
      if (delta * delta < best) visit(delta < 0 ? node.right : node.left);
    };
    visit(tree); return Math.sqrt(best);
  });
}
export function distanceSummary(distances, height) {
  if (!distances.length || !(height > 0) || !Number.isFinite(height)) throw new Error('Invalid distance population/height');
  const values = Array.from(distances).sort((a, b) => a - b);
  if (values.some(v => !Number.isFinite(v) || v < 0)) throw new Error('Invalid distance');
  return { count: values.length, p95Pct: 100 * values[Math.ceil(values.length * .95) - 1] / height, maxPct: 100 * values.at(-1) / height };
}
export function assertHeadDistance(summary, limitPct = 1) {
  if (!summary?.count || !Number.isFinite(summary.p95Pct) || summary.p95Pct > limitPct)
    throw new Error(`Head full→lite p95 ${summary?.p95Pct}% exceeds ${limitPct}% or is unmeasured`);
}

export async function prepareSkin(glb) {
  const p = glb.json.meshes[0].primitives[0], skin = glb.json.skins[0];
  if (!skin || glb.json.meshes.length !== 1 || glb.json.meshes[0].primitives.length !== 1) throw new Error('Expected one skinned primitive');
  const positions = await accessorData(glb, p.attributes.POSITION), groups = [];
  for (const key of Object.keys(p.attributes).filter(k => /^JOINTS_\d+$/.test(k))) groups.push({
    joints: await accessorData(glb, p.attributes[key]), weights: await accessorData(glb, p.attributes[key.replace('JOINTS_', 'WEIGHTS_')]),
  });
  // GLTFLoader calls SkinnedMesh.normalizeSkinWeights() on its float32
  // attribute before rendering. Mirror that operation, including float32
  // rounding, so the measurement agrees with the actual game loader.
  if (groups.length !== 1) throw new Error('Runtime comparison supports exactly JOINTS_0/WEIGHTS_0');
  const weights = groups[0].weights;
  for (let i = 0; i < weights.length; i += 4) {
    const sum = Math.abs(weights[i]) + Math.abs(weights[i + 1]) + Math.abs(weights[i + 2]) + Math.abs(weights[i + 3]);
    for (let k = 0; k < 4; k++) weights[i + k] = sum ? Math.fround(weights[i + k] / sum) : Number(k === 0);
  }
  const inverse = skin.inverseBindMatrices == null ? null : await accessorData(glb, skin.inverseBindMatrices);
  const bind = skin.joints.map((_, i) => inverse ? new Matrix4().fromArray(inverse, i * 16) : new Matrix4());
  const animations = await Promise.all((glb.json.animations ?? []).map(async a => ({ name: a.name, channels: await Promise.all(a.channels.map(async c => {
    const s = a.samplers[c.sampler]; if (!['LINEAR', 'STEP'].includes(s.interpolation ?? 'LINEAR')) throw new Error('Unsupported animation interpolation');
    if (!['translation', 'rotation', 'scale'].includes(c.target.path)) throw new Error('Animated morph requires separate sampler');
    return { ...c.target, interpolation: s.interpolation ?? 'LINEAR', times: await accessorData(glb, s.input), values: await accessorData(glb, s.output) };
  })) })));
  return { glb, positions, groups, bind, animations, head: await headVertexMask(glb) };
}

export function posedVertices(data, clip, time = 0) {
  const { glb, positions, groups, bind } = data, nodes = glb.json.nodes, state = nodes.map(n => ({
    translation: [...(n.translation ?? [0, 0, 0])], rotation: [...(n.rotation ?? [0, 0, 0, 1])], scale: [...(n.scale ?? [1, 1, 1])],
  }));
  const qa = new Quaternion(), qb = new Quaternion();
  for (const c of clip?.channels ?? []) {
    const width = c.path === 'rotation' ? 4 : 3;
    let a = 0; while (a + 1 < c.times.length && c.times[a + 1] <= time) a++;
    const b = Math.min(a + 1, c.times.length - 1), f = c.interpolation === 'STEP' || a === b ? 0 : Math.max(0, Math.min(1, (time - c.times[a]) / (c.times[b] - c.times[a])));
    if (c.path === 'rotation') state[c.node].rotation = qa.fromArray(c.values, a * width).slerp(qb.fromArray(c.values, b * width), f).toArray();
    else state[c.node][c.path] = Array.from({ length: width }, (_, k) => c.values[a * width + k] * (1 - f) + c.values[b * width + k] * f);
  }
  const parents = new Map(); nodes.forEach((n, i) => (n.children ?? []).forEach(j => parents.set(j, i)));
  const worlds = [], v = new Vector3(), q = new Quaternion(), scale = new Vector3();
  const world = i => {
    if (worlds[i]) return worlds[i];
    const n = nodes[i], s = state[i], local = n.matrix ? new Matrix4().fromArray(n.matrix) : new Matrix4().compose(v.fromArray(s.translation), q.fromArray(s.rotation), scale.fromArray(s.scale));
    return worlds[i] = parents.has(i) ? new Matrix4().multiplyMatrices(world(parents.get(i)), local) : local;
  };
  const bones = glb.json.skins[0].joints.map((j, k) => new Matrix4().multiplyMatrices(world(j), bind[k]));
  const result = new Float64Array(positions.length), point = new Vector3(), transformed = new Vector3();
  for (let i = 0; i < positions.length / 3; i++) {
    point.fromArray(positions, i * 3);
    for (const { joints, weights } of groups) for (let k = 0; k < 4; k++) {
      const weight = weights[i * 4 + k]; if (!weight) continue;
      transformed.copy(point).applyMatrix4(bones[joints[i * 4 + k]]);
      result[i * 3] += transformed.x * weight; result[i * 3 + 1] += transformed.y * weight; result[i * 3 + 2] += transformed.z * weight;
    }
  }
  return result;
}

export async function checkSkinning(full, lite, { samples = 10 } = {}) {
  if (!Number.isInteger(samples) || samples < 2) throw new Error('Need at least two animation samples');
  const a = await prepareSkin(full), b = await prepareSkin(lite), rest = posedVertices(a);
  const height = Math.max(...rest.filter((_, i) => i % 3 === 1)) - Math.min(...rest.filter((_, i) => i % 3 === 1));
  const choose = pattern => a.animations.find(c => pattern.test(c.name));
  const clips = [choose(/^Idle$/i) ?? choose(/^Rest$/i), choose(/^Walk$/i) ?? choose(/^ElderWalk$/i)];
  if (clips.some(c => !c)) throw new Error('Missing idle/rest or walk equivalent');
  const rows = [];
  for (const clip of clips) {
    const other = b.animations.find(c => c.name === clip.name); if (!other) throw new Error(`Missing output clip ${clip.name}`);
    const duration = Math.max(...clip.channels.map(c => c.times.at(-1)));
    for (let sample = 0; sample < samples; sample++) {
      const time = duration * sample / samples, source = posedVertices(a, clip, time), output = posedVertices(b, other, time);
      const forward = nearestDistances(output, source), reverse = nearestDistances(source, output);
      const head = reverse.filter((_, i) => a.head[i]), body = reverse.filter((_, i) => !a.head[i]);
      rows.push({ clip: clip.name, sample, time, liteToFull: distanceSummary(forward, height), fullToLite: distanceSummary(reverse, height),
        headFullToLite: distanceSummary(head, height), bodyFullToLite: distanceSummary(body, height) });
    }
  }
  const maxima = Object.fromEntries(['liteToFull', 'fullToLite', 'headFullToLite', 'bodyFullToLite'].map(key => [key, Math.max(...rows.map(r => r[key].p95Pct))]));
  return { height, samplesPerClip: samples, headVertices: a.head.reduce((s, n) => s + n, 0), maxima, rows };
}

export async function checkAll(srcRoot, candidateRoot, reportRoot) {
  await fs.mkdir(reportRoot, { recursive: true });
  const results = []; let failed = false;
  for (const name of VARIANTS) {
    const fullBytes = await fs.readFile(path.join(srcRoot, 'assets', name));
    const bytes = gunzipSync(await fs.readFile(path.join(candidateRoot, 'assets_lite', name + '.gz')));
    const result = await checkSkinning(readGlb(fullBytes), readGlb(bytes));
    const failures = [];
    for (const row of result.rows) try { assertHeadDistance(row.headFullToLite); } catch (e) { failures.push(e.message); }
    failed ||= failures.length > 0;
    results.push({ file: name, fullSha256: sha256(fullBytes), liteSha256: sha256(bytes), ...result, failures: [...new Set(failures)] });
    await fs.writeFile(path.join(reportRoot, 'skinning-samples.json.gz'), gzipSync(JSON.stringify(results), { level: 9 }));
    await fs.writeFile(path.join(reportRoot, 'skinning-summary.json'), JSON.stringify(results.map(({ rows, ...r }) => r), null, 2) + '\n');
    console.log(name, JSON.stringify(result.maxima), failures.length ? 'HEAD FAIL' : 'HEAD PASS');
  }
  return { results, failed };
}
if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  if (process.argv.length !== 5) { console.error('Usage: node tools/npc4_skin_check.mjs <source-root> <candidate-root> <report-root>'); process.exitCode = 2; }
  else checkAll(...process.argv.slice(2)).then(r => { if (r.failed) process.exitCode = 1; }).catch(e => { console.error(e); process.exitCode = 1; });
}
