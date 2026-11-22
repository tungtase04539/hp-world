// DRIVE1, owner 22/11. Only these exact reviewed replacements may be reversed.
import assert from 'node:assert/strict';

const hunks = [
  [
    "import { createVehicles } from './vehicles.js'; import { HP_DRIVE2 } from './drive2/flag.js'; import { driveDrag } from './ui/touchmath.js'; import { createChase } from './drive2/chase.js';\n",
    "import { createVehicles } from './vehicles.js';\n"
  ],
  [
    "import { initInput, input, mountedSteer, consumeInteract, consumeJump, consumeEscape, onChatKey, releaseKeys } from './input.js';\n",
    "import { initInput, input, consumeInteract, consumeJump, consumeEscape, onChatKey, releaseKeys } from './input.js';\n"
  ],
  [
    "const resolveAll = (p, r = 0.45, vehicle) => {\n  if (!onHighDeck(p)) { world.resolveCollisions(p, r); pushOutNPCs(p, r, vehicle); }\n  if (_trafficRef) _trafficRef.pushOut(p, r, vehicle); world.decks?.pushOutBelow(p, r); world.landmarkCollision?.pushOut(p, r); // NQCOLLIDE3\n",
    "const resolveAll = (p, r = 0.45) => {\n  if (!onHighDeck(p)) { world.resolveCollisions(p, r); pushOutNPCs(p, r); }\n  if (_trafficRef) _trafficRef.pushOut(p, r); world.decks?.pushOutBelow(p, r); world.landmarkCollision?.pushOut(p, r); // NQCOLLIDE3\n"
  ],
  [
    "  scene, (x, z) => surfaceY(x, z, _vehRefY()), groundHeightNoDeck, world.vehicleSpawns, resolveAll, { playRadius: PLAY_RADIUS, onImpact: v => { if (!v.trafficContact) audio.event('collision.vehicle', v.pos); },\n",
    "  scene, (x, z) => surfaceY(x, z, _vehRefY()), groundHeightNoDeck, world.vehicleSpawns, resolveAll, { playRadius: PLAY_RADIUS,\n"
  ],
  [
    "  if (HP_DRIVE2 && pState.mounted && _ptrs.size === 1 && !driveDrag(p, dx, dy)) return; p.x = e.clientX; p.y = e.clientY;\n",
    "  p.x = e.clientX; p.y = e.clientY;\n"
  ],
  [
    "updateCamera(1); const driveChase = HP_DRIVE2 && createChase(cam, camera, _tgtS, fp, surfaceY, gamehooks, player, scene);\n",
    "updateCamera(1);\n"
  ],
  [
    "  v.mounted = true; if (HP_DRIVE2) v.keySteer = v.brakeHold = 0;\n",
    "  v.mounted = true;\n"
  ],
  [
    "  updateVehicle(v, dt, input.forward, HP_DRIVE2 ? mountedSteer(v, dt) : input.right, time, input.touchBrake);\n",
    "  updateVehicle(v, dt, input.forward, input.right, time);\n"
  ],
  [
    "    const tStat = traffic.update(sceneDt, time, pState.pos, trafficView.position, trafficView, rawDt, HP_DRIVE2 ? pState.mounted : null);   // LOD/recovery follow the camera actually rendered.\n",
    "    const tStat = traffic.update(sceneDt, time, pState.pos, trafficView.position, trafficView, rawDt);   // LOD/recovery follow the camera actually rendered.\n"
  ],
  [
    "    else if (cine.active) cine.update(dt); else if (driveChase && pState.mounted) driveChase.update(pState.mounted, dt, performance.now()); else updateCamera(dt);   // đạo diễn lo camera khi bật\n",
    "    else if (cine.active) cine.update(dt); else updateCamera(dt);   // đạo diễn lo camera khi bật\n"
  ],
  [
    "    if (pState.mounted) { if (driveChase) driveChase.mount(null); pState.mounted.mounted = false; pState.mounted = null; player.ride?.(false); player.sit(false); }\n",
    "    if (pState.mounted) { pState.mounted.mounted = false; pState.mounted = null; player.ride?.(false); player.sit(false); }\n"
  ]
];

export function beforeDriveMain(source) {
  for (const [added, prior] of hunks) {
    assert.equal(source.split(added).length, 2, 'one reviewed DRIVE1 main hunk');
    source = source.replace(added, () => prior);
  }
  return source;
}
