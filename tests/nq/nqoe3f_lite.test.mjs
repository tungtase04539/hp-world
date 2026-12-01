await import('../net/register.mjs');
const {envSkip, gitHas} = await import('../helpers/env_gate.mjs');
const {default: test} = await import('node:test');
const {default: assert} = await import('node:assert/strict');
const {spawnSync, execFileSync} = await import('node:child_process');
const {readFileSync} = await import('node:fs');
const {createHash} = await import('node:crypto');
process.env.GIT_NO_LAZY_FETCH = '1';
const n1 = await import('../../js/n1_character.js');

test('NQ outfits use lite at tiers 1/2; other outfits retain their tier decision', () => {
  assert.equal(typeof n1.n1LiteFor, 'function');
  for (const key of ['nq_hs', 'nq_hsw', 'nq_cn', 'nq_le']) {
    assert.deepEqual([1, 2, 3].map(tier => n1.n1LiteFor(key, tier)), [true, true, false], key);
  }
  for (const key of [null, 'phuong_do', 'cong_nhan', 'nq_unknown']) {
    assert.deepEqual([1, 2, 3].map(tier => n1.n1LiteFor(key, tier)), [true, false, false], String(key));
  }
});

// Exercise the real preload, first actor request, appearance changes and LOD
// ticks with fresh module caches for each tier. No browser or asset fixtures.
const probe = `
await import('./tests/net/register.mjs');
const assert = (await import('node:assert/strict')).default;
const THREE = await import('three');
const {GLTFLoader} = await import('three/addons/loaders/GLTFLoader.js');
const {configureN1Assets} = await import('./js/n1_assets.js');
const {preloadN1, makeN1Player} = await import('./js/n1_character.js');
const tier = Number(process.env.HP_TIER), requests = [], rigs = [];
configureN1Assets({male:'probe-male', female:'probe-female'}, s => s, s => s.replace('assets/', 'assets_lite/'));
GLTFLoader.prototype.loadAsync = async url => {
  requests.push(url);
  const scene = new THREE.Group(), hip = new THREE.Bone(); hip.name = 'Hips'; scene.add(hip);
  const geometry = new THREE.BoxGeometry(.1, .1, .1), count = geometry.attributes.position.count;
  geometry.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(new Uint16Array(count * 4), 4));
  const weights = new Float32Array(count * 4); for (let i=0;i<count;i++) weights[i*4]=1;
  geometry.setAttribute('skinWeight', new THREE.Float32BufferAttribute(weights, 4));
  const mesh = new THREE.SkinnedMesh(geometry, new THREE.MeshStandardMaterial());
  mesh.bind(new THREE.Skeleton([hip])); scene.add(mesh);
  return {scene, animations:[new THREE.AnimationClip('Idle', 1, [])]};
};
try {
  for (const key of ['nq_hs', 'nq_hsw', 'nq_cn', 'nq_le']) for (const gender of ['male', 'female']) {
    // Explicit false cannot opt a T2M NQ preload into full assets.
    await preloadN1({gender, override:key, lite:false});
    const rig = makeN1Player({gender, costumeOverride:key}); rigs.push(rig); await rig.ready;
    assert.equal(rig.n1Status().error, null);
    assert.equal(rig.n1Status().loaded, true);
  }
  const full = () => requests.filter(p => p.startsWith('assets/n2/nq_'));
  assert.equal(full().length, tier <= 2 ? 0 : 4, 'full template cache cap includes preloads and both genders');
  assert.equal(new Set(full()).size, full().length, 'actors share preloaded templates');
  assert.equal(rigs.filter(r => r.n1Status().lod === 'full').length, tier <= 2 ? 0 : 4);
  const duplicate = makeN1Player({gender:'male', costumeOverride:'nq_hs'}); rigs.push(duplicate); await duplicate.ready;
  assert.equal(full().length, tier <= 2 ? 0 : 4, 'duplicates do not consume a distinct slot');
  for (const distance of [40, 0, 40, 0]) {
    for (const rig of rigs) rig.tickN1(.02, distance);
    await Promise.all(rigs.map(r => r.ready));
    assert.equal(full().length, tier <= 2 ? 0 : 4, 'distance ticks cannot bypass the cap');
    if (distance === 40) assert.ok(rigs.every(r => r.n1Status().lod === 'lite'));
  }
  rigs[0].setCostumeOverride(null); await rigs[0].ready;
  assert.equal(rigs[0].n1Status().lod, tier <= 1 ? 'lite' : 'full', 'removing NQ restores the normal tier rule immediately');
  rigs[0].setCostumeOverride('nq_hs'); await rigs[0].ready;
  assert.equal(rigs[0].n1Status().lod, tier <= 2 ? 'lite' : 'full');
  console.log(JSON.stringify({tier, full:full(), lods:rigs.map(r => r.n1Status().lod)}));
} finally { for (const rig of rigs) rig.disposeN1(); }
`;
for (const tier of [1, 2, 3]) test(`NQ preload and actors retain the bounded LOD policy at tier ${tier}`, () => {
  const child = spawnSync(process.execPath, ['--input-type=module', '--eval', probe], {
    cwd: new URL('../../', import.meta.url), env: {...process.env, HP_TIER:String(tier)}, encoding:'utf8', timeout:30000
  });
  assert.equal(child.status, 0, child.stdout + child.stderr);
});

