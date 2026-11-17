// A6: one recycled, street-bucketed atlas. No three/DOM imports: allocator and
// raster contract also run under node with a fake canvas; the worker shares them.
import { qaAllowed } from './qagate.js';
import { isBrand, brandWatchHit } from './brands.js';
import wordCopy from '../content/v2/ui/shop_sign_words.json' with { type: 'json' };
import { contentTable, contentText, drawUiText, uiPlain } from './shared/ui_text.js';

const W = contentTable(wordCopy, 'content/v2/ui/shop_sign_words.json');
const wordIndices = new Map(W.words.map((text, word) => [text, word]));

export const SIGN_RADIUS = 250;
export const SIGN_BUCKET = 64;
export const SIGN_PREFETCH = 32;
export const SIGN_FRAME_MS = 2;
export const SIGN_FRAME_JOBS = 2;
const PALETTE = ['#a8463e', '#3d5f8f', '#3e6b4b', '#b98a4c', '#3a3a40', '#7a4f76'];

export function signAtlasLayout(tier) {
  const scale = tier >= 2 ? 0.5 : 0.25, size = tier >= 2 ? 2048 : 1024;
  const cellW = 512 * scale, cellH = 96 * scale, cols = 8, rows = Math.floor(size / cellH);
  const padX = 4 * scale, inkW = cellW - padX * 2, inkH = Math.round(77 * inkW / 512);
  const padY = Math.floor((cellH - inkH) / 2), maxMip = tier >= 2 ? 4 : 3;
  let bytes = 0;
  for (let level = 0; level <= maxMip; level++) bytes += (size >> level) ** 2 * 4;
  return { size, scale, cellW, cellH, cols, rows, capacity: cols * rows, padX, padY, inkW, inkH, maxMip, bytes, estimateBytes: size * size * 4 * 4 / 3 };
}

export function prepareShopSigns(rows, anchors, photoBackground, allowProc, groundHeight) {
  const signs = [], stats = { unknownWords: 0 };
  for (let id = 0; id < rows.length; id++) {
    const [x, z, rot, text] = rows[id];
    if (isBrand(text) || brandWatchHit(text)) continue;
    const word = wordIndices.get(text);
    if (word === undefined) { stats.unknownWords++; continue; }
    const a = anchors ? anchors[id] : null;
    if (anchors ? !a : !allowProc(x, z)) continue;
    const pb = a ? photoBackground(a[5]) : null;
    // The old palette index restarted every 424 catalogue rows, BEFORE filtering.
    const background = pb ? 'rgb(' + pb[0] + ',' + pb[1] + ',' + pb[2] + ')' : PALETTE[(text.length + id % 424) % PALETTE.length];
    const ink = pb && 0.2126 * pb[0] + 0.7152 * pb[1] + 0.0722 * pb[2] > 150 ? '#2a2622' : '#f2efe6';
    signs.push({ id, text, word, x: a ? a[0] : x, y: a ? a[1] : groundHeight(x, z) + 3.35, z: a ? a[2] : z,
      rot: a ? a[3] : rot, width: a ? a[4] : 4.2, background, ink });
  }
  Object.defineProperty(signs, 'stats', { value: stats });
  return signs;
}

export class SignCellLRU {
  constructor(capacity, signCount) {
    this.owner = new Int32Array(capacity).fill(-1);
    this.slot = new Int32Array(signCount).fill(-1);
    this.used = new Float64Array(capacity);
    this.version = new Uint32Array(capacity);
    this.clock = 0;
    this.evicted = -1;
  }
  // @frame
  touch(id) {
    const cell = this.slot[id];
    if (cell >= 0) this.used[cell] = ++this.clock;
    return cell;
  }
  // @endframe
  // @frame
  acquire(id, pinned, busy, prefetch = false) {
    this.evicted = -1;
    let cell = this.touch(id);
    if (cell >= 0) return cell;
    let oldest = Infinity;
    for (let i = 0; i < this.owner.length; i++) {
      const owner = this.owner[i];
      if (owner < 0) { cell = i; break; }
      if ((!busy || !busy[i]) && pinned[owner] !== 1 && (!prefetch || !pinned[owner]) && this.used[i] < oldest) { oldest = this.used[i]; cell = i; }
    }
    if (cell < 0) return -1; // All cells protected: never alias a live sign.
    this.evicted = this.owner[cell];
    if (this.evicted >= 0) this.slot[this.evicted] = -1;
    this.owner[cell] = id;
    this.slot[id] = cell;
    this.used[cell] = ++this.clock;
    this.version[cell]++;
    return cell;
  }
  // @endframe
}

