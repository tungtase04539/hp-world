import * as THREE from 'three';
import {dosonEnabled, dosonBudget, dosonContains, createDosonLoader} from './doson_loader.js';
import {pointInRing} from './cityx_collision.js';
import {createKmPosts} from './doson_km.js';
import {loadContentTable} from './shared/ui_text.js';

// These internals are also the Node probe's geometry path. No canvas, labels,
// textures, facade shaders or per-cell material/program allocations.
export function createDosonResources() {
  const materials = new Map();
  let geometries = 0, disposed = false;
  return {
    materialFor(kind) {
      if (disposed) throw Error('DOSON resources disposed');
      if (!materials.has(kind)) materials.set(kind, new THREE.MeshLambertMaterial({color: kind === 'ground' ? 0x888888 : kind === 'roads' ? 0x555555 : 0xaaaaaa}));
      return materials.get(kind);
    },
    addGeometry() {geometries++;}, releaseGeometry() {geometries--;},
    stats: () => ({geometries, materials: materials.size, textures: 0}),
    dispose() {if (disposed) return; disposed = true; for (const m of materials.values()) m.dispose(); materials.clear();},
  };
}

// Only nonvertical triangles enter the XZ buckets. Heights always come from
// the built buffers, including road offsets and the lower-tier ground mesh.
function* surfaceIndex(attributes) {
  const buckets = new Map(), p = attributes.position.array, indices = attributes.index?.array;
  const count = indices?.length ?? p.length / 3;
  for (let i = 0; i + 2 < count; i += 3) {
    if (i && i % 1536 === 0) yield;
    const a = (indices ? indices[i] : i) * 3, b = (indices ? indices[i + 1] : i + 1) * 3, c = (indices ? indices[i + 2] : i + 2) * 3;
    const det = (p[b + 2] - p[c + 2]) * (p[a] - p[c]) + (p[c] - p[b]) * (p[a + 2] - p[c + 2]);
    if (Math.abs(det) < 1e-9) continue;
    const tri = {a, b, c, det};
    for (let x = Math.floor(Math.min(p[a], p[b], p[c]) / 30); x <= Math.floor(Math.max(p[a], p[b], p[c]) / 30); x++) {
      for (let z = Math.floor(Math.min(p[a + 2], p[b + 2], p[c + 2]) / 30); z <= Math.floor(Math.max(p[a + 2], p[b + 2], p[c + 2]) / 30); z++) {
        const key = `${x},${z}`; if (!buckets.has(key)) buckets.set(key, []); buckets.get(key).push(tri);
      }
    }
  }
  return {p, buckets};
}
function sample(surface, x, z) {
  if (!surface) return null;
  const {p, buckets} = surface; let height = -Infinity;
  for (const {a, b, c, det} of buckets.get(`${Math.floor(x / 30)},${Math.floor(z / 30)}`) || []) {
    const u = ((p[b + 2] - p[c + 2]) * (x - p[c]) + (p[c] - p[b]) * (z - p[c + 2])) / det;
    const v = ((p[c + 2] - p[a + 2]) * (x - p[c]) + (p[a] - p[c]) * (z - p[c + 2])) / det, w = 1 - u - v;
    if (u >= -2e-4 && v >= -2e-4 && w >= -2e-4) height = Math.max(height, u * p[a + 1] + v * p[b + 1] + w * p[c + 1]);
  }
  return Number.isFinite(height) ? height : null;
}
function nearestHeight(surface, x, z) {
  let best = Infinity, height = null;
  const p = surface.p;
  for (let i = 0; i < p.length; i += 3) {
    const d = (p[i] - x) ** 2 + (p[i + 2] - z) ** 2;
    if (d < best) {best = d; height = p[i + 1];}
  }
  if (height === null) throw Error('DOSON empty ground');
  return height;
}
function* lowGround(tile, attributes) {
  const high = yield* surfaceIndex(attributes), positions = [], normals = [];
  function triangle(poly) {
    const center = poly.reduce((s, p) => [s[0] + p[0] / 3, s[1] + p[1] / 3], [0, 0]);
    const length = Math.hypot(...center), normal = center.map(v => v / length), clipped = [];
    // Same conservative 10 km tangent as the merged M1b per-tier cost audit.
    for (let i = 0; i < 3; i++) {
      const a = poly[i], b = poly[(i + 1) % 3];
      const fa = a[0] * normal[0] + a[1] * normal[1] - 10000.002, fb = b[0] * normal[0] + b[1] * normal[1] - 10000.002;
      if (fa >= 0) clipped.push(a);
      if ((fa >= 0) !== (fb >= 0)) {const t = fa / (fa - fb); clipped.push(a.map((v, k) => v + (b[k] - v) * t));}
    }
    for (let i = 1; i + 1 < clipped.length; i++) {
      const [a, b, c] = [clipped[0], clipped[i], clipped[i + 1]];
      const area = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
      if (Math.abs(area) <= 1e-9) continue;
      const points = (area > 0 ? [a, c, b] : [a, b, c]).map(p => [p[0], sample(high, ...p) ?? nearestHeight(high, ...p), p[1]]);
      const u = points[1].map((v, k) => v - points[0][k]), v = points[2].map((n, k) => n - points[0][k]);
      const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], len = Math.hypot(...n);
      for (const p of points) {positions.push(...p); normals.push(...n.map(value => value / len));}
    }
  }
  for (let j = 0; j < 15; j++) {
    for (let i = 0; i < 15; i++) {
      const x = tile.x + i * 30, z = tile.z + j * 30, a = [x, z], b = [x + 30, z], c = [x + 30, z + 30], d = [x, z + 30];
      triangle([a, b, c]); triangle([a, c, d]);
    }
    yield;
  }
  return {position: {array: new Float32Array(positions), size: 3}, normal: {array: new Float32Array(normals), size: 3}};
}

