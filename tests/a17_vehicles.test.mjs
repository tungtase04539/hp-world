// A17 — geometry contracts captured from the unmodified hp-box base 3991e95.
// No dependency install or Git history needed; uses the repo's vendored Three.js.
import test from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { checkPinnedRegions } from './helpers/pin_regions.mjs';
register('./net/loader.mjs', import.meta.url);
const M = await import('../js/models_kit.js');
const THREE = await import('../lib/three.module.js');
const BASE = {
  "snapshot": "3991e95a32930fdb59e2a111dfa3f54e2056569d",
  "contracts": {
    "scooter_split": {"tri":728,"bounds":[[-0.20999997854232788,0.008999992161989212,-0.9834293127059937],[0.4034610390663147,1.144842267036438,0.8809999823570251]]},
    "underbone_split": {"tri":844,"bounds":[[-0.20000000298023224,0.008999991230666637,-1.0199999809265137],[0.4134610593318939,1.1152116060256958,0.9210000038146973]]},
    "bigscooter_split": {"tri":776,"bounds":[[-0.2199999988079071,0.008999991230666637,-1.0730825662612915],[0.42346104979515076,1.3056410551071167,0.9710000157356262]]},
    "sedan": {"tri":1844,"bounds":[[-1.0549999475479126,-7.1525572131747595e-09,-2.245823383331299],[1.0549999475479126,1.6260000467300415,2.255777597427368]]},
    "sedan_lo": {"tri":856,"bounds":[[-1.0549999475479126,-7.1525572131747595e-09,-2.245823383331299],[1.0549999475479126,1.6260000467300415,2.255777597427368]]},
    "hatch": {"tri":1868,"bounds":[[-1.0199999809265137,1.3113021779531664e-08,-1.8958234786987305],[1.0199999809265137,1.6660000085830688,1.9057775735855103]]},
    "hatch_lo": {"tri":880,"bounds":[[-1.0199999809265137,1.3113021779531664e-08,-1.8958234786987305],[1.0199999809265137,1.6660000085830688,1.9057775735855103]]},
    "suv": {"tri":1864,"bounds":[[-1.1150000095367432,-1.4305114426349519e-08,-2.3358235359191895],[1.1150000095367432,1.784999966621399,2.3457775115966797]]},
    "suv_lo": {"tri":876,"bounds":[[-1.1150000095367432,-1.4305114426349519e-08,-2.3358235359191895],[1.1150000095367432,1.784999966621399,2.3457775115966797]]},
    "mpv": {"tri":1912,"bounds":[[-1.0800000429153442,1.1920929132713809e-08,-2.360823392868042],[1.0800000429153442,1.8049999475479126,2.3707776069641113]]},
    "mpv_lo": {"tri":924,"bounds":[[-1.0800000429153442,1.1920929132713809e-08,-2.360823392868042],[1.0800000429153442,1.8049999475479126,2.3707776069641113]]},
    "van": {"tri":1912,"bounds":[[-1.1799999475479126,1.19209286886246e-09,-2.735823392868042],[1.1799999475479126,2.2320001125335693,2.748171806335449]]},
    "van_lo": {"tri":924,"bounds":[[-1.1799999475479126,1.19209286886246e-09,-2.735823392868042],[1.1799999475479126,2.2320001125335693,2.748171806335449]]},
    "truck": {"tri":1014,"bounds":[[-1.0800000429153442,-1.1920929132713809e-08,-2.485823392868042],[1.0800000429153442,2.299999952316284,2.4957776069641113]]},
    "truck_lo": {"tri":634,"bounds":[[-1.0800000429153442,-1.1920929132713809e-08,-2.485823392868042],[1.0800000429153442,2.299999952316284,2.4957776069641113]]},
    "scooter_0_false": {"tri":596,"bounds":[[-0.35189056396484375,0.008999992161989212,-0.9834293127059937],[0.4034610390663147,1.369248390197754,0.8809999823570251]]},
    "scooter_0_true": {"tri":596,"bounds":[[-0.35189056396484375,0.008999992161989212,-0.9834293127059937],[0.4034610390663147,1.369248390197754,0.8809999823570251]]},
    "scooter_1_false": {"tri":708,"bounds":[[-0.35189056396484375,0.008999992161989212,-0.9834293127059937],[0.4034610390663147,1.369248390197754,0.8809999823570251]]},
    "scooter_1_true": {"tri":708,"bounds":[[-0.35189056396484375,0.008999992161989212,-0.9834293127059937],[0.4034610390663147,1.369248390197754,0.8809999823570251]]},
    "scooter_2_false": {"tri":836,"bounds":[[-0.3516372740268707,0.008999992161989212,-0.9834293127059937],[0.4034610390663147,1.369248390197754,0.8809999823570251]]},
    "scooter_2_true": {"tri":836,"bounds":[[-0.3516372740268707,0.008999992161989212,-0.9834293127059937],[0.4034610390663147,1.369248390197754,0.8809999823570251]]},
    "scooter_ride": {"tri":1508,"bounds":[[-0.35189056396484375,0.008999992161989212,-1],[0.35189056396484375,1.7152087688446045,0.8809999823570251]]},
    "scooter_handlebar": {"tri":108,"bounds":[[-0.3516372740268707,1.0410000085830688,0.3736271858215332],[0.3516372740268707,1.369248390197754,0.4713533818721771]]},
    "underbone_0_false": {"tri":696,"bounds":[[-0.361890584230423,0.008999991230666637,-1.0199999809265137],[0.4134610593318939,1.359248399734497,0.9210000038146973]]},
    "underbone_0_true": {"tri":696,"bounds":[[-0.361890584230423,0.008999991230666637,-1.0199999809265137],[0.4134610593318939,1.359248399734497,0.9210000038146973]]},
    "underbone_1_false": {"tri":808,"bounds":[[-0.361890584230423,0.008999991230666637,-1.0199999809265137],[0.4134610593318939,1.359248399734497,0.9210000038146973]]},
    "underbone_1_true": {"tri":808,"bounds":[[-0.361890584230423,0.008999991230666637,-1.0199999809265137],[0.4134610593318939,1.359248399734497,0.9210000038146973]]},
    "underbone_2_false": {"tri":952,"bounds":[[-0.36163729429244995,0.008999991230666637,-1.0199999809265137],[0.4134610593318939,1.359248399734497,0.9210000038146973]]},
    "underbone_2_true": {"tri":952,"bounds":[[-0.36163729429244995,0.008999991230666637,-1.0199999809265137],[0.4134610593318939,1.359248399734497,0.9210000038146973]]},
    "underbone_ride": {"tri":1584,"bounds":[[-0.361890584230423,0.008999991230666637,-1.0199999809265137],[0.361890584230423,1.7452088594436646,0.9210000038146973]]},
    "underbone_handlebar": {"tri":108,"bounds":[[-0.36163729429244995,1.031000018119812,0.363627165555954],[0.36163729429244995,1.359248399734497,0.4613533914089203]]},
    "bigscooter_0_false": {"tri":644,"bounds":[[-0.3718905746936798,0.008999991230666637,-1.0730825662612915],[0.42346104979515076,1.4292484521865845,0.9710000157356262]]},
    "bigscooter_0_true": {"tri":644,"bounds":[[-0.3718905746936798,0.008999991230666637,-1.0730825662612915],[0.42346104979515076,1.4292484521865845,0.9710000157356262]]},
    "bigscooter_1_false": {"tri":756,"bounds":[[-0.3718905746936798,0.008999991230666637,-1.0730825662612915],[0.42346104979515076,1.4292484521865845,0.9710000157356262]]},
    "bigscooter_1_true": {"tri":756,"bounds":[[-0.3718905746936798,0.008999991230666637,-1.0730825662612915],[0.42346104979515076,1.4292484521865845,0.9710000157356262]]},
    "bigscooter_2_false": {"tri":884,"bounds":[[-0.3716372847557068,0.008999991230666637,-1.0730825662612915],[0.42346104979515076,1.4292484521865845,0.9710000157356262]]},
    "bigscooter_2_true": {"tri":884,"bounds":[[-0.3716372847557068,0.008999991230666637,-1.0730825662612915],[0.42346104979515076,1.4292484521865845,0.9710000157356262]]},
    "bigscooter_ride": {"tri":1520,"bounds":[[-0.3718905746936798,0.008999991230666637,-1.0302443504333496],[0.3718905746936798,1.7952088117599487,0.9710000157356262]]},
    "bigscooter_handlebar": {"tri":108,"bounds":[[-0.3716372847557068,1.1009999513626099,0.41362717747688293],[0.3716372847557068,1.4292484521865845,0.5113533735275269]]},
  },
  "far": {
    "bike_false_false": "ee35f23d7053f121f04154ac4657ce89be27fa2f28fa27e619c916cb22f131d5",
    "bike_false_true": "ee35f23d7053f121f04154ac4657ce89be27fa2f28fa27e619c916cb22f131d5",
    "bike_true_false": "b37fcc2f2d15d48c3a565726ea98c582fbbcea50a66a034f7df2713c02931d21",
    "bike_true_true": "59c48dec76c14f8aefc041a1c0b0f67126f06a64fd49df7866b0a3ef8a0c0337",
    "carFarGeometry": "e45448bda36c00218b3744452dddbd2d04a0fd195e1fc065193da5e5b7489e13",
    "carFar2Geometry": "21a9c5903990b32294f31d5f51bbb86aeb75b0f7826ef0539fd94ac5cf0d6b59",
  },
  "contacts": {
    "scooter_false": {"seat":[0,0.91,-0.05000000000000002],"grip":[0.30000000000000004,1.06,0.397],"foot":[0.12,0.4,0.12],"pivot":0.4,"steer":0,"passenger":false},
    "scooter_true": {"seat":[0,0.94,-0.62],"grip":[0.30000000000000004,1.06,0.397],"foot":[0.2,0.44,-0.45999999999999996],"pivot":0.4,"steer":0,"passenger":true},
    "underbone_false": {"seat":[0,0.95,-0.05000000000000002],"grip":[0.31000000000000005,1.05,0.387],"foot":[0.17,0.38,-0.02],"pivot":0.39,"steer":0,"passenger":false},
    "underbone_true": {"seat":[0,0.97,-0.62],"grip":[0.31000000000000005,1.05,0.387],"foot":[0.2,0.41000000000000003,-0.49],"pivot":0.39,"steer":0,"passenger":true},
    "bigscooter_false": {"seat":[0,0.98,-0.01999999999999999],"grip":[0.31999999999999995,1.12,0.437],"foot":[0.13,0.48000000000000004,0.12],"pivot":0.44,"steer":0,"passenger":false},
    "bigscooter_true": {"seat":[0,1.02,-0.66],"grip":[0.31999999999999995,1.12,0.437],"foot":[0.2,0.52,-0.5],"pivot":0.44,"steer":0,"passenger":true},
    "bike_false": {"seat":[0,1.04,-0.18],"grip":[0.24,1.02,0.33],"foot":[0.12,0.38,-0.12],"pivot":0.36,"steer":0,"passenger":false},
    "bike_true": {"seat":[0,1.04,-0.18],"grip":[0.24,1.02,0.33],"foot":[0.12,0.38,-0.12],"pivot":0.36,"steer":0,"passenger":true},
    "unknown_false": {"seat":[0,0.91,-0.05000000000000002],"grip":[0.30000000000000004,1.06,0.397],"foot":[0.12,0.4,0.12],"pivot":0.4,"steer":0,"passenger":false},
    "unknown_true": {"seat":[0,0.94,-0.62],"grip":[0.30000000000000004,1.06,0.397],"foot":[0.2,0.44,-0.45999999999999996],"pivot":0.4,"steer":0,"passenger":true},
  },
  "protected": [
    [null, "import { actorLook }", "03c445bac5fd9bca1f4a5b7b5fded1a0ea6a4a2239daf0067bfe90ffb582c22a"],
    ["import { mergeGeometries }", "export const CH = {", "5d54c15c4d5b1e8302df2ad32929fb2de30ef71fb1f6034e2e92110a87c48d28"],
    ["// bit 0/1/4", "function bikeWheel(", "7fc85162bc948978e8a3ca74249dfec240885c4ac379c9a7849fd8da0170ec1e"],
    ["export const BIKE_TYPES", "export function motorbikeGeometry(", "36de3c10eda2e366c4102847428ff9515805c7ec09ca2db404bf4592e1488f7e"],
    ["export function riderContacts(", "// mặt cắt thân (", "1caf59df928a08a6faa0490fed3c645ed40c8d8e9de14822ff127adbefd9f780"],
    ["// LOD XA ô tô:", "  else if (ch < 6.5", "0bae6be342bec858f2da6903122a7a9b1e9b73b6f0c830654e3ced5cc1d63f73"],
    ["  else if (ch < 7.5)", "  vKitLamp =", "954996599288e2351be1df493e348517402b7c234a1a7c67de9302f340d024c4"],
    ["  float m = step(1.5, aKit.w);", "const GL_LAMP =", "2cb5894ecc0865530ccd3ca6437332690f4fb8493c7bf95df68aa1591ee28984"],
    ["const _mats =", "  const look = actorLook();", "c6a349a7c7e89f3ec2752a3b092e23ca45ad18181b7239dd7dfb6c11918d364b"],
    ["  if (_mats.has(key))", "  m.customProgramCacheKey =", "f12378c195b79d14c88aa6bde9b00d8e422a7e5705eedda88974f6c2bea18ede"],
    ["  // bóng đổ (props:", "  if (look) look.applyKit", "52eb8d0c3ddafdca2dd017a193b6b83007bd8cf5c88d7c1ca839c713de16f82c"],
    ["  _mats.set(key, m);", null, "c4493857ff8af7d94a29752ff92b109fa1d52a6fe97e7e35ad466ea47170baf5"],
    ["  if (rider === 'ride') {\n    person(", "  const g = K.build();\n  g.userData.shadow = [0.42", "84cadff35356b1899220c1615c637c57d7332117f60cba99cc7dfb6450cb0ce0"],
  ],
  "low": {
    "sedan_lo": "709e62cc6605e18f47bebd4523f826b4d56f9516252b003c17545d0baf4c46a8",
    "hatch_lo": "8935d7ec0e2c3670e5c629663b170cc487fe522af6876cb95b7c7abee4e124bf",
    "suv_lo": "98ad735ad6b21f1dee37072565225fdd10bc22e95d7a59e435e386b344fa7d37",
    "mpv_lo": "72c6311779c9c905c9d72fc31166408711889e2d4a3364eb83637a0f2edac7af",
    "van_lo": "2f9ff9d0fd01a0a2c971a65d512cde5769ae0191b67bcf59e0d67668e16cb0a6",
    "truck_lo": "de93bc069c75bb578af80cbfa327d5b3e6f5cb1c88e7f52f964691bc68005c3a",
    "scooter_0_false": "1ae155faca4344026b9c048b31d25f229c044fcbdc894c007466a9bb6c3495dc",
    "scooter_0_true": "1ae155faca4344026b9c048b31d25f229c044fcbdc894c007466a9bb6c3495dc",
    "underbone_0_false": "634f0b06511ac79b86046a21f19c0ef746eef3d486e5bf430715f5325cac5e50",
    "underbone_0_true": "634f0b06511ac79b86046a21f19c0ef746eef3d486e5bf430715f5325cac5e50",
    "bigscooter_0_false": "0f41199df74761477e277e3275da3e5ad6a1eb6544dbfffba59268db585b45c2",
    "bigscooter_0_true": "0f41199df74761477e277e3275da3e5ad6a1eb6544dbfffba59268db585b45c2",
  },
  "riderTriangles": 832,
};

