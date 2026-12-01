// TEACHER1 (19/11/2026) — cô giáo áo dài: mô hình có xương (concept tự vẽ bằng GPT Image → Meshy, xem
// KNOWLEDGE "TEACHER1") phủ lên hình nhân thủ tục của roster. Hình nhân cũ LUÔN được dựng trước và chỉ ẩn khi mô
// hình nạp xong; nạp hỏng/đang nạp ⇒ hình nhân cũ vẫn đứng đó, không ném lỗi vào khởi động hay vòng khung hình.
// Tệp nằm trên nhánh mã (đuôi .bin để bản dựng chép nguyên byte): bản đầy đủ TIER ≥ 2, bản nhẹ TIER ≤ 1.
import { standingGesture } from '../../npc_standing.js';

const FILE = 'nq/teacher/co_giao_aodai.glb.bin';
export const AODAI_FULL = 'assets/' + FILE, AODAI_LITE = 'assets_lite/' + FILE;
export const AODAI_CLIPS = Object.freeze(['Idle', 'Nod', 'Talk', 'Receive', 'Clap', 'Wave']);
export const AODAI_HEIGHT = 1.6;
// Cô chủ nhiệm (lớp học + cạnh sân khấu) và cô dạy Văn (hội trường + quầy hoa tri ân).
export const AODAI_TEACHERS = Object.freeze(['nq_t01', 'nq_t03']);
export const AODAI_NEAR = 4.2, AODAI_REARM = 7, AODAI_TURN_MAX = 1.25, AODAI_FADE = .28;
// TEACHER1R + GESTURE1: đồng hồ của màn trao hoa lái clip Receive. Cổ tay cô lên tới ngực ở giây 2,2–2,4 của clip
// (đo bằng tools/char/teacher1/viewer.html sample) ⇒ clip chạy trước 1,5 s để tay đã đưa ra lúc trao (0,8 s).
export const AODAI_RECEIVE_LEAD = 1.5, AODAI_HOLD_FORWARD = .1, AODAI_HOLD_UP = .03, AODAI_TAKE = .28;
// Cô dạy Văn (quầy hoa, cảnh phim) giữ áo tím mận gốc; cô chủ nhiệm mặc xanh ngọc: đổi sắc tím sang xanh ngọc trên chính ảnh màu của mô hình (một lần, lúc nạp).
export const AODAI_TINT = Object.freeze({nq_t01: Object.freeze({from: [255, 335], to: 168, sat: .82, val: 1.18})});

const wrapPi = a => { a = (a + Math.PI) % (Math.PI * 2); return (a < 0 ? a + Math.PI * 2 : a) - Math.PI; };
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

/** Pure pixel pass: rotate hues inside [from] to `to`; skin, hair and ivory trousers stay (low saturation / other hue). */
export function retintPixels(data, {from, to, sat = 1, val = 1}) {
  for (let i = 0; i < data.length; i += 4) {
    const r = data[i] / 255, g = data[i + 1] / 255, b = data[i + 2] / 255;
    const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
    if (d < .06 || max <= 0 || d / max < .22) continue;
    let h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
    h = (h * 60 + 360) % 360;
    if (h < from[0] || h > from[1]) continue;
    const s = clamp(d / max * sat, 0, 1), v = clamp(max * val, 0, 1), c = v * s, hh = to / 60, x = c * (1 - Math.abs(hh % 2 - 1)), m = v - c;
    const rgb = hh < 1 ? [c, x, 0] : hh < 2 ? [x, c, 0] : hh < 3 ? [0, c, x] : hh < 4 ? [0, x, c] : hh < 5 ? [x, 0, c] : [c, 0, x];
    data[i] = Math.round((rgb[0] + m) * 255); data[i + 1] = Math.round((rgb[1] + m) * 255); data[i + 2] = Math.round((rgb[2] + m) * 255);
  }
  return data;
}

/**
 * One animated figure. `source` = {scene, animations} already cloned for this actor.
 * States: idle (loop) · talk (loop while the dialogue is open) · one-shots nod / wave / receive→bow.
 */
