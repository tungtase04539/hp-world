import YARD_SOURCE from '../../../content/nq/yard.json' with { type: 'json' };
import { contentTable, contentText, uiWrap, uiPlain, drawUiText } from '../../shared/ui_text.js';
// NQTRIBUTE1: shared, disposable canvas/quad owner for both campuses.
import * as THREE from 'three';
import { fontSafe } from '../../shared/font_guard.js';
import { NQ_TRIBUTE_GEOMETRY, NQ_TRIBUTE_FONTS, tributeTexts, tributeCellUV, drawStageBackdrop, paintTributeAtlas } from './tribute_faces.js';
let nightClock, nightClockLoad;

export const YARD = contentTable(YARD_SOURCE, 'content/nq/yard.json');
export const YARD_SLOTS = Object.freeze(['photo_title', 'stage_title', 'flower_title', 'board_title']);
export const ATLAS_SIZE = Object.freeze({ width: 2048, height: 512, columns: 2, rows: 2 });
// NQTRIBUTE1: the permanent photo card stays first for the off-season draw range.
export const YARD_CELLS = Object.freeze(YARD_SLOTS.map((key, i) => Object.freeze({
  x: i % 2 * 1024, y: Math.floor(i / 2) * 256, width: 1024, height: 256
})));

// The caller passes a registered table by reference. Raw strings fail at contentText.
export function paintYardAtlas(ctx, table = YARD, lang = 'vi') {
  const texts = YARD_SLOTS.map(key => contentText(table, key, lang));
  ctx.clearRect(0, 0, ATLAS_SIZE.width, ATLAS_SIZE.height);
  for (let i = 0; i < texts.length; i++) {
    const { x, y, width, height } = YARD_CELLS[i], flower = YARD_SLOTS[i] === 'flower_title';
    ctx.fillStyle = flower ? '#fff1cd' : ['photo_title', 'board_title'].includes(YARD_SLOTS[i]) ? '#174c4c' : '#922e37';
    ctx.fillRect(x, y, width, height);
    ctx.strokeStyle = '#f1cd83'; ctx.lineWidth = 6;
    ctx.strokeRect(x + 14, y + 14, width - 28, height - 28);
    ctx.fillStyle = flower ? '#174c4c' : '#fff1cd';
    ctx.font = '600 80px "Be Vietnam Pro", sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const text = texts[i];
    const whole = ctx.measureText(uiPlain(text));
    const lines = uiWrap(text, 944, value => ctx.measureText(value).width, { maxLines: 3 });
    const lineH = Math.max(54, (whole.actualBoundingBoxAscent || 34) + (whole.actualBoundingBoxDescent || 10) + 12);
    for (let j = 0; j < lines.length; j++) drawUiText(ctx, lines[j], x + width / 2, y + height / 2 + (j - (lines.length - 1) / 2) * lineH, 944);
  }
}

// NQTRIBUTE1: paintings retain their supplied dimensions; only mounts vary.
export function paintStageFace(ctx, w, h, lang, night, tier) {
  return drawStageBackdrop(ctx, { w, h, lang, night, tier, texts: tributeTexts(lang) });
}
export function paintGateAtlas(ctx, lang, night, tier) {
  return paintTributeAtlas(ctx, 'thpt_gates', { lang, night, tier, texts: tributeTexts(lang) });
}

