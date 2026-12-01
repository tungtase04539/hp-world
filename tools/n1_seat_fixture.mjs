#!/usr/bin/env node
// Hermetic pose fixtures from locally available, pinned GLBs. No network or images.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import * as THREE from '../lib/three.module.js';
import { MeshoptDecoder } from '../lib/jsm/libs/meshopt_decoder.module.js';

const root = fileURLToPath(new URL('../', import.meta.url));
const git = (...args) => execFileSync('git', ['-C', root, ...args], { timeout: 30000, maxBuffer: 64 * 1024 * 1024 });
const resolve = ref => git('rev-parse', ref).toString().trim();
const base = resolve('00036700e5439aed2ef8876b65ddf0bece96363b');
const assets = git('show', `${base}:js/assets.js`).toString().match(/export const ASSETS_SHA = '([a-f0-9]+)'/)[1];
const lite = assets;
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const widths = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };
const types = { 5120: [1, 'getInt8'], 5121: [1, 'getUint8'], 5122: [2, 'getInt16'], 5123: [2, 'getUint16'], 5125: [4, 'getUint32'], 5126: [4, 'getFloat32'] };
await MeshoptDecoder.ready;

function unpack(bytes) {
  if (bytes.readUInt32LE(0) !== 0x46546c67 || bytes.readUInt32LE(4) !== 2) throw new Error('Invalid GLB');
  const length = bytes.readUInt32LE(12), json = JSON.parse(bytes.toString('utf8', 20, 20 + length));
  const bin = bytes.subarray(28 + length), decoded = new Map();
  function view(index) {
    if (decoded.has(index)) return decoded.get(index);
    const v = json.bufferViews[index], ext = v.extensions?.EXT_meshopt_compression;
    let data;
    if (ext) {
      data = new Uint8Array(ext.count * ext.byteStride);
      MeshoptDecoder.decodeGltfBuffer(data, ext.count, ext.byteStride, bin.subarray(ext.byteOffset ?? 0, (ext.byteOffset ?? 0) + ext.byteLength), ext.mode, ext.filter);
    } else {
      if (v.buffer !== 0) throw new Error('Missing meshopt fallback');
      data = bin.subarray(v.byteOffset ?? 0, (v.byteOffset ?? 0) + v.byteLength);
    }
    decoded.set(index, data); return data;
  }
  function accessor(index) {
    const a = json.accessors[index];
    if (a.sparse) throw new Error('Sparse fixture accessor needs explicit support');
    const data = view(a.bufferView), dv = new DataView(data.buffer, data.byteOffset, data.byteLength);
    const [size, get] = types[a.componentType], width = widths[a.type];
    const stride = json.bufferViews[a.bufferView].byteStride ?? size * width, out = [];
    for (let i = 0; i < a.count; i++) for (let k = 0; k < width; k++) {
      let n = dv[get]((a.byteOffset ?? 0) + i * stride + k * size, true);
      if (a.normalized) n = a.componentType === 5120 ? Math.max(-1, n / 127) : a.componentType === 5122 ? Math.max(-1, n / 32767) : n / (2 ** (size * 8) - 1);
      out.push(n);
    }
    return out;
  }
  return { json, accessor };
}