// Count live full allocations, including deferred requests, rather than the
// cumulative fetch count: a released slot may legitimately be loaded again.
const slotProbe = probe.slice(0, probe.indexOf('try {')) + `
const originalLoad = GLTFLoader.prototype.loadAsync;
const live = new Set(), deferred = new Map(); let peak = 0, holdNextLite = null;
GLTFLoader.prototype.loadAsync = async url => {
  const full = url.startsWith('assets/n2/nq_');
  if (full) { live.add(url); peak = Math.max(peak, live.size); assert.ok(live.size <= 4, 'at most four full requests/allocations alive'); }
  if (process.env.DEFER_FULL === '1' && full) await new Promise(resolve => deferred.set(url, resolve));
  if (!full && holdNextLite) { const pending = holdNextLite; holdNextLite = null; await pending; }
  const gltf = await originalLoad(url);
  if (full) gltf.scene.children.find(o => o.isMesh).geometry.addEventListener('dispose', () => live.delete(url));
  return gltf;
};
const settle = async () => { for (let i=0;i<4;i++) { await Promise.all(rigs.map(r => r.ready)); await new Promise(r => setImmediate(r)); } };
try {
  for (const [i,key] of ['nq_hs','nq_hsw','nq_cn','nq_le'].entries()) {
    const r = makeN1Player({costumeOverride:key}); rigs.push(r); r.tickN1(.02, [3,19,8,12][i]);
    if (process.env.DEFER_FULL !== '1') await r.ready;
  }
  await new Promise(r => setImmediate(r));
  assert.equal(live.size, 4);
  // Share the farthest slot: evicting it must demote every user of that look.
  const duplicate = makeN1Player({costumeOverride:'nq_hsw'}); rigs.push(duplicate); duplicate.tickN1(.02, 21);
  const local = makeN1Player({gender:'female', costumeOverride:'nq_cn'}); rigs.push(local);
  local.markLocalN1();
  local.tickN1(.02);
  if (process.env.DEFER_FULL === '1') {
    await new Promise(r => setImmediate(r));
    assert.equal(live.size, 4, 'local replacement waits for an evicted in-flight request');
    for (const resolve of deferred.values()) resolve();
    await new Promise(r => setImmediate(r));
    for (const resolve of deferred.values()) resolve();
  }
  await settle();
  assert.equal(local.n1Status().lod, 'full', 'fifth distinct look belongs to local player and must be full at T3');
  assert.equal(rigs[1].n1Status().lod, 'lite', 'farthest remote look is demoted');
  assert.equal(duplicate.n1Status().lod, 'lite', 'all users of an evicted look are demoted');
  assert.equal(rigs[0].n1Status().lod, 'full', 'nearer remote retains full');
  assert.equal(live.size, 4); assert.equal(peak, 4);
  if (process.env.DEFER_FULL === '1') process.env.DEFER_FULL = '0';
  // Local gender/look changes cannot keep an unused previous full template.
  let finishLite;
  holdNextLite = new Promise(resolve => { finishLite = resolve; });
  local.setGender('male');
  await new Promise(r => setImmediate(r));
  assert.ok(local.group.getObjectByName('N1_female'), 'visible old actor survives the pending wardrobe bridge');
  assert.equal(live.size, 4, 'pending wardrobe keeps the existing full allocation within the cap');
  finishLite(); await settle();
  assert.equal(local.n1Status().lod, 'full'); assert.equal(live.size, 3);
  local.setCostumeOverride('nq_hsw'); await settle();
  assert.equal(local.n1Status().lod, 'full');
  // Disposing one shared user preserves the allocation; the last frees it.
  const shared = makeN1Player({costumeOverride:'nq_hs'}); rigs.push(shared); await shared.ready;
  rigs[0].disposeN1(); await settle(); assert.ok(live.has('assets/n2/nq_hs_male.glb'));
  shared.disposeN1(); await settle(); assert.ok(!live.has('assets/n2/nq_hs_male.glb'), 'last user disposal releases the slot and its resources');
  for (const rig of rigs) rig.disposeN1(); await settle(); assert.equal(live.size, 0);
  const next = makeN1Player({gender:'female',costumeOverride:'nq_le'}); rigs.push(next); await next.ready;
  assert.equal(next.n1Status().lod, 'full', 'a later actor can reuse a released slot');
  console.log(JSON.stringify({tier, peak, full:[...live]}));
} finally { for (const resolve of deferred.values()) resolve(); for (const r of rigs) r.disposeN1(); }
`;
for (const deferred of [false, true]) test(`T3 local fifth look evicts farthest shared remote; slots release${deferred ? ' with loads pending' : ''}`, () => {
  const child = spawnSync(process.execPath, ['--input-type=module', '--eval', slotProbe], {
    cwd: new URL('../../', import.meta.url), env: {...process.env, HP_TIER:'3', DEFER_FULL:deferred?'1':'0'}, encoding:'utf8', timeout:30000
  });
  assert.equal(child.status, 0, child.stdout + child.stderr);
});