function digest(g) {
  const h = createHash('sha256');
  for (const [k, a] of Object.entries(g.attributes).sort()) { h.update(k); h.update(Buffer.from(a.array.buffer)); }
  if (g.index) h.update(Buffer.from(g.index.array.buffer));
  h.update(JSON.stringify(g.groups)); h.update(JSON.stringify(g.userData));
  return h.digest('hex');
}
function contract(g, name, budget) {
  const old = BASE.contracts[name], count = M.triCount(g);
  assert.ok(count <= budget, `${name}: ${count} > ${budget} triangles`);
  assert.deepEqual(g.groups, [], `${name}: one merged material, no extra groups`);
  assert.deepEqual(Object.keys(g.attributes).sort(), ['aKit', 'color', 'normal', 'position']);
  for (const [key, a] of Object.entries(g.attributes)) {
    assert.ok(Array.from(a.array).every(Number.isFinite), `${name}: finite ${key}`);
    assert.equal(a.count, g.attributes.position.count);
  }
  const bounds = [g.boundingBox.min.toArray(), g.boundingBox.max.toArray()];
  for (let axis = 0; axis < 3; axis++) {
    const size = old.bounds[1][axis] - old.bounds[0][axis];
    assert.ok(Math.abs(bounds[1][axis] - bounds[0][axis] - size) <= size * .03 + 1e-6, `${name}: size axis ${axis}`);
    for (let side = 0; side < 2; side++) assert.ok(Math.abs(bounds[side][axis] - old.bounds[side][axis]) <= size * .03 + 1e-6, `${name}: bound ${side}/${axis}`);
  }
  assert.ok(g.index.array.every(i => i < g.attributes.position.count), `${name}: valid indices`);
  // Kit's shader decodes metalness with step(1.5, aKit.w): only 0/1 is supported.
  const kit = g.attributes.aKit;
  for (let i = 0; i < kit.count; i++) {
    const packed = kit.getW(i);
    assert.ok(packed >= 0 && (packed <= 1 || packed >= 2 && packed <= 3), `${name}: invalid roughness/metal encoding ${packed}`);
  }
  // Normals must be usable for day/night lighting, including inset glass and open rims.
  const n = g.attributes.normal;
  for (const i of new Set(g.index.array)) assert.ok(Math.hypot(n.getX(i), n.getY(i), n.getZ(i)) > .5, `${name}: zero normal ${i}`);
  return count;
}

