await import('../net/register.mjs');
const { default: test } = await import('node:test');
const { default: assert } = await import('node:assert/strict');
const url = new URL('../../tools/char/nqo/build.mjs', import.meta.url);
const m = await import(url.href).catch(error => {
  if (error.code === 'ERR_MODULE_NOT_FOUND' && error.url === url.href) return {};
  throw error;
});
test('NQOC renames Meshy clip keys by prefix', () => {
  assert.equal(m.clipRole?.('Armature|walking_2|baselayer'), 'Walk', 'NQOC rename');
});
const { existsSync } = await import('node:fs');
const { envSkip } = await import('../helpers/env_gate.mjs');
const { bundleModel } = await import('../fixtures/nqoc/synthetic.mjs');
const { skinnedBox } = await import('../fixtures/a2g/skinned_box.mjs');
const { replaceImages, writeGlb, imageBytes } = await import('../../tools/lib/glb_io.mjs');
const { packGeometry, rigIdentity } = await import('../../tools/npc4_lite_geom.mjs');
const packer = process.env.GLTFPACK_MODULE ?? '/work/attach/A2G-in/gltfpack/library.js';
const packSkip = envSkip('NQOC_GLTFPACK', { missing: existsSync(packer) && existsSync(new URL('./library.wasm', new URL('file://' + packer))) ? [] : ['gltfpack library.js/WASM'], owner: 'NQOC', hint: 'Set GLTFPACK_MODULE to the supplied gltfpack.' });
const need = name => { assert.equal(typeof m[name], 'function', 'NQOC provides ' + name); return m[name]; };

test('NQOC rejects unknown case-sensitive clip keys and incomplete sets', () => {
  const role = need('clipRole');
  assert.throws(() => role('Armature|Walking_2|baselayer'), /NQOC_CLIP_UNMAPPED/);
  assert.throws(() => role('unknown'), /NQOC_CLIP_UNMAPPED/);
  assert.equal(role('walking_2.001'), 'Walk');
  assert.throws(() => need('renameClips')({ animations: [{ name: 'Idle' }] }), /NQOC_CLIP_UNMAPPED/);
});

test('NQOC in-place preserves every Y sample while freezing X/Z', () => {
  const result = need('inPlaceValues')(Float32Array.from([1,2,3,4,5,6,7,8,9]));
  assert.deepEqual(Array.from(result), [1,2,3,1,5,3,1,8,3]);
  assert.throws(() => m.inPlaceValues([1,2]), /VEC3/);
});

test('NQOC colour shift reaches target median and preserves all other texels byte-for-byte', () => {
  const pixels = Buffer.alloc(4096 * 4), mask = new Uint8Array(4096);
  for (let i = 0; i < mask.length; i++) { pixels.set([188 + i % 3,190,187,255], i*4); mask[i] = Number(i < 3000); }
  const source = Buffer.from(pixels), target = [244,245,242], result = need('shiftColourRegion')(pixels, mask, target);
  assert.ok(result.median.every((v,k) => Math.abs(v-target[k]) <= 6));
  assert.deepEqual(result.rgba.subarray(3000*4), source.subarray(3000*4)); assert.deepEqual(pixels, source);
  const empty = m.shiftColourRegion(pixels, new Uint8Array(4096), target); assert.equal(empty.skipped, 'fewer than 2000 texels');
});

test('NQOC logo border flood-fill preserves enclosed white', () => {
  const rgba = Buffer.alloc(9*9*4, 255);
  for (let y = 2; y <= 6; y++) for (let x = 2; x <= 6; x++) if (x===2 || x===6 || y===2 || y===6) rgba.set([32,45,150,255],(y*9+x)*4);
  const result = need('logoAlpha')(rgba,9,9);
  assert.equal(result[3],0); assert.equal(result[(4*9+4)*4+3],255); assert.equal(result[(2*9+3)*4+3],255);
  assert.deepEqual(result.subarray((2*9+3)*4,(2*9+3)*4+3),rgba.subarray((2*9+3)*4,(2*9+3)*4+3));
});

test('NQOC decal writes stay inside footprint and its eight-pixel dilation', () => {
  const w=32,h=32,rgba=Buffer.alloc(w*h*4,77),footprint=new Uint8Array(w*h),overlay=Buffer.alloc(w*h*4);
  const at=16*w+16;footprint[at]=1;overlay.set([210,20,40,255],at*4);
  const result=need('applyDecal')(rgba,w,h,overlay,footprint,8);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(Math.max(Math.abs(x-16),Math.abs(y-16))>8)assert.deepEqual(result.subarray((y*w+x)*4,(y*w+x)*4+4),rgba.subarray((y*w+x)*4,(y*w+x)*4+4));
  assert.deepEqual(Array.from(result.subarray(at*4,at*4+3)),[210,20,40]);
});