export function createAodaiActor({THREE, source, teacherId, baseYaw = 0}) {
  const group = new THREE.Group();
  group.name = 'nq_teacher_aodai:' + teacherId;
  group.add(source.scene);
  const mixer = new THREE.AnimationMixer(source.scene), actions = new Map();
  const idle = source.animations.find(clip => clip.name === 'Idle');
  if (!idle) throw Error('AODAI_NO_IDLE');
  for (const clip of source.animations) if (AODAI_CLIPS.includes(clip.name)) {
    actions.set(clip.name, mixer.clipAction(clip.name === 'Talk' ? standingGesture(clip, idle) : clip));
  }
  let current = null, queue = [], greeted = false, yaw = 0, dead = false, talking = false, tris = 0, meshes = 0, driven = false;
  const handL = source.scene.getObjectByName('LeftHand'), handR = source.scene.getObjectByName('RightHand');
  const wristL = new THREE.Vector3(), wristR = new THREE.Vector3(), facing = new THREE.Vector3(), turn = new THREE.Quaternion();
  source.scene.traverse(node => {
    if (!node.isMesh) return;
    meshes++; node.frustumCulled = false;
    const index = node.geometry.index; tris += (index ? index.count : node.geometry.attributes.position.count) / 3;
  });
  function start(name, loop) {
    const next = actions.get(name) ?? actions.get('Idle');
    if (next === current) return;
    next.reset(); next.enabled = true;
    // Clip sinh từ chữ không khép vòng: phát xuôi rồi ngược (PingPong) để mối nối không giật.
    next.setLoop(loop ? THREE.LoopPingPong : THREE.LoopOnce, loop ? Infinity : 1);
    next.clampWhenFinished = !loop;
    if (current) next.crossFadeFrom(current, AODAI_FADE, false);
    next.play(); current = next;
  }
  const rest = () => start(talking && actions.has('Talk') ? 'Talk' : 'Idle', true);
  function advance() { const name = queue.shift(); if (name) start(name, false); else rest(); }
  mixer.addEventListener('finished', event => { if (!dead && event.action === current) advance(); });
  function play(...names) {
    if (dead || driven) return;
    queue = names.filter(name => actions.has(name));
    if (queue.length) advance();
  }
  /**
   * GESTURE1 receiver side for this model (no arm solver: the skeleton has its own Receive clip).
   * update(time, target) gives {centre, palms, weight}: the bouquet sits at the hand-over point at the hand-over
   * time and is drawn to a point between her hands at chest height within AODAI_TAKE seconds.
   */
  function flowerReceiver({handover = .8} = {}) {
    const clip = actions.get('Receive');
    if (dead || driven || !clip || !handL || !handR) return null;
    driven = true; queue = []; start('Receive', false);
    const length = clip.getClip().duration;
    let seen = 0, state = null, released = false;
    return {
      update(time, target) {
        if (dead || released) return state ?? {centre: [...target], palms: {L: [...target], R: [...target]}, weight: 0};
        seen = Number.isFinite(time) ? Math.max(0, time) : seen;
        clip.time = Math.min(length - .02, AODAI_RECEIVE_LEAD + seen); clip.paused = false;
        mixer.update(0); group.updateWorldMatrix(true, true);
        handL.getWorldPosition(wristL); handR.getWorldPosition(wristR);
        facing.set(0, 0, 1).applyQuaternion(group.getWorldQuaternion(turn));
        const hold = [(wristL.x + wristR.x) / 2 + facing.x * AODAI_HOLD_FORWARD, (wristL.y + wristR.y) / 2 + AODAI_HOLD_UP, (wristL.z + wristR.z) / 2 + facing.z * AODAI_HOLD_FORWARD];
        const k = clamp((seen - handover) / AODAI_TAKE, 0, 1), take = k * k * (3 - 2 * k);
        state = {centre: target.map((n, i) => n + (hold[i] - n) * take), palms: {L: wristL.toArray(), R: wristR.toArray()}, weight: 1, clipTime: clip.time};
        return state;
      },
      state: () => state,
      dispose() {
        if (released) return;
        released = true; driven = false;
        // Cancelled before the hand-over: back to idle now. Otherwise the clip finishes on its own (hands down, nod).
        if (!dead && seen < handover) rest();
      },
    };
  }
  start('Idle', true);
  // Offset the idle so two teachers never breathe in step.
  current.time = (teacherId.charCodeAt(teacherId.length - 1) % 7) * .37 % Math.max(.1, current.getClip().duration);
  return Object.freeze({
    group, tris, meshes,
    play, flowerReceiver, driven: () => driven,
    busy: () => queue.length > 0 || (current && current.loop === THREE.LoopOnce),
    /** `local` = the player in the figure's own frame (x right, z forward), or null. */
    update(dt, local, talkOpen = false) {
      if (dead) return;
      const step = Number.isFinite(dt) ? clamp(dt, 0, .1) : 0;
      let want = 0;
      if (driven) { // the exchange already turned the whole figure to the giver
        yaw += wrapPi(0 - yaw) * Math.min(1, step * 9); group.rotation.y = yaw; mixer.update(step); return;
      }
      if (local && Number.isFinite(local.x) && Number.isFinite(local.z)) {
        const distance = Math.hypot(local.x, local.z);
        if (distance <= AODAI_NEAR) {
          want = clamp(Math.atan2(local.x, local.z), -AODAI_TURN_MAX, AODAI_TURN_MAX);
          if (!greeted) { greeted = true; if (!queue.length && current?.loop !== THREE.LoopOnce) play('Nod'); }
        } else if (distance > AODAI_REARM) greeted = false;
        else want = yaw; // hysteresis band: hold the pose
      }
      yaw += wrapPi(want - yaw) * Math.min(1, step * 4.5);
      group.rotation.y = yaw;
      if (talkOpen !== talking) { talking = talkOpen; if (!queue.length && current?.loop !== THREE.LoopOnce) rest(); }
      mixer.update(step);
    },
    dispose() {
      if (dead) return;
      dead = true; mixer.stopAllAction(); mixer.uncacheRoot(source.scene); group.removeFromParent();
      source.release?.();
    },
    get baseYaw() { return baseYaw; },
  });
}

