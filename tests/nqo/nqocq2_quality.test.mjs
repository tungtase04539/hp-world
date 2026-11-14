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

test('NQOCQ2F downsampling cannot mix an adjacent occupied UV chart into cloth', () => {
  const resize=need(texture,'resizeSurface'),p=plate(8,8),occupied=new Uint8Array(64).fill(1),chart=new Uint32Array(64),region=new Uint16Array(64).fill(1);
  for(let y=0;y<8;y++)for(let x=0;x<8;x++){const i=y*8+x;chart[i]=x<3?1:2;p.rgba.set(x<3?[220,30,40,255]:[20,30,190,128],i*4);}
  const original=Buffer.from(p.rgba),r=resize(p.rgba,8,8,4,{width:8,height:8,occupied,chart,region});
  for(let y=0;y<4;y++)for(let x=0;x<4;x++)assert.deepEqual(Array.from(r.rgba.subarray((y*4+x)*4,(y*4+x+1)*4)),x===0?[220,30,40,255]:[20,30,190,128]);
  assert.deepEqual(p.rgba,original);assert.ok(r.report.isolatedPixels>0);
});

test('NQOCQ2F composite conforms to a curved sleeve and changes only independent owner alpha', () => {
  const composite=need(build,'compositeSleeveLogo'),p=plate(32,24,[228,229,232,255]),n=32*24,a={width:32,height:24,island:new Uint8Array(n).fill(1),right:new Float32Array(n).fill(1),skin:new Float32Array(n),x:new Float32Array(n),y:new Float32Array(n),z:new Float32Array(n),nx:new Float32Array(n).fill(-1),ny:new Float32Array(n),nz:new Float32Array(n),arms:{right:{start:[0,1,0],down:[0,-1,0],front:[0,0,1],lateral:[-1,0,0],length:.3}}};
  for(let y=0;y<24;y++)for(let x=0;x<32;x++){const i=y*32+x;a.x[i]=-.04-.02*Math.sin(x/31*Math.PI);a.y[i]=.88-((y+.5)/24-.5)*.075;a.z[i]=((x+.5)/32-.5)*.105;}
  const art=plate(8,6,[160,25,35,0]);for(let y=1;y<5;y++)for(let x=2;x<6;x++)art.rgba[(y*8+x)*4+3]=255;
  const original=Buffer.from(p.rgba),r=composite(p.rgba,a,art);let ink=0,background=0;
  for(let i=0;i<n;i++){assert.equal(r.rgba[i*4+3],255);if(r.support[i*4]){ink++;assert.deepEqual(Array.from(r.rgba.subarray(i*4,i*4+3)),[160,25,35]);}else{background++;assert.deepEqual(r.rgba.subarray(i*4,i*4+4),original.subarray(i*4,i*4+4));}}
  assert.ok(ink>0&&background>100);assert.deepEqual(p.rgba,original);assert.equal(r.metrics.extraPrimitives,0);assert.equal(r.metrics.conformity.maximumGapM,0);
});

test('NQOCQ2F permits smaller lossless secondary maps and counts their actual resident mip bytes', {skip:packSkip}, async () => {
  const files=await fixtureFiles(),{readGlb,replaceImages}=await import('../../tools/lib/glb_io.mjs'),{solidPng}=await import('../fixtures/nqoc/synthetic.mjs'),{writeGlb}=await import('../../tools/lib/glb_io.mjs');
  const name='assets/n2/nq_hsw_male.glb',source=readGlb(files.get(name)),m=source.json.materials[source.json.meshes[0].primitives[0].material],ids=[m.normalTexture.index,m.pbrMetallicRoughness.metallicRoughnessTexture.index].map(i=>source.json.textures[i].source),small=replaceImages(source,new Map(ids.map(i=>[i,{bytes:solidPng(1536),mimeType:'image/png'}]))),readFacts=need(bundle,'facts16');let facts;assert.doesNotThrow(()=>{facts=readFacts(writeGlb(small),name);},'1536px secondary maps must stay within the full-tier contract');
  assert.deepEqual(facts.maps.filter(m=>m.role==='normal'||m.role==='MR').map(m=>m.width),[1536,1536]);assert.ok(facts.texGpuBytes<bundle.facts16(files.get(name),name).texGpuBytes);
  const wrong=replaceImages(source,new Map([[ids[0],{bytes:solidPng(512),mimeType:'image/png'}]]));assert.throws(()=>bundle.facts16(writeGlb(wrong),name),/map size/);
});

