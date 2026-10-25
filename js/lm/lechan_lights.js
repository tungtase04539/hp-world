import * as THREE from 'three';
import { TIER } from '../device.js';

// Four compact ground floodlights at paved corners beside the planting beds.
// Local +Z faces the street. Light cones aim inward/upward; none points at the street.
export function createLeChanLights(scene, world, addCollider) {
  const site = world.lmProc?.built?.lechan;
  if (!site) return null;
  const face = [0.992, -0.126], right = [0.126, 0.992];
  const [cx, cz] = [world.lechanCenter[0], world.lechanCenter[1]];
  const floor = site.statueBase - 2.88; // pedestal starts 0.48 m above the 0.10 m paving
  const local = (x, z, y = 0) => new THREE.Vector3(cx + right[0] * x + face[0] * z, floor + y, cz + right[1] * x + face[1] * z);
  const aim = local(0, 0, 3.8);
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
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(0.41, 0.29), lens); glass.position.z = 0.212; head.add(glass);
    unit.add(head); scene.add(unit);
    for (const o of [base, neck, box, bezel, glass]) { o.castShadow = false; o.receiveShadow = false; }
    addCollider(p.x, p.z, 0.38);

    const pool = new THREE.Mesh(poolGeo, poolMat.clone());
    pool.name = `lechan_pool_${i + 1}`; pool.position.copy(local(x, z, 0.115)); pool.rotation.x = -Math.PI / 2; pool.scale.set(2.0, 1.35, 1);
    pool.userData.dyn = true; pool.visible = false; scene.add(pool); pools.push(pool);
    const halo = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.9), haloMat.clone());
    halo.name = `lechan_rain_halo_${i + 1}`; halo.position.copy(local(x, z, 0.5)); halo.userData.dyn = true;
    halo.visible = false; scene.add(halo); halos.push(halo);
    if (TIER >= 2) {
      // Two real cones on TIER 2, four on TIER 3. No shadow maps and short range.
      if (TIER >= 3 || i < 2) {
        const spot = new THREE.SpotLight(0xffe9cc, i < 2 ? 24 : 15, 16, 0.55, 0.55, 2);
        spot.name = `lechan_spot_${i + 1}`; spot.position.copy(local(x, z, 0.6)); spot.target.position.copy(aim);
        spot.castShadow = false; scene.add(spot, spot.target); lights.push(spot);
      }
    }
  }
  if (TIER <= 1) {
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
  const bronze = [];
  // The fallback procedural statue is a separate Phong mesh. Give it a private material.
  scene.traverse((o) => {
    if (o.isMesh && o.name.startsWith('lmp_lechan_bronze')) {
      o.material = o.material.clone(); o.material.emissive = new THREE.Color(0x9b764d); bronze.push(o.material);
    }
  });
  const addStatue = (root) => root.traverse((o) => {
    if (!o.isMesh) return;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    for (const mat of mats) if (mat?.isMeshStandardMaterial) {
      mat.emissive = new THREE.Color(0xb48c5b); mat.emissiveMap = null;
      bronze.push(mat);
    }
  });
  return {
    lights, pools, halos, pedestalGlow, lens, bronze, addStatue,
    update(night, precipitation = 0) {
      // Floodlights reach useful brightness during blue hour, while day (night=0) stays fully off.
      const n = Math.max(0, Math.min(1, night));
      const on = 1 - (1 - n) ** 3;
      lens.opacity = 0.12 + 0.68 * on;
      for (let i = 0; i < lights.length; i++) lights[i].intensity = (i < 2 ? 24 : 15) * on;
      for (const p of pools) { p.visible = on > 0.02; p.material.opacity = on * (0.085 + 0.055 * precipitation); }
      for (const h of halos) { h.visible = on > 0.02 && precipitation > 0.05; h.material.opacity = on * precipitation * 0.11; }
      for (const p of pedestalGlow) { p.visible = on > 0.02; p.material.opacity = on * p.userData.strength; }
      for (const mat of bronze) mat.emissiveIntensity = on * (TIER <= 1 ? 0.28 : 0.18);
    },
  };
}
