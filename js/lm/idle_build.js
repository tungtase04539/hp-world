// A11 — điều phối + worker hình học + cache có phiên bản.
// Không nhập three/DOM ở đầu file: scheduler/cache được kiểm trong Node và
// cùng file là module-worker. Tessellation và canvas chạy trong worker.
export const SLICE_MS = 8;
export const CACHE_VERSION = 2;
export const CACHE_DB = 'hp3d-lmcache';

export function nearestLandmarks(entries, spawn) {
  return [...entries].sort((a, b) => {
    const distance = e => (e.center[0] - spawn.x) ** 2 + (e.center[1] - spawn.z) ** 2;
    return distance(a) - distance(b) || a.name.localeCompare(b.name);
  });
}

// Mỗi next() là một thao tác xuất buffer/mesh nhỏ; không bao giờ gọi cả builder
// đồng bộ trong slice. maxStepMs chừa chỗ trước khi bắt đầu, kể cả timeout idle.
export function createIdleScheduler({ now = () => performance.now(),
  requestIdle = globalThis.requestIdleCallback?.bind(globalThis),
  timer = (f, ms) => setTimeout(f, ms), budget = SLICE_MS - 2, maxStepMs = 2,
  onSlice = () => {} } = {}) {
  const queue = []; let scheduled = false;
  const schedule = () => {
    if (scheduled || !queue.length || queue[0].waiting) return;
    scheduled = true;
    if (requestIdle) requestIdle(pump, { timeout: 1000 });
    else timer(() => pump({ timeRemaining: () => budget }), 0);
  };
  function pump(deadline) {
    scheduled = false;
    const start = now(), end = start + Math.min(SLICE_MS, budget); let steps = 0, maxStep = 0, kind = '';
    while (queue.length && now() + maxStepMs <= end && (deadline.didTimeout || deadline.timeRemaining() >= maxStepMs) && steps < 64) {
      const job = queue[0];
      try { const before=now(),r = job.iterator.next(),cost=now()-before;
        if(cost>maxStep){maxStep=cost;kind=typeof r.value==='string'?r.value:'completion';}
        steps++; if (r.done) { queue.shift(); job.resolve(r.value); }
        else if (r.value && typeof r.value.then === 'function') {
          // A hydrated landmark stays unpublished while the driver links its
          // variants. Keep FIFO order without spinning idle callbacks.
          job.waiting = true;
          Promise.resolve(r.value).then(() => { job.waiting = false; schedule(); }, error => {
            queue.shift(); job.iterator.return?.(); job.reject(error); schedule();
          });
          break;
        } }
      catch (error) { queue.shift(); job.reject(error); }
    }
    onSlice({ start, duration: now() - start, steps, maxStep, kind }); schedule();
  }
  return {
    run(iterator) { return new Promise((resolve, reject) => { queue.push({ iterator, resolve, reject }); schedule(); }); },
    get pending() { return queue.length; },
  };
}

export async function buildNearestFirst(entries, spawn, { build, ready = Promise.resolve(), idle = f => f() }) {
  const prepared = prepareLandmarkWarm();
  if (prepared) {
    await prepared;
    // The worker-denied fallback already built these packets during metadata.
    // Register their real kit/night layouts without rebuilding or reordering.
    for (const entry of entries) if (entry.local?.meshes) registerLandmarkOwners(entry.local.meshes);
  }
  const ordered = nearestLandmarks(entries, spawn), initial = ordered.slice(0, 2), rest = ordered.slice(2);
  for (const e of initial) await build(e, true);
  // ready is an explicit lifecycle promise, not an elapsed-time approximation.
  const done = ready.then(async () => { for (const e of rest) await idle(() => build(e, false)); });
  return { initial: initial.map(e => e.name), ordered: ordered.map(e => e.name), done };
}

export async function sourceHash(source) {
  const bytes = typeof source==='string' ? new TextEncoder().encode(source) : source;
  const digest = await globalThis.crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, '0')).join('');
}
export async function cacheKey(source, tier, context = '') {
  return `v${CACHE_VERSION}:t${tier}:${await sourceHash(source + '\n' + context)}`;
}

// XB9: a planned legacy packet cannot satisfy a descriptor/slot-specific build.
export async function geometryPacketKey(planKey, gfx = null) {
  return gfx ? planKey + ':gfx:' + await sourceHash(JSON.stringify(gfx)) : planKey;
}

