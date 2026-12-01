import { GENERAL_SITES, siteRing } from '../general_sites.js';
import GENERAL_COPY from '../../content/v2/ui/general_compound_labels.json' with { type: 'json' };
import { contentTable, contentText, drawUiText } from '../shared/ui_text.js';
import { clipPavingMesh } from '../road_clearance.js'; // ROADCLEAR2

const GENERAL_LABELS = contentTable(GENERAL_COPY, 'content/v2/ui/general_compound_labels.json');
// Authored scenery stays Vietnamese in either UI session. Equal titles retain
// the legacy text/width material cache, including sites that share a title.
const titleIds = new Map(Object.entries(GENERAL_LABELS).map(([id, row]) => [row.title.vi, id]));

const freeze = v => { if (v && typeof v === 'object') { Object.values(v).forEach(freeze); Object.freeze(v); } return v; };
const plans = new Map();
export const SIGN_STYLE = Object.freeze({ background: '#19272d', foreground: '#fffdf6', widthRatio: .8 });

// Synthetic public scenery: no source facade, emblem, flag, booth or interior.
// TIER changes only small details/texture resolution, never closed site boundaries.
export function sitePlan(id, tier = 1) {
  const key = `${id}|${tier}`;
  if (plans.has(key)) return plans.get(key);
  const site = GENERAL_SITES.find(s => s.id === id);
  if (!site) throw new Error('Unknown scenery site ' + id);
  const parts = [];
  if (!site.blocked) for (const [index, b] of [site, ...(site.annexes || [])].entries()) {
    const part = (kind, size, at, color, extra = {}) => parts.push({ kind, size, at, color, envelope: index, ...extra });
    const W = b.w, D = b.d, H = b.h, gate = Math.min(4, W / 4), th = .36, wh = 2.55;
    part('yard', [W - 1, .16, D - 1], [0, .08, 0], 0xc2bdb2);
    // Deterministic yard detail: slab joints, gate driveway and worn patches.
    if (W >= 30 && D >= 20) {
      for (let i = 1; i < 4; i++) part('joint', [W - 1, .02, .08], [0, .165, -D / 2 + 1 + (D - 2) * i / 4], 0xa8a396);
      for (let i = 1; i < 6; i++) part('joint', [.08, .02, D - 1], [-W / 2 + .5 + (W - 1) * i / 6, .165, 0], 0xa8a396);
      const dz0 = -D * .1 + D * .225, dl = D / 2 - dz0;
      part('drive', [3.4, .03, dl], [0, .175, dz0 + dl / 2], 0x8f8d86);
      for (const [px, pz, pw, pd] of [[-.18, .3, 9, 4], [.22, .1, 7, 5], [.1, .38, 6, 3]])
        part('patch', [pw, .025, pd], [px * W, .172, pz * D], 0xb2ac9f);
    }
    const wall = (size, at) => {
      part('wall', size, at, 0xc6c2b5);
      part('cap', [size[0] + .14, .18, size[2] + .14], [at[0], wh + .09, at[2]], 0xe1dccf);
    };
    wall([W, wh, th], [0, wh / 2, -D / 2]);
    for (const sx of [-1, 1]) {
      wall([th, wh, D], [sx * W / 2, wh / 2, 0]);
      wall([(W - gate) / 2, wh, th], [sx * (W + gate) / 4, wh / 2, D / 2]);
    }
    part('gate', [gate, 2.3, .16], [0, 1.15, D / 2], 0x697477);
    const mw = W * .62, md = D * .45, mz = -D * .1;
    part('mass', [mw, H, md], [0, H / 2, mz], 0xe0d7c2);
    part('plinth', [mw + .12, .42, md + .12], [0, .21, mz], 0x9e9b92);
    part('cornice', [mw + .45, .24, md + .45], [0, H - .22, mz], 0xf0eadb);
    part('roof', [mw + .24, .18, md + .24], [0, H + .09, mz], 0x858e8c);
    // A recessed roof deck with four solid parapets and a light coping band.
    for (const sx of [-1, 1]) {
      part('parapet', [mw + .24, .5, .2], [0, H + .43, mz + sx * md / 2], 0xcfc8b8);
      part('parapet', [.2, .5, md], [sx * mw / 2, H + .43, mz], 0xcfc8b8);
      part('cap', [mw + .38, .12, .32], [0, H + .74, mz + sx * md / 2], 0xeee8d9);
      part('cap', [.32, .12, md], [sx * mw / 2, H + .74, mz], 0xeee8d9);
    }
    const text = GENERAL_LABELS[site.id]?.title.vi ?? null;
    if (text) part('sign', [mw * SIGN_STYLE.widthRatio, 1.4, .14], [0, 3.7, mz + md / 2 + .14], 0x19272d, { text });
    // Two modest shade trees in side beds, away from the gate and building.
    // Extra crowns/trunks only at higher TIER; no random placement or source plan.
    for (const sx of [-1, 1]) {
      const tx = sx * W * .405, tz = D * .07, r = Math.min(1.65, W * .06);
      part('bed', [r * 2, .2, r * 2], [tx, .23, tz], 0x777e62);
      part('trunk', [.28, 3.5, .28], [tx, 1.9, tz], 0x75634b);
      part('tree', [r, 1.8, r], [tx, 4.35, tz], sx < 0 ? 0x567352 : 0x607b55);
      if (tier >= 2) {
        part('tree', [r * .75, 1.25, r * .75], [tx + sx * r * .55, 4.05, tz + r * .35], 0x69815a);
        // Window sills give close oblique views depth; glazing stays in the atlas.
        const bays = Math.max(2, Math.round(mw / 3.4)), floors = Math.max(1, Math.floor(H / 3));
        for (let f = 0; f < floors; f++) for (let col = 0; col < bays; col++)
          part('sill', [mw / bays * .61, .1, .22], [(col + .5) * mw / bays - mw / 2, H / floors * (f + .5) - .86, mz + sx * (md / 2 + .08)], 0xe8e2d3);
      }
    }
    if (tier >= 1 && W >= 30 && D >= 20) {
      // Generic parked cars (no brand, plate or marking) and a second pair of trees.
      const cars = [[-.2, .34, 0x6f7f8c], [.2, .34, 0x8a5f55]];
      if (tier >= 2) cars.push([-.2, .26, 0xd0cfc8], [.2, .26, 0x4f5a5e]);
      for (const [cx, cz, color] of cars) if (site.kind !== 'petrol' || cz > .3) {
        part('car', [4.2, .85, 1.8], [cx * W, .6, cz * D], color);
        part('car', [2.2, .7, 1.6], [cx * W - .2, 1.37, cz * D], 0x39444a);
      }
      for (const sx of [-1, 1]) {
        const tx = sx * W * .405, tz = D * .32, r = Math.min(1.5, W * .055);
        part('bed', [r * 2, .2, r * 2], [tx, .23, tz], 0x777e62);
        part('trunk', [.26, 3.2, .26], [tx, 1.75, tz], 0x75634b);
        part('tree', [r, 1.6, r], [tx, 4.0, tz], 0x5d7a52);
      }
    }
    if (site.kind === 'petrol') {
      part('canopy', [7, .25, 4], [0, 3.1, D * .25], 0xb7bfc1);
      for (const x of [-1.5, 1.5]) part('pump', [.7, 1.5, .7], [x, .91, D * .25], 0x687b82);
    }
  }
  const plan = freeze({ id, blocked: !!site.blocked, parts }); plans.set(key, plan); return plan;
}

