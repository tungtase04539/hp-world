await import('./net/register.mjs');
const { default: test } = await import('node:test');
const { default: assert } = await import('node:assert/strict');
const { existsSync, readFileSync } = await import('node:fs');
const { spawnSync } = await import('node:child_process');
const { clampY, Y_MAX, onBridge } = await import('../js/shared/move.js');
const { MODE, VALIDATE } = await import('../js/shared/constants.js');
const { STAND_ZONES } = await import('../js/shared/stand_zones.js');
const hooks = await import('../js/gamehooks.js');
const { t } = await import('../js/i18n.js');
// Build the production landmark/terraces; no saved seat or height substitute.
async function buildStadium() {
  const { makeDeckIndex } = await import('../js/bridges.js');
  const { makeCtx, TARGETS } = await import('../js/lm/index.js');
  const { groundHeightNoDeck, groundHeight } = await import('../js/terrain.js');
  const mod = (await import('../js/lm/svd_lachtray.js')).default;
  const decks = makeDeckIndex([]), world = { decks, lmMasses: [], facadeMats: [] };
  const { k, pend } = makeCtx('svd_lachtray', TARGETS.svd_lachtray, { world, LAND_H: 2, groundHeightNoDeck }, null);
  await mod.build(k);
  for (const spec of pend.terraces) decks.addTerrace(spec);
  world.lmProc = { seats: { svd_lachtray: mod.seats } };
  return { world, decks, pend, rows: mod.seats, groundHeight };
}

function slotsOf(rows) {
  const slots = [];
  for (const row of rows) {
    const dx = row.b[0] - row.a[0], dz = row.b[1] - row.a[1], length = Math.hypot(dx, dz);
    for (let i = 0; i <= Math.floor((length + 1e-8) / row.pitch); i++) {
      const f = length ? i * row.pitch / length : 0;
      slots.push({ x: row.a[0] + dx * f, z: row.a[1] + dz * f, row, i });
    }
  }
  return slots;
}

// Four-neighbour walk graph. Every edge is <= .35 m, uses the production deck
// step-up query, the 1.2 m drop/parapet rule and the solid-under-stand push-out.
function walkGraph(stadium) {
  const { decks, groundHeight } = stadium, step = .35;
  const x0 = 611.1, z0 = 535.65, nx = 595, nz = 600;
  const height = new Float32Array(nx * nz).fill(NaN), queue = new Int32Array(nx * nz);
  const surface = (x, z, ref) => Math.max(groundHeight(x, z), decks.yAt(x, z, ref));
  function tryMove(p, x, z) {
    const y = surface(x, z, p.y);
    if (y < surface(p.x, p.z, p.y) - 1.2 || y > p.y + 1.2 + 1e-7 || decks.crossesParapet(p.x, p.z, x, z, p.y)) return null;
    const q = { x, z, y: p.y };
    decks.pushOutBelow(q, .45);
    if (Math.hypot(q.x - x, q.z - z) > .001) return null;
    return { x, z, y };
  }
  const gate = { x: 626.5, z: 739.7, y: 2 };
  const ix = Math.round((gate.x - x0) / step), iz = Math.round((gate.z - z0) / step), start = iz * nx + ix;
  const first = tryMove(gate, x0 + ix * step, z0 + iz * step);
  if (!first) throw Error('LTSTADb gate is disconnected');
  height[start] = first.y; queue[0] = start;
  let head = 0, tail = 1;
  while (head < tail) {
    const index = queue[head++], cx = index % nx, cz = Math.floor(index / nx);
    const p = { x: x0 + cx * step, z: z0 + cz * step, y: height[index] };
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const ax = cx + dx, az = cz + dz;
      if (ax < 0 || az < 0 || ax >= nx || az >= nz) continue;
      const next = az * nx + ax;
      if (Number.isFinite(height[next])) continue;
      const q = tryMove(p, x0 + ax * step, z0 + az * step);
      if (!q) continue;
      height[next] = q.y; queue[tail++] = next;
    }
  }
  function reachable(slot) {
    const ix = Math.floor((slot.x - x0) / step), iz = Math.floor((slot.z - z0) / step);
    for (let dx = 0; dx <= 1; dx++) for (let dz = 0; dz <= 1; dz++) {
      const ax = ix + dx, az = iz + dz, y = height[az * nx + ax];
      if (!Number.isFinite(y)) continue;
      let p = { x: x0 + ax * step, z: z0 + az * step, y };
      const from = p, n = Math.ceil(Math.hypot(slot.x - p.x, slot.z - p.z) / step);
      for (let i = 1; p && i <= n; i++) p = tryMove(p, from.x + (slot.x - from.x) * i / n, from.z + (slot.z - from.z) * i / n);
      if (p && Math.abs(p.y - slot.row.y) <= .02) return true;
    }
    return false;
  }
  return { reachable, tryMove, visited: tail, step, gate };
}

