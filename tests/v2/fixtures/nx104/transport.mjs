import {fixture as transportGeometry} from '../../helpers/g5g_fixture.mjs';
import {truckRules} from '../../../../js/shared/v2/jobs/transport/xe_tai.js';
import {SPEED, ACCEL} from '../../../../js/shared/constants.js';

const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
const point = p => Array.isArray(p) ? {x: p[0], z: p[1]} : {x: p.x, z: p.z};
const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

// A physical recording on the REAL composed table/route. A 1 s sample is
// telemetry, not a claimed human reaction. Hands/meter/straps/drops are inputs.
// Each segment starts and ends at rest; integrate its endpoint speeds exactly.
function driveRecording(task, table, minimumS) {
  const events = [];
  let atMs = 0, pose = {...task.initialObservation};
  const tel = (next = pose) => {
    const previousTel = events.findLast(e => e.kind === 'tel');
    atMs += 1000; pose = {...pose, ...next};
    events.push({atMs, reactionMs: atMs - (previousTel?.atMs ?? 0), kind: 'tel',
      payload: {x: pose.x, z: pose.z, v: pose.v, h: pose.h}});
  };
  const beat = (kind, payload) => {
    atMs += 1000; events.push({atMs, reactionMs: 321, kind, payload}); tel();
  };
  const turn = target => {
    const limit = Math.PI / 3;
    while (Math.abs(wrap(target - pose.h)) > 1e-10) {
      const delta = wrap(target - pose.h);
      const next = wrap(pose.h + Math.sign(delta) * Math.min(Math.abs(delta), limit));
      const mid = pose.h + wrap(next - pose.h) / 2;
      // Creep through the turn; this is moving evidence with a measured bearing,
      // not a stationary sample whose heading jumps beyond its separate bound.
      tel({x: pose.x + .1 * Math.sin(mid), z: pose.z + .1 * Math.cos(mid), h: next, v: .1});
    }
  };
  const drive = points => {
    for (const target of points.map(point)) {
      const from = {...pose}, length = distance(from, target);
      if (length < 1e-7) continue;
      const h = Math.atan2(target.x - from.x, target.z - from.z); turn(h);
      const origin = {...pose}, actualLength = distance(origin, target);
      const actualHeading = Math.atan2(target.x - origin.x, target.z - origin.z);
      const speed = Math.min(task.vmax ?? (task.vehicleKind === 'car' ? SPEED.car : SPEED.moto), 12) * .95;
      const vehicle = task.vehicleKind === 'motorbike' ? 'moto' : task.vehicleKind;
      const acceleration = (ACCEL[vehicle] ?? ACCEL.small_truck) * .8;
      let count = Math.max(3, Math.ceil(actualLength / speed)), weights, scale;
      // Accelerate, cruise and brake on each real segment. Increase duration
      // until both the shared speed and acceleration limits are respected.
      for (;;) {
        const ramp = Math.min(Math.floor(count / 2), Math.ceil(speed / acceleration));
        weights = Array.from({length: count + 1}, (_, i) => Math.min(i, count - i, ramp));
        const integral = weights.reduce((sum, v, i) => sum + (i ? (weights[i - 1] + v) / 2 : 0), 0);
        scale = actualLength / integral;
        if (Math.max(...weights) * scale <= speed && scale <= acceleration) break;
        count++;
      }
      let travelled = 0;
      for (let i = 1; i <= count; i++) {
        travelled += (weights[i - 1] + weights[i]) / 2 * scale;
        tel({x: origin.x + (target.x - origin.x) * travelled / actualLength,
          z: origin.z + (target.z - origin.z) * travelled / actualLength,
          h: actualHeading, v: i === count ? 0 : weights[i] * scale});
      }
    }
    tel({v: 0});
  };
  const until = t => { while (atMs < t) tel({v: 0}); };
  tel();
  if (['xe_om', 'taxi'].includes(task.jobId)) {
    const pickupIndex = task.route.points.findIndex(p => distance(point(p), task.pickup) < 1e-7);
    if (pickupIndex < 0) throw Error('NX104 missing pickup in route');
    drive(task.route.points.slice(0, pickupIndex + 1));
    const hand = (item, action) => beat('hand', {targetId: task.passengerId, item, action});
    if (task.jobId === 'xe_om') hand('helmet', 'give');
    hand('passenger', 'board');
    if (task.jobId === 'taxi') beat('meter', {on: true});
    drive(task.rideRoute.points);
    if (task.jobId === 'taxi') beat('meter', {on: false});
    hand('passenger', 'alight');
  } else if (task.jobId === 'giao_hang') {
    const order = task.route.order;
    for (const [i, leg] of task.route.legs.entries()) {
      drive(leg.points);
      const stop = task.stops.find(s => s.id === leg.stopId);
      drive([stop.door]);
      until((stop.windowS[0] + 1) * 1000);
      beat('drop', {stopId: stop.id, frontId: stop.frontId, ...(i ? {} : {order})});
    }
  } else {
    for (const strapId of task.straps) beat('tie', {strapId, action: 'tighten'});
    drive(task.route.points);
  }
  until(Math.ceil(minimumS * 1000) + 2000); tel({v: 0});
  return events;
}

export function transportFixture(plugin, tables) {
  const seed = ['xe_om', 'taxi'].includes(plugin.id) ? 36 : 104;
  const rank = 'hoc_viec', table = tables.jobs_transport;
  const kind = table.transportDetails[plugin.id].ranks[rank].vehicleKinds[0];
  const anchor = plugin.id === 'xe_tai' ? truckRules.portAnchors(table, 8).bays[0] :
    plugin.id === 'giao_hang' ? table.anchors.pickups.find(p => p.selectable && p.access) :
      table.anchors.pickups.find(p => p.id === 'pickup.nha_hat_lon');
  const start = point(anchor.access ?? anchor);
  // Geometry/loading values come from the existing G5 fixture. They are test
  // inputs to the published context port, not new production tuning defaults.
  const geometry = transportGeometry().ports;
  const context = {position: start, initialObservation: {atMs: 0, ...start, v: 0, h: 0},
    vehicle: {kind, owned: true}, weather: {kind: 'clear', rain: false},
    potholeRadiusM: geometry.potholeRadiusM, loadingDurationS: geometry.loadingDurationS};
  const task = plugin.makeTask(seed, rank, context);
  if (task.ok === false) throw Error('NX104 transport task: ' + JSON.stringify(task));
  const uniformEvents = driveRecording(task, table, plugin.minDurationS(task));
  const retime = inputs => {
    let previous = 0;
    return inputs.map(original => {
      const e = structuredClone(original);
      if (e.kind === 'tel') { e.reactionMs = e.atMs - previous; previous = e.atMs; }
      return e;
    });
  };
  const events = retime(uniformEvents.map((e, i) => ({...e, atMs: e.atMs + [0, 13, -11, 7][i % 4]})));
  const last = events.findLast(e => e.kind === 'tel');
  const ctx = {...context, position: {x: last.payload.x, z: last.payload.z}};
  return {seed, rank, context, ctx, task, events, uniformEvents, source: 'NX104 physical integration of composed G5 routes',
    reactionKinds: ['hand', 'meter', 'tie', 'drop'],
    retime};
}