// Original canvas artwork. Draw in metres so bays/floors track the actual mass,
// including its side walls; the paired mask lights glass only, never the plaster.
function facadeCanvas(canvas, width, height, mask) {
  const g = canvas.getContext('2d'), W = canvas.width, H = canvas.height;
  g.fillStyle = mask ? '#000000' : '#e0d7c2'; g.fillRect(0, 0, W, H);
  const bays = Math.max(2, Math.round(width / 3.4)), floors = Math.max(1, Math.floor(height / 3));
  const bw = W / bays, fh = H / floors;
  for (let f = 0; f < floors; f++) for (let col = 0; col < bays; col++) {
    const x = col * bw, y = f * fh;
    if (!mask) {
      g.fillStyle = ['#ded5bf', '#e5dcc8', '#e1d8c4'][(col * 7 + f * 11) % 3];
      g.fillRect(x + 1, y, bw - 2, fh);
      g.fillStyle = '#c5bdab'; g.fillRect(x, y + fh - H / height * .12, bw, H / height * .12);
    }
    const wx = x + bw * .2, wy = y + fh / 2 - H / height * .82, ww = bw * .6, wh = H / height * 1.64;
    if (!mask) {
      g.fillStyle = '#b0ad9f'; g.fillRect(wx - 2, wy - 2, ww + 4, wh + 5);
      g.fillStyle = '#eee9db'; g.fillRect(wx, wy, ww, wh);
    }
    const lit = (col + f * 3) % 5 !== 1;
    g.fillStyle = mask ? (lit ? '#ffe3b3' : '#272e2b') : ((col + f) % 2 ? '#637c80' : '#718b8c');
    const inset = Math.max(1, W / width * .08);
    g.fillRect(wx + inset, wy + inset, ww - 2 * inset, wh - 2 * inset);
    g.fillStyle = mask ? '#000000' : '#e7e3d6';
    g.fillRect(wx + ww / 2 - inset / 2, wy, inset, wh);
    g.fillRect(wx, wy + wh * .62, ww, inset);
  }
  if (!mask) {
    g.fillStyle = '#bab4a4'; g.fillRect(0, H - H / height * .42, W, H / height * .42);
    g.fillStyle = '#f2ecdf'; g.fillRect(0, 0, W, H / height * .25);
  }
}

