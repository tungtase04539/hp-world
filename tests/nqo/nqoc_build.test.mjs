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
const { pathToFileURL } = await import('node:url');
const packSkip = envSkip('NQOC_GLTFPACK', { missing: existsSync(packer) && existsSync(new URL('./library.wasm', pathToFileURL(packer))) ? [] : [`gltfpack library.js/WASM at ${packer}`], owner: 'NQOC', hint: 'Four bundle tests require GLTFPACK_MODULE=<MAC_ATTACH_DIR>/box-attach/A2G-in/gltfpack/library.js with sibling library.wasm; the /work/attach fallback is Linux-only.' });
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

// Follow-up regressions use independent numeric oracles, without input assets.
test('NQOCFU compares each loop bone and foot height with the same-action N1 reference', () => {
  const compare=need('relativeMotionGate'),ref={finite:true,minFeetJointM:.03,minFeetSurfaceM:-.015,loopSeamDeg:15,seamByBone:{Hips:15,LeftLeg:2}};
  const candidate={...ref,minFeetSurfaceM:-.0249,seamByBone:{Hips:15.9,LeftLeg:2.9},loopSeamDeg:15.9};
  assert.equal(compare(candidate,ref,'Run').pass,true);
  assert.equal(compare({...candidate,minFeetSurfaceM:-.0251},ref,'Run').feetPass,false);
  assert.equal(compare({...candidate,seamByBone:{Hips:15,LeftLeg:3.1}},ref,'Run').seamPass,false);
  assert.throws(()=>compare(candidate,{...ref,minFeetSurfaceM:NaN},'Run'),/reference|finite/);
});

test('NQOCFU only plans lifts/seam changes worse than N1 and refuses a new floating stance', () => {
  const plan=need('planMotionCorrection'),ref={finite:true,minFeetJointM:.03,minFeetSurfaceM:-.02,loopSeamDeg:15,seamByBone:{Hips:15}};
  const candidate={...ref,minFeetSurfaceM:-.045,maxLowestFootM:-.01};
  assert.ok(Math.abs(plan(candidate,ref,'Walk').liftM-.025)<1e-9);
  const refused=plan({...candidate,maxLowestFootM:0},ref,'Walk');assert.equal(refused.liftM,0);assert.match(refused.liftRefusal,/float/);
  assert.deepEqual(plan({...ref,minFeetSurfaceM:-.025},ref,'Run').closeSeam,false);
  assert.equal(plan({...ref,loopSeamDeg:16.1,seamByBone:{Hips:16.1}},ref,'Run').closeSeam,true);
});

function motionFixture(){
  const g={asset:{version:'2.0'},nodes:[{name:'Hips',children:[1]},{name:'LeftLeg'}],animations:[],accessors:[],bufferViews:[],buffers:[{byteLength:0}]},chunks=[];let length=0;
  const add=(values,type,width)=>{const bytes=Buffer.alloc(values.length*4);values.forEach((v,i)=>bytes.writeFloatLE(v,i*4));const view=g.bufferViews.length;g.bufferViews.push({buffer:0,byteOffset:length,byteLength:bytes.length});chunks.push(bytes);length+=bytes.length;const id=g.accessors.length;g.accessors.push({bufferView:view,type,componentType:5126,count:values.length/width});return id;};
  const input=add([0,.25,.5,.75,1],'SCALAR',1),position=add([0,1,0, 0,.98,0, 0,1.02,0, 0,.97,0, 0,1,0],'VEC3',3),rotation=add([0,0,0,1, 0,0,0,1, 0,0,0,1, 0,0,Math.sin(.05),Math.cos(.05), 0,0,Math.sin(.1),Math.cos(.1)],'VEC4',4);
  const animation={name:'Walk',samplers:[{input,output:position},{input,output:rotation}],channels:[{sampler:0,target:{node:0,path:'translation'}},{sampler:1,target:{node:1,path:'rotation'}}]};g.animations=[animation,{...structuredClone(animation),name:'Idle'}];g.buffers[0].byteLength=length;return{json:g,bin:Buffer.concat(chunks)};
}

test('NQOCFU constant Hips-Y lift reaches all descendants and leaves shared clip curves unchanged', async()=>{
  const source=motionFixture(),original=writeGlb(source),out=need('liftHipsY')(source,'Walk',.006),{accessorData}=await import('../../tools/npc4_lite_geom.mjs');
  const values=await accessorData(out,out.json.animations[0].samplers[0].output),before=await accessorData(source,source.json.animations[0].samplers[0].output);
  for(let i=0;i<values.length;i++)assert.ok(Math.abs(values[i]-before[i]-(i%3===1?.006:0))<1e-7);
  assert.deepEqual(await accessorData(out,out.json.animations[1].samplers[0].output),before);
  assert.deepEqual(out.json.nodes,source.json.nodes);assert.deepEqual(writeGlb(source),original);
  assert.throws(()=>m.liftHipsY(source,'Walk',-1),/lift|positive/);
});