export class SignResidency {
  constructor(signs) {
    this.signs = signs;
    this.wanted = new Uint8Array(signs.length);
    this.distance2 = new Float64Array(signs.length);
    this.buckets = new Map();
    this.x = Infinity; this.z = Infinity; this.required = 0;
    for (let i = 0; i < signs.length; i++) {
      const s = signs[i], key = Math.floor(s.x / SIGN_BUCKET) * 65536 + Math.floor(s.z / SIGN_BUCKET);
      let bucket = this.buckets.get(key);
      if (!bucket) this.buckets.set(key, bucket = []);
      bucket.push(i);
    }
  }
  // @frame
  select(x, z) {
    if (x === this.x && z === this.z) return;
    this.x = x; this.z = z; this.required = 0;
    this.wanted.fill(0); this.distance2.fill(Infinity);
    const reach = SIGN_RADIUS + SIGN_PREFETCH;
    const x0 = Math.floor((x - reach) / SIGN_BUCKET), x1 = Math.floor((x + reach) / SIGN_BUCKET);
    const z0 = Math.floor((z - reach) / SIGN_BUCKET), z1 = Math.floor((z + reach) / SIGN_BUCKET);
    for (let bx = x0; bx <= x1; bx++) for (let bz = z0; bz <= z1; bz++) {
      const bucket = this.buckets.get(bx * 65536 + bz);
      if (!bucket) continue;
      for (let k = 0; k < bucket.length; k++) {
        const id = bucket[k], s = this.signs[id], dx = s.x - x, dz = s.z - z, d2 = dx * dx + dz * dz;
        this.distance2[id] = d2;
        if (d2 <= SIGN_RADIUS * SIGN_RADIUS) { this.wanted[id] = 1; this.required++; }
        else if (d2 <= reach * reach) this.wanted[id] = 2;
      }
    }
  }
  // @endframe
  // @frame
  next(lru) {
    let best = -1, score = Infinity;
    for (let id = 0; id < this.signs.length; id++) {
      if (!this.wanted[id] || lru.slot[id] >= 0) continue;
      const d = this.distance2[id] + (this.wanted[id] === 2 ? 1e9 : 0);
      if (d < score) { score = d; best = id; }
    }
    return best;
  }
  // @endframe
}

// Runs in OffscreenCanvas worker, or in separate, bounded fallback tasks. Padding
// is extruded board colour; every mip belongs to this cell (no neighbour bleed).
export function createSignPainter(layout, signs, canvas) {
  canvas.width = layout.cellW; canvas.height = layout.cellH;
  const g = canvas.getContext('2d', { willReadFrequently: true });
  const fonts = new Map();
  for (const s of signs) if (!fonts.has(s.word)) {
    g.font = 'bold 44px system-ui, sans-serif';
    const tw = g.measureText(uiPlain(contentText(W, ['words', s.word]))).width;
    fonts.set(s.word, 'bold ' + (tw > 482 ? Math.max(22, Math.floor(44 * 482 / tw)) : 44) + 'px system-ui, sans-serif');
  }
  const linear = new Uint16Array(256), srgb = new Uint8Array(65536);
  for (let i = 0; i < 256; i++) linear[i] = Math.round((i <= 10 ? i / 3294.6 : ((i / 255 + 0.055) / 1.055) ** 2.4) * 65535);
  for (let i = 0; i < 65536; i++) { const l = i / 65535; srgb[i] = Math.round(255 * (l <= 0.0031308 ? 12.92 * l : 1.055 * l ** (1 / 2.4) - 0.055)); }
  return function paint(id) {
    const s = signs[id];
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.fillStyle = s.background; g.fillRect(0, 0, layout.cellW, layout.cellH);
    g.setTransform(layout.inkW / 512, 0, 0, layout.inkH / 77, layout.padX, layout.padY);
    g.fillStyle = 'rgba(20,16,10,0.14)'; g.fillRect(0, 77 * 0.72, 512, 77 * 0.28);
    g.fillStyle = s.ink; g.font = fonts.get(s.word); g.textAlign = 'center'; g.textBaseline = 'middle';
    drawUiText(g, contentText(W, ['words', s.word]), 256, 77 / 2 + 2);
    const data = g.getImageData(0, 0, layout.cellW, layout.cellH).data;
    // Alpha is ONLY the backlight mask, not board opacity. Preserve diffuse RGB.
    // The colour remains in the glow; dark boards never become white rectangles.
    for (let p = 0; p < data.length; p += 4) data[p + 3] = Math.round(217 + 0.15 * (0.2126 * data[p] + 0.7152 * data[p + 1] + 0.0722 * data[p + 2]));
    const mips = [data];
    let w = layout.cellW, h = layout.cellH;
    for (let level = 1; level <= layout.maxMip; level++) {
      const src = mips[level - 1], dst = new Uint8ClampedArray(w * h), nw = w / 2, nh = h / 2;
      for (let y = 0; y < nh; y++) for (let x = 0; x < nw; x++) {
        const a = (y * 2 * w + x * 2) * 4, b = a + 4, c = a + w * 4, d = c + 4, p = (y * nw + x) * 4;
        for (let ch = 0; ch < 3; ch++) dst[p + ch] = srgb[(linear[src[a + ch]] + linear[src[b + ch]] + linear[src[c + ch]] + linear[src[d + ch]]) >> 2];
        dst[p + 3] = (src[a + 3] + src[b + 3] + src[c + 3] + src[d + 3]) >> 2;
      }
      mips.push(dst); w = nw; h = nh;
    }
    return mips;
  };
}

