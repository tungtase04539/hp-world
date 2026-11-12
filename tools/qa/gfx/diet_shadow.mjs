// Browser module deliberately has no imports: the caller supplies its THREE.
const RADIUS = [0, .25, .5, 1, 2, 5, 10, 25, Infinity];
const TEXELS = [0, 1, 2, 4, 8, Infinity];
const NDC = [0, .25, .5, .75, 1, Infinity];
const bin = (value, edges) => {
  for (let i = 1; i < edges.length; i++) if (value < edges[i]) return i - 1;
  throw Error(`Invalid shadow bucket value: ${value}`);
};

function stateHash(scene) {
  const rows = [];
  scene.traverse(o => { if (o.isMesh) rows.push([o.uuid, o.castShadow, o.receiveShadow, o.visible]); });
  rows.sort((a, b) => a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0);
  // Two deterministic 32-bit lanes; a state fingerprint, not a security digest.
  let a = 2166136261, b = 2246822507;
  for (const ch of JSON.stringify(rows)) {
    a = Math.imul(a ^ ch.charCodeAt(0), 16777619) >>> 0;
    b = Math.imul(b ^ ch.charCodeAt(0), 3266489909) >>> 0;
  }
  return a.toString(16).padStart(8, '0') + b.toString(16).padStart(8, '0');
}

function replace(object, key, value, restores) {
  const descriptor = Object.getOwnPropertyDescriptor(object, key);
  Object.defineProperty(object, key, { value, writable: true, configurable: true, enumerable: descriptor?.enumerable ?? true });
  restores.push(() => { if (descriptor) Object.defineProperty(object, key, descriptor); else delete object[key]; });
}