test('NQOC image splice preserves rig/animation identity', async () => {
  const source=skinnedBox(),bytes=Buffer.from(imageBytes(source,0));bytes[bytes.length-1]^=1;
  const result=await need('spliceImages')(source,new Map([[0,{bytes,mimeType:'image/png'}]]));
  await rigIdentity(source,result);assert.deepEqual(imageBytes(result,0),bytes);
  await assert.rejects(m.spliceImages(source,new Map([[99,{bytes,mimeType:'image/png'}]])),/Image/);
});

let packed;
async function syntheticBundle(){
  if(!packed)packed=Promise.all([packGeometry(bundleModel(2048)),packGeometry(bundleModel(1024))]);
  const models=await packed,files=new Map();
  for(const key of ['nq_hs','nq_cn','nq_le'])for(const gender of ['male','female'])for(const [tier,prefix] of ['assets','assets_lite'].entries())files.set(`${prefix}/n2/${key}_${gender}.glb`,writeGlb(models[tier]));
  return files;
}
const metadata={base:'d156b2031efdfe7d00693f38be6599e83f59fa9c',inputs:{synthetic:true},generatorSha256:'a'.repeat(64),gltfpack:{version:'1.3.0',args:['-c','-noq','-kv','-kn','-km','-ke']}};

test('NQOC produces two byte-identical sorted ustar bundles', {skip:packSkip}, async () => {
  const files=await syntheticBundle(),a=await need('packBundle')(files,metadata),b=await m.packBundle(new Map([...files].reverse()),metadata);
  assert.deepEqual(a.tar,b.tar);assert.deepEqual(a.manifest,b.manifest);
  const verified=need('verify')(a.tar);assert.equal(verified.files.length,12);assert.equal(verified.manifest.schema,'hp.nqoc-bundle/1');
});

test('NQOC verifies digest, exact inventory, names, maps and canonical joints', {skip:packSkip}, async () => {
  const files=await syntheticBundle(),bundle=await need('packBundle')(files,metadata);
  const bad=Buffer.from(bundle.tar);const index=bad.indexOf(Buffer.from('glTF'));assert.ok(index>0);bad[index+50]^=1;
  assert.throws(()=>need('verify')(bad),/sha256|digest|GLB|JSON/);
  const missing=new Map(files);missing.delete([...missing.keys()][0]);await assert.rejects(m.packBundle(missing,metadata),/inventory|12/);
  const extra=new Map(files);extra.set('extra.glb',Buffer.from('bad'));await assert.rejects(m.packBundle(extra,metadata),/inventory|12/);
  const misnamed=new Map(files);const [name,bytes]=[...misnamed][0];misnamed.delete(name);misnamed.set(name.replace('_male','_m'),bytes);await assert.rejects(m.packBundle(misnamed,metadata),/inventory|name/);
  const uncompressed=replaceImages(bundleModel(),new Map());const altered=new Map(files);altered.set(name,writeGlb(uncompressed));await assert.rejects(m.packBundle(altered,metadata),/meshopt/);
  const [full]=await packed;
  const badJoint={json:structuredClone(full.json),bin:Buffer.from(full.bin)};badJoint.json.nodes[badJoint.json.skins[0].joints[0]].name='WrongHips';
  const badJointFiles=new Map(files);badJointFiles.set(name,writeGlb(badJoint));await assert.rejects(m.packBundle(badJointFiles,metadata),/canonical joints/);
  const badMap={json:structuredClone(full.json),bin:Buffer.from(full.bin)},material=badMap.json.materials[0],source=badMap.json.textures[material.normalTexture.index].source,view=badMap.json.bufferViews[badMap.json.images[source].bufferView];badMap.bin.writeUInt32BE(512,(view.byteOffset??0)+16);
  const badMapFiles=new Map(files);badMapFiles.set(name,writeGlb(badMap));await assert.rejects(m.packBundle(badMapFiles,metadata),/map size/);
  const badClips={json:structuredClone(full.json),bin:Buffer.from(full.bin)};badClips.json.animations[1].name='Idle';const badClipFiles=new Map(files);badClipFiles.set(name,writeGlb(badClips));await assert.rejects(m.packBundle(badClipFiles,metadata),/eight clips/);
});