export async function createShopSignAtlas(options) {
  const { THREE, scene, tier, gpu, night, signGlow, rows, anchors, photoBackground, allowProc, groundHeight, initialX, initialZ } = options;
  const signs = prepareShopSigns(rows, anchors, photoBackground, allowProc, groundHeight);
  const layout = signAtlasLayout(tier), residency = new SignResidency(signs), lru = new SignCellLRU(layout.capacity, signs.length);
  const mips = [];
  for (let level = 0; level <= layout.maxMip; level++) {
    const size = layout.size >> level;
    mips.push({ width: size, height: size, data: new Uint8Array(size * size * 4) });
  }
  const texture = new THREE.DataTexture(mips[0].data, layout.size, layout.size);
  texture.name = 'shop_signs_streamed'; texture.colorSpace = THREE.SRGBColorSpace;
  texture.mipmaps = mips; texture.generateMipmaps = false;
  texture.minFilter = THREE.LinearMipmapLinearFilter; texture.magFilter = THREE.LinearFilter;
  texture.anisotropy = tier >= 2 ? 8 : 4; texture.needsUpdate = true;
  const source = new THREE.DataTexture(null, layout.cellW, layout.cellH), offset = new THREE.Vector2();
  const geometry = new THREE.PlaneGeometry(1, 0.85);
  const rects = new THREE.InstancedBufferAttribute(new Float32Array(layout.capacity * 4), 4);
  const born = new THREE.InstancedBufferAttribute(new Float32Array(layout.capacity), 1).setUsage(THREE.DynamicDrawUsage);
  const visible = new THREE.InstancedBufferAttribute(new Float32Array(layout.capacity), 1).setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute('aSignRect', rects); geometry.setAttribute('aSignBorn', born); geometry.setAttribute('aSignReady', visible);
  for (let cell = 0; cell < layout.capacity; cell++) rects.setXYZW(cell,
    (cell % layout.cols * layout.cellW + layout.padX) / layout.size,
    (Math.floor(cell / layout.cols) * layout.cellH + layout.padY) / layout.size,
    layout.inkW / layout.size, layout.inkH / layout.size);
  const nowUniform = { value: 0 };
  const material = new THREE.MeshLambertMaterial({ map: texture, emissive: 0xffffff,
    side: anchors ? THREE.FrontSide : THREE.DoubleSide, transparent: true, alphaTest: 0.001 });
  material.forceSinglePass = true;
  material.onBeforeCompile = shader => {
    shader.uniforms.uSignNight = night; shader.uniforms.uSignNow = nowUniform; shader.uniforms.uSignGlow = { value: signGlow };
    shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>
attribute vec4 aSignRect;
attribute float aSignBorn;
attribute float aSignReady;
uniform float uSignNow;
varying float vSignFade;`).replace('#include <uv_vertex>', `#include <uv_vertex>
vMapUv = aSignRect.xy + vec2(uv.x, 1.0 - uv.y) * aSignRect.zw;
vec3 signCentre = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
vSignFade = (1.0 - smoothstep(230.0, 250.0, distance(signCentre.xz, cameraPosition.xz))) * smoothstep(0.0, 0.35, uSignNow - aSignBorn);`).replace('#include <project_vertex>', `#include <project_vertex>
if (aSignReady < 0.5) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);`);
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>
uniform float uSignNight;
uniform float uSignGlow;
varying float vSignFade;`).replace('#include <map_fragment>', `#include <map_fragment>
float signMask = sampledDiffuseColor.a;
diffuseColor.a = vSignFade;`).replace('#include <emissivemap_fragment>', `totalEmissiveRadiance = diffuseColor.rgb * signMask * uSignNight * uSignGlow;
#ifdef HP_UNLIT_K
 totalEmissiveRadiance *= HP_UNLIT_K;
#endif`);
  };
  material.customProgramCacheKey = () => 'shop-sign-stream-v2';
  const mesh = new THREE.InstancedMesh(geometry, material, layout.capacity);
  mesh.name = 'real_shop_signs_streamed'; mesh.frustumCulled = false; mesh.receiveShadow = true; mesh.userData.dyn = true;
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); mesh.count = 0;
  // Keep finite identity matrices in unused slots. A zero mat4 gives clip w=0
  // and undefined normals; the ready attribute clips pending instances safely.
  const transforms = new Float32Array(signs.length * 16), mat = new THREE.Matrix4();
  for (let id = 0; id < signs.length; id++) {
    const s = signs[id]; mat.makeRotationY(s.rot); mat.scale(new THREE.Vector3(s.width, 1, 1)); mat.setPosition(s.x, s.y, s.z); mat.toArray(transforms, id * 16);
  }
  const ready = new Uint8Array(layout.capacity), busy = new Uint8Array(layout.capacity), packets = new Array(layout.capacity).fill(null);
  const jobs = Array.from({ length: layout.capacity }, (_, cell) => ({ type: 'draw', cell, id: -1, version: 0 }));
  const stats = { tier, gpu, width: layout.size, height: layout.size, textureBytes: layout.bytes, textureEstimateBytes: layout.estimateBytes,
    capacity: layout.capacity, totalSigns: signs.length, unknownWords: signs.stats.unknownWords, buckets: residency.buckets.size, required: 0, resident: 0, cached: 0,
    pending: 0, drawn: 0, evictions: 0, overflow: 0, worker: false, workerErrors: 0, frameJobs: 0, lastFrameMs: 0, maxFrameMs: 0,
    lastUploadBytes: 0, uploadBytes: 0, maxRasterMs: 0, frameStart: 0, frameEnd: 0, drawCalls: 1 };
  let worker = null, painter = null, inFlight = 0, disposed = false, warming = true, warmResolve = null, warmScheduled = false;
  const clock = options.clock || performance;
  // Freeze display phase only; native time still bounds raster/upload work.
  const params = new URLSearchParams(globalThis.location?.search ?? '');
  const frozenVisuals = qaAllowed() && params.get('qa') === '1' && params.get('timefreeze') === '1';
  let frozenResetVersion = -1;
  // Opt-in only: the default path allocates no coverage array, atlas or canvas.
  let streetCoverage = null;
  function setStreetCoverage(predicateOrNull) {
    if (predicateOrNull !== null && typeof predicateOrNull !== 'function') throw new TypeError('Street coverage must be a predicate or null');
    if (streetCoverage === predicateOrNull) return;
    streetCoverage = predicateOrNull;
    if (disposed) return;
    for (let cell = 0; cell < layout.capacity; cell++) {
      const id = lru.owner[cell];
      const value = id >= 0 && ready[cell] && !(streetCoverage && streetCoverage(signs[id].id)) ? 1 : 0;
      if (visible.array[cell] !== value) { visible.array[cell] = value; visible.needsUpdate = true; }
    }
  }
  function receive(packet) {
    inFlight--;
    if (disposed) return;
    const cell = packet.cell;
    if (lru.owner[cell] === packet.id && lru.version[cell] === packet.version) packets[cell] = packet;
    if (packet.ms > stats.maxRasterMs) stats.maxRasterMs = packet.ms;
    if (warming && !warmScheduled) { warmScheduled = true; setTimeout(warmStep, 0); }
  }
  function fallbackJob(job) {
    if (disposed) return;
    const t = clock.now(), pixels = painter(job.id);
    receive({ cell: job.cell, id: job.id, version: job.version, mips: pixels, ms: clock.now() - t });
  }
  function startFallback() {
    if (worker) { worker.onmessage = null; worker.terminate(); }
    worker = null; stats.worker = false;
    painter = createSignPainter(layout, signs, document.createElement('canvas'));
    // Discard outstanding messages; generation tokens reject late results.
    inFlight = 0;
    for (let c = 0; c < layout.capacity; c++) if (!ready[c] && lru.owner[c] >= 0) {
      lru.slot[lru.owner[c]] = -1; lru.owner[c] = -1; lru.version[c]++; packets[c] = null; busy[c] = 0;
    }
    if (warming && !warmScheduled) { warmScheduled = true; setTimeout(warmStep, 0); }
  }
  if (typeof Worker !== 'undefined' && typeof OffscreenCanvas !== 'undefined' && !options.noWorker) {
    try {
      worker = new Worker(new URL('./shopsign_atlas_worker.js', import.meta.url), { type: 'module' });
      worker.onmessage = event => receive(event.data);
      worker.onerror = () => { stats.workerErrors++; startFallback(); };
      worker.postMessage({ type: 'init', layout, signs }); stats.worker = true;
    } catch (_) { startFallback(); }
  } else startFallback();

  // @frame
  function install(packet, renderer, now) {
    const cell = packet.cell, id = packet.id;
    if (lru.owner[cell] !== id || lru.version[cell] !== packet.version) return;
    const cx = cell % layout.cols * layout.cellW, cy = Math.floor(cell / layout.cols) * layout.cellH;
    for (let level = 0; level <= layout.maxMip; level++) {
      const pixels = packet.mips[level], mip = mips[level], w = layout.cellW >> level, h = layout.cellH >> level;
      const x = cx >> level, y = cy >> level;
      // Keep the CPU backing store current for automatic WebGL context restore.
      for (let row = 0; row < h; row++) {
        const dest = ((y + row) * mip.width + x) * 4, src = row * w * 4;
        for (let p = 0; p < w * 4; p++) mip.data[dest + p] = pixels[src + p];
      }
      if (renderer) {
        source.image.data = pixels; source.image.width = w; source.image.height = h; offset.set(x, y);
        renderer.copyTextureToTexture(source, texture, null, offset, 0, level);
        stats.lastUploadBytes += pixels.length; stats.uploadBytes += pixels.length;
      }
    }
    for (let k = 0; k < 16; k++) mesh.instanceMatrix.array[cell * 16 + k] = transforms[id * 16 + k];
    born.array[cell] = frozenVisuals ? -0.35 : now / 1000 - (warming || residency.wanted[id] === 2 ? 0.35 : 0);
    ready[cell] = 1; busy[cell] = 0; visible.array[cell] = streetCoverage && streetCoverage(signs[id].id) ? 0 : 1; visible.needsUpdate = true;
    if (cell >= mesh.count) mesh.count = cell + 1;
    mesh.instanceMatrix.needsUpdate = true; born.needsUpdate = true; stats.drawn++;
  }
  // @endframe
  // @frame
  function pump(renderer, start) {
    stats.frameJobs = 0; stats.lastUploadBytes = 0;
    for (let cell = 0; cell < layout.capacity && stats.frameJobs < SIGN_FRAME_JOBS; cell++) {
      const packet = packets[cell];
      if (!packet) continue;
      packets[cell] = null; install(packet, renderer, start); stats.frameJobs++;
      if (clock.now() - start >= SIGN_FRAME_MS) break;
    }
    while (inFlight < 4 && stats.frameJobs < SIGN_FRAME_JOBS && clock.now() - start < SIGN_FRAME_MS) {
      const id = residency.next(lru);
      if (id < 0) break;
      // Prefetch may use spare/LRU cells, but never churn other prefetched cells.
      if (residency.wanted[id] === 2) {
        let spare = false;
        for (let c = 0; c < layout.capacity; c++) if (lru.owner[c] < 0 || !residency.wanted[lru.owner[c]]) { spare = true; break; }
        if (!spare) break;
      }
      const cell = lru.acquire(id, residency.wanted, busy, residency.wanted[id] === 2);
      if (cell < 0) { stats.overflow++; break; }
      if (lru.evicted >= 0) stats.evictions++;
      ready[cell] = 0; busy[cell] = 1; packets[cell] = null;
      visible.array[cell] = 0; visible.needsUpdate = true;
      const job = jobs[cell]; job.id = id; job.version = lru.version[cell];
      inFlight++; stats.frameJobs++;
      if (worker) worker.postMessage(job);
      else setTimeout(fallbackJob, 0, job);
    }
    stats.required = residency.required; stats.resident = 0; stats.cached = 0; stats.pending = inFlight;
    for (let cell = 0; cell < layout.capacity; cell++) {
      const id = lru.owner[cell];
      if (packets[cell]) stats.pending++;
      if (id < 0) continue;
      if (residency.wanted[id] === 1) lru.touch(id);
      if (ready[cell]) { stats.cached++; if (residency.wanted[id] === 1) stats.resident++; }
    }
  }
  // @endframe
  // @frame
  function update(renderer, camera) {
    if (disposed) return;
    const start = clock.now();
    stats.frameStart = start;
    nowUniform.value = frozenVisuals ? 0 : start / 1000;
    residency.select(camera.position.x, camera.position.z);
    if (frozenVisuals && lru.clock === 0 && mesh.count === 0 && frozenResetVersion !== lru.version[0]) {
      // An explicit idle allocator reset starts a new frozen stream. Seed every
      // slot, not only the live prefix: old streets must not survive in buffers.
      frozenResetVersion = lru.version[0];
      mesh.instanceMatrix.array.fill(0);
      for (let i = 0; i < mesh.instanceMatrix.array.length; i += 16) {
        mesh.instanceMatrix.array[i] = mesh.instanceMatrix.array[i + 5] = mesh.instanceMatrix.array[i + 10] = mesh.instanceMatrix.array[i + 15] = 1;
      }
      born.array.fill(0); ready.fill(0); visible.array.fill(0);
      for (let level = 0; level < mips.length; level++) mips[level].data.fill(0);
      mesh.instanceMatrix.needsUpdate = true; born.needsUpdate = true; visible.needsUpdate = true;
      texture.needsUpdate = true;
    }
    pump(renderer, start);
    // freezeStatic assigns shadows to opaque meshes; boards are a translucent
    // fade over the existing facade box, never an additional shadow caster.
    mesh.castShadow = false;
    stats.frameEnd = clock.now(); stats.lastFrameMs = stats.frameEnd - start;
    if (stats.lastFrameMs > stats.maxFrameMs) stats.maxFrameMs = stats.lastFrameMs;
  }
  // @endframe
  function warmStep() {
    warmScheduled = false;
    if (disposed || !warming) return;
    pump(null, clock.now());
    if (stats.resident === stats.required && inFlight === 0 && stats.pending === 0) {
      warming = false; warmResolve();
    } else if (!inFlight && !warmScheduled) { warmScheduled = true; setTimeout(warmStep, 0); }
  }
  residency.select(initialX, initialZ);
  await new Promise(resolve => { warmResolve = resolve; warmStep(); });
  const previous = scene.onBeforeRender;
  // @frame
  function beforeRender(renderer, sc, camera, rt) {
    previous.call(scene, renderer, sc, camera, rt);
    update(renderer, camera);
  }
  // @endframe
  scene.onBeforeRender = beforeRender; scene.add(mesh);
  return { stats, signs, layout, lru, residency, mesh, texture, update, setStreetCoverage,
    dispose() {
      streetCoverage = null;
      disposed = true;
      if (worker) worker.terminate();
      if (scene.onBeforeRender === beforeRender) scene.onBeforeRender = previous;
      scene.remove(mesh); geometry.dispose(); material.dispose(); texture.dispose(); source.dispose(); mesh.dispose();
      packets.fill(null); mips.length = 0; texture.image.data = null; source.image.data = null;
    } };
}
