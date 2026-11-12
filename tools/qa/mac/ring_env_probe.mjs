// Offline Apple allocation/count evidence. No runtime admission or device extrapolation.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { gunzipSync } from 'node:zlib';

export const RING_ENV_MAC_SCHEMA = 'hp.gfx.ring-env-mac/1';
const ROOT = fileURLToPath(new URL('../../../', import.meta.url));
const DEVICE = 'Apple M5 Ultra (Mac Studio), not phone, not laptop';
const RENDERER = 'ANGLE Metal';
const TIERS = Object.freeze({ T3: 3, T2: 2, T2M: 1, T1: 1, T0: 0 });
const VIEWS = ['C8', 'compass_0', 'compass_1', 'compass_2', 'compass_3', 'aerial'];
const EXPECTED = ['water:geometry', 'water:texture', 'sky:geometry', 'sky:texture',
  'hlod:geometry', 'hlod:texture', 'sky:pmrem', 'sky:depth'];
const finite = v => typeof v === 'number' && Number.isFinite(v) && v >= 0;
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const write = (file, value) => {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file + '.tmp', JSON.stringify(value) + '\n');
  fs.renameSync(file + '.tmp', file);
};
const read = file => JSON.parse(fs.readFileSync(file));
const within = (base, file) => {
  const rel = path.relative(base, file);
  return rel === '' || (!rel.startsWith('..' + path.sep) && rel !== '..' && !path.isAbsolute(rel));
};

// /work was a dedicated tmpfs in the original runner. On APFS, charging the
// whole shared volume to this job would trip its unchanged 2.25 GiB guard.
// Count only allocated blocks inside the owned directory; never follow links.
function allocatedDirectoryBytes(dir, io) {
  let bytes = 0;
  for (const entry of io.readdirSync(dir, { withFileTypes: true })) {
    const file = path.join(dir, entry.name), st = io.lstatSync(file);
    bytes += st.blocks * 512;
    if (entry.isDirectory()) bytes += allocatedDirectoryBytes(file, io);
  }
  return bytes;
}

/** Scoped compatibility on the same fs default export imported by ring_scale.
 * cgroupBytes/peakTmpfsBytes in its raw files are compatibility field names:
 * they mean process RSS / owned-directory allocated blocks on Darwin.
 */
export async function withDarwinResourceAdapter({ scaleDir, platform = process.platform, fsModule = fs, checkAbort = () => {} }, callback) {
  if (platform !== 'darwin') return callback();
  const statfs = fsModule.statfsSync, readFile = fsModule.readFileSync;
  fsModule.statfsSync = function (file, ...args) {
    if (file !== '/work') return statfs.call(this, file, ...args);
    checkAbort();
    const stat = statfs.call(this, scaleDir, ...args);
    const owned = allocatedDirectoryBytes(scaleDir, fsModule);
    const used = Math.ceil(owned / Number(stat.bsize));
    return { ...stat, bfree: typeof stat.blocks === 'bigint' ? stat.blocks - BigInt(used) : stat.blocks - used };
  };
  fsModule.readFileSync = function (file, ...args) {
    if (file === '/sys/fs/cgroup/memory.current') { checkAbort(); return String(process.memoryUsage().rss); }
    return readFile.call(this, file, ...args);
  };
  try { return await callback(); }
  finally { fsModule.statfsSync = statfs; fsModule.readFileSync = readFile; }
}

/** Pure allocation-feed reducer. Shared allocation identity, not object count,
 * determines bytes. An unknown attachment never becomes a zero-byte success.
 */
export function allocationVerdict(feed = {}) {
  const unique = new Map(), found = new Set(), missing = new Set(feed.unknown ?? []);
  const byKind = {}, bySubsystem = {};
  for (const a of feed.allocations ?? []) {
    if (!a || typeof a.id !== 'string' || !a.id || !finite(a.bytes) || a.bytes === 0)
      throw Error('invalid allocation bytes or identity');
    const old = unique.get(a.id);
    if (old && old.bytes !== a.bytes) throw Error('conflicting allocation ' + a.id);
    for (const owner of a.owners ?? [a.subsystem])
      for (const role of a.roles ?? [a.kind]) found.add(owner + ':' + role);
    if (old) continue;
    unique.set(a.id, a);
    byKind[a.kind] = (byKind[a.kind] ?? 0) + a.bytes;
    bySubsystem[a.subsystem] = (bySubsystem[a.subsystem] ?? 0) + a.bytes;
  }
  for (const expected of new Set([...EXPECTED, ...(feed.expected ?? [])])) if (!found.has(expected)) missing.add(expected);
  if (!feed.expected?.length) missing.add('expected allocation inventory');
  if (!feed.rendererInfo?.memory || !feed.rendererInfo?.render) missing.add('renderer.info');
  else if (![feed.rendererInfo.memory.geometries, feed.rendererInfo.memory.textures,
    feed.rendererInfo.render.calls, feed.rendererInfo.render.triangles].every(finite))
    throw Error('finite renderer.info counters required');
  return { allocatedBytes: [...unique.values()].reduce((n, a) => n + a.bytes, 0),
    allocationComplete: missing.size === 0, missing: [...missing].sort(),
    uniqueAllocations: unique.size, byKind, bySubsystem, rendererInfo: feed.rendererInfo ?? null };
}

function assertMetal(row) {
  if (row.renderer !== RENDERER || !/ANGLE.*Metal/i.test(row.gpu ?? '') ||
    !/Apple/i.test(row.gpu) || /SwiftShader|llvmpipe|software|D3D11/i.test(row.gpu))
    throw Error('Apple ANGLE Metal renderer required');
}

