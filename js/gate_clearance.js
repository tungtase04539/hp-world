// HVT1: shared spawn exclusions, in metres; normals point out towards the street.
// School anchors come from their live plans. Other anchors follow the public
// entrance metadata of the procedural builders on the hotfix line.
import { THCSNQ_FRONTAGE, THCSNQ_STREET_ON } from './schools/thcsnq_frontage.js';
import { NQ_PLAN } from './lm/thptnq_plan.js';
import { LM_FACE } from './mapdata.js';
import { LM_POLY } from './landmark_polys.js';
import { lotClearanceAt } from './lot_clearance.js'; // NQFENCE1

function gate(id, center, normal, width, boardWidth = width) {
  const len = Math.hypot(...normal);
  return Object.freeze({ id, center: Object.freeze([...center]), normal: Object.freeze(normal.map(v => v / len)),
    width, boardWidth, side: 1.5, street: 8, inside: 4, crown: 6 });
}

// The same edge rule used by the legacy schoolCompound and school_kit gates.
function schoolEdge(key) {
  const ring = LM_POLY[key], face = LM_FACE[key];
  const area = ring.reduce((sum, p, i) => { const q = ring[(i + 1) % ring.length]; return sum + p[0] * q[1] - q[0] * p[1]; }, 0);
  let best;
  ring.forEach((a, i) => {
    const b = ring[(i + 1) % ring.length], dx = b[0] - a[0], dz = b[1] - a[1], length = Math.hypot(dx, dz);
    if (!length) return;
    const n = [Math.sign(area) * dz / length, -Math.sign(area) * dx / length];
    const score = length * Math.max(0, n[0] * face[0] + n[1] * face[1]);
    if (!best || score > best.score) best = { score, n, p: [(a[0] + b[0]) / 2 - 1.2 * n[0], (a[1] + b[1]) / 2 - 1.2 * n[1]] };
  });
  return gate(key, best.p, best.n, 7.9, 7.8);
}
const nq = id => {
  const g = NQ_PLAN.elements[id];
  return gate('thptnq-' + id, g.point, g.basis.n.map(v => -v),
    g.pedestrianWidth ? 2 * g.pedestrianOffset + g.pedestrianWidth : g.passage);
};
// Hospital gate centres/normals are the midpoints of the live paired piers
// (bvviettiep.suppress); these also cover the legacy default campus.
const hospital = (id, a, b, width) => {
  const dx = b[0] - a[0], dz = b[1] - a[1];
  return gate('bvviettiep-' + id, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], [-dz, dx], width);
};

export const GATE_CLEAR_ZONES = Object.freeze([
  ...(THCSNQ_STREET_ON ? [
    gate('thcsnq-A', THCSNQ_FRONTAGE.A, THCSNQ_FRONTAGE.normal, 4.76, 11.4),
    // B has two unequal openings and an intervening pier; keep their whole approach clear.
    gate('thcsnq-B', THCSNQ_FRONTAGE.B, THCSNQ_FRONTAGE.normal, 8.6, 10.15),
  ] : [schoolEdge('thcsnq')]),
  nq('G1'), nq('G2'), schoolEdge('thcstp'),
  gate('dennghe', [-146.7334572952, 308.5084310977], [-.1037032177, -.9946082860], 2.78, 2.9),
  gate('dennghe-side', [-172.9596282401, 328.1339847859], [-.9946082860, .1037032177], 2.1),
  gate('dentamky', [-1279.75, 310], [1, 0], 3, 4.6),
  gate('dinhhk', [223.5297231834, 1243.9294809689], [-.9996539194, .0263066821], 11, 4.6),
  gate('chuahang', [-623.8372528120, 1121.1610405869], [-.9640363819, .2657703039], 3, 3.3),
  gate('baotang', [91.8180176531, -468.1472710265], [-.0138875495, .9999035633], 5),
  gate('nhatho', [-121.8695347435, -333.4209919259], [-.0432828010, .9990628605], 3),
  gate('buudien', [-36.2713030378, -701.1166076156], [-.5558227977, .8313007985], 4),
  gate('ga', [578.3302356525, 154.2129442482], [-.7010806289, -.7130820091], 6),
  gate('nhnn', [-241.7172848718, -608.3795573357], [-.3206369232, .9472021767], 4),
  gate('nhahat', [.3220799805, 25.0999746080], [.0022999980, .9999973550], 9),
  gate('trienlam', [-286.1053122142, 182.2259873759], [.9793556885, -.2021445905], 4),
  gate('svd_lachtray', [626.483, 739.711], [Math.sin(-.7098192007451787), Math.cos(-.7098192007451787)], 23.8, 26),
  gate('market', [-1103, 274.93], [0, 1], 5),
  gate('ubnd', [171.2132490189, -786.4377876903], [.2008764350, .9796165872], 4),
  hospital('main', [-988.8195328693, 551.3679437371], [-990.4305664169, 543.5828894079], 7.2),
  hospital('lot', [-1008.7772849475, 433.0052712509], [-1009.8379287064, 424.2694235636], 8),
  hospital('south', [-1031.6949765369, 638.3673983058], [-1022.8881396612, 636.5127759060], 8),
]);

const cells = new Map(), size = 32;
for (const g of GATE_CLEAR_ZONES) {
  const reach = Math.max(g.width / 2 + g.side, g.boardWidth / 2) + 16;
  for (let x = Math.floor((g.center[0] - reach) / size); x <= Math.floor((g.center[0] + reach) / size); x++)
    for (let z = Math.floor((g.center[1] - reach) / size); z <= Math.floor((g.center[1] + reach) / size); z++) {
      const key = x + ',' + z;
      if (!cells.has(key)) cells.set(key, []);
      cells.get(key).push(g);
    }
}

export function gateClearanceAt(x, z, radius = 0, tree = false) {
  const lot=lotClearanceAt(x,z,radius,tree);if(lot)return lot; // NQFENCE1
  for (const g of radius > 8 ? GATE_CLEAR_ZONES : cells.get(Math.floor(x / size) + ',' + Math.floor(z / size)) || []) {
    const dx = x - g.center[0], dz = z - g.center[1], [nx, nz] = g.normal;
    const along = dx * nz - dz * nx, outward = dx * nx + dz * nz;
    const side = Math.max(0, Math.abs(along) - g.width / 2 - g.side);
    const depth = Math.max(0, outward - g.street, -g.inside - outward);
    if (Math.hypot(side, depth) <= radius) return g;
    if (tree && Math.hypot(Math.max(0, Math.abs(along) - g.boardWidth / 2), outward) <= g.crown) return g;
  }
  return null;
}