test('NQOCFU deterministic tail slerp closes the seam without trimming or touching Hips bounce',async()=>{
  const source=motionFixture(),a=need('closeLoop')(source,'Walk',{frames:2}),b=m.closeLoop(source,'Walk',{frames:2}),{accessorData}=await import('../../tools/npc4_lite_geom.mjs');
  assert.deepEqual(writeGlb(a),writeGlb(b));
  const clip=a.json.animations[0],q=await accessorData(a,clip.samplers[1].output);assert.deepEqual(Array.from(q.slice(-4)),Array.from(q.slice(0,4)));
  assert.deepEqual(await accessorData(a,clip.samplers[0].output),await accessorData(source,source.json.animations[0].samplers[0].output));
  assert.deepEqual(Array.from(await accessorData(a,clip.samplers[1].input)),[0,.25,.5,.75,1]);
  assert.deepEqual(await accessorData(a,a.json.animations[1].samplers[1].output),await accessorData(source,source.json.animations[1].samplers[1].output));
});

test('NQOCFU larger lightness correction is restricted to the five authorised outfit regions',()=>{
  const pixels=Buffer.alloc(4096*4),mask=new Uint8Array(4096);for(let i=0;i<4096;i++){pixels.set([3,22,61,255],i*4);mask[i]=Number(i<3000);}
  const source=Buffer.from(pixels),goal=[38,44,67],result=m.shiftColourRegion(pixels,mask,goal,{outfit:'P2',region:'navy'});
  assert.ok(result.lightnessRatio>1.35);assert.ok(result.median.every((v,k)=>Math.abs(v-goal[k])<=3));assert.match(result.authorization,/NQOCFU/);
  assert.deepEqual(result.rgba.subarray(12000),source.subarray(12000));assert.deepEqual(pixels,source);
  assert.ok(m.shiftColourRegion(pixels,mask,goal,{outfit:'P5',region:'suit'}).lightnessRatio<=1.35);
});

test('NQOCFU face protection restores only texels in the source skin mask',()=>{
  const source=Buffer.from([210,167,143,255, 10,20,40,255, 15,19,26,255]),edited=Buffer.from([245,245,245,255, 30,40,60,255, 35,39,46,255]);
  const out=need('protectSkinTexels')(source,edited,Uint8Array.from([1,0,0]));
  assert.deepEqual(out.subarray(0,4),source.subarray(0,4));assert.deepEqual(out.subarray(4),edited.subarray(4));assert.equal(edited[0],245);
});

test('NQOCFU sleeve decal uses 1.5 times the original quad and opaque authored colours', async()=>{
  const {addSleeveQuad}=await import('../../tools/char/nqo/decal_geometry.mjs'),frame={start:[0,1,0],down:[0,-1,0],lateral:[-1,0,0],front:[0,0,1],length:.3};
  const result=addSleeveQuad(bundleModel(4),frame,Buffer.from('test image'));
  assert.deepEqual(result.metrics.physicalM,[.105,.075]);
  const material=result.glb.json.materials.at(-1);assert.ok(material.extensions?.KHR_materials_unlit);
  assert.equal(result.metrics.joint,'RightArm');
});

test('NQOCFU skin gutters extend source skin into empty UV space while preserving every occupied cloth texel',()=>{
  const w=9,h=9,source=Buffer.alloc(w*h*4,255),skin=new Uint8Array(w*h),island=new Uint8Array(w*h),p=4*w+4;
  source.set([200,155,131,255],p*4);skin[p]=1;island[p]=1;island[p+1]=1;
  const out=need('skinGutters')(source,w,h,skin,island,2);
  assert.deepEqual(Array.from(out.rgba.subarray((p-w)*4,(p-w)*4+4)),[200,155,131,255]);
  assert.deepEqual(Array.from(out.rgba.subarray((p+1)*4,(p+1)*4+4)),[255,255,255,255]);
  assert.deepEqual(Array.from(out.rgba.subarray(0,4)),[255,255,255,255]);
});

