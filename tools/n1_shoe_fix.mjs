#!/usr/bin/env node
// Design PNG + original N1 GLB -> smaller N1 GLB. No mesh/rig re-encoding.
import fs from 'node:fs/promises';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
import { readGLB, imageBytes, replaceImages, footUV } from './lib/glb_io_a3.mjs';

const require = createRequire(new URL('../server/package.json', import.meta.url));
export const sharp = require('sharp');
export const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');

const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
const mean = a => (a[0] + a[1] + a[2]) / 3;
const neutral = ([r,g,b]) => Math.max(r,g,b) - Math.min(r,g,b) < 24 && mean([r,g,b]) > 145;
const isTeal = ([r,g,b]) => g > r * 1.15 && b > r * 1.15;

// Review A3F: extend the supplied design, preserving its white leather, teal
// midsole and harbour stitch. Coordinates are metres in the original N1 mesh.
// The supplied 31/10 design stops at Foot weight .5; heel/collar triangles can
// straddle that boundary. Never use its alpha as the extent of the inspection.
export function repairN1Design({ glb, base, design, patch, width, height, tier, gender }) {
  assert.ok(['Nam','Nu'].includes(gender), 'N1 gender must be Nam or Nu');
  const uv = footUV(glb, width, height, { bake: true });
  const result = Buffer.from(design), layer = Buffer.from(patch);
  const admitted = new Uint8Array(width * height), changed = new Uint8Array(width * height);
  const donors = { white: new Map(), skin: new Map() }, cell = .006;
  const cellKey = (x,y,z) => `${x},${y},${z}`;
  const rgbAt = (data, i) => [...data.subarray(i * 3, i * 3 + 3)];
  // Pool clean texels in 3D, not across adjacent but unrelated atlas islands.
  for (let i = 0; i < uv.surface.length; i++) if (uv.surface[i]) {
    const [x,y,z] = uv.position.subarray(i * 3, i * 3 + 3), rgb = rgbAt(design, i);
    const [r,g,b] = rgb;
    const kind = neutral(rgb) && y < .11 ? 'white' :
      gender === 'Nu' && y > .095 && y < .16 && r > g + 8 && g > b + 4 && r - g < 55 && mean(rgb) > 135 ? 'skin' : null;
    if (!kind) continue;
    const key = cellKey(Math.floor(x/cell), Math.floor(y/cell), Math.floor(z/cell));
    const v = donors[kind].get(key) ?? [0,0,0,0];
    for (let c = 0; c < 3; c++) v[c] += rgb[c]; v[3]++; donors[kind].set(key,v);
  }
  const sample = (i, kind) => {
    const p = [...uv.position.subarray(i * 3, i * 3 + 3)].map(v => Math.floor(v/cell));
    for (const radius of [1,2,4,8]) {
      const sum = [0,0,0]; let weight = 0;
      for (let z=-radius;z<=radius;z++) for (let y=-radius;y<=radius;y++) for (let x=-radius;x<=radius;x++) {
        const v = donors[kind].get(cellKey(p[0]+x,p[1]+y,p[2]+z)); if (!v) continue;
        const w = 1/(1+x*x+y*y+z*z); weight += w;
        for (let c=0;c<3;c++) sum[c] += v[c]/v[3]*w;
      }
      if (weight) return sum.map(v=>v/weight);
    }
    throw new Error(`No clean ${kind} donor near collar texel ${i}`);
  };
  const fp = uv.vertices, y0 = Math.min(...fp.map(p=>p[1]));
  const zBounds = [-1,1].map(s => { const ps=fp.filter(p=>Math.sign(p[0])===s); return [Math.min(...ps.map(p=>p[2])),Math.max(...ps.map(p=>p[2]))]; });
  const sc = zBounds.reduce((s,b)=>s+b[1]-b[0],0)/2/.285;
  let heel = 0, ankle = 0, antialias = 0;
  for (let i=0;i<uv.surface.length;i++) if (uv.surface[i]) {
    const [x,y,z] = uv.position.subarray(i*3,i*3+3), rgb = rgbAt(design,i), [r,g,b]=rgb;
    const collar = gender==='Nam' ? y>.06 && y<.119 && z<-.03 : y>.065 && y<.14;
    // Existing design + this anatomical collar are the only permitted surfaces.
    admitted[i] = uv.covered[i] || collar ? 1 : 0;
    const red = r > g + 12 && r > b + 7 && (r-g)/Math.max(r,1) > .22;
    const maleHeel = gender==='Nam' && collar && (!neutral(rgb) || mean(rgb)<180);
    const femaleAnkle = gender==='Nu' && collar && (red || (mean(rgb)<80 && y>.075));
    if (maleHeel || femaleAnkle) {
      const colour = sample(i, femaleAnkle && y>.095 ? 'skin' : 'white');
      result.set(colour.map(Math.round),i*3); changed[i]=1;
      if (maleHeel) heel++; else ankle++;
    }
    if (gender==='Nu' && tier==='lite') {
      const yy=y-y0, side=Math.sign(x), zlo=zBounds[side>0?1:0][0], zhi=zBounds[side>0?1:0][1];
      const norm=uv.normal.subarray(i*3,i*3+3), lateral=norm[0]*side;
      const bandRegion=yy>.015*sc && yy<.042*sc;
      const stitchRegion=yy>.043*sc && yy<.070*sc && lateral>.3;
      if (uv.covered[i] && (bandRegion || stitchRegion)) {
        const clean = isTeal(rgb) || (norm[1]>-.55 && mean(rgb)<100) ? sample(i,'white') : rgbAt(result,i);
        const shade=clamp(mean(clean)/225,.25,1.05);
        const grad=uv.gradient.subarray(i*6,i*6+6), count=8;
        let band=0,stitch=0;
        for (let sy=0;sy<count;sy++) for (let sx=0;sx<count;sx++) {
          const dx=(sx+.5)/count-.5,dy=(sy+.5)/count-.5;
          const py=yy+grad[1]*dx+grad[4]*dy,pz=z+grad[2]*dx+grad[5]*dy;
          if (norm[1]>-.55 && Math.abs(py-.028*sc)<.0035*sc) band++;
          const phase=(pz-(zlo+.30*(zhi-zlo)))/(.022*sc), wave=.056*sc+.0036*sc*Math.sin(2*Math.PI*phase);
          // Three clear dashes per wave at 1024, still three small crests.
          if (norm[1]>-.55 && phase>0 && phase<3 && ((phase*3)%1)<.68 && Math.abs(py-wave)<.0011*sc) stitch++;
        }
        band/=count*count; stitch=stitch/(count*count)*clamp((lateral-.35)/.25,0,1);
        const colour=clean.map((v,c)=>v*(1-band)+[27,122,128][c]*shade*band)
          .map((v,c)=>Math.round(v*(1-stitch)+[20,94,99][c]*shade*stitch));
        result.set(colour,i*3);if(colour.some((v,c)=>v!==rgb[c]))changed[i]=1;antialias++;
      }
    }
  }
  // Extend changed colours into the real UV gutter, including the tiny edge
  // strips belonging to the permitted collar; never paint another island.
  const radius = tier==='full' ? 12 : 6, nearest = new Int32Array(width*height).fill(-1);
  const distance = new Float32Array(width*height).fill(Infinity);
  for(let i=0;i<changed.length;i++)if(changed[i]) {
    const x=i%width,y=Math.floor(i/width);
    for(let dy=-radius;dy<=radius;dy++)for(let dx=-radius;dx<=radius;dx++) {
      const nx=x+dx,ny=y+dy,d=dx*dx+dy*dy;
      if(d>radius*radius||nx<0||ny<0||nx>=width||ny>=height)continue;
      const j=ny*width+nx;
      if(uv.surface[j] || uv.other[j]) continue;
      if(d<distance[j]){distance[j]=d;nearest[j]=i;}
    }
  }
  let padding=0, added=0;
  for(let i=0;i<nearest.length;i++)if(nearest[i]>=0){result.set(result.subarray(nearest[i]*3,nearest[i]*3+3),i*3);changed[i]=1;padding++;}
  for(let i=0;i<changed.length;i++) {
    if (changed[i]) { if(!layer[i*4+3])added++;layer[i*4+3]=255; }
    if(layer[i*4+3])result.copy(layer,i*4,i*3,i*3+3);
    else { assert.ok(result.subarray(i*3,i*3+3).equals(base.subarray(i*3,i*3+3)), 'Correction outside shoe/collar mask'); layer.fill(0,i*4,i*4+3); }
  }
  return { rgb:result, patch:layer, uv, admitted, metrics:{heel,ankle,antialias,padding,added,paddingRadius:radius,supersamples:gender==='Nu'&&tier==='lite'?64:0} };
}