for (const type of M.CAR_TYPES) for (const lo of [false, true]) test(`A17 ${type}${lo ? ' low' : ' near'}: budget, bounds and one material`, () => {
  const g = M.carGeometry(type, { lo });
  contract(g, type + (lo ? '_lo' : ''), type === 'truck' ? BASE.contracts.truck.tri : 2500);
  assert.deepEqual(g.userData.shadow, [({sedan:1.73,hatch:1.66,suv:1.85,mpv:1.78,van:1.98,truck:1.74})[type]/2+.18, g.userData.len/2+.18, type==='truck'?.62:.6]);
  g.dispose();
});
for (const type of M.BIKE_TYPES) {
  for (const det of [0, 1, 2]) for (const helmets of [false, true]) test(`A17 ${type} detail ${det}, helmets ${helmets}: body <= 1200`, () => {
    const g = M.motorbikeGeometry(type, { det, helmets });
    contract(g, `${type}_${det}_${helmets}`, 1200);
    assert.deepEqual(g.userData.shadow, [.42, 1.12, .5]); g.dispose();
  });
  test(`A17 ${type}: separate player steering keeps body budget and bounds`, () => {
    const g = M.motorbikeGeometry(type, { det: 2, handlebars: false });
    contract(g, type + '_split', 1200); g.dispose();
  });
  test(`A17 ${type}: unchanged baked rider cost and steering envelope`, () => {
    const g = M.motorbikeGeometry(type, { rider: 'ride' }), bare = M.motorbikeGeometry(type, { det: 1 });
    // This exact difference includes the unchanged people/cargo and parked-only accessories.
    const overhead = BASE.contracts[type + '_ride'].tri - BASE.contracts[type + '_1_true'].tri;
    assert.equal(M.triCount(g) - M.triCount(bare), overhead);
    contract(g, type + '_ride', 1200 + BASE.riderTriangles);
    const hb = M.motorbikeHandlebarGeometry(type); contract(hb, type + '_handlebar', 160);
    g.dispose(); bare.dispose(); hb.dispose();
  });
}

