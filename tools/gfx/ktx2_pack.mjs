import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadEncoder } from './basis_node.mjs';
import { readImage, readRules } from './texproc.mjs';

export async function encodeKtx2(images,kind,rules,options={}) {
  if(!['albedo','albedoA','nrao','mask'].includes(kind)||!images.length)throw Error('Invalid map kind or empty layer set');
  const {w,h}=images[0];
  if(images.some(i=>i.w!==w||i.h!==h||i.data.length!==w*h*4))throw Error('Array layers must share size and RGBA layout');
  if(new Set(images.map(i=>kind==='albedo'&&i.hasAlpha?'albedoA':kind)).size>1)throw Error('Array layers must share alpha map kind');
  if(images.some(i=>i.kind&&i.kind!==kind))throw Error('Array layers must share map kind');
  if(images.length>1&&!options.array)throw Error('Multiple layers require --array');
  const module=await loadEncoder(),encoder=new module.BasisEncoder(),params=rules.encoder,uastc=kind==='nrao',srgb=kind==='albedo'||kind==='albedoA';
  try {
    encoder.setCreateKTX2File(true);encoder.setKTX2UASTCSupercompression(uastc);encoder.setKTX2SRGBTransferFunc(srgb);
    encoder.setUASTC(uastc);encoder.setPerceptual(srgb);encoder.setMipGen(true);encoder.setMipSRGB(srgb);
    encoder.setMipFilter(params.mipFilter);encoder.setMipWrapping(options.tiling===true);encoder.setMipSmallestDimension(params.smallestDimension);
    encoder.setYFlip(false);encoder.setComputeStats(false);encoder.setSwizzle(0,1,2,3);
    encoder.setCheckForAlpha(srgb);encoder.setForceAlpha(uastc||kind==='albedoA'||images.some(i=>i.hasAlpha));
    if(options.array)encoder.setTexType(1); // basis_texture_type::cBASISTexType2DArray
    if(uastc) {
      encoder.setPackUASTCFlags(params.uastc.level);encoder.setRDOUASTC(params.uastc.rdo);encoder.setRDOUASTCQualityScalar(params.uastc.lambda);encoder.setRDOUASTCDictSize(params.uastc.dictSize);
    } else {
      encoder.setQualityLevel(params.etc1s.quality);encoder.setCompressionLevel(images.some(i=>i.hasAlpha)||kind==='albedoA'?(params.etc1s.alphaCompression??params.etc1s.compression):kind==='mask'?(params.etc1s.maskCompression??params.etc1s.compression):params.etc1s.compression);
      encoder.setMaxEndpointClusters(params.etc1s.maxEndpointClusters);encoder.setMaxSelectorClusters(params.etc1s.maxSelectorClusters);
      encoder.setNoSelectorRDO(!params.etc1s.selectorRdo);encoder.setNoEndpointRDO(!params.etc1s.endpointRdo);
    }
    images.forEach((image,i)=>encoder.setSliceSourceImage(i,image.data,w,h,false));
    const output=new Uint8Array(w*h*images.length*8+1048576),length=encoder.encode(output);
    if(!length)throw Error('Basis encode failed');
    const bytes=output.slice(0,length);
    // The encoder has no premultiplied-alpha setter. Annotate the standard DFD flag.
    if(options.premultipliedAlpha){const dfd=new DataView(bytes.buffer).getUint32(48,true);bytes[dfd+15]|=1;}

    if(uastc&&new DataView(bytes.buffer).getUint32(44,true)!==2)throw Error('STATUS: NO-GO: bộ mã hoá basis không có Zstd');
    return bytes;
  } finally {encoder.delete();}
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)) {
  const args=process.argv.slice(2),get=k=>args.includes(k)?args[args.indexOf(k)+1]:undefined,kind=get('--kind')||'albedo',rules=await readRules();let inputs=[];
  if(args.includes('--array')){
    const pos=args.indexOf('--array'),ids=[];for(let i=pos+1;i<args.length&&!args[i].startsWith('--');i++)ids.push(args[i]);
    if(!ids.length)throw Error('--array needs ids');const catalog=JSON.parse(await fs.readFile(get('--catalog'),'utf8'));
    inputs=ids.map(id=>{const row=(catalog.rows??catalog).find(r=>r.uid===id||r.id===id);if(!row)throw Error(`Unknown array id ${id}`);return path.join(get('--processed-root'),row.pkg,row.id+'.'+kind+'.png');});
  }else {for(let i=0;i<args.length;i++)if(args[i]==='--in')inputs.push(args[++i]);}
  if(!inputs.length||!get('--out'))throw Error('Usage: --in image.png --kind albedo|nrao|mask --out file.ktx2, or --array ids --catalog rows.json --processed-root dir');
  const images=await Promise.all(inputs.map(async p=>{const img=await readImage(p);img.hasAlpha=img.data.some((v,i)=>i%4===3&&v!==255);return img;}));
  const bytes=await encodeKtx2(images,kind,rules,{array:args.includes('--array'),premultipliedAlpha:args.includes('--premultiplied')});await fs.mkdir(path.dirname(get('--out')),{recursive:true});await fs.writeFile(get('--out'),bytes);console.log(JSON.stringify({path:get('--out'),bytes:bytes.length,layers:images.length}));
}
