// DRIVE1, owner 22/11. Only these exact reviewed replacements may be reversed.
import assert from 'node:assert/strict';

const hunks = [
  [
    "const resolveAll = (p, r = 0.45, vehicle) => {\n  if (!onHighDeck(p)) { world.resolveCollisions(p, r); pushOutNPCs(p, r, vehicle); }\n  if (_trafficRef) _trafficRef.pushOut(p, r, vehicle); world.decks?.pushOutBelow(p, r); world.landmarkCollision?.pushOut(p, r); // NQCOLLIDE3\n",
    "const resolveAll = (p, r = 0.45) => {\n  if (!onHighDeck(p)) { world.resolveCollisions(p, r); pushOutNPCs(p, r); }\n  if (_trafficRef) _trafficRef.pushOut(p, r); world.decks?.pushOutBelow(p, r); world.landmarkCollision?.pushOut(p, r); // NQCOLLIDE3\n"
  ],
  [
    "  scene, (x, z) => surfaceY(x, z, _vehRefY()), groundHeightNoDeck, world.vehicleSpawns, resolveAll, { playRadius: PLAY_RADIUS, onImpact: v => audio.event('collision.vehicle', v.pos),\n",
    "  scene, (x, z) => surfaceY(x, z, _vehRefY()), groundHeightNoDeck, world.vehicleSpawns, resolveAll, { playRadius: PLAY_RADIUS,\n"
  ]
];

export function beforeDriveMain(source) {
  for (const [added, prior] of hunks) {
    assert.equal(source.split(added).length, 2, 'one reviewed DRIVE1 main hunk');
    source = source.replace(added, () => prior);
  }
  return source;
}
