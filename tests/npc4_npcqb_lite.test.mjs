import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { skinnedBox } from './fixtures/a2g/skinned_box.mjs';
import { envSkip } from './helpers/env_gate.mjs';
import { readGlb, writeGlb, imageBytes, replaceImages, viewBytes } from '../tools/lib/glb_io.mjs';
import { measureGlb, accessorData, assemble, encodeAccessor } from '../tools/npc4_lite_geom.mjs';
import { dilateIslands, getSharp, resizeRgba, sha256 } from '../tools/npc4_lite_rebuild.mjs';

// Original in-memory fixture: the shared seamed/skinned box with three maps.
async function fixture({ pbrJpeg = [] } = {}) {
  const g = skinnedBox(), sharp = getSharp(), swaps = new Map();
  for (let i = 1; i < 3; i++) g.json.images.push({ ...g.json.images[0], bufferView: g.json.bufferViews.length });
  // Each image needs an independent, aligned span for replaceImages.
  const pixel = g.bin.subarray(g.json.bufferViews[g.json.images[0].bufferView].byteOffset);
  for (let i = 1; i < 3; i++) {
    g.json.images[i].bufferView = g.json.bufferViews.length;
    g.json.bufferViews.push({ buffer: 0, byteOffset: g.bin.length, byteLength: g.json.bufferViews[g.json.images[0].bufferView].byteLength });
    g.bin = Buffer.concat([g.bin, pixel]);
  }
  g.json.buffers[0].byteLength = g.bin.length;
  for (let i = 0; i < 3; i++) {
    const jpeg = i === 1 || pbrJpeg.includes(i);
    const size = jpeg ? 64 : 32, rgba = Buffer.alloc(size * size * 4);
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const p = (y * size + x) * 4;
      rgba.set(i === 0 ? [128,128,255,255] : i === 2 ? [255,150,0,255] : [80+x,70+y,55,255], p);
    }
    const image = sharp(rgba, { raw: { width:size,height:size,channels:4 } });
    swaps.set(i,{ bytes: await (jpeg ? image.removeAlpha().jpeg({quality:90,chromaSubsampling:'4:4:4'}) : image.png({compressionLevel:9,palette:false})).toBuffer(), mimeType:jpeg?'image/jpeg':'image/png' });
  }
  g.json.textures = [0,1,2].map(source=>({source,sampler:0}));
  g.json.materials[0].pbrMetallicRoughness.baseColorTexture.index = 1;
  g.json.materials[0].pbrMetallicRoughness.metallicRoughnessTexture = {index:2};
  g.json.materials[0].normalTexture = {index:0};
  return writeGlb(replaceImages(g,swaps));
}

const sizes = Object.freeze({base:32,normal:16,mr:16});

const moduleUrl = new URL('../tools/npc4/lite_from_full.mjs', import.meta.url);
const api = await import(moduleUrl).catch(e => {
  if (e.code === 'ERR_MODULE_NOT_FOUND' && e.url === moduleUrl.href) return {};
  throw e;
});
const packer = process.env.GLTFPACK_MODULE ?? '/work/attach/A2G-in/gltfpack/library.js';
const packSkip = envSkip('NPCQB_GLTFPACK', { missing: fs.existsSync(packer) && fs.existsSync(path.join(path.dirname(packer),'library.wasm')) ? [] : ['gltfpack 1.3 library.js/WASM'], owner:'NPCQB',hint:'Set GLTFPACK_MODULE to the supplied gltfpack library.js; no encoder is vendored.' });
let input, built;
const source = async()=> input ??= await fixture();
const build = async()=> built ??= await api.buildVariant?.(await source(), {sizes});

async function slotFixture(pbrJpeg) {
  const full=readGlb(await fixture({pbrJpeg})),p=full.json.meshes[0].primitives[0],uv=await accessorData(full,p.attributes.TEXCOORD_0);
  // Six separated charts in FULL; OLD deliberately overlays all six charts.
  for(let i=0;i<uv.length/2;i++){
    const face=Math.floor(i/25);
    uv[i*2]=(face%3+0.15+uv[i*2]*0.7)/3;
    uv[i*2+1]=(Math.floor(face/3)+0.15+uv[i*2+1]*0.7)/2;
  }
  const separated=assemble(full,full,new Map([[p.attributes.TEXCOORD_0,encodeAccessor(uv,'VEC2',5126)]]));
  const old=readGlb(writeGlb(full)),swaps=new Map(),dimensions=[24,32,16],sharp=getSharp();
  for(let i=0;i<3;i++){
    const encoder=sharp(imageBytes(old,i)).resize(dimensions[i],dimensions[i],{kernel:'lanczos3'}),mimeType=old.json.images[i].mimeType;
    swaps.set(i,{bytes:await (mimeType==='image/jpeg'?encoder.jpeg({quality:90,chromaSubsampling:'4:4:4'}):encoder.png()).toBuffer(),mimeType});
  }
  return {fullBytes:writeGlb(separated),oldLiteBytes:writeGlb(replaceImages(old,swaps)),dimensions};
}

