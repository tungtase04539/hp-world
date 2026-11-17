import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {readGlb,imageBytes} from '../../lib/glb_io.mjs';
import {accessorBytes} from './finish.mjs';
import {imageSource} from './glbload.mjs';
import {getSharp,rgbToLab,deltaE2000} from '../../npc4_lite_rebuild.mjs';
const widths={SCALAR:1,VEC2:2,VEC3:3,VEC4:4,MAT4:16};
const sizes={5120:1,5121:1,5122:2,5123:2,5125:4,5126:4};
const hash=b=>createHash('sha256').update(b).digest('hex');
export const median=a=>a.toSorted((x,y)=>x-y)[Math.floor(a.length/2)];
function indexValues(g,p){const a=g.json.accessors[p.indices],b=accessorBytes(g,p.indices);return Array.from({length:a.count},(_,i)=>a.componentType===5125?b.readUInt32LE(i*4):b.readUInt16LE(i*2));}
function cornerBytes(g,p,ai){const a=g.json.accessors[ai],b=accessorBytes(g,ai),width=widths[a.type]*sizes[a.componentType],idx=indexValues(g,p),out=Buffer.alloc(idx.length*width);idx.forEach((v,i)=>b.copy(out,i*width,v*width,(v+1)*width));return out;}
export function transferIdentity(before,after){
  const failures=[],checksums={};
  for(const key of ['nodes','skins','scenes','scene','animations','materials','samplers'])if(JSON.stringify(before.json[key])!==JSON.stringify(after.json[key]))failures.push(key);
  const rigAccessors=new Set((before.json.skins||[]).map(s=>s.inverseBindMatrices));
  for(const animation of before.json.animations||[])for(const sampler of animation.samplers){rigAccessors.add(sampler.input);rigAccessors.add(sampler.output);}
  for(const ai of rigAccessors)if(!accessorBytes(before,ai).equals(accessorBytes(after,ai)))failures.push('rig accessor '+ai);
  if(before.json.meshes.length!==after.json.meshes.length)failures.push('mesh count');
  for(const [mi,m]of before.json.meshes.entries()){
    if(m.primitives.length!==after.json.meshes[mi].primitives.length){failures.push('primitive count');continue;}
    for(const [pi,p]of m.primitives.entries()){
      const q=after.json.meshes[mi].primitives[pi];
      if(indexValues(before,p).length!==indexValues(after,q).length)failures.push('triangle count');
      for(const [sem,ai]of Object.entries(p.attributes)){
        if(sem==='TEXCOORD_0')continue;
        const a=cornerBytes(before,p,ai),b=cornerBytes(after,q,q.attributes[sem]);
        checksums[`${mi}/${pi}/${sem}`]={before:hash(a),after:hash(b)};
        if(!a.equals(b))failures.push(sem+' corner bytes');
      }
      if(JSON.stringify(m.weights)!==JSON.stringify(after.json.meshes[mi].weights)||p.targets?.length!==q.targets?.length)failures.push('morph list');
      for(const [ti,target]of (p.targets||[]).entries())for(const [sem,ai]of Object.entries(target))if(!cornerBytes(before,p,ai).equals(cornerBytes(after,q,q.targets[ti][sem])))failures.push('morph '+sem);
    }
  }
  return {pass:failures.length===0,failures,bones:before.json.skins.map(s=>s.joints.length),clips:before.json.animations.map(a=>a.name),checksums};
}
function floats(b){return new Float32Array(b.buffer,b.byteOffset,b.length/4);}
const linear=c=>c<=.04045?c/12.92:((c+.055)/1.055)**2.4;
const srgb=c=>255*(c<=.0031308?12.92*c:1.055*c**(1/2.4)-.055);
function sample(image,u,v){
  const x=u*image.width-.5,y=v*image.height-.5,x0=Math.floor(x),y0=Math.floor(y),fx=x-x0,fy=y-y0;
  const out=[0,0,0];
  for(let yy=0;yy<2;yy++)for(let xx=0;xx<2;xx++){
    const i=(Math.min(image.height-1,Math.max(0,y0+yy))*image.width+Math.min(image.width-1,Math.max(0,x0+xx)))*3,w=(xx?fx:1-fx)*(yy?fy:1-fy);
    for(let c=0;c<3;c++)out[c]+=linear(image.data[i+c]/255)*w;
  }
  return out.map(srgb);
}
async function decodeImage(g,idx){const {data,info}=await getSharp()(imageBytes(g,idx)).removeAlpha().raw().toBuffer({resolveWithObject:true});return {data,width:info.width,height:info.height};}
export async function fidelity(before,after){
  // Twenty height/front-back patches, sampled at stable original triangle IDs.
  // Each patch includes interior barycentric samples; no silhouette background.
  const patches=Array.from({length:20},()=>[]);
  for(const [pi,p]of before.json.meshes[0].primitives.entries()){
    const q=after.json.meshes[0].primitives[pi],m=before.json.materials[p.material],n=after.json.materials[q.material];
    const a=await decodeImage(before,imageSource(before.json.textures[m.pbrMetallicRoughness.baseColorTexture.index])),b=await decodeImage(after,imageSource(after.json.textures[n.pbrMetallicRoughness.baseColorTexture.index]));
    const pos=floats(cornerBytes(before,p,p.attributes.POSITION)),uv0=floats(cornerBytes(before,p,p.attributes.TEXCOORD_0)),uv1=floats(cornerBytes(after,q,q.attributes.TEXCOORD_0));
    let ymin=Infinity,ymax=-Infinity;for(let i=1;i<pos.length;i+=3){ymin=Math.min(ymin,pos[i]);ymax=Math.max(ymax,pos[i]);}
    const bands=Array.from({length:10},()=>[]);
    for(let t=0;t<pos.length/9;t++){
      const y=(pos[t*9+1]+pos[t*9+4]+pos[t*9+7])/3,z=(pos[t*9+2]+pos[t*9+5]+pos[t*9+8])/3;
      bands[Math.min(9,Math.floor((y-ymin)/(ymax-ymin)*10))].push(z);
    }
    const midpoints=bands.map(median);
    for(let t=0;t<pos.length/9;t++){
      const y=(pos[t*9+1]+pos[t*9+4]+pos[t*9+7])/3,z=(pos[t*9+2]+pos[t*9+5]+pos[t*9+8])/3;
      const band=Math.min(9,Math.floor((y-ymin)/(ymax-ymin)*10)),patch=band*2+(z>=midpoints[band]?1:0);
      for(const weights of [[1/3,1/3,1/3],[.6,.2,.2],[.2,.6,.2],[.2,.2,.6]]){
        const point=uv=>[0,1].map(c=>weights.reduce((s,w,k)=>s+w*uv[t*6+k*2+c],0));
        const A=sample(a,...point(uv0)),B=sample(b,...point(uv1));patches[patch].push(deltaE2000(rgbToLab(...A),rgbToLab(...B)));
      }
    }
  }
  const rows=patches.map((values,i)=>({patch:i,heightBand:Math.floor(i/2),side:i%2?'front':'back',samples:values.length,median:median(values),p95:values.toSorted((a,b)=>a-b)[Math.floor(values.length*.95)]}));
  return {patches:rows,median:median(rows.map(r=>r.median)),maxPatchMedian:Math.max(...rows.map(r=>r.median)),pass:rows.every(r=>r.samples>0)&&median(rows.map(r=>r.median))<=2};
}
export function acceptance(observation){
  const failures=[];
  if(observation.identity?.pass!==true)failures.push('geometry/skin/morph/animation identity');
  if(!Number.isFinite(observation.bytesRatio)||observation.bytesRatio>1.1)failures.push('file size +10%');
  if(observation.fidelity?.pass!==true)failures.push('20-patch ΔE2000');
  if(!Number.isFinite(observation.densityRatio)||Math.abs(observation.densityRatio-1)>.01)failures.push('texel density ±1%');
  if(observation.padding?.pass!==true)failures.push('UV margins and final-channel dilation');
  const views=new Set(observation.speckle?.map(r=>`${r.distance}/${r.light}`));
  if(!Array.isArray(observation.speckle)||observation.speckle.length!==6||[6,8,20].some(d=>['day','night'].some(l=>!views.has(`${d}/${l}`)))||observation.speckle.some(r=>!Number.isFinite(r.before)||!Number.isFinite(r.after)||r.before<0||r.after<0||r.after>r.before*.2))failures.push('speckle reduction 80%, 6/8/20 m day/night');
  if(observation.native?.pass!==true)failures.push('native seams/animation/T1/T3');
  return {pass:!failures.length,failures};
}
if(process.argv[1]&&path.resolve(process.argv[1])===new URL(import.meta.url).pathname){
  const [baseDir,candidateDir,selection,out]=process.argv.slice(2),rows=[];
  for(const model of JSON.parse(fs.readFileSync(selection)))for(const tier of ['assets','assets_lite']){
    const rel=tier+'/'+model,A=fs.readFileSync(path.join(baseDir,rel)),B=fs.readFileSync(path.join(candidateDir,rel)),a=readGlb(A),b=readGlb(B);
    const row={path:rel,sha256:hash(B),bytes:B.length,sourceBytes:A.length,bytesRatio:B.length/A.length,identity:transferIdentity(a,b),fidelity:await fidelity(a,b)};
    rows.push(row);console.log(rel,'identity',row.identity.pass,'ΔE',row.fidelity.median,'bytes',row.bytesRatio);
  }
  fs.writeFileSync(out,JSON.stringify(rows,null,2)+'\n');
}
