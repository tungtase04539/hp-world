import * as THREE from 'three';
import { styleFor } from './styles.js';

const LEVELS = ['mn', 'th', 'thcs', 'thpt', 'voc'];
const css = color => '#' + color.toString(16).padStart(6, '0');
const shade = (color, scale) => [16, 8, 0].reduce((n, shift) => n | Math.round(((color >> shift) & 255) * scale) << shift, 0);

export function texBudget(tier) {
  if (!Number.isInteger(tier) || tier < 0 || tier > 3) throw new TypeError('tier: expected integer 0..3');
  const w = tier >= 2 ? 1024 : 512, h = tier === 0 ? 256 : w;
  const canvases = [{ role: 'facade', w, h, mips: true }];
  const bytes = w * h * 4 * (4 / 3);
  return { canvases, bytes, MiB: bytes / 1048576 };
}

export function schoolAtlasLayout(tier, { compact = false } = {}) {
  const { canvases: [{ w, h: fullHeight }] } = texBudget(tier);
  const h = compact && tier === 1 ? 384 : fullHeight, cellPx = w / 4, rows = h / cellPx;
  const origin = slot => Object.freeze([slot % 4 / 4, 1 - (Math.floor(slot / 4) + 1) / rows]);
  const cells = {};
  for (let i = 0; i < LEVELS.length; i++) {
    const slot = tier ? i * 2 : i;
    cells[LEVELS[i]] = Object.freeze({ day: origin(slot), ...(tier ? { night: origin(slot + 1) } : {}) });
  }
  cells.lc = cells.thpt;
  cells.yard = origin(tier ? 10 : 5); cells.white = origin(tier ? 11 : 6);
  return Object.freeze({ tier, w, h, cellPx, rows, cells: Object.freeze(cells) });
}

export function createSchoolAtlas({ tier, compact = false, layout = schoolAtlasLayout(tier, { compact }), createCanvas = (w, h) => {
  const canvas = document.createElement('canvas');
  canvas.width = w; canvas.height = h; return canvas;
}, createTexture = canvas => new THREE.CanvasTexture(canvas) }) {
  const { w, h, cellPx, rows, cells } = layout;
  const canvas = createCanvas(w, h);
  canvas.width = w; canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new TypeError('school atlas: missing 2d context');
  const rect = (slot, x, y, width, height, color) => {
    ctx.fillStyle = css(color);
    ctx.fillRect((slot % 4 + x) * cellPx, (Math.floor(slot / 4) + y) * cellPx, width * cellPx, height * cellPx);
  };
  rect(0, 0, 0, 4, rows, 0xffffff);
  for (let i = 0; i < LEVELS.length; i++) {
    const lv = LEVELS[i], style = styleFor(lv), slot = tier ? i * 2 : i;
    const draw = (cell, night) => {
      rect(cell, 0, 0, 1, 1, night ? shade(style.wall, .22) : style.wall);
      rect(cell, 0, 0, 1, .075, night ? shade(style.trim, .3) : style.trim);
      rect(cell, 0, .79, 1, .075, night ? shade(style.trim, .3) : style.trim);
      rect(cell, 0, .86, 1, .035, night ? shade(style.roof.color, .3) : style.roof.color);
      rect(cell, .08, .17, .84, .48, night ? shade(style.trim, .23) : style.trim);
      for (let pane = 0; pane < 10; pane++) {
        const lit = night && (pane * 7 + i * 3) % 10 < 3;
        rect(cell, .105 + pane % 5 * .16, .2 + Math.floor(pane / 5) * .22, .14, .19,
          lit ? 0xffd98a : shade(style.fence.color, night ? .17 : .65));
      }
      rect(cell, .04, .69, .92, .025, night ? shade(style.trim, .25) : style.trim);
      for (let rail = 0; rail < 6; rail++) rect(cell, .06 + rail * .17, .69, .015, .12, night ? shade(style.trim, .25) : style.trim);
      if (lv === 'mn') for (let band = 0; band < 5; band++) rect(cell, band / 5, .9, .2, .1,
        night ? shade(style.trim, .25) : [style.trim, style.roof.color, style.wall][band % 3]);
    };
    draw(slot, false);
    if (tier) draw(slot + 1, true);
  }
  const yardSlot = tier ? 10 : 5, whiteSlot = yardSlot + 1;
  const yardColor = shade(styleFor('voc').wall, .8), lineColor = styleFor('voc').trim;
  rect(yardSlot, 0, 0, 1, 1, yardColor);
  for (const [x, y, rw, rh] of [[.15, .12, .012, .76], [.838, .12, .012, .76], [.15, .12, .7, .012], [.15, .868, .7, .012], [.15, .494, .7, .012]]) {
    rect(yardSlot, x, y, rw, rh, lineColor);
  }
  rect(whiteSlot, 0, 0, 1, 1, 0xffffff);
  const texture = createTexture(canvas);
  texture.name = 'lmp_school_atlas';
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  let disposed = false;
  return { texture, cells, cellPx, layout, dispose() {
    if (disposed) return;
    disposed = true; texture.dispose();
  } };
}
