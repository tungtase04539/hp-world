await import('../net/register.mjs');
const { default: test } = await import('node:test');
const { default: assert } = await import('node:assert/strict');
const own = async name => {
  const url = new URL('../../tools/char/nqocq2/' + name + '.mjs', import.meta.url);
  return import(url.href).catch(error => {
    if (error.code === 'ERR_MODULE_NOT_FOUND' && error.url === url.href) return {};
    throw error;
  });
};
const metrics = await own('metrics'), texture = await own('texture'), bundle = await own('bundle'), build = await own('build');
const need = (module, key) => { assert.equal(typeof module[key], 'function', 'NQOCQ2 provides ' + key); return module[key]; };

test('NQOCQ2 exposes an independent fail-closed quality gate', () => {
  assert.equal(typeof metrics.measureQuality, 'function', 'quality gate is required');
  assert.throws(() => metrics.measureQuality({}), /missing|quality|evidence/i);
});

function plate(w = 64, h = 64, colour = [60, 70, 90, 255]) {
  const rgba = Buffer.alloc(w * h * 4); for (let i = 0; i < w * h; i++) rgba.set(colour, i * 4);
  return { rgba, width: w, height: h, mask: new Uint8Array(w * h).fill(1) };
}

test('NQOCQ2 concept correction has no legacy clamp or 2000-texel exemption', () => {
  const p = plate(16, 16, [4, 9, 20, 255]), frozen = Buffer.from(p.rgba);
  const out = need(texture, 'correctRegion')(p.rgba, p.mask, [90, 110, 150]);
  assert.equal(out.count, 256); assert.ok(out.deltaE76 <= 6); assert.ok(out.lightnessRatio > 1.35);
  assert.deepEqual(p.rgba, frozen);
  assert.throws(() => texture.correctRegion(p.rgba, new Uint8Array(256), [90, 110, 150]), /empty/);
});

test('NQOCQ2 nearest padding is chart/region isolated, stable, and never changes occupied neighbours', () => {
  const p = plate(9, 3), occupied = new Uint8Array(27), chart = new Uint32Array(27), region = new Uint16Array(27);
  for (const [i, c, r, rgb] of [[10, 1, 1, [210, 30, 40, 255]], [16, 2, 2, [20, 30, 190, 255]]]) {
    occupied[i] = 1; chart[i] = c; region[i] = r; p.rgba.set(rgb, i * 4);
  }
  const args = [p.rgba, 9, 3, { occupied, chart, region }, { radius: 4 }];
  const a = need(texture, 'padCharts')(...args), b = texture.padCharts(...args);
  assert.deepEqual(a.rgba, b.rgba); assert.deepEqual(a.owner, b.owner);
  assert.equal(a.owner[13], 10); assert.deepEqual(a.rgba.subarray(16 * 4, 17 * 4), p.rgba.subarray(16 * 4, 17 * 4));
  assert.deepEqual(Array.from(a.rgba.subarray(12 * 4, 13 * 4)), [210, 30, 40, 255]);
  assert.deepEqual(Array.from(a.rgba.subarray(14 * 4, 15 * 4)), [20, 30, 190, 255]);
});

test('NQOCQ2 cloth detector rejects a native one-pixel crack and preserves a broad fold', () => {
  const p = plate(); for (let y = 15; y < 43; y++) p.rgba.set([230, 230, 230, 255], (y * 64 + 32) * 4);
  assert.equal(need(metrics, 'measureCloth')(p).pass, false);
  const fold = plate(); for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) {
    const d = Math.round(10 * Math.cos((x - 32) / 20)); fold.rgba.set([60 + d, 70 + d, 90 + d, 255], (y * 64 + x) * 4);
  }
  assert.equal(metrics.measureCloth(fold).pass, true);
  const authored = new Uint8Array(4096); for (let y = 15; y < 43; y++) authored[y * 64 + 32] = 1;
  assert.equal(metrics.measureCloth({ ...p, authored }).pass, true);
  assert.throws(() => metrics.measureCloth({ ...p, mask: new Uint8Array(4096) }), /ROI|cloth/);
});

