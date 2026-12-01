// Read the same static collision world the player uses, without moving the
// player. Prefer forward when several camera-relative directions are open.
export async function walkFromSpawn(page) {
  const route = await page.evaluate(() => {
    const {world, surfaceY, pState, cam} = window.__i1QAGame;
    const {x, y, z} = pState.pos;
    const free = (px, pz) => world.isFree(px, pz, 0.45) && !window.__hp.footprints?.blocked(px, pz);
    const directions = [['w', 0], ['d', -Math.PI / 2], ['s', Math.PI], ['a', Math.PI / 2]];
    const paths = directions.map(([key, offset]) => {
      const yaw = cam.yaw + offset;
      let clear = 0, lastX = x, lastZ = z, lastY = y;
      for (let distance = 0.25; distance <= 3; distance += 0.25) {
        const px = x - Math.sin(yaw) * distance, pz = z - Math.cos(yaw) * distance;
        const py = surfaceY(px, pz, lastY);
        if (!free(px, pz) || py <= 0.32 || py < lastY - 1.2 || world.decks?.crossesParapet(lastX, lastZ, px, pz, lastY)) break;
        clear = distance; lastX = px; lastZ = pz; lastY = py;
      }
      return {key, clear};
    });
    const best = paths.reduce((a, b) => b.clear > a.clear ? b : a);
    return {before: {x, z}, cameraYaw: cam.yaw, spawnFree: free(x, z), paths, key: best.key};
  });
  const started = Date.now();
  await page.keyboard.down(route.key);
  let motion;
  try {
    motion = await page.evaluate(({before, key}) => new Promise(resolve => {
      const h = window.__hp, start = performance.now();
      let frames = 0, inputFrames = 0, inputSeconds = 0, lastWithin15s;
      const sample = () => {
        const {x, z} = h.pState.pos;
        return {x, z, distance: Math.hypot(x - before.x, z - before.z), frames, inputFrames, inputSeconds, ms: performance.now() - start};
      };
      const finish = reason => {
        clearTimeout(timer);
        off();
        resolve({reason, lastWithin15s, ...sample()});
      };
      const off = h.hooks.on('frame', dt => {
        frames++;
        const axis = key === 'w' || key === 's' ? h.input.forward : h.input.right;
        if (axis === (key === 'w' || key === 'd' ? 1 : -1)) {
          inputFrames++;
          inputSeconds += dt;
        }
        const point = sample();
        if (point.ms <= 15000) lastWithin15s = point;
        if (inputFrames && point.distance >= 2) finish('distance');
        else if (inputSeconds >= 1.5) finish('input budget');
      });
      const timer = setTimeout(() => finish('wall deadline'), 90000);
    }), route);
  } finally {
    await page.keyboard.up(route.key);
  }
  const after = await page.evaluate(() => ({x: __hp.pState.pos.x, z: __hp.pState.pos.z}));
  const distance = Math.hypot(after.x - route.before.x, after.z - route.before.z);
  return {route, segment: {key: route.key, before: route.before, after, ms: Date.now() - started, motion},
    action: {kind: 'walk', before: route.before, after, distance, pass: motion.reason === 'distance' && distance >= 2}};
}