/** Convert the saved Mac rows to precisely the fields ring_budget consumes. */
export function toLedgerProfiles(result) {
  if (result?.schema !== RING_ENV_MAC_SCHEMA) throw Error('ring environment Mac schema required');
  if (result.gpuLease?.held !== true || result.gpuLease.provider !== 'tools/qa/gpulock.mjs')
    throw Error('gpulock lease required during capture');
  return Object.fromEntries(Object.entries(result.profiles ?? {}).map(([profile, row]) => {
    if (!(profile in TIERS) || row.profile !== profile || row.tier !== TIERS[profile])
      throw Error('profile and tier tag mismatch: ' + profile);
    if (row.leaseHeld !== true) throw Error(profile + ': gpulock lease required during capture');
    assertMetal(row);
    const frames = row.frames ?? [], stream = row.stream ?? {};
    if (row.complete || frames.length) {
      if (frames.length !== 24) throw Error(profile + ': 24 synchronized frames required');
      if (row.views?.length !== 6 || VIEWS.some(id => row.views.filter(v => v.id === id && v.frames === 4).length !== 1))
        throw Error(profile + ': 6 views x 4 frames required');
      for (const frame of frames) for (const sys of ['water', 'sky', 'hlod'])
        for (const key of ['calls', 'tris']) if (!finite(frame?.[sys]?.[key]))
          throw Error(profile + ': finite nonnegative environment samples required');
    }
    if (stream.complete || stream.ringMs?.length || stream.legacyMs?.length) {
      if (stream.ringMs?.length !== 10 || stream.legacyMs?.length !== 10)
        throw Error(profile + ': ten paired ring/legacy cells required');
      if (![...stream.ringMs, ...stream.legacyMs].every(finite) || stream.legacyMs.some(v => v <= 0))
        throw Error(profile + ': finite ring/legacy timings required');
    }
    const allocation = row.allocationFeed ? allocationVerdict(row.allocationFeed) : row.allocation;
    if (!allocation || !finite(allocation.allocatedBytes) || !Array.isArray(allocation.missing))
      throw Error(profile + ': missing allocation verdict');
    return [profile, { device: DEVICE, renderer: RENDERER,
      environment: { frames, allocatedBytes: allocation.allocatedBytes,
        allocationComplete: allocation.allocationComplete === true && allocation.missing.length === 0,
        complete: row.complete === true, profile, tier: row.tier, gpu: row.gpu,
        method: '6 views x 4 synchronized water/sky/HLOD frames; unique buffer/texture/target allocations; queried private depth/stencil; logical bytes exclude driver overhead',
        missing: allocation.missing },
      stream: { ringMs: stream.ringMs ?? [], legacyMs: stream.legacyMs ?? [], complete: stream.complete === true,
        method: stream.method ?? 'unmeasured: paired stream failed' } }];
  }));
}

export function annotateMacRows(rows, result, checkErrors = []) {
  return Object.fromEntries(Object.entries(result.profiles).map(([profile, measured]) => {
    const row = structuredClone(rows[profile]), errors = row.source.errors;
    const isMac = e => /environment|measurement samples|paired ring|legacy stream/.test(e);
    row.device = DEVICE; row.renderer = RENDERER;
    row.source.provisional = 'Apple M5, not phone, not laptop; XH3 and Gate C required';
    row.source.errors = { mac: [...new Set([...errors.filter(isMac), ...measured.errors])],
      inherited: [...new Set([...errors.filter(e => !isMac(e)), ...checkErrors.filter(e => /^(stale fingerprint:|literal RING_BUDGET)/.test(e))])] };
    return [profile, row];
  }));
}

