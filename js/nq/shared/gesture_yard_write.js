import {createWriteGesture, writingSpot} from '../interior/write_gesture.js';

// GESTURE1: adapt the classroom's axis-aligned writing solver to any yard-board yaw.
export function writeOnYardBoard({THREE, rig, scene, origin, yaw, width = 2.22, height = 1.13, centreY = 1.7, x = 0}) {
  const frame = new THREE.Group(); frame.position.fromArray(origin); frame.rotation.y = yaw; scene.add(frame); frame.updateMatrixWorld(true);
  const board = {x0: -width / 2 + .04, x1: width / 2 - .04, y0: centreY - height / 2 + .04, y1: centreY + height / 2 - .04, z: 0, normal: [0, 0, 1]};
  const p = new THREE.Vector3(), a = new THREE.Vector3(), e = new THREE.Vector3();
  const arm = rig.group.getObjectByName('RightArm'), fore = rig.group.getObjectByName('RightForeArm'), hand = rig.group.getObjectByName('RightHand');
  // Short N1 chains stand a little closer so the end of each line remains reachable.
  rig.group.updateMatrixWorld(true);
  const distance = arm && fore && hand ? Math.min(.47, .95 * (arm.getWorldPosition(a).distanceTo(fore.getWorldPosition(e)) + e.distanceTo(hand.getWorldPosition(p)))) : .47;
  const spot = writingSpot(board, {x}, distance);
  const shoulder = rig.group.getObjectByName('RightArm') ?? rig.armR;
  const proxy = {gripRig: rig, gripFrame: frame, group: { // GRIP1: curl in the actual wrist's world frame.
    scale: rig.group.scale,
    updateMatrixWorld: () => rig.group.updateMatrixWorld(true),
    worldToLocal(v) { frame.localToWorld(v); return rig.group.worldToLocal(v); }
  }, armR: shoulder && {getWorldPosition(v) { shoulder.getWorldPosition(v); return frame.worldToLocal(v); }},
  n1Status: () => rig.n1Status?.(), setHold: spec => rig.setHold(spec),
  palmWorld(side, v) { const ok = rig.palmWorld(side, v); return ok && frame.worldToLocal(v); }};
  const gesture = createWriteGesture({THREE, rig: proxy, board, spot, floorY: 0, scene: frame});
  const position = frame.localToWorld(p.set(spot.x, 0, spot.z)).toArray();
  let last = 0;
  return {spot: {x: position[0], y: position[1], z: position[2], yaw: yaw + Math.PI}, board,
    update(time, active = true) { const live = gesture.tick(Math.max(0, time - last), active); last = time; if (!live) frame.removeFromParent(); return live; },
    state() { const s = gesture.state(); return {...s, worldTip: s.tip ? frame.localToWorld(p.fromArray(s.tip)).toArray() : null}; },
    dispose() { gesture.dispose(); frame.removeFromParent(); }};
}