export function shadowAttribution(h, { classify, prefix }) {
  const { scene, renderer: r } = h, c = h._aerialCam || h.camera;
  const before = stateHash(scene), shadowOn = !!r.shadowMap.enabled;
  const pass = { calls: 0, triangles: 0 }, buckets = {}, restores = [], cameras = new Map();
  const sphereCache = new WeakMap(), seen = new Map();
  let camera = null, inShadow = false;
  const info = r.info, autoReset = info.autoReset;
  // A real render advances frame. Rewinding it would reuse geometry/UBO cache
  // entries on the next view even though that view may have changed buffers.
  const counters = Object.fromEntries(Object.entries(info.render).filter(([key]) => key !== 'frame'));
  const needsUpdate = r.shadowMap.needsUpdate;
  const scenePass = h.post?.scenePass, oldCamera = scenePass?.camera;
  const range = value => ({ min: value, max: value });
  function cameraFor(shadowCamera) {
    const light = cameras.get(shadowCamera);
    if (!light) throw Error('Shadow hook camera has no matching scene light');
    const mapSize = light.shadow.mapSize;
    const result = Object.fromEntries(['left', 'right', 'top', 'bottom', 'near', 'far', 'zoom'].map(k => [k, shadowCamera[k]]));
    result.mapSize = { x: mapSize.x, y: mapSize.y };
    result.texel = (result.right - result.left) / result.zoom / mapSize.x;
    if (!(result.texel > 0) || !Number.isFinite(result.texel)) throw Error('Shadow attribution requires an orthographic shadow camera');
    camera ??= result;
    return result;
  }
  function record(o, shadowCamera, geometry, calls, tris) {
    const cam = cameraFor(shadowCamera);
    let sphere = sphereCache.get(geometry);
    if (!sphere) {
      sphere = geometry.boundingSphere;
      if (!sphere) {
        // A missing bounds cache may be computed temporarily, never published.
        try { geometry.computeBoundingSphere(); sphere = geometry.boundingSphere.clone(); }
        finally { geometry.boundingSphere = null; }
      }
      sphereCache.set(geometry, sphere);
    }
    // Instance matrices are intentionally excluded: this is a labelled local
    // geometry proxy, never an estimate of an instanced cluster's true extent.
    const worldRadius = sphere.radius * o.matrixWorld.getMaxScaleOnAxis();
    const radiusTexels = worldRadius / cam.texel;
    const centre = sphere.center.clone().applyMatrix4(o.matrixWorld).project(shadowCamera);
    const ndc = Math.max(Math.abs(centre.x), Math.abs(centre.y));
    const rec = { subsystem: classify(o), prefix: prefix(o.name), type: o.type, instanced: !!o.isInstancedMesh,
      radiusB: bin(worldRadius, RADIUS), texelB: bin(radiusTexels, TEXELS), ndcB: bin(ndc, NDC) };
    const key = [rec.subsystem, rec.prefix, rec.type, rec.instanced, rec.radiusB, rec.texelB, rec.ndcB].join('|');
    const row = buckets[key] ??= { ...rec, radiusSource: rec.instanced ? 'geometry-local-proxy' : 'geometry-world',
      worldRadius: range(worldRadius), radiusTexels: range(radiusTexels), ndc: range(ndc), casters: 0, count: 0, calls: 0, tris: 0 };
    for (const [k, value] of Object.entries({ worldRadius, radiusTexels, ndc })) {
      row[k].min = Math.min(row[k].min, value); row[k].max = Math.max(row[k].max, value);
    }
    let objects = seen.get(key);
    if (!objects) { objects = new WeakSet(); seen.set(key, objects); }
    if (!objects.has(o)) { objects.add(o); row.casters++; row.count += rec.instanced ? o.count : 1; }
    row.calls += calls; row.tris += tris;
  }
  try {
    if (shadowOn) {
      scene.traverse(o => {
        if (o.shadow?.camera) {
          cameras.set(o.shadow.camera, o);
          const pending = o.shadow.needsUpdate;
          restores.push(() => { o.shadow.needsUpdate = pending; });
        }
        if (!(o.isMesh || o.isLine || o.isPoints)) return;
        const b = o.onBeforeShadow, a = o.onAfterShadow, stack = [];
        replace(o, 'onBeforeShadow', function (...args) {
          b.apply(this, args);
          if (inShadow) stack.push({ calls: info.render.calls, tris: info.render.triangles });
        }, restores);
        replace(o, 'onAfterShadow', function (...args) {
          const start = inShadow ? stack.pop() : null;
          if (start) {
            const calls = info.render.calls - start.calls, tris = info.render.triangles - start.tris;
            if (calls) record(o, args[3], args[4], calls, tris);
          }
          a.apply(this, args);
        }, restores);
      });
      const renderShadow = r.shadowMap.render;
      replace(r.shadowMap, 'render', function (...args) {
        const calls = info.render.calls, tris = info.render.triangles;
        const previous = inShadow; inShadow = true;
        try { return renderShadow.apply(this, args); }
        finally {
          pass.calls += info.render.calls - calls;
          pass.triangles += info.render.triangles - tris;
          inShadow = previous;
          // Empty passes still report the active light's camera dimensions.
          if (!camera) {
            const light = (args[0] || [...cameras.values()]).find(light => light.castShadow && cameras.has(light.shadow?.camera));
            if (light) cameraFor(light.shadow.camera);
          }
        }
      }, restores);
      info.autoReset = false; info.reset(); r.shadowMap.needsUpdate = true;
      if (h.post?.composer) { scenePass.camera = c; h.post.composer.render(); }
      else r.render(scene, c);
    }
  } finally {
    for (const restore of restores.reverse()) restore();
    info.autoReset = autoReset; Object.assign(info.render, counters);
    r.shadowMap.needsUpdate = needsUpdate;
    if (scenePass) scenePass.camera = oldCamera;
  }
  const after = stateHash(scene);
  if (after !== before) throw Error('Shadow attribution changed mesh casting/receiving/visibility state');
  const sum = Object.values(buckets).reduce((s, row) => ({ calls: s.calls + row.calls, triangles: s.triangles + row.tris }), { calls: 0, triangles: 0 });
  if (sum.calls !== pass.calls || sum.triangles !== pass.triangles) throw Error(`Unattributed shadow draws: pass=${JSON.stringify(pass)} buckets=${JSON.stringify(sum)}`);
  return { shadowOn, pass, camera, buckets, stateHash: { before, after } };
}