function materials({ THREE, tier, nightMaterials, canvasFactory }) {
  const cache = new Map();
  const texture = (w, h, draw) => {
    if (!canvasFactory) return null;
    const cv = canvasFactory(); cv.width = w; cv.height = h; draw(cv);
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = tier >= 2 ? 8 : 4; return tex;
  };
  const remember = (key, create) => {
    if (!cache.has(key)) cache.set(key, create());
    return cache.get(key);
  };
  const night = m => {
    if (nightMaterials) {
      nightMaterials.push(m);
      m.addEventListener('dispose', () => { const i = nightMaterials.indexOf(m); if (i >= 0) nightMaterials.splice(i, 1); });
    }
    m.addEventListener('dispose', () => { m.map?.dispose(); if (m.emissiveMap !== m.map) m.emissiveMap?.dispose(); });
    return m;
  };
  const plain = color => remember(`plain|${color}`, () => new THREE.MeshLambertMaterial({ color }));
  const facade = (w, h) => remember(`facade|${w}|${h}`, () => {
    const res = tier >= 2 ? 1024 : 512, rh = Math.min(res, Math.max(128, 2 ** Math.ceil(Math.log2(res * h / w))));
    const map = texture(res, rh, cv => facadeCanvas(cv, w, h, false));
    const emissiveMap = texture(res, rh, cv => facadeCanvas(cv, w, h, true));
    return night(new THREE.MeshLambertMaterial({ name: `general_facade|${w}|${h}`, color: map ? 0xffffff : 0xe0d7c2, map, emissiveMap,
      emissive: emissiveMap ? 0xffffff : 0x000000, emissiveIntensity: 0 }));
  });
  const sign = p => remember(`sign|${p.text}|${p.size[0]}`, () => {
    const w = tier >= 2 ? 1024 : 512, h = Math.max(64, Math.round(w * p.size[1] / p.size[0]));
    const map = texture(w, h, cv => {
      const g = cv.getContext('2d');
      g.fillStyle = SIGN_STYLE.background; g.fillRect(0, 0, w, h);
      g.fillStyle = SIGN_STYLE.foreground;
      g.font = `bold ${Math.floor(h * .73)}px system-ui, sans-serif`;
      g.textAlign = 'center'; g.textBaseline = 'middle'; drawUiText(g, contentText(GENERAL_LABELS, [titleIds.get(p.text), 'title'], 'vi'), w / 2, h * .52, w * .94);
    });
    // Shared daynight sign registry supplies intensity = night * signGlow.
    return night(new THREE.MeshLambertMaterial({ name: `general_sign|${p.text}`, color: map ? 0xffffff : 0x19272d, map, emissiveMap: map,
      emissive: new THREE.Color(0xffffff).multiplyScalar(2.5), emissiveIntensity: 0 }));
  });
  return p => {
    if (p.kind === 'mass') {
      const [w, h, d] = p.size;
      return [facade(d, h), facade(d, h), plain(p.color), plain(p.color), facade(w, h), facade(w, h)];
    }
    return p.text ? sign(p) : plain(p.color);
  };
}

