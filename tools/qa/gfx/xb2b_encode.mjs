// Card-only packing. X0e's encoder, decoder and acceptance thresholds stay unchanged.
import {encodeKtx2} from '../../gfx/ktx2_pack.mjs';
import {parseHeader,decodeKtx2} from '../../gfx/ktx2_verify.mjs';
import {resizeImage} from '../../gfx/texproc.mjs';
import {KIT_RENDER} from '../../../js/gfx/kits/render_consts.js';

const align=(value,block)=>Math.ceil(value/block)*block;

/** Bounded deterministic encode feedback corrects ETC1S alpha quantisation.
 * Validation always compares the unmodified 128/192/240 reference images. */
export async function encodeCardAlbedo(images,rules){
 const bias=images.map(image=>new Float32Array(image.w*image.h)),references=await Promise.all(images.map(async image=>[image,await resizeImage(image,Math.max(1,image.w>>2),Math.max(1,image.h>>2),false)]));
 let best,least=Infinity;
 const code=value=>Math.max(0,Math.min(7,Math.round((value-KIT_RENDER.cardAlphaBias)/KIT_RENDER.cardAlphaTint)));
 for(let round=0;round<9;round++){
  const guarded=images.map((image,layer)=>{
   const data=image.data.slice();
   for(let i=3;i<data.length;i+=4)data[i]=Math.max(0,Math.min(255,Math.round(data[i]+bias[layer][i>>2])));
   return {...image,data};
  });
  const bytes=await encodeKtx2(guarded,'albedoA',rules,{array:true});
  let mismatches=0;
  const corrections=images.map(image=>new Float32Array(image.w*image.h)),weights=images.map(image=>new Uint16Array(image.w*image.h));
  for(let layer=0;layer<images.length;layer++)for(const decoded of await decodeKtx2(bytes,[0,2],layer)){
   const reference=references[layer][decoded.level===0?0:1],source=images[layer];
   for(let y=0;y<reference.h;y++)for(let x=0;x<reference.w;x++){
    const i=(y*reference.w+x)*4,a=reference.data[i+3],want=code(a),got=decoded.data[i+3];
    if(code(got)===want||Math.abs(a-(KIT_RENDER.cardAlphaBias+want*KIT_RENDER.cardAlphaTint))>1)continue;
    let flat=true;
    for(let dy=-1;dy<=1&&flat;dy++)for(let dx=-1;dx<=1;dx++){
     const xx=Math.max(0,Math.min(reference.w-1,x+dx)),yy=Math.max(0,Math.min(reference.h-1,y+dy));
     if(Math.abs(reference.data[(yy*reference.w+xx)*4+3]-a)>1)flat=false;
    }
    if(!flat)continue;
    mismatches++;
    const error=a-got,x0=Math.floor(x*source.w/reference.w),x1=Math.ceil((x+1)*source.w/reference.w),y0=Math.floor(y*source.h/reference.h),y1=Math.ceil((y+1)*source.h/reference.h);
    for(let yy=y0;yy<y1;yy++)for(let xx=x0;xx<x1;xx++){
     const p=yy*source.w+xx;
     if(code(source.data[p*4+3])!==want)continue;
     corrections[layer][p]+=error;weights[layer][p]++;
    }
   }
  }
  if(mismatches<least){best=bytes;least=mismatches;}
  if(!mismatches)return bytes;
  for(let layer=0;layer<images.length;layer++)for(let p=0;p<bias[layer].length;p++)if(weights[layer][p])bias[layer][p]=Math.max(-64,Math.min(64,bias[layer][p]+corrections[layer][p]/weights[layer][p]));
 }
 return best;
}

/** UASTC/Zstd levels have independent payloads and no shared ETC1S codebook.
 * Encode each reference mip, then retain its level-zero payload in one standard KTX2.
 * This avoids asking Basis's mip filter to approximate X0e's Lanczos numeric reference. */
export async function encodeCardNumeric(images,rules){
 const count=Math.floor(Math.log2(Math.max(images[0].w,images[0].h)))+1,levels=[];
 const settings={...rules,encoder:{...rules.encoder,uastc:{...rules.encoder.uastc,level:4,rdo:false}}};
 let template;
 for(let level=0;level<count;level++){
  const w=Math.max(1,images[0].w>>level),h=Math.max(1,images[0].h>>level);
  const mip=level===0?images:await Promise.all(images.map(image=>resizeImage(image,w,h,true)));
  const bytes=Buffer.from(await encodeKtx2(mip,'nrao',settings,{array:true})),header=parseHeader(bytes);
  template??=bytes;
  const entry=header.levels[0];
  levels.push({data:bytes.subarray(entry.offset,entry.offset+entry.bytes),rawBytes:entry.rawBytes});
 }
 const source=new DataView(template.buffer,template.byteOffset,template.byteLength);
 if(source.getBigUint64(72,true)!==0n)throw Error('Card numeric levels require independent UASTC payloads');
 const dfd=template.subarray(source.getUint32(48,true),source.getUint32(48,true)+source.getUint32(52,true));
 const kvd=template.subarray(source.getUint32(56,true),source.getUint32(56,true)+source.getUint32(60,true));
 const dfdOffset=80+24*count,kvdOffset=align(dfdOffset+dfd.length,4);
 let offset=align(kvdOffset+kvd.length,8);
 for(const level of levels){level.offset=offset;offset=align(offset+level.data.length,8);}
 const output=Buffer.alloc(offset);
 template.copy(output,0,0,80);
 output.writeUInt32LE(count,40);
 output.writeUInt32LE(dfdOffset,48);
 output.writeUInt32LE(kvd.length?kvdOffset:0,56);
 dfd.copy(output,dfdOffset);
 kvd.copy(output,kvdOffset);
 for(const [i,level]of levels.entries()){
  output.writeBigUInt64LE(BigInt(level.offset),80+i*24);
  output.writeBigUInt64LE(BigInt(level.data.length),88+i*24);
  output.writeBigUInt64LE(BigInt(level.rawBytes),96+i*24);
  level.data.copy(output,level.offset);
 }
 return new Uint8Array(output);
}
