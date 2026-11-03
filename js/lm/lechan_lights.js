import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { TIER } from '../device.js';
import { NIGHT_U } from '../daynight.js';

// Four compact ground floodlights at paved corners beside the planting beds.
// Local +Z faces the street. Light cones aim inward/upward; none points at the street.
export function createLeChanLights(scene, world, addCollider) {
  const site = world.lmProc?.built?.lechan;
  if (!site) return null;
  const face = [0.992, -0.126], right = [0.126, 0.992];
  const [cx, cz] = [world.lechanCenter[0], world.lechanCenter[1]];
  const floor = site.statueBase - 2.88; // pedestal starts 0.48 m above the 0.10 m paving
  const local = (x, z, y = 0) => new THREE.Vector3(cx + right[0] * x + face[0] * z, floor + y, cz + right[1] * x + face[1] * z);
  // Aim at the mid torso, not the stone pedestal; the spot sits 2.5 m up so the
  // pedestal frieze falls outside its hot core. One broad, shadowless
  // 2900 K cone covers the 7.5 m bronze figure, including the headdress.
  const aim = local(0, 0, site.statueBase - floor + 3.8);
  const positions = [[-5.9, 8.2], [5.9, 8.2], [-5.2, -7.0], [5.2, -7.0]];
  const housing = new THREE.MeshStandardMaterial({ color: 0x343c3b, roughness: 0.68, metalness: 0.55 });
  const rim = new THREE.MeshStandardMaterial({ color: 0x777b70, roughness: 0.5, metalness: 0.65 });
  const lens = new THREE.MeshBasicMaterial({ color: 0xffe3ad, transparent: true, opacity: 0.12, depthWrite: false, toneMapped: false });
  const cv = document.createElement('canvas'); cv.width = cv.height = 64;
  const ctx = cv.getContext('2d'), fade = ctx.createRadialGradient(32, 32, 2, 32, 32, 32);
  fade.addColorStop(0, 'rgba(255,255,255,1)'); fade.addColorStop(0.48, 'rgba(255,255,255,0.55)');
  fade.addColorStop(1, 'rgba(255,255,255,0)'); ctx.fillStyle = fade; ctx.fillRect(0, 0, 64, 64);
  const glowMap = new THREE.CanvasTexture(cv);
  const poolMat = new THREE.MeshBasicMaterial({ color: 0xffce83, map: glowMap, transparent: true, opacity: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 });
  const haloMat = new THREE.MeshBasicMaterial({ color: 0xffe4a6, map: glowMap, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide });
  const poolGeo = new THREE.CircleGeometry(1, 24);
  const lights = [], pools = [], halos = [], pedestalGlow = [];
  const fixtureParts = new Map([[housing, []], [rim, []], [lens, []]]);
  const poolInstances = new THREE.InstancedMesh(poolGeo, poolMat, positions.length);
  const haloInstances = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.9, 0.9), haloMat, positions.length);
  const transform = new THREE.Matrix4(), rotation = new THREE.Quaternion(), scale = new THREE.Vector3();
  for (let i = 0; i < 4; i++) {
    const [x, z] = positions[i], p = local(x, z, 0.1);
    const unit = new THREE.Group(); unit.name = `lechan_flood_${i + 1}`; unit.position.copy(p);
    unit.userData.dyn = true;
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.12, 0.64), housing); base.position.y = 0.06; unit.add(base);
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.22, 8), rim); neck.position.y = 0.22; unit.add(neck);
    const head = new THREE.Group(); head.position.y = 0.39;
    head.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), aim.clone().sub(p).sub(new THREE.Vector3(0, 0.39, 0)).normalize());
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.34, 0.32), housing); head.add(box);
    const bezel = new THREE.Mesh(new THREE.BoxGeometry(0.51, 0.39, 0.055), rim); bezel.position.z = 0.18; head.add(bezel);
    const glass = new THREE.Mesh(new THREE.CircleGeometry(0.145, 12), lens); glass.position.z = 0.212; head.add(glass);
    unit.add(head); unit.updateMatrixWorld(true);
    // Bake the four housings into three material batches. These remain dynamic
    // only to exclude them from the city's unrelated material merging pass.
    for (const o of [base, neck, box, bezel, glass]) fixtureParts.get(o.material).push(o.geometry.applyMatrix4(o.matrixWorld));
    for (const o of [base, neck, box, bezel, glass]) { o.castShadow = false; o.receiveShadow = false; }
    addCollider(p.x, p.z, 0.38);

    rotation.setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2);
    poolInstances.setMatrixAt(i, transform.compose(local(x, z, 0.115), rotation, scale.set(2, 1.35, 1)));
    rotation.identity();
    haloInstances.setMatrixAt(i, transform.compose(local(x, z, 0.5), rotation, scale.set(1, 1, 1)));
    // The north/front fixture also lights the side seen from the square's
    // main approach, instead of leaving that whole silhouette in shade.
    if (TIER >= 1 && i === 1) {
        const spot = new THREE.SpotLight(0xffd29a, 0, 26, 0.42, 0.85, 2);
        spot.name = `lechan_spot_${i + 1}`; spot.position.copy(local(x, z, 2.5)); spot.target.position.copy(aim);
        spot.castShadow = false; scene.add(spot, spot.target); lights.push(spot);
    }
  }
  for (const [material, parts] of fixtureParts) {
    const mesh = new THREE.Mesh(mergeGeometries(parts, false), material);
    mesh.name = `lechan_flood_${material === housing ? 'housing' : material === rim ? 'rim' : 'lens'}`;
    mesh.userData.dyn = true; scene.add(mesh);
    for (const geometry of parts) geometry.dispose();
  }
  poolInstances.name = 'lechan_pools'; haloInstances.name = 'lechan_rain_halos';
  for (const mesh of [poolInstances, haloInstances]) { mesh.userData.dyn = true; mesh.visible = false; mesh.instanceMatrix.needsUpdate = true; scene.add(mesh); }
  pools.push(poolInstances); halos.push(haloInstances);
  if (TIER === 0) {
    // A faint additive wash on the pedestal's four faces keeps its relief readable without a real light.
    for (const [x, z, w, h, ry, strength] of [
      [0, 1.57, 3.45, 2.30, 0, 0.13], [0, -1.57, 3.45, 2.30, 0, 0.07],
      [-1.77, 0, 3.05, 2.30, Math.PI / 2, 0.08], [1.77, 0, 3.05, 2.30, Math.PI / 2, 0.08],
    ]) {
      const mat = new THREE.MeshBasicMaterial({ color: 0xffd8a6, transparent: true, opacity: 0,
        blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
      const panel = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
      panel.name = 'lechan_pedestal_wash'; panel.position.copy(local(x, z, 1.68));
      panel.rotation.y = Math.atan2(face[0], face[1]) + ry;
      panel.userData.dyn = true; panel.visible = false; panel.userData.strength = strength;
      scene.add(panel); pedestalGlow.push(panel);
    }
  }
  const bronze = [], seen = new WeakSet();
  const warmStatue = (mat) => {
    if (!mat || seen.has(mat) || !mat.emissive || !mat.color) return;
    seen.add(mat);
    // A small textured fill on the unlit side preserves bronze patina. The
    // normal-dependent rim is evaluated in the existing material pass, and
    // follows the shared day/night uniform even for a GLB loaded after dusk.
    const previous = mat.onBeforeCompile, previousKey = mat.customProgramCacheKey.bind(mat);
    const key = previousKey();
    mat.onBeforeCompile = (shader, renderer) => {
      previous.call(mat, shader, renderer);
      shader.uniforms.uLeChanNight = NIGHT_U;
      shader.fragmentShader = 'uniform float uLeChanNight;\n' + shader.fragmentShader;
      shader.fragmentShader = shader.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        float lcNight = clamp(uLeChanNight, 0.0, 1.0);
        lcNight = 1.0 - pow(1.0 - lcNight, 3.0);
        float lcRim = pow(1.0 - abs(dot(normalize(normal), normalize(vViewPosition))), 2.0);
        totalEmissiveRadiance += diffuseColor.rgb * vec3(1.0, 0.67, 0.34)
          * lcNight * (${TIER === 0 ? '0.95 + 0.28 * lcRim' : '0.14 + 0.2 * lcRim'});
      `);
    };
    mat.customProgramCacheKey = () => key + '|lechan-warm-rim-v1-' + TIER;
    mat.needsUpdate = true;
    bronze.push(mat);
  };
  // The fallback procedural statue is a separate Phong mesh. Give it a private material.
  scene.traverse((o) => {
    if (o.isMesh && o.name.startsWith('lmp_lechan_bronze')) {
      o.material = o.material.clone(); warmStatue(o.material);
    }
  });
  const addStatue = (root) => root.traverse((o) => {
    if (!o.isMesh) return;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    for (const mat of mats) warmStatue(mat);
  });
  return {
    lights, pools, halos, pedestalGlow, lens, bronze, addStatue,
    update(night = NIGHT_U.value, precipitation = 0) {
      // Floodlights reach useful brightness during blue hour, while day (night=0) stays fully off.
      const n = Math.max(0, Math.min(1, night));
      const on = 1 - (1 - n) ** 3;
      lens.opacity = 0.12 + 0.68 * on;
      // Zero output by day; retain the light list so dusk needs no shader rebuild.
      for (const light of lights) light.intensity = 520 * on;
      for (const p of pools) { p.visible = on > 0.02; p.material.opacity = on * (0.085 + 0.055 * precipitation); }
      for (const h of halos) { h.visible = on > 0.02 && precipitation > 0.05; h.material.opacity = on * precipitation * 0.11; }
      for (const p of pedestalGlow) { p.visible = on > 0.02; p.material.opacity = on * p.userData.strength; }
    },
  };
}
