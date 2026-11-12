import { HORIZON_FOG_BAND, horizonFogAlpha } from './horizon_policy.js';

// D13: preserve the existing city's silhouette in distant overview cameras.
// This cannot invent missing map coverage; BUILD_RADIUS/data coverage is a separate gate.
export const D13_HORIZON = new URLSearchParams(globalThis.location?.search || '').get('d13horizon') === '1';
// TIER 1 building detail blends to the live scene fog colour over 1800..2400 m.
// Terrain, its sparse night lamps, and landmark/core silhouettes remain under
// the normal atmospheric fog. BUILD_RADIUS hand-off stays origin-based.
export { HORIZON_FOG_BAND, horizonFogAlpha };
// Shared by the HLOD shader and QA probes: opacity is one at the start of the
// band and reaches zero exactly where TIER 1 residency ends.
export function horizonFogOpacity(distance,tier=1){return horizonFogAlpha(distance,tier);}
export function updateHorizon(camera, scene, groundHeight, bounds, enabled=D13_HORIZON, clearAirDensity=0.00075) {
  if (!enabled || !camera.isPerspectiveCamera) return;
  const altitude=Math.max(0,camera.position.y-groundHeight(camera.position.x,camera.position.z));
  const t=Math.max(0,Math.min(1,(altitude-15)/85));
  const far=90000;
  // Increase near distance only aloft, where sub-metre objects cannot reach the
  // camera. This keeps depth precision without breaking AO's linear depth path.
  const near=Math.max(0.3,Math.min(16,altitude/150));
  if(camera.far!==far||camera.near!==near){camera.far=far;camera.near=near;camera.updateProjectionMatrix();}
  // daynight sets physical fog each game frame. Apply only once to its fresh
  // value, rather than multiplying on every manual QA render.
  // Subtract only the clear-air component. ENV5 rain/fog contribution survives.
  if(scene.fog&&t>0)scene.fog.density=Math.max(clearAirDensity*.06,scene.fog.density-clearAirDensity*.94*t);
}