test('NQOCFU approved-concept gate accepts a concept match despite a different palette hex',async()=>{
  const module=await import('../../tools/char/nqo/concept.mjs'),{rgbToLab}=await import('../../tools/npc4_lite_rebuild.mjs');
  const reference={rgb:[38,44,61],lab:rgbToLab(38,44,61)};
  assert.equal(module.conceptColourGate([38,44,61],reference).pass,true);
  assert.equal(module.conceptColourGate([180,180,180],reference).pass,false);
});

test('NQOCFU runs the real production sole/fade functions on CPU skinning',async()=>{
  const glb=bundleModel(4),g=glb.json,p=g.meshes[0].primitives[0],ja=g.accessors[p.attributes.JOINTS_0],jv=g.bufferViews[ja.bufferView],wa=g.accessors[p.attributes.WEIGHTS_0],wv=g.bufferViews[wa.bufferView];
  const foot=g.skins[0].joints.findIndex(i=>g.nodes[i].name==='LeftFoot');g.nodes[g.skins[0].joints[foot]].translation=[0,-.04,0];
  for(let i=0;i<ja.count;i++)for(let k=0;k<4;k++){glb.bin.writeUInt16LE(k===0?foot:0,jv.byteOffset+i*8+k*2);glb.bin.writeFloatLE(k===0?1:0,wv.byteOffset+i*16+k*4);}
  const source=writeGlb(glb),{runtimeMotionMetrics,runtimePolicy}=await import('../../tools/char/nqo/runtime_motion.mjs'),result=await runtimeMotionMetrics(glb,{only:['Idle']});
  assert.ok(Math.abs(result.motion.Idle.minFeetSurfaceM)<1e-6);assert.ok(Math.abs(result.motion.Idle.soleLiftM.max-.04)<1e-6);
  assert.equal(result.motion.Idle.finite,true);assert.equal(result.motion.Idle.samples,61);assert.equal(runtimePolicy.fadeSeconds,.22);assert.deepEqual(writeGlb(glb),source);
});

test('NQOCFU low A-pose hands and sleeves never enter the skirt drape region',async()=>{
  const {drapeVertexMask}=await import('../../tools/char/nqo/motion.mjs');assert.equal(typeof drapeVertexMask,'function','NQOCFU separates low hands from skirt');
  const bones={Hips:[0,.9,0],LeftUpLeg:[-.06,.9,0],LeftLeg:[-.06,.5,0],LeftFoot:[-.06,.05,0],RightUpLeg:[.06,.9,0],RightLeg:[.06,.5,0],RightFoot:[.06,.05,0]};
  const input={positions:Float32Array.from([.55,.8,0, .18,.6,0, .06,.6,0]),joints:Uint16Array.from([2,0,0,0, 0,1,0,0, 1,0,0,0]),weights:Float32Array.from([1,0,0,0, .72,.28,0,0, 1,0,0,0]),names:['Hips','RightUpLeg','RightHand'],bones,height:1.6,drape:'aodai'};
  assert.deepEqual(Array.from(drapeVertexMask(input)),[0,1,0]);
  assert.deepEqual(Array.from(drapeVertexMask({...input,drape:'none'})),[0,0,0]);
});