function extract(bytes, source, asset, tier) {
  const { json: j, accessor } = unpack(bytes), joints = new Set(j.skins.flatMap(s => s.joints));
  const nodes = j.nodes.map(n => ({ name: n.name ?? '', children: n.children ?? [], bone: joints.has(j.nodes.indexOf(n)),
    position: n.translation ?? [0, 0, 0], quaternion: n.rotation ?? [0, 0, 0, 1], scale: n.scale ?? [1, 1, 1], ...(n.matrix ? { matrix: n.matrix } : {}) }));
  const objects = nodes.map(n => {
    const o = new THREE.Object3D(); o.position.fromArray(n.position); o.quaternion.fromArray(n.quaternion); o.scale.fromArray(n.scale);
    if (n.matrix) new THREE.Matrix4().fromArray(n.matrix).decompose(o.position, o.quaternion, o.scale);
    return o;
  });
  nodes.forEach((n, i) => n.children.forEach(k => objects[i].add(objects[k])));
  const scene = new THREE.Group(), roots = j.scenes[j.scene ?? 0].nodes;
  roots.forEach(i => scene.add(objects[i])); scene.updateMatrixWorld(true);
  const bounds = new THREE.Box3(), point = new THREE.Vector3();
  j.nodes.forEach((n, i) => {
    if (n.mesh == null) return;
    const skin=n.skin==null?null:j.skins[n.skin];
    const inverses=skin?.inverseBindMatrices==null?null:accessor(skin.inverseBindMatrices);
    const matrices=skin?.joints.map((joint,k)=>objects[joint].matrixWorld.clone().multiply(inverses?new THREE.Matrix4().fromArray(inverses,k*16):new THREE.Matrix4()));
    for (const p of j.meshes[n.mesh].primitives) {
      const positions = accessor(p.attributes.POSITION);
      const joints=p.attributes.JOINTS_0==null?null:accessor(p.attributes.JOINTS_0),weights=p.attributes.WEIGHTS_0==null?null:accessor(p.attributes.WEIGHTS_0);
      for (let k = 0; k < positions.length; k += 3) {
        if(matrices&&joints&&weights){
          const vertex=new THREE.Vector3().fromArray(positions,k),world=new THREE.Vector3(),v=k/3*4;
          const sum=Math.abs(weights[v])+Math.abs(weights[v+1])+Math.abs(weights[v+2])+Math.abs(weights[v+3]);
          for(let q=0;q<4;q++)if(weights[v+q])world.addScaledVector(point.copy(vertex).applyMatrix4(matrices[joints[v+q]]),weights[v+q]/(sum||1));
          bounds.expandByPoint(world);
        }else bounds.expandByPoint(point.fromArray(positions,k).applyMatrix4(objects[i].matrixWorld));
      }
    }
  });
  const clips = (j.animations ?? []).filter(a => ['Idle','SitDown','Sit','Stand'].includes(a.name)).map(a => {
    const duration = Math.max(...a.samplers.map(s => accessor(s.input).at(-1)));
    const samples = [0, .05, duration / 2, duration].map(time => ({ time, channels: a.channels.map(c => {
      const s = a.samplers[c.sampler], times = accessor(s.input), values = accessor(s.output), width = c.target.path === 'rotation' ? 4 : 3;
      if (s.interpolation && !['LINEAR', 'STEP'].includes(s.interpolation)) throw new Error('Unsupported animation interpolation');
      let k = 0; while (k < times.length - 1 && times[k + 1] <= time) k++;
      const next = Math.min(k + 1, times.length - 1), mix = s.interpolation === 'STEP' || next === k ? 0 : Math.max(0, Math.min(1, (time - times[k]) / (times[next] - times[k])));
      let value = values.slice(k * width, (k + 1) * width);
      if (width === 4) value = new THREE.Quaternion().fromArray(value).slerp(new THREE.Quaternion().fromArray(values, next * width), mix).toArray();
      else value = value.map((v, q) => v + (values[next * width + q] - v) * mix);
      return { node: c.target.node, path: c.target.path, value };
    }) }));
    return { name: a.name, duration, samples };
  });
  return { asset, tier, source, sha256: hash(bytes), roots, joints: [...joints], nodes,
    box: { min: bounds.min.toArray(), max: bounds.max.toArray() }, clips };
}

const models = [];
for (const [asset, file] of [['male','N1_Nam'],['female','N1_Nu']]) for (const tier of ['full','lite']) {
  const filePath = `${tier === 'full' ? 'assets' : 'assets_lite'}/${file}.glb`;
  models.push(extract(git('cat-file','blob',`${assets}:${filePath}`),assets,asset,tier));
}
const output = path.resolve(process.argv[2] ?? path.join(root, 'tests/fixtures/linhseat/n1_skeletons.json'));
fs.mkdirSync(path.dirname(output), {recursive:true});
fs.writeFileSync(output, JSON.stringify({schema:1,base,assets,models})+'\n');
console.log(JSON.stringify({models:models.length,fixtureSha256:hash(fs.readFileSync(output)),assets}));
