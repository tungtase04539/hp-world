// Shared canvas atlas for floating world labels.
// The atlas is deliberately independent from the scene builder so its packing,
// font contract, and fake-canvas behaviour can be checked without WebGL.

export const WORLD_LABEL_ATLAS_SIZE = 1024;
export const WORLD_LABEL_ATLAS_PADDING = 4;
export const WORLD_LABEL_FONT_FAMILY = '"Be Vietnam Pro"';

const VIETNAMESE_RANGE = 'U+0102-0103,U+0110-0111,U+0128-0129,U+0168-0169,U+01A0-01A1,U+01AF-01B0,U+0300-0301,U+0303-0304,U+0308-0309,U+0323,U+0329,U+1EA0-1EF9,U+20AB';
const LATIN_EXT_RANGE = 'U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+0304,U+0308,U+0329,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C0,U+2113,U+2C60-2C7F,U+A720-A7FF';
const LATIN_RANGE = 'U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD';
const FALLBACK_FAMILY = 'system-ui, sans-serif';

/**
 * A deterministic shelf packer. `place()` returns the complete rectangle,
 * including the requested padding, so rectangles can be compared directly.
 */
export class ShelfPacker {
  constructor(size = WORLD_LABEL_ATLAS_SIZE, padding = WORLD_LABEL_ATLAS_PADDING) {
    this.size = size;
    this.padding = Math.max(0, Math.ceil(padding));
    this.x = this.padding;
    this.y = this.padding;
    this.rowHeight = 0;
    this.rects = [];
  }

  place(width, height, meta = undefined) {
    const w = Math.max(1, Math.ceil(width)) + this.padding * 2;
    const h = Math.max(1, Math.ceil(height)) + this.padding * 2;
    if (w > this.size || h > this.size) throw new RangeError(`World label ${w}x${h} does not fit ${this.size}px atlas`);
    if (this.x + w > this.size) {
      this.x = this.padding;
      this.y += this.rowHeight;
      this.rowHeight = 0;
    }
    if (this.y + h > this.size) throw new RangeError(`World label atlas is full at ${this.rects.length} labels`);
    const rect = { x: this.x, y: this.y, w, h };
    if (meta !== undefined) rect.meta = meta;
    this.rects.push(rect);
    this.x += w;
    this.rowHeight = Math.max(this.rowHeight, h);
    return rect;
  }

  used() {
    return { x: this.x, y: this.y + this.rowHeight, count: this.rects.length };
  }
}

export function packWorldLabels(items, size = WORLD_LABEL_ATLAS_SIZE, padding = WORLD_LABEL_ATLAS_PADDING) {
  const packer = new ShelfPacker(size, padding);
  return { packer, rects: items.map((item) => packer.place(item.w, item.h, item)) };
}

function rootDocument() {
  return typeof document !== 'undefined' ? document : null;
}

function absoluteFontURL(file) {
  const doc = rootDocument();
  try {
    return new URL(`assets/fonts/${file}`, doc?.baseURI || globalThis.location?.href || '/').href;
  } catch {
    return `assets/fonts/${file}`;
  }
}

function warnFontFallback(error) {
  if (warnFontFallback.didWarn) return;
  warnFontFallback.didWarn = true;
  try { console.warn('[world-labels] Be Vietnam Pro failed to load; using system UI font', error || ''); } catch { /* diagnostic only */ }
}

async function loadLabelFont() {
  const doc = rootDocument();
  const spec = `600 32px ${WORLD_LABEL_FONT_FAMILY}`;
  if (!doc?.fonts) {
    warnFontFallback('document.fonts unavailable');
    return { loaded: false, family: FALLBACK_FAMILY };
  }

  let loaded = false;
  try {
    const faces = doc.fonts.load ? await doc.fonts.load('600 32px "Be Vietnam Pro"', 'Ủy ban Nhà hát Lê Chân') : [];
    loaded = Array.isArray(faces) ? faces.length > 0 : !!faces;
    if (!loaded && doc.fonts.check) loaded = doc.fonts.check(spec, 'Ủy ban Nhà hát Lê Chân');
  } catch (error) {
    loaded = false;
  }

  // A page embedding the module without ui3/fonts.css still gets the exact
  // self-hosted face. Three subset faces share the same family and weight;
  // unicodeRange keeps the browser's subset selection intact.
  if (!loaded && typeof FontFace === 'function' && typeof doc.fonts.add === 'function') {
    const faces = [
      ['be-vietnam-pro-vietnamese-600-normal.woff2?v=2', VIETNAMESE_RANGE],
      ['be-vietnam-pro-latin-ext-600-normal.woff2?v=2', LATIN_EXT_RANGE],
      ['be-vietnam-pro-latin-600-normal.woff2?v=2', LATIN_RANGE],
    ];
    let added = 0;
    for (const [file, unicodeRange] of faces) {
      try {
        const face = new FontFace('Be Vietnam Pro', `url("${absoluteFontURL(file)}")`, {
          style: 'normal', weight: '600', unicodeRange,
        });
        await face.load();
        doc.fonts.add(face);
        added++;
      } catch { /* try the remaining subsets before falling back */ }
    }
    if (added) {
      try {
        const check = doc.fonts.load ? await doc.fonts.load('600 32px "Be Vietnam Pro"', 'Ủy ban Nhà hát Lê Chân') : [];
        loaded = (Array.isArray(check) && check.length > 0) || !!doc.fonts.check?.(spec, 'Ủy ban Nhà hát Lê Chân');
      } catch { loaded = added > 0; }
      loaded = loaded || added > 0;
    }
  }
  if (!loaded) warnFontFallback('font face did not become ready');
  return { loaded, family: loaded ? WORLD_LABEL_FONT_FAMILY : FALLBACK_FAMILY };
}