// Reuse the shipped font declarations, including unicode subsets and ?v=2.
// Worker canvases do not inherit the document's loaded CSS fonts.
export function landmarkFontFaces(css, cssURL) {
  const result=[];
  for(const [,body] of css.matchAll(/@font-face\s*\{([^}]+)\}/g)){
    const family=/font-family:\s*['"]([^'"]+)['"]/.exec(body)?.[1];
    const weight=/font-weight:\s*([^;]+)/.exec(body)?.[1].trim();
    if(family!=='Be Vietnam Pro'||weight!=='700')continue;
    const src=/src:\s*url\(['"]?([^'"\s)]+)/.exec(body)?.[1];
    if(!src)continue;
    result.push({family,url:new URL(src,cssURL).href,descriptors:{weight,
      style:/font-style:\s*([^;]+)/.exec(body)?.[1].trim()||'normal',
      unicodeRange:/unicode-range:\s*([^;]+)/.exec(body)?.[1].trim()||'U+0-10FFFF'}});
  }
  return result;
}

// Lỗi IDB (riêng tư, quota, blocked, dữ liệu hỏng) đều quay về dựng mới.
// Manifest đổi: xóa bản cũ trong MỘT transaction, không để cache nửa cũ/nửa mới.
export async function openGeometryCache(signature, indexedDB = globalThis.indexedDB) {
  const stats = { hits: 0, misses: 0, errors: 0, cleared: false };
  const empty = { stats, get: async () => { stats.misses++; return null; }, put: async () => false, close() {} };
  if (!indexedDB) return empty;
  const request = r => new Promise((resolve, reject) => { r.onsuccess = () => resolve(r.result); r.onerror = () => reject(r.error); });
  let db;
  try {
    db = await new Promise((resolve, reject) => {
      let expired = false;
      const r = indexedDB.open(CACHE_DB, CACHE_VERSION), timeout = setTimeout(() => { expired = true; reject(new Error('IDB open timeout')); }, 1500);
      r.onupgradeneeded = () => { for (const name of [...r.result.objectStoreNames]) r.result.deleteObjectStore(name); r.result.createObjectStore('geometry'); r.result.createObjectStore('meta'); };
      r.onerror = () => { clearTimeout(timeout); reject(r.error); };
      r.onblocked = () => { expired = true; clearTimeout(timeout); reject(new Error('IDB blocked')); };
      r.onsuccess = () => { clearTimeout(timeout); if (expired) r.result.close(); else resolve(r.result); };
    });
    db.onversionchange = () => db.close();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(['geometry', 'meta'], 'readwrite'), meta = tx.objectStore('meta'), r = meta.get('source');
      r.onsuccess = () => { if (r.result !== signature) { tx.objectStore('geometry').clear(); meta.put(signature, 'source'); stats.cleared = true; } };
      tx.oncomplete = resolve; tx.onabort = tx.onerror = () => reject(tx.error);
    });
  } catch { stats.errors++; db?.close(); return empty; }
  return {
    stats,
    async get(key) {
      try {
        const value = await request(db.transaction('geometry').objectStore('geometry').get(key));
        if (value?.version === CACHE_VERSION && value.signature === signature && validGeometryPacket(value.packet)) { stats.hits++; return value.packet; }
        if (value) stats.errors++;
      } catch { stats.errors++; }
      stats.misses++; return null;
    },
    async put(key, packet) {
      try {
        await new Promise((resolve, reject) => {
          const tx = db.transaction(['geometry','meta'], 'readwrite'), r = tx.objectStore('meta').get('source');
          r.onsuccess = () => { if (r.result === signature) tx.objectStore('geometry').put({version:CACHE_VERSION, signature, packet}, key); };
          tx.oncomplete = resolve; tx.onabort = tx.onerror = () => reject(tx.error);
        }); return true;
      } catch { stats.errors++; return false; }
    },
    close() { db.close(); },
  };
}
export function validGeometryPacket(packet) {
  if (!packet || typeof packet.name!=='string' || !Array.isArray(packet.buffers) || (!packet.buffers.length && !packet.gfx?.length) ||
    (packet.gfx !== undefined && !Array.isArray(packet.gfx)) ||
    !Number.isInteger(packet.tris) || packet.tris<=0 || !Array.isArray(packet.materials) || !packet.plan) return false;
  const plan=packet.plan,finite=a=>Array.isArray(a)&&a.every(Number.isFinite);
  if (!Array.isArray(plan.solids) || !plan.solids.every(s=>s&&Number.isFinite(s.h)&&Array.isArray(s.ring)&&s.ring.every(p=>finite(p)&&p.length===2)) ||
    !Array.isArray(plan.colliders) || !plan.colliders.every(p=>finite(p)&&p.length===3) || !Array.isArray(plan.plants) || !plan.info) return false;
  const ids=new Set(packet.materials.map(m=>m?.id));
  if (ids.size!==packet.materials.length || !packet.materials.every(m => m && Number.isInteger(m.id) && typeof m.key==='string' && typeof m.json?.type === 'string' && m.textures && Object.values(m.textures).every(t =>
    t &&
    t.props && Array.isArray(t.repeat) && Array.isArray(t.offset) && Array.isArray(t.center) &&
    (typeof t.src === 'string' || (ArrayBuffer.isView(t.pixels) && t.width > 0 && t.height > 0 && (t.dataTexture || t.pixels.length === t.width * t.height * 4)))))) return false;
  return packet.buffers.every(b =>
    b && ids.has(b.material) && b.frame && ['ox','oz','th','y0'].every(k=>Number.isFinite(b.frame[k])) &&
    b.p instanceof Float32Array && b.n instanceof Float32Array && b.c instanceof Float32Array && b.u instanceof Float32Array &&
    (b.i instanceof Uint16Array || b.i instanceof Uint32Array) && b.p.length % 3 === 0 && b.n.length === b.p.length &&
    b.c.length === b.p.length && b.u.length * 3 === b.p.length * 2 && b.i.length % 3 === 0 &&
    b.sphere?.length === 4 && b.sphere.every(Number.isFinite) && b.sphere[3] >= 0 &&
    [b.p,b.n,b.c,b.u].every(a => a.every(Number.isFinite)) && b.i.every(i => i < b.p.length / 3)) &&
    (packet.gfx??[]).every(b =>
      b && typeof b.pool==='string' && b.pool.length>0 && b.kind==='opaque' && ['core','near'].includes(b.bk) &&
      b.frame && ['ox','oz','th','y0'].every(k=>Number.isFinite(b.frame[k])) && Number.isFinite(b.nearR) && b.nearR>0 &&
      b.p instanceof Float32Array && b.p.length>0 && b.p.length%3===0 && b.n instanceof Float32Array && b.n.length===b.p.length &&
      b.u instanceof Float32Array && b.u.length*3===b.p.length*2 && b.t instanceof Float32Array && b.t.length===b.p.length &&
      (b.l instanceof Uint8Array || b.l instanceof Uint16Array || b.l instanceof Float32Array) && b.l.length*3===b.p.length &&
      (b.a instanceof Uint8Array || b.a instanceof Float32Array) && b.a.length*3===b.p.length*4 &&
      (b.i instanceof Uint16Array || b.i instanceof Uint32Array) && b.i.length>0 && b.i.length%3===0 && b.i.every(i=>i<b.p.length/3) &&
      Array.isArray(b.sphere) && b.sphere.length===4 && b.sphere.every(Number.isFinite) && b.sphere[3]>=0 &&
      [b.p,b.n,b.u,b.t].every(a=>a.every(Number.isFinite)) && b.t.every(x=>x>=0) &&
      b.l.every(x=>Number.isInteger(x)&&x>=0&&x<=255) && b.a.every((x,i)=>x===(i%4===1?2:0))) &&
    [...packet.buffers,...(packet.gfx??[])].reduce((n,b)=>n+b.i.length/3,0)===packet.tris;
}