// Exact runtime minima and N1 controls from NQOCFU/gates.json + metrics.json.
const walkFeetFixtures=[
  ['assets/n2/nq_cn_male.glb',-.000742015473979285,.013025113930262469],
  ['assets/n2/nq_le_male.glb',-.0016251371390902346,.013025113930262469],
  ['assets_lite/n2/nq_cn_male.glb',-.0006525026847931659,.013599340922466556],
  ['assets_lite/n2/nq_le_male.glb',-.002615600630790242,.013599340922466556],
];
const feetSample=y=>({finite:true,minFeetJointM:.05,minFeetSurfaceM:y,loopSeamDeg:0,seamByBone:{Hips:0}});
const ownerDecision={schema:'hp.nqoc-feet-decision/1',confirmedBy:'owner',metric:'penetration',source:'test fixture, not production approval',answer:'Use max(0,-Y) for the feet gate.'};
test('NQOCFUFU four shipped Walk failures retain signed-Y authority and report actual penetration',async()=>{
  const {auditMotionGate}=await import('../../tools/char/nqo/audit.mjs');assert.equal(typeof auditMotionGate,'function');
  for(const[path,y,n1]of walkFeetFixtures){
    const gate=auditMotionGate(feetSample(y),feetSample(n1),'Walk');
    assert.equal(gate.feetMetric,'signed-y',path);assert.equal(gate.feetPass,false,path);assert.equal(gate.pass,false,path);
    assert.equal(gate.signedY.candidateMinM,y);assert.equal(gate.signedY.referenceMinM,n1);assert.equal(gate.signedY.deltaM,n1-y);
    assert.equal(gate.penetration.candidateM,-y);assert.equal(gate.penetration.referenceM,0);assert.equal(gate.penetration.pass,true);
    const confirmed=auditMotionGate(feetSample(y),feetSample(n1),'Walk',{feetMetric:'penetration',ownerConfirmation:ownerDecision});
    assert.equal(confirmed.feetPass,true);assert.equal(confirmed.pass,true);assert.equal(confirmed.signedY.pass,false);
  }
});
test('NQOCFUFU penetration authority requires an explicit owner record and keeps finite/seam gates and absolute diagnostics',async()=>{
  const {auditMotionGate}=await import('../../tools/char/nqo/audit.mjs');assert.equal(typeof auditMotionGate,'function');
  const options={feetMetric:'penetration',ownerConfirmation:ownerDecision},reference=feetSample(.013);
  for(const ownerConfirmation of [undefined,{},true,{...ownerDecision,confirmedBy:'agent'},{...ownerDecision,source:''}])assert.throws(()=>auditMotionGate(feetSample(-.002),reference,'Walk',{feetMetric:'penetration',ownerConfirmation}),/owner/i);
  assert.throws(()=>auditMotionGate(feetSample(0),reference,'Walk',{feetMetric:'typo'}),/metric/i);
  assert.equal(auditMotionGate(feetSample(.08),reference,'Walk',options).penetration.candidateM,0);
  const seated=auditMotionGate(feetSample(-.021),feetSample(-.03),'Sit',options);assert.equal(seated.feetPass,true);assert.equal(seated.penetration.absolutePass,false);
  assert.equal(auditMotionGate(feetSample(-.011),reference,'Walk',options).feetPass,false);
  assert.equal(auditMotionGate({...feetSample(0),finite:false},reference,'Walk',options).pass,false);
  assert.equal(auditMotionGate({...feetSample(0),seamByBone:{Hips:2}},reference,'Walk',options).pass,false);
  assert.equal(auditMotionGate(feetSample(NaN),reference,'Walk',options).feetPass,false);
});
test('NQOCFUFU masked despeckle repairs bright and pink texels, fills empty gutters and preserves occupied neighbours',async()=>{
  const {repairRegionTexels}=await import('../../tools/char/nqo/texture.mjs');assert.equal(typeof repairRegionTexels,'function');
  const w=17,h=17,source=Buffer.alloc(w*h*4,255),mask=new Uint8Array(w*h),island=new Uint8Array(w*h),protectedMask=new Uint8Array(w*h);
  for(let y=4;y<13;y++)for(let x=4;x<13;x++){const i=y*w+x;mask[i]=island[i]=1;source.set([35,42,62,255],i*4);}
  source.set([240,241,240,255],(8*w+8)*4);source.set([232,173,198,255],(8*w+9)*4);
  const skin=4*w+13;island[skin]=protectedMask[skin]=1;source.set([210,160,130,255],skin*4);
  const original=Buffer.from(source),result=repairRegionTexels(source,w,h,mask,island,{protectedMask,gutterRadius:2});
  assert.ok(result.repaired>=2);assert.ok(result.maxDeltaL<=12);assert.ok(result.gutterPixels>0);
  for(const i of [8*w+8,8*w+9,3*w+8])assert.deepEqual(Array.from(result.rgba.subarray(i*4,i*4+4)),[35,42,62,255]);
  assert.deepEqual(result.rgba.subarray(skin*4,skin*4+4),original.subarray(skin*4,skin*4+4));assert.deepEqual(result.rgba.subarray(0,4),original.subarray(0,4));assert.deepEqual(source,original);
  assert.throws(()=>repairRegionTexels(source,w+1,h,mask,island),/dimensions/);
});
test('NQOCFUFU name-tag projection uses short lines without adding a texture or primitive or painting skin/back',async()=>{
  const {projectNameTag,NAME_TAG_LAYOUT}=await import('../../tools/char/nqo/decal_geometry.mjs');assert.equal(typeof projectNameTag,'function');
  assert.deepEqual(NAME_TAG_LAYOUT.lines,['THPT','NGÔ','QUYỀN']);assert.ok(NAME_TAG_LAYOUT.fontPx[1]>100);
  const a={width:4,height:1,island:Uint8Array.from([1,1,1,1]),chest:Float32Array.from([1,1,1,1]),skin:Float32Array.from([0,1,0,0]),x:Float32Array.from([0,0,0,.5]),y:Float32Array.from([1,1,1,1]),z:Float32Array.from([.1,.1,-.1,.1]),nz:Float32Array.from([1,1,-1,1])};
  const art={width:2,height:2,rgba:Buffer.from([0,0,0,255, 200,0,0,255, 0,200,0,255, 200,200,0,255])},before=Buffer.from(art.rgba),r=projectNameTag(a,art,{centre:[0,1,0]});
  assert.deepEqual(Array.from(r.footprint),[1,0,0,0]);assert.deepEqual(Array.from(r.overlay.subarray(0,4)),[100,100,0,255]);
  assert.equal(r.metrics.extraImages,0);assert.equal(r.metrics.extraPrimitives,0);assert.deepEqual(art.rgba,before);
  assert.throws(()=>projectNameTag(a,art,{centre:[NaN,1,0]}),/frame/);
});
test('NQOCFUFU shipped policy tolerates unrelated adapter edits but rejects any executed-function or setting change',async()=>{
  const {assertRuntimePolicy}=await import('../../tools/char/nqo/audit.mjs'),{runtimePolicy}=await import('../../tools/char/nqo/runtime_motion.mjs');
  assert.equal(assertRuntimePolicy({...runtimePolicy,sha256:'a'.repeat(64)}).functionsSha256,runtimePolicy.functionsSha256);
  for(const patch of [{functionsSha256:'b'.repeat(64)},{fadeSeconds:.5},{jointHz:12},{surfaceHz:12},{seatedBypass:[]},{sha256:''}])assert.throws(()=>assertRuntimePolicy({...runtimePolicy,...patch}),/policy|provenance/);
});
test('NQOCFUFU trouser remap cannot amplify a source fleck past the 12 L* neighbourhood bound',async()=>{
  const {rgbToLab}=await import('../../tools/npc4_lite_rebuild.mjs'),pixels=Buffer.alloc(64*64*4),mask=new Uint8Array(64*64).fill(1);
  for(let i=0;i<mask.length;i++)pixels.set([35,42,62,255],i*4);pixels.set([55,62,82,255],(32*64+32)*4);
  const original=Buffer.from(pixels),result=m.shiftColourRegion(pixels,mask,[100,110,140],{outfit:'P1',region:'trousers'});
  assert.ok(result.lightnessRatio>2);assert.ok(result.textureRepair.maxDeltaLAfterRemap<=12);assert.deepEqual(pixels,original);
  for(let y=1;y<63;y++)for(let x=1;x<63;x++){let sum=0;for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++)if(dx||dy)sum+=rgbToLab(...result.rgba.subarray(((y+dy)*64+x+dx)*4,((y+dy)*64+x+dx)*4+3))[0];const lab=rgbToLab(...result.rgba.subarray((y*64+x)*4,(y*64+x)*4+3));assert.ok(Math.abs(lab[0]-sum/8)<=12);}
  const tiny=new Uint8Array(mask.length);for(let y=31;y<=33;y++)for(let x=31;x<=33;x++)tiny[y*64+x]=1;
  const skipped=m.shiftColourRegion(pixels,tiny,[100,110,140],{outfit:'P1',region:'trousers'});assert.match(skipped.skipped,/2000/);assert.deepEqual(skipped.rgba,original);
});
test('NQOCFUFU decal inverse projection follows a known root translation without editing the rig or geometry',async()=>{
  const {poseDecalAnatomy}=await import('../../tools/char/nqo/decal_geometry.mjs'),g=bundleModel(4);
  g.json.nodes[g.json.skins[0].joints[0]].translation=[.2,.3,.4];const original=writeGlb(g);
  const a={width:2,height:2,island:new Uint8Array(4).fill(1),chest:new Float32Array(4).fill(1),skin:new Float32Array(4),x:new Float32Array(4),y:new Float32Array(4).fill(1),z:new Float32Array(4).fill(.1)};
  const r=await poseDecalAnatomy(g,a,{centre:[0,1,0]});for(const[k,v]of [.2,1.3,-.6].entries())assert.ok(Math.abs(r.centre[k]-v)<1e-6);
  assert.deepEqual(writeGlb(g),original);assert.deepEqual(Array.from(a.x),[0,0,0,0]);assert.equal(r.metrics.clip,'Idle');
  await assert.rejects(poseDecalAnatomy(g,a,{centre:[0,1,0],clip:'missing'}),/clip/);
  await assert.rejects(poseDecalAnatomy(g,a,{centre:[0,1,0],time:NaN}),/frame/);
});
