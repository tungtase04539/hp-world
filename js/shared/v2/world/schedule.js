import { freezeData, ruleError, ruleFunction } from '../econ.js';
import { GAME_DAY_S, V2_CLOCK_EPOCH_MS, gameTime, gameHourFloat } from '../clock.js';
import { validNow, mod, pathMeasure, pathPoint } from './geo.js';

const error = code => ruleError(code);
const routeOf = (tables, id) => tables?.transit?.routes?.find(r => r.id === id);
const finitePositive = n => Number.isFinite(n) && n > 0;

/** One canonical cycle. Low tiers only select indices; this plan never rephases. */
export const busPlan = ruleFunction((tables, routeId) => {
  const route = routeOf(tables, routeId), geo = tables?.transit_geo?.routes?.find(r => r.id === routeId);
  const count = tables?.world_v2?.busesPerRoute?.[routeId], config = tables?.world_v2?.bus;
  if (!route || !geo || !Number.isSafeInteger(count) || count < 1 || !Array.isArray(route.stops) || route.stops.length < 2 || new Set(route.stops).size !== route.stops.length || !finitePositive(route.headwayGameMinutes) || !finitePositive(config?.dwellS) || !finitePositive(config?.rampS) || config?.run24Hours !== true) return error('invalid_bus_route');
  const measure = pathMeasure(geo.drivePath);
  if (measure.ok === false || Math.hypot(geo.drivePath[0][0] - geo.drivePath.at(-1)[0], geo.drivePath[0][1] - geo.drivePath.at(-1)[1]) > 1e-6 || !Array.isArray(geo.halts) || geo.halts.length !== route.stops.length) return error('invalid_bus_geometry');
  const arcs = geo.halts.map(h => h.haltArcM);
  if (geo.halts.some((h, i) => h.stopId !== route.stops[i] || !Number.isFinite(arcs[i]) || arcs[i] < 0 || arcs[i] >= measure.lengthM || (i === 0 ? arcs[i] !== 0 : arcs[i] <= arcs[i - 1]))) return error('invalid_bus_halts');
  const headwayS = route.headwayGameMinutes * (GAME_DAY_S / 24) / 60;
  const cycleS = count * headwayS, driveS = cycleS - route.stops.length * config.dwellS;
  const cruiseMs = measure.lengthM / driveS;
  if (!(driveS > 0) || !Number.isFinite(cruiseMs) || cruiseMs < 5 || cruiseMs > 9.5) return error('invalid_bus_cruise');
  let departureOffsetS = 0;
  const segments = [];
  for (let i = 0; i < route.stops.length; i++) {
    const j = (i + 1) % route.stops.length, toArcM = j ? arcs[j] : measure.lengthM;
    const distanceM = toArcM - arcs[i];
    // Derive every duration from its arc share. The last dwell ends at C exactly.
    const arrivalOffsetS = i === route.stops.length - 1 ? cycleS - config.dwellS : departureOffsetS + distanceM / cruiseMs;
    const durationS = arrivalOffsetS - departureOffsetS;
    if (!(distanceM > 0) || durationS < 2 * config.rampS) return error('impossible_bus_segment');
    const peakMs = distanceM / (durationS - config.rampS);
    if (!finitePositive(peakMs)) return error('impossible_bus_segment');
    segments.push({ fromStopId: route.stops[i], toStopId: route.stops[j], fromArcM: arcs[i], toArcM,
      distanceM, durationS, departureOffsetS, arrivalOffsetS, departureNextS: arrivalOffsetS + config.dwellS, peakMs });
    departureOffsetS = arrivalOffsetS + config.dwellS;
  }
  return freezeData({ ok: true, routeId, count, headwayS, cycleS, driveS, lengthM: measure.lengthM,
    cruiseMs, dwellS: config.dwellS, rampS: config.rampS, measure, segments });
});

