// QA arrival budget must fit the trusted quest adapter's four-metre radius.
export const APPROACH_RADII = Object.freeze([2, 1.4, 2.6, 3.2]);
export const FINAL_WAYPOINT_TOLERANCE = .4;
export function assertQuestArrival(point, pose) {
 const distance = Math.hypot(pose.x-point.x, pose.z-point.z);
 if (!Number.isFinite(distance) || distance >= 3.8)
  throw new Error('Outside conservative quest arrival: '+JSON.stringify({point,pose,distance}));
 return distance;
}
