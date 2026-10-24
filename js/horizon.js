// D13: preserve the existing city's silhouette in distant overview cameras.
// This cannot invent missing map coverage; BUILD_RADIUS/data coverage is a separate gate.
export const D13_HORIZON = new URLSearchParams(globalThis.location?.search || '').get('d13horizon') === '1';
export function updateHorizon(camera, scene, groundHeight, bounds, enabled=D13_HORIZON) {
  if (!enabled || !camera.isPerspectiveCamera) return;
  const altitude=Math.max(0,camera.position.y-groundHeight(camera.position.x,camera.position.z));
  const t=Math.max(0,Math.min(1,(altitude-80)/720));
  const far=Math.max(...[bounds.minX,bounds.maxX].flatMap(x=>[bounds.minZ,bounds.maxZ].map(z=>Math.hypot(x-camera.position.x,z-camera.position.z,altitude))))+1000;
  // Increase near distance only aloft, where sub-metre objects cannot reach the
  // camera. This keeps depth precision without breaking AO's linear depth path.
  const near=Math.max(0.3,Math.min(16,altitude/1500));
  if(camera.far!==far||camera.near!==near){camera.far=far;camera.near=near;camera.updateProjectionMatrix();}
  // daynight sets physical fog each game frame. Apply only once to its fresh
  // value, rather than multiplying on every manual QA render.
  if(scene.fog&&t>0)scene.fog.density*=1-0.965*t;
}