test('NQOCQ2 hair gate rejects fringe/interior defects and keeps an approved wisp', () => {
  const p = plate(64, 64, [232, 238, 245, 255]), hidden = Buffer.from(p.rgba), hair = new Uint8Array(4096);
  for (let y = 12; y < 50; y++) for (let x = 20; x < 44; x++) { hair[y * 64 + x] = 1; p.rgba.set([20, 24, 30, 255], (y * 64 + x) * 4); }
  for (let y = 8; y < 14; y++) { hair[y * 64 + 24] = 1; p.rgba.set([20, 24, 30, 255], (y * 64 + 24) * 4); }
  const args = { ...p, hidden, hair, referenceHair: hair };
  assert.equal(need(metrics, 'measureHair')(args).pass, true);
  const bad = Buffer.from(p.rgba); for (const i of [30 * 64 + 45, 31 * 64 + 45]) bad.set([255, 180, 255, 255], i * 4);
  assert.equal(metrics.measureHair({ ...args, rgba: bad }).pass, false);
  const inside = Buffer.from(p.rgba); inside.set([200, 240, 230, 255], (30 * 64 + 30) * 4);
  assert.equal(metrics.measureHair({ ...args, rgba: inside }).pass, false);
  assert.throws(() => metrics.measureHair({ ...args, hair: new Uint8Array(4096) }), /ROI|hair/);
});

test('NQOCQ2 emblem support is independent: boxed, deleted and unreadable emblems fail', () => {
  const p = plate(), disabled = Buffer.from(p.rgba), support = new Uint8Array(4096);
  for (let y = 22; y < 42; y++) for (let x = 22; x < 42; x++) if ((x - 32) ** 2 + (y - 32) ** 2 < 80) support[y * 64 + x] = 1;
  const shown = Buffer.from(p.rgba); for (let i = 0; i < support.length; i++) if (support[i]) shown.set([160, 20, 30, 255], i * 4);
  const a = { ...p, rgba: shown, disabled, support, legible: true, glyphStrokePx: 2, masterMatched: true };
  assert.equal(need(metrics, 'measureBadge')(a).pass, true);
  const box = Buffer.from(shown); for (let y = 20; y < 44; y++) for (let x = 20; x < 44; x++) if (!support[y * 64 + x]) box.set([255, 255, 255, 255], (y * 64 + x) * 4);
  assert.equal(metrics.measureBadge({ ...a, rgba: box }).pass, false);
  assert.equal(metrics.measureBadge({ ...a, rgba: disabled }).pass, false);
  assert.equal(metrics.measureBadge({ ...a, legible: false }).pass, false);
});

test('NQOCQ2 keeps the signed-Y exception to four P3/P5 male Walk rows', () => {
  const ref = { finite: true, minFeetJointM: 0, minFeetSurfaceM: .013, loopSeamDeg: 0, seamByBone: { Hips: 0 } };
  const candidate = { ...ref, minFeetJointM: -.015, minFeetSurfaceM: -.015 };
  const gate = need(metrics, 'motionGate');
  for (const id of ['P3', 'P5']) for (const tier of ['full', 'lite']) {
    const result = gate(candidate, ref, { id, gender: 'male', tier, clip: 'Walk' });
    assert.equal(result.pass, true); assert.equal(result.authority, 'DECISION NQOCFU alignSoles 92/96+4');
    assert.equal(result.signedY.pass, false);
  }
  for (const [id, gender, clip] of [['P1', 'male', 'Walk'], ['P3', 'female', 'Walk'], ['P7', 'male', 'Walk'], ['P3', 'male', 'Run']]) assert.equal(gate(candidate, ref, { id, gender, clip, tier: 'full' }).pass, false);
  assert.equal(gate({ ...candidate, minFeetJointM: -.021 }, ref, { id: 'P3', gender: 'male', clip: 'Walk', tier: 'full' }).pass, false);
});

test('NQOCQ2 inventory is sixteen and leaves the twelve-path legacy contract intact', async () => {
  assert.equal(bundle.PATHS?.length, 16);
  const legacy = await import('../../tools/char/nqo/bundle.mjs'); assert.equal(legacy.PATHS.length, 12);
  const assertInventory = need(bundle, 'assertInventory'); assert.throws(() => assertInventory(new Map(legacy.PATHS.map(n => [n, Buffer.from('x')]))), /16|sixteen|inventory/);
  assert.equal(typeof bundle.verifyQualityBundle, 'function');
});

