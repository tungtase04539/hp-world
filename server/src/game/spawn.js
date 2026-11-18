// game/spawn.js — OWNER: S2. Where a session starts (ARCH §4.6): a returning player at the saved position when it is
// still valid (inside the play disc, on land / a deck — the city data may have changed), else the least crowded of
// the spread spawn points (js/shared/spawns.js) with a small jitter along the street.
// Đợt 2 D2-10 (§2.5): a saved position that is now INSIDE a real building (RB) or a landmark (LM_POLY / LM_PARTS), or
// closer than 1 m to one, is moved to the nearest free spot within the configured radius (id 'relocated'). The footprint
// index is built ONCE at boot by main.js (setFootprints); with no index, or radius 0, the old behaviour is unchanged.
import { SPAWNS, pickSpawn } from '../../../js/shared/spawns.js';
import { inPlayDisc, landOk } from '../../../js/shared/move.js';
import { relocate } from '../../../js/shared/footprints.js';
import { inSite as inNqCampus } from '../../../js/nq/site.js';

export const SPAWN_CROWD_R = 40;   // m: players within this radius count as "near" a spawn point
const CLEAR_M = 1;                 // m: a saved spot must be farther than this from every footprint

// Process-wide index + radius, set by main.js at startup (gateway.js also calls chooseSpawn without them).
let FP = null, FP_RADIUS = 60;
export function setFootprints(fp, radius = 60) { FP = fp; FP_RADIUS = Number.isFinite(radius) ? radius : 60; }

export function savedSpawnOk(x, z) {
  return Number.isFinite(x) && Number.isFinite(z) && inPlayDisc(x, z, -5) && landOk(x, z);
}

// char: {x, z, yaw} | null ; world: World (for crowding) | null → {x, z, yaw, id}
// fp/radius override the process-wide index (tests, and join.js passes them explicitly).
// ch: crowding counts players of THAT channel only (a joiner is placed among the people they will actually see).
export function chooseSpawn(world, char, rand = Math.random, fp = FP, radius = FP_RADIUS, ch = 1) {
  if (char && savedSpawnOk(char.x, char.z)) {
    const yaw = Number.isFinite(char.yaw) ? char.yaw : 0;
    // NQQA2 (18/11/2026): the Ngô Quyền campus is ONE landmark footprint in the index (yard, corridors and all), but it
    // is walkable ground with its own client-side colliders. Without this exemption every fresh session of a player
    // standing anywhere in the school (page reload, a second device, a server restart, a resume lease that expired) was
    // 'relocated' 2–44 m to the nearest spot OUTSIDE the campus boundary — often behind the school, not at the gate.
    if (!fp || !(radius > 0) || fp.free(char.x, char.z, CLEAR_M) || inNqCampus(char.x, char.z)) return { x: char.x, z: char.z, yaw, id: 'saved' };
    const p = relocate(fp, char.x, char.z, radius);
    if (p) return { x: p.x, z: p.z, yaw, id: 'relocated' };
    // no free spot within the radius → the ordinary spawn point (never leave the player inside a wall)
  }
  const counts = world ? world.countNear(SPAWNS, SPAWN_CROWD_R, ch) : null;
  const p = pickSpawn(counts, rand);
  return { x: p.x, z: p.z, yaw: p.yaw, id: p.id };
}


// Quest onboarding selects a public station only for characters without a saved
// position. Meet/place intent and returning players retain the existing rules.
export function chooseQuest3Spawn(world, char, station, enabled, rand = Math.random, fp = FP, radius = FP_RADIUS) {
  if (enabled === true && !char && station?.reachable === true && station.public === true && savedSpawnOk(station.x, station.z)) {
    const free = !fp || fp.free(station.x, station.z, CLEAR_M);
    const point = free ? station : relocate(fp, station.x, station.z, 12);
    if (point && savedSpawnOk(point.x, point.z) && Math.hypot(point.x - station.x, point.z - station.z) <= 12)
      return { x: point.x, z: point.z, yaw: 0, id: 'tutorial_station' };
  }
  return chooseSpawn(world, char, rand, fp, radius);
}