test('A17 far LOD buffers, metadata and groups remain byte-for-byte identical', () => {
  for (const rider of [false, true]) for (const helmets of [false, true]) {
    const g = M.motorbikeFarGeometry({ rider, helmets });
    assert.equal(digest(g), BASE.far[`bike_${rider}_${helmets}`]); g.dispose();
  }
  for (const name of ['carFarGeometry', 'carFar2Geometry']) { const g = M[name](); assert.equal(digest(g), BASE.far[name]); g.dispose(); }
});
test('A17 all rider contacts preserve base outputs through steering and passenger variants', () => {
  for (const type of [...M.BIKE_TYPES, 'bike', 'unknown']) for (const passenger of [false, true]) {
    for (let i = -128; i <= 128; i++) {
      const steer = i * Math.PI / 128;
      assert.deepEqual(M.riderContacts(type, passenger, steer), { ...BASE.contacts[`${type}_${passenger}`], steer });
    }
  }
});
test('A17 shared kit, poses, far LODs and material/shader code are untouched', () => {
  const src = readFileSync(new URL('../js/models_kit.js', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
  const failures = checkPinnedRegions(src, BASE.protected, { file: 'js/models_kit.js' });
  assert.equal(failures.length, 0, failures.map(failure => failure.message).join('\n'));
  assert.ok(M.kitMaterial({ std: true }).isMeshStandardMaterial);
  assert.ok(M.kitMaterial({ std: false }).isMeshLambertMaterial);
});
test('A17 wheel arches are holes in painted bodywork, not dark decals', () => {
  const specs = {sedan:[.305,1.32,-1.25],hatch:[.295,1.2,-1.18],suv:[.36,1.38,-1.33],mpv:[.325,1.42,-1.33],van:[.345,1.88,-1.42],truck:[.3,1.72]};
  for (const [type, [R, ...axles]] of Object.entries(specs)) {
    const g = M.carGeometry(type), p = g.attributes.position, k = g.attributes.aKit, ix = g.index.array;
    const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), hit = new THREE.Vector3();
    for (const z of axles) for (const offset of [-.4, 0, .4]) {
      const ray = new THREE.Ray(new THREE.Vector3(3, R*1.2, z+R*offset), new THREE.Vector3(-1,0,0));
      for (let i = 0; i < ix.length; i += 3) {
        if (![ix[i],ix[i+1],ix[i+2]].every(j => k.getX(j) === M.CH.PAINT)) continue;
        a.fromBufferAttribute(p,ix[i]); b.fromBufferAttribute(p,ix[i+1]); c.fromBufferAttribute(p,ix[i+2]);
        assert.equal(ray.intersectTriangle(a,b,c,false,hit), null, `${type}: painted surface across wheel opening`);
      }
    }
    g.dispose();
  }
});

test('A17 reduced near geometry remains byte-identical for tier-zero callers', () => {
  for (const type of M.CAR_TYPES) { const g = M.carGeometry(type, { lo: true }); assert.equal(digest(g), BASE.low[type + '_lo']); g.dispose(); }
  for (const type of M.BIKE_TYPES) for (const helmets of [false, true]) { const g = M.motorbikeGeometry(type, { lo: true, helmets }); assert.equal(digest(g), BASE.low[`${type}_0_${helmets}`]); g.dispose(); }
});