test('NPCQB lite keeps the full mesh', {skip:packSkip}, async()=>{
  const full = {tris:(await measureGlb(readGlb(await source()))).triangles};
  const lite = await build() ?? {};
  assert.equal(lite.tris, full.tris, 'NPCQB tris lite=' + lite.tris + ' full=' + full.tris);
});

test('NPCQB decoded corner multiset is bit-exact, including skin and UV seams', {skip:packSkip}, async()=>{
  assert.equal(typeof api.cornerMultiset,'function');
  const full=readGlb(await source()), lite=readGlb((await build()).bytes);
  assert.deepEqual(await api.cornerMultiset(lite),await api.cornerMultiset(full));
  const p=full.json.meshes[0].primitives[0], uv=await accessorData(full,p.attributes.TEXCOORD_0);uv[0]+=.001;
  const bad=assemble(full,full,new Map([[p.attributes.TEXCOORD_0,encodeAccessor(uv,'VEC2',5126)]]));
  await assert.rejects(api.verifyVariant(writeGlb(bad),(await build()).bytes,undefined,{sizes}),/corner/);
});

test('NPCQB open edges and connected components equal FULL', {skip:packSkip}, async()=>{
  assert.equal(typeof api.verifyVariant,'function');
  const r=await api.verifyVariant(await source(),(await build()).bytes,undefined,{sizes});
  assert.equal(r.openEdges,0);assert.equal(r.components,1);assert.equal(r.nonManifold,0);assert.equal(r.degenerate,0);
});

test('NPCQB component count uses position-welded vertex connectivity', {skip:packSkip},async()=>{
  assert.equal(typeof api.buildVariant,'function');const g=readGlb(await source()),p=g.json.meshes[0].primitives[0];
  const touching=assemble(g,g,new Map([[p.indices,encodeAccessor([0,1,5,0,14,24],'SCALAR',5123)]]));
  const separate=assemble(g,g,new Map([[p.indices,encodeAccessor([0,1,5,2,14,24],'SCALAR',5123)]]));
  assert.equal((await api.buildVariant(writeGlb(touching),{sizes})).components,1,'Two triangles sharing one welded vertex form one mesh component');
  assert.equal((await api.buildVariant(writeGlb(separate),{sizes})).components,2);
});

test('NPCQB requires meshopt and exactly the three FULL map formats and lite sizes', {skip:packSkip}, async()=>{
  assert.equal(typeof api.buildVariant,'function');
  const g=readGlb((await build()).bytes);
  for(const key of ['extensionsUsed','extensionsRequired'])assert.ok(g.json[key].includes('EXT_meshopt_compression'));
  const sharp=getSharp();
  assert.deepEqual(await Promise.all(g.json.images.map(async(im,i)=>{const m=await sharp(imageBytes(g,i)).metadata();return [m.width,m.height,im.mimeType];})),[[16,16,'image/png'],[32,32,'image/jpeg'],[16,16,'image/png']]);
  assert.equal((await sharp(imageBytes(g,1)).metadata()).chromaSubsampling,'4:4:4');
  for(const i of [0,2])assert.equal((await sharp(imageBytes(g,i)).metadata()).isPalette,false);
});

