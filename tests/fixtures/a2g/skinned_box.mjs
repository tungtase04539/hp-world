// Original synthetic data, generated in memory: six UV/normal charts, two bones,
// a removable triangle and a sparse morph. No binary asset is checked in.
export function skinnedBox({ hole = false } = {}) {
  const positions = [], normals = [], tangents = [], uv = [], joints = [], weights = [], indices = [];
  const faces = [
    [[1, 0, 0], [0, 1, 0], [0, 0, 1]], [[-1, 0, 0], [0, 0, 1], [0, 1, 0]],
    [[0, 1, 0], [0, 0, 1], [1, 0, 0]], [[0, -1, 0], [1, 0, 0], [0, 0, 1]],
    [[0, 0, 1], [1, 0, 0], [0, 1, 0]], [[0, 0, -1], [0, 1, 0], [1, 0, 0]],
  ];
  const steps = 4;
  for (const [normal, u, v] of faces) {
    const offset = positions.length / 3;
    for (let y = 0; y <= steps; y++) for (let x = 0; x <= steps; x++) {
      const xyz = normal.map((n, k) => n + u[k] * (2 * x / steps - 1) + v[k] * (2 * y / steps - 1));
      xyz[1] += 1; positions.push(...xyz); normals.push(...normal); tangents.push(...u, 1); uv.push(x / steps, y / steps);
      joints.push(0, 1, 0, 0); weights.push(1 - xyz[1] / 2, xyz[1] / 2, 0, 0);
    }
    for (let y = 0; y < steps; y++) for (let x = 0; x < steps; x++) {
      const a = offset + y * (steps + 1) + x, b = a + 1, c = a + steps + 1, d = c + 1;
      indices.push(a, b, c, b, d, c);
    }
  }
  if (hole) indices.splice(15, 3);
  const chunks = [], bufferViews = [], accessors = []; let length = 0;
  const bytesView = bytes => {
    const index = bufferViews.length;
    bufferViews.push({ buffer: 0, byteOffset: length, byteLength: bytes.length });
    const padded = Buffer.alloc(Math.ceil(bytes.length / 4) * 4); bytes.copy(padded); chunks.push(padded); length += padded.length;
    return index;
  };
  const add = (values, type, componentType = 5126) => {
    const width = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 }[type];
    const size = componentType === 5126 ? 4 : 2, bytes = Buffer.alloc(values.length * size);
    values.forEach((v, i) => componentType === 5126 ? bytes.writeFloatLE(v, i * size) : bytes.writeUInt16LE(v, i * size));
    const index = accessors.length;
    accessors.push({ bufferView: bytesView(bytes), componentType, type, count: values.length / width });
    return index;
  };
  const attributes = { POSITION: add(positions, 'VEC3'), NORMAL: add(normals, 'VEC3'), TANGENT: add(tangents, 'VEC4'), TEXCOORD_0: add(uv, 'VEC2'), JOINTS_0: add(joints, 'VEC4', 5123), WEIGHTS_0: add(weights, 'VEC4') };
  Object.assign(accessors[attributes.POSITION], { min: [-1, 0, -1], max: [1, 2, 1] });
  const index = add(indices, 'SCALAR', 5123), identity = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
  const inverse = [...identity]; inverse[13] = -1;
  const inverseBindMatrices = add([...identity, ...inverse], 'MAT4'), times = add([0, 1, 2], 'SCALAR');
  Object.assign(accessors[times], { min: [0], max: [2] });
  const rest = add([0, 0, 0, 1, 0, 0, Math.sin(.1), Math.cos(.1), 0, 0, 0, 1], 'VEC4');
  const walk = add([Math.sin(-.2), 0, 0, Math.cos(.2), Math.sin(.2), 0, 0, Math.cos(.2), Math.sin(-.2), 0, 0, Math.cos(.2)], 'VEC4');
  const sparseIds = Buffer.from([0, 0]), sparseValues = Buffer.alloc(12); sparseValues.writeFloatLE(.025);
  const morph = accessors.length;
  accessors.push({ type: 'VEC3', componentType: 5126, count: positions.length / 3,
    sparse: { count: 1, indices: { bufferView: bytesView(sparseIds), componentType: 5123 }, values: { bufferView: bytesView(sparseValues) } } });
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=', 'base64');
  const imageView = bytesView(png);
  return { json: { asset: { version: '2.0' }, scene: 0, scenes: [{ nodes: [0, 1] }], nodes: [
    { name: 'Body', mesh: 0, skin: 0 }, { name: 'RootJoint', children: [2] }, { name: 'HeadJoint', translation: [0, 1, 0] },
  ], meshes: [{ name: 'SeamedBox', weights: [0], extras: { targetNames: ['Breathe'] }, primitives: [{ attributes, indices: index, material: 0, targets: [{ POSITION: morph }] }] }],
  skins: [{ name: 'Rig', skeleton: 1, joints: [1, 2], inverseBindMatrices }],
  animations: [{ name: 'Idle', samplers: [{ input: times, output: rest, interpolation: 'LINEAR' }], channels: [{ sampler: 0, target: { node: 2, path: 'rotation' } }] },
    { name: 'Walk', samplers: [{ input: times, output: walk, interpolation: 'LINEAR' }], channels: [{ sampler: 0, target: { node: 1, path: 'rotation' } }] }],
  materials: [{ name: 'FixtureBody', pbrMetallicRoughness: { baseColorTexture: { index: 0 }, metallicFactor: 0 } }],
  samplers: [{ minFilter: 9987, magFilter: 9729 }], textures: [{ source: 0, sampler: 0 }], images: [{ name: 'OriginalPixel', mimeType: 'image/png', bufferView: imageView }],
  accessors, bufferViews, buffers: [{ byteLength: length }] }, bin: Buffer.concat(chunks) };
}