export async function fixN1({ source, design, layer, tier }) {
  assert.ok(tier === 'full' || tier === 'lite', 'tier must be full or lite');
  const original = await fs.readFile(source), glb = readGLB(original);
  const limit = tier === 'full' ? 2048 : 1024;
  const material = glb.json.materials?.[0];
  const albedoIndex = glb.json.textures?.[material?.pbrMetallicRoughness?.baseColorTexture?.index]?.source;
  assert.equal(albedoIndex, 1, 'Expected N1 manifest baseColor image 1');
  assert.equal(material.alphaMode ?? 'OPAQUE', 'OPAQUE', 'N1 albedo must be opaque');
  const normalImages = new Set(glb.json.materials.flatMap(m => m.normalTexture ? [glb.json.textures[m.normalTexture.index].source] : []));
  const originalImage = imageBytes(glb, albedoIndex);
  const sourceMeta = await sharp(originalImage).metadata();
  const width = Math.min(limit, sourceMeta.width), height = Math.round(sourceMeta.height * width / sourceMeta.width);
  const raw = async input => sharp(input).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const base = await sharp(originalImage).resize(width, height, { kernel: 'lanczos3' }).removeAlpha().raw().toBuffer();
  const designBytes = await fs.readFile(design), layerBytes = await fs.readFile(layer);
  const fixed = await raw(designBytes);
  const patch = await sharp(layerBytes).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  assert.deepEqual([fixed.info.width, fixed.info.height, fixed.info.channels], [width, height, 3], 'Wrong design tier/dimensions');
  assert.deepEqual([patch.info.width, patch.info.height, patch.info.channels], [width, height, 4], 'Wrong patch layer');
  const composite = Buffer.from(base); let changedPixels = 0;
  for (let i = 0; i < width * height; i++) {
    const alpha = patch.data[i * 4 + 3];
    assert.ok(alpha === 0 || alpha === 255, 'Design layer must have binary alpha');
    if (alpha) {
      changedPixels++;
      for (let c = 0; c < 3; c++) composite[i * 3 + c] = patch.data[i * 4 + c];
    }
  }
  assert.ok(changedPixels > 0, 'Empty shoe patch');
  // The manifest already supplies UV-safe padding (12 px full / 6 px lite).
  // Do not blindly dilate RGBA alpha into adjacent clothing/skin islands.
  assert.ok(composite.equals(fixed.data), 'Design differs outside the patch: wrong source, gender, or UV layout');
  const gender = /N1_(Nam|Nu)_/.exec(path.basename(design))?.[1];
  const redraw = repairN1Design({glb,base,design:composite,patch:patch.data,width,height,tier,gender});
  const replacements = new Map(), images = [];
  for (let index = 0; index < glb.json.images.length; index++) {
    const input = imageBytes(glb, index), meta = await sharp(input).metadata();
    let pipeline;
    if (index === albedoIndex) pipeline = sharp(redraw.rgb, { raw: { width, height, channels: 3 } });
    else pipeline = sharp(input); // normal and packed PBR retain their dimensions
    const lossless = normalImages.has(index) || meta.hasAlpha;
    const data = lossless
      ? await pipeline.png({ compressionLevel: 9, adaptiveFiltering: true, palette: false }).toBuffer()
      : await pipeline.jpeg({ quality: 90, chromaSubsampling: '4:4:4', quantisationTable: index === albedoIndex ? (tier === 'full' ? 2 : 1) : 0 }).toBuffer();
    const mimeType = lossless ? 'image/png' : 'image/jpeg';
    replacements.set(index, { data, mimeType });
    images.push({ index, before: input.length, after: data.length, mimeType, width: index === albedoIndex ? width : meta.width, height: index === albedoIndex ? height : meta.height });
  }
  const output = replaceImages(glb, replacements);
  return { output, redraw:{rgb:redraw.rgb,patch:redraw.patch,width,height}, metrics: { source, source_sha256: sha256(original), design_sha256: sha256(designBytes), layer_sha256: sha256(layerBytes), tier, before: original.length, bytes: output.length, sha256: sha256(output), changedPixels:changedPixels+redraw.metrics.added, correction:{revision:'A3F-2026-11-04',...redraw.metrics,rgb_sha256:sha256(redraw.rgb),rgba_layer_sha256:sha256(redraw.patch)}, images, encoder: { sharp: sharp.versions.sharp, vips: sharp.versions.vips, jpegQuality: 90, chromaSubsampling: '4:4:4', albedoQuantisationTable: tier === 'full' ? 2 : 1, packedPBRQuantisationTable: 0, normal: 'PNG lossless' } } };
}