// Only fill absent asset URLs from the existing immutable asset pin. Preserve
// the inherited server's logged FULL -> LITE substitutions when LITE exists.
export function createAssetFallback({ pin, partBytes, exists, readBlob }) {
  if (!/^[a-f0-9]{40}$/.test(pin) || !Number.isSafeInteger(partBytes) || partBytes <= 0) throw Error('invalid asset pin or part size');
  const served = new Map(), missing = new Set();
  return { served, missing, resolve(url) {
    let relative;
    try {
      const u = new URL(url);
      if (u.protocol !== 'http:' || !['127.0.0.1', 'localhost'].includes(u.hostname)) return null;
      relative = decodeURIComponent(u.pathname).slice(1);
      if (!/^(assets|assets_lite)\//.test(relative) || /[\\\0]/.test(relative) || relative.split('/').some(p => !p || p === '.' || p === '..')) return null;
    } catch { return null; }
    if (exists(relative) || (relative.startsWith('assets/') && exists(relative.replace(/^assets\//, 'assets_lite/')))) return null;
    const part = relative.match(/^(.*\.glb)\.part(\d+)$/), blob = part?.[1] ?? relative;
    try {
      let body = readBlob(blob);
      if (!Buffer.isBuffer(body)) throw Error('asset bytes required');
      if (part) {
        const start = Number(part[2]) * partBytes;
        if (!Number.isSafeInteger(start) || start >= body.length) throw Error('asset part outside blob');
        body = body.subarray(start, Math.min(body.length, start + partBytes));
      }
      served.set(relative, { path: relative, blob, bytes: body.length, sha256: sha(body) });
      const contentType = ({ '.glb': 'model/gltf-binary', '.png': 'image/png', '.jpg': 'image/jpeg',
        '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.ktx2': 'image/ktx2', '.ogg': 'audio/ogg' })[path.extname(relative)] ?? 'application/octet-stream';
      return { body, contentType };
    } catch { missing.add(relative); return null; }
  } };
}

async function pinnedAssets(out) {
  const { parseAssetsSha, parseGlbPartBytes } = await import('../../asset_urls.mjs');
  const pin = parseAssetsSha(fs.readFileSync(path.join(ROOT, 'js/assets.js'), 'utf8'));
  const partBytes = parseGlbPartBytes(fs.readFileSync(path.join(ROOT, 'js/glbparts.js'), 'utf8'));
  const directory = path.join(out, 'assets-cache'), blobs = new Map();
  fs.mkdirSync(directory, { recursive: true });
  const fallback = createAssetFallback({ pin, partBytes, exists: relative => fs.existsSync(path.join(ROOT, relative)),
    readBlob(relative) {
      const old = blobs.get(relative);
      if (old) return fs.readFileSync(old.file);
      const object = pin + ':' + relative;
      const git = args => execFileSync('git', args, { cwd: ROOT, timeout: 60000, maxBuffer: 256 * 1048576,
        env: { ...process.env, GIT_NO_LAZY_FETCH: '1', GIT_TERMINAL_PROMPT: '0' }, stdio: ['ignore', 'pipe', 'ignore'] });
      const oid = git(['rev-parse', object]).toString().trim(), bytes = git(['cat-file', 'blob', object]);
      const actual = createHash('sha1').update('blob ' + bytes.length + '\0').update(bytes).digest('hex');
      if (actual !== oid) throw Error('pinned asset object hash mismatch');
      const file = path.join(directory, sha(object) + '.blob'); fs.writeFileSync(file, bytes);
      blobs.set(relative, { file, oid, bytes: bytes.length, sha256: sha(bytes) });
      return bytes;
    } });
  return { ...fallback, save() {
    const inventory = { pin, partBytes, blobs: [...blobs].map(([name, row]) => ({ path: name, ...row, file: path.basename(row.file) })),
      served: [...fallback.served.values()], missing: [...fallback.missing].sort() };
    const bytes = JSON.stringify(inventory) + '\n'; fs.writeFileSync(path.join(directory, 'manifest.json'), bytes);
    return { pin, servedCount: fallback.served.size, missingCount: fallback.missing.size,
      manifest: 'assets-cache/manifest.json', manifestSha256: sha(bytes),
      method: 'absent local assets only; existing pinned Git blobs verified by Git object hash; cache under out; no downloads' };
  } };
}

// Native asynchronous warm-up can still need real submissions after __hp is
// published. Keep the original readiness predicate; close its gate before the
// original probe installs counters and captures any measurement frames.
export async function allowStartupFrames(page) {
  await page.evaluate(() => { window.__xb8c1RenderGate.allow = true; });
  try {
    await page.waitForFunction(() => window.__hp?.teleport && !document.getElementById('startBtn')?.classList.contains('loading') ||
      document.getElementById('bootLoopDialog')?.open, null, { timeout: 600000 });
    return await page.evaluate(() => ({ profile: window.__hp.gfx?.profile?.id, tier: window.__hp.tier,
      gpu: window.__hp.gpu, startupSubmissions: window.__xb8c1RenderGate.submitted }));
  } finally { await page.evaluate(() => { window.__xb8c1RenderGate.allow = false; }).catch(() => {}); }
}

// The served copy gets two observation hooks. No source file is modified, and
// every original setRenderTarget/fromCubemap call still executes unchanged.
export function instrumentAllocationSource(source) {
  const marker = 'this.setRenderTarget = function ( renderTarget, activeCubeFace = 0, activeMipmapLevel = 0 ) {';
  if (source.split(marker).length !== 2) throw Error('Three setRenderTarget observation seam changed');
  const setup = `
const nx186Allocation = globalThis.__nx186Allocation = {
 targets: new Map(), pmrems: new Set(), generators: new Set(),
 record(renderer, target) {
  if (!target) return;
  if (this.targets.has(target)) { this.targets.get(target).disposed=false; return; }
  this.targets.set(target, {renderer, disposed:false});
  target.addEventListener('dispose', () => { const row=this.targets.get(target); if(row)row.disposed=true; });
 }
};
const nx186FromCubemap = PMREMGenerator.prototype.fromCubemap;
PMREMGenerator.prototype.fromCubemap = function(...args) {
 const target = nx186FromCubemap.apply(this,args);
 nx186Allocation.generators.add(this); nx186Allocation.pmrems.add(target);
 nx186Allocation.record(this._renderer,target);
 nx186Allocation.record(this._renderer,this._pingPongRenderTarget);
 return target;
};
`;
  return source.replace(marker, marker + '\n globalThis.__nx186Allocation?.record(this, renderTarget);') + setup;
}

// Runs only inside the caller-owned browser. Target discovery starts before
// boot, so closure-private cube, cubeUV and PMREM ping-pong targets are retained.
export async function collectEnvironmentAllocation(control) {
  // Explicit CPU controls supply objects and module exports, never a browser.
  const h = control?.hp ?? window.__hp, r = h?.renderer, registry = control?.registry ?? globalThis.__nx186Allocation;
  if (!r || !registry) throw Error('allocation observer missing before scene boot');
  const [{ subsystemOf, tagRoots }, { getByteLength, DepthFormat, DepthStencilFormat, FloatType, UnsignedShortType, CubeUVReflectionMapping }] = control ? [control.subsystems, control.three] : await Promise.all([
    import('/js/gfx/subsys.js'), import('/lib/three.core.js'),
  ]);
  h.scene.traverse(o => { if (o.name === 'horizon_hlod' || o.name === 'horizon_ground') o.userData.gfxSys = 'hlod'; });
  tagRoots(h.scene, h);
  const gl = r.getContext(), debug = gl.getExtension('WEBGL_debug_renderer_info');
  const gpu = debug ? gl.getParameter(debug.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
  if (!/ANGLE.*Metal/i.test(gpu) || !/Apple/i.test(gpu) || /SwiftShader|software|D3D11/i.test(gpu))
    throw Error('Apple ANGLE Metal renderer required: ' + gpu);
  const allocations = [], unknown = [], expected = [], seen = new Map(), ids = new Map();
  let nextId = 0;
  const id = object => { if (!ids.has(object)) ids.set(object, 'a' + (++nextId)); return ids.get(object); };
  const add = (object, subsystem, kind, bytes, roles = [kind], detail) => {
    if (!object || !Number.isFinite(bytes) || bytes <= 0) { unknown.push(subsystem + ':' + kind + ' unsized'); return; }
    const old = seen.get(object);
    if (old) { if (old.bytes !== bytes) unknown.push(subsystem + ':' + kind + ' conflicting size');
      if (!old.owners.includes(subsystem)) old.owners.push(subsystem);
      for (const role of roles) if (!old.roles.includes(role)) old.roles.push(role);
      return; }
    const row = { id: id(object), subsystem, kind, bytes, owners: [subsystem], roles, ...(detail ? { detail } : {}) };
    allocations.push(row); seen.set(object, row);
  };
  const geometry = (g, owner) => {
    if (!g) return;
    for (const a of [...Object.values(g.attributes ?? {}), g.index, ...Object.values(g.morphAttributes ?? {}).flat()].filter(Boolean)) {
      const buffer = a.isInterleavedBufferAttribute ? a.data : a;
      add(buffer, owner, 'geometry', buffer.array?.byteLength);
    }
  };
  const textureSize = t => {
    const image = t.image ?? t.source?.data;
    if (t.isCubeTexture && Array.isArray(image)) return image.reduce((n, f) => n + planeSize(t, f.image ?? f), 0);
    return planeSize(t, image);
  };
  const planeSize = (t, image) => {
    const width = image?.width, height = image?.height, depth = image?.depth ?? 1;
    if (!width || !height) return NaN;
    if (t.format === DepthFormat) return width * height * depth * (t.type === UnsignedShortType ? 2 : 4);
    if (t.format === DepthStencilFormat) return width * height * depth * (t.type === FloatType ? 8 : 4);
    if (t.mipmaps?.length && !t.generateMipmaps) {
      return t.mipmaps.reduce((n, mip) => n + (mip.data?.byteLength ?? getByteLength(mip.width, mip.height, t.format, t.type) * depth), 0);
    }
    let bytes = 0, w = width, ht = height, d = depth;
    do { bytes += getByteLength(w, ht, t.format, t.type) * d;
      if (!t.generateMipmaps || (w === 1 && ht === 1 && (!t.isData3DTexture || d === 1))) break;
      w = Math.max(1, Math.floor(w / 2)); ht = Math.max(1, Math.floor(ht / 2));
      if (t.isData3DTexture) d = Math.max(1, Math.floor(d / 2));
    } while (true);
    return bytes;
  };
  const texture = (t, owner, kind = 'texture', roles = [kind]) => {
    const actual = r.properties.get(t).__webglTexture;
    if (!actual || !gl.isTexture(actual)) { unknown.push(owner + ':' + kind + ' not uploaded: ' + (t.name || t.uuid)); return; }
    try { add(actual, owner, kind, textureSize(t), roles); }
    catch { unknown.push(owner + ':' + kind + ' unknown format: ' + t.format + '/' + t.type); }
  };
  const scan = (value, owner, visited = new Set()) => {
    if (!value || typeof value !== 'object' || visited.has(value)) return;
    visited.add(value);
    if (value.isTexture) { texture(value, owner); return; }
    if (value.isBufferGeometry) { geometry(value, owner); return; }
    if (ArrayBuffer.isView(value) || value instanceof ArrayBuffer || value.isObject3D) return;
    // onBeforeCompile uniforms can live in renderer properties rather than on
    // the material (notably the HLOD window atlas and shared water inputs).
    if (value.isMaterial) scan(r.properties.get(value).uniforms, owner, visited);
    for (const [key, v] of Object.entries(value)) if (!['parent', 'renderer', 'scene', 'camera'].includes(key)) scan(v, owner, visited);
  };
  const rbBpp = new Map([[gl.DEPTH_COMPONENT16, 2], [gl.DEPTH_COMPONENT24, 4],
    [gl.DEPTH_COMPONENT32F, 4], [gl.DEPTH24_STENCIL8, 4], [gl.DEPTH32F_STENCIL8, 8],
    [gl.RGBA8, 4], [gl.SRGB8_ALPHA8, 4], [gl.RGBA16F, 8], [gl.RGBA32F, 16],
    [gl.R8, 1], [gl.R16F, 2], [gl.RG16F, 4], [gl.RG32F, 8], [gl.RGB8, 3]]);
  const renderbuffer = (buffer, owner, kind, label) => {
    if (!buffer || !gl.isRenderbuffer(buffer)) { unknown.push(label + ' unexposed renderbuffer'); return; }
    const previous = gl.getParameter(gl.RENDERBUFFER_BINDING);
    try {
      gl.bindRenderbuffer(gl.RENDERBUFFER, buffer);
      const width = gl.getRenderbufferParameter(gl.RENDERBUFFER, gl.RENDERBUFFER_WIDTH);
      const height = gl.getRenderbufferParameter(gl.RENDERBUFFER, gl.RENDERBUFFER_HEIGHT);
      const format = gl.getRenderbufferParameter(gl.RENDERBUFFER, gl.RENDERBUFFER_INTERNAL_FORMAT);
      const samples = gl.getRenderbufferParameter(gl.RENDERBUFFER, gl.RENDERBUFFER_SAMPLES);
      const bpp = rbBpp.get(format);
      if (!bpp) unknown.push(label + ' unknown renderbuffer format ' + format);
      else add(buffer, owner, kind, width * height * bpp * Math.max(1, samples), [kind], { width, height, format, samples });
    } finally { gl.bindRenderbuffer(gl.RENDERBUFFER, previous); }
  };
  // All observed targets are charged, including shared scene/post/shadow inputs.
  // This is conservative for water/sky/HLOD and does not omit private depth.
  for (const [target, state] of registry.targets) {
    if (state.renderer !== r || state.disposed) continue;
    const owner = registry.pmrems.has(target) || target.isWebGLCubeRenderTarget ? 'sky' : 'shared';
    const label = 'target:' + id(target), props = r.properties.get(target);
    const kind = registry.pmrems.has(target) ? 'pmrem' : 'target';
    for (const t of target.textures ?? [target.texture]) {
      expected.push(label + ':' + kind);
      texture(t, owner, kind, [kind, 'texture']);
      const actual = r.properties.get(t).__webglTexture;
      const row = seen.get(actual); if (row) row.owners.push(label);
    }
    if (target.depthBuffer) {
      expected.push(label + ':depth');
      if (target.depthTexture) {
        texture(target.depthTexture, owner, 'depth');
        const row = seen.get(r.properties.get(target.depthTexture).__webglTexture); if (row) row.owners.push(label);
      } else {
        const buffers = [props.__webglDepthbuffer].flat(Infinity).filter(Boolean);
        const expectedFaces = target.isWebGLCubeRenderTarget ? 6 : 1;
        if (buffers.length !== expectedFaces) unknown.push(label + ' missing depth faces ' + buffers.length + '/' + expectedFaces);
        for (const buffer of buffers) {
          renderbuffer(buffer, owner, 'depth', label);
          const row = seen.get(buffer); if (row) row.owners.push(label);
        }
      }
    }
    for (const buffer of props.__webglColorRenderbuffer ?? []) renderbuffer(buffer, owner, 'target', label + ':MSAA color');
    if (props.__webglDepthRenderbuffer) renderbuffer(props.__webglDepthRenderbuffer, owner, 'depth', label + ':MSAA depth');
    if (target.samples > 0 && !props.__webglColorRenderbuffer?.length)
      unknown.push(label + ' multisampled-render-to-texture extension storage unexposed');
  }
  for (const sys of ['water', 'sky', 'hlod']) expected.push(sys + ':geometry', sys + ':texture');
  expected.push('sky:pmrem', 'sky:depth');
  h.scene.traverse(o => {
    const owner = subsystemOf(o); if (!['water', 'sky', 'hlod'].includes(owner)) return;
    geometry(o.geometry, owner);
    for (const a of [o.instanceMatrix, o.instanceColor].filter(Boolean)) add(a, owner, 'geometry', a.array?.byteLength);
    for (const material of [o.material].flat().filter(Boolean)) scan(material, owner);
  });
  for (const generator of registry.generators) if (generator._renderer === r) {
    for (const mesh of generator._lodMeshes ?? []) { geometry(mesh.geometry, 'sky'); scan(mesh.material, 'sky'); }
    if (generator._backgroundBox) geometry(generator._backgroundBox.geometry, 'sky');
    for (const material of [generator._cubemapMaterial, generator._blurMaterial, generator._ggxMaterial, generator._equirectMaterial]) scan(material, 'sky');
  }
  scan(h.dayNight?.skyDome?.material, 'sky');
  // Shared IBL is sampled by both the water material and HLOD lit materials.
  if (h.scene.environment?.mapping !== CubeUVReflectionMapping) unknown.push('sky:pmrem cubeUV mapping missing');
  else for (const owner of ['sky', 'water', 'hlod']) texture(h.scene.environment, owner, 'pmrem', ['pmrem', 'texture']);
  return { profile: h.gfx?.profile?.id, tier: h.tier, gpu, allocations, expected,
    unknown: [...new Set(unknown)], rendererInfo: { memory: { ...r.info.memory }, render: { ...r.info.render }, programs: r.info.programs.length },
    method: 'unique Three BufferAttributes / actual WebGL texture and renderbuffer identities; all live observed targets; depth/stencil dimensions, format and samples queried; D24 charged four bytes; excludes driver alignment/overhead' };
}

// Borrowing wrapper captures allocation after each of the original six views,
// before runRingProbe navigates away and disposes its own context.
async function allocationBrowser(browser, samples, out, leaseHeld, assets, startup) {
  const source = instrumentAllocationSource(fs.readFileSync(path.join(ROOT, 'lib/three.module.js'), 'utf8'));
  return { async newContext(options) {
    if (!leaseHeld()) throw Error('gpulock lease required before browser context');
    const context = await browser.newContext(options);
    await context.route(/\/assets(?:_lite)?\//, async route => {
      const supplied = assets.resolve(route.request().url());
      if (supplied) await route.fulfill({ status: 200, ...supplied });
      else await route.fallback();
    });
    await context.route('**/lib/three.module.js*', route => route.fulfill({ status: 200, contentType: 'text/javascript', body: source }));
    return new Proxy(context, { get(target, key) {
      if (key === 'newPage') return async () => {
        const page = await context.newPage();
        return new Proxy(page, { get(targetPage, prop) {
          if (prop === 'evaluate') return async (...args) => {
            const value = await page.evaluate(...args);
            if (typeof args[0] === 'function' && args[0].toString().includes('window.__xb8c1RenderGate={allow:false')) {
              if (!leaseHeld()) throw Error('gpulock lease required for startup frames');
              const observation = await allowStartupFrames(page);
              startup[observation.profile] = observation;
              write(path.join(out, observation.profile + '_startup.json'), observation);
              console.log(JSON.stringify({ stage: 'startup-ready', ...observation }));
            }
            if (value?.view && Array.isArray(value.frames) && value.frames[0]?.systems) {
              if (!leaseHeld()) throw Error('gpulock lease absent during allocation pass');
              const feed = await page.evaluate(collectEnvironmentAllocation), verdict = allocationVerdict(feed);
              const list = samples[feed.profile] ??= [];
              list.push({ view: value.view, feed, verdict });
              write(path.join(out, feed.profile + '_' + value.view + '_allocation.json'), { feed, verdict });
              console.log(JSON.stringify({ stage: 'allocation', profile: feed.profile, view: value.view,
                allocatedBytes: verdict.allocatedBytes, allocationComplete: verdict.allocationComplete, missing: verdict.missing }));
            }
            return value;
          };
          const value = Reflect.get(targetPage, prop); return typeof value === 'function' ? value.bind(targetPage) : value;
        } });
      };
      const value = Reflect.get(target, key); return typeof value === 'function' ? value.bind(target) : value;
    } });
  } };
}

function optionsChecked(options = {}) {
  const { input, out, profiles = Object.keys(TIERS), sampleCells = 10 } = options;
  if (typeof input !== 'string' || !input || typeof out !== 'string' || !out) throw Error('--input and --out are required');
  if (!Array.isArray(profiles) || !profiles.length || new Set(profiles).size !== profiles.length || profiles.some(p => !(p in TIERS)))
    throw Error('invalid or duplicate profile');
  if (!Number.isSafeInteger(sampleCells) || sampleCells < 10 || sampleCells > 100)
    throw Error('--sample-cells must be an integer from 10 to 100 (ten paired streams required)');
  const owned = path.resolve(out), licensed = path.resolve(input);
  if (within(ROOT, owned) || within(ROOT, licensed)) throw Error('input and out must be outside the checkout');
  if (within(licensed, owned) || within(owned, licensed)) throw Error('input and out must be separate directories');
  return { input: licensed, out: owned, profiles, sampleCells };
}

export async function runRingEnvProbe(options = {}) {
  const { input, out, profiles, sampleCells } = optionsChecked(options);
  if (process.platform !== 'darwin' || process.arch !== 'arm64') throw Error('native arm64 macOS required');
  if (!process.env.CHROME_PATH) throw Error('CHROME_PATH required');
  fs.mkdirSync(out, { recursive: true });
  if (fs.existsSync(path.join(out, 'ring_env_mac.json'))) throw Error('refusing to overwrite an existing capture');
  const started = Date.now(), scaleOut = path.join(out, 'scale'), scaleDir = path.join(out, 'scratch');
  fs.mkdirSync(scaleDir, { recursive: true });
  const csv = path.join(input, 'overture/ov_ring.csv'), ringData = path.join(ROOT, 'tools/data/ring');
  const sourceSha = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: ROOT, encoding: 'utf8', timeout: 10000 }).trim();
  const { runScale } = await import('../../gfx/ring_scale.mjs');
  const { runRingProbe } = await import('../gfx/xb8c1_probe.mjs');
  const { deriveRows, checkBudget, synchronizedP95, p95 } = await import('../../gfx/ring_budget.mjs');
  const result = { schema: RING_ENV_MAC_SCHEMA, sourceSha, toolSha256: sha(fs.readFileSync(fileURLToPath(import.meta.url))),
    startedAt: new Date(started).toISOString(), device: DEVICE, renderer: RENDERER,
    resourceEvidence: 'darwin-adapter: cgroup=process RSS',
    diskEvidence: 'owned scaleDir allocated blocks projected into statfs used-block fields; APFS volume usage is not job tmpfs usage',
    gpuLease: { held: false, provider: 'tools/qa/gpulock.mjs' },
    inputCsvSha256: null, sampleKeys: [], profiles: {}, timings: {}, errors: [],
    cardBake: { skipped: true, inputs: [], selectedKeys: [], reason: 'card bake is outside environment/stream rows' },
    limits: ['Apple M5, not phone, not laptop; no Gate C, XH3 or R1 pass.',
      'Stream measures CPU/local transport/decode/build/publish; excludes GPU upload and material compilation.',
      'Allocation bytes describe unique logical allocations, including all observed shared targets; exclude driver overhead.'] };
  const samples = {}, startup = {}; let releaseGpu, browser, held = false, scale, probe, assets, interrupted = false;
  const runtimeTemp = path.join(out, 'browser-temp'), previousTemp = process.env.TMPDIR;
  const onSignal = () => { interrupted = true; void browser?.close().catch(() => {}); };
  const checkAbort = () => { if (interrupted) throw Error('capture interrupted or internal 5250s deadline'); };
  const deadline = setTimeout(onSignal, 5250000);
  process.once('SIGINT', onSignal); process.once('SIGTERM', onSignal);
  try {
    console.log(JSON.stringify({ stage: 'scale', sampleCells, probes: false, gpuLease: false }));
    const begin = Date.now();
    scale = await withDarwinResourceAdapter({ scaleDir, checkAbort }, () => runScale({ csv, ringData, profiles, out: scaleOut, scaleDir, sampleCells, probes: false, maxGenerationMinutes: 50 }));
    checkAbort();
    result.timings.scaleMs = Date.now() - begin;
    result.inputCsvSha256 = scale.inputs.csvSha;
    if (!scale.workersJoined || scale.generationError || scale.resourceFailure) throw Error('CPU scale workers failed: ' + (scale.generationError ?? scale.resourceFailure ?? 'workers not joined'));
    const ringCells = JSON.parse(gunzipSync(fs.readFileSync(path.join(scaleOut, 'cost-ledger.json.gz'))));
    result.sampleKeys = ringCells.map(c => c.key);
    result.scale = { workersJoined: true, workerCount: scale.workerCount, workerHeapMiB: scale.workerHeapMiB,
      sample: true, cells: ringCells.length, expectedCells: scale.expectedCells, reconciliation: scale.reconciliation,
      peakProcessRssBytes: scale.peakCgroupBytes ?? null, peakOwnedDiskBytes: scale.peakTmpfsBytes ?? null };
    const { acquireGpu, gpuChromeArgs } = await import('../gpulock.mjs');
    const { PW_URL } = await import('../pw.mjs');
    const { chromium } = await import(PW_URL);
    const args = [...gpuChromeArgs(), '--ignore-gpu-blocklist', '--disable-background-timer-throttling',
      '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', '--no-first-run', '--mute-audio'];
    if (!args.includes('--use-angle=metal') || args.some(a => /swiftshader|d3d11/i.test(a))) throw Error('gpuChromeArgs must supply Metal without software fallback');
    console.log(JSON.stringify({ stage: 'gpu-lease-wait', timeoutMs: 1200000 }));
    releaseGpu = await acquireGpu('NX186 ring environment', 1200000); held = true;
    if (typeof releaseGpu !== 'function') throw Error('gpulock lease acquisition failed');
    result.gpuLease.held = true;
    checkAbort();
    result.launch = { args, browserSessions: 1, headless: true };
    fs.mkdirSync(runtimeTemp, { recursive: true }); process.env.TMPDIR = runtimeTemp;
    browser = await chromium.launch({ executablePath: process.env.CHROME_PATH, headless: true, args, timeout: 120000 });
    assets = await pinnedAssets(out);
    const gpuStarted = Date.now();
    probe = await runRingProbe({ out: path.join(out, 'probe'), profiles, inputs: [], selectedKeys: [],
      workersJoined: true, ringCells, partition: read(path.join(scaleOut, 'partition.json')),
      checkpoints: path.join(scaleOut, 'checkpoints'), ringData,
      browser: await allocationBrowser(browser, samples, path.join(out, 'allocations'), () => held, assets, startup) });
    result.timings.probeMs = Date.now() - gpuStarted;
    checkAbort();
    for (const profile of profiles) {
      const row = probe.profiles[profile] ?? {}, captures = samples[profile] ?? [], errors = [];
      // Use the highest simultaneously resident total, never the union of six
      // views. All six inventories must be complete before claiming completion.
      const peak = captures.slice().sort((a, b) => b.verdict.allocatedBytes - a.verdict.allocatedBytes)[0];
      const missing = [...new Set(captures.flatMap(c => c.verdict.missing))];
      if (captures.length !== 6) missing.push('six allocation views: ' + captures.length + '/6');
      const allocation = { ...(peak?.verdict ?? { allocatedBytes: 0, allocationComplete: false, uniqueAllocations: 0 }),
        allocationComplete: captures.length === 6 && missing.length === 0, missing,
        peakView: peak?.view ?? null, views: captures.length };
      if (!row.pass) errors.push('environment probe incomplete' + (row.error ? ': ' + row.error.split('\n')[0] : ''));
      if (row.pageErrors?.length) errors.push('environment page errors: ' + row.pageErrors.length);
      if (row.consoleErrors?.length) errors.push('environment console errors: ' + row.consoleErrors.length + '; see probe/probe.json');
      if (!probe.stream[profile]?.complete) errors.push('ten paired stream cells incomplete' + (probe.stream[profile]?.error ? ': ' + probe.stream[profile].error.split('\n')[0] : ''));
      for (const item of missing) errors.push('environment allocation missing: ' + item);
      const gpu = peak?.feed.gpu ?? row.systems?.gpu ?? 'unverified';
      result.profiles[profile] = { profile, tier: TIERS[profile], device: DEVICE, renderer: RENDERER,
        gpu, systems: { profile: row.systems?.profile ?? null, tier: row.systems?.tier ?? null, gpu: row.systems?.gpu ?? null },
        startup: startup[profile] ?? null,
        leaseHeld: held, complete: row.pass === true, views: (row.views ?? []).map(v => ({ id: v.id, frames: v.frames, settled: v.settled?.pass === true })),
        frames: row.frames ?? [], allocation,
        stream: { ringMs: probe.stream[profile]?.ringMs ?? [], legacyMs: probe.stream[profile]?.legacyMs ?? [],
          complete: probe.stream[profile]?.complete === true, method: probe.stream[profile]?.method ?? null }, errors };
      const p = result.profiles[profile];
      p.environmentP95 = p.frames.length ? synchronizedP95(p.frames) : null;
      p.streamP95 = { ringMs: p.stream.ringMs.length ? p95(p.stream.ringMs) : null,
        legacyMs: p.stream.legacyMs.length ? p95(p.stream.legacyMs) : null };
    }
    if (probe.error) result.errors.push(probe.error.split('\n')[0]);
  } catch (error) { result.errors.push(error.message); write(path.join(out, 'failure.json'), { error: error.stack }); }
  finally {
    await browser?.close().catch(error => result.errors.push('browser close: ' + error.message));
    held = false; releaseGpu?.(); result.gpuLease.released = true;
    clearTimeout(deadline);
    if (previousTemp === undefined) delete process.env.TMPDIR; else process.env.TMPDIR = previousTemp;
    process.removeListener('SIGINT', onSignal); process.removeListener('SIGTERM', onSignal);
    result.finishedAt = new Date().toISOString(); result.timings.totalMs = Date.now() - started;
    if (assets) try { result.assets = assets.save(); } catch (error) { result.errors.push('asset inventory: ' + error.message); }
  }
  // Preserve failed profiles too. An unverified renderer is never converted to
  // hardware ledger evidence; its named failure remains in the saved result.
  for (const profile of profiles) if (!result.profiles[profile]) result.profiles[profile] = {
    profile, tier: TIERS[profile], device: DEVICE, renderer: RENDERER, gpu: 'unverified',
    leaseHeld: false, complete: false, frames: [], views: [], allocation: { allocatedBytes: 0, allocationComplete: false, missing: ['profile not captured'] },
    stream: { complete: false, ringMs: [], legacyMs: [] }, errors: ['profile not captured; see run errors'] };
  const mapped = {}; let conversionsValid = true;
  for (const profile of profiles) {
    try { Object.assign(mapped, toLedgerProfiles({ ...result, profiles: { [profile]: result.profiles[profile] } })); }
    catch (error) {
      conversionsValid = false;
      const message = 'ledger conversion refused: ' + error.message;
      result.profiles[profile].errors.push(message);
      result.errors.push(profile + ': ' + message);
      // Refused evidence gets an explicitly incomplete placeholder. This keeps
      // the failed profile in the merged ledger without laundering its samples.
      mapped[profile] = { environment: { frames: [], allocatedBytes: null, allocationComplete: false,
        complete: false, profile, tier: TIERS[profile], gpu: result.profiles[profile].gpu,
        method: message, missing: result.profiles[profile].allocation.missing },
      stream: { ringMs: [], legacyMs: [], complete: false, method: message } };
    }
  }
  {
    const ledger = read(path.join(ROOT, 'docs/gfx/xb8c1_ledger.json'));
    for (const [profile, row] of Object.entries(mapped)) {
      ledger.profiles[profile].environment = row.environment;
      ledger.profiles[profile].stream = row.stream;
    }
    const ledgerFile = path.join(out, 'ledger_mac.json'); write(ledgerFile, ledger);
    const check = checkBudget({ ledgerFile }), derived = annotateMacRows(deriveRows(ledger), result, check.errors);
    write(path.join(out, 'derive_rows_mac.json'), derived);
    result.budgetCheck = { exit: check.ok ? (check.allFit ? 0 : 2) : 1, errors: check.errors };
  }
  result.complete = conversionsValid && result.errors.length === 0 && profiles.every(p =>
    result.profiles[p].complete && result.profiles[p].stream.complete && result.profiles[p].allocation.allocationComplete);
  const bytes = Buffer.from(JSON.stringify(result) + '\n');
  if (bytes.length > 65536) throw Error('Mac result exceeds 64 KiB; raw evidence stays under out');
  write(path.join(out, 'ring_env_mac.json'), result);
  fs.writeFileSync(path.join(ROOT, 'docs/gfx/ring_env_mac.json'), bytes);
  console.log(JSON.stringify({ stage: 'finished', complete: result.complete, profiles: profiles.length,
    errors: result.errors, out, device: DEVICE, renderer: RENDERER }));
  return result;
}

async function main(args) {
  if (args.length === 1 && args[0] === '--help') {
    console.log('node tools/qa/mac/ring_env_probe.mjs --input <R0-ov dir> --out <dir> [--profiles T3,T2,T2M,T1,T0] [--sample-cells N]'); return;
  }
  const options = {}, names = { '--input': 'input', '--out': 'out', '--profiles': 'profiles', '--sample-cells': 'sampleCells' };
  for (let i = 0; i < args.length; i += 2) {
    const name = names[args[i]], value = args[i + 1];
    if (!name || value === undefined || value.startsWith('--') || Object.hasOwn(options, name)) throw Error('invalid argument: ' + args[i]);
    options[name] = name === 'profiles' ? value.split(',') : name === 'sampleCells' ? Number(value) : value;
  }
  optionsChecked(options);
  const result = await runRingEnvProbe(options);
  if (result.errors.length) process.exitCode = 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  main(process.argv.slice(2)).catch(error => { console.error(error.stack); process.exitCode = 1; });
}
