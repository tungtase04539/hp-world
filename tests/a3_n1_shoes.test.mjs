import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { register } from 'node:module';
import { readGLB, writeGLB, replaceImages, imageBytes, viewBytes } from '../tools/lib/glb_io_a3.mjs';
import { fixN1, sharp, sha256 } from '../tools/n1_shoe_fix.mjs';

const repo = path.resolve(import.meta.dirname, '..');
const designRoot = process.env.A3_DESIGN_ROOT ?? '/work/attach/A3';
const sourceRoot = process.env.A3_SOURCE_ROOT ?? '/work/attach/A3-in/src';
const liteRoot = process.env.A3_LITE_SOURCE_ROOT ?? '/work/evidence/a3/source';
const outputRoot = process.env.A3_OUTPUT_ROOT ?? repo;
const hasInputs = fs.existsSync(path.join(designRoot, 'MANIFEST.md')) && fs.existsSync(path.join(sourceRoot, 'assets/N1_Nam.glb'));
const rawRGB = input => sharp(input).removeAlpha().raw().toBuffer();

// CIE 1976 Delta E, sRGB D65; samples are recorded from ref/n1_shoes.png.
function lab(rgb) {
  const [r,g,b] = rgb.map(c => { c /= 255; return c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4; });
  const [x,y,z] = [(.4124564*r+.3575761*g+.1804375*b)/.95047, .2126729*r+.7151522*g+.072175*b, (.0193339*r+.119192*g+.9503041*b)/1.08883]
    .map(t => t > 216/24389 ? Math.cbrt(t) : t*841/108 + 4/29);
  return [116*y-16, 500*(x-y), 200*(y-z)];
}
const oldStripe = [[15,16,26], [98,54,50], [143,46,38]].map(lab); // screenshot (238,67), (260,54), (248,31)

function accessor(glb, index) {
  const a=glb.json.accessors[index],v=glb.json.bufferViews[a.bufferView];
  const n={SCALAR:1,VEC2:2,VEC3:3,VEC4:4}[a.type];
  const [bytes,read,max]={5126:[4,'readFloatLE',1],5123:[2,'readUInt16LE',65535],5121:[1,'readUInt8',255],5125:[4,'readUInt32LE',4294967295]}[a.componentType];
  return Array.from({length:a.count},(_,i)=>Array.from({length:n},(_,c)=>glb.bin[read]((v.byteOffset??0)+(a.byteOffset??0)+i*(v.byteStride??n*bytes)+c*bytes)/(a.normalized?max:1)));
}