function cssToken(name, fallback) {
  const doc = rootDocument();
  try {
    const value = getComputedStyle(doc.documentElement).getPropertyValue(name).trim();
    return value || fallback;
  } catch {
    return fallback;
  }
}

function themeTokens() {
  const night = rootDocument()?.documentElement?.dataset?.theme === 'night';
  return {
    background: cssToken('--glass-solid', night ? '#13263A' : '#FFF8EE'),
    border: cssToken('--line', night ? 'rgba(255,255,255,0.14)' : 'rgba(42,27,23,0.10)'),
    ink: cssToken('--ink', night ? '#F2F6FA' : '#2A1B17'),
    shadow: night ? 'rgba(0,0,0,0.42)' : 'rgba(42,27,23,0.20)',
  };
}

function roundedRect(ctx, x, y, w, h, radius) {
  const r = Math.max(0, Math.min(radius, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function labelFont(size, family) {
  return `600 ${Math.max(1, Math.round(size))}px ${family}`;
}

function readTextMetrics(ctx, text, size, family) {
  ctx.font = labelFont(size, family);
  const m = ctx.measureText(text);
  const width = Number.isFinite(m?.width) ? m.width : text.length * size * 0.58;
  const ascent = Number.isFinite(m?.actualBoundingBoxAscent) ? m.actualBoundingBoxAscent : size * 0.78;
  const descent = Number.isFinite(m?.actualBoundingBoxDescent) ? m.actualBoundingBoxDescent : size * 0.22;
  return { width, height: Math.max(size * 1.08, ascent + descent) };
}

function measureLabel(ctx, text, requestedSize, family, atlasSize) {
  let size = Math.max(16, Number(requestedSize) || 44);
  let metrics;
  let width;
  let height;
  do {
    metrics = readTextMetrics(ctx, text, size, family);
    const padX = Math.max(14, Math.round(size * 0.42));
    const padY = Math.max(7, Math.round(size * 0.18));
    const shadow = Math.max(5, Math.round(size * 0.14));
    width = Math.ceil(metrics.width + padX * 2 + shadow * 2 + 2);
    height = Math.ceil(metrics.height + padY * 2 + shadow * 2 + 2);
    if (width <= atlasSize - WORLD_LABEL_ATLAS_PADDING * 2) break;
    size = Math.max(16, Math.floor(size * 0.9));
  } while (size > 16);
  return { size, width, height, padX: Math.max(14, Math.round(size * 0.42)), padY: Math.max(7, Math.round(size * 0.18)), shadow: Math.max(5, Math.round(size * 0.14)) };
}

function drawEntry(ctx, entry, family, tokens) {
  const { rect, text, size, padX, padY, shadow } = entry;
  ctx.save();
  ctx.clearRect(rect.x, rect.y, rect.w, rect.h);
  const x = rect.x + shadow + 1;
  const y = rect.y + shadow + 1;
  const w = rect.w - shadow * 2 - 2;
  const h = rect.h - shadow * 2 - 2;
  const radius = Math.min(h / 2, 999);
  roundedRect(ctx, x, y, w, h, radius);
  ctx.shadowColor = tokens.shadow;
  ctx.shadowBlur = shadow;
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = Math.max(1, Math.round(shadow * 0.35));
  ctx.fillStyle = tokens.background;
  ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.shadowBlur = 0;
  ctx.lineWidth = 1;
  ctx.strokeStyle = tokens.border;
  ctx.stroke();
  ctx.font = labelFont(size, family);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = tokens.ink;
  ctx.fillText(text, x + w / 2, y + h / 2 + 0.5);
  ctx.restore();
}

function uvRect(rect, size) {
  return [
    rect.x / size,
    1 - (rect.y + rect.h) / size,
    (rect.x + rect.w) / size,
    1 - rect.y / size,
  ];
}

function installAtlasShader(material, rect, size) {
  const uv = uvRect(rect, size);
  material.userData = material.userData || {};
  material.userData.worldLabelRect = rect;
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uHpWorldLabelRect = { value: uv };
    shader.fragmentShader = `uniform vec4 uHpWorldLabelRect;\n${shader.fragmentShader}`;
    shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', `
#ifdef USE_MAP
  vec2 hpWorldLabelUv = vec2(
    mix(uHpWorldLabelRect.x, uHpWorldLabelRect.z, vMapUv.x),
    mix(uHpWorldLabelRect.y, uHpWorldLabelRect.w, vMapUv.y)
  );
  vec4 sampledDiffuseColor = texture2D(map, hpWorldLabelUv);
  diffuseColor *= sampledDiffuseColor;
#endif`);
  };
  material.customProgramCacheKey = () => 'hp-world-label-atlas-v1';
}

export function createWorldLabelAtlas(THREE, options = {}) {
  const size = options.size || WORLD_LABEL_ATLAS_SIZE;
  const padding = options.padding ?? WORLD_LABEL_ATLAS_PADDING;
  const doc = rootDocument();
  if (!doc?.createElement) throw new Error('World label atlas requires document.createElement');
  const canvas = doc.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('World label atlas requires a 2D canvas context');
  const packer = new ShelfPacker(size, padding);
  const entries = new Map();
  const fontState = loadLabelFont();
  let fontFamily = FALLBACK_FAMILY;
  let fontLoaded = false;
  let drawCount = 0;
  let themeHandler = null;

  const texture = new THREE.CanvasTexture(canvas);
  texture.name = 'hp_world_label_atlas';
  texture.generateMipmaps = false;
  if (THREE.LinearFilter !== undefined) {
    texture.minFilter = THREE.LinearFilter;
    texture.magFilter = THREE.LinearFilter;
  }
  if (THREE.ClampToEdgeWrapping !== undefined) {
    texture.wrapS = THREE.ClampToEdgeWrapping;
    texture.wrapT = THREE.ClampToEdgeWrapping;
  }
  if (THREE.SRGBColorSpace !== undefined) texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  // Existing landmark/NPC language refreshes dispose their old map. This map
  // is shared for the whole scene, so only the atlas owner may dispose it.
  texture.userData = texture.userData || {};
  texture.userData.hpSharedWorldLabelAtlas = true;
  texture.dispose = () => {};

  function redrawAll() {
    const tokens = themeTokens();
    for (const entry of entries.values()) {
      drawEntry(ctx, entry, fontFamily, tokens);
      drawCount++;
    }
    texture.needsUpdate = true;
  }

  function makeSprite(text, opts = {}) {
    const label = String(text ?? '');
    const requestedSize = Math.max(16, Number(opts.size) || 44);
    const key = `${label}\u0000${requestedSize}`;
    let entry = entries.get(key);
    if (!entry) {
      const measured = measureLabel(ctx, label, requestedSize, fontFamily, size);
      const rect = packer.place(measured.width, measured.height, { text: label, size: measured.size });
      entry = { key, text: label, size: measured.size, rect, padX: measured.padX, padY: measured.padY, shadow: measured.shadow };
      entries.set(key, entry);
      drawEntry(ctx, entry, fontFamily, themeTokens());
      drawCount++;
      texture.needsUpdate = true;
    }
    const material = new THREE.SpriteMaterial({ map: texture, color: 0xffffff, transparent: true, depthWrite: false, depthTest: true });
    installAtlasShader(material, entry.rect, size);
    const sprite = new THREE.Sprite(material);
    const worldHeight = 4 * entry.rect.h / 128;
    const worldWidth = worldHeight * entry.rect.w / Math.max(1, entry.rect.h);
    sprite.scale.set(worldWidth, worldHeight, 1);
    sprite.userData.worldLabel = true;
    sprite.userData.labelText = label;
    sprite.userData.labelAtlas = atlas;
    sprite.userData.labelRect = entry.rect;
    try { if (new URLSearchParams(location.search).get('labels') === '0') sprite.visible = false; } catch { /* location is optional in tests */ }
    return sprite;
  }

  const atlas = {
    canvas, texture, packer, ready: fontState.then((state) => {
      fontFamily = state.family;
      fontLoaded = state.loaded;
      // No labels exist during buildWorld's font wait. If a test or host calls
      // makeSprite early, repaint those entries once the requested face wins.
      if (entries.size) redrawAll();
      return { loaded: fontLoaded, family: fontFamily };
    }),
    makeSprite,
    measureText(text, requestedSize = 44) {
      return readTextMetrics(ctx, String(text ?? ''), requestedSize, fontFamily);
    },
    stats() {
      const used = packer.used();
      return { size, textureCount: 1, labels: entries.size, draws: drawCount, used, font: labelFont(32, fontFamily), fontLoaded };
    },
  };
  if (typeof window !== 'undefined' && window.addEventListener) {
    themeHandler = () => { if (entries.size) redrawAll(); };
    window.addEventListener('hp3d:theme-change', themeHandler);
  }
  return atlas;
}

