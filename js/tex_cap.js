// iOS TIER 1 texture caps (hotfix phone-D, 18/11/2026). WebKit kills the iOS tab from memory; at the NQ gate
// ~331 MB of WebGL textures were live (Chrome iOS emulation, T1). Large procedural atlases and the horizon ground
// are downscaled BEFORE their first upload: hero textures (city facade atlas, NQ campus) to 1024 px, others to 512 px.
// js/device.js installs globalThis.__hpTexCap ONLY for iOS at TIER <= 1. Call sites use `globalThis.__hpTexCap?.…`,
// so Android/PC run exactly the old code path (no global, no import: byte-pinned modules stay untouched).
// Pure module: no DOM/WebGL imports.
export const HERO_PX = 1024, OTHER_PX = 512;

// LOWEND1: the three independently measurable budgets share this already-loaded, DOM-free policy.
export function smoothRequested(tier, part, search = globalThis.location?.search) {
  if ((tier !== 0 && tier !== 1) || !search) return false;
  const params = typeof search === 'string' ? new URLSearchParams(search) : search;
  const values = params.getAll?.('smooth') ?? [];
  return values.length === 1 && (values[0] === '1' || values[0] === part);
}

export function iosTexCap({ ios = false, tier = 3, search } = {}) {
  return tier <= 1 && (ios || smoothRequested(tier, 'textures', search)) ? Object.freeze({ hero: HERO_PX, other: OTHER_PX }) : null;
}

// Static canvas/image/bitmap → a smaller canvas with the same orientation, or null when it already fits / no cap.
// Only for sources nobody draws into afterwards.
export function capImage(image, maxPx, createCanvas = () => globalThis.document.createElement('canvas')) {
  const width = image?.naturalWidth || image?.width || 0, height = image?.naturalHeight || image?.height || 0;
  if (!(maxPx > 0) || !width || !height || Math.max(width, height) <= maxPx) return null;
  // Exact proportional fit: UVs are normalised, and POT sources stay POT because the caps are POT.
  const s = maxPx / Math.max(width, height), w = Math.max(1, Math.round(width * s)), h = Math.max(1, Math.round(height * s));
  const canvas = createCanvas(); canvas.width = w; canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.imageSmoothingEnabled = true; if ('imageSmoothingQuality' in ctx) ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(image, 0, 0, w, h);
  return canvas;
}

// Texture whose image is static: replace the image before the first upload. Returns true when it was reduced.
export function capTexture(texture, maxPx, createCanvas) {
  const image = texture?.image;
  if (!image || texture.isDataTexture || texture.isCompressedTexture || texture.isRenderTargetTexture) return false;
  let small;
  try { small = capImage(image, maxPx, createCanvas); } catch { return false; }
  if (!small) return false;
  texture.image = small;
  if (typeof image.close === 'function') image.close();
  texture.needsUpdate = true;
  return true;
}

// The object device.js publishes as globalThis.__hpTexCap (null cap → nothing is installed).
export function texCapApi(cap) {
  if (!cap) return null;
  const px = hero => (hero ? cap.hero : cap.other);
  return Object.freeze({
    hero: cap.hero, other: cap.other,
    image: (image, hero = false, createCanvas) => capImage(image, px(hero), createCanvas),
    texture: (texture, hero = false, createCanvas) => capTexture(texture, px(hero), createCanvas),
  });
}
export function installTexCap(cap, target = globalThis) {
  const api = texCapApi(cap);
  if (api) target.__hpTexCap = api; else delete target.__hpTexCap;
  return api;
}
