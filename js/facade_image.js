// Generated facade modules share the existing RGBA atlas and its semantic masks.
// RGB and masks travel in separate OPAQUE PNGs: canvas alpha must never premultiply them.
export function glassMembership(data) {
  if (data.length % 4) throw Error('facade atlas RGBA');
  const glass = new Uint8Array(data.length / 4);
  for (let i = 0; i < glass.length; i++) glass[i] = data[i * 4 + 3] === 191 ? 255 : 0;
  return glass;
}

// Rects describe the transport PNG, not the public runtime atlas. Copy whole
// cells without filtering: the existing runtime UV inset/mips stay unchanged.
function imageLayout(atlas, manifest) {
  const { size: width, height, MOD } = atlas;
  if (!Number.isInteger(width) || width < 8 || width % 8 || height !== width / 8 * 14) throw Error('facade image dimensions');
  const cells = manifest.cells;
  if (!Array.isArray(cells) || !cells.length || new Set(cells).size !== cells.length) throw Error('facade image cells');
  const c = width / 8, tier = manifest.tiers?.[width === 1024 ? 'lite' : 'full'];
  const packed = tier && Object.hasOwn(tier, 'rects');
  const sw = tier?.width ?? width, sh = tier?.height ?? height;
  if (!Number.isSafeInteger(sw) || !Number.isSafeInteger(sh) || sw < 1 || sh < 1 ||
      sw > width || sh > height || (!packed && (sw !== width || sh !== height))) throw Error('facade image dimensions');
  if (packed && (!tier.rects || typeof tier.rects !== 'object' || Array.isArray(tier.rects))) throw Error('facade image rects');
  const indices = new Set(), rects = [];
  if (manifest.flipY !== undefined && typeof manifest.flipY !== 'boolean') throw Error('facade image orientation');
  for (const name of cells) {
    if (!/^(U_|S_|P_)/.test(name) || !Number.isInteger(MOD[name]) || MOD[name] < 0 || MOD[name] >= 112 || indices.has(MOD[name])) throw Error('facade image cell ' + name);
    indices.add(MOD[name]);
    const idx = MOD[name], ox = idx % 8 * c, oy = Math.floor(idx / 8) * c;
    const r = packed ? tier.rects[name] : { x: ox, y: manifest.flipY === false ? oy : height - oy - c, w: c, h: c };
    if (!r || !['x', 'y', 'w', 'h'].every(k => Number.isSafeInteger(r[k])) ||
        r.w !== c || r.h !== c || r.x < 0 || r.y < 0 || r.x + c > sw || r.y + c > sh) throw Error('facade image rect ' + name);
    if (rects.some(q => r.x < q.x + c && r.x + c > q.x && r.y < q.y + c && r.y + c > q.y)) throw Error('facade image overlap');
    rects.push({ x: r.x, y: r.y, ox, oy });
  }
  return { sw, sh, c, rects };
}

export function applyFacadePixels(atlas, manifest, rgb, mask) {
  const { size: width, height, data } = atlas;
  const { sw, sh, c, rects } = imageLayout(atlas, manifest);
  if (data.length !== width * height * 4 || rgb.length !== sw * sh * 4 || mask.length !== rgb.length) throw Error('facade image dimensions');
  // Validate every source pixel before changing the procedural fallback.
  for (const rect of rects) {
    for (let y = 0; y < c; y++) for (let x = 0; x < c; x++) {
      const sy = rect.y + (manifest.flipY === false ? y : c - 1 - y);
      const p = (sy * sw + rect.x + x) * 4, a = mask[p];
      if (rgb[p + 3] !== 255 || mask[p + 3] !== 255 || (a !== 0 && a !== 128 && a !== 191 && a !== 255)) throw Error('facade image mask');
    }
  }
  for (const rect of rects) {
    for (let y = 0; y < c; y++) for (let x = 0; x < c; x++) {
      const sy = rect.y + (manifest.flipY === false ? y : c - 1 - y);
      const src = (sy * sw + rect.x + x) * 4, dst = ((rect.oy + y) * width + rect.ox + x) * 4;
      if (!mask[src]) continue;
      const r = rgb[src], g = rgb[src + 1], b = rgb[src + 2];
      // The packed image tiles contain a neutral white seam and pale plaster/trim
      // marked KEEP (128). KEEP bypasses the house tint; at night these pixels
      // become bright stripes. Treat only pale neutral KEEP pixels as plaster.
      // Colored shutters/metal and genuine glass (191) keep their classes.
      const palePlaster = mask[src] === 128 && r + g + b >= 525 &&
        Math.max(r, g, b) - Math.min(r, g, b) <= 52;
      data[dst] = r; data[dst + 1] = g; data[dst + 2] = b;
      data[dst + 3] = palePlaster ? 255 : mask[src];
    }
  }
  return rects.length;
}

async function decodeOpaque(url, width, height, fetcher) {
  const response = await fetcher(url);
  if (!response.ok) throw Error('facade image HTTP ' + response.status);
  const bitmap = await createImageBitmap(await response.blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
  try {
    if (bitmap.width !== width || bitmap.height !== height) throw Error('facade image dimensions');
    const canvas = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(width, height) : Object.assign(document.createElement('canvas'), { width, height });
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(bitmap, 0, 0);
    return ctx.getImageData(0, 0, width, height).data;
  } finally { bitmap.close(); }
}

export async function overlayFacadeImages(atlas, { enabled = true, fetcher = globalThis.fetch, decode = decodeOpaque, timeoutMs = 10000 } = {}) {
  if (!enabled) return { applied: false, reason: 'disabled' };
  const controller = new AbortController();
  let timer;
  try {
    const load = async () => {
      const base = new URL('../assets/facades/manifest.json', import.meta.url);
      const boundedFetch = (url) => fetcher(url, { signal: controller.signal });
      const response = await boundedFetch(base);
      if (!response.ok) throw Error('facade manifest HTTP ' + response.status);
      const manifest = await response.json(), tier = manifest.tiers?.[atlas.size === 1024 ? 'lite' : 'full'];
      if (manifest.version !== 1 || !tier) throw Error('facade manifest tier');
      imageLayout(atlas, manifest); // Reject invalid dimensions/rects before decoding.
      const [rgb, mask] = await Promise.all([decode(new URL(tier.rgb, base), tier.width, tier.height, boundedFetch), decode(new URL(tier.mask, base), tier.width, tier.height, boundedFetch)]);
      return { manifest, rgb, mask };
    };
    // Bound fetch, body reading AND decoding. Late decoders never mutate fallback pixels.
    const timeout = new Promise((_, reject) => { timer = setTimeout(() => { controller.abort(); reject(Error('facade image timeout')); }, timeoutMs); });
    const { manifest, rgb, mask } = await Promise.race([load(), timeout]);
    const cells = applyFacadePixels(atlas, manifest, rgb, mask);
    return { applied: true, cells };
  } catch (error) {
    // Network/decoder failure retains the complete procedural atlas, including signs.
    return { applied: false, reason: String(error.message || error) };
  } finally {
    clearTimeout(timer);
    controller.abort();
  }
}