export function createLandmarkWorker(entries, tier) {
  if (typeof Worker !== 'function' || typeof OffscreenCanvas !== 'function') return null;
  let worker;
  try { worker = new Worker(new URL('./idle_build.js', import.meta.url), { type: 'module', name: 'hp3d-landmarks' }); }
  catch { return null; } // Disabled workers must reach the existing local fallback.
  const pending = new Map(); let sequence = 0, broken = null;
  worker.onmessage = ({data}) => { const p = pending.get(data.id); if (!p) return; pending.delete(data.id); data.error ? p.reject(new Error(data.error)) : p.resolve(data.result); };
  worker.onerror = e => { broken = new Error(e.message || 'landmark worker'); for (const p of pending.values()) p.reject(broken); pending.clear(); };
  const call = (type, data = {}) => {
    if (broken) return Promise.reject(broken);
    const id = ++sequence;
    return new Promise((resolve, reject) => { pending.set(id, {resolve,reject}); worker.postMessage({id,type,...data}); });
  };
  const ready = call('init', {entries,tier});
  // The caller awaits this at the world hook; avoid an early unhandled rejection.
  ready.catch(() => {});
  return { ready, async plan(data) { await ready; return call('plan', {data}); }, async build(name, gfx = null) { await ready; return call('build', gfx ? {name,gfx} : {name}); },
    async enableGfx() { await ready; return call('gfx-init'); },
    close() { worker.terminate(); for (const p of pending.values()) p.reject(new Error('worker closed')); pending.clear(); } };
}

const textureFields = ['mapping','wrapS','wrapT','magFilter','minFilter','anisotropy','format','type','colorSpace','generateMipmaps','premultiplyAlpha','flipY','unpackAlignment','rotation'];
const textureSlots = ['map','emissiveMap','alphaMap','normalMap','bumpMap','roughnessMap','metalnessMap','aoMap','specularMap'];