function makeContext(world, slot) {
  return { world, pState: { pos: { x: slot.x, y: slot.row.y, z: slot.z }, yaw: 0, mounted: null, sit: false, onGround: true, vy: 0 },
    input: { forward: 0, right: 0, jump: false }, interior: { active: false }, home: { active: false }, player: { sit() {} } };
}

const stadium = await buildStadium(), slots = slotsOf(stadium.rows);
const topSlot = stand => slots.filter(s => s.row.stand === stand).sort((a, b) => b.row.y - a.row.y)[0];
// Absence is an assertion failure on BASE, never an import crash or skip.
const seatModule = existsSync(new URL('../js/ui/stand_seat.js', import.meta.url)) ? await import('../js/ui/stand_seat.js') : null;
const offer = ctx => hooks.interactions(ctx.pState.pos, ctx).find(it => it.kind === 'stand-seat');
const standing = ctx => hooks.interactions(ctx.pState.pos, ctx).find(it => it.kind === 'stand-seat-up');
function apply(ctx, p) {
  assert.ok(p, 'LTSTADb stand pose is missing');
  Object.assign(ctx.pState.pos, { x: p.x, z: p.z, y: p.y });
  ctx.pState.sit = p.sit; ctx.pState.yaw = p.yaw;
}

test('LTSTADb server keeps W top-row y', () => {
  const { x: sx, z: sz, row: { y: rowY } } = topSlot('W');
  const y = clampY(sx, sz, rowY, MODE.WALK);
  console.log('LTSTADB_CLAMP ' + JSON.stringify({ sx, sz, rowY, y }));
  assert.ok(Math.abs(y - rowY) < 0.01, 'LTSTADb clampY sinks stand player: ' + y);
});

test('LTSTADb every stand has >=95% reachable and sittable slots from the gate', () => {
  assert.ok(seatModule, 'LTSTADb stand_seat module is missing');
  const graph = walkGraph(stadium), ctx = makeContext(stadium.world, slots[0]);
  const dispose = seatModule.init(ctx), result = {};
  try {
    for (const stand of ['W', 'E', 'NW', 'SE']) {
      let reachable = 0, sittable = 0, both = 0, maxYaw = 0;
      const group = slots.filter(s => s.row.stand === stand);
      for (const slot of group) {
        Object.assign(ctx.pState.pos, { x: slot.x, z: slot.z, y: slot.row.y });
        const canReach = graph.reachable(slot); if (canReach) reachable++;
        const sit = offer(ctx); if (!sit) continue;
        assert.equal(sit.label, t('ctxSit'));
        assert.ok(Math.abs(sit.d - Math.hypot(slot.x - ctx.pState.pos.x, slot.z - ctx.pState.pos.z)) < 1e-7);
        sit.run(ctx);
        const pose = hooks.pose(ctx); apply(ctx, pose);
        assert.ok(Math.abs(pose.x - slot.x) < .001 && Math.abs(pose.z - slot.z) < .001);
        assert.ok(Math.abs(pose.y - (slot.row.y - .44)) < .01); assert.equal(pose.sit, true);
        assert.equal(pose.yaw, slot.row.yaw);
        const yaw = Math.atan2(727.33 - slot.x, 627.805 - slot.z), delta = Math.abs(Math.atan2(Math.sin(pose.yaw - yaw), Math.cos(pose.yaw - yaw)));
        maxYaw = Math.max(maxYaw, delta * 180 / Math.PI); assert.ok(delta <= Math.PI / 12, stand + ' faces pitch centre');
        const up = standing(ctx); assert.ok(up); assert.equal(up.label, t('ctxStand')); up.run(ctx);
        assert.equal(hooks.pose(ctx), null); assert.equal(ctx.pState.sit, false);
        assert.ok(Math.abs(ctx.pState.pos.y - slot.row.y) < .01);
        assert.ok(Math.abs(stadium.decks.yAt(slot.x, slot.z, ctx.pState.pos.y) - ctx.pState.pos.y) < .02);
        sittable++; if (canReach) both++;
      }
      result[stand] = { slots: group.length, reachable, sittable, both, reachablePct: 100 * reachable / group.length, sittablePct: 100 * sittable / group.length, bothPct: 100 * both / group.length, maxYaw };
      assert.ok(both >= group.length * .95, stand + ' reachable AND sittable: ' + JSON.stringify(result[stand]));
    }
    console.log('LTSTADB_SEATS ' + JSON.stringify({ visited: graph.visited, step: graph.step, gate: graph.gate, stands: result }));
  } finally { dispose?.(); }
});