test('NQOCQ2 source validation rejects winter collisions, wrong tags and a stale publication parent', () => {
  const validate = need(build, 'validateEntries');
  const prompts = { meshy_anim: { male: [0,566,14,28,50,57,33,53], female: [0,1,14,290,50,58,32,52] } };
  const entries = Array.from({ length: 8 }, (_, i) => { const id = 'P' + (i + 1), gender = i % 2 ? 'female' : 'male', key = ['nq_hs','nq_hs','nq_cn','nq_cn','nq_le','nq_le','nq_hsw','nq_hsw'][i]; return { id, tag: `NQO_${id}_${key}_${gender[0]}`, key, gender, rigHeightM: i % 2 ? 1.58 : 1.7, source: i === 1 ? '_r1' : 'v0', actionIds: prompts.meshy_anim[gender], files: Object.fromEntries(['rig.glb','anim.glb','front.png','back.png'].map(n => [n, 'a'.repeat(64)])) }; });
  assert.equal(validate(entries.slice(0, 6), entries.slice(6), prompts).length, 8);
  const collision = structuredClone(entries); collision[7].id = 'P7'; assert.throws(() => validate(collision.slice(0, 6), collision.slice(6), prompts), /id|ID|unique|tag/);
  const wrong = structuredClone(entries); wrong[6].key = 'nq_hs'; assert.throws(() => validate(wrong.slice(0, 6), wrong.slice(6), prompts), /key|tag|winter/);
  assert.throws(() => need(bundle, 'assertParent')('a'.repeat(40), 'b'.repeat(40)), /parent/);
});

test('NQOCQ2 tar validation rejects traversal and noncanonical names', () => {
  const { ustar } = bundle; assert.equal(typeof ustar, 'function');
  assert.throws(() => ustar(new Map([['../escape', Buffer.from('x')]])), /unsafe|path/);
});

const { packSkip } = await import('./gltfpack_env.mjs');
let synthetic;
async function fixtureFiles() {
  assert.equal(bundle.PATHS?.length, 16, 'the quality inventory is required before generating a fixture');
  if (!synthetic) synthetic = (async () => {
    const { bundleModel, solidPng } = await import('../fixtures/nqoc/synthetic.mjs');
    const { packGeometry } = await import('../../tools/npc4_lite_geom.mjs');
    const { addSleeveQuad } = await import('../../tools/char/nqo/decal_geometry.mjs');
    const { writeGlb } = await import('../../tools/lib/glb_io.mjs');
    const models = [];
    for (const size of [2048, 1024]) {
      const plain = bundleModel(size);
      const decal = addSleeveQuad(plain, { start:[0,1,0], down:[0,-1,0], lateral:[-1,0,0], front:[0,0,1], length:.3 }, solidPng(512)).glb;
      const material = decal.json.materials.at(-1); material.name = 'NQOCQ2_right_sleeve_logo'; delete material.extensions;
      decal.json.extensionsUsed = decal.json.extensionsUsed.filter(x => x !== 'KHR_materials_unlit');
      models.push({ plain:writeGlb(await packGeometry(plain)), decal:writeGlb(await packGeometry(decal)) });
    }
    return new Map(bundle.PATHS.map(name => [name, models[Number(name.startsWith('assets_lite/'))][/\/nq_hsw?_/.test(name) ? 'decal' : 'plain']]));
  })(); return synthetic;
}
const metadata = { base:'65cc19bc7f0ebdf929aa8dd19d6d444b26ec90cf', sourcePin:'1'.repeat(40), expectedParent:'2'.repeat(40), generatorSha256:'a'.repeat(64), runtimePolicySha256:'b'.repeat(64), inputsSha256:'c'.repeat(64), inputs:{ synthetic:true }, gltfpack:{ version:'1.3.0', files:[{path:'library.js',sha256:'d'.repeat(64)},{path:'library.wasm',sha256:'e'.repeat(64)}] } };

test('NQOCQ2 packs all sixteen deterministically and permits a lit 512px winter logo', {skip:packSkip}, async () => {
  const pack=need(bundle,'packQualityBundle'),files=await fixtureFiles(),a=pack(files,metadata),b=pack(new Map([...files].reverse()),metadata);
  assert.deepEqual(a.tar,b.tar);assert.equal(bundle.verifyQualityBundle(a.tar,{expectedParent:metadata.expectedParent}).files.length,16);
  const row=a.manifest.files.find(r=>r.path==='assets/n2/nq_hsw_male.glb');assert.equal(row.maps.at(-1).role,'logo');assert.equal(row.maps.at(-1).width,512);
  assert.throws(()=>bundle.verifyQualityBundle(a.tar,{expectedParent:'3'.repeat(40)}),/parent/);
});