function gutterEvidence(glb,width,height,patch) {
  const p=glb.json.meshes[0].primitives[0],uv=accessor(glb,p.attributes.TEXCOORD_0),jo=accessor(glb,p.attributes.JOINTS_0),we=accessor(glb,p.attributes.WEIGHTS_0),idx=accessor(glb,p.indices).flat();
  const feet=new Set(glb.json.skins[0].joints.map((id,i)=>/Foot|Toe/.test(glb.json.nodes[id].name)?i:-1));
  const weights=jo.map((j,i)=>j.reduce((s,k,c)=>s+(feet.has(k)?we[i][c]:0),0));
  const covered=new Uint8Array(width*height),other=new Uint8Array(width*height);
  for(let i=0;i<idx.length;i+=3) {
    const ids=idx.slice(i,i+3),tri=ids.map(k=>[uv[k][0]*width,uv[k][1]*height]);
    const target=ids.reduce((s,k)=>s+weights[k],0)/3>.5?covered:other;
    const [[ax,ay],[bx,by],[cx,cy]]=tri,den=(by-cy)*(ax-cx)+(cx-bx)*(ay-cy);if(Math.abs(den)<1e-9)continue;
    const x0=Math.max(0,Math.floor(Math.min(ax,bx,cx))),x1=Math.min(width-1,Math.ceil(Math.max(ax,bx,cx)));
    const y0=Math.max(0,Math.floor(Math.min(ay,by,cy))),y1=Math.min(height-1,Math.ceil(Math.max(ay,by,cy)));
    for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++) {
      const a=((by-cy)*(x+.5-cx)+(cx-bx)*(y+.5-cy))/den,b=((cy-ay)*(x+.5-cx)+(ax-cx)*(y+.5-cy))/den;
      if(a>=-.001&&b>=-.001&&1-a-b>=-.001)target[y*width+x]=1;
    }
  }
  // Count actual authored gutter texels at least four pixels beyond UV coverage.
  // Manifest generator pads 12 px/full and 6 px/lite, excluding other islands.
  let changedGutter=0,atLeastFourPixels=0,otherIslandLeaks=0,boundaryPixels=0;
  for(let i=0;i<covered.length;i++)if(patch[i*4+3]&&!covered[i]) {
    changedGutter++;
    const x=i%width,y=Math.floor(i/width);let near=false;
    for(let dy=-3;dy<=3&&!near;dy++)for(let dx=-3;dx<=3;dx++)if(x+dx>=0&&x+dx<width&&y+dy>=0&&y+dy<height&&covered[(y+dy)*width+x+dx]){near=true;break;}
    if(!near)atLeastFourPixels++;
    if(other[i]) {
      // Designer used PIL integer polygon coverage for non-foot islands;
      // this independent raster uses pixel centres. Exclude their 1 px edge
      // disagreement when checking interiors; record those edge pixels below.
      let interior=true;
      for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++)if(x+dx<0||x+dx>=width||y+dy<0||y+dy>=height||!other[(y+dy)*width+x+dx])interior=false;
      if(interior)otherIslandLeaks++;else boundaryPixels++;
    }
  }
  return {changedGutter,atLeastFourPixels,otherIslandLeaks,boundaryPixels};
}

test('image replacement relocates following geometry and compressed payload, including odd image lengths', () => {
  const bin = Buffer.from([1,2,3,4, 5,6,7,8,9,0,0,0, 10,11,12,13, 14,15,16,17]);
  const json = { asset:{version:'2.0'}, buffers:[{byteLength:20}], images:[{bufferView:1,mimeType:'image/png'}],
    bufferViews:[{buffer:0,byteOffset:0,byteLength:4}, {buffer:0,byteOffset:4,byteLength:5},
      {buffer:0,byteOffset:12,byteLength:4,extensions:{EXT_meshopt_compression:{buffer:0,byteOffset:16,byteLength:4,byteStride:4,count:1,mode:'ATTRIBUTES'}}}] };
  const original = readGLB(writeGLB(json, bin));
  const output = readGLB(replaceImages(original, new Map([[0,{data:Buffer.from([21,22,23]),mimeType:'image/jpeg'}]])));
  assert.deepEqual(viewBytes(output, 0), Buffer.from([1,2,3,4]));
  assert.deepEqual(viewBytes(output, 2), Buffer.from([10,11,12,13]));
  const compressed = output.json.bufferViews[2].extensions.EXT_meshopt_compression;
  assert.deepEqual(output.bin.subarray(compressed.byteOffset, compressed.byteOffset+4), Buffer.from([14,15,16,17]));
  assert.equal(output.json.bufferViews[2].byteOffset % 4, 0);
  assert.deepEqual(imageBytes(output,0), Buffer.from([21,22,23]));
  const overlap = structuredClone(json); overlap.bufferViews[0].byteLength = 8;
  assert.throws(() => replaceImages(readGLB(writeGLB(overlap,bin)),new Map([[0,{data:Buffer.from([1]),mimeType:'image/png'}]])), /overlaps/);
  assert.throws(() => readGLB(Buffer.from('bad')), /Truncated/);
});

