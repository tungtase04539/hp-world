// THCSNQ1: the default world hook; the existing opt-in worker uses build directly.
import { makeCtx, TARGETS } from '../lm/index.js';
import { initKit } from '../lm/kit.js';
import campus, { build } from '../lm/thcsnq.js';
import { createThcsTribute } from './thcsnq_tribute.js'; // NQTRIBUTE1
const { suppress } = campus;

// THCSNQ1: the registry still keeps its historical opt-in list. The live world
// needs this narrow hook too; otherwise fixing the opt-in builder fixes no player.
// Stage all geometry first, then replace only this school's exact legacy recipe.
export function installStreetCampus(scene, deps) {
  const { world, lmSolids, colliders } = deps;
  initKit(world);
  const { k, pend } = makeCtx('thcsnq', TARGETS.thcsnq, deps, scene);
  const info = build(k), staged = new k.THREE.Group();
  for (const B of pend.builders) B.flush(staged, 'lm_thcsnq_street');
  for (const object of [...scene.children]) if (suppress.names.includes(object.name) || suppress.groups(object)) scene.remove(object);
  for (const list of [world.lmMasses, lmSolids]) if (list) {
    for (let i = list.length - 1; i >= 0; i--) if (list[i].key === 'thcsnq' && !list[i].proc) list.splice(i, 1);
  }
  for (const [x, z, r] of suppress.circles()) for (const c of colliders || []) {
    if (!c.proc && Math.abs(c.x - x) < .05 && Math.abs(c.z - z) < .05 && Math.abs(c.r - r) < .01) c.x = c.z = 1e7;
  }
  for (const { ring, h } of pend.solids) {
    deps.lmSolid(ring, 'thcsnq');
    world.lmMasses.push({ key: 'thcsnq', ring, h, proc: true });
  }
  for (const [x, z, r] of pend.colliders) deps.addCollider(x, z, r);
  for (const object of [...staged.children]) scene.add(object);
  world.thcsnqStreet = info;
  // NQTRIBUTE1: same ceremony calendar as THPT; no permanent-geometry changes.
  const tribute = createThcsTribute({tier:k.tier,gates:info.gates,groundY:k.F.y0});
  scene.add(tribute.group); world.updaters.push(tribute.tick);
  world.thcsnqTribute = tribute;
  return info;
}