const atBusPhase = (plan, busIndex, nowMs) => {
  const elapsedS = (nowMs - V2_CLOCK_EPOCH_MS) / 1000;
  const phaseS = mod(elapsedS - busIndex * plan.headwayS, plan.cycleS);
  const i = plan.segments.findIndex(s => phaseS < s.departureNextS);
  const segment = plan.segments[i < 0 ? plan.segments.length - 1 : i];
  let arcM, speedMs, phase, stopId, nextStopId;
  if (phaseS < segment.arrivalOffsetS) {
    const t = phaseS - segment.departureOffsetS, r = plan.rampS, v = segment.peakMs;
    let distanceM;
    if (t < r) { distanceM = v * t * t / (2 * r); speedMs = v * t / r; }
    else if (t < segment.durationS - r) { distanceM = v * (t - r / 2); speedMs = v; }
    else { const remaining = segment.durationS - t; distanceM = segment.distanceM - v * remaining * remaining / (2 * r); speedMs = v * remaining / r; }
    arcM = mod(segment.fromArcM + distanceM, plan.lengthM);
    phase = 'drive'; stopId = null; nextStopId = segment.toStopId;
  } else {
    arcM = mod(segment.toArcM, plan.lengthM); speedMs = 0; phase = 'dwell'; stopId = segment.toStopId;
    const nextIndex = (plan.segments.indexOf(segment) + 1) % plan.segments.length;
    nextStopId = plan.segments[nextIndex].toStopId;
  }
  return freezeData({ routeId: plan.routeId, busIndex, ...pathPoint(plan.measure, arcM), phase, stopId, nextStopId, arcM, speedMs });
};

export const busStateAt = ruleFunction((tables, routeId, busIndex, nowMs) => {
  if (!validNow(nowMs)) return error('invalid_time');
  const plan = busPlan(tables, routeId); if (plan.ok === false) return plan;
  if (!Number.isSafeInteger(busIndex) || busIndex < 0 || busIndex >= plan.count) return error('invalid_bus_index');
  return atBusPhase(plan, busIndex, nowMs);
});

export const busesFor = ruleFunction((tables, tier) => {
  if (!Number.isSafeInteger(tier) || tier < 0 || tier > 3) return error('invalid_tier');
  if (!Array.isArray(tables?.transit?.routes)) return error('invalid_bus_routes');
  const result = [];
  for (const route of tables.transit.routes) {
    const plan = busPlan(tables, route.id); if (plan.ok === false) return plan;
    const indices = tier <= 1 ? [0, 2, 4].filter(k => k < plan.count) : Array.from({ length: plan.count }, (_, k) => k);
    for (const busIndex of indices) result.push({ routeId: route.id, busIndex });
  }
  return freezeData(result);
});

/** First mathematical arrival >= now for each selected bus. A bus currently
 * dwelling is exposed by busStateAt, independently of these future arrivals.
 */
export const nextArrivals = ruleFunction((tables, stopId, nowMs, tier = 3) => {
  if (!validNow(nowMs)) return error('invalid_time');
  if (typeof stopId !== 'string' || !tables?.transit?.positions?.some(s => s.id === stopId && s.kind === 'bus_stop')) return error('unknown_stop');
  const buses = busesFor(tables, tier); if (!Array.isArray(buses)) return buses;
  const elapsedS = (nowMs - V2_CLOCK_EPOCH_MS) / 1000, arrivals = [];
  for (const bus of buses) {
    const plan = busPlan(tables, bus.routeId), segment = plan.segments.find(s => s.toStopId === stopId);
    if (!segment) continue;
    const offset = bus.busIndex * plan.headwayS + segment.arrivalOffsetS;
    const cycle = Math.ceil((elapsedS - offset) / plan.cycleS);
    const arrivalMs = V2_CLOCK_EPOCH_MS + (offset + cycle * plan.cycleS) * 1000;
    arrivals.push({ ...bus, arrivalMs, departureMs: arrivalMs + plan.dwellS * 1000 });
  }
  arrivals.sort((a, b) => a.arrivalMs - b.arrivalMs || (a.routeId < b.routeId ? -1 : a.routeId > b.routeId ? 1 : a.busIndex - b.busIndex));
  return freezeData(arrivals);
});