test('NQOCQ2 verifier rejects tampering, stale parents, extra/missing/wrong-tier paths and unlit backing', {skip:packSkip}, async () => {
  const pack=need(bundle,'packQualityBundle'),files=await fixtureFiles(),a=pack(files,metadata),bad=Buffer.from(a.tar);bad[bad.indexOf(Buffer.from('glTF'))+50]^=1;assert.throws(()=>bundle.verifyQualityBundle(bad),/sha256|bytes|GLB|JSON/);
  for(const mode of ['missing','extra','wrong-tier']) { const changed=new Map(files),[name,bytes]=[...changed][0];if(mode==='missing')changed.delete(name);if(mode==='extra')changed.set('assets/n2/extra.glb',bytes);if(mode==='wrong-tier'){changed.delete(name);changed.set(name.replace('assets/','assets_lite/'),bytes);}assert.throws(()=>bundle.packQualityBundle(changed,metadata),/inventory|16/); }
  const { readGlb, writeGlb }=await import('../../tools/lib/glb_io.mjs'),name='assets/n2/nq_hsw_male.glb',model=readGlb(files.get(name));model.json.materials.at(-1).extensions={KHR_materials_unlit:{}};const changed=new Map(files);changed.set(name,writeGlb(model));assert.throws(()=>bundle.packQualityBundle(changed,metadata),/lit|logo/);
});

test('NQOCQ2 Euclidean gutter ownership matches a brute-force oracle at tight chart gutters', () => {
  need(texture,'padCharts');
  const w=17,h=13,p=plate(w,h),occupied=new Uint8Array(w*h),chart=new Uint32Array(w*h),region=new Uint16Array(w*h),seeds=[0,16,34,72,104,155,218];
  for(const[i,k]of seeds.map((i,k)=>[i,k])){occupied[i]=1;chart[i]=k+1;region[i]=k%2+1;p.rgba.set([20+k*30,10,40,255],i*4);}
  const out=texture.padCharts(p.rgba,w,h,{occupied,chart,region},{radius:5});
  for(let i=0;i<w*h;i++){const candidates=seeds.map(s=>({s,d:(i%w-s%w)**2+(Math.floor(i/w)-Math.floor(s/w))**2})).filter(v=>v.d<=25).sort((a,b)=>a.d-b.d||a.s-b.s);assert.equal(out.owner[i],candidates[0]?.s??-1,'owner at '+i);if(occupied[i])assert.deepEqual(out.rgba.subarray(i*4,i*4+4),p.rgba.subarray(i*4,i*4+4));}
});

test('NQOCQ2 hair edge RGB repair preserves every alpha value and the frozen wisp silhouette', () => {
  const p=plate(9,9,[20,25,30,255]),hair=new Uint8Array(81),chart=new Uint32Array(81),occupied=new Uint8Array(81),a=4*9+4,b=a+1;for(const i of [a,b]){hair[i]=1;occupied[i]=1;chart[i]=7;}p.rgba.set([230,210,245,80],b*4);
  const r=need(texture,'decontaminateHairEdges')(p.rgba,9,9,{hair,chart,occupied},{radius:2});assert.deepEqual(Array.from(r.rgba.subarray(b*4,b*4+4)),[20,25,30,80]);for(let i=0;i<81;i++)assert.equal(r.rgba[i*4+3],p.rgba[i*4+3]);assert.equal(r.pixels,1);
});

test('NQOCQ2 owner logo cleaning retains enclosed whites, RGB and padded physical aspect', async () => {
  const {solidPng}=await import('../fixtures/nqoc/synthetic.mjs');
  // A synthetic emblem with an enclosed white centre and coloured contour.
  const {getSharp}=await import('../../tools/npc4_lite_rebuild.mjs'),sharp=getSharp(),p=plate(40,30,[255,255,255,255]);for(let y=6;y<24;y++)for(let x=5;x<35;x++)if(x<8||x>=32||y<9||y>=21)p.rgba.set([150,30,40,255],(y*40+x)*4);
  const png=await sharp(p.rgba,{raw:{width:40,height:30,channels:4}}).png().toBuffer(),result=await need(texture,'cleanOwnerLogo')(png,512),decoded=await sharp(result.png).ensureAlpha().raw().toBuffer({resolveWithObject:true});assert.ok(result.metrics.aspectErrorPct<=.5);assert.ok(result.metrics.meanDeltaE00<=3);assert.equal(decoded.data[3],0);assert.equal(decoded.data[(Math.floor(decoded.info.height/2)*decoded.info.width+Math.floor(decoded.info.width/2))*4+3],255);assert.ok(solidPng(1).length>0);
});

