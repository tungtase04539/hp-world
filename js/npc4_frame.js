// Per-controller scratch storage. Preserve insertion order and stable sort ties:
// ordering controls reserved actor slots and therefore must not change.
let mark = Symbol('npc4 frame'), sequence = 0;
export function createActorFrame() {
  const pool = [], candidates = [], ordered = [];
  let generation = 0;
  const add = actor => {
    if (actor[mark] === generation) return;
    actor[mark] = generation; pool.push(actor);
  };
  return {
    local(point, named, previous, cells, cellSize) {
      pool.length = 0;
      if (sequence === Number.MAX_SAFE_INTEGER) { mark = Symbol('npc4 frame'); sequence = 0; }
      generation = ++sequence;
      for (const actor of named) add(actor);
      for (const actor of previous) add(actor);
      const ix = Math.floor(point.x / cellSize), iz = Math.floor(point.z / cellSize);
      for (let dx = -3; dx <= 3; dx++) for (let dz = -3; dz <= 3; dz++) {
        const cell = cells.get(`${ix + dx}:${iz + dz}`);
        if (cell) for (const actor of cell) add(actor);
      }
      return pool;
    },
    select(pool, tier, limit) {
      candidates.length = 0;
      for (const actor of pool) if (actor.open && (actor.interactingNow || actor.inView && actor.camDist < (tier === 0 ? 84 : 144))) candidates.push(actor);
      candidates.sort((a, b) => Number(b.interactingNow) - Number(a.interactingNow) || Number(!!b.namedRef) - Number(!!a.namedRef) || a.camDist - b.camDist);
      candidates.length = Math.min(candidates.length, limit);
      return new Set(candidates);
    },
    order(pool, interacting) {
      if (!interacting) return pool;
      ordered.length = 0;
      for (const actor of pool) ordered.push(actor);
      return ordered.sort((a, b) => Number(b.interactingNow) - Number(a.interactingNow));
    },
    candidates,
  };
}
