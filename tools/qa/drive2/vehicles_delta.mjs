// DRIVE1, owner 22/11. Only these exact reviewed replacements may be reversed.
import assert from 'node:assert/strict';

const hunks = [
  [
    "import { HP_DRIVE2 } from './drive2/flag.js';\nimport { createDriveMotion } from './drive2/contact.js';\n",
    ""
  ],
  [
    "export function vehicleEuler(pitch, heading, lean, out = {}) {\n  out.order = 'YXZ';\n  out.x = Number.isFinite(pitch) && pitch !== 0 ? -pitch : 0;\n  out.y = Number.isFinite(heading) ? heading : 0;\n  out.z = Number.isFinite(lean) ? lean : 0;\n  return out;\n",
    "export function vehicleEuler(pitch, heading, lean) {\n  return {\n    order: 'YXZ',\n    x: Number.isFinite(pitch) && pitch !== 0 ? -pitch : 0,\n    y: Number.isFinite(heading) ? heading : 0,\n    z: Number.isFinite(lean) ? lean : 0,\n  };\n"
  ],
  [
    "if (HP_DRIVE2) {\n  // One centre disc and two end discs. halfLen is the occupied distance from the centre to each tip.\n  for (const [type, radius, offset] of [['car',.9,1.3],['motorbike',.45,.5],['bike',.4,.4],['boat',1.2,2]]) {\n    Object.assign(TEMPLATES[type], { r: radius, contactOffset: offset, halfLen: radius + offset });\n  }\n}\n",
    ""
  ],
  [
    "export function requestDismount(vehicle, dismount) {\n  if (HP_DRIVE2 && vehicle && (vehicle.stopToLeave || Math.abs(vehicle.vel) * 3.6 > 3)) {\n    vehicle.stopToLeave = true;\n    return false;\n  }\n  return dismount();\n}\n\n",
    ""
  ],
  [
    "  const feelInput = {}, euler = {};\n",
    ""
  ],
  [
    "  const move = HP_DRIVE2 && createDriveMotion(groundHeight, waterHeight, resolveCollisions, opts, WORLD_BOUNDS);\n\n",
    ""
  ],
  [
    "  function update(v, dt, fwdInput, turnInput, time, touchBrake = false) {\n",
    "  function update(v, dt, fwdInput, turnInput, time) {\n"
  ],
  [
    "    const holdBrake = HP_DRIVE2 && touchBrake && fwdInput < -.05;\n    if (v.brakeHold && !holdBrake) v.brakeHold = 0;\n    if (HP_DRIVE2 && v.stopToLeave) {\n      v.vel = Math.sign(v.vel) * Math.max(0, Math.abs(v.vel) - brakeCap * step);\n    } else if (fwdInput > 0.05) {\n",
    "    if (fwdInput > 0.05) {\n"
  ],
  [
    "      if (holdBrake && v.vel >= 0 && !(v.brakeHold >= .4 - 1e-9)) {\n        v.brakeHold = v.vel === 0 ? Math.min(.4, (v.brakeHold || 0) + step) : 0;\n        v.vel = Math.max(0, v.vel - brakeCap * step);\n      } else if (v.vel > 0.3) v.vel = Math.max(0, v.vel - brakeCap * step);          // S khi đang tiến = PHANH\n",
    "      if (v.vel > 0.3) v.vel = Math.max(0, v.vel - brakeCap * step);          // S khi đang tiến = PHANH\n"
  ],
  [
    "    feelInput.vel = v.vel; feelInput.accel = accel; feelInput.steer = turnInput; feelInput.wet = _envWet;\n    feelInput.transport = !!v.v2kind;\n",
    ""
  ],
  [
    "      feelInput.hF = hF; feelInput.hR = hR;\n      stepFeel(st, feelInput, step);\n",
    "      stepFeel(st, { vel: v.vel, accel, steer: turnInput, wet: _envWet, hF, hR }, step);\n"
  ],
  [
    "      feelInput.x = v.pos.x; feelInput.z = v.pos.z; feelInput.heading = v.heading;\n      feelInput.t = time; feelInput.open = openFactor(v.pos.x, v.pos.z);\n      stepFeel(st, feelInput, step);\n",
    "      stepFeel(st, {\n        vel: v.vel, accel, steer: turnInput, wet: _envWet,\n        x: v.pos.x, z: v.pos.z, heading: v.heading, t: time, open: openFactor(v.pos.x, v.pos.z),\n      }, step);\n"
  ],
  [
    "    if (move && (v.type === 'boat' || v.type === 'motorbike') && v.vel === 0) yaw = .25 * turnInput;\n",
    "    v.heading -= yaw * step;\n"
  ],
  [
    "    if (move) {\n      if (v.mounted || v.vel || turnInput) move(v, step, yaw);\n    } else {\n      v.heading -= yaw * step;\n      const dist = v.vel * step, n = Math.max(1, Math.ceil(Math.abs(dist) / 0.4));\n      const sx = Math.sin(v.heading) * dist / n, sz = Math.cos(v.heading) * dist / n;\n      for (let k = 0; k < n; k++) {\n        const ox = v.pos.x, oz = v.pos.z;\n        const nx = ox + sx, nz = oz + sz;\n        if (blockedAt(v, nx, nz)) { v.vel = 0; break; }\n        v.pos.x = nx; v.pos.z = nz;\n        // không xuyên nhà cửa / cột / NPC / đảo đá\n        if (resolveCollisions) {\n          const bx = v.pos.x, bz = v.pos.z;\n          resolveCollisions(v.pos, v.r || (v.land ? 0.8 : 1.6));\n          if (Math.hypot(v.pos.x - bx, v.pos.z - bz) > 0.01) {\n            // cú ĐẨY ra khỏi vật cản không được đưa xe qua mép mặt cầu (riders fixer 15/10/2026: xe kẹt sát lan can nhịp cầu\n            // HVT chỗ dốc xoắn gặp nhịp chính (−48, −905), lùi–tiến nhiều lần → bị đẩy ra ngoài mép, rơi 14,5 m xuống đất dưới\n            // vòng xoắn và kẹt luôn): đẩy mà rơi xuống tầng thấp hơn → về chỗ cũ, dừng xe\n            if (v.mounted && blockedAt(v, v.pos.x, v.pos.z)) { v.pos.x = ox; v.pos.z = oz; v.vel = 0; break; }\n            v.v2onBump?.(Math.abs(v.vel)); v.vel *= 0.4; break;\n          }\n",
    "    const dist = v.vel * step, n = Math.max(1, Math.ceil(Math.abs(dist) / 0.4));\n    const sx = Math.sin(v.heading) * dist / n, sz = Math.cos(v.heading) * dist / n;\n    for (let k = 0; k < n; k++) {\n      const ox = v.pos.x, oz = v.pos.z;\n      const nx = ox + sx, nz = oz + sz;\n      if (blockedAt(v, nx, nz)) { v.vel = 0; break; }\n      v.pos.x = nx; v.pos.z = nz;\n      // không xuyên nhà cửa / cột / NPC / đảo đá\n      if (resolveCollisions) {\n        const bx = v.pos.x, bz = v.pos.z;\n        resolveCollisions(v.pos, v.r || (v.land ? 0.8 : 1.6));\n        if (Math.hypot(v.pos.x - bx, v.pos.z - bz) > 0.01) {\n          // cú ĐẨY ra khỏi vật cản không được đưa xe qua mép mặt cầu (riders fixer 15/10/2026: xe kẹt sát lan can nhịp cầu\n          // HVT chỗ dốc xoắn gặp nhịp chính (−48, −905), lùi–tiến nhiều lần → bị đẩy ra ngoài mép, rơi 14,5 m xuống đất dưới\n          // vòng xoắn và kẹt luôn): đẩy mà rơi xuống tầng thấp hơn → về chỗ cũ, dừng xe\n          if (v.mounted && blockedAt(v, v.pos.x, v.pos.z)) { v.pos.x = ox; v.pos.z = oz; v.vel = 0; break; }\n          v.v2onBump?.(Math.abs(v.vel)); v.vel *= 0.4; break;\n"
  ],
  [
    "    const e = vehicleEuler(st.pitch, v.heading, roll, euler);\n",
    "    const e = vehicleEuler(st.pitch, v.heading, roll);\n"
  ],
  [
    "      feel: createFeel(t.feel || feelTypeOf(type), t.v2kind ? {transport:true} : undefined), pitch: 0, lean: 0, heave: 0,\n",
    "      feel: createFeel(t.feel || feelTypeOf(type)), pitch: 0, lean: 0, heave: 0,\n"
  ]
];

export function beforeDriveVehicles(source) {
  for (const [added, prior] of hunks) {
    assert.equal(source.split(added).length, 2, 'one reviewed DRIVE1 vehicles hunk');
    source = source.replace(added, () => prior);
  }
  return source;
}