// Use the real project's loader and Three mixer, not a parallel implementation
// of interpolation. Textures are removed only from this animation-only parse.
let loaderRegistered=false;
async function animationScene(glb) {
  if(!loaderRegistered){register('./net/loader.mjs', import.meta.url);loaderRegistered=true;}
  const { GLTFLoader } = await import('../lib/jsm/loaders/GLTFLoader.js');
  const json = structuredClone(glb.json);
  delete json.images; delete json.textures;
  for (const material of json.materials ?? []) {
    delete material.normalTexture; delete material.occlusionTexture; delete material.emissiveTexture;
    if (material.pbrMetallicRoughness) {
      delete material.pbrMetallicRoughness.baseColorTexture; delete material.pbrMetallicRoughness.metallicRoughnessTexture;
    }
  }
  const bytes = writeGLB(json, glb.bin);
  return new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset+bytes.byteLength), '');
}

for (const tier of ['full','lite']) for (const gender of ['Nam','Nu']) {
  const name = `N1_${gender}`, assetDir = tier === 'full' ? 'assets' : 'assets_lite';
  test(`${tier}/${name}: design, bytes, masks, normals, size, deterministic export and 5 animation times`,
    { skip: hasInputs ? false : 'A3 external design/source fixtures unavailable; see docs/A3_REPORT.md' }, async t => {
    const source = path.join(tier === 'full' ? sourceRoot : liteRoot, assetDir, `${name}.glb`);
    const out = path.join(outputRoot, assetDir, `${name}.glb`);
    const design = path.join(designRoot,tier,`${name}_albedo_fixed.png`);
    const layer = path.join(designRoot,tier,`${name}_patch_layer.png`);
    const originalBytes = fs.readFileSync(source), outputBytes = fs.readFileSync(out);
    const original = readGLB(originalBytes), output = readGLB(outputBytes);
    const expectedHashes = { 'full/Nam':'b4b66b35f878f96f37aa06ce1ec53749ca257805aa9775acf02a8fcb0e60e2f7', 'full/Nu':'b8c866e643bcf365755d574fdadd84d7eade00937fa42985043db3660b0af87d', 'lite/Nam':'44aea827817f7e0ac749a4da1b37bb783e5e21f661bf2a72baf032225d8a30f9', 'lite/Nu':'75eced993a596809428c22d8fc8eca900d359492ed7ac567a4bdcf6d06b007d6' };
    assert.equal(sha256(originalBytes), expectedHashes[`${tier}/${gender}`], 'Original ASSETS_SHA 6fc748d0 required');
    assert.ok(outputBytes.length <= (tier === 'full' ? 13_000_000 : 5_500_000), `size ${outputBytes.length}`);
    for (const key of ['nodes','meshes','skins','animations','accessors','materials','textures','scenes','scene','extensionsUsed','extensionsRequired']) {
      assert.deepEqual(output.json[key], original.json[key], `${key} unchanged`);
    }
    const imageViews = new Set(original.json.images.map(i => i.bufferView));
    assert.equal(output.json.bufferViews.length, original.json.bufferViews.length);
    let geometryBytes = 0;
    original.json.bufferViews.forEach((view,i) => {
      if (imageViews.has(i)) return;
      assert.deepEqual(viewBytes(output,i),viewBytes(original,i), `non-image view ${i} byte-identical`);
      const oldMeta = {...view}, newMeta = {...output.json.bufferViews[i]};
      delete oldMeta.byteOffset; delete newMeta.byteOffset;
      assert.deepEqual(newMeta,oldMeta); geometryBytes += view.byteLength;
    });
    assert.equal(output.json.images[0].mimeType,'image/png');
    assert.deepEqual(await rawRGB(imageBytes(output,0)),await rawRGB(imageBytes(original,0)), 'Normal map pixels lossless');
    const meta = await sharp(imageBytes(output,1)).metadata(), limit = tier === 'full' ? 2048 : 1024;
    assert.ok(meta.width <= limit && meta.height <= limit);
    const base = await sharp(imageBytes(original,1)).resize(meta.width,meta.height,{kernel:'lanczos3'}).removeAlpha().raw().toBuffer();
    const fixed = await rawRGB(design), actual = await rawRGB(imageBytes(output,1));
    const patch = await sharp(layer).ensureAlpha().raw().toBuffer();
    let outsideSum=0, outsideChannels=0, inside=0, oldBefore=0, oldAfter=0, minDelta=Infinity;
    for(let i=0;i<meta.width*meta.height;i++) {
      if (!patch[i*4+3]) {
        for(let c=0;c<3;c++) {
          assert.equal(fixed[i*3+c],base[i*3+c], 'Design may not alter another UV island');
          outsideSum += Math.abs(actual[i*3+c]-base[i*3+c]); outsideChannels++;
        }
      } else {
        inside++;
        const distance = rgb => { const p=lab(rgb); return Math.min(...oldStripe.map(q=>Math.hypot(...p.map((v,c)=>v-q[c])))); };
        if(distance([...base.subarray(i*3,i*3+3)]) < 10) oldBefore++;
        const d=distance([...actual.subarray(i*3,i*3+3)]); minDelta=Math.min(minDelta,d); if(d<10)oldAfter++;
      }
    }
    const outsideMAE=outsideSum/outsideChannels;
    assert.ok(outsideMAE<=2,`Outside shoe mask mean ${outsideMAE}/255 > 2/255`);
    assert.ok(oldBefore>100, 'Colour test must detect the old stripe in the original');
    assert.equal(oldAfter,0,'No old two-colour stripe pixels within Delta E 10');
    const gutter=gutterEvidence(original,meta.width,meta.height,patch);
    assert.ok(gutter.atLeastFourPixels>0,'Authored shoe padding must extend >=4 pixels into the gutter');
    assert.equal(gutter.otherIslandLeaks,0,'Shoe padding must not paint another UV island');
    const exported = await fixN1({source,design,layer,tier});
    assert.equal(sha256(exported.output),sha256(outputBytes),'Deterministic rebuild');
    const [before,after] = await Promise.all([animationScene(original),animationScene(output)]);
    const {AnimationMixer,LoopOnce}=await import('../lib/three.module.js');
    const bones = gltf => {const a=[];gltf.scene.traverse(o=>{if(o.isBone)a.push(o);});return a;};
    const bb=bones(before),ab=bones(after);assert.equal(bb.length,ab.length);assert.ok(bb.length>0);
    let maxBoneDelta=0,samples=0;
    for(let i=0;i<before.animations.length;i++) {
      const a=new AnimationMixer(before.scene),b=new AnimationMixer(after.scene);
      a.clipAction(before.animations[i]).setLoop(LoopOnce,1).play();b.clipAction(after.animations[i]).setLoop(LoopOnce,1).play();
      for(const fraction of [0,.25,.5,.75,.99]) {
        const time=before.animations[i].duration*fraction;a.setTime(time);b.setTime(time);
        before.scene.updateMatrixWorld(true);after.scene.updateMatrixWorld(true);
        for(let k=0;k<bb.length;k++)for(let c=0;c<16;c++)maxBoneDelta=Math.max(maxBoneDelta,Math.abs(bb[k].matrixWorld.elements[c]-ab[k].matrixWorld.elements[c]));
        samples++;
      }
      a.stopAllAction();b.stopAllAction();a.uncacheRoot(before.scene);b.uncacheRoot(after.scene);
    }
    assert.ok(maxBoneDelta<=1e-5,`Bone matrix delta ${maxBoneDelta}`);
    t.diagnostic(JSON.stringify({tier,gender,before:originalBytes.length,after:outputBytes.length,geometryBytes,inside,outsideMAE,oldBefore,oldAfter,minDelta,gutter,animationClips:before.animations.length,samples,bones:bb.length,maxBoneDelta}));
  });
}
