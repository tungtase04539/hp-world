import fs from 'node:fs';

export const requires = [
  ['js/input.js', /export const input\s*=/],
  ['js/input.js', /export function pressInteract\(/],
  ['js/input.js', /export function pressJump\(/],
  ['js/input.js', /export function releaseKeys\(/],
  ['js/jobs4/transport/frame.js', /ports\.camera\.acquire\(ports\.jobId\)/],
  ['js/jobs4/transport/frame.js', /ports\.controls\.claimContextActions\(\{ C1:/],
  ['js/jobs4/transport/xe_om.js', /ports\.vehicle\.observe\(\)/],
  ['js/gamehooks.js', /export function on\(name, fn\)/],
  ['js/main.js', /gamehooks\.emit\('camera', camera, pState\.mounted, dt\)/],
  ['js/main.js', /const cam = \{ yaw:/],
  ['js/vehicles.js', /pos: new THREE\.Vector3\(d\.x,/],
  ['content/v2/jobs_transport.json', /"heightM":\s*"\+0\.3"/],
  ['content/v2/jobs_transport.json', /"parent":\s*"vehicle\.driverEye"/],
];
export const provides = [
  ['js/input.js', /export function claimContextActions\(/],
  ['js/jobs4/transport/control_port.js', /export const TRANSPORT_CONTROL_PORT_VERSION\s*=\s*1\b/],
  ['js/jobs4/transport/control_port.js', /export function createTransportControlPort\(/],
  ['js/jobs4/transport/camera_port.js', /export const TRANSPORT_CAMERA_PORT_VERSION\s*=\s*1\b/],
  ['js/jobs4/transport/camera_port.js', /export function createTransportCameraPort\(/],
  ['js/jobs4/transport/vehicle_observation.js', /export const TRANSPORT_OBSERVATION_VERSION\s*=\s*1\b/],
  ['js/jobs4/transport/vehicle_observation.js', /export function createTransportVehicleObservation\(/],
];
export function checkContracts(root, entries) {
  return entries.map(([path, regex]) => {
    const file = new URL(path, root);
    return { path, regex: regex.source, pass: fs.existsSync(file) && regex.test(fs.readFileSync(file, 'utf8')) };
  });
}
