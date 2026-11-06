// All decoded references use the SAME offline transcoder as the game workers.
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadRuntimeTranscoder } from './basis_node.mjs';
import { readImage, readRules, resizeImage } from './texproc.mjs';
export const MAGIC=Uint8Array.from([0xab,0x4b,0x54,0x58,0x20,0x32,0x30,0xbb,0x0d,0x0a,0x1a,0x0a]);
export function parseHeader(bytes) {
  if(bytes.length<80||!MAGIC.every((v,i)=>bytes[i]===v))throw Error('Invalid KTX2 magic/header');
  const v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),u=o=>v.getUint32(o,true);
  const h={vkFormat:u(12),typeSize:u(16),w:u(20),h:u(24),pixelDepth:u(28),layerCount:u(32),faceCount:u(36),levelCount:u(40),supercompressionScheme:u(44),dfdOffset:u(48),dfdLength:u(52)};
  if(h.dfdOffset+h.dfdLength>bytes.length||h.dfdLength<28||!h.w||!h.h||h.faceCount!==1||!h.levelCount)throw Error('Invalid KTX2 dimensions/DFD');
  h.colorModel=bytes[h.dfdOffset+12];h.transfer=bytes[h.dfdOffset+14];h.flags=bytes[h.dfdOffset+15];
  h.levels=Array.from({length:h.levelCount},(_,i)=>{const o=80+i*24;if(o+24>bytes.length)throw Error('Truncated mip index');const offset=Number(v.getBigUint64(o,true)),length=Number(v.getBigUint64(o+8,true)),rawLength=Number(v.getBigUint64(o+16,true));if(!Number.isSafeInteger(offset)||!Number.isSafeInteger(length)||offset+length>bytes.length)throw Error('Truncated mip payload');return {offset,bytes:length,rawBytes:rawLength};});return h;
}
export async function decodeKtx2(bytes,levels=[0,2],layer=0,target=13) {
  const module=await loadRuntimeTranscoder(),file=new module.KTX2File(bytes);
  try {
    if(!file.isValid()||!file.startTranscoding())throw Error('Runtime transcoder rejected KTX2');
    if(layer>=Math.max(1,file.getLayers()))throw Error('Invalid array layer');
    const result=[];
    for(const level of levels){if(level>=file.getLevels())continue;const info=file.getImageLevelInfo(level,layer,0),data=new Uint8Array(file.getImageTranscodedSizeInBytes(level,layer,0,target));
      if(!file.transcodeImage(data,level,layer,0,target,0,-1,-1))throw Error(`Runtime transcode failed: mip ${level}, layer ${layer}`);
      result.push({level,layer,w:info.origWidth,h:info.origHeight,data});
    }return result;
  } finally {file.close();file.delete();}
}
const psnr=mse=>mse===0?Infinity:10*Math.log10(255*255/mse);
export function qualityMetrics(reference,decoded,kind) {
  if(reference.w!==decoded.w||reference.h!==decoded.h||reference.data.length!==decoded.data.length)throw Error('Quality reference size mismatch');
  const a=reference.data,b=decoded.data,n=a.length/4;let luma=0,rough=0,ao=0,coverage=0,normalSum=0;const angles=kind==='nrao'?new Float32Array(n):null;
  for(let p=0;p<n;p++){
    const i=p*4,la=.2126*a[i]+.7152*a[i+1]+.0722*a[i+2],lb=.2126*b[i]+.7152*b[i+1]+.0722*b[i+2];luma+=(la-lb)**2;rough+=(a[i+2]-b[i+2])**2;ao+=(a[i+3]-b[i+3])**2;
    if((a[i+3]>=128)!==(b[i+3]>=128))coverage++;
    if(angles){const ax=a[i]/127.5-1,ay=a[i+1]/127.5-1,bx=b[i]/127.5-1,by=b[i+1]/127.5-1,az=Math.sqrt(Math.max(0,1-ax*ax-ay*ay)),bz=Math.sqrt(Math.max(0,1-bx*bx-by*by));
      const angle=Math.acos(Math.max(-1,Math.min(1,(ax*bx+ay*by+az*bz)/(Math.hypot(ax,ay,az)*Math.hypot(bx,by,bz)))))*180/Math.PI;angles[p]=angle;normalSum+=angle;}
  }
  const metrics={lumaPsnr:psnr(luma/n),coverageMismatch:coverage/n};
  if(angles){angles.sort();Object.assign(metrics,{normalMean:normalSum/n,normalP99:angles[Math.floor((n-1)*.99)],roughPsnr:psnr(rough/n),aoPsnr:psnr(ao/n)});}return metrics;
}
export function qualityPass(metrics,kind,rules,options={}) {
  const key=kind==='albedo'||kind==='albedoA'?(options.kind==='decal'?'decal':options.alphaMeaning==='cutout'?'cut':'albedo'):kind,gate=rules.quality[key];
  return Object.entries(gate).every(([name,limit])=>name==='coverageMismatch'||name.startsWith('normal')?metrics[name]<=limit:metrics[name]>=limit);
}
export async function verifyKtx2(bytes,reference,kind,rules,options={}) {
  const header=parseHeader(bytes),uastc=kind==='nrao',srgb=kind==='albedo'||kind==='albedoA',expectedLevels=Math.floor(Math.log2(Math.max(header.w,header.h)))+1;
  if(header.vkFormat!==0||header.supercompressionScheme!==(uastc?2:1)||header.colorModel!==(uastc?166:163)||header.transfer!==(srgb?2:1)||header.levelCount!==expectedLevels)throw Error(`KTX2 header contract mismatch: ${JSON.stringify(header)}`);
  if(options.kind==='decal'&&!(header.flags&1))throw Error('Premultiplied decal needs the DFD flag');
  const references=Array.isArray(reference)?reference:[reference],layers=Math.max(1,header.layerCount);
  if(references.length!==layers)throw Error('Reference layer count mismatch');
  const metrics=[];
  for(let layer=0;layer<layers;layer++){
    const reference=references[layer];if(reference.w!==header.w||reference.h!==header.h)throw Error('Reference/header size mismatch');
    const images=await decodeKtx2(bytes,[0,2],layer);
    for(const decoded of images){const ref=decoded.level===0?reference:await resizeImage(reference,decoded.w,decoded.h,!srgb);const m=qualityMetrics(ref,decoded,kind);metrics.push({layer,level:decoded.level,w:decoded.w,h:decoded.h,...m,pass:qualityPass(m,kind,rules,options)});}
  }
  return {pass:metrics.every(m=>m.pass),decoder:'runtime',header,metrics};
}

if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)) {
  const args=process.argv.slice(2),get=k=>args.includes(k)?args[args.indexOf(k)+1]:undefined;if(!args.includes('--in')||!args.includes('--reference')||!args.includes('--kind'))throw Error('Usage: --in file.ktx2 --reference image.png --kind albedo|nrao|mask [--out qc.json]');
  const result=await verifyKtx2(new Uint8Array(await fs.readFile(get('--in'))),await readImage(get('--reference')),get('--kind'),await readRules(),{kind:args.includes('--decal')?'decal':undefined,alphaMeaning:args.includes('--cutout')?'cutout':undefined});
  if(args.includes('--out'))await fs.writeFile(get('--out'),JSON.stringify(result,(_k,v)=>v===Infinity?'Infinity':v,2));console.log(JSON.stringify(result));if(!result.pass)process.exitCode=1;
}
