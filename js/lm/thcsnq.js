// PHOTOREF_1411 N173–181: permanent architecture only. Metres, static buffers.
// schoolSuppress remains the exact legacy-compound recipe; world trees/pole stay.
import { schoolSuppress } from './school_kit.js';
import { schoolMaterials, PALETTE, atlasQuad } from './thcsnq_materials.js';
import { markFeature, countPrimitives } from './thcsnq_facade.js';
import { buildStreetWings } from '../schools/thcsnq_wings.js';
import { THCSNQ_FRONTAGE, THCSNQ_SITE } from '../schools/thcsnq_frontage.js';
import SIGNS from '../../content/lm/thcsnq_signs.json' with { type: 'json' };
import { contentTable, contentText, uiPlain } from '../shared/ui_text.js';

const COPY = contentTable(SIGNS, 'content/lm/thcsnq_signs.json');

// THCSNQ1: both permanent gates share the photographed street frontage.
const G1 = Object.freeze({ center: THCSNQ_FRONTAGE.A, yaw: THCSNQ_FRONTAGE.yaw,
  opening: 5, width: 11.4, height: 6.3 });

function rectSolid(k, x, z, w, d, h) {
  return k.solid([[x - w / 2, z - d / 2], [x + w / 2, z - d / 2], [x + w / 2, z + d / 2], [x - w / 2, z + d / 2]], h);
}
function front(B, m, rect, x, y, z, w, h) {
  const points = [[x - w / 2, y, z], [x + w / 2, y, z], [x + w / 2, y + h, z], [x - w / 2, y + h, z]];
  // THCSNQ1: fill the cream beam with the existing canvas lettering, retaining
  // the whole 560 px safe span and Vietnamese font. No new text/texture/draw.
  if (rect === 'g2') B.use('thcsnq_atlas', m.atlas).color([3.5, 3.5, 3.5])
    .quad(...points, [[.2, 1 - 163.5 / 256], [.8, 1 - 163.5 / 256], [.8, 1 - 104.5 / 256], [.2, 1 - 104.5 / 256]]);
  else atlasQuad(B, m, rect, points);
}
function leaf(B, m, x, w, h, z) {
  B.use('thcsnq_steel', m.steel).color(0xffffff).quad([x - w / 2, .06, z], [x + w / 2, .06, z],
    [x + w / 2, h, z], [x - w / 2, h, z], [[0, 0], [w / .22, 0], [w / .22, 1], [0, 1]]);
}