test('LTSTADb offers obey distance/height and yield to mount, bench, interior and late/off module', () => {
  assert.ok(seatModule, 'LTSTADb stand_seat module is missing');
  const slot = topSlot('W'), ctx = makeContext({}, slot), dispose = seatModule.init(ctx);
  try {
    assert.equal(offer(ctx), undefined);
    ctx.world = stadium.world; assert.ok(offer(ctx), 'late build');
    const synthetic = { ...slot.row, a: [slot.x, slot.z], b: [slot.x + .5, slot.z] };
    ctx.world = { decks: stadium.decks, lmProc: { seats: { late: [synthetic] } } };
    ctx.pState.pos.z += .9; assert.ok(Math.abs(offer(ctx).d - .9) < 1e-8);
    ctx.pState.pos.z += .11; assert.equal(offer(ctx), undefined); ctx.pState.pos.z = slot.z;
    ctx.pState.pos.y = slot.row.y + .61; assert.equal(offer(ctx), undefined); ctx.pState.pos.y = slot.row.y;
    for (const [host, key, value] of [[ctx.pState, 'mounted', {}], [ctx.pState, 'sit', true], [ctx.pState, 'ride', {}], [ctx.interior, 'active', true], [ctx.home, 'active', true]]) {
      const old = host[key]; host[key] = value; assert.equal(offer(ctx), undefined, key); host[key] = old;
    }
    const stale = offer(ctx); ctx.world.lmProc = undefined; stale.run(ctx);
    assert.equal(hooks.pose(ctx), null, 'stale offer cannot sit after module is off');
    assert.equal(offer(ctx), undefined);
  } finally { dispose?.(); }
});

test('LTSTADb move, jump, mount, teleport, respawn and interior release the local slot', () => {
  assert.ok(seatModule, 'LTSTADb stand_seat module is missing');
  const slot = topSlot('E');
  for (const trigger of ['move', 'strafe', 'jump', 'mount', 'teleport', 'respawn', 'interior', 'off']) {
    const ctx = makeContext(stadium.world, slot), dispose = seatModule.init(ctx);
    try {
      offer(ctx).run(ctx); apply(ctx, hooks.pose(ctx));
      if (trigger === 'move') ctx.input.forward = .1;
      if (trigger === 'strafe') ctx.input.right = -.1;
      if (trigger === 'jump') ctx.input.jump = true;
      if (trigger === 'mount') { ctx.pState.mounted = {}; hooks.emit('mount', ctx.pState.mounted); }
      if (trigger === 'teleport') Object.assign(ctx.pState.pos, { x: 626.5, z: 739.7, y: 2 });
      if (trigger === 'respawn') ctx.pState.pos.y = 2;
      if (trigger === 'interior') ctx.interior.active = true;
      if (trigger === 'off') ctx.world = {};
      assert.equal(hooks.pose(ctx), null, trigger); assert.equal(ctx.pState.sit, false, trigger);
      if (!['mount', 'teleport', 'respawn'].includes(trigger)) assert.ok(Math.abs(ctx.pState.pos.y - slot.row.y) < .01, trigger + ' tread');
      if (trigger === 'teleport') assert.deepEqual(ctx.pState.pos, { x: 626.5, z: 739.7, y: 2 });
      if (trigger === 'respawn') assert.equal(ctx.pState.pos.y, 2);
    } finally { dispose?.(); }
  }
});

test('LTSTADb loads without DOM/workers and releases on interior entry without an outdoor frame', () => {
  assert.ok(seatModule, 'LTSTADb stand_seat module is missing');
  const loaded = spawnSync(process.execPath, ['--input-type=module', '-e', "delete globalThis.document; delete globalThis.window; delete globalThis.Worker; await import('./js/ui/stand_seat.js');"], { cwd: new URL('../', import.meta.url), encoding: 'utf8', timeout: 30000 });
  assert.equal(loaded.status, 0, loaded.stdout + loaded.stderr);
  const previous = globalThis.window, events = new EventTarget(); globalThis.window = events;
  const slot = topSlot('W'), ctx = makeContext(stadium.world, slot), dispose = seatModule.init(ctx);
  try {
    offer(ctx).run(ctx); apply(ctx, hooks.pose(ctx)); ctx.interior.active = true;
    events.dispatchEvent(new Event('hp3d:interior:entered'));
    assert.equal(ctx.pState.sit, false); assert.equal(ctx.pState.pos.y, slot.row.y);
    assert.equal(hooks.pose(ctx), null);
    ctx.interior.active = false; offer(ctx).run(ctx); apply(ctx, hooks.pose(ctx));
    const staleUp = standing(ctx); Object.assign(ctx.pState.pos, { x: 626.5, z: 739.7, y: 2 }); staleUp.run(ctx);
    assert.deepEqual(ctx.pState.pos, { x: 626.5, z: 739.7, y: 2 });
  } finally { dispose?.(); globalThis.window = previous; }
});

