await import('../net/register.mjs');
const {default: test} = await import('node:test');
const {default: assert} = await import('node:assert/strict');
const {readFileSync} = await import('node:fs');
const {parse, walk} = await import('../../tools/gfx/patch_audit.mjs');
const {writeGlb} = await import('../../tools/lib/glb_io.mjs');

// Replay the existing donor assertion, including its real GLB decoding and
// anatomy masks. Only the file/Git inputs are fixtures; no donor history needed.
const target = new URL('./nqoe3f_lite.test.mjs', import.meta.url);
const source = readFileSync(target, 'utf8'), callbacks = [];
walk(parse(source), node => {
  if (node.type === 'CallExpression' && node.callee.name === 'test'
      && node.arguments[0]?.type === 'TemplateLiteral'
      && node.arguments[0].quasis.some(part => part.value.cooked.includes('rebaked lite retains source hands/midface'))) {
    callbacks.push(node.arguments.at(-1));
  }
});
assert.equal(callbacks.length, 1, 'exercise the actual protected-triangle assertion');
const callback = source.slice(callbacks[0].start, callbacks[0].end)
  .replaceAll('import.meta.url', JSON.stringify(target.href))
  .replaceAll('import(', 'loadModule(');
const replay = Function('assert', 'readFileSync', 'execFileSync', 'name', 'donor', 'loadModule', 'readRebakedLite',
  'return (' + callback + ')();');

function fixture(change = () => {}) {
  const attributes = {
    POSITION: {type: 'VEC3', values: [
      .5,1.2,.1, .6,1.25,.1, .5,1.3,.12, // hand
      0,1.45,.12, .1,1.55,.08, -.1,1.65,.12, // lower face
      0,1.7,.12, .1,1.8,.08, -.1,1.9,.12, // upper face
      0,1.15,-.1, .04,1.2,-.11, -.04,1.25,-.1, // female robe
    ]},
    TEXCOORD_0: {type: 'VEC2', values: Array.from({length: 12}, (_, i) => [i / 12, i % 2]).flat()},
    NORMAL: {type: 'VEC3', values: Array.from({length: 12}, () => [0,0,1]).flat()},
    JOINTS_0: {type: 'VEC4', values: Array.from({length: 12}, (_, i) => [i < 3 ? 1 : i < 9 ? 2 : 0,0,0,0]).flat()},
    WEIGHTS_0: {type: 'VEC4', values: Array.from({length: 12}, () => [1,0,0,0]).flat()},
  };
  const input = {
    attributes, indices: Array.from({length: 12}, (_, i) => i),
    skins: [{joints: [0,1,2]}],
    animations: [{name: 'Idle', samplers: [], channels: []}],
  };
  change(input);
  const json = {
    asset: {version: '2.0'}, buffers: [{byteLength: 0}], bufferViews: [], accessors: [],
    meshes: [{primitives: [{attributes: {}}]}],
    nodes: ['Hips','LeftHand','Head'].map(name => ({name})),
    skins: input.skins, animations: input.animations,
    extras: {nqoe3ffu: {protectedHandTriangles: 1, protectedFaceTriangles: 2}},
  };
  const chunks = [], widths = {SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4};
  const add = (values, type) => {
    const joint = values === attributes.JOINTS_0.values, size = joint ? 2 : 4;
    const bytes = Buffer.alloc(values.length * size);
    values.forEach((value, i) => joint ? bytes.writeUInt16LE(value, i * size) : bytes.writeFloatLE(value, i * size));
    const id = json.accessors.length;
    json.accessors.push({componentType: joint ? 5123 : 5126, type, count: values.length / widths[type], bufferView: id});
    json.bufferViews.push({buffer: 0, byteOffset: json.buffers[0].byteLength, byteLength: bytes.length});
    json.buffers[0].byteLength += bytes.length;
    chunks.push(bytes);
    return id;
  };
  const primitive = json.meshes[0].primitives[0];
  for (const [name, {type, values}] of Object.entries(attributes)) primitive.attributes[name] = add(values, type);
  const indices = Buffer.alloc(input.indices.length * 4), id = json.accessors.length;
  input.indices.forEach((value, i) => indices.writeUInt32LE(value, i * 4));
  primitive.indices = id;
  json.accessors.push({componentType: 5125, type: 'SCALAR', count: input.indices.length, bufferView: id});
  json.bufferViews.push({buffer: 0, byteOffset: json.buffers[0].byteLength, byteLength: indices.length});
  json.buffers[0].byteLength += indices.length;
  return writeGlb({json, bin: Buffer.concat([...chunks, indices])});
}

const full = fixture(), name = 'nq_cn_female', donor = `fixture:assets/n2/${name}.glb`;
function check(lite) {
  const readLite = url => {
    assert.equal(url.href, new URL(`../../assets_lite/n2/${name}.glb`, target).href);
    return lite;
  };
  return replay(assert, readLite, (command, args) => {
    assert.equal(command, 'git');
    assert.deepEqual(args, ['show', donor]);
    return full;
  }, name, donor, specifier => import(new URL(specifier, target).href), asset => {
    assert.equal(asset, name);
    return readLite(new URL(`../../assets_lite/n2/${asset}.glb`, target));
  });
}

test('CIFIX115 donor oracle accepts identical protected geometry without Git history', async () => {
  await check(fixture());
});

const changes = {
  POSITION: values => { values[0] += .01; },
  TEXCOORD_0: values => { values[0] += .01; },
  NORMAL: values => { values[0] = .6; values[2] = .8; },
  JOINTS_0: values => { values[0] = 2; },
  WEIGHTS_0: values => { values[0] = .75; values[1] = .25; },
};
for (const [semantic, change] of Object.entries(changes)) {
  test(`CIFIX115 donor oracle rejects changed protected ${semantic}`, async () => {
    const changed = fixture(({attributes}) => { change(attributes[semantic].values); });
    await assert.rejects(check(changed), {code: 'ERR_ASSERTION',
      message: /nq_cn_female: protected source triangle 0 and its skin\/UV\/normal must survive/});
  });
}

for (const [region, triangle] of [['hand',0],['midface',1],['robe',3]]) {
  test(`CIFIX115 donor oracle rejects a missing protected ${region} triangle`, async () => {
    const changed = fixture(input => { input.indices.splice(triangle * 3, 3); });
    await assert.rejects(check(changed), {code: 'ERR_ASSERTION',
      message: new RegExp(`nq_cn_female: protected source triangle ${triangle} and its skin/UV/normal must survive`)});
  });
}

for (const field of ['animations','skins']) {
  test(`CIFIX115 donor oracle rejects changed ${field}`, async () => {
    const changed = fixture(input => {
      if (field === 'skins') input.skins[0].joints.reverse();
      else input.animations[0].name = 'Walk';
    });
    await assert.rejects(check(changed), {code: 'ERR_ASSERTION',
      message: new RegExp(field === 'animations' ? 'original clip channels and timing retained' : 'original bind/skin contract retained')});
  });
}