export const ferryPlan = ruleFunction(tables => {
  const s = tables?.world_v2?.ferryService, route = tables?.transit?.ferry?.route;
  if (!s || s.boats !== 2 || !finitePositive(s.cruiseMs) || !finitePositive(s.dockS) || !finitePositive(s.crossingS) || !Number.isFinite(s.openGameHour) || !Number.isFinite(s.closeGameHour) || s.openGameHour < 0 || s.closeGameHour > 24 || s.openGameHour >= s.closeGameHour || !Array.isArray(route) || route.length < 2) return error('invalid_ferry_service');
  const measure = pathMeasure(route); if (measure.ok === false) return measure;
  const openS = s.openGameHour * GAME_DAY_S / 24, closeS = s.closeGameHour * GAME_DAY_S / 24;
  const departureEveryS = s.crossingS + s.dockS;
  const departureCount = Math.floor((closeS - openS - s.crossingS) / departureEveryS) + 1;
  if (departureCount < 1) return error('invalid_ferry_service');
  return freezeData({ ok: true, openS, closeS, crossingS: s.crossingS, dockS: s.dockS, departureEveryS,
    departureCount, lastDepartureS: openS + (departureCount - 1) * departureEveryS,
    lastArrivalS: openS + (departureCount - 1) * departureEveryS + s.crossingS,
    lengthM: measure.lengthM, designCruiseMs: s.cruiseMs, actualCruiseMs: measure.lengthM / s.crossingS, measure });
});

export const ferryStateAt = ruleFunction((tables, boatIndex, nowMs) => {
  if (!validNow(nowMs)) return error('invalid_time');
  if (boatIndex !== 0 && boatIndex !== 1) return error('invalid_boat_index');
  const p = ferryPlan(tables); if (p.ok === false) return p;
  const time = gameTime(nowMs), phaseS = gameHourFloat(nowMs) * GAME_DAY_S / 24;
  const dayStartMs = V2_CLOCK_EPOCH_MS + time.day * GAME_DAY_S * 1000;
  // Preserve the last reached pier across midnight, even for edited service
  // data with an odd count of crossings. The defaults make 38 crossings/day.
  const startSide = mod(boatIndex + time.day * p.departureCount, 2);
  let side = startSide, phase, departureS, departureDay = time.day, progress = 0;
  if (phaseS < p.openS) { phase = 'moored'; departureS = p.openS; }
  else if (phaseS >= p.lastArrivalS) {
    side = mod(startSide + p.departureCount, 2); phase = 'moored'; departureS = p.openS; departureDay++;
  } else {
    const trip = Math.min(p.departureCount - 1, Math.floor((phaseS - p.openS) / p.departureEveryS));
    const departure = p.openS + trip * p.departureEveryS, elapsed = phaseS - departure;
    side = mod(startSide + trip, 2);
    if (elapsed < p.crossingS) { phase = 'crossing'; progress = elapsed / p.crossingS; departureS = departure; }
    else { side = 1 - side; phase = 'docked'; departureS = departure + p.departureEveryS; }
  }
  const crossing = phase === 'crossing', pier = side ? 'north' : 'south', nextPier = side ? 'south' : 'north';
  const arcM = (side ? 1 - progress : progress) * p.lengthM;
  const pose = pathPoint(p.measure, arcM, false);
  const yaw = side ? Math.atan2(-Math.sin(pose.yaw), -Math.cos(pose.yaw)) : pose.yaw;
  return freezeData({ boatIndex, x: pose.x, z: pose.z, yaw, phase, pier: crossing ? null : pier,
    nextPier, departureMs: dayStartMs + (departureDay - time.day) * GAME_DAY_S * 1000 + departureS * 1000 });
});

export const ferryDockedAt = ruleFunction((tables, pier, nowMs) => {
  if (!validNow(nowMs)) return error('invalid_time');
  if (!['south', 'north'].includes(pier)) return error('invalid_pier');
  for (const index of [0, 1]) {
    const state = ferryStateAt(tables, index, nowMs); if (state.ok === false) return state;
    if (state.phase === 'docked' && state.pier === pier) return state;
  }
  return null;
});