export function* buildDosonCell(tile, data, tier, resources) {
  const group = new THREE.Group(), owned = [], surfaces = new Map();
  group.name = `doson_${tile.key}`;
  let complete = false, disposed = false;
  const value = {group, buildings: data.buildings, collision: data.collision,
    groundAt(x, z) {
      const values = ['ground', 'roads'].map(k => sample(surfaces.get(k), x, z)).filter(v => v !== null);
      return values.length ? Math.max(...values) : null;
    },
    topAt: (x, z) => sample(surfaces.get('buildings'), x, z),
    dispose() {
      if (disposed) return; disposed = true;
      group.removeFromParent(); group.clear(); surfaces.clear();
      for (const geometry of owned) {geometry.dispose(); resources.releaseGeometry();}
      owned.length = 0; value.buildings = []; value.collision = {};
    },
  };
  const cost = {triangles: 0, calls: 0, bytes: 0};
  try {
    for (const [kind, raw] of Object.entries(data.meshes)) {
      if (!['ground', 'roads', 'buildings'].includes(kind)) throw Error(`DOSON unknown mesh ${kind}`);
      const attrs = kind === 'ground' && tier < 2 && data.ground?.n === 30 && data.ground.step === 15 ? yield* lowGround(tile, raw) : raw;
      if (!attrs.position.array.length) continue;
      const geo = new THREE.BufferGeometry(); owned.push(geo); resources.addGeometry();
      for (const [name, a] of Object.entries(attrs)) {
        const attr = new THREE.BufferAttribute(a.array, a.size, (name === 'normal' || name === 'color') && !(a.array instanceof Float32Array));
        name === 'index' ? geo.setIndex(attr) : geo.setAttribute(name, attr);
        cost.bytes += a.array.byteLength;
      }
      geo.computeBoundingSphere();
      const mesh = new THREE.Mesh(geo, resources.materialFor(kind)); mesh.name = `doson_${kind}`; mesh.receiveShadow = true;
      mesh.castShadow = kind === 'buildings'; group.add(mesh);
      cost.calls++; cost.triangles += (geo.index?.count ?? geo.attributes.position.count) / 3;
      surfaces.set(kind, yield* surfaceIndex(attrs));
      yield;
    }
    group.updateMatrixWorld(true); complete = true; return {value, cost};
  } finally {if (!complete) value.dispose();}
}

