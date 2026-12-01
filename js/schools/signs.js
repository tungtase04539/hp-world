import * as THREE from 'three';
import { isBrand, brandWatchHit } from '../brands.js';
import { TIER } from '../device.js';
import { contentText, drawUiText, uiPlain, uiSlice } from '../shared/ui_text.js';
import { reloadFontFaces, retryFontLoad } from '../shared/font_guard.js';

export const SIGN_SLOTS = 8;
const FONT = '700 64px "Be Vietnam Pro"';
const fontAt = px => `700 ${px}px "Be Vietnam Pro"`;
// FONT2 19/11: until the real face arrives, signs use the browser's sans-serif (canvas text, not SVG text).
export const SIGN_FALLBACK_STACK = 'system-ui, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif';
const fallbackAt = px => `700 ${px}px ${SIGN_FALLBACK_STACK}`;
const atlasStates = new WeakMap();
const finite = value => typeof value === 'number' && Number.isFinite(value);

export function signProfile(tier) {
  if (!Number.isInteger(tier) || tier < 0 || tier > 3) throw new TypeError('Invalid sign tier');
  const page = tier >= 2 ? 1024 : 512;
  return { page, slotW: page, slotH: page / SIGN_SLOTS, texMiB: page * page * 4 / 2 ** 20 };
}

export function validateSchoolSign(id, names, { brandCheck = text => isBrand(text) || brandWatchHit(text) } = {}) {
  return checkSchoolName(id, names, brandCheck);
}

