export function pendingShopSigns(stats) {
  return (stats?.pending || 0) + Math.max(0, (stats?.required || 0) - (stats?.resident || 0));
}

export function updateCameraSigns(h) {
  h.world.shopSignAtlas?.update(h.renderer, h._aerialCam || h.camera);
}

// The sign worker delivers raster packets between pumps. Use the same 500 ms
// quiet/fade window as golden capture, including completed prefetch installs.
export async function drainCameraSigns(h, budgetMs) {
  const atlas = h.world.shopSignAtlas;
  if (!atlas) return true;
  const start = performance.now();
  let changed = start, drawn = atlas.stats.drawn;
  while (performance.now() - start < budgetMs) {
    updateCameraSigns(h);
    const now = performance.now();
    if (pendingShopSigns(atlas.stats) || drawn !== atlas.stats.drawn) changed = now;
    if (now - changed >= 500) return true;
    drawn = atlas.stats.drawn;
    await new Promise(resolve => setTimeout(resolve, 16));
  }
  return false;
}