export function createTributeFace({ name, atlasKey, panels, tier, lang = 'vi', night = false,
  table = YARD, createCanvas = () => document.createElement('canvas'), fontSet = globalThis.document?.fonts }) {
  const descriptor = NQ_TRIBUTE_GEOMETRY.atlases[atlasKey];
  const [width, height] = descriptor ? descriptor.size.map(n => n * descriptor.scale[tier]) : NQ_TRIBUTE_GEOMETRY.stage.texture[tier];
  const canvas = createCanvas(width, height); canvas.width = width; canvas.height = height;
  const ctx = canvas.getContext('2d'), texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace; texture.generateMipmaps = false;
  texture.minFilter = THREE.LinearFilter; texture.magFilter = THREE.LinearFilter;
  const material = new THREE.MeshLambertMaterial({ map: texture, emissive: 0xffffff, emissiveMap: texture,
    emissiveIntensity: night ? .45 : .55, side: THREE.FrontSide });
  material.name = name + '_sign';
  const positions = [], uv = [];
  const swatch = descriptor ? [(descriptor.free.x + 2) / descriptor.size[0], 1 - (descriptor.free.y + 2) / descriptor.size[1]] : [0, 0];
  function quad(panel, centre, size, corners, back = true) {
    const { spot } = panel, a = spot.yaw * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
    const points = [[-1,-1],[1,-1],[1,1],[-1,1]].map(([dx,dy]) => {
      const x = centre[0] + dx * size[0] / 2, z = centre[2];
      return [spot.x + x*c + z*s, (spot.y ?? 0) + centre[1] + dy*size[1]/2, spot.z - x*s + z*c];
    });
    for (const i of [0,1,2,0,2,3]) { positions.push(...points[i]); uv.push(...corners[i]); }
    // Plain indigo reverse: never mirror the lettering across an open passage.
    if (back) for (const i of [0,2,1,0,3,2]) { positions.push(...points[i]); uv.push(1 / width, 1 - 1 / height); }
  }
  for (const panel of panels) {
    quad(panel, panel.centre, panel.size, descriptor ? tributeCellUV(atlasKey, panel.variant) : [[0,0],[1,0],[1,1],[0,1]], !!descriptor);
    if (descriptor) {
      const [x,y,z] = panel.centre, [w,h] = panel.size;
      quad(panel, [x,y+h/2+.018,z+.006], [w+.06,.03], [swatch,swatch,swatch,swatch]);
      // Gate B hangs from the beam, independently of the removable centre pier.
      if (panel.variant === 'thcs-b-top' && tier >= 2) for (const dx of [-w/2+.03,-w/2+.09,w/2-.09,w/2-.03])
        quad(panel, [x+dx,(y+h/2+4.8)/2,z], [.018,4.8-y-h/2], [swatch,swatch,swatch,swatch]);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.computeVertexNormals(); geometry.computeBoundingBox(); geometry.computeBoundingSphere();
  const mesh = new THREE.Mesh(geometry, material); mesh.name = name;
  mesh.castShadow = false; mesh.receiveShadow = false; mesh.userData.dyn = true;
  mesh.userData.tributePanels = panels;
  let disposed = false;
  function paint() {
    if (disposed) return;
    const texts = tributeTexts(lang, table);
    if (descriptor) {
      paintTributeAtlas(ctx, atlasKey, { tier, lang, night, texts });
      const scale = descriptor.scale[tier];
      ctx.fillStyle = '#E9C36C'; ctx.fillRect(descriptor.free.x*scale, descriptor.free.y*scale, 4*scale, 4*scale);
    } else drawStageBackdrop(ctx, { w: width, h: height, tier, lang, night, texts });
    material.emissiveIntensity = night ? .45 : .55; texture.needsUpdate = true;
  }
  paint();
  // Resolve the already-running scene clock at render time, keeping Node painters
  // independent of assets.js and its browser Worker pool.
  mesh.onBeforeRender = () => {
    nightClockLoad ??= import('../../daynight.js').then(module => { nightClock = module.NIGHT_U; });
    const next = nightClock ? nightClock.value > .5 : night;
    if (next !== night) { night = next; paint(); }
  };
  const repaint = () => { void fontSafe(paint, 'NQTRIBUTE1 repaint'); };
  fontSet?.addEventListener?.('loadingdone', repaint);
  if (fontSet?.load) void fontSafe(() => Promise.all(NQ_TRIBUTE_FONTS.load.map(font =>
    fontSet.load(font, uiPlain(contentText(table, 'tribute_kicker', 'vi'))))), 'NQTRIBUTE1').then(repaint);
  return { mesh, texture, setState(nextLang = lang, nextNight = night) {
    if (nextLang === lang && nextNight === night) return;
    lang = nextLang; night = nextNight; paint();
  }, stats: () => ({ calls: disposed || !mesh.visible ? 0 : 1, triangles: disposed ? 0 : positions.length / 9,
    textureBytes: disposed ? 0 : width * height * 4, width, height }),
  dispose() { if (disposed) return; disposed = true; fontSet?.removeEventListener?.('loadingdone', repaint);
    mesh.removeFromParent(); geometry.dispose(); material.dispose(); texture.dispose(); } };
}
