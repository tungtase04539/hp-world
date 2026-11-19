// GESTURE1: original paper wrap, stems and five-petal blooms; one atlas/material/mesh.
export function createBouquet({THREE, canvas = () => document.createElement('canvas')}) {
  const c = canvas(); c.width = 64; c.height = 16;
  const ctx = c.getContext('2d'), colours = ['#e7cda1', '#397953', '#d7403d', '#f2be36'];
  if (ctx) colours.forEach((colour, i) => { ctx.fillStyle = colour; ctx.fillRect(i * 16, 0, 16, 16); });
  const texture = new THREE.CanvasTexture(c); texture.colorSpace = THREE.SRGBColorSpace;
  const material = new THREE.MeshStandardMaterial({map: texture, roughness: .85, side: THREE.DoubleSide, transparent: true});
  const positions = [], uvs = [];
  function triangle(a, b, d, colour) {
    positions.push(...a, ...b, ...d);
    for (let i = 0; i < 3; i++) uvs.push((colour + .5) / 4, .5);
  }
  const N = 12;
  for (let i = 0; i < N; i++) {
    const a = i * Math.PI * 2 / N, b = (i + 1) * Math.PI * 2 / N;
    triangle([.025 * Math.cos(a), -.12, .025 * Math.sin(a)], [.17 * Math.cos(b), .15, .17 * Math.sin(b)], [.17 * Math.cos(a), .15, .17 * Math.sin(a)], 0);
    triangle([.025 * Math.cos(a), -.12, .025 * Math.sin(a)], [.025 * Math.cos(b), -.12, .025 * Math.sin(b)], [.17 * Math.cos(b), .15, .17 * Math.sin(b)], 0);
  }
  for (let flower = 0; flower < 9; flower++) {
    const a = flower * 2.39996, r = flower ? .045 + .01 * flower : 0;
    const x = Math.cos(a) * r, z = Math.sin(a) * r, y = .20 + .045 * Math.sin(flower * 1.7);
    triangle([-.006, -.12, 0], [x + .009, y, z], [x - .009, y, z], 1);
    for (let p = 0; p < 5; p++) {
      const b = p * Math.PI * 2 / 5, d = b + .5;
      const mid = [x + .057 * Math.cos(b), y + .025, z + .057 * Math.sin(b)];
      triangle([x, y, z], mid, [x + .04 * Math.cos(d), y, z + .04 * Math.sin(d)], flower % 3 ? 2 : 3);
      triangle([x, y, z], [x + .04 * Math.cos(b - .5), y, z + .04 * Math.sin(b - .5)], mid, flower % 3 ? 2 : 3);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2)); geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(geometry, material); mesh.name = 'nq_gesture_bouquet'; mesh.frustumCulled = false;
  return {mesh, triangles: positions.length / 9, dispose() { mesh.removeFromParent(); geometry.dispose(); material.dispose(); texture.dispose(); }};
}
