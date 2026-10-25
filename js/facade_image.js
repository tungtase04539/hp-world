// Generated facade modules share the existing RGBA atlas and its semantic masks.
// RGB and masks travel in separate OPAQUE PNGs: canvas alpha must never premultiply them.
export function glassMembership(data) {
  if (data.length % 4) throw Error('facade atlas RGBA');
  const glass = new Uint8Array(data.length / 4);
  for (let i = 0; i < glass.length; i++) glass[i] = data[i * 4 + 3] === 191 ? 255 : 0;
  return glass;
}

export function applyFacadePixels(atlas, manifest, rgb, mask) {
  const { size: width, height, MOD, data } = atlas;
  if (!Number.isInteger(width) || width < 8 || width % 8 || height !== width / 8 * 14 ||
      data.length !== width * height * 4 || rgb.length !== data.length || mask.length !== rgb.length) throw Error('facade image dimensions');
  const cells = manifest.cells;
  if (!Array.isArray(cells) || !cells.length || new Set(cells).size !== cells.length) throw Error('facade image cells');
  const c = width / 8;
  const indices = new Set();
  if (manifest.flipY !== undefined && typeof manifest.flipY !== 'boolean') throw Error('facade image orientation');
  // Validate everything before changing the procedural fallback.
  for (const name of cells) {
    if (!/^(U_|S_|P_)/.test(name) || !Number.isInteger(MOD[name]) || MOD[name] < 0 || MOD[name] >= 112 || indices.has(MOD[name])) throw Error('facade image cell ' + name);
    indices.add(MOD[name]);
    const idx = MOD[name], ox = idx % 8 * c, oy = Math.floor(idx / 8) * c;
    for (let y = 0; y < c; y++) for (let x = 0; x < c; x++) {
      const sy = manifest.flipY === false ? oy + y : height - 1 - oy - y;
      const p = (sy * width + ox + x) * 4, a = mask[p];
      if (rgb[p + 3] !== 255 || mask[p + 3] !== 255 || (a !== 0 && a !== 128 && a !== 191 && a !== 255)) throw Error('facade image mask');
    }
  }
  for (const name of cells) {
    const idx = MOD[name], ox = idx % 8 * c, oy = Math.floor(idx / 8) * c;
    for (let y = 0; y < c; y++) for (let x = 0; x < c; x++) {
      const sy = manifest.flipY === false ? oy + y : height - 1 - oy - y;
      const src = (sy * width + ox + x) * 4, dst = ((oy + y) * width + ox + x) * 4;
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
  return cells.length;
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
      if (manifest.version !== 1 || !tier || tier.width !== atlas.size || tier.height !== atlas.height) throw Error('facade manifest tier');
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
