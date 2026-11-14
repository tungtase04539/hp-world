import WORLD_LABEL_CONTENT from '../content/v2/ui/world_labels.json' with { type: 'json' };
import NPC_LABEL_CONTENT from '../content/v2/ui/npc_labels.json' with { type: 'json' };
import QUEST_CONTENT from '../content/dot3q/npcs.json' with { type: 'json' };
import NPC_INDEX_CONTENT from '../content/v2/npc_index.json' with { type: 'json' };
import { contentTable, contentText, drawUiText, isUiText, uiPlain, uiFormat, uiSlice, uiJoin } from './shared/ui_text.js';

const LABELS = contentTable(WORLD_LABEL_CONTENT, 'content/v2/ui/world_labels.json');
const NPC_LABELS = contentTable(NPC_LABEL_CONTENT, 'content/v2/ui/npc_labels.json');
const QUESTS = contentTable(QUEST_CONTENT, 'content/dot3q/npcs.json');
const NPC_INDEX = contentTable(NPC_INDEX_CONTENT, 'content/v2/npc_index.json');
const authoredLabels = new Map();
function rememberLabel(table, key) {
  for (const lang of ['vi', 'en']) {
    const value = contentText(table, key, lang);
    authoredLabels.set(uiPlain(value), value);
  }
}
for (const id of Object.keys(NPC_LABELS)) rememberLabel(NPC_LABELS, id);
for (let i = 0; i < LABELS.landmarks.length; i++) rememberLabel(LABELS, ['landmarks', i]);
for (const key of ['mall', 'notice', 'ellipsis']) rememberLabel(LABELS, key);
for (let i = 0; i < NPC_INDEX.rows.length; i++) rememberLabel(NPC_INDEX, ['rows', i, 'name']);
for (let i = 0; i < QUESTS.npcs.length; i++) {
  rememberLabel(QUESTS, ['npcs', i, 'name']);
  const npc = QUESTS.npcs[i];
  if (!npc.afterHours) continue;
  const hours = (npc.hourRanges?.length ? npc.hourRanges : [npc.hours])
    .map(([from]) => `${String(from).padStart(2, '0')}:00`).join(', ');
  for (const lang of ['vi', 'en']) {
    const value = uiFormat(contentText(LABELS, 'noticeHours', lang), { hours });
    authoredLabels.set(uiPlain(value), value);
  }
}
function labelText(raw) {
  if (isUiText(raw)) return raw;
  if (raw == null || raw === '') return null; // hidden NPC pool slots have no ink
  if (typeof raw !== 'string') throw TypeError('world_label_unknown');
  const value = authoredLabels.get(raw.normalize('NFC'));
  if (!value) throw TypeError('world_label_unknown');
  return value;
}

// Shared canvas atlas for floating world labels.
// The atlas is deliberately independent from the scene builder so its packing,
// font contract, and fake-canvas behaviour can be checked without WebGL.

export const WORLD_LABEL_ATLAS_SIZE = 2048;
export const WORLD_LABEL_ATLAS_PADDING = 2;
export const WORLD_LABEL_MIN_FONT_SIZE = 22;
export const WORLD_LABEL_BASE_FONT_SIZE = 32;
export const WORLD_LABEL_FONT_FAMILY = '"Be Vietnam Pro"';

const VIETNAMESE_RANGE = 'U+0102-0103,U+0110-0111,U+0128-0129,U+0168-0169,U+01A0-01A1,U+01AF-01B0,U+0300-0301,U+0303-0304,U+0308-0309,U+0323,U+0329,U+1EA0-1EF9,U+20AB';
const LATIN_EXT_RANGE = 'U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+0304,U+0308,U+0329,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C0,U+2113,U+2C60-2C7F,U+A720-A7FF';
const LATIN_RANGE = 'U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD';
const FALLBACK_FAMILY = 'system-ui, sans-serif';

/**
 * A reusable shelf packer. Rectangles exclude their transparent outer gutter.
 * Exhaustion (including an oversized request) returns null, never throws.
 */
export class ShelfPacker {
  constructor(size = WORLD_LABEL_ATLAS_SIZE, padding = WORLD_LABEL_ATLAS_PADDING) {
    this.size = size;
    this.padding = Math.max(0, Math.ceil(padding));
    this.x = 0;
    this.y = 0;
    this.rowHeight = 0;
    this.rects = [];
    this.freeRects = [];
  }