test('NQOCQ2F resident texture budgets are enforced independently of producer gates', () => {
  const measure=need(metrics,'measureQuality'),rows=Array.from({length:16},(_,i)=>({path:'row'+i,id:'P1',gender:'male',tier:i<8?'full':'lite',texGpuBytes:(i<8?60:40)*1048576,colour:[],gates:{cloth:true,hair:true,badge:true,anatomy:true,structure:true,drape:true}})),r=measure({files:rows});
  assert.ok(r.failures.some(f=>f.includes('full resident texture budget')));assert.ok(r.failures.some(f=>f.includes('lite resident texture budget')));assert.equal(r.textureBytes.full,480*1048576);assert.equal(r.textureBytes.lite,320*1048576);
});

test('NQOCQ2F winter root clamp preserves vertical samples, timings, source bytes and other clips', async () => {
  const clamp=need(build,'clampWinterRoot'),{bundleModel}=await import('../fixtures/nqoc/synthetic.mjs'),{inspectGLB}=await import('../../tools/npcm/validate.mjs'),{writeGlb}=await import('../../tools/lib/glb_io.mjs'),{encodeAccessor}=await import('../../tools/npc4_lite_geom.mjs'),source=bundleModel(4),g=source.json,hips=g.nodes.findIndex(n=>n.name==='Hips'),anim=g.animations.find(a=>a.name==='SitDown');
  const add=(values,type)=>{const e=encodeAccessor(values,type,5126),offset=Math.ceil(source.bin.length/4)*4,view=g.bufferViews.length,id=g.accessors.length;source.bin=Buffer.concat([source.bin,Buffer.alloc(offset-source.bin.length),e.bytes]);g.bufferViews.push({buffer:0,byteOffset:offset,byteLength:e.bytes.length});g.accessors.push({...e.accessor,bufferView:view});g.buffers[0].byteLength=source.bin.length;return id;};
  const input=add([0,.5,1],'SCALAR'),output=add([1,2,3,4,5,6,7,8,9],'VEC3');anim.samplers=[{input,output,interpolation:'LINEAR'}];anim.channels=[{sampler:0,target:{node:hips,path:'translation'}}];
  const before=writeGlb(source),r=clamp(source),model=inspectGLB(writeGlb(r.glb)),after=r.glb.json.animations.find(a=>a.name==='SitDown');assert.deepEqual(Array.from(model.accessor(after.samplers[0].output)),[1,2,3,1,5,3,1,8,3]);assert.deepEqual(Array.from(model.accessor(after.samplers[0].input)),[0,.5,1]);assert.deepEqual(writeGlb(source),before);assert.deepEqual(r.glb.json.animations.filter(a=>a.name!=='SitDown'),g.animations.filter(a=>a.name!=='SitDown'));assert.deepEqual(r.glb.json.skins,g.skins);
});

