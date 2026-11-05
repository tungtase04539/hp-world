import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { register } from 'node:module';
import { createHash } from 'node:crypto';
import { envSkip } from './helpers/env_gate.mjs';
import { readGLB, writeGLB, replaceImages, imageBytes, viewBytes, footUV, stripeEvidence } from '../tools/lib/glb_io_a3.mjs';

const repo = path.resolve(import.meta.dirname, '..');
const designRoot = process.env.A3_DESIGN_ROOT;
const sourceRoot = process.env.A3_SOURCE_ROOT;
const liteRoot = process.env.A3_LITE_SOURCE_ROOT;
const outputRoot = process.env.A3_OUTPUT_ROOT ?? repo;
const allowMissing = process.env.A3_ALLOW_MISSING_FIXTURES === '1';
const configured = Boolean(designRoot && sourceRoot && liteRoot);
let sharp, fixN1;
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');
const rawRGB = input => sharp(input).removeAlpha().raw().toBuffer();

// CIE 1976 Delta E, sRGB D65; samples are recorded from ref/n1_shoes.png.
function lab(rgb) {
  const [r,g,b] = rgb.map(c => { c /= 255; return c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4; });
  const [x,y,z] = [(.4124564*r+.3575761*g+.1804375*b)/.95047, .2126729*r+.7151522*g+.072175*b, (.0193339*r+.119192*g+.9503041*b)/1.08883]
    .map(t => t > 216/24389 ? Math.cbrt(t) : t*841/108 + 4/29);
  return [116*y-16, 500*(x-y), 200*(y-z)];
}
const oldStripe = [[15,16,26], [98,54,50], [143,46,38]].map(lab); // screenshot (238,67), (260,54), (248,31)

// Independent area oracle for the manifest's horizontal 7 mm band, on actual
// 1024 UV triangles. r/g cancels its baked luminance; JPEG remains in the test.
function bandEvidence(glb,width,height,rgb) {
  const uv=footUV(glb,width,height,{bake:true}),fp=uv.vertices;
  const y0=Math.min(...fp.map(p=>p[1]));
  const lengths=[-1,1].map(s=>{const z=fp.filter(p=>Math.sign(p[0])===s).map(p=>p[2]);return Math.max(...z)-Math.min(...z);});
  const scale=(lengths[0]+lengths[1])/2/.285,errors=[];
  for(let i=0;i<uv.covered.length;i++)if(uv.covered[i]&&uv.normal[i*3+1]>-.55){
    const y=uv.position[i*3+1]-y0;if(y<.015*scale||y>.042*scale)continue;
    const g=uv.gradient.subarray(i*6,i*6+6);let area=0;
    for(let sy=0;sy<32;sy++)for(let sx=0;sx<32;sx++){
      const py=y+g[1]*((sx+.5)/32-.5)+g[4]*((sy+.5)/32-.5);
      if(Math.abs(py-.028*scale)<.0035*scale)area++;
    }
    const q=rgb[i*3]/Math.max(1,rgb[i*3+1]);
    const observed=Math.max(0,Math.min(1,225*(1-q)/(225*(1-q)+122*q-27)));
    errors.push(Math.abs(observed-area/1024));
  }
  errors.sort((a,b)=>a-b);
  return {texels:errors.length,mae:errors.reduce((s,v)=>s+v,0)/errors.length,p95:errors[Math.floor(errors.length*.95)],outliers:errors.filter(v=>v>.25).length};
}

