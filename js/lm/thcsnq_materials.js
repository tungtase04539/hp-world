// Original canvas artwork. PHOTOREF N174 supplies form, never image pixels.
// SPEC_THCSNQ2 owner fact permits this school's round logo (not the THPT sleeve).
import SIGNS from '../../content/lm/thcsnq_signs.json' with { type: 'json' };
import { contentTable, contentText, drawUiText, uiPlain } from '../shared/ui_text.js';

const COPY = contentTable(SIGNS, 'content/lm/thcsnq_signs.json');
const cached = new Map();
// The shared worker loads fonts for Opera; school-only activation must also
// paint with the already-vendored Vietnamese face before its cache snapshot.
async function prepareSchoolFont() {
  const set = globalThis.document?.fonts || globalThis.fonts;
  if (typeof FontFace !== 'function' || !set) return; // Node geometry checker.
  const sourceURL = import.meta.url.startsWith('blob:') ? globalThis.location.href : import.meta.url;
  const cssURL = new URL('../../css/ui3/fonts.css', sourceURL);
  const response = await fetch(cssURL); if (!response.ok) throw Error('thcsnq font declarations unavailable');
  const css = await response.text();
  const faces = [...css.matchAll(/@font-face\s*\{([^}]+)\}/g)].map(m => m[1])
    .filter(block => /font-family:\s*['"]?Be Vietnam Pro['"]?/.test(block) && /font-weight:\s*700\s*(;|$)/.test(block));
  if (faces.length !== 3) throw Error('thcsnq requires three existing Vietnamese font subsets');
  await Promise.all(faces.map(async block => {
    const relative = /src:\s*url\(\s*['"]?([^'"\s)]+)/.exec(block)[1]; // HOTFIX-F1: minified CSS drops the quotes
    const unicodeRange = /unicode-range:\s*([^;]+)/.exec(block)[1].trim(); // HOTFIX-F1: and the last semicolon
    const face = await new FontFace('Be Vietnam Pro', `url("${new URL(relative, cssURL).href}")`, { style: 'normal', weight: '700', unicodeRange }).load();
    set.add(face);
  }));
}
await prepareSchoolFont().catch(error => console.warn('thcsnq font fallback', error)); // HOTFIX-F1: a font must never stop the city from loading
export const PALETTE = Object.freeze({ ochre: 0xe6bd64, cream: 0xf4ead2, trim: 0xfff6e3,
  stone: 0x19232b, tile: 0x193a67, steel: 0xd2d6d2, canopy: 0x148cc9 });
export const RECTS = Object.freeze({ g1: [0, 0, 1024, 96], g2: [0, 104, 1024, 60],
  bay: [0, 176, 256, 80], shutter: [280, 176, 128, 80], tile: [432, 176, 128, 80] });

function canvas(w, h) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h; return cv;
}
function fittedText(g, text, x, top, width, height, size, expand = 1) {
  g.textAlign = 'center'; g.textBaseline = 'alphabetic';
  g.font = `700 ${size}px "Be Vietnam Pro", Arial, sans-serif`;
  const measured = g.measureText(uiPlain(text));
  size *= Math.min(1, width / Math.max(1, measured.width * expand), height / Math.max(1, (measured.actualBoundingBoxAscent || size) + (measured.actualBoundingBoxDescent || size * .2)));
  g.font = `700 ${size}px "Be Vietnam Pro", Arial, sans-serif`;
  const m = g.measureText(uiPlain(text));
  const ascent = m.actualBoundingBoxAscent || size * .85, descent = m.actualBoundingBoxDescent || size * .22;
  const y = top + (height - ascent - descent) / 2 + ascent;
  g.save(); g.translate(x, 0); g.scale(expand, 1); g.translate(-x, 0);
  drawUiText(g, text, x, y, width / expand); g.restore();
}

export function schoolMaterials(k) {
  const high = k.hi, key = high ? 3 : 1;
  let result = cached.get(key);
  if (!result) {
    const T = k.THREE, qx = high ? 1 : .5, qy = high ? 2 : 1;
    const cv = canvas(1024 * qx, 256 * qy), g = cv.getContext('2d', { willReadFrequently: true });
    g.scale(qx, qy); g.fillStyle = '#e6bd64'; g.fillRect(0, 0, 1024, 256);
    g.fillStyle = '#e9e4d4'; g.fillRect(...RECTS.g1);
    g.fillStyle = '#174a85';
    fittedText(g, contentText(COPY, 'upper'), 544, 5, 500, 25, 25);
    g.fillStyle = '#7b1626';
    fittedText(g, contentText(COPY, 'name'), 544, 32, 500, 58, 52, 1.3);
    // Original simplification of N174's round NQ/book-and-flame seal. The
    // monogram is path artwork, without the source's unreadable fine copy.
    g.save(); g.translate(89, 49); g.scale((1024 / 96) / (7.6 / .92), 1); g.fillStyle = '#2874b6'; g.strokeStyle = '#2364a2';
    g.lineWidth = 4; g.beginPath(); g.arc(0, 0, 36, 0, Math.PI * 2); g.fill(); g.stroke();
    g.lineWidth = 2; g.strokeStyle = '#e9f1d7'; g.beginPath(); g.arc(0, 0, 30, 0, Math.PI * 2); g.stroke();
    g.strokeStyle = '#edf5e5'; g.lineWidth = 4;
    g.beginPath(); g.moveTo(-22, 13); g.lineTo(-22, -9); g.lineTo(-4, 13); g.lineTo(-4, -9); g.stroke();
    g.beginPath(); g.moveTo(23, 2); g.bezierCurveTo(23, -14, 3, -14, 3, 2);
    g.bezierCurveTo(3, 18, 23, 18, 23, 2); g.moveTo(15, 8); g.lineTo(27, 19); g.stroke();
    g.lineWidth = 2; g.beginPath(); g.moveTo(-24, 20); g.quadraticCurveTo(-10, 16, 0, 22); g.quadraticCurveTo(11, 17, 24, 22); g.stroke();
    g.fillStyle = '#c83535'; g.beginPath(); g.moveTo(-7, -15); g.quadraticCurveTo(10, -25, 4, -31);
    g.quadraticCurveTo(22, -22, 2, -12); g.closePath(); g.fill(); g.restore();
    g.fillStyle = '#f4ead2'; g.fillRect(...RECTS.g2); g.fillStyle = '#851b2c';
    fittedText(g, contentText(COPY, 'full'), 512, 108, 560, 51, 28);
    // One repeated classroom bay: dark shutters, white reveals and balcony rails.
    g.fillStyle = '#e6bd64'; g.fillRect(...RECTS.bay);
    g.fillStyle = '#fff6e3'; g.fillRect(43, 188, 170, 49);
    g.fillStyle = '#304847'; g.fillRect(49, 191, 158, 43);
    g.fillStyle = '#658477'; g.fillRect(53, 194, 149, 7);
    g.fillStyle = '#fff6e3'; g.fillRect(124, 190, 5, 45); g.fillRect(48, 211, 160, 3);
    g.fillRect(0, 176, 256, 4); g.fillRect(0, 242, 256, 4); g.fillRect(0, 253, 256, 3);
    for (let x = 8; x < 256; x += 15) { g.fillRect(x, 244, 5, 10); }
    g.fillStyle = '#d5ceab'; g.fillRect(...RECTS.shutter);
    for (let y = 179; y < 256; y += 4) { g.fillStyle = y % 8 ? '#9e9c87' : '#e7e3ce'; g.fillRect(282, y, 124, 1); }
    g.fillStyle = '#193a67'; g.fillRect(...RECTS.tile);
    for (let y = 177; y < 256; y += 7) for (let x = 433; x < 560; x += 13) {
      g.strokeStyle = '#557599'; g.lineWidth = 1; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 9, y); g.lineTo(x + 12, y + 4); g.stroke();
    }
    const map = new T.CanvasTexture(cv); map.colorSpace = T.SRGBColorSpace; map.anisotropy = high ? 8 : 4;
    // daynight overwrites intensity with night * .95. Limit the serializable
    // emissive colour itself so the white string courses cannot bloom at 21:00.
    const atlas = new T.MeshLambertMaterial({ map, vertexColors: true, emissive: 0x404040, emissiveMap: map, emissiveIntensity: 0 });
    atlas.name = 'thcsnq_atlas';
    const steelCanvas = canvas(high ? 128 : 64, high ? 256 : 128), s = steelCanvas.getContext('2d', { willReadFrequently: true });
    s.scale(steelCanvas.width / 64, steelCanvas.height / 256); s.clearRect(0, 0, 64, 256);
    const grad = s.createLinearGradient(21, 0, 40, 0); grad.addColorStop(0, '#6e7e83'); grad.addColorStop(.45, '#f1e9ca'); grad.addColorStop(1, '#8e9e9e');
    s.fillStyle = grad; s.fillRect(26, 20, 12, 236);
    s.beginPath(); s.moveTo(32, 0); s.lineTo(43, 20); s.lineTo(21, 20); s.closePath(); s.fill();
    for (const y of [25, 158, 170, 182, 245]) s.fillRect(0, y, 64, 4);
    const steelMap = new T.CanvasTexture(steelCanvas); steelMap.colorSpace = T.SRGBColorSpace; steelMap.wrapS = T.RepeatWrapping;
    const steel = new T.MeshStandardMaterial({ map: steelMap, vertexColors: true, metalness: .7, roughness: .27, alphaTest: .4, side: T.DoubleSide });
    steel.name = 'thcsnq_steel';
    const flat = new T.MeshLambertMaterial({ vertexColors: true }); flat.name = 'thcsnq_masonry';
    const stone = new T.MeshStandardMaterial({ vertexColors: true, roughness: .22, metalness: .18 }); stone.name = 'thcsnq_polished_stone';
    const canopy = new T.MeshStandardMaterial({ color: PALETTE.canopy, roughness: .3, metalness: .05,
      transparent: true, opacity: .58, side: T.DoubleSide, depthWrite: false, forceSinglePass: true,
      emissive: 0x126099, emissiveIntensity: .3 }); canopy.name = 'thcsnq_blue_canopy';
    result = { flat, atlas, steel, stone, canopy }; cached.set(key, result);
  }
  // Standard emissive properties survive worker and IndexedDB; register each world.
  if (k.world.facadeMats && !k.world.facadeMats.includes(result.atlas)) k.world.facadeMats.push(result.atlas);
  return result;
}

export function atlasQuad(B, materials, rect, points) {
  const [x, y, w, h] = RECTS[rect], u0 = (x + .5) / 1024, u1 = (x + w - .5) / 1024;
  const v0 = 1 - (y + h - .5) / 256, v1 = 1 - (y + .5) / 256;
  // The boards sit in the eaves' shade. A static albedo lift keeps their pale
  // ground legible there; it does not raise the classroom atlas or night fill.
  const color = rect === 'g1' || rect === 'g2' ? [3.5, 3.5, 3.5] : 0xffffff;
  B.use('thcsnq_atlas', materials.atlas).color(color).quad(...points, [[u0, v0], [u1, v0], [u1, v1], [u0, v1]]);
}
