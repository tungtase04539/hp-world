import * as THREE from 'three';
import { on } from '../../gamehooks.js';

export const TRANSPORT_CAMERA_PORT_VERSION = 1;

const owners = new WeakMap();
const anchorNames = ['vehicle.driverEye', 'trailer.rear', 'task.door'];
const finite = Number.isFinite;
const radians = degrees => degrees * Math.PI / 180;
const smooth = x => x * x * (3 - 2 * x);
const mix = (a, b, t) => a + (b - a) * t;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const relative = (value, base, name) => {
  if (value === undefined) return base;
  if (finite(value)) return value;
  if (typeof value === 'string' && /^[+-](?:\d+(?:\.\d*)?|\.\d+)$/.test(value)) return base + Number(value);
  throw Error(`transport_camera_invalid_${name}`);
};

// Import/factory creation is inert. Only an explicit acquire attaches hooks to
// main.js's camera/frame path; there is no animation loop, timer or scene rig.
export function createTransportCameraPort(game, options = {}) {
  const table = options.table ?? game?.tables?.jobs_transport;
  const cfg = table?.defaults?.frame;
  if (!game?.cam || !game.camera?.isPerspectiveCamera || !game.pState || !cfg?.cameras) throw Error('transport_camera_host_required');
  const camera = game.camera, cam = game.cam, win = options.window ?? globalThis.window;
  let disposed = false, owned = null;
  const priorityOwner = () => !!(game.photoMode || game.cine?.active || win?.__cine?.active || game.tourCamera?.active || game.fpv?.selected || game.fpv?.active ||
    game.firstPerson?.active || game.cameraOwner || options.isCameraBlocked?.() ||
    globalThis.document?.body?.classList?.contains('tour-camera') || globalThis.document?.body?.classList?.contains('d4-photograph'));
  function readAnchor(name, jobId) {
    const provider = options.anchors?.[name];
    if (typeof provider !== 'function') return null;
    const vehicle = game.pState.mounted;
    if (name !== 'task.door') {
      const roster = Array.isArray(game.vehicles) ? game.vehicles : game.vehicles?.vehicles;
      if (!vehicle || !Array.isArray(roster) || !roster.includes(vehicle) || vehicle.mounted === false || vehicle.removed || vehicle.disposed) return null;
    }
    let anchor;
    try { anchor = provider({ game, vehicle, jobId }); } catch { return null; }
    if (!anchor?.isObject3D) return null;
    if (name !== 'task.door') {
      const roots = [vehicle.mesh, vehicle.trailer?.mesh, vehicle.trailer?.root].filter(Boolean);
      let bound = false;
      for (let parent = anchor; parent; parent = parent.parent) if (roots.includes(parent)) { bound = true; break; }
      if (!bound) return null;
    }
    anchor.updateWorldMatrix(true, false);
    return anchor.matrixWorld.elements.every(finite) ? anchor : null;
  }
  function requiredAnchor(desc) { return desc.type === 'attached' ? desc.parent : desc.type === 'chase' ? null : desc.target; }
  function preflight(jobId, presetIds) {
    const row = table.transportDetails?.[jobId];
    if (!row) return Object.freeze({ ok: false, code: 'transport_camera_job_required', missingAnchors: Object.freeze([]), unsupportedPresets: Object.freeze([]) });
    const ids = presetIds ?? [row.camera.default, ...(row.camera.alt || []), ...(row.camera.handover ? [row.camera.handover] : [])];
    const missing = new Set(), unsupported = [];
    for (const id of ids) {
      const desc = cfg.cameras[id];
      if (!desc || !['chase', 'chase-rear', 'focus', 'attached'].includes(desc.type)) { unsupported.push(id); continue; }
      const anchor = requiredAnchor(desc);
      if (anchor && !readAnchor(anchor, jobId)) missing.add(anchor);
    }
    return Object.freeze({ ok: !missing.size && !unsupported.length, code: missing.size ? 'transport_camera_anchor_missing' : unsupported.length ? 'transport_camera_preset_unsupported' : null,
      missingAnchors: Object.freeze([...missing]), unsupportedPresets: Object.freeze(unsupported) });
  }
  const capabilities = Object.freeze({
    version: TRANSPORT_CAMERA_PORT_VERSION, chase: true, preflight,
    get anchors() { return Object.freeze(Object.fromEntries(anchorNames.map(name => [name, !!readAnchor(name, owned?.jobId)]))); },
    get missingAnchors() { return Object.freeze(anchorNames.filter(name => !readAnchor(name, owned?.jobId))); },
  });

  function acquire(jobId) {
    if (disposed) throw Error('transport_camera_disposed');
    if (owners.has(camera)) throw Error('transport_camera_busy');
    if (options.signal?.aborted) throw Error('transport_camera_aborted');
    if (priorityOwner()) throw Error('transport_camera_owner_busy');
    const row = table.transportDetails?.[jobId];
    if (!row) throw Error('transport_camera_job_required');
    if (![cam.dist, cam.pitch, camera.fov, camera.aspect].every(finite) || cam.dist <= 0) throw Error('transport_camera_host_invalid');
    const token = {}, cleanups = [], writes = new Map();
    const fields = { dist: [cam, 'dist'], pitch: [cam, 'pitch'], fov: [camera, 'fov'], aspect: [camera, 'aspect'] };
    let base = readFields(), from, goal, descriptor = null, applyOptions = {}, elapsed = 0, blendMs = cfg.blendMs;
    let released = false, finished = false, suspended = false, displaced = false, hostFov = camera.fov;
    let renderFrom = null, renderProgress = 0;
    const pos = new THREE.Vector3(), quat = new THREE.Quaternion(), direction = new THREE.Vector3(), target = new THREE.Vector3();
    const state = { token, jobId, finish };
    function readFields() { return Object.fromEntries(Object.entries(fields).map(([name, [object, key]]) => [name, object[key]])); }
    function write(name, value) {
      const [object, key] = fields[name];
      object[key] = value; writes.set(name, value);
    }
    function restore() {
      let projection = false;
      for (const [name, value] of writes) {
        const [object, key] = fields[name];
        if (object[key] !== value) continue; // Another owner already replaced it.
        object[key] = name === 'fov' ? hostFov : base[name];
        if (name === 'fov' || name === 'aspect') projection = true;
      }
      writes.clear();
      if (projection) camera.updateProjectionMatrix();
    }
    function finish() {
      if (finished) return; finished = true;
      restore();
      for (const off of cleanups.splice(0).reverse()) off();
      if (owners.get(camera) === state) owners.delete(camera);
      if (owned === state) owned = null;
    }
    function compile(desc, opts) {
      if (!desc || !['chase', 'chase-rear', 'focus', 'attached'].includes(desc.type)) throw Error('transport_camera_descriptor_required');
      const anchorName = requiredAnchor(desc);
      if (desc.type !== 'chase' && !anchorNames.includes(anchorName)) throw Error('transport_camera_anchor_required');
      if (anchorName && !readAnchor(anchorName, jobId)) throw Error(`transport_camera_anchor_missing:${anchorName}`);
      let dist = relative(desc.distM, base.dist, 'distance');
      if (opts.fitDistanceM !== null && opts.fitDistanceM !== undefined) {
        if (!finite(opts.fitDistanceM) || opts.fitDistanceM <= 0) throw Error('transport_camera_invalid_fit');
        dist = Math.max(dist, opts.fitDistanceM);
      }
      if (dist <= 0) throw Error('transport_camera_invalid_distance');
      const height = relative(desc.heightM, base.dist * Math.sin(base.pitch), 'height');
      // Host pitch is positive ORBIT ELEVATION. D5 is a signed viewing
      // angle (negative = down): orbit = -D5, not simply deg -> rad.
      const pitch = desc.pitchDeg === undefined ? desc.heightM === undefined ? base.pitch : Math.asin(clamp(height / dist, -1, 1)) : -radians(desc.pitchDeg);
      const fov = desc.fovV ?? base.fov, aspect = opts.aspect ?? base.aspect;
      if (!finite(pitch) || !finite(fov) || fov <= 0 || fov >= 180 || !finite(aspect) || aspect <= 0) throw Error('transport_camera_invalid_projection');
      for (const field of ['backM', 'upM', 'pitchDeg']) if (desc[field] !== undefined && !finite(desc[field])) throw Error(`transport_camera_invalid_${field}`);
      // The authored chase changes only listed deltas. Leave the host's live
      // speed lens, orbit controls and window aspect unowned unless requested.
      const next = {};
      if (desc.distM !== undefined || opts.fitDistanceM != null) next.dist = dist;
      if (desc.pitchDeg !== undefined || desc.heightM !== undefined) next.pitch = pitch;
      if (desc.fovV !== undefined) next.fov = fov;
      if (opts.aspect != null) next.aspect = aspect;
      return next;
    }
    function start(next) {
      from = readFields(); goal = next; elapsed = 0; renderProgress = 0;
      renderFrom = { position: camera.position.clone(), quaternion: camera.quaternion.clone() };
    }
    function apply(desc = { ...cfg.cameras[row.camera.default], ...row.camera.override }, opts = {}) {
      if (finished || released || owners.get(camera) !== state) throw Error('transport_camera_lease_released');
      const duration = opts.reducedMotion ? 0 : opts.blendMs ?? desc.blendMs ?? cfg.blendMs;
      if (!finite(duration) || duration < 0) throw Error('transport_camera_invalid_blend');
      const next = compile(desc, opts); // Validate before changing the current preset.
      descriptor = { ...desc }; applyOptions = { ...opts }; blendMs = duration;
      start(next);
    }
    function release() {
      if (finished || released || owners.get(camera) !== state) return;
      released = true;
      if (!descriptor || suspended || displaced || priorityOwner()) { finish(); return; }
      start({});
    }
    function suspend() {
      if (suspended) return;
      restore(); suspended = true;
      if (released) finish();
    }
    function fieldsDisplaced() {
      // dist/pitch are host controller values; main only reads them. A drag,
      // zoom or newer rig writing either value wins, including during release.
      return ['dist', 'pitch', 'aspect'].some(name => writes.has(name) && fields[name][0][fields[name][1]] !== writes.get(name));
    }
    function protectedPose(anchor, desc) {
      anchor.getWorldPosition(pos); anchor.getWorldQuaternion(quat);
      target.copy(pos);
      const angle = radians(desc.pitchDeg ?? 0);
      if (desc.type === 'attached') {
        direction.set(0, Math.sin(angle), Math.cos(angle)).applyQuaternion(quat);
      } else if (desc.type === 'focus') {
        const distance = Math.max(relative(desc.distM, base.dist, 'distance'), applyOptions.fitDistanceM ?? 0);
        pos.add(new THREE.Vector3(0, relative(desc.heightM, 0, 'height'), distance).applyQuaternion(quat));
        direction.set(0, Math.sin(angle), -Math.cos(angle)).applyQuaternion(quat);
      } else {
        const back = desc.backM ?? 0, up = desc.upM ?? 0;
        const scale = Math.max(1, (applyOptions.fitDistanceM ?? 0) / (Math.hypot(back, up) || 1));
        pos.add(new THREE.Vector3(0, up * scale, -back * scale).applyQuaternion(quat));
        direction.set(0, Math.sin(angle), Math.cos(angle)).applyQuaternion(quat);
      }
      const fp = options.footprints ?? game.footprints;
      if (desc.type !== 'attached' && cam.occlude && typeof fp?.boom === 'function') {
        const offset = pos.clone().sub(target), distance = offset.length();
        if (distance > 0 && distance <= 40) {
          offset.divideScalar(distance);
          const allow = fp.boom(target.x, target.y, target.z, offset.x, offset.y, offset.z, distance);
          if (finite(allow)) pos.copy(target).addScaledVector(offset, clamp(allow, 0, distance));
        }
      }
      if (typeof game.surfaceY === 'function') {
        const ground = game.surfaceY(pos.x, pos.z, target.y - 1.5);
        if (finite(ground)) pos.y = Math.max(pos.y, ground + 1.2, 1.2);
      }
      target.copy(pos).add(direction);
      camera.position.copy(pos); camera.lookAt(target);
    }
    function update(renderedCamera, mounted, dt) {
      if (finished || renderedCamera !== camera || !descriptor) return;
      if (priorityOwner()) { suspend(); return; }
      if (displaced) return;
      if (!suspended && fieldsDisplaced()) { displaced = true; suspend(); return; }
      if (suspended) {
        suspended = false; base = readFields(); hostFov = camera.fov;
        start(compile(descriptor, applyOptions));
      }
      // vehfx runs on the same event before this port. Preserve its live FOV
      // underneath a preset, without baking speed effects into a saved value.
      if (!writes.has('fov') || camera.fov !== writes.get('fov')) hostFov = camera.fov;
      if (!finite(dt) || dt < 0) return;
      elapsed += dt * 1000;
      const progress = blendMs === 0 ? 1 : clamp(elapsed / blendMs, 0, 1), t = smooth(progress);
      let projection = false;
      for (const name of Object.keys(fields)) {
        const requested = Object.hasOwn(goal, name);
        if (!requested && !writes.has(name)) continue;
        const destination = requested ? goal[name] : name === 'fov' ? hostFov : base[name];
        write(name, progress === 1 ? destination : mix(from[name], destination, t));
        if (name === 'fov' || name === 'aspect') projection = true;
        // A preset switch blends borrowed fields back, then stops owning them.
        if (!requested && progress === 1) writes.delete(name);
      }
      if (projection) camera.updateProjectionMatrix();
      const anchored = descriptor.type !== 'chase';
      const hostPose = { position: camera.position.clone(), quaternion: camera.quaternion.clone() };
      if (anchored && !released) {
        const anchor = readAnchor(requiredAnchor(descriptor), jobId);
        if (!anchor) { displaced = true; suspend(); return; }
        protectedPose(anchor, descriptor);
      }
      // Chase positions come exclusively from updateCamera's protected boom.
      // Blend to/from anchor rigs on this event; never interpolate chase through
      // a wall or change occluder materials. Reduced motion makes an exact cut.
      if (anchored && progress < 1 && renderFrom) {
        const destination = released ? hostPose : { position: camera.position.clone(), quaternion: camera.quaternion.clone() };
        camera.position.lerpVectors(renderFrom.position, destination.position, t);
        camera.quaternion.slerpQuaternions(renderFrom.quaternion, destination.quaternion, t);
        // The blend itself must respect the same floor and footprint guard,
        // including when the anchor/vehicle moves during the handoff.
        if (descriptor.type !== 'attached') {
          const anchor = readAnchor(requiredAnchor(descriptor), jobId), fp = options.footprints ?? game.footprints;
          if (anchor && cam.occlude && typeof fp?.boom === 'function') {
            anchor.getWorldPosition(target);
            const offset = camera.position.clone().sub(target), length = offset.length();
            if (length > 0 && length <= 40) {
              offset.divideScalar(length);
              const allow = fp.boom(target.x, target.y, target.z, offset.x, offset.y, offset.z, length);
              if (finite(allow)) camera.position.copy(target).addScaledVector(offset, clamp(allow, 0, length));
            }
          }
        }
        if (typeof game.surfaceY === 'function') {
          const ground = game.surfaceY(camera.position.x, camera.position.z, target.y - 1.5);
          if (finite(ground)) camera.position.y = Math.max(camera.position.y, ground + 1.2, 1.2);
        }
      }
      renderProgress = progress;
      camera.updateMatrixWorld(true);
      if (released && progress === 1) finish();
    }
    owners.set(camera, state); owned = state;
    cleanups.push(on('camera', update));
    cleanups.push(on('frame', () => {
      if (priorityOwner()) suspend();
      else if (!suspended && fieldsDisplaced()) { displaced = true; suspend(); }
    }));
    const teardown = () => finish();
    win?.addEventListener?.('pagehide', teardown);
    options.signal?.addEventListener('abort', teardown, { once: true });
    cleanups.push(() => { win?.removeEventListener?.('pagehide', teardown); options.signal?.removeEventListener('abort', teardown); });
    return Object.freeze({ apply, release, get state() { return finished ? 'released' : displaced ? 'displaced' : suspended ? 'suspended' : released ? 'releasing' : renderProgress < 1 ? 'blending' : 'active'; } });
  }
  function dispose() { if (disposed) return; disposed = true; owned?.finish(); }
  return Object.freeze({ acquire, dispose, capabilities });
}