function gutterEvidence(glb,width,height,patch,gender) {
  const {covered,other,surface,position}=footUV(glb,width,height,{bake:true});
  const allowed=Uint8Array.from(covered),collar=new Uint8Array(width*height);
  for(let i=0;i<allowed.length;i++)if(surface[i]){const [,y,z]=position.subarray(i*3,i*3+3);
    if(gender==='Nam'? y>.06&&y<.119&&z<-.03 : y>.065&&y<.14)allowed[i]=collar[i]=1;
  }
  // Count actual authored gutter texels at least four pixels beyond UV coverage.
  // Manifest generator pads 12 px/full and 6 px/lite, excluding other islands.
  let changedGutter=0,atLeastFourPixels=0,atLeastSixPixels=0,otherIslandLeaks=0,boundaryPixels=0;
  for(let i=0;i<covered.length;i++)if(patch[i*4+3]&&!allowed[i]) {
    changedGutter++;
    const x=i%width,y=Math.floor(i/width);let near=false;
    for(let dy=-3;dy<=3&&!near;dy++)for(let dx=-3;dx<=3;dx++)if(x+dx>=0&&x+dx<width&&y+dy>=0&&y+dy<height&&allowed[(y+dy)*width+x+dx]){near=true;break;}
    if(!near)atLeastFourPixels++;
    if(!near){
      let withinSix=false;
      for(let dy=-5;dy<=5&&!withinSix;dy++)for(let dx=-5;dx<=5;dx++)if(x+dx>=0&&x+dx<width&&y+dy>=0&&y+dy<height&&allowed[(y+dy)*width+x+dx]){withinSix=true;break;}
      if(!withinSix)atLeastSixPixels++;
    }
    if(other[i]) {
      // Designer used PIL integer polygon coverage for non-foot islands;
      // this independent raster uses pixel centres. Exclude their 1 px edge
      // disagreement when checking interiors; record those edge pixels below.
      let interior=true;
      for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++)if(x+dx<0||x+dx>=width||y+dy<0||y+dy>=height||!other[(y+dy)*width+x+dx])interior=false;
      if(interior)otherIslandLeaks++;else boundaryPixels++;
    }
  }
  return {covered,collar,changedGutter,atLeastFourPixels,atLeastSixPixels,otherIslandLeaks,boundaryPixels};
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