test('NQOCQ2F final-byte hand/neck witness rejects a lost source triangle', async () => {
  const witness=need(build,'protectedSurfaceWitness');need(build,'protectSkinGeometry');
  const{bundleModel}=await import('../fixtures/nqoc/synthetic.mjs'),{readGlb,writeGlb}=await import('../../tools/lib/glb_io.mjs'),{inspectGLB}=await import('../../tools/npcm/validate.mjs');
  for(const name of ['RightHand','neck']){
    const source=bundleModel(4),g=source.json,p=g.meshes[0].primitives[0],joint=g.skins[0].joints.findIndex(i=>g.nodes[i].name===name),ja=g.accessors[p.attributes.JOINTS_0],jv=g.bufferViews[ja.bufferView],wa=g.accessors[p.attributes.WEIGHTS_0],wv=g.bufferViews[wa.bufferView];
    for(let i=0;i<ja.count;i++)for(let k=0;k<4;k++){source.bin.writeUInt16LE(k===0?joint:0,(jv.byteOffset??0)+(ja.byteOffset??0)+i*(jv.byteStride??8)+k*2);source.bin.writeFloatLE(k===0?1:0,(wv.byteOffset??0)+(wa.byteOffset??0)+i*(wv.byteStride??16)+k*4);}
    assert.equal(witness(source,source).pass,true);const candidate=readGlb(writeGlb(source)),m=inspectGLB(writeGlb(candidate)),ix=m.accessor(p.indices),a=g.accessors[p.indices],v=g.bufferViews[a.bufferView],start=(v.byteOffset??0)+(a.byteOffset??0);
    for(let k=0;k<3;k++)candidate.bin[a.componentType===5123?'writeUInt16LE':'writeUInt32LE'](ix[k+3],start+k*(a.componentType===5123?2:4));
    const lost=witness(source,candidate);assert.equal(lost.pass,false);assert.equal(lost.lostTriangles,1);
  }
});

test('NQOCQ2FFU tag keeps NFC accents, open counters and separated line bands', () => {
  const draw = need(build, 'drawNameTag'), calls = [], ctx = {
    fillRect(...args) { calls.push(['background', ...args]); },
    fillText(...args) { calls.push(['fill', ...args]); },
    strokeText() { assert.fail('a bold tag must not overstroke its glyph counters'); },
  };
  const proof = { loaded: ['latin', 'latin-ext', 'vietnamese'], checks: { O: true, E: true } };
  const layout = draw(ctx, proof), lines = calls.filter(r => r[0] === 'fill');
  assert.deepEqual(lines.map(r => r[1]), ['THPT', 'NGÔ', 'QUYỀN']);
  assert.ok(lines[2][1].includes('\u1ec0'));
  for (const [, text] of lines) assert.equal(text, text.normalize('NFC'));
  for (let i = 1; i < lines.length; i++) assert.ok(lines[i][3] - lines[i-1][3] >= layout.fontPx * 1.35);
  assert.equal(layout.strokePx, 0);
  assert.equal(layout.font, 'Be Vietnam Pro 700');
  assert.ok(ctx.font.includes('Be Vietnam Pro'));
  for (const bad of [ { ...proof, loaded: ['latin','latin-ext'] }, { ...proof, checks: { O:true,E:false } } ]) {
    calls.length = 0;
    assert.throws(() => draw(ctx, bad), /font|Vietnam|diacritic/i);
    assert.equal(calls.length, 0, 'font proof must precede every draw');
  }
});

test('NQOCQ2FFU emits sleeve and tag absence/presence crops at both tiers for every uniform', async () => {
  const preview = await own('preview'), plan = need(preview, 'detailShots');
  for (const id of ['P1','P2','P7','P8']) {
    const shots = plan(id);
    for (const crop of ['sleeve','name']) assert.ok(shots.some(([name,clip,fraction]) => name===crop&&clip==='Idle'&&fraction===0), id+'/'+crop);
  }
  for (const id of ['P3','P4','P5','P6']) assert.equal(plan(id).some(([crop]) => crop==='sleeve'||crop==='name'), false);
  const [x,y,w,h]=need(preview,'detailRect')('name');
  // Native P2's tag occupies this observed box. The previous y=260 crop cut
  // its first line even though the uncropped 1280x720 original contained it.
  assert.ok(x<=571&&y<=249&&x+w>=651&&y+h>=309);
});

