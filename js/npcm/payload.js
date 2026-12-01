import { NPC5_LIMITS, npc5Tier } from '../npc5/lod.js';
import { npc4Budget } from '../npc4_policy.js';
import { npc5TextureBytes } from '../npc5/assets.js';

export const NPCM_PAYLOAD_VERSION = 'npcm-payload/1';
// D4 source_contract atlasPages: C T0/T2=1024, T1/T3=2048;
// impostor T0=512, T1..3=1024. Dimensions are logical RGBA allocations.
const PAGE_C = [1024, 2048, 1024, 2048];
const PAGE_IMPOSTOR = [512, 1024, 1024, 1024];
const check = (ok, message) => { if (!ok) throw Error('NPCM ' + message); };
const uint = n => Number.isSafeInteger(n) && n >= 0;

/** Adapt body/page metadata to the shared, complete RGBA8 mip-chain accountant. */
export function npcmTextureDescriptor(texture) {
  let width = texture.w ?? texture.width, height = texture.h ?? texture.height;
  const mips = [];
  check(uint(width) && uint(height) && width > 0 && height > 0, 'texture dimensions');
  const descriptor = { format: 'rgba8', width, height, mips };
  for (;;) {
    mips.push({ width, height, bytes: width * height * 4 });
    if (width === 1 && height === 1) break;
    width = Math.max(1, width >> 1); height = Math.max(1, height >> 1);
  }
  return descriptor;
}
const textureBytes = texture => npc5TextureBytes(npcmTextureDescriptor(texture));

function bodyList(bodies) {
  const list = Array.isArray(bodies) ? [...bodies] : Object.values(bodies ?? {});
  check(list.length > 0, 'bodies required');
  const ids = new Set();
  for (const body of list) {
    check(body?.schema === 'npcm-body/1' && /^[a-z][a-z0-9_]{0,63}$/.test(body.id), 'body manifest/id');
    check(!ids.has(body.id), 'duplicate body id ' + body.id); ids.add(body.id);
  }
  return list.sort((a, b) => a.id.localeCompare(b.id, 'en'));
}
const file = (body, key) => {
  const d = body.files?.[key];
  check(d && uint(d.bytes) && typeof d.path === 'string' && !/^(?:[/\\]|[a-z]:)/i.test(d.path)
    && !d.path.split(/[\\/]/).includes('..'), 'file descriptor ' + body.id + '/' + key);
  return d;
};
function page(assets, tier) {
  const p = assets?.impostor?.[tier];
  check(p && uint(p.bytes), 'impostor page ' + tier);
  return p;
}

/** Only the explicitly selected starting-zone L1 files are an initial transfer. */
export function npcmFirstPayload({ tier, bodies, assets, startZone } = {}) {
  npc5Tier(tier);
  const all = bodyList(bodies), p = page(assets, tier);
  let selected;
  if (Array.isArray(startZone)) {
    check(new Set(startZone).size === startZone.length, 'duplicate start zone id');
    selected = startZone.map(id => { const b = all.find(b => b.id === id); check(b, 'unknown start zone body ' + id); return b; });
  } else if (typeof startZone === 'string') selected = all.filter(b => b.zone === startZone || b.startZone === startZone);
  else { check(all.length <= 10, 'start zone required for more than 10 bodies'); selected = all; }
  check(selected.length <= 10, 'start zone exceeds 10 bodies');
  selected.sort((a, b) => a.id.localeCompare(b.id, 'en'));
  const items = [{ kind: 'impostor', path: p.path, bytes: p.bytes }];
  // An atlas is opt-in, and only a measured pack decision can select it.
  const atlas = assets?.atlas?.[tier];
  if (atlas?.selected && selected.length) items.push({ kind: 'atlas', path: atlas.path, bytes: atlas.bytes });
  for (const body of selected) {
    for (const key of atlas?.selected ? ['l1'] : ['l1', 'tile128']) {
      const d = file(body, key); items.push({ kind: key, body: body.id, path: `${body.id}/${d.path}`, bytes: d.bytes });
    }
  }
  const bytes = items.reduce((n, i) => n + i.bytes, 0), limit = NPC5_LIMITS.payload[tier];
  return { bytes, items, limit, ok: bytes <= limit };
}

/** Conservative decoded allocation when older body manifests lack exact metrics.
 * Unshared triangle corners, float attributes, four u16 joints, u32 indices,
 * inverse binds and bone matrices bound the GPU upload above meshopt bytes.
 */
export function npcmGeometryBytes(body, lod) {
  const d = file(body, lod);
  if (d.geometryBytes !== undefined) { check(uint(d.geometryBytes), 'decoded geometry bytes'); return d.geometryBytes; }
  check(uint(d.tris) && d.tris > 0, 'triangle descriptor ' + body.id + '/' + lod);
  return d.tris * 3 * (12 + 12 + 8 + 8 + 16 + 4) + 24 * 16 * 4 * 2;
}

/** Loaded allocations, deduplicated by body/LOD/texture, bounded by tier caps.
 * Omitted lists plan the most expensive distinct bodies at each cap. Arrays
 * accept ids or {id,lod}; numbers request that many worst-case bodies.
 */