export function buildGeneralSite(id, options = {}) {
  const { THREE, groundHeight, tier = 1, signMaterial } = options;
  const canvasFactory = options.canvasFactory ?? (typeof document !== 'undefined' ? () => document.createElement('canvas') : null);
  const materialFor = options.materialFor || materials({ ...options, tier, canvasFactory });
  const site = GENERAL_SITES.find(s => s.id === id), plan = sitePlan(id, tier);
  const root = new THREE.Group(); root.name = 'general_' + id; root.userData.generalSite = id;
  for (const p of plan.parts) {
    const b = [site, ...(site.annexes || [])][p.envelope];
    const c = Math.cos(b.yaw), s = Math.sin(b.yaw), [u, y, v] = p.at;
    let geometry;
    if (p.kind === 'tree') geometry = new THREE.IcosahedronGeometry(1, tier >= 3 ? 2 : tier >= 1 ? 1 : 0).scale(...p.size);
    else if (p.kind === 'trunk') geometry = new THREE.CylinderGeometry(p.size[0] / 2, p.size[0] * .65, p.size[1], tier >= 2 ? 10 : 6);
    else geometry = new THREE.BoxGeometry(...p.size);
    const mesh = new THREE.Mesh(geometry, p.text && signMaterial ? signMaterial(p.text) : materialFor(p));
    mesh.name = 'general_' + id + '_' + p.envelope + '_' + p.kind;
    mesh.position.set(b.x + u * c + v * s, groundHeight(b.x, b.z) + y, b.z - u * s + v * c);
    mesh.rotation.y = b.yaw; mesh.castShadow = p.kind !== 'yard'; mesh.receiveShadow = true;
    root.add(mesh);
    if (/^(yard|joint|drive|patch)$/.test(p.kind)) clipPavingMesh(mesh, options.clipPaving); // ROADCLEAR2: apron and its surface details share the kerb cut.
  }
  return root;
}

export function buildGeneralSites(scene, options) {
  const { addCollider, claimPoly, tier = 1 } = options;
  const canvasFactory = options.canvasFactory ?? (typeof document !== 'undefined' ? () => document.createElement('canvas') : null);
  const materialFor = materials({ ...options, tier, canvasFactory });
  const built = [];
  for (const site of GENERAL_SITES) {
    if (site.blocked) continue;
    const g = buildGeneralSite(site.id, { ...options, materialFor }); scene.add(g); built.push(g);
    for (const b of [site, ...(site.annexes || [])]) {
      const ring = siteRing(b);
      claimPoly(ring, 'clear', 'general_' + site.id);
      // Closed ordinary gates and walls: no walk-through entrance or interaction.
      for (let i = 0; i < 4; i++) {
        const a = ring[i], d = ring[(i + 1) % 4], n = Math.ceil(Math.hypot(d[0] - a[0], d[1] - a[1]) / 1.5);
        for (let k = 0; k <= n; k++) addCollider(a[0] + (d[0] - a[0]) * k / n, a[1] + (d[1] - a[1]) * k / n, 1);
      }
    }
  }
  return built;
}