test('NPCQBFU JPEG normal/MR inherit FULL MIME and OLD per-slot sizes', {skip:packSkip},async()=>{
  for(const jpeg of [[0,2],[0],[2],[]]){
    const {fullBytes,oldLiteBytes,dimensions}=await slotFixture(jpeg);
    const result=await api.buildVariant(fullBytes,{oldLiteBytes});
    const maps=await Promise.all(readGlb(result.bytes).json.images.map(async(im,i)=>{
      const m=await getSharp()(imageBytes(readGlb(result.bytes),i)).metadata();
      assert.equal(m.format,jpeg.includes(i)||i===1?'jpeg':'png');
      if(m.format==='jpeg')assert.equal(m.chromaSubsampling,'4:4:4');
      return [m.width,m.height,im.mimeType];
    }));
    assert.deepEqual(maps,dimensions.map((d,i)=>[d,d,jpeg.includes(i)||i===1?'image/jpeg':'image/png']));
    assert.equal(result.textureBytes,result.oldTextureBytes);
    assert.ok(result.wrongShare.new<result.wrongShare.old);
    assert.equal((await api.verifyVariant(fullBytes,result.bytes,oldLiteBytes)).tris,result.tris);
    const g=readGlb(result.bytes),sharp=getSharp(),swaps=new Map();
    // Swapping normal/MR dimensions preserves the aggregate texture byte count.
    for(const [i,size] of [[0,16],[2,24]]){
      const encoder=sharp(imageBytes(g,i)).resize(size,size),mimeType=g.json.images[i].mimeType;
      swaps.set(i,{bytes:await (mimeType==='image/jpeg'?encoder.jpeg({quality:90,chromaSubsampling:'4:4:4'}):encoder.png()).toBuffer(),mimeType});
    }
    await assert.rejects(api.verifyVariant(fullBytes,writeGlb(replaceImages(g,swaps)),oldLiteBytes),/normal map dimensions/);
    const alternate=await sharp(imageBytes(g,0)).toFormat(jpeg.includes(0)?'png':'jpeg').toBuffer();
    const changed=replaceImages(g,new Map([[0,{bytes:alternate,mimeType:jpeg.includes(0)?'image/png':'image/jpeg'}]]));
    await assert.rejects(api.verifyVariant(fullBytes,writeGlb(changed),oldLiteBytes),/MIME/);
  }
});

test('NPCQBFU batch reports every blocked variant and retains later successes', {skip:packSkip},async()=>{
  assert.equal(typeof api.buildVariants,'function');
  const visited=[],written=[],names=['blocked-source','good-png','blocked-mime','good-jpeg'];
  const good=await slotFixture([]),jpeg=await slotFixture([0,2]),bad=readGlb(good.fullBytes);bad.json.images[0].mimeType='image/webp';
  const result=await api.buildVariants(names,{
    sourceFor:async v=>{visited.push(v);if(v==='blocked-source')throw Error('missing source');return v==='blocked-mime'?{...good,fullBytes:writeGlb(bad)}:v==='good-jpeg'?jpeg:good;},
    onVariant:async(v,src,built)=>{assert.ok(built.bytes.length);written.push(v);}
  });
  assert.deepEqual(visited,names);assert.deepEqual(written,['good-png','good-jpeg']);
  assert.deepEqual(result.blocked,[{variant:'blocked-source',cause:'missing source'},{variant:'blocked-mime',cause:'normal source MIME image/webp is unsupported'}]);
  const writeFailure=await api.buildVariants(['unwritable','later'],{sourceFor:async()=>good,onVariant:async v=>{if(v==='unwritable')throw Error('write denied');}});
  assert.deepEqual(writeFailure.blocked,[{variant:'unwritable',cause:'write denied'}]);
});

test('NPCQB dilation changes empty texels only and propagates the same chart labels', ()=>{
  assert.equal(typeof api.dilateLabels,'function');
  const mask=Uint8Array.from([0,1,0,0,0,0,0,1,0]), rgba=Buffer.from(Array.from({length:36},(_,i)=>i*7%256));
  const out=dilateIslands(rgba,3,3,mask,1), labels=api.dilateLabels(Int32Array.from(mask,(v,i)=>v?i+1:0),3,3,1);
  for(let i=0;i<mask.length;i++)if(mask[i])assert.deepEqual(out.subarray(i*4,i*4+4),rgba.subarray(i*4,i*4+4));
  assert.equal(labels[1],2);assert.equal(labels[7],8);assert.equal(labels[0],2);
});