  place(width, height, meta = undefined) {
    if (!Number.isFinite(width) || !Number.isFinite(height)) return null;
    const w = Math.max(1, Math.ceil(width)), h = Math.max(1, Math.ceil(height));
    const reuse = this.freeRects.findIndex((r) => r.w === w && r.h === h);
    if (reuse >= 0) {
      const rect = this.freeRects.splice(reuse, 1)[0];
      rect.meta = meta;
      this.rects.push(rect);
      return rect;
    }
    const outerW = w + this.padding * 2, outerH = h + this.padding * 2;
    if (outerW > this.size || outerH > this.size) return null;
    const wrap = this.x + outerW > this.size;
    const x = wrap ? 0 : this.x, y = wrap ? this.y + this.rowHeight : this.y;
    if (y + outerH > this.size) return null;
    const rect = { x: x + this.padding, y: y + this.padding, w, h };
    if (meta !== undefined) rect.meta = meta;
    this.rects.push(rect);
    this.x = x + outerW;
    this.y = y;
    this.rowHeight = Math.max(wrap ? 0 : this.rowHeight, outerH);
    return rect;
  }

  release(rect) {
    const index = this.rects.indexOf(rect);
    if (index < 0) return;
    this.rects.splice(index, 1);
    delete rect.meta;
    this.freeRects.push(rect);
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

// Three fixed 4:1 geometries keep caller scale overrides isotropic. At 2048²:
// two shelves of 4 wide cells (504x126, for the longest two-clause strings such
// as EN notice boards), then rows of (5 large + 1 small), then rows of small.
// One small cell is reserved for overflow. Every pool may borrow from the
// others; text that still does not fit uses the 22 px floor / grapheme-safe
// ellipsis policy. Wide cells exist only on atlases >= 1024 px.
function labelCells(packer) {
  const gap = packer.padding * 2;
  const smallW = Math.min(240, Math.floor((packer.size - gap) / 4) * 4);
  const small = { w: smallW, h: smallW / 4 };
  const large = { w: 352, h: 88 };
  const wideW = Math.min(504, Math.floor((packer.size - gap) / 4) * 4);
  const wide = packer.size >= 1024 ? { w: wideW, h: wideW / 4 } : null;
  if (wide) {
    const wideColumns = Math.floor(packer.size / (wide.w + gap));
    for (let y = 0; y < 2; y++) for (let x = 0; x < wideColumns; x++) packer.place(wide.w, wide.h);
  }
  const columns = Math.floor(packer.size / (large.w + gap));
  const used = wide ? 2 * (wide.h + gap) : 0;
  const rows = Math.floor((packer.size * 0.45 - used) / (large.h + gap));
  const tail = Math.floor((packer.size - columns * (large.w + gap)) / (small.w + gap));
  if (columns) for (let y = 0; y < rows; y++) {
    for (let x = 0; x < columns; x++) packer.place(large.w, large.h);
    for (let x = 0; x < tail; x++) packer.place(small.w, small.h);
  }
  while (packer.place(small.w, small.h)) { /* fill the remaining shelves */ }
  const cells = [...packer.rects];
  for (const rect of cells) packer.release(rect);
  return { small, large, wide, capacity: Math.max(0, cells.length - 1) };
}

const graphemes = typeof Intl !== 'undefined' && Intl.Segmenter
  ? new Intl.Segmenter('vi', { granularity: 'grapheme' }) : null;
function textClusters(text) {
  if (graphemes) return Array.from(graphemes.segment(text), (part) => part.segment);
  // Preserve combining accents even on older embedded browsers.
  return text.match(/\P{M}\p{M}*|\p{M}+/gu) || [];
}

function measureLabel(ctx, value, requestedSize, family, rect) {
  const text = value ? uiPlain(value) : '';
  const padX = 8, padY = 5, shadow = 2;
  const maxWidth = Math.max(1, rect.w - 2 * (padX + shadow + 1));
  let size = requestedSize;
  let metrics = readTextMetrics(ctx, text, size, family);
  while (metrics.width > maxWidth && size > WORLD_LABEL_MIN_FONT_SIZE) {
    metrics = readTextMetrics(ctx, text, --size, family);
  }
  let displayText = text;
  let displayUiText = value;
  if (metrics.width > maxWidth) {
    const clusters = textClusters(text);
    let low = 0, high = clusters.length;
    while (low < high) {
      const mid = Math.ceil((low + high) / 2);
      if (readTextMetrics(ctx, clusters.slice(0, mid).join('') + '…', size, family).width <= maxWidth) low = mid;
      else high = mid - 1;
    }
    const end = clusters.slice(0, low).join('').trimEnd().length;
    const ellipsis = contentText(LABELS, 'ellipsis');
    displayUiText = end ? uiJoin([uiSlice(value, 0, end), ellipsis]) : ellipsis;
    displayText = uiPlain(displayUiText);
    metrics = readTextMetrics(ctx, displayText, size, family);
  }
  return { size, displayText, displayUiText, padX, padY, shadow, textWidth: metrics.width,
    pillWidth: Math.min(rect.w - 2 * (shadow + 1), Math.ceil(metrics.width) + padX * 2),
    pillHeight: Math.min(rect.h - 2 * (shadow + 1), Math.ceil(metrics.height) + padY * 2) };
}

function drawEntry(ctx, entry, family, tokens) {
  const { rect, displayUiText, size, shadow, pillWidth: w, pillHeight: h } = entry;
  ctx.save();
  // Clip only the shadow to this cell. Text is measured to fit before drawing;
  // never use fillText(maxWidth), which would condense the glyphs.
  ctx.beginPath();
  ctx.rect(rect.x, rect.y, rect.w, rect.h);
  ctx.clip();
  ctx.clearRect(rect.x, rect.y, rect.w, rect.h);
  const x = rect.x + (rect.w - w) / 2;
  const y = rect.y + (rect.h - h) / 2;
  roundedRect(ctx, x, y, w, h, h / 2);
  ctx.shadowColor = tokens.shadow;
  ctx.shadowBlur = shadow;
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = 1;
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
  if (displayUiText) drawUiText(ctx, uiJoin([displayUiText]), x + w / 2, y + h / 2 + 0.5);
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
  const size = Math.max(64, Math.floor(Number(options.size) || WORLD_LABEL_ATLAS_SIZE));
  const padding = Math.min(4, Math.max(0, options.padding ?? WORLD_LABEL_ATLAS_PADDING));
  const doc = rootDocument();
  if (!doc?.createElement) throw new Error('World label atlas requires document.createElement');
  const canvas = doc.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('World label atlas requires a 2D canvas context');
  const packer = new ShelfPacker(size, padding);
  const cells = labelCells(packer);
  const entries = new Map();
  const fontState = loadLabelFont();
  let fontFamily = FALLBACK_FAMILY;
  let fontLoaded = false;
  const root = doc.documentElement;
  const themeTarget = typeof window !== 'undefined' ? window : null;
  let atlasDisposed = false, textScaleChanges = 0;
  let k = readTextScale();
  let textScaleObserver = null;
  let drawCount = 0, updates = 0, liveSprites = 0, overflowSprites = 0;
  let dirty = false, warnedFull = false;
  let tokens = themeTokens();

  function readTextScale() {
    if (!root || typeof getComputedStyle !== 'function') return 1;
    try {
      const value = Number(getComputedStyle(root).getPropertyValue('--pc-size-text-scale'));
      return Number.isFinite(value) ? Math.max(1, Math.min(1.5, value)) : 1;
    } catch { return 1; }
  }

  function updateTextScale() {
    if (atlasDisposed) return;
    const next = readTextScale();
    if (next === k) return;
    k = next;
    textScaleChanges++;
  }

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
  // Old callsites dispose their map before their material. Only materials own
  // label references; disposing the shared map must not invalidate other labels.
  texture.userData = texture.userData || {};
  texture.userData.hpSharedWorldLabelAtlas = true;
  texture.dispose = () => {};

  function markDirty() {
    if (atlasDisposed || dirty) return;
    dirty = true;
    queueMicrotask(() => {
      if (atlasDisposed) return;
      dirty = false;
      texture.needsUpdate = true;
      updates++;
    });
  }
  function paint(entry) {
    drawEntry(ctx, entry, fontFamily, tokens);
    drawCount++;
    markDirty();
  }
  const fallbackRect = packer.place(cells.small.w, cells.small.h);
  const fallbackValue = contentText(LABELS, 'ellipsis');
  const fallback = { text: uiPlain(fallbackValue), value: fallbackValue, rect: fallbackRect, refs: 0,
    ...measureLabel(ctx, fallbackValue, Math.min(22, Math.max(8, cells.small.h - 16)), fontFamily, fallbackRect) };
  paint(fallback);

  function redrawAll() {
    if (atlasDisposed) return;
    tokens = themeTokens();
    for (const entry of [fallback, ...entries.values()]) {
      Object.assign(entry, measureLabel(ctx, entry.value, entry.requestedSize || entry.size, fontFamily, entry.rect));
      paint(entry);
    }
  }

  function makeSprite(text, opts = {}) {
    const value = labelText(text);
    const label = value ? uiPlain(value) : '';
    // The old 44px / 36px / 31px requests are design sizes, not atlas geometry.
    // Measure again here (also covers cityx's Segoe UI estimate).
    const requestedSize = Math.max(WORLD_LABEL_MIN_FONT_SIZE, Math.min(WORLD_LABEL_BASE_FONT_SIZE,
      Math.round((Number(opts.size) || 44) * WORLD_LABEL_BASE_FONT_SIZE / 44)));
    const key = `${label}\u0000${requestedSize}`;
    let entry = entries.get(key);
    if (!entry) {
      const textWidth = readTextMetrics(ctx, label, WORLD_LABEL_MIN_FONT_SIZE, fontFamily).width;
      const fits = (cell) => textWidth <= cell.w - 22;
      const order = fits(cells.small) ? [cells.small, cells.large, cells.wide]
        : fits(cells.large) ? [cells.large, cells.wide, cells.small] : [cells.wide, cells.large, cells.small];
      let rect = null;
      for (const cell of order) { if (cell && (rect = packer.place(cell.w, cell.h))) break; }
      if (rect) {
        entry = { key, text: label, value, requestedSize, rect, refs: 0,
          ...measureLabel(ctx, value, requestedSize, fontFamily, rect) };
        entries.set(key, entry);
        paint(entry);
      } else {
        entry = fallback;
        overflowSprites++;
        if (!warnedFull) {
          warnedFull = true;
          try { console.warn('[world-labels] Atlas full; using shared overflow label', { capacity: cells.capacity }); } catch { /* diagnostic only */ }
        }
      }
    }
    entry.refs++;
    liveSprites++;
    const material = new THREE.SpriteMaterial({ map: texture, color: 0xffffff, transparent: true, depthWrite: false, depthTest: true });
    installAtlasShader(material, entry.rect, size);
    const sprite = new THREE.Sprite(material);
    // NPCs/boards override this with 11 x 2.75: both scales preserve 4:1.
    sprite.scale.set(16, 4, 1);
    if (typeof sprite.updateMatrix === 'function') {
      const updateMatrix = sprite.updateMatrix;
      // Dynamic consumers keep their own scale; only matrix composition sees k.
      // Frozen sprites with matrixAutoUpdate=false are outside this contract.
      sprite.updateMatrix = function () {
        const scale = sprite.scale, x = scale.x, y = scale.y;
        scale.x = x * k;
        scale.y = y * k;
        try { return updateMatrix.call(sprite); }
        finally { scale.x = x; scale.y = y; }
      };
    }
    sprite.userData.worldLabel = true;
    sprite.userData.labelText = label;
    sprite.userData.labelAtlas = atlas;
    sprite.userData.labelRect = entry.rect;
    sprite.userData.labelEntry = entry;
    sprite.userData.labelOverflow = entry === fallback;
    let disposed = false;
    const disposeMaterial = material.dispose?.bind(material);
    material.dispose = () => {
      if (disposed) return;
      disposed = true;
      liveSprites--;
      entry.refs--;
      if (entry === fallback) overflowSprites--;
      else if (entry.refs === 0) {
        entries.delete(entry.key);
        packer.release(entry.rect);
      }
      disposeMaterial?.();
    };
    sprite.dispose = () => material.dispose();
    try { if (new URLSearchParams(location.search).get('labels') === '0') sprite.visible = false; } catch { /* location is optional in tests */ }
    return sprite;
  }

  const atlas = {
    canvas, texture, packer, ready: fontState.then((state) => {
      if (!atlasDisposed) {
        fontFamily = state.family;
        fontLoaded = state.loaded;
        updateTextScale();
        // Also supports hosts creating labels before the font becomes ready.
        redrawAll();
      }
      return { loaded: fontLoaded, family: fontFamily };
    }),
    makeSprite,
    dispose() {
      if (atlasDisposed) return;
      atlasDisposed = true;
      textScaleObserver?.disconnect();
      themeTarget?.removeEventListener?.('hp3d:theme-change', redrawAll);
    },
    measureText(text, requestedSize = 44) {
      return readTextMetrics(ctx, String(text ?? ''), requestedSize, fontFamily);
    },
    stats() {
      return { size, textureCount: 1, capacity: cells.capacity, cells: { small: cells.small, large: cells.large, wide: cells.wide },
        labels: entries.size, liveSprites, overflowSprites, draws: drawCount, updates, textScale: k, textScaleChanges,
        used: { ...packer.used(), count: entries.size, reserved: 1 },
        font: labelFont(32, fontFamily), fontLoaded };
    },
  };
  if (root && typeof MutationObserver === 'function') {
    textScaleObserver = new MutationObserver(updateTextScale);
    textScaleObserver.observe(root, { attributes: true, attributeFilter: ['style', 'data-pc-text'] });
  }
  themeTarget?.addEventListener?.('hp3d:theme-change', redrawAll);
  return atlas;
}