const groundAdapters = new WeakMap();
// Match cityx_surface's opt-in adapter: preserve the existing deck receiver,
// combine heights, and restore only the wrapper we actually installed.
function attachDosonGround(world, doson) {
  if (!world?.decks?.yAt) return () => {};
  const existing = groundAdapters.get(world);
  if (existing) {
    if (existing.owner !== doson) throw Error('DOSON ground adapter already attached');
    return existing.detach;
  }
  const original = world.decks.yAt;
  const sample = (x, z, yRef) => {
    const deck = original.call(world.decks, x, z, yRef), ground = doson.groundAt(x, z, yRef);
    return ground === null ? deck : Number.isFinite(deck) ? Math.max(deck, ground) : ground;
  };
  const detach = () => {
    if (groundAdapters.get(world)?.sample !== sample) return;
    if (world.decks.yAt === sample) world.decks.yAt = original;
    groundAdapters.delete(world);
  };
  groundAdapters.set(world, {owner: doson, sample, detach}); world.decks.yAt = sample; return detach;
}

export async function createDoson({scene, world, tier, camera, search = globalThis.location?.search ?? '', fetchImpl = globalThis.fetch, workerFactory, kmText, kmCreateCanvas}) {
  if (!dosonEnabled(search)) return null;
  const response = await fetchImpl('content/doson/manifest.json');
  if (response.status === 404) return null;
  if (!response.ok) throw Error(`DOSON manifest ${response.status}`);
  const manifest = await response.json(), budgetResponse = await fetchImpl('content/doson/budget.json');
  if (!budgetResponse.ok) throw Error(`DOSON budget ${budgetResponse.status}`);
  const budget = await budgetResponse.json(); dosonBudget(tier, manifest, budget);
  const makeWorker = workerFactory ?? ((url, options) => new Worker(url, options));
  const worker = makeWorker(new URL('./cityx_worker.js', import.meta.url), {type: 'module'});
  const group = new THREE.Group(); group.name = 'doson'; scene.add(group);
  const resources = createDosonResources(), groups = new Map(), requests = new Map(), adapters = new Set();
  let serial = 0, disposed = false, workerError = null;
  let km = null;
  // Optional decoration initializes after the core returns, without delaying cell IO.
  const kmInit = setTimeout(async () => {
    try {
      const r = await fetchImpl('content/doson_km/posts.json'); if (!r.ok || disposed) return;
      const data = await r.json(); if (data?.schema !== 'hp.doson.kmposts/1' || disposed) return;
      const textTable = kmText ?? await loadContentTable('content/doson_km/text.json');
      const layer = await createKmPosts({data, textTable, tier, groundAt, createCanvas: kmCreateCanvas});
      if (disposed) {layer.dispose(); return;} km = layer; group.add(km.group);
      for (const key of groups.keys()) km.setResident(key, true);
    } catch { /* Optional decoration cannot disable corridor streaming. */ }
  }, 0);
  worker.onmessage = ({data: m}) => {
    const request = requests.get(m.id); if (!request) return;
    if (m.progress != null) {request.onProgress(m.progress); return;}
    const error = m.error ? Object.assign(Error(m.error), {code: m.code}) : !m.tile ? Error('DOSON missing worker tile') : null;
    request.finish(error, m.tile);
  };
  worker.onerror = event => {
    workerError = Object.assign(Error(event.message || 'DOSON worker failed'), {code: 'DOSON_WORKER_FATAL'});
    for (const r of requests.values()) r.finish(workerError);
  };
  worker.onmessageerror = worker.onerror;
  function load(tile, signal, onProgress) {
    return new Promise((resolve, reject) => {
      if (workerError) {reject(workerError); return;}
      if (signal.aborted) {reject(new DOMException('cancelled', 'AbortError')); return;}
      const id = ++serial;
      const abort = () => {
        try {worker.postMessage({id, cancel: true});} catch { /* A failed worker still releases this request. */ }
        finish(new DOMException('cancelled', 'AbortError'));
      };
      function finish(error, data) {
        if (!requests.has(id)) return;
        requests.delete(id); signal.removeEventListener('abort', abort); error ? reject(error) : resolve(data);
      }
      requests.set(id, {finish, onProgress}); signal.addEventListener('abort', abort, {once: true});
      try {
        onProgress(0);
        worker.postMessage({id, url: new URL(`../content/doson/${tile.file}`, import.meta.url).href});
      } catch (error) {finish(error);}
    });
  }
  const loader = createDosonLoader({tier, manifest, budget, load, build: (tile, data) => buildDosonCell(tile, data, tier, resources),
    publish(key, value) {group.add(value.group); groups.set(key, value); km?.setResident(key, true);},
    remove(key, value) {km?.setResident(key, false); groups.delete(key); value.dispose();},
  });
  const at = (x, z) => {
    const tile = manifest.cells.find(t => x >= t.x && x < t.x + t.size && z >= t.z && z < t.z + t.size);
    return tile ? groups.get(tile.key) : null;
  };
  function groundAt(x, z, _yRef) {return at(x, z)?.groundAt(x, z) ?? null;}
  function topAt(x, z) {return at(x, z)?.topAt(x, z) ?? -1;}
  function collide(p, radius) {
    if (disposed || !Number.isFinite(radius) || radius < 0) return false;
    const candidates = new Map(); let changed = false;
    for (let x = Math.floor((p.x - radius) / 24); x <= Math.floor((p.x + radius) / 24); x++) {
      for (let z = Math.floor((p.z - radius) / 24); z <= Math.floor((p.z + radius) / 24); z++) {
        for (const value of groups.values()) for (const i of value.collision[`${x},${z}`] || []) candidates.set(value.buildings[i], value);
      }
    }
    for (const [building, value] of candidates) {
      const polygon = building[0]; let best = Infinity, closest = null;
      for (let i = 0; i < polygon.length; i++) {
        const a = polygon[i], b = polygon[(i + 1) % polygon.length], dx = b[0] - a[0], dz = b[1] - a[1], len2 = dx * dx + dz * dz;
        if (!len2) continue;
        const t = Math.max(0, Math.min(1, ((p.x - a[0]) * dx + (p.z - a[1]) * dz) / len2));
        const x = a[0] + dx * t, z = a[1] + dz * t, d = Math.hypot(p.x - x, p.z - z);
        if (d < best) {best = d; closest = {x, z, dx, dz, len: Math.sqrt(len2)};}
      }
      if (!closest) continue;
      const inside = pointInRing(polygon, p.x, p.z), roof = value.topAt(closest.x, closest.z);
      if (roof === null || (Number.isFinite(p.y) && (p.y > roof + .1 || p.y + 1.7 < roof - building[4] / 100)) || (!inside && best >= radius)) continue;
      let nx, nz;
      if (best > 1e-8) {nx = (inside ? closest.x - p.x : p.x - closest.x) / best; nz = (inside ? closest.z - p.z : p.z - closest.z) / best;}
      else {
        nx = closest.dz / closest.len; nz = -closest.dx / closest.len;
        if (pointInRing(polygon, closest.x + nx * .01, closest.z + nz * .01)) {nx = -nx; nz = -nz;}
      }
      const step = inside ? radius + .01 : radius - best + .01;
      p.x = (inside ? closest.x : p.x) + nx * step; p.z = (inside ? closest.z : p.z) + nz * step; changed = true;
    }
    return changed;
  }
  function clamp(pos) {
    if (dosonContains(manifest, pos.x, pos.z)) return false;
    let nearest = null;
    for (const tile of manifest.cells) {
      const x = Math.max(tile.x, Math.min(tile.x + tile.size - 1e-7, pos.x)), z = Math.max(tile.z, Math.min(tile.z + tile.size - 1e-7, pos.z));
      const distance = Math.hypot(pos.x - x, pos.z - z);
      if (!nearest || distance < nearest.distance) nearest = {x, z, distance};
    }
    if (!nearest) return false;
    pos.x = nearest.x; pos.z = nearest.z; return true;
  }
  const zone = Object.freeze({id: 'doson', schema: 'hp.zone/1', contains: (x, z) => dosonContains(manifest, x, z), clamp, collide, groundAt, roads: () => null});
  function dispose() {
    if (disposed) return; disposed = true;
    for (const detach of adapters) detach(); adapters.clear();
    clearTimeout(kmInit); km?.dispose(); loader.dispose(); worker.terminate();
    for (const request of requests.values()) request.finish(Error('DOSON disposed'));
    resources.dispose(); group.removeFromParent(); group.clear();
  }
  const api = {update(player, view = camera, _night, _dt) {
    if (disposed) return;
    const p = player.position ?? player, c = view?.position ?? view ?? p;
    loader.update(p, c); loader.pump();
  }, topAt, collide, groundAt, zone: () => zone, dispose,
  attachGround(target = world) {
    if (disposed) return () => {};
    const detach = attachDosonGround(target, api); adapters.add(detach); return detach;
  }, stats: () => ({...loader.stats(), ...resources.stats(), km: km?.stats() ?? null, ready: !disposed && !loader.stats().disabled})};
  return api;
}