test('LTSTADb real world footSurfaceY keeps remote SIT feet on every tread', async () => {
  // Query suffix bypasses only the register's world substitute, keeping the real
  // production function and shared DECKS, not a copy of its implementation.
  const { MeshoptDecoder } = await import('three/addons/libs/meshopt_decoder.module.js');
  const useWorkers = MeshoptDecoder.useWorkers;
  let world;
  try {
    // The pure height query never decodes GLBs. Suppress only the asset module's
    // eager browser decoder pool while loading the real world exports in Node.
    MeshoptDecoder.useWorkers = null;
    world = await import('../js/world.js?ltstadb-real');
  } finally { MeshoptDecoder.useWorkers = useWorkers; }
  for (const spec of stadium.pend.terraces) world.DECKS.addTerrace(spec);
  for (const slot of slots) assert.ok(Math.abs(world.footSurfaceY(slot.x, slot.z, slot.row.y - .44) - slot.row.y) <= .02, slot.row.stand + ' remote foot surface');
  const source = readFileSync(new URL('../js/net/remote_avatars.js', import.meta.url), 'utf8');
  assert.match(source, /else if \(m === MODE\.SIT\) py = fY\(a\.x, a\.z, a\.gref\);/);
});

test('LTSTADb top-row WALK/RUN/AIR/SIT band, outside band, lower bound, NaN, ceiling and BOAT', () => {
  const inside = (x, z, ring) => { let yes = false; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const a = ring[j], b = ring[i]; if ((a[1] > z) !== (b[1] > z) && x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0]) yes = !yes; } return yes; };
  for (const stand of ['W', 'E', 'NW', 'SE']) {
    const s = topSlot(stand), zone = STAND_ZONES.find(z => z.id === stand), g = stadium.groundHeight(s.x, s.z);
    for (const mode of [MODE.WALK, MODE.RUN, MODE.AIR, MODE.SIT]) {
      for (const y of [s.row.y, s.row.y - .44]) assert.ok(Math.abs(clampY(s.x, s.z, y, mode) - y) < .01, stand + ' ' + mode);
      assert.equal(clampY(s.x, s.z, -10, mode), Math.max(0, g - VALIDATE.Y_TOL_M));
      assert.equal(clampY(s.x, s.z, NaN, mode), g);
      assert.equal(clampY(s.x, s.z, 1000, mode), Math.min(Y_MAX, zone.yMax + VALIDATE.Y_TOL_M));
    }
    // Pick a point exactly 3 m outward from an edge, outside every stand/bridge.
    let outside;
    for (let i = 0; !outside && i < zone.ring.length; i++) {
      const a = zone.ring[i], b = zone.ring[(i + 1) % zone.ring.length], len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      for (const sign of [-1, 1]) { const x = (a[0] + b[0]) / 2 + sign * 3 * (b[1] - a[1]) / len, z = (a[1] + b[1]) / 2 - sign * 3 * (b[0] - a[0]) / len;
        if (!STAND_ZONES.some(q => inside(x, z, q.ring)) && !onBridge(x, z)) { outside = { x, z }; break; }
      }
    }
    assert.ok(outside); assert.equal(clampY(outside.x, outside.z, s.row.y, MODE.WALK), stadium.groundHeight(outside.x, outside.z) + VALIDATE.Y_TOL_M);
    assert.equal(clampY(s.x, s.z, s.row.y, MODE.BOAT), 2 + VALIDATE.Y_TOL_M);
    assert.equal(clampY(s.x, s.z, -10, MODE.BOAT), 0); assert.equal(clampY(s.x, s.z, NaN, MODE.BOAT), 0);
  }
});

test('LTSTADb validator accepts MODE.SIT without a bench claim or protocol extension', async () => {
  const { Validator, vehicleAllowed } = await import('../server/src/game/validate.js');
  const s = topSlot('W'), v = new Validator();
  assert.equal(vehicleAllowed(null, null, {}, MODE.SIT, 0), true);
  v.reset(s.x, s.z, MODE.WALK, 1000, false);
  for (let i = 0; i < 12; i++) {
    const r = v.onState(1000 + i * 200, s.x, s.z, MODE.SIT, 1000 + i * 200, true);
    assert.equal(r.accepted, true); assert.equal(r.violation, 0); assert.equal(r.correct, 0);
  }
  assert.equal(v.corrections, 0); assert.equal(v.points, 0);
});