async function charts(gap) {
  const g=readGlb(await source()),p=g.json.meshes[0].primitives[0],n=g.json.accessors[p.attributes.POSITION].count;
  const pos=new Float32Array(n*3),uv=new Float32Array(n*2);
  const points=[[4,4],[8,4],[4,8],[8+gap,4],[12+gap,4],[12+gap,8]];
  for(let i=0;i<6;i++){pos.set([i%3,i<3?0:2,i===2||i===5?1:0],i*3);uv.set(points[i].map(x=>x/32),i*2);}
  return assemble(g,g,new Map([[p.attributes.POSITION,encodeAccessor(pos,'VEC3',5126)],[p.attributes.TEXCOORD_0,encodeAccessor(uv,'VEC2',5126)],[p.indices,encodeAccessor([0,1,2,3,4,5],'SCALAR',5123)]]));
}
test('NPCQB wrongShare sees one-texel gutters and clears separated dilated charts',async()=>{
  assert.equal(typeof api.wrongShare,'function');
  assert.ok(await api.wrongShare(await charts(1),1,32,{dilate:false})>0);
  assert.equal(await api.wrongShare(await charts(4),1,32,{dilate:true}),0);
  const g=await charts(4),p=g.json.meshes[0].primitives[0],uv=await accessorData(g,p.attributes.TEXCOORD_0);
  for(let i=0;i<uv.length;i+=2)uv[i]+=1;
  const wrapped=assemble(g,g,new Map([[p.attributes.TEXCOORD_0,encodeAccessor(uv,'VEC2',5126)]]));
  assert.equal(await api.wrongShare(wrapped,1,32,{dilate:true}),0,'repeat sampler also covers UVs outside 0..1');
});

test('NPCQB two builds are byte-identical', {skip:packSkip}, async()=>{
  assert.equal(typeof api.buildVariant,'function');
  assert.deepEqual((await api.buildVariant(await source(),{sizes})).bytes,(await build()).bytes);
});

test('NPCQB normal/MR preserve every covered texel losslessly after one resize', {skip:packSkip},async()=>{
  assert.equal(typeof api.buildVariant,'function');const full=readGlb(await source()),lite=readGlb((await build()).bytes),sharp=getSharp();
  // All six fixture UV charts cover the square. There are no empty texels here.
  for(const image of [0,2]){
    const d=await sharp(imageBytes(full,image)).ensureAlpha().raw().toBuffer({resolveWithObject:true});
    const r=await resizeRgba(d.data,d.info.width,d.info.height,16);
    assert.deepEqual(await sharp(imageBytes(lite,image)).ensureAlpha().raw().toBuffer(),r.data);
  }
});

test('NPCQB verifier rejects changed rigs, signed-zero IBM bits, materials and extension contracts', {skip:packSkip},async()=>{
  assert.equal(typeof api.verifyVariant,'function');
  for(const [mutate,cause] of [
    [g=>{g.json.nodes[1].name='ChangedJoint';},/Rig contract/],
    [g=>{const a=g.json.accessors[g.json.skins[0].inverseBindMatrices];viewBytes(g,a.bufferView).writeFloatLE(-0,(a.byteOffset??0)+4);},/Rig accessor bits/],
    [g=>{g.json.materials[0].name='ChangedMaterial';},/materials JSON/],
    [g=>{g.json.extensionsRequired=[];},/extensionsRequired/],
    [g=>{g.json.images[0].mimeType='image/jpeg';},/MIME/],
  ]){const g=readGlb(Buffer.from((await build()).bytes));mutate(g);await assert.rejects(api.verifyVariant(await source(),writeGlb(g),undefined,{sizes}),cause);}
});

test('NPCQB verifier enforces covered mean DeltaE and exact old texture accounting', {skip:packSkip},async()=>{
  assert.equal(typeof api.verifyVariant,'function');const g=readGlb(Buffer.from((await build()).bytes));
  const bytes=await getSharp()({create:{width:32,height:32,channels:3,background:'#ffffff'}}).jpeg({quality:90,chromaSubsampling:'4:4:4'}).toBuffer();
  const bad=replaceImages(g,new Map([[1,{bytes,mimeType:'image/jpeg'}]]));
  await assert.rejects(api.verifyVariant(await source(),writeGlb(bad),undefined,{sizes}),/ΔE2000/);
  await assert.rejects(api.verifyVariant(await source(),(await build()).bytes,await source(),{sizes}),/map dimensions/);
});