test('NQOC standalone verifier rejects missing/extra/misnamed tar members', {skip:packSkip}, async () => {
  const bundle=await need('packBundle')(await syntheticBundle(),metadata),members=need('untar')(bundle.tar),first=[...members.keys()].find(n=>n.endsWith('.glb'));
  for(const mode of ['missing','extra','misnamed']){
    const changed=new Map(members);
    if(mode==='missing')changed.delete(first);
    if(mode==='extra')changed.set('assets/n2/extra.glb',Buffer.from('glTF'));
    if(mode==='misnamed'){changed.set(first.replace('_male','_m'),changed.get(first));changed.delete(first);}
    assert.throws(()=>m.verify(need('ustar')(changed)),/inventory|12|names/);
  }
  const uncompressed=new Map(members);uncompressed.set(first,writeGlb(bundleModel()));
  const manifest=JSON.parse(uncompressed.get('NQOC_MANIFEST.json'));const row=manifest.files.find(f=>f.path===first);row.bytes=uncompressed.get(first).length;row.sha256=(await import('node:crypto')).createHash('sha256').update(uncompressed.get(first)).digest('hex');
  const sort=v=>Array.isArray(v)?v.map(sort):v&&typeof v==='object'?Object.fromEntries(Object.keys(v).sort().map(k=>[k,sort(v[k])])):v;
  uncompressed.set('NQOC_MANIFEST.json',Buffer.from(JSON.stringify(sort(manifest),null,2)+'\n'));
  assert.throws(()=>m.verify(m.ustar(uncompressed)),/meshopt/);
});

test('NQOC tar rejects extended headers, nonzero mtime and trailing bytes', {skip:packSkip}, async () => {
  const bundle=await need('packBundle')(await syntheticBundle(),metadata);
  for(const mutate of [b=>{b[156]=120;},b=>{b.write('00000000001',136);},b=>{b[108]=49;}]){
    const bad=Buffer.from(bundle.tar);mutate(bad);bad.fill(32,148,156);const sum=bad.subarray(0,512).reduce((s,v)=>s+v,0);bad.write(sum.toString(8).padStart(6,'0')+'\0 ',148,8,'ascii');assert.throws(()=>m.verify(bad),/ustar/);
  }
  assert.throws(()=>m.verify(Buffer.concat([bundle.tar,Buffer.alloc(512)])),/ending/);
});


test('NQOC decal island dilation preserves neighbouring cloth and fills gutters only', () => {
  const w=32,h=32,source=Buffer.alloc(w*h*4,80),overlay=Buffer.alloc(source.length),footprint=new Uint8Array(w*h),island=new Uint8Array(w*h);
  for(let y=10;y<=20;y++)for(let x=10;x<=20;x++)island[y*w+x]=1;
  const p=10*w+15;footprint[p]=1;overlay.set([20,40,160,255],p*4);
  const out=need('applyDecal')(source,w,h,overlay,footprint,8,island);
  assert.deepEqual(Array.from(out.subarray((p+1)*4,(p+1)*4+4)),[80,80,80,80]);
  assert.deepEqual(Array.from(out.subarray((p-w)*4,(p-w)*4+3)),[20,40,160]);
});


test('NQOC chest inpaint removes the dark owner patch and preserves the pocket edge', () => {
  const w=64,h=64,rgba=Buffer.alloc(w*h*4),band=new Uint8Array(w*h);
  for(let i=0;i<w*h;i++)rgba.set([244,245,242,255],i*4);
  for(let y=5;y<59;y++)for(let x=5;x<59;x++)band[y*w+x]=1;
  for(let y=25;y<=35;y++)for(let x=25;x<=35;x++)rgba.set([6,17,39,255],(y*w+x)*4);
  for(let x=20;x<=40;x++)rgba.set([100,100,100,255],(45*w+x)*4);
  const source=Buffer.from(rgba),result=need('patchChest')(rgba,w,h,band,{darkPatch:true});
  assert.equal(result.navyPixels,121);assert.equal(result.exactRuleNavyPixels,0);assert.equal(result.remaining,0);
  assert.ok(result.rgba[(30*w+30)*4]>200);
  assert.deepEqual(result.rgba.subarray(45*w*4,46*w*4),source.subarray(45*w*4,46*w*4));
  for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(x<19||x>41||y<19||y>41)assert.deepEqual(result.rgba.subarray((y*w+x)*4,(y*w+x)*4+4),source.subarray((y*w+x)*4,(y*w+x)*4+4));
  assert.deepEqual(rgba,source);
});


test('NQOC rejects exporter-added leading frames and preserves source clip durations', () => {
  const source=Object.fromEntries(['Idle','Walk','Run','Wave','Phone','SitDown','Sit','Stand'].map(name=>[name,name==='Run'?.7:2]));
  assert.equal(need('assertClipTiming')(source,{...source}).pass,true);
  assert.throws(()=>m.assertClipTiming(source,{...source,Run:.7+1/30}),/NQOC_CLIP_TIMING Run/);
  const missing={...source};delete missing.Sit;assert.throws(()=>m.assertClipTiming(source,missing),/NQOC_CLIP_TIMING Sit/);
});