// ---- browser loading (never runs under node tests: they have no http(s) page, even with a DOM shim) ----
const inBrowser = () => { try { return typeof document !== 'undefined' && /^https?:$/.test(globalThis.location?.protocol ?? ''); } catch { return false; } };
let shared = null;
const tinted = new Map();
async function loadShared() {
  const [THREE, {GLTFLoader}, {MeshoptDecoder}, SkeletonUtils, device] = await Promise.all([
    import('three'), import('three/addons/loaders/GLTFLoader.js'), import('three/addons/libs/meshopt_decoder.module.js'),
    import('three/addons/utils/SkeletonUtils.js'), import('../../device.js')]);
  const lite = device.TIER <= 1;
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  let gltf;
  try { gltf = await loader.loadAsync(lite ? AODAI_LITE : AODAI_FULL); }
  catch (error) { if (lite) throw error; gltf = await loader.loadAsync(AODAI_LITE); }
  gltf.scene.traverse(node => {
    if (!node.isMesh) return;
    node.castShadow = true; node.receiveShadow = false;
    const material = node.material;
    material.envMapIntensity = .5; material.metalness = 0; material.metalnessMap = null;
    if (material.map) material.map.anisotropy = lite ? 2 : 8;
  });
  return {THREE, gltf, clone: SkeletonUtils.clone ?? SkeletonUtils.default?.clone};
}
function tintedMaterial(THREE, material, teacherId) {
  const rule = AODAI_TINT[teacherId];
  if (!rule || !material.map?.image) return material;
  if (tinted.has(teacherId)) return tinted.get(teacherId);
  const image = material.map.image, canvas = document.createElement('canvas');
  canvas.width = image.width; canvas.height = image.height;
  const context = canvas.getContext('2d', {willReadFrequently: true});
  context.drawImage(image, 0, 0);
  const pixels = context.getImageData(0, 0, canvas.width, canvas.height);
  retintPixels(pixels.data, rule); context.putImageData(pixels, 0, 0);
  const map = new THREE.CanvasTexture(canvas);
  map.flipY = material.map.flipY; map.colorSpace = material.map.colorSpace; map.anisotropy = material.map.anisotropy;
  map.wrapS = material.map.wrapS; map.wrapT = material.map.wrapT; map.channel = material.map.channel;
  const copy = material.clone(); copy.map = map; copy.name = material.name + ':' + teacherId;
  tinted.set(teacherId, copy);
  return copy;
}
/** Resolves to an actor, or null when the model is not for this teacher / cannot load here. */
export async function loadAodaiActor(teacherId, baseYaw = 0) {
  if (!AODAI_TEACHERS.includes(teacherId) || !inBrowser()) return null;
  shared ??= loadShared();
  let pack;
  try { pack = await shared; } catch (error) { shared = null; throw error; }
  const {THREE, gltf, clone} = pack, scene = clone(gltf.scene);
  scene.traverse(node => { if (node.isMesh) node.material = tintedMaterial(THREE, node.material, teacherId); });
  return createAodaiActor({THREE, source: {scene, animations: gltf.animations}, teacherId, baseYaw});
}