const previewProbe = probe.slice(0, probe.indexOf('try {')) + `
const {readFileSync} = await import('node:fs');
const mainLines = readFileSync('./js/main.js', 'utf8').split(String.fromCharCode(10));
const playerLine = mainLines.findIndex(line => line.startsWith('const player = makeN1Player('));
assert.ok(playerLine >= 0, 'the actual game-player setup must be exercised');
const playerSetup = mainLines[playerLine] + (mainLines[playerLine+1] === 'player.markLocalN1();' ? mainLines[playerLine+1] : '');
// Run the fitting room's actual frame callback; only the renderer/RAF boundary
// is fake. The actor and the shared full-template scheduler are production code.
const source = readFileSync('./js/ui/economy-preview.js', 'utf8')
  .replace(/^import .*;$/gm, '').replace('export function', 'function');
class PreviewRenderer {
  domElement = {setAttribute() {}, remove() {}};
  setPixelRatio() {} setSize() {} render() {} dispose() {} forceContextLoss() {}
}
const callbacks = new Map(); let frame = 0, preview, previewDistance;
globalThis.devicePixelRatio = 1;
globalThis.requestAnimationFrame = callback => { callbacks.set(++frame, callback); return frame; };
globalThis.cancelAnimationFrame = id => callbacks.delete(id);
const makePreview = options => {
  preview = makeN1Player({...options, costumeOverride:'nq_hs'}); rigs.push(preview);
  const tick = preview.tickN1;
  preview.tickN1 = (dt, distance) => { previewDistance = distance; tick(dt, distance); };
  return preview;
};
const createFittingRoom = Function('THREE', 'makeN1Player', source + '; return createFittingRoom;')(
  {...THREE, WebGLRenderer:PreviewRenderer}, makePreview);
const room = createFittingRoom({append() {}});
const previewFrame = () => {
  const [id, callback] = callbacks.entries().next().value;
  callbacks.delete(id); callback(performance.now() + 100);
};
const settle = async () => { for (let i=0;i<4;i++) { await Promise.all(rigs.map(r => r.ready)); await new Promise(r => setImmediate(r)); } };
try {
  previewFrame(); await preview.ready;
  for (const [i,key] of ['nq_hsw','nq_cn','nq_le'].entries()) {
    const remote = makeN1Player({costumeOverride:key}); rigs.push(remote);
    remote.tickN1(.02, [4,8,12][i]); await remote.ready;
  }
  // Execute the game's actual player-creation/role call, keeping only the
  // appearance/asset boundary controlled by the fixture.
  const local = Function('makeN1Player', 'appearance', playerSetup + '; return player;')(
    options => { const rig = makeN1Player({...options,costumeOverride:'nq_cn'}); rigs.push(rig); return rig; }, {gender:'female'});
  local.tickN1(.02); await settle();
  assert.equal(local.n1Status().lod, 'full', 'preview first: the later local player must get full at T3');
  assert.equal(previewDistance, 0, 'fitting-room ticks explicitly pass a non-local distance');
  assert.equal(rigs[3].n1Status().lod, 'lite', 'farthest remote yields its full slot');
  local.disposeN1();
  assert.equal(local.markLocalN1(), false, 'a disposed actor cannot reclaim local priority');
  previewFrame();
  // Even an unmarked caller omitting distance cannot claim the vacant role.
  preview.tickN1(.02);
  rigs[3].tickN1(.02, 12); await settle();
  assert.equal(rigs[3].n1Status().lod, 'full', 'refill all four slots before the replacement local arrives');
  const replacement = makeN1Player({gender:'female',costumeOverride:'nq_le'}); rigs.push(replacement);
  replacement.markLocalN1(); replacement.tickN1(.02); await settle();
  assert.equal(replacement.n1Status().lod, 'full', 'preview after local disposal cannot steal replacement priority');
  assert.equal(rigs[3].n1Status().lod, 'lite', 'replacement local again demotes the farthest remote');
  replacement.tickN1(.02, 40); await settle();
  assert.equal(replacement.n1Status().lod, 'full', 'explicit local role survives distance-bearing ticks');
} finally { room.dispose(); for (const rig of rigs) rig.disposeN1(); }
`;
test('T3 fitting-room preview before local and after disposal cannot claim local priority', () => {
  const child = spawnSync(process.execPath, ['--input-type=module', '--eval', previewProbe], {
    cwd: new URL('../../', import.meta.url), env: {...process.env, HP_TIER:'3'}, encoding:'utf8', timeout:30000
  });
  assert.equal(child.status, 0, child.stdout + child.stderr);
});