function checkSchoolName(id, names, brandCheck = text => isBrand(text) || brandWatchHit(text)) {
  if (!names || !Object.hasOwn(names, id)) throw new TypeError('Unknown school sign ID');
  const text = names[id]?.vi;
  if (typeof text !== 'string' || !text.trim() || text !== text.normalize('NFC') || [...text].length > 80 || !/^[\p{L}\p{M}\p{Nd} .,'()/\-]+$/u.test(text)) {
    throw new TypeError('Invalid school sign name');
  }
  if (brandCheck(text)) throw new TypeError('School sign name rejected');
  return text;
}

export function layoutSignText(text, { width, height, measure } = {}) {
  if (typeof text !== 'string' || !text.trim() || !finite(width) || width <= 0 || !finite(height) || height <= 0 || typeof measure !== 'function') {
    throw new TypeError('Invalid sign layout input');
  }
  const innerW = width * .88, marginY = height * .12, innerH = height - 2 * marginY;
  const measured = (words, px) => {
    const value = measure(words, px);
    if (!finite(value) || value < 0) throw new TypeError('Invalid sign text measurement');
    return value;
  };
  const result = (words, px, scaleX) => ({
    lines: words.map((line, i) => ({ text: line, x: width / 2, y: marginY + innerH * (i + .5) / words.length, px, scaleX })),
    px, scaleX,
  });
  if (measured(text, height * .62) <= innerW) return result([text], height * .62, 1);
  const splits = [];
  for (let i = 1; i < text.length - 1; i++) {
    if (text[i] === ' ' && text.slice(0, i).trim() && text.slice(i + 1).trim()) splits.push([text.slice(0, i), text.slice(i + 1)]);
  }
  if (!splits.length) throw new RangeError('School sign cannot fit on two lines');
  const minPx = height * .24;
  for (let px = height * .4; ; px = Math.max(minPx, px * .95)) {
    let best, widest = Infinity;
    for (const words of splits) {
      const span = Math.max(...words.map(line => measured(line, px)));
      if (span < widest) { best = words; widest = span; }
    }
    if (widest <= innerW) return result(best, px, 1);
    if (px === minPx) {
      const scaleX = innerW / widest;
      if (scaleX >= .72) return result(best, px, scaleX);
      throw new RangeError('School sign exceeds minimum text size');
    }
  }
}

function coversVietnamese(unicodeRange) {
  const ranges = String(unicodeRange).split(',').flatMap(token => {
    const match = /^U\+([\dA-F?]{1,6})(?:-([\dA-F]{1,6}))?$/i.exec(token.trim());
    if (!match || (match[2] && match[1].includes('?'))) return [];
    return [[parseInt(match[1].replaceAll('?', '0'), 16), parseInt(match[2] || match[1].replaceAll('?', 'F'), 16)]];
  }).sort((a, b) => a[0] - b[0]);
  let next = 0x1EA0;
  for (const [start, end] of ranges) {
    if (start > next) break;
    if (end >= next) next = end + 1;
    if (next > 0x1EF9) return true;
  }
  return false;
}

export async function schoolSignFontReady(fontSet = globalThis.document?.fonts) {
  if (!fontSet || typeof fontSet.load !== 'function' || typeof fontSet[Symbol.iterator] !== 'function') throw new TypeError('School sign font set is required');
  const probe = String.fromCodePoint(0x1EC6, 0x1EE8, 0x1ED8, 0x0110);
  await fontSet.load(FONT, probe);
  // The probe selects the accent subset; the default space also loads the base letters.
  await fontSet.load(FONT);
  return loadedSchoolSignFace(fontSet);
}

function loadedSchoolSignFace(fontSet) {
  for (const face of fontSet) {
    if (String(face.family).replaceAll(/["']/g, '').trim().toLowerCase() === 'be vietnam pro' && String(face.weight).trim() === '700' && face.status === 'loaded' && coversVietnamese(face.unicodeRange)) return face;
  }
  throw new Error('Loaded school sign font face with full accent range is required');
}

function signColor(value, fallback) {
  if (value === undefined) return fallback;
  if (Number.isInteger(value) && value >= 0 && value <= 0xffffff) return '#' + value.toString(16).padStart(6, '0');
  if (typeof value === 'string' && /^#[\da-f]{6}$/i.test(value)) return value.toLowerCase();
  throw new TypeError('Invalid school sign palette color');
}

export function createSchoolSignAtlas({ tier = TIER, names, slotCount = SIGN_SLOTS, createCanvas = () => document.createElement('canvas'), createTexture = canvas => new THREE.CanvasTexture(canvas), fontSet = globalThis.document?.fonts, brandCheck,
  reloadFonts = set => reloadFontFaces({ family: 'Be Vietnam Pro', weight: 700, set }), retry = {} } = {}) {
  const profile = signProfile(tier), { page, slotW, slotH } = profile;
  if (!Number.isInteger(slotCount) || slotCount < 1 || slotCount > SIGN_SLOTS) throw new TypeError('Invalid school sign slot count');
  const pageHeight = slotH * slotCount, texMiB = slotW * pageHeight * 4 / 2 ** 20;
  const canvas = createCanvas(page, pageHeight);
  canvas.width = page; canvas.height = pageHeight;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('School sign canvas context is required');
  const texture = createTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.generateMipmaps = false;
  texture.minFilter = THREE.LinearFilter; texture.magFilter = THREE.LinearFilter;
  texture.flipY = true;
  const entries = new Map(), slots = Array(slotCount).fill(null), pending = new Set(), subscribers = new Set();
  let disposed = false, ready = false, fallback = false, tick = 0, serial = 0, evictions = 0, overflow = 0;
  // FONT2 19/11: a font failure must degrade, never throw into the frame loop (NQVERIFY4 H1).
  // Warn once, paint with the fallback stack, retry in the background, then repaint every entry once.
  // The first load keeps its original timing; only a failure starts the background retry.
  let fontRetry = null;
  schoolSignFontReady(fontSet).then(() => { if (!disposed) ready = true; }, failed => {
    if (disposed) return;
    fontRetry = retryFontLoad({ ...retry, tag: 'school signs', failed,
      attempt: () => schoolSignFontReady(fontSet).catch(error => {
        if (typeof reloadFonts !== 'function') throw error;
        // FontFaceSet.load() keeps rejecting a CSS face that already failed: verify the reloaded faces directly.
        return Promise.resolve().then(() => reloadFonts(fontSet)).then(() => loadedSchoolSignFace(fontSet));
      }),
      onFail: () => { fallback = true; notify(); },
      onReady: () => {
        if (disposed) return;
        ready = true; fallback = false;
        for (const entry of entries.values()) if (entry.fallback || entry.painted) { entry.fallback = false; markPending(entry); }
      } });
  });
  const notify = () => { for (const subscriber of subscribers) subscriber(); };
  const markPending = entry => { entry.painted = false; pending.add(entry); notify(); };
  const dropSlot = entry => {
    entries.delete(entry.id); pending.delete(entry); slots[entry.slot] = null;
    entry.painted = false; notify();
  };
  function uvRect(slot) {
    if (!Number.isInteger(slot) || slot < 0 || slot >= slotCount) throw new RangeError('Invalid school sign slot');
    const insetX = .5 / slotW, insetY = .5 / pageHeight;
    return [insetX, 1 - (slot + 1) / slotCount + insetY, 1 - insetX, 1 - slot / slotCount - insetY];
  }
  function acquire(id, pal = {}) {
    if (disposed) throw new Error('School sign atlas is disposed');
    checkSchoolName(id, names, brandCheck);
    const text = contentText(names, id, 'vi');
    const colors = { bg: signColor(pal.bg, '#28457d'), fg: signColor(pal.fg, '#fff0cf') };
    let entry = entries.get(id);
    if (entry) {
      entry.refs++; entry.used = ++tick;
      if (uiPlain(entry.text) !== uiPlain(text) || (arguments.length > 1 && (entry.pal.bg !== colors.bg || entry.pal.fg !== colors.fg))) {
        entry.text = text;
        if (arguments.length > 1) entry.pal = colors;
        markPending(entry);
      }
    } else {
      let slot = slots.indexOf(null);
      if (slot === -1) {
        let victim;
        for (const candidate of entries.values()) {
          if (!candidate.refs && (!victim || candidate.used < victim.used || (candidate.used === victim.used && candidate.serial < victim.serial))) victim = candidate;
        }
        if (!victim) { overflow++; return null; }
        slot = victim.slot; dropSlot(victim); evictions++;
      }
      entry = { id, text, slot, pal: colors, refs: 1, used: ++tick, serial: ++serial, painted: false };
      slots[slot] = entry; entries.set(id, entry); pending.add(entry);
    }
    return { slot: entry.slot, uv: uvRect(entry.slot) };
  }
  function release(id) {
    const entry = entries.get(id);
    if (!entry || entry.refs === 0) return false;
    entry.refs--; return true;
  }
  function touch(id) {
    const entry = entries.get(id);
    if (!entry) return false;
    entry.used = ++tick; return true;
  }
  function paint(entry, face = fontAt) {
    const layout = layoutSignText(uiPlain(entry.text), { width: slotW, height: slotH, measure: (text, px) => { ctx.font = face(px); return ctx.measureText(text).width; } });
    let offset = 0;
    const lines = layout.lines.map(line => {
      const start = offset, end = start + line.text.length;
      // The pure layout splits at one space, preserving any adjacent spaces.
      offset += line.text.length + 1;
      return { ...line, start, end };
    });
    const gap = layout.lines.length > 1 ? slotH * .02 : 0;
    let px = layout.px, metrics, inkHeight, scaleX;
    // Accent ink can exceed one em. Fit the actual ink inside the vertical margins.
    for (;;) {
      ctx.font = face(px);
      metrics = lines.map(line => {
        const measured = ctx.measureText(line.text);
        const ascent = finite(measured.actualBoundingBoxAscent) ? measured.actualBoundingBoxAscent : px * .8;
        const descent = finite(measured.actualBoundingBoxDescent) ? measured.actualBoundingBoxDescent : px * .2;
        if (ascent + descent < 0) throw new TypeError('Invalid school sign ink measurement');
        return { ascent, descent, width: measured.width };
      });
      inkHeight = metrics.reduce((sum, metric) => sum + metric.ascent + metric.descent, gap * (metrics.length - 1));
      if (inkHeight <= slotH * .76) break;
      if (px === slotH * .24) throw new RangeError('School sign accent ink exceeds vertical margins');
      px = Math.max(slotH * .24, px * .95);
    }
    scaleX = Math.min(1, slotW * .88 / Math.max(...metrics.map(metric => metric.width)));
    if (scaleX < .72) throw new RangeError('School sign ink exceeds horizontal margins');
    const y = entry.slot * slotH;
    ctx.clearRect(0, y, slotW, slotH);
    ctx.fillStyle = entry.pal.bg; ctx.fillRect(0, y, slotW, slotH);
    ctx.fillStyle = entry.pal.fg;
    ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
    let top = (slotH - inkHeight) / 2;
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i], metric = metrics[i];
      ctx.font = face(px);
      ctx.save();
      ctx.scale(scaleX, 1);
      drawUiText(ctx, uiSlice(entry.text, line.start, line.end), line.x / scaleX, y + top + metric.ascent);
      ctx.restore();
      top += metric.ascent + metric.descent + gap;
    }
    entry.painted = true; pending.delete(entry);
  }
  function paintPending(budgetMs = 4, clock = () => performance.now()) {
    if (disposed) return 0;
    if (!finite(budgetMs) || budgetMs < 0 || typeof clock !== 'function') throw new TypeError('Invalid school sign paint budget');
    if (!(ready || fallback) || !pending.size || budgetMs === 0) return 0;
    const start = clock();
    let painted = 0;
    try {
      for (const entry of pending) {
        if (clock() - start >= budgetMs) break;
        if (ready) { paint(entry); painted++; continue; }
        // Fallback metrics may miss the real face's fit limits: leave that slot blank until the face arrives.
        entry.fallback = true;
        try { paint(entry, fallbackAt); } catch {
          const y = entry.slot * slotH;
          ctx.clearRect(0, y, slotW, slotH); ctx.fillStyle = entry.pal.bg; ctx.fillRect(0, y, slotW, slotH);
          entry.painted = false; pending.delete(entry);
        }
        painted++;
      }
    } finally {
      if (painted) { texture.needsUpdate = true; notify(); }
    }
    return painted;
  }
  function stats() {
    return { resident: entries.size, pinned: [...entries.values()].filter(entry => entry.refs > 0).length, painted: entries.size - pending.size, pending: pending.size, evictions, overflow, texMiB };
  }
  function dispose() {
    if (disposed) return;
    disposed = true; fontRetry?.stop(); entries.clear(); pending.clear(); slots.fill(null);
    notify(); subscribers.clear();
    texture.dispose(); canvas.width = 0; canvas.height = 0;
  }
  const fontState = () => ({ ready, fallback, failures: fontRetry?.failures ?? 0 });
  const atlas = { acquire, release, touch, paintPending, stats, fontState, texture, uvRect, dispose };
  atlasStates.set(atlas, { slots, subscribers, isDisposed: () => disposed });
  return atlas;
}

export function createSchoolSignMesh(atlas, { maxInstances = SIGN_SLOTS } = {}) {
  const state = atlasStates.get(atlas);
  if (!state || state.isDisposed()) throw new TypeError('A live school sign atlas is required');
  if (!Number.isInteger(maxInstances) || maxInstances < 1) throw new TypeError('Invalid school sign instance capacity');
  const geometry = new THREE.PlaneGeometry(1, 1);
  // The gate lintel/pier caps reach .4 m toward the street at the same height.
  geometry.translate(0, 0, .45);
  const uvSlot = new THREE.InstancedBufferAttribute(new Float32Array(maxInstances).fill(-1), 1);
  uvSlot.setUsage(THREE.DynamicDrawUsage); geometry.setAttribute('uvSlot', uvSlot);
  const material = new THREE.MeshLambertMaterial({ map: atlas.texture,
    emissive: 0xffffff, emissiveMap: atlas.texture, emissiveIntensity: .2 });
  const slotCount = state.slots.length;
  const rects = Array.from({ length: slotCount }, (_, slot) => new THREE.Vector4(...atlas.uvRect(slot)));
  material.onBeforeCompile = shader => {
    shader.uniforms.schoolSignRects = { value: rects };
    shader.vertexShader = `attribute float uvSlot;\nuniform vec4 schoolSignRects[${slotCount}];\n` + shader.vertexShader.replace('#include <uv_vertex>', `#include <uv_vertex>
#ifdef USE_MAP
  vec4 schoolSignRect = schoolSignRects[int(clamp(uvSlot, 0.0, ${slotCount - 1}.0))];
  vMapUv = mix(schoolSignRect.xy, schoolSignRect.zw, vMapUv);
#ifdef USE_EMISSIVEMAP
  vEmissiveMapUv = mix(schoolSignRect.xy, schoolSignRect.zw, vEmissiveMapUv);
#endif
#endif`);
  };
  material.customProgramCacheKey = () => 'school-signs-v2' + (slotCount === SIGN_SLOTS ? '' : '-' + slotCount);
  const mesh = new THREE.InstancedMesh(geometry, material, maxInstances);
  mesh.name = 'lmp_school_signs'; mesh.frustumCulled = false;
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  const poses = Array(maxInstances).fill(null), transform = new THREE.Object3D();
  let disposed = false;
  function update(i) {
    const pose = poses[i], entry = pose && state.slots[pose.slot];
    const visible = !state.isDisposed() && entry && entry.serial === pose.serial && entry.painted;
    transform.position.set(pose?.x ?? 0, pose?.y ?? 0, pose?.z ?? 0);
    transform.rotation.set(0, pose?.yaw ?? 0, 0);
    transform.scale.set(visible ? pose.w : 0, visible ? pose.h : 0, visible ? 1 : 0);
    transform.updateMatrix(); mesh.setMatrixAt(i, transform.matrix);
  }
  for (let i = 0; i < maxInstances; i++) update(i);
  mesh.count = 0;
  const refresh = () => { for (let i = 0; i < mesh.count; i++) update(i); mesh.instanceMatrix.needsUpdate = true; };
  state.subscribers.add(refresh);
  mesh.set = (i, { x = 0, y = 0, z = 0, yaw = 0, w = 1, h = 1, slot = -1 } = {}) => {
    if (disposed) throw new Error('School sign mesh is disposed');
    if (!Number.isInteger(i) || i < 0 || i >= maxInstances) throw new RangeError('Invalid school sign instance');
    if (!Number.isInteger(slot) || slot < -1 || slot >= slotCount) throw new RangeError('Invalid school sign slot');
    if (![x, y, z, yaw, w, h].every(finite) || w < 0 || h < 0) throw new TypeError('Invalid school sign pose');
    poses[i] = { x, y, z, yaw, w, h, slot, serial: state.slots[slot]?.serial };
    uvSlot.setX(i, slot); uvSlot.needsUpdate = true;
    update(i); mesh.count = Math.max(mesh.count, i + 1); mesh.instanceMatrix.needsUpdate = true;
    return mesh;
  };
  const disposeMesh = mesh.dispose.bind(mesh);
  mesh.dispose = () => {
    if (disposed) return;
    disposed = true; state.subscribers.delete(refresh);
    geometry.dispose(); material.dispose(); disposeMesh();
  };
  return mesh;
}
