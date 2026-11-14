import * as THREE from 'three';

// Only the pinned GLB's real rest hierarchy and sampled animation TRS are used.
export function skeletonAsset(f, npc = false) {
  const nodes = f.nodes.map(n => {
    const o = n.bone ? new THREE.Bone() : new THREE.Group(); o.name = n.name;
    o.position.fromArray(n.position); o.quaternion.fromArray(n.quaternion); o.scale.fromArray(n.scale);
    if (n.matrix) new THREE.Matrix4().fromArray(n.matrix).decompose(o.position, o.quaternion, o.scale);
    return o;
  });
  f.nodes.forEach((n, i) => n.children.forEach(k => nodes[i].add(nodes[k])));
  const scene = new THREE.Group(); f.roots.forEach(i => scene.add(nodes[i]));
  if (npc) {
    const box = f.setModel.box, min = new THREE.Vector3().fromArray(box.min), max = new THREE.Vector3().fromArray(box.max);
    const size = max.clone().sub(min), center = min.clone().add(max).multiplyScalar(.5);
    const mesh = new THREE.SkinnedMesh(new THREE.BoxGeometry(size.x, size.y, size.z).translate(center.x, center.y, center.z), new THREE.MeshStandardMaterial());
    const count = mesh.geometry.attributes.position.count, weights = new Float32Array(count * 4);
    for (let i = 0; i < count; i++) weights[i * 4] = 1;
    mesh.geometry.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(new Uint16Array(count * 4), 4));
    mesh.geometry.setAttribute('skinWeight', new THREE.Float32BufferAttribute(weights, 4));
    scene.add(mesh); scene.updateMatrixWorld(true); mesh.bind(new THREE.Skeleton(f.joints.map(i => nodes[i])));
  }
  const animations = f.clips.map(c => {
    const samples = c.samples.filter((s, i, a) => !i || s.time > a[i - 1].time);
    return new THREE.AnimationClip(c.name, c.duration, samples[0].channels.map((channel, index) => {
      const property = {translation: 'position', rotation: 'quaternion', scale: 'scale'}[channel.path];
      const Track = channel.path === 'rotation' ? THREE.QuaternionKeyframeTrack : THREE.VectorKeyframeTrack;
      return new Track(`${f.nodes[channel.node].name}.${property}`, samples.map(s => s.time), samples.flatMap(s => s.channels[index].value));
    }));
  });
  return {scene, animations};
}

export function measureSeat(group, seat, groundY, boxes = seat.feetAvoid ?? []) {
  group.updateMatrixWorld(true);
  const get = name => group.getObjectByName(name).getWorldPosition(new THREE.Vector3());
  const local = p => {
    const x = p.x - seat.x, z = p.z - seat.z, c = Math.cos(seat.yaw), s = Math.sin(seat.yaw);
    return new THREE.Vector3(x * c - z * s, p.y - groundY, x * s + z * c);
  };
  const hips = get('Hips'), head = get('Head'), feet = ['LeftFoot','RightFoot','LeftToeBase','RightToeBase'].map(get);
  const knees = ['LeftLeg','RightLeg'].map(get), samples = [];
  for (const side of ['Left','Right']) {
    const p = [side+'UpLeg', side+'Leg', side+'Foot'].map(get).map(local);
    for (let j = 0; j < 2; j++) {
      const steps = Math.ceil(p[j].distanceTo(p[j+1]) / .03);
      for (let k = 0; k <= steps; k++) samples.push(p[j].clone().lerp(p[j+1], k / steps));
    }
  }
  const distance = (p, b) => Math.hypot(Math.max(b.x0-p.x,0,p.x-b.x1),Math.max(b.z0-p.z,0,p.z-b.z1));
  const bones = []; group.traverse(b => {if (b.isBone) bones.push(b.getWorldPosition(new THREE.Vector3()));});
  return {hips, head, feet, knees, samples, local, lowestFoot: Math.min(...feet.map(p=>p.y)),
    lowestBone: Math.min(...bones.map(p=>p.y)), seatDist: Math.hypot(hips.x-seat.x,hips.z-seat.z),
    minLegBoxDist: Math.min(Infinity,...samples.filter(p=>p.y<.52).flatMap(p=>boxes.map(b=>distance(p,b))))};
}
