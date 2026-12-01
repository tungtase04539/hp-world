// Read-only observations of actual kit packets and uploaded sign instances.
// Serialized into the QA page; no application imports or renderer mutations.
export async function inspectKits() {
  const { xb2chInspect } = await import('/js/gfx/kits/runtime.js');
  const { NIGHT_RULES, nightProbability, nightSample, nightBrightness } = await import('/js/gfx/kits/night.js');
  const s = xb2chInspect(), h = __hp;
  if (!s?.on) return { blocker: 'kits unavailable' };
  const T = h.THREE, c = h._aerialCam || h.camera;
  const frustum = new T.Frustum().setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse));
  const atlas = h.world.shopSignAtlas, anchors = h.world.signAnchor?.at || [];
  const rows = [], unmatched = [], bays = new Map(), hour = h.dayNight.hours;
  if (atlas) for (let cell = 0; cell < atlas.mesh.count; cell++) {
    const index = atlas.lru.owner[cell]; if (index < 0) continue;
    const sign = atlas.signs.get?.(index) ?? atlas.signs[index], anchor = sign && anchors[sign.id], e = anchor && s.records.get(anchor[5]);
    if (!e || !s.runnable.has(e.index) || s.fallback.has(e.index)) {
      unmatched.push({ sign: sign?.id, building: anchor?.[5], reason: !e ? 'not selected' : 'legacy fallback' }); continue;
    }
    const placement = s.signPlacements?.get(index);
    if (!placement) { unmatched.push({ sign: sign.id, building: e.index, reason: 'no matching footprint edge' }); continue; }
    const a = atlas.mesh.instanceMatrix.array, x = a[cell * 16 + 12], y = a[cell * 16 + 13], z = a[cell * 16 + 14];
    const edge = e.rec.footprint[placement.edge];
    const offset = (x - edge[0]) * placement.out[0] + (z - edge[1]) * placement.out[1];
    const point = new T.Vector3(x, y, z), visible = frustum.containsPoint(point);
    const pixel = point.clone().project(c);
    rows.push({ sign: sign.id, building: e.index, cell, edge: placement.edge, offset, visible,
      anchor: [x, y, z], pixel: [(pixel.x + 1) * innerWidth / 2, (1 - pixel.y) * innerHeight / 2] });
  }
  for (const cell of s.loaded.values()) {
    if (cell.lod !== 0) continue;
    for (const entry of cell.packet.entries) {
      const e = s.records.get(entry.index), chunk = entry.emit;
      if (!chunk || !e?.initial || e.level >= 1) continue;
      for (let v = 0; v < chunk.positions.length / 3; v++) {
        const rule = NIGHT_RULES[chunk.kitNight[v * 4]];
        if (!rule?.plugin || chunk.kitWinFB[v * 2] !== 0) continue;
        const bay = chunk.kitWinFB[v * 2 + 1], key = entry.index + ':' + bay;
        const point = new T.Vector3(...chunk.positions.subarray(v * 3, v * 3 + 3));
        if (!frustum.containsPoint(point)) continue;
        const glow = chunk.kitGlow.subarray(v * 4, v * 4 + 4); if (glow[0] > 2.5) continue;
        let probability = nightProbability(hour, rule) * chunk.kitNight[v * 4 + 1];
        if (glow[0] > 1.5) probability = glow[2];
        const random = nightSample(chunk.kitWin[v], 0, bay, hour);
        const lit = nightBrightness(hour) > 0 && glow[1] > 0 && random.draw < probability;
        const row = bays.get(key) || { building: entry.index, bay, plugin: rule.plugin, lit: false, interiorLit: false };
        row.lit ||= lit; row.interiorLit ||= lit && glow[3] < 1.5; bays.set(key, row);
      }
    }
  }
  const ground = [...bays.values()];
  return { signs: { measured: rows.length, rows, over015m: rows.filter(r => Math.abs(r.offset) > .15), unmatched },
    night: { hour, bays: ground.length, lit: ground.filter(r => r.lit).length, rows: ground,
      method: 'Uploaded LOD0 bay attributes in camera frustum; no occlusion claim.' } };
}