test('whole-UV colour gate catches a heel omitted from the design alpha', () => {
  // 2x2 UV square: bottom-left triangle has Foot weight .6, top-right .4.
  // Pixel (0,0) is on the foot, outside the one-pixel authored patch.
  const arrays = [new Float32Array([0,0, 1,0, 0,1, 1,0, 1,1, 0,1]),
    new Uint8Array([0,1,0,0, 0,1,0,0, 0,1,0,0, 0,1,0,0, 0,1,0,0, 0,1,0,0]),
    new Float32Array([.6,.4,0,0, .6,.4,0,0, .6,.4,0,0, .4,.6,0,0, .4,.6,0,0, .4,.6,0,0]),
    new Uint16Array([0,1,2,3,4,5])];
  let offset=0;
  const bufferViews=arrays.map(a=>{const v={buffer:0,byteOffset:offset,byteLength:a.byteLength};offset+=a.byteLength;return v;});
  const glb={json:{bufferViews,accessors:[
    {bufferView:0,componentType:5126,count:6,type:'VEC2'}, {bufferView:1,componentType:5121,count:6,type:'VEC4'},
    {bufferView:2,componentType:5126,count:6,type:'VEC4'}, {bufferView:3,componentType:5123,count:6,type:'SCALAR'}],
    meshes:[{primitives:[{attributes:{TEXCOORD_0:0,JOINTS_0:1,WEIGHTS_0:2},indices:3}]}],
    skins:[{joints:[0,1]}],nodes:[{name:'LeftFoot'},{name:'LeftLeg'}]},bin:Buffer.concat(arrays.map(a=>Buffer.from(a.buffer)))};
  const {covered}=footUV(glb,2,2);
  assert.deepEqual([...covered],[1,1,1,0]);
  const rgb=Buffer.alloc(12,230),patch=Buffer.alloc(16);patch[7]=255;
  rgb.set([143,46,38],0); // the omitted heel
  rgb.set([15,16,26],9);  // a trouser texel, outside the foot
  const evidence=stripeEvidence(rgb,covered,patch);
  assert.equal(evidence.residual,1);assert.equal(evidence.outsidePatch,1);
  assert.throws(()=>assert.equal(evidence.residual,0));
  rgb.set([230,228,225],0);
  assert.equal(stripeEvidence(rgb,covered,patch).residual,0);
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
    { skip: (allowMissing && !configured ? 'Unit-only run, NOT A3 acceptance; configure all A3_*_ROOT variables' : false) || envSkip('A3 roots', {
      missing: ['A3_DESIGN_ROOT', 'A3_SOURCE_ROOT', 'A3_LITE_SOURCE_ROOT'].filter(name => !process.env[name]),
      owner: 'A3', hint: 'configure the three pinned A3 input roots; see docs/A3_REPORT.md',
    }) }, async t => {
    assert.ok(configured, 'A3 acceptance requires A3_DESIGN_ROOT, A3_SOURCE_ROOT, A3_LITE_SOURCE_ROOT; see docs/A3_REPORT.md. A3_ALLOW_MISSING_FIXTURES=1 is unit-only, not acceptance.');
    assert.ok(fs.existsSync(path.join(designRoot,'MANIFEST.md')), 'A3_DESIGN_ROOT must contain MANIFEST.md');
    // Keep the geometry/omitted-mask regressions runnable without Sharp. The
    // acceptance lane must use the trusted, already installed server dependency.
    ({sharp,fixN1}=await import('../tools/n1_shoe_fix.mjs'));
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
    const exported = await fixN1({source,design,layer,tier});
    const fixed = exported.redraw.rgb, actual = await rawRGB(imageBytes(output,1));
    const patch = exported.redraw.patch;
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
    const {covered,collar,...gutter}=gutterEvidence(original,meta.width,meta.height,patch,gender);
    const wholeUV = stripeEvidence(actual,covered,patch);
    t.diagnostic(JSON.stringify({tier,gender,wholeUV}));
    // The audit's almost-black navy sample also matches original trouser cuffs
    // and sole shadows. These fixed budgets include ALL those texels; neither
    // alpha nor a colour/geometry exclusion can hide any additional residue.
    const residualBudget={'full/Nam':2600,'full/Nu':3400,'lite/Nam':650,'lite/Nu':500}[`${tier}/${gender}`];
    assert.ok(wholeUV.residual<=residualBudget,`Whole Foot/Toe UV: ${wholeUV.residual} old-colour texels > ${residualBudget}`);
    const collarColours=stripeEvidence(actual,collar);
    const oldDesignCollar=stripeEvidence(await rawRGB(design),collar);
    assert.ok(oldDesignCollar.residual>50,'Regression must detect the supplied A3 heel/ankle defect');
    assert.equal(collarColours.residual,0,'Collar must be clean even on the Leg side of Foot weight .5');
    // Dark/saturated red streaks are a broader gate than three audit swatches.
    const redStreaks=rgb=>{let n=0;for(let i=0;i<collar.length;i++)if(collar[i]){
      const [r,g,b]=rgb.subarray(i*3,i*3+3);if(r>g*1.55&&r>b*1.3&&r-g>35&&g<145)n++;
    }return n;};
    assert.equal(redStreaks(actual),0,'No saturated red heel tab or ankle streak');
    let band;
    if(tier==='lite'&&gender==='Nu'){
      const beforeBand=bandEvidence(original,meta.width,meta.height,await rawRGB(design));
      band=bandEvidence(original,meta.width,meta.height,actual);
      assert.ok(beforeBand.p95>.05,'Regression must detect the supplied jagged 1024 band');
      assert.ok(band.p95<.05&&band.mae<beforeBand.mae,'Antialiased band must improve on the original design');
      assert.equal(band.outliers,0,'No teal coverage error above 25 percentage points');
    }
    assert.ok(gutter.atLeastFourPixels>0,'Authored shoe padding must extend >=4 pixels into the gutter');
    assert.ok(gutter.atLeastSixPixels>0,'Corrected islands retain at least 6 px of padding where the atlas permits it');
    assert.equal(gutter.otherIslandLeaks,0,'Shoe padding must not paint another UV island');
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
    t.diagnostic(JSON.stringify({tier,gender,before:originalBytes.length,after:outputBytes.length,geometryBytes,inside,outsideMAE,oldBefore,oldAfter,minDelta,wholeUV,oldDesignCollar,collarColours,band,gutter,animationClips:before.animations.length,samples,bones:bb.length,maxBoneDelta}));
  });
}