export function build(k) {
  k.frame(...G1.center, G1.yaw);
  const B = countPrimitives(k.builder()), m = schoolMaterials(k), features = [];
  // THCSNQ1: this atlas already follows the school sign night clock. The
  // night_glow sign exclusion prevents a second uplight washing out its letters.
  m.atlas.name = 'thcsnq_sign_atlas';
  const wings = buildStreetWings(k, B, m, features);
  k.poly = THCSNQ_SITE; // authored entrance extension, also used by geometry audits
  const mark = (kind, data, emit) => markFeature(B, features, kind, data, emit);
  const box = (x, y, z, w, h, d, color = PALETTE.cream, soffit = false) => B.use('thcsnq_masonry', m.flat).color(color).box(x, y, z, w, h, d, { skip: soffit ? [] : ['bottom'] });
  // THCSNQ1: polished supports; central leaves folded inward, side gates closed.
  for (const [x, w, h] of [[-5.35, .7, 3.6], [-2.9, .8, 5.45], [2.9, .8, 5.45], [5.35, .7, 3.6]]) {
    mark('g1-pier', { x, width: w, height: h }, () => B.use('thcsnq_stone', m.stone).color(PALETTE.stone).box(x, h / 2, 0, w, h, .8, { skip: ['bottom'] }));
    rectSolid(k, x, 0, w, .8, h);
  }
  for (const [x, w, h] of [[-4.15, 1.7, 2.9], [4.15, 1.7, 2.9]]) {
    mark('g1-closed-leaf', { x, width: w, height: h, pitch: .22 }, () => leaf(B, m, x, w, h, .025));
    rectSolid(k, x, .025, w, .12, h);
  }
  for (const x of [-2.44, 2.44]) {
    mark('g1-open-leaf', { x, width: 2.5, height: 3.45 }, () => {
      B.push().translate(x, 0, -1.25).rotateY(Math.PI / 2); leaf(B, m, 0, 2.5, 3.45, 0); B.pop();
    });
    rectSolid(k, x, -1.25, .12, 2.5, 3.45);
  }
  mark('g1-eaves', { height: 5.5, depth: 2.2 }, () => {
    box(0, 5.5, -.35, 9.3, .2, 2.2, PALETTE.cream, true);
    atlasQuad(B, m, 'tile', [[-4.65, 5.6, .75], [4.65, 5.6, .75], [4.3, 5.94, -1.45], [-4.3, 5.94, -1.45]]);
    for (const x of [-4.15, 4.15]) {
      box(x, 3.5, .1, 3.1, .18, 1.5, PALETTE.cream, true);
      atlasQuad(B, m, 'tile', [[x - 1.55, 3.59, .85], [x + 1.55, 3.59, .85], [x + 1.4, 3.98, -.65], [x - 1.4, 3.98, -.65]]);
    }
  });
  mark('g1-sign', { width: 7.6, height: .92, logoCount: 1 }, () => front(B, m, 'g1', 0, 5.68, .77, 7.6, .92));
  // One ribbed barrel roof BEHIND the opaque sign/eaves. No ground collision.
  const segments = k.hi ? 8 : 4, width = 5, crown = .8, eave = 3.8, near = -1.5, far = -10.5;
  const curve = i => { const x = -width / 2 + width * i / segments; return [x, eave + crown * Math.sqrt(Math.max(0, 1 - (2 * x / width) ** 2))]; };
  mark('g1-canopy', { segments, crown, width, near, far, eave }, () => {
    B.use('thcsnq_canopy', m.canopy).color(0xffffff);
    for (let i = 0; i < segments; i++) { const [x, y] = curve(i), [xx, yy] = curve(i + 1);
      B.quad([x, y, near], [xx, yy, near], [xx, yy, far], [x, y, far]);
    }
  });
  mark('g1-canopy-ribs', {}, () => {
    B.use('thcsnq_masonry', m.flat).color(PALETTE.tile);
    for (const z of [near, (near + far) / 2, far]) for (let i = 0; i < segments; i++) {
      const [x, y] = curve(i), [xx, yy] = curve(i + 1);
      B.quad([x, y + .018, z - .025], [xx, yy + .018, z - .025], [xx, yy + .018, z + .025], [x, y + .018, z + .025]);
    }
  });
  // G2: unequal portals around a central support, paired pilasters and cornice.
  const g2 = -15.5, support = 1.35;
  for (const x of [-4.65, support, 4.65]) {
    mark('g2-pier', { x: g2 + x, width: .7, height: 4.9 }, () => {
      box(g2 + x, 2.6, 0, .7, 4.6, .8, PALETTE.ochre);
      box(g2 + x, .42, .03, .92, .84, .94);
      box(g2 + x, 4.64, 0, 1.02, .32, 1.06);
      // Paired raised strips; the relief survives the tier atlas simplification.
      for (const dx of [-.23, .23]) {
        if (k.hi) box(g2 + x + dx, 2.7, .425, .085, 3.8, .06, PALETTE.trim);
        else {
          const u = g2 + x + dx;
          B.use('thcsnq_masonry', m.flat).color(PALETTE.trim).quad([u - .043, .8, .456], [u + .043, .8, .456],
            [u + .043, 4.6, .456], [u - .043, 4.6, .456]);
        }
      }
    });
    rectSolid(k, g2 + x, .03, .92, .94, 4.9);
  }
  mark('g2-cornice', { width: 10.6 }, () => { box(g2, 5.05, 0, 10.25, .5, 1.3, PALETTE.cream, true); box(g2, 5.86, -.04, 10.6, .2, 1.55, PALETTE.cream, true); });
  mark('g2-sign', { width: 10.15, height: .62 }, () => front(B, m, 'g2', g2, 5.29, .66, 10.15, .55));
  mark('g2-dentils', { count: k.hi ? 32 : 16 }, () => {
    B.use('thcsnq_masonry', m.flat).color(PALETTE.trim);
    for (let i = 0, n = k.hi ? 32 : 16; i < n; i++) {
      const x = g2 - 4.95 + i * 9.9 / (n - 1);
      B.quad([x - .07, 5.94, .71], [x + .07, 5.94, .71], [x + .07, 6.04, .71], [x - .07, 6.04, .71]);
    }
  });
  // Retracted steel lives beside the jambs, never across either passage.
  for (const x of [g2 - 4.02, g2 + 4.02]) {
    mark('g2-retracted-leaf', { x, width: .12 }, () => {
      B.push().translate(x, 0, -1.35).rotateY(Math.PI / 2); leaf(B, m, 0, 2.4, 2.25, 0); B.pop();
    });
    rectSolid(k, x, -1.35, .12, 2.4, 2.25);
  }
  // THCSNQ1: continuous frontage and return fences, with both openings clear.
  const fenceRuns = [[-21.1, -20.15], [-10.85, -5.35], [5.35, 6.1]];
  for (const [a, b] of fenceRuns) {
    mark('frontage-wall', { x: (a + b) / 2, width: b - a }, () => box((a + b) / 2, .72, 0, b - a, 1.44, .28, PALETTE.ochre));
    rectSolid(k, (a + b) / 2, 0, b - a, .28, 1.44);
  }
  // Four small flags share the masonry buffer; no updater or extra material.
  mark('g1-flags', { count: 4 }, () => {
    for (const x of [-4.3, -1.5, 1.5, 4.3]) {
      B.use('thcsnq_masonry', m.flat).color(0x9caaa9).quad([x,5.9,-.3],[x+.025,5.9,-.3],[x+.025,8.1,-.3],[x,8.1,-.3]);
      B.color(0xc72430).quad([x,7.15,-.3],[x+.45,7.24,-.19],[x+.45,8.05,-.19],[x,8.1,-.3]);
    }
  });
  // Forecourt paving stops at the existing sidewalk; its first 2 m is a ramp.
  mark('forecourt', {}, () => {
    B.use('thcsnq_masonry', m.flat).color(0xbab3a2);
    B.quad([-21.1,.25,.4],[6.1,.25,.4],[6.1,.015,-2],[-21.1,.015,-2]);
    B.quad([-21.1,.015,-2],[6.1,.015,-2],[6.1,.015,-42],[-21.1,.015,-42]);
  });
  for (const x of [-21.1, 6.1]) {
    mark('return-wall', { x, length: 42 }, () => box(x,.72,-21,.22,1.44,42,PALETTE.ochre));
    rectSolid(k,x,-21,.22,42,1.44);
  }
  const access = [];
  for (const [a, b] of [[[-17.5, .1], [-17.5, -38]], [[-17.5, -38], [0, -43]], [[0, -43], [12, -50]], [[12, -50], [12, -65]]]) {
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]), steps = Math.ceil(length / .25);
    for (let i = 0; i <= steps; i++) access.push(k.toWorld(a[0] + (b[0] - a[0]) * i / steps, a[1] + (b[1] - a[1]) * i / steps));
  }
  return { center: [k.obb.cx, k.obb.cz], face: [...k.face], gate: [...G1.center],
    gates: [{ id: 'G1', center: [...G1.center], yaw: G1.yaw, opening: 4.76, closed: false },
      { id: 'G2', center: k.toWorld(g2, 0), yaw: G1.yaw, openings: [5.3, 2.6], closed: false }],
    frontage: THCSNQ_FRONTAGE, site: THCSNQ_SITE, access, wings, features, signText: uiPlain(contentText(COPY, 'full')), flagsAdded: 4,
    trees: { count: 0, positions: [], triangles: { 3: 0, 1: 0 } },
    budget: { triangles: [...B.thcsnqIndexCounts.values()].reduce((n, count) => n + count / 3, 0), calls: B.thcsnqIndexCounts.size } };
}
const suppress = schoolSuppress('thcsnq');

export default { build, suppress };