// Detached owners retain the exact night hooks and the legacy fade clone's
// (deliberately unpatched) program. Constructors use a private UUID stream so
// extra warming cannot change procedural painters or the game's random stream.
let landmarkWarmAPI, landmarkWarmLoading, landmarkWarmSerial = 0, landmarkWarmSeed = 0x173;
const landmarkWarmOwners = new WeakMap(), landmarkWarmScenes = new WeakSet();
function landmarkWarmSync(fn) {
  const previous = Math.random;
  try {
    Math.random = () => { landmarkWarmSeed = (Math.imul(1664525, landmarkWarmSeed) + 1013904223) >>> 0; return landmarkWarmSeed / 4294967296; };
    return fn();
  } finally { Math.random = previous; }
}
function prepareLandmarkWarm() {
  if (typeof window === 'undefined' && !globalThis.__hp?.renderer) return null;
  return landmarkWarmLoading ??= import('../gfx/warmup.js').then(api => { landmarkWarmAPI = api; return api; });
}
function registerLandmarkOwners(meshes) {
  const rows = [];
  for (const object of meshes) {
    if (!object.isMesh || object.userData.gfxLandmark) continue;
    const geometry = object.geometry;
    const layout = [!!object.isInstancedMesh, !!object.isSkinnedMesh, !!object.instanceColor, object.receiveShadow,
      ...Object.entries(geometry.attributes).sort().map(([key, a]) => `${key}:${a.itemSize}:${a.normalized}:${a.array.constructor.name}`),
      ...Object.entries(geometry.morphAttributes).map(([key, a]) => `${key}:${a.length}`)].join('|');
    for (const source of [object.material].flat()) {
      if (!source) continue;
      let layouts = landmarkWarmOwners.get(source);
      if (!layouts) landmarkWarmOwners.set(source, layouts = new Map());
      let owners = layouts.get(layout);
      if (!owners) {
        owners = ['original', 'fade'].map(mode => {
          const owner = landmarkWarmSync(() => object.clone(false));
          owner.material = null; owner.visible = true; owner.frustumCulled = false;
          let material;
          const factory = () => {
            // At initial hydration __hp does not exist yet. warmAll invokes
            // this factory after world construction, before boot.finish, so
            // real kit/night parts outside worker packets join the same pass.
            const scene = globalThis.__hp?.scene;
            if (scene && !landmarkWarmScenes.has(scene)) {
              landmarkWarmScenes.add(scene);
              const parts = [];
              scene.traverse(o => {
                if (o.isMesh && (o.name.startsWith('lmp_') || [o.material].flat().some(m => m?.userData?.lmNight || m?.name?.endsWith('_night')))) parts.push(o);
              });
              registerLandmarkOwners(parts);
            }
            return material ??= landmarkWarmSync(() => {
              const copy = source.clone();
              if (mode === 'original') {
                copy.onBeforeCompile = source.onBeforeCompile;
                copy.customProgramCacheKey = source.customProgramCacheKey;
                copy.onBeforeRender = source.onBeforeRender;
              } else { copy.transparent = true; copy.opacity = 0; }
              return copy;
            });
          };
          landmarkWarmAPI.registerWarm({ id: `lm:night-fade:${++landmarkWarmSerial}`, object: owner, factory, targets: ['scene'],
            random: () => (landmarkWarmSeed = (Math.imul(1664525, landmarkWarmSeed) + 1013904223) >>> 0) / 4294967296 });
          return { owner, factory };
        });
        layouts.set(layout, owners);
      }
      rows.push(...owners);
    }
  }
  return [...new Set(rows)];
}
function warmLandmarkGeometry(meshes, THREE) {
  const prepared = prepareLandmarkWarm();
  if (!prepared) return null;
  return prepared.then(async () => {
    const owners = registerLandmarkOwners(meshes), hp = globalThis.__hp;
    if (!owners.length || !hp?.renderer) return;
    const scene = landmarkWarmSync(() => new THREE.Scene());
    for (const { owner, factory } of owners) { owner.material = factory(); scene.add(owner); }
    const renderer = hp.renderer, previous = renderer.getRenderTarget();
    try {
      let ready;
      try {
        renderer.setRenderTarget(hp.post?.scenePass?.sceneRT ?? null);
        ready = landmarkWarmSync(() => renderer.compileAsync(scene, hp._aerialCam || hp.camera, hp.scene));
      } finally {
        // compileAsync reads target/lights synchronously; driver polling must
        // never leave the live renderer on a warm-up target across an await.
        renderer.setRenderTarget(previous);
      }
      await ready;
    } finally { scene.clear(); }
  });
}

// Hydration creates BufferAttribute views, never copies/tessellates vertex arrays.
// Bounding spheres were computed in the worker. Each yielded unit is small.
export function* hydrateGeometry(packet, THREE, materialCache, world, gfx = null) {
  const byId = new Map();
  for (const item of packet.materials) {
    let m = materialCache.get(item.key);
    if(m)for(const data of Object.values(item.textures))data.bitmap?.close();
    if (!m) {
      m = new THREE.MaterialLoader().parse(item.json);
      for (const [slot, data] of Object.entries(item.textures)) {
        let t;
        if(data.bitmap){
          t=new THREE.CanvasTexture(data.bitmap);
          const bitmap=data.bitmap;t.addEventListener('dispose',()=>bitmap.close());
        }
        else if (data.src) t = new THREE.TextureLoader().load(data.src);
        else if (data.dataTexture) { t = new THREE.DataTexture(data.pixels, data.width, data.height, data.props.format, data.props.type); }
        else {
          const cv = document.createElement('canvas'); cv.width=data.width;cv.height=data.height;
          const ctx=cv.getContext('2d',{willReadFrequently:true});yield 'canvas:'+item.key;
          // Large atlases (including Opera's unchanged banner atlas) must not
          // become one indivisible multi-megabyte UI copy. Preserve every pixel,
          // but copy at most 64 KiB per yielded unit, including a partial last row.
          const stride=data.width*4,rows=Math.max(1,Math.floor(65536/stride));
          for(let y=0;y<data.height;y+=rows){
            const height=Math.min(rows,data.height-y);
            const pixels=new Uint8ClampedArray(data.pixels.buffer,data.pixels.byteOffset+y*stride,height*stride);
            ctx.putImageData(new ImageData(pixels,data.width,height),0,y);yield 'pixels:'+item.key;
          }
          t = new THREE.CanvasTexture(cv);
        }
        Object.assign(t, data.props); t.repeat.fromArray(data.repeat);t.offset.fromArray(data.offset);t.center.fromArray(data.center);t.needsUpdate=true;m[slot]=t;
        yield 'texture:'+item.key+':'+slot;
      }
      m.needsUpdate=true; materialCache.set(item.key,m);
      if (item.night && world.facadeMats && !world.facadeMats.includes(m)) world.facadeMats.push(m);
    }
    byId.set(item.id,m); yield 'material:'+item.key;
  }
  const meshes=[];
  for (const b of packet.buffers) {
    const g=new THREE.BufferGeometry();
    for(const [name,a,size] of [['position',b.p,3],['normal',b.n,3],['color',b.c,3],['uv',b.u,2]])g.setAttribute(name,new THREE.BufferAttribute(a,size));
    g.setIndex(new THREE.BufferAttribute(b.i,1));g.boundingSphere=new THREE.Sphere(new THREE.Vector3(...b.sphere.slice(0,3)),b.sphere[3]);
    const m=new THREE.Mesh(g,byId.get(b.material));m.name=`lmp_${packet.name}_${b.mk}${b.bk==='core'?'':'_'+b.bk}`;
    m.castShadow=true;m.receiveShadow=true;
    if(b.bk==='near'){m.userData.noMerge=true;m.userData.farHide={x:b.frame.ox,z:b.frame.oz,r:b.nearR};}
    m.updateMatrixWorld(true);meshes.push(m);yield 'mesh:'+packet.name+':'+b.mk;
  }
  if(gfx)for(const [index,b] of (packet.gfx??[]).entries()){
    const g=new THREE.BufferGeometry();
    for(const [name,a,size] of [['position',b.p,3],['normal',b.n,3],['uv',b.u,2],['gfxTint',b.t,3],['gfxLayer',b.l,1],['gfxAux',b.a,4]])g.setAttribute(name,new THREE.BufferAttribute(a,size));
    g.setIndex(new THREE.BufferAttribute(b.i,1));g.boundingSphere=new THREE.Sphere(new THREE.Vector3(...b.sphere.slice(0,3)),b.sphere[3]);
    gfx.prepare(g);const m=new THREE.Mesh(g,gfx.material(b.pool,b.kind));
    m.name=`lmp_${packet.name}_gfx_${b.kind}${index}${b.bk==='near'?'_near':''}`;
    m.castShadow=true;m.receiveShadow=true;m.userData.gfxLandmark=true;
    if(b.bk==='near'){m.userData.noMerge=true;m.userData.farHide={x:b.frame.ox,z:b.frame.oz,r:b.nearR};}
    m.updateMatrixWorld(true);meshes.push(m);yield 'gfx:'+packet.name+':'+index;
  }
  const warm = warmLandmarkGeometry(meshes, THREE);
  if (warm) yield warm;
  return meshes;
}