async function main() {
  const args = process.argv.slice(2), options = {};
  for (let i = 0; i < args.length; i += 2) {
    assert.ok(['--source','--design','--layer','--tier','--out','--metrics','--redraw'].includes(args[i]) && args[i + 1], 'Usage: node tools/n1_shoe_fix.mjs --source source.glb --design albedo_fixed.png --layer patch_layer.png --tier full|lite --out out.glb [--metrics out.json] [--redraw proof-directory]');
    options[args[i].slice(2)] = args[i + 1];
  }
  for (const name of ['source','design','layer','tier','out']) assert.ok(options[name], `Missing --${name}`);
  assert.notEqual(path.resolve(options.source), path.resolve(options.out), 'Output must not overwrite the source');
  const { output, metrics, redraw } = await fixN1(options);
  await fs.mkdir(path.dirname(options.out), { recursive: true });
  await fs.writeFile(options.out, output);
  if (options.redraw) {
    const dir = path.join(options.redraw, options.tier);
    await fs.mkdir(dir,{recursive:true});
    const name = /N1_(Nam|Nu)/.exec(path.basename(options.design))[0];
    for (const [suffix,data,channels] of [['albedo_fixed',redraw.rgb,3],['patch_layer',redraw.patch,4]]) {
      const target = path.join(dir,`${name}_${suffix}.png`);
      assert.ok(![options.design,options.layer].some(p=>path.resolve(p)===path.resolve(target)), 'Redraw proof must not overwrite design inputs');
      await sharp(data,{raw:{width:redraw.width,height:redraw.height,channels}}).png({compressionLevel:9,adaptiveFiltering:true}).toFile(target);
    }
  }
  if (options.metrics) {
    await fs.mkdir(path.dirname(options.metrics),{recursive:true});
    await fs.writeFile(options.metrics, JSON.stringify(metrics, null, 2) + '\n');
  }
  console.log(JSON.stringify(metrics));
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main().catch(error => { console.error(error.message); process.exitCode = 1; });
