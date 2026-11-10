// Detached D3 retail geometry. NXLe owns live routing, lighting and rendering.
import * as THREE from 'three';
import {createKit, rectMatrix, checkTier, measure} from './special/kit.js';
import {ROOM_BUDGETS} from '../shared/interior.js';
import {KIT_DATA, getShopKitLayout} from '../shared/shop4_retail_data.js';

function shopShell(kit, {room: {W, D, H}, finish}) {
  const wall = finish.wall.flags.colour;
  kit.box([W / 2, H / 2, -.12], [W, H, .24], 'matte', wall);
  kit.box([W, .15, D / 2], [.18, .3, D], 'matte', wall);
  kit.box([W / 2, .15, D], [W, .3, .18], 'matte', wall);
  kit.box([-1, -.08, D / 2], [2, .16, D], 'matte', 'f.concrete');
  kit.box([-2, .15, D / 2], [.18, .3, D], 'matte', wall);
  // The whole left entrance remains open below the ceiling shutter box.
  // Left-wall slots are metadata, and must never cause kit.shell's full wall.
  kit.box([0, H - .18, D / 2], [.38, .36, D], 'metal', 'm.alu');
}

function wallFixtures(kit, walls) {
  for (const [, prop, , u0, u1, y0, y1] of walls) {
    if (prop !== 'wall_mirror') continue;
    const w = u1 - u0, h = y1 - y0;
    const pose = rectMatrix({x: u0, z: 0, w, d: 0, o: {y: y0}});
    kit.add({t: 'p', p: [w / 2, h / 2, .035], s: [w, h], m: 'glass', c: 'g.clear'}, pose);
    kit.box([w / 2, 0, .02], [w, .035, .04], 'metal', 'm.alu', pose);
    kit.box([w / 2, h, .02], [w, .035, .04], 'metal', 'm.alu', pose);
    kit.box([0, h / 2, .02], [.035, h, .04], 'metal', 'm.alu', pose);
    kit.box([w, h / 2, .02], [.035, h, .04], 'metal', 'm.alu', pose);
  }
}

export function createShopKit({shopType, level, tier = 1, materialPort, cellId} = {}) {
  const layout = getShopKitLayout(shopType, level);
  checkTier(tier);
  const root = new THREE.Group();
  root.name = `shop-kit:${shopType}:L${level}:T${tier}`;
  let kit, disposed = false;
  function dispose() {
    if (disposed) return;
    disposed = true;
    try { root.removeFromParent(); }
    finally {
      try { kit?.dispose(); }
      finally { root.clear(); }
    }
  }
  try {
    // createKit validates the borrowed port and cellId before owning resources.
    kit = createKit(KIT_DATA, tier, {materialPort, cellId});
    shopShell(kit, layout);
    const floor = kit.floor(layout.room, layout.finish.floor.flags.colour, layout.finish.floor.recipe);
    floor.name = 'shop-kit-floor'; root.add(floor);
    for (const r of layout.rects) {
      if (r.prop === 'decor' || ['seats', 'zone'].includes(r.o.kind)) continue;
      if (r.key) kit.prop(r);
    }
    wallFixtures(kit, layout.walls);
    kit.build(root);
    const counts = measure(root), budget = ROOM_BUDGETS[tier];
    if (counts.calls > budget.calls * .75 || counts.triangles > budget.triangles * .75) throw Error('shop_kit_room_budget');
    return {version: 1, shopType, designType: layout.designType, level, tier, root, layout, counts, dispose};
  } catch (error) {
    try { dispose(); } catch { /* Preserve the construction error after cleanup. */ }
    throw error;
  }
}