export function npcmResident({ tier, bodies, assets, near, mid, heroes } = {}) {
  npc5Tier(tier);
  const all = bodyList(bodies), p = page(assets, tier), caps = npc4Budget(tier);
  const heroLod = ['none', 'hero_lite', 'hero_t2', 'hero_t3'][tier];
  const items = [{ kind: 'impostor', path: p.path, bytes: textureBytes(p) }], seen = new Set();
  let heroBytes = 0;
  const add = (key, value) => { if (!seen.has(key)) { seen.add(key); items.push(value); } };
  const cost = (b, lod) => npcmGeometryBytes(b, lod) + (file(b, lod).textures ?? []).reduce((n, t) => n + textureBytes(t), 0);
  function select(request, cap, label, lod, preferUnused = new Set()) {
    if (request === undefined) request = Math.min(all.length, cap);
    if (typeof request === 'number') {
      check(uint(request) && request <= cap, label + ' cap');
      return [...all].sort((a, b) => Number(preferUnused.has(a.id)) - Number(preferUnused.has(b.id))
        || cost(b, lod) - cost(a, lod) || a.id.localeCompare(b.id, 'en')).slice(0, request);
    }
    check(Array.isArray(request) && request.length <= cap, label + ' cap');
    const ids = new Set();
    return request.map(value => {
      const id = typeof value === 'string' ? value : value?.id;
      check(!ids.has(id), 'duplicate ' + label + ' body'); ids.add(id);
      check(!value?.lod || value.lod === lod, label + ' tier LOD ' + lod);
      const b = all.find(b => b.id === id); check(b, 'unknown ' + label + ' body'); return b;
    });
  }
  const explicitMid = new Set(Array.isArray(mid) ? mid.map(value => typeof value === 'string' ? value : value?.id) : []);
  const n = select(near, caps.near, 'near', tier <= 1 ? 'l1' : 'l0', tier <= 1 ? explicitMid : undefined);
  const m = select(mid, caps.mid, 'mid', 'l1', tier <= 1 ? new Set(n.map(body => body.id)) : undefined);
  const h = tier === 0 ? (check(heroes === undefined || heroes === 0 || Array.isArray(heroes) && !heroes.length, 'hero cap T0'), [])
    : select(heroes, NPC5_LIMITS.heroes[tier], 'hero', heroLod);
  const atlas = assets?.atlas?.[tier];
  for (const [loaded, lod] of [[n, tier <= 1 ? 'l1' : 'l0'], [m, 'l1'], [h, heroLod]]) for (const b of loaded) {
    const d = file(b, lod);
    add(`${b.id}/${lod}`, { kind: 'geometry', body: b.id, lod, bytes: npcmGeometryBytes(b, lod) });
    if (lod.startsWith('hero')) {
      for (const [i, t] of (d.textures ?? []).entries()) {
        const bytes = textureBytes(t), key = `${b.id}/${lod}/texture${i}`;
        if (!seen.has(key)) heroBytes += bytes;
        add(key, { kind: 'texture', body: b.id, lod, role: t.role, bytes });
      }
    } else if (lod === 'l1' && atlas?.selected) {
      add('atlas', { kind: 'atlas', path: atlas.path, bytes: textureBytes(atlas) });
    } else {
      const key = lod === 'l0' ? 'tile256' : 'tile128', tile = file(b, key);
      check(tile.textures?.length === 1, 'tile texture descriptor');
      add(`${b.id}/${key}`, { kind: key, body: b.id, lod, bytes: textureBytes(tile.textures[0]) });
    }
  }
  const bytes = items.reduce((n, i) => n + i.bytes, 0), limit = NPC5_LIMITS.resident[tier];
  return { bytes, items, limit, heroBytes, heroLimit: NPC5_LIMITS.heroBytes[tier],
    counts: { near: n.length, mid: m.length, heroes: h.length }, ok: bytes <= limit && heroBytes <= NPC5_LIMITS.heroBytes[tier] };
}

/** Logical page layout; C remains an optional candidate until measured. */
export function npcmPagePlan(bodyCount, tier) {
  npc5Tier(tier); check(Number.isInteger(bodyCount) && bodyCount > 0 && bodyCount <= 256, 'body count 1..256');
  const proxyCount = bodyCount > 16 ? 12 : bodyCount, w = PAGE_IMPOSTOR[tier];
  let layout;
  for (const [baseW, baseH] of [[64, 128], [48, 96], [32, 64]]) {
    const tileW = tier === 0 ? baseW / 2 : baseW, tileH = tier === 0 ? baseH / 2 : baseH;
    const cols = Math.floor(w / tileW), bodyRows = Math.ceil(proxyCount * 16 / cols), headRows = Math.ceil(16 / cols);
    if (bodyRows * tileH + headRows * tileW <= w) { layout = { tileW, tileH, cols, bodyRows, headRows }; break; }
  }
  check(layout, 'impostor page capacity');
  const tile = tier % 2 ? 128 : 64, side = 2 ** Math.ceil(Math.log2(Math.ceil(Math.sqrt(bodyCount)) * tile));
  const items = [
    { kind: 'impostor', w, h: w, ...layout, gpuBytes: textureBytes({ w, h: w }) },
    { kind: 'atlas', w: side, h: side, tileW: tile, tileH: tile, optional: true, gpuBytes: textureBytes({ w: side, h: side }) },
  ];
  const bytes = items.reduce((sum, item) => sum + item.gpuBytes, 0), limit = NPC5_LIMITS.resident[tier];
  return { bytes, items, limit, ok: side <= PAGE_C[tier] && bytes <= limit, proxyCount, clustered: bodyCount > 16 };
}
