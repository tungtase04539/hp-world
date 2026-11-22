// Inspect the final, compacted collider array in the running game.
// Supply the port of a local game server. --legacy selects the rollback for comparison.
import { args, openGame } from './launch.mjs';

const options = args();
const port = Number(options.get('port'));
if (!Number.isInteger(port) || port < 1 || port > 65535) throw Error('Supply --port <local port>');
const legacy = options.has('legacy');
const game = await openGame({port, quality:'lite', seed:22011, blockServiceWorkers:true, extra:'&drive2=' + (legacy ? 0 : 1)});
try {
  if (!game.hpReadyMs) throw Error('The game did not finish loading');
  const result = await game.pg.evaluate(() => {
    const {world, PLAY_RADIUS} = window.__hp;
    function paved(x, z) {
      const height = world.roadNet.surfaceAt(x, z);
      return height > .05 && height < .2;
    }
    if (!paved(-1120, 282)) throw Error('Missing asphalt at the Quang Trung control point');
    function overlaps({x, z, r}) {
      for (let dx = -r; dx <= r; dx += .5) {
        for (let dz = -r; dz <= r; dz += .5) {
          if (dx*dx + dz*dz <= r*r && paved(x+dx, z+dz)) return true;
        }
      }
      return false;
    }
    const active = world.colliders.filter(c => Math.hypot(c.x, c.z) <= PLAY_RADIUS);
    const large = active.filter(c => c.r > 6);
    return {active:active.length, large:large.length, overlaps:large.filter(overlaps).map(({x,z,r}) => ({x,z,r}))};
  });
  console.log(JSON.stringify(result));
  if (!legacy && result.overlaps.length) process.exitCode = 1;
} finally {
  await game.close();
}