test('NQOCQ2FFU final render preserves independent dark/light and black mask plates after day update', async () => {
  const { readFile } = await import('node:fs/promises');
  const html = await readFile(new URL('../../tools/char/nqocq2/preview.html', import.meta.url),'utf8');
  const render = html.match(/scene\.fog=studioFog;day\.update[\s\S]*?(?=const info=)/)?.[0];
  assert.ok(render, 'exercise the real final render sequence');
  const run = new Function('scene','day','camera','renderer','THREE','mode','plate','studioFog',render);
  for (const [mode,plate,expected] of [['shaded','#E8EEF5','#E8EEF5'],['shaded','#20242A','#20242A'],['hair-hidden','#20242A','#20242A'],['mask','#20242A','#000000'],['support','#E8EEF5','#000000']]) {
    const scene = { skyDome:{ visible:true } }, actual = [], THREE = { Color:class { constructor(value) { this.value=value; } }, Vector3:class {} };
    const day = { skyDome:scene.skyDome, update() { scene.background=new THREE.Color('#E5EFFE'); } };
    run(scene,day,{}, { render() { actual.push(scene.background.value); } },THREE,mode,plate,{});
    assert.deepEqual(actual,[expected,expected]);
    assert.equal(scene.skyDome.visible,false);
  }
});

test('NQOCQ2FFU repairs a chromatic cloth ridge and the centre of a hair fleck without blurring folds', () => {
  const w=64,h=64,p=plate(w,h,[70,70,70,255]),n=w*h,frozen={occupied:new Uint8Array(n).fill(1),region:new Uint16Array(n).fill(1),chart:new Uint32Array(n).fill(1),skin:new Uint8Array(n),hair:new Uint8Array(n),authored:new Uint8Array(n)};
  for(let y=15;y<42;y++)p.rgba.set([120,20,120,255],(y*w+32)*4);
  const source=Buffer.from(p.rgba),r=need(texture,'repairOutliers')(p.rgba,w,h,frozen);
  for(let y=15;y<42;y++)assert.deepEqual(Array.from(r.rgba.subarray((y*w+32)*4,(y*w+32)*4+4)),[70,70,70,255]);
  assert.deepEqual(p.rgba,source);
  for(let i=0;i<n;i++)if(i%w!==32||i<15*w||i>=42*w)assert.deepEqual(r.rgba.subarray(i*4,i*4+4),p.rgba.subarray(i*4,i*4+4));
  const hair=plate(w,h,[20,25,30,255]);frozen.hair.fill(1);frozen.region.fill(0);
  for(let y=29;y<34;y++)for(let x=29;x<34;x++)hair.rgba.set([220,230,240,128],(y*w+x)*4);
  const clean=texture.repairOutliers(hair.rgba,w,h,frozen,{hairOnly:true});
  assert.deepEqual(Array.from(clean.rgba.subarray((31*w+31)*4,(31*w+31)*4+4)),[20,25,30,128]);
  for(let i=0;i<n;i++)assert.equal(clean.rgba[i*4+3],hair.rgba[i*4+3]);
  const fold=plate(w,h);frozen.hair.fill(0);frozen.region.fill(1);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){const v=80+Math.round(20*Math.cos((x-32)/20));fold.rgba.set([v,v,v,255],(y*w+x)*4);}
  assert.deepEqual(texture.repairOutliers(fold.rgba,w,h,frozen).rgba,fold.rgba);
});

test('NQOCQ2FFU diagnostics preserve the stale-parent rejection and prohibit dry publication', async () => {
  const gate=need(build,'publicationGate'),old='a'.repeat(40),current='b'.repeat(40);
  assert.deepEqual(gate(old,current),{pass:false,expectedParent:old,actualParent:current});
  assert.equal(gate(old,old).pass,true);
  await assert.rejects(()=>build.dry({diagnosticOnly:true},'/unused'),/diagnostic-only.*cannot dry publish/);
});

test('NQOCQ2FFU plate audit rejects dark-labelled pixels reset to sky blue', () => {
  const measure=need(metrics,'measurePlateBackground'),light=[232,238,245],dark=[32,36,42];
  assert.equal(measure(plate(64,64,[...light,255]),light).pass,true);
  assert.equal(measure(plate(64,64,[...dark,255]),dark).pass,true);
  assert.equal(measure(plate(64,64,[...light,255]),dark).pass,false);
  const corrupt=plate(64,64,[...dark,255]);corrupt.rgba[0]=dark[0]+2;
  assert.equal(measure(corrupt,dark).pass,false);
});