const litePins = {
  nq_cn_female:'c5ec24de11ae88ab73f0a9c81793626d4b70fe70ea2def44e098cf3ef7440db6',
  nq_cn_male:'35e5b09142857ccb6d80f20e712a2051bf33d51b97d643e51030b332926c3cf8',
  nq_hsw_female:'974a5df947191cff034e2a093d2b33290ea9dfc8e13d351e979d2a03ecec227e',
  nq_hsw_male:'999ea408c7296c6c5badf52956b3c34984ec34fa55f5b2063d410436f723d6ec'
};
function readRebakedLite(name) {
  const path = `assets_lite/n2/${name}.glb`;
  const bytes = readFileSync(new URL('../../' + path, import.meta.url));
  if (createHash('sha256').update(bytes).digest('hex') === litePins[name]) return bytes;
  const options = {cwd:new URL('../../', import.meta.url), timeout:30000, maxBuffer:32*1048576,
    stdio:['ignore','pipe','pipe'], env:{...process.env,GIT_NO_LAZY_FETCH:'1'}};
  // CI may hydrate assets from ASSETS_SHA over the source checkout. These four
  // rebakes are not published at that pin: only an exact published overlay may
  // select the current code commit's blob. Arbitrary disk drift still fails.
  let published;
  try { published = execFileSync('git', ['show', `${pin}:${path}`], options); }
  catch { return bytes; } // Archives still run the unchanged hash assertion.
  if (!bytes.equals(published)) return bytes;
  return execFileSync('git', ['show', `HEAD:${path}`], options);
}
for (const [name, sha256] of Object.entries(litePins)) test(`${name} in-tree lite is pinned, skinned/animated, meshopt and PNG1024 within 14.9k`, async () => {
  const {readGlb, imageBytes} = await import('../../tools/lib/glb_io.mjs');
  const bytes = readRebakedLite(name);
  assert.equal(createHash('sha256').update(bytes).digest('hex'), sha256, name);
  const lite = readGlb(bytes), q = lite.json.meshes[0].primitives[0];
  assert.ok(lite.json.accessors[q.indices].count / 3 <= 14900, name);
  assert.ok(lite.json.extensionsRequired.includes('EXT_meshopt_compression'), name);
  assert.ok(lite.json.skins.length > 0 && lite.json.skins.every(skin => skin.joints.length > 0), name);
  assert.ok(lite.json.nodes.some(node => node.skin !== undefined), name);
  for (const attribute of ['JOINTS_0','WEIGHTS_0']) assert.ok(Number.isInteger(q.attributes[attribute]), `${name}: ${attribute}`);
  for (const clip of ['Idle','Walk','Run','Wave','Phone','SitDown','Sit','Stand']) {
    assert.ok(lite.json.animations.some(animation => animation.name === clip && animation.channels.length > 0), `${name}: ${clip}`);
  }
  assert.ok(lite.json.images.length > 0, name);
  for (const [index, image] of lite.json.images.entries()) {
    assert.equal(image.mimeType, 'image/png');
    const png = imageBytes(lite, index);
    assert.equal(png.subarray(1,4).toString(), 'PNG');
    assert.deepEqual([png.readUInt32BE(16),png.readUInt32BE(20)],[1024,1024]);
  }
});