function archiveInput(bytes){const files=api.VARIANTS48.map(v=>({path:'assets_lite/'+v,bytes}));return {files,manifest:{schema:'hp.npcqb-lite/1',sourcePin:'1'.repeat(40),files:files.map(f=>({path:f.path,bytes:f.bytes.length,sha256:sha256(f.bytes),full:{path:f.path.replace('assets_lite/','assets/'),blob:'2'.repeat(40),sha256:sha256(input)}}))}};}
function tarEntries(tar){const out=[];for(let at=0;tar[at];){const length=parseInt(tar.subarray(at+124,at+136).toString(),8),end=at+512+Math.ceil(length/512)*512;out.push(Buffer.from(tar.subarray(at,end)));at=end;}return out;}
function renameEntry(entry,name){const out=Buffer.from(entry);out.fill(0,0,100);out.write(name);out.fill(32,148,156);const sum=out.subarray(0,512).reduce((a,b)=>a+b,0);out.write(sum.toString(8).padStart(6,'0')+'\0 ',148,8);return out;}
test('NPCQB pack is deterministic ustar with fixed metadata and exact names', {skip:packSkip},async()=>{
  assert.equal(typeof api.packTar,'function');const a=archiveInput((await build()).bytes);
  assert.deepEqual(api.packTar(a.files,a.manifest),api.packTar([...a.files].reverse(),a.manifest));
  const checked=await api.verifyTar(api.packTar(a.files,a.manifest),{verifyFiles:false});assert.equal(checked.files.length,48);
});
test('NPCQB verify rejects tampering, extra/missing files, unsafe names and wrong source blob', {skip:packSkip},async()=>{
  assert.equal(typeof api.verifyTar,'function');const a=archiveInput((await build()).bytes),tar=api.packTar(a.files,a.manifest);
  const bad=Buffer.from(tar);const glbAt=bad.indexOf(Buffer.from('glTF'));assert.ok(glbAt>0);bad[glbAt+100]^=1;await assert.rejects(api.verifyTar(bad,{verifyFiles:false}),/checksum|sha256|magic|header/);
  assert.throws(()=>api.packTar(a.files.slice(1),a.manifest),/missing|48|names/);
  assert.throws(()=>api.packTar([...a.files,{path:'extra',bytes:Buffer.from('x')}],a.manifest),/extra|48|names/);
  assert.throws(()=>api.packTar([{path:'../bad',bytes:Buffer.from('x')},...a.files.slice(1)],a.manifest),/name/);
  const entries=tarEntries(tar),end=Buffer.alloc(1024);
  await assert.rejects(api.verifyTar(Buffer.concat([...entries.slice(0,-1),end]),{verifyFiles:false}),/48|missing/);
  await assert.rejects(api.verifyTar(Buffer.concat([...entries,renameEntry(entries[1],'extra'),end]),{verifyFiles:false}),/48|extra/);
  await assert.rejects(api.verifyTar(Buffer.concat([entries[0],renameEntry(entries[1],'../bad'),...entries.slice(2),end]),{verifyFiles:false}),/name/);
  await assert.rejects(api.verifyTar(Buffer.concat([entries[0],entries[1],entries[1],...entries.slice(3),end]),{verifyFiles:false}),/Duplicate/);
  const sourceFor=async()=>({fullBytes:await source(),oldLiteBytes:undefined,blob:'3'.repeat(40)});
  await assert.rejects(api.verifyTar(tar,{sourceFor,sizes}),/source blob/);
});

test('NPCQB publisher verifies all 48 entries without a packer in a fresh process', {skip:packSkip},async()=>{
  assert.equal(typeof api.verifyTar,'function');const root=fileURLToPath(new URL('../',import.meta.url)),dir=fs.mkdtempSync(path.join(root,'.npcqb-test-'));
  try{
    const a=archiveInput((await build()).bytes);fs.writeFileSync(path.join(dir,'fixture.tar'),api.packTar(a.files,a.manifest));fs.writeFileSync(path.join(dir,'full.glb'),await source());
    const script=`import fs from 'node:fs';const api=await import(process.argv[1]);const dir=process.argv[2];const fullBytes=fs.readFileSync(dir+'/full.glb');const r=await api.verifyTar(fs.readFileSync(dir+'/fixture.tar'),{sizes:{base:32,normal:16,mr:16},sourceFor:async()=>({fullBytes,blob:'2'.repeat(40)})});if(r.metrics.length!==48)process.exit(2);`;
    const result=spawnSync(process.execPath,['--input-type=module','-e',script,moduleUrl.href,dir],{cwd:root,env:{...process.env,GLTFPACK_MODULE:path.join(dir,'missing-packer/library.js')},encoding:'utf8',timeout:60000});
    assert.equal(result.error,undefined);assert.equal(result.status,0,result.stdout+result.stderr);
  }finally{fs.rmSync(dir,{recursive:true,force:true});}
});