// Atomic publication. Only a short opacity transition when it can be seen;
// reduced motion uses 120 ms opacity (no translation/scale/camera movement).
export function landmarkFadeAt(progress) {
  const x=Math.max(0,Math.min(1,progress)); if(x===0||x===1)return x;
  // css/uikit-tokens.css: --pc-motion-ease = cubic-bezier(.2,.8,.2,1).
  let lo=0,hi=1,t=.5;
  for(let i=0;i<14;i++){t=(lo+hi)/2;const u=1-t,bx=3*u*u*t*.2+3*u*t*t*.2+t*t*t;if(bx<x)lo=t;else hi=t;}
  const u=1-t;return 3*u*u*t*.8+3*u*t*t+t*t*t;
}
export function publishLandmark(scene, meshes, world, { late = false, reduced = false, raf = globalThis.requestAnimationFrame } = {}) {
  const hp=globalThis.__hp, camera=hp?._aerialCam||hp?.camera;
  let visible=false;
  if(late&&camera&&hp?.THREE&&document.getElementById('titleScreen')?.classList.contains('hidden')){
    camera.updateMatrixWorld(true);
    const frustum=new hp.THREE.Frustum().setFromProjectionMatrix(new hp.THREE.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    visible=meshes.some(m=>frustum.intersectsObject(m));
  }
  const copies=new Map();
  // Keep the original depth writes during opacity blending. Disabling them
  // lets rear walls paint over the facade cards inside a merged building mesh.
  if(visible)for(const m of meshes){if(m.userData.gfxLandmark)continue;let c=copies.get(m.material);if(!c){c=m.material.clone();c.transparent=true;c.opacity=0;copies.set(m.material,c);}m.userData.lmOriginalMaterial=m.material;m.material=c;}
  for(const m of meshes){scene.add(m);m.updateMatrixWorld(true);m.matrixAutoUpdate=false;
    const f=m.userData.farHide;if(late&&f&&world.farHideList)world.farHideList.push([m,f.x,f.z,f.r*f.r,false]);}
  if(copies.size){let first;const duration=reduced?120:220;const frame=t=>{first??=t;const a=Math.min(1,(t-first)/duration),opacity=landmarkFadeAt(a);
    for(const c of copies.values())c.opacity=opacity;
    if(a<1)raf(frame);else{for(const m of meshes){if(m.userData.lmOriginalMaterial){m.material=m.userData.lmOriginalMaterial;delete m.userData.lmOriginalMaterial;}}for(const c of copies.values())c.dispose();}};raf(frame);}
}

// Static ESM edges only. Tokenize before looking for declarations so quoted
// examples, templates, comments and compact release syntax cannot confuse us.
export function workerImportSpecifiers(source) {
  const tokens = [];
  let i = 0, previous = '', depth = 0;
  const parentheses = [];
  const quoted = quote => {
    const start = ++i;
    while (i < source.length) {
      if (source[i] === '\\') { i += 2; continue; }
      if (source[i] === quote) { const end = i++; return { start, end, spec: source.slice(start, end) }; }
      i++;
    }
    return { start, end: i, spec: source.slice(start, i) };
  };
  const regexStart = previous => !previous || /^(?:[=(:,;[!&|?{}]|return|throw|case|yield|=>|control\))$/.test(previous);
  const regex = () => {
    i++; let bracket = false;
    while (i < source.length) {
      const c = source[i++];
      if (c === '\\') { i++; continue; }
      if (c === '[') bracket = true;
      if (c === ']') bracket = false;
      if (c === '/' && !bracket) break;
    }
    while (i < source.length && /[a-z]/i.test(source[i])) i++;
  };
  const template = () => {
    i++;
    while (i < source.length) {
      if (source[i] === '\\') { i += 2; continue; }
      if (source[i] === '`') { i++; return; }
      if (source[i] === '$' && source[i + 1] === '{') {
        i += 2; let braces = 1, previous = '';
        while (i < source.length && braces) {
          const c = source[i];
          if (/\s/.test(c)) { i++; continue; }
          if (c === '"' || c === "'") { quoted(c); previous = 'literal'; }
          else if (c === '`') { template(); previous = 'literal'; }
          else if (c === '/' && source[i + 1] === '/') { while (i < source.length && source[i] !== '\n') i++; }
          else if (c === '/' && source[i + 1] === '*') { const end = source.indexOf('*/', i + 2); i = end < 0 ? source.length : end + 2; }
          else if (c === '/' && regexStart(previous)) { regex(); previous = 'literal'; }
          else if (/[\w$]/.test(c)) { const start = i++; while (i < source.length && /[\w$]/.test(source[i])) i++; previous = source.slice(start, i); }
          else { if (c === '{') braces++; if (c === '}') braces--; previous = c; i++; }
        }
      } else i++;
    }
  };
  while (i < source.length) {
    const c = source[i];
    if (/\s/.test(c)) { i++; continue; }
    if (c === '/' && source[i + 1] === '/') { while (i < source.length && source[i] !== '\n') i++; continue; }
    if (c === '/' && source[i + 1] === '*') { const end = source.indexOf('*/', i + 2); i = end < 0 ? source.length : end + 2; continue; }
    if (c === '"' || c === "'") { tokens.push({ type: 'string', ...quoted(c), depth }); previous = 'literal'; continue; }
    if (c === '`') { template(); previous = 'literal'; continue; }
    if (c === '/' && regexStart(previous)) { regex(); previous = 'literal'; continue; }
    if (/[\w$]/.test(c)) {
      const start = i++;
      while (i < source.length && /[\w$]/.test(source[i])) i++;
      previous = source.slice(start, i); tokens.push({ type: 'word', value: previous, depth }); continue;
    }
    if (c === '=' && source[i + 1] === '>') { previous = '=>'; i += 2; continue; }
    if (c === '(') parentheses.push(/^(?:if|while|for|with|switch|catch)$/.test(previous));
    if (c === ')' && parentheses.pop()) { previous = 'control)'; i++; continue; }
    if (c === '}') depth--;
    tokens.push({ type: 'punct', value: c, depth });
    if (c === '{') depth++;
    previous = c; i++;
  }
  const result = [];
  for (let j = 0; j < tokens.length; j++) {
    const token = tokens[j], next = tokens[j + 1];
    if (token.depth !== 0 || token.type !== 'word' || !['import', 'export'].includes(token.value) || !next) continue;
    if (token.value === 'import' && next.type === 'string') { result.push({ start: next.start, end: next.end, spec: next.spec }); continue; }
    if (token.value === 'import' && ['(', '.'].includes(next.value)) continue;
    if (token.value === 'export' && !['{', '*'].includes(next.value)) continue;
    for (let k = j + 1; k < tokens.length; k++) {
      const current = tokens[k], spec = tokens[k + 1];
      if (current.depth === 0 && current.value === 'from' && spec?.type === 'string') {
        result.push({ start: spec.start, end: spec.end, spec: spec.spec }); j = k + 1; break;
      }
      if (current.depth === 0 && [';', 'import', 'export'].includes(current.value)) break;
    }
  }
  return result;
}

async function workerMain() {
  globalThis.__LM_WORKER = true;
  globalThis.window = globalThis;
  globalThis.document = {
    createElement(tag) {
      if(tag!=='canvas')throw new Error('worker element '+tag);
      const canvas=new OffscreenCanvas(1,1),getContext=canvas.getContext.bind(canvas);
      // Every atlas is read back to pixels for IDB/transfer, often reused by
      // several modules. Ask for a readback canvas, avoiding GPU queue waits.
      canvas.getContext=(kind,options)=>getContext(kind,kind==='2d'?{...options,willReadFrequently:true}:options);
      return canvas;
    },
    createElementNS(ns,tag) {
      if(tag!=='img')throw new Error('worker image '+tag);
      const handlers=new Map();return {width:0,height:0,addEventListener(k,f){handlers.set(k,f);},removeEventListener(k){handlers.delete(k);},set src(v){this._src=v;queueMicrotask(()=>handlers.get('load')?.call(this));},get src(){return this._src;}};
    },
  };
  // Banner atlas schedules painting; run it before packing materials.
  globalThis.requestIdleCallback = fn => setTimeout(() => fn({timeRemaining:()=>50}),0);
  let state;
  const base=new URL('../',import.meta.url), sources=new Map(), urls=new Map();
  const fetchSource=async url=>{if(!sources.has(url)){const r=await fetch(url,{cache:'no-cache'});if(!r.ok)throw new Error(`lm source ${r.status}: ${url}`);sources.set(url,await r.text());}return sources.get(url);};
  const loadFonts=async()=>{
    if(!state.entries.some(([name])=>name==='nhahat'))return 0;
    if(typeof FontFace!=='function'||!globalThis.fonts)throw new Error('worker CSS fonts unavailable');
    const cssURL=new URL('../../css/ui3/fonts.css',import.meta.url).href;
    const faces=landmarkFontFaces(await fetchSource(cssURL),cssURL);
    if(!faces.length)throw new Error('landmark font declarations missing');
    await Promise.all(faces.map(async f=>{
      const r=await fetch(f.url);if(!r.ok)throw new Error('landmark font '+r.status);
      const bytes=await r.arrayBuffer();sources.set(f.url,'sha256:'+await sourceHash(bytes));
      globalThis.fonts.add(await new FontFace(f.family,bytes,f.descriptors).load());
    }));
    globalThis.document.fonts=globalThis.fonts;
    return faces.length;
  };
  const moduleURL=async url=>{
    if(url===new URL('./idle_build.js',import.meta.url).href)return url;
    if(urls.has(url))return urls.get(url);
    const promise=(async()=>{
      let source=await fetchSource(url);
      if(url.endsWith('/device.js'))source=`export const TIER=${state.tier},LITE=TIER<=1;`;
      const imports=workerImportSpecifiers(source);
      for(const {start,end,spec} of imports.reverse()){
        let target;
        if(spec==='three')target=new URL('../lib/three.module.js',base).href;
        else if(spec.startsWith('three/addons/'))target=await moduleURL(new URL('../lib/jsm/'+spec.slice(13),base).href);
        else if(spec.startsWith('.'))target=await moduleURL(new URL(spec,url).href);
        else throw new Error('lm worker import '+spec);
        source=source.slice(0,start)+target+source.slice(end);
      }
      return URL.createObjectURL(new Blob([source],{type:'text/javascript'}));
    })();urls.set(url,promise);return promise;
  };
  const loadConverter=()=>import(new URL('../gfx/lm/convert.js',import.meta.url).href);
  async function initialize({entries,tier}){
    state={tier,entries,plans:new Map(),packets:new Map()};
    const load=async relative=>import(await moduleURL(new URL(relative,import.meta.url).href));
    const [index,kit,THREE,terrain,modules]=await Promise.all([
      load('./index.js'),load('./kit.js'),import(new URL('../lib/three.module.js',base)),load('../terrain.js'),
      Promise.all(entries.map(async([name,file])=>[name,(await load(file)).default])),
      // Fence placement reads the world's road surface; hash source/deps too.
      moduleURL(new URL('../roadnet.js',import.meta.url).href),
      loadFonts().then(n=>{state.fonts=n;}),
    ]);
    Object.assign(state,{index,kit,THREE,terrain,modules:new Map(modules)});
    // Source changes in the scheduler/codec also invalidate old packets.
    await fetchSource(import.meta.url);
    state.signature=await sourceHash([...sources].sort(([a],[b])=>a.localeCompare(b)).map(([u,s])=>u+'\n'+s).join('\n'));
    state.cache=await openGeometryCache(state.signature);
    return {signature:state.signature,cache:state.cache.stats,fonts:state.fonts,bitmapTextures:typeof createImageBitmap==='function'};
  }
  async function enableGfx(){
    if(state.converter)return {signature:state.signature};
    await fetchSource(new URL('../gfx/lm/convert.js',import.meta.url).href);
    state.converter=await loadConverter();
    state.signature=await sourceHash([...sources].sort(([a],[b])=>a.localeCompare(b)).map(([u,s])=>u+'\n'+s).join('\n'));
    state.cache.close();state.cache=await openGeometryCache(state.signature);state.packets?.clear();
    return {signature:state.signature};
  }
  function context(data, metadata=false){
    const world={...data.world,lmMasses:[],facadeMats:[]},missing=new Map();
    world.roadNet={surfaceAt(x,z){const key=x+','+z;if(data.roads&&key in data.roads)return data.roads[key];missing.set(key,[x,z]);return 0;}};
    const deps={world,LAND_H:data.LAND_H,groundHeightNoDeck:state.terrain.groundHeightNoDeck,
      lmOffStreet:(P,m)=>data.offStreet?.[m]||P};
    const {k,pend}=state.index.makeCtx(data.name,data.target,deps,null);
    if(metadata){
      const builder=k.builder;
      k.builder=(opt={})=>{const B=builder(opt);for(const method of ['poly','quad','flatPoly','box','box2','prism','lathe','cyl','sweep','tube','loft','wall','flatPolyZ'])B[method]=function(){return this;};return B;};
    }
    return {k,pend,world,missing};
  }
  async function plan(data){
    const key=await cacheKey(state.signature+'\n'+data.name,state.tier,JSON.stringify({world:data.world,offStreet:data.offStreet,LAND_H:data.LAND_H}));
    const cached=await state.cache.get(key);
    if(cached){state.plans.set(data.name,{data,key,plan:cached.plan});state.packets.set(data.name,cached);return {plan:cached.plan,cacheHit:true,key};}
    const {k,pend,missing}=context(data,true),mod=state.modules.get(data.name),info=(await mod.build(k))||{};
    if(missing.size)return {queries:[...missing],key};
    const p={solids:pend.solids,colliders:pend.colliders,plants:pend.plants,frame:k.F,info};
    state.plans.set(data.name,{data,key,plan:p});return {plan:p,key,cacheHit:false};
  }
  function serializeMaterial(m,id,key,night){
    const saved={},textures={};
    for(const slot of textureSlots)if(m[slot]){const t=m[slot],im=t.image;saved[slot]=t;m[slot]=null;
      const props=Object.fromEntries(textureFields.map(f=>[f,t[f]]));const data={props,repeat:t.repeat.toArray(),offset:t.offset.toArray(),center:t.center.toArray()};
      if(im?.src)data.src=im.src;
      else if(im?.data)Object.assign(data,{dataTexture:true,width:im.width,height:im.height,pixels:im.data.slice()});
      else if(im?.getContext)Object.assign(data,{width:im.width,height:im.height,pixels:im.getContext('2d').getImageData(0,0,im.width,im.height).data});
      else throw new Error('texture source '+m.name+':'+slot);
      textures[slot]=data;
    }
    let json;try{json=m.toJSON();}finally{Object.assign(m,saved);}
    return {id,key,json,textures,night};
  }
  async function build(name, gfx = null){
    const item=state.plans.get(name);if(!item)throw new Error('unplanned '+name);
    const key=await geometryPacketKey(item.key,gfx);
    let packet=gfx?await state.cache.get(key):state.packets.get(name);
    if(!gfx&&(packet?.gfxKey||packet?.gfx?.length))packet=null;
    if(!packet&&!gfx)packet=await state.cache.get(key);
    const hit=!!packet;
    if(!packet){
      const {k,pend,world,missing}=context(item.data),start=performance.now();state.kit.initKit(world);
      const info=(await state.modules.get(name).build(k))||{};if(missing.size)throw new Error('unresolved road query');
      // Deferred canvas text must finish before its immutable pixel snapshot.
      await new Promise(r=>setTimeout(r,0));
      let converted;
      if(gfx){
        if(!state.converter)throw Error('XB9 converter not activated');
        const raw=[];for(const B of pend.builders)for(const b of B.bufs.values())if(b.i.length)raw.push({...b,key:(B.custom.has(b.mk)?name:'kit')+':'+b.mk,frame:B.f,nearR:B.nearR});
        converted=state.converter.convertLandmarkBuffers(raw,gfx);
      }
      const buffers=[],materials=[],seen=new Map();let tris=converted?.converted.tris??0;
      for(const B of pend.builders)for(const b of B.bufs.values()){
        if(!b.i.length || gfx?.rows[(B.custom.has(b.mk)?name:'kit')+':'+b.mk])continue;
        const custom=B.custom.get(b.mk),m=custom?custom.m:state.kit.material(b.mk);
        let id=seen.get(m);if(id===undefined){id=materials.length;seen.set(m,id);materials.push(serializeMaterial(m,id,custom?name+':'+b.mk:'kit:'+b.mk,world.facadeMats.includes(m)));}
        const p=new Float32Array(b.p),n=new Float32Array(b.n),c=new Float32Array(b.c),u=new Float32Array(b.u),i=p.length/3>65535?new Uint32Array(b.i):new Uint16Array(b.i);
        const g=new state.THREE.BufferGeometry();g.setAttribute('position',new state.THREE.BufferAttribute(p,3));g.computeBoundingSphere();const s=g.boundingSphere;
        buffers.push({p,n,c,u,i,mk:b.mk,bk:b.bk,frame:B.f,nearR:B.nearR,material:id,sphere:[...s.center.toArray(),s.radius]});g.dispose();tris+=i.length/3;
      }
      packet={name,buffers,materials,plan:{...item.plan,info},tris,workerMs:performance.now()-start,...(gfx?{gfx:converted.gfx,gfxKey:key}:{})};
      await state.cache.put(key,packet);
    }
    state.packets.delete(name);return {...packet,cacheHit:hit,key,cache:{...state.cache.stats}};
  }
  let chain=Promise.resolve();
  globalThis.onmessage=({data})=>{chain=chain.then(async()=>{try{
    const result=data.type==='init'?await initialize(data):data.type==='plan'?await plan(data.data):data.type==='gfx-init'?await enableGfx():await build(data.name,data.gfx);
    if(data.type==='build'&&typeof createImageBitmap==='function'){
      // ImageBitmap upload ignores Texture.flipY/premultiplyAlpha. Apply those
      // exact flags here, in the worker; the UI only attaches the bitmap.
      for(const m of result.materials)for(const t of Object.values(m.textures))if(t.pixels&&!t.dataTexture){
        try{t.bitmap=await createImageBitmap(new ImageData(t.pixels,t.width,t.height),{
          imageOrientation:t.props.flipY?'flipY':'none',premultiplyAlpha:t.props.premultiplyAlpha?'premultiply':'none',colorSpaceConversion:'none'});}
        catch{result.bitmapFallbacks=(result.bitmapFallbacks||0)+1;}
      }
    }
    // Pixel snapshots are owned by this packet too. Transfer them as well as
    // vertices, so a large atlas is not synchronously cloned onto the UI thread.
    const transfer=data.type==='build'?[...new Set([
      ...result.buffers.flatMap(b=>[b.p.buffer,b.n.buffer,b.c.buffer,b.u.buffer,b.i.buffer]),
      ...(result.gfx??[]).flatMap(b=>[b.p.buffer,b.n.buffer,b.u.buffer,b.t.buffer,b.l.buffer,b.a.buffer,b.i.buffer]),
      ...result.materials.flatMap(m=>Object.values(m.textures).flatMap(t=>t.pixels?[t.pixels.buffer]:[])),
      ...result.materials.flatMap(m=>Object.values(m.textures).flatMap(t=>t.bitmap?[t.bitmap]:[])),
    ])]:[];
    globalThis.postMessage({id:data.id,result},transfer);
  }catch(e){globalThis.postMessage({id:data.id,error:String(e)+'\n'+(e.stack||'')});}});};
}
// WebKit can evaluate a module-worker entry again when a Blob dependency imports
// it. Keep the original handler/initialized closure; the marker is set at entry.
if(typeof WorkerGlobalScope!=='undefined'&&globalThis instanceof WorkerGlobalScope&&!globalThis.__LM_WORKER)workerMain();