test('NQOCQ2 quality gate rejects missing colour rows and an absent runtime measurement', () => {
  need(metrics,'measureQuality');
  assert.throws(()=>metrics.measureQuality({files:[]}),/16/);
  const rows=Array.from({length:16},(_,i)=>({path:'row'+i,id:'P1',gender:'male',tier:i%2?'lite':'full',colour:[],gates:{}})),r=metrics.measureQuality({files:rows});assert.equal(r.pass,false);assert.equal(r.colourRows,0);assert.ok(r.failures.some(f=>f.includes('128 motion rows')));assert.ok(r.failures.some(f=>f.includes('48 colour rows')));
});

test('NQOCQ2 frozen region masks include a bright outlier without moving an authored stripe', () => {
  const w=16,h=16,labels=new Uint16Array(w*h),chart=new Uint32Array(w*h).fill(1);for(let y=0;y<h;y++)for(let x=0;x<w;x++)labels[y*w+x]=y<8?1:2;labels[12*w+8]=1;const r=need(texture,'closeSourceLabelHoles')(labels,chart,w,h);assert.equal(r.labels[12*w+8],2);for(let y=0;y<h;y++)for(let x=0;x<w;x++)assert.equal(r.labels[y*w+x],y<8?1:2);assert.equal(labels[12*w+8],1);
});

test('NQOCQ2 patch repair copies the nearest approved cloth surface across UV charts and preserves neighbours', () => {
  const rgba=Buffer.from([230,231,232,255, 245,245,245,255, 220,140,100,255, 8,20,40,255]),a={width:4,height:1,island:Uint8Array.from([1,1,1,1]),x:Float32Array.from([.01,10,.02,.021]),y:new Float32Array(4),z:new Float32Array(4),nx:new Float32Array(4),ny:new Float32Array(4),nz:new Float32Array(4).fill(1)},r=need(texture,'copyClothSurface')(rgba,a,Uint8Array.from([0,0,0,1]),Uint8Array.from([1,1,0,0]));assert.deepEqual(r.rgba.subarray(12,16),rgba.subarray(0,4));assert.deepEqual(r.rgba.subarray(0,12),rgba.subarray(0,12));assert.equal(r.changes[0][1],0);assert.ok(r.maximumDistanceM<.02);
});

test('NQOCQ2 removes only an already collapsed non-protected face without opening a boundary', async () => {
  const repair=need(build,'repairWeldDegenerates'),{bundleModel}=await import('../fixtures/nqoc/synthetic.mjs'),{inspectGLB}=await import('../../tools/npcm/validate.mjs'),{writeGlb}=await import('../../tools/lib/glb_io.mjs'),{encodeAccessor}=await import('../../tools/npc4_lite_geom.mjs'),model=bundleModel(4),g=model.json,p=g.meshes[0].primitives[0],m=inspectGLB(writeGlb(model)),ix=Array.from(m.accessor(p.indices)),indices=encodeAccessor([...ix,ix[0],ix[0],ix[1]],'SCALAR',5123),offset=Math.ceil(model.bin.length/4)*4,view=g.bufferViews.length;
  model.bin=Buffer.concat([model.bin,Buffer.alloc(offset-model.bin.length),indices.bytes]);g.bufferViews.push({buffer:0,byteOffset:offset,byteLength:indices.bytes.length});p.indices=g.accessors.length;g.accessors.push({...indices.accessor,bufferView:view});g.buffers[0].byteLength=model.bin.length;
  const wa=g.accessors[p.attributes.WEIGHTS_0],wv=g.bufferViews[wa.bufferView];for(let i=0;i<wa.count;i++)for(let k=0;k<4;k++)model.bin.writeFloatLE(k===0?1:0,(wv.byteOffset??0)+i*16+k*4);
  const r=await repair(model);assert.equal(r.report.removed.length,1);assert.equal(r.report.after.degenerateTriangles,0);assert.equal(r.report.before.openEdges,r.report.after.openEdges);assert.equal(r.report.before.nonManifoldEdges,r.report.after.nonManifoldEdges);assert.equal(r.report.maximumDisplacementM,0);
});
