// Inverse of the two PORTSHIP1 world.js hunks, for the existing whole-file provenance chain.
import { beforeDriveWorld } from '../drive2/world_delta.mjs';
import assert from 'node:assert/strict';

const fleetImport = "import { buildPortFleet } from './lm/port_fleet.js';\n";
const fleetCall = `  buildPortFleet(scene, { tier: TIER, ground: groundHeightNoDeck, level: waterLevelAt,
    night: (await import('./daynight.js')).NIGHT_U, solid: lmSolid });
`;
const oldBerths = `  {
    // tàu hàng cập cảng: dò điểm nước sâu ngay ngoài cầu cảng
    let shipZ = quayZ - 70;
    for (let z = quayZ - 20; z > quayZ - 260; z -= 6) {
      if (groundHeightNoDeck(PORT_X - 30, z) < -1.5) { shipZ = z - 20; break; }
    }
    ship(PORT_X - 30, shipZ, 115, 0x24455f, 0xf0f0e8, 0.1);
  }
  ship(6500, 140, 95, 0x555a44, 0xe8e8e0, -0.1);           // tàu ra cửa biển trên sông Cấm
`;

export function beforePortFleet(source) {
  if (source.includes('import { facadeColliders, clearPavedProxies }')) source = beforeDriveWorld(source);
  for (const [added, old] of [[fleetImport, ''], [fleetCall, oldBerths]]) {
    assert.equal(source.split(added).length, 2, 'exactly one reviewed PORTSHIP1 hunk');
    source = source.replace(added, old);
  }
  return source;
}