const pin = readFileSync(new URL('../../js/assets.js', import.meta.url), 'utf8').match(/ASSETS_SHA = '([a-f0-9]{40})'/)[1];
for (const name of Object.keys(litePins)) {
  const donor = `${pin}:assets/n2/${name}.glb`;
  test(`${name} rebaked lite retains source hands/midface, clips and bind/skin contract`, {
    skip:envSkip('NQOE3FFUFU-full-donor', {missing:gitHas(donor) ? [] : [donor],
      owner:'NQOE3FFUFU', hint:'provide the local pinned full donor object; no network fetch'})
  }, async () => {
    const {readGlb} = await import('../../tools/lib/glb_io.mjs');
    const {accessorData, anatomyRegions} = await import('../../tools/npc4_lite_geom.mjs');
    const src = readGlb(execFileSync('git', ['show', donor], {
      cwd: new URL('../../', import.meta.url), timeout:30000, maxBuffer:32*1048576, env:{...process.env,GIT_NO_LAZY_FETCH:'1'}
    }));
    const lite = readGlb(readRebakedLite(name));
    const p = src.json.meshes[0].primitives[0], q = lite.json.meshes[0].primitives[0];
    const data = async (glb, primitive) => ({
      pos:await accessorData(glb,primitive.attributes.POSITION), uv:await accessorData(glb,primitive.attributes.TEXCOORD_0),
      normal:await accessorData(glb,primitive.attributes.NORMAL), joints:await accessorData(glb,primitive.attributes.JOINTS_0),
      weights:await accessorData(glb,primitive.attributes.WEIGHTS_0), indices:await accessorData(glb,primitive.indices)
    });
    const a = await data(src,p), b = await data(lite,q), regions = await anatomyRegions(src);
    const vertex = (d,i) => [d.pos.slice(i*3,i*3+3),d.uv.slice(i*2,i*2+2),d.normal.slice(i*3,i*3+3),
      d.joints.slice(i*4,i*4+4),d.weights.slice(i*4,i*4+4)].flatMap(v=>Array.from(v,Math.fround)).join(',');
    const triangle = (d,t) => [0,1,2].map(k=>vertex(d,d.indices[t*3+k])).sort().join('|');
    const retained = new Set(Array.from({length:b.indices.length/3},(_,t)=>triangle(b,t)));
    let minY=Infinity,maxY=-Infinity,hands=0,face=0;
    for (const t of regions.face) for (let k=0;k<3;k++) { const y=a.pos[a.indices[t*3+k]*3+1]; minY=Math.min(minY,y); maxY=Math.max(maxY,y); }
    const names = src.json.skins[0].joints.map(i=>src.json.nodes[i].name);
    for (let t=0;t<a.indices.length/3;t++) {
      let hand=false,midface=false,robe=false;
      for (let k=0;k<3;k++) {
        const i=a.indices[t*3+k],y=a.pos[i*3+1]; let weight=0;
        for(let j=0;j<4;j++)if(/Hand/.test(names[a.joints[i*4+j]]))weight+=a.weights[i*4+j];
        hand ||= weight>.15;
        midface ||= regions.face.has(t)&&y>minY+.40*(maxY-minY)&&y<minY+.70*(maxY-minY)&&a.pos[i*3+2]>0;
        robe ||= name==='nq_cn_female'&&((y>1&&y<1.43&&a.pos[i*3+2]<-.085&&Math.abs(a.pos[i*3])<.11)
          ||(y>.48&&y<.68&&a.pos[i*3+2]>.035&&Math.abs(a.pos[i*3])<.09));
      }
      if(hand||midface||robe)assert.ok(retained.has(triangle(a,t)), `${name}: protected source triangle ${t} and its skin/UV/normal must survive`);
      hands+=Number(hand); face+=Number(midface);
    }
    assert.ok(hands>0&&face>0);
    assert.equal(lite.json.extras.nqoe3ffu.protectedHandTriangles,hands);
    assert.equal(lite.json.extras.nqoe3ffu.protectedFaceTriangles,face);
    assert.deepEqual(lite.json.animations,src.json.animations,'original clip channels and timing retained');
    assert.deepEqual(lite.json.skins,src.json.skins,'original bind/skin contract retained');
  });
}
