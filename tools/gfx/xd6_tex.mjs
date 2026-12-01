/** XD6/ per-source mask publication adapter. Outputs belong outside code Git.
 * Uses X0e's unmodified packer, verifier, rules and offline runtime decoder. */
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { encodeKtx2 } from './ktx2_pack.mjs';
import { verifyKtx2 } from './ktx2_verify.mjs';
import { readImage, resizeImage, writeImage, readRules } from './texproc.mjs';
import { CLOUD_CLASSES } from './xb4a_data.mjs';

const hash=bytes=>crypto.createHash('sha256').update(bytes).digest('hex');
const json=(object)=>JSON.stringify(object,(_key,v)=>v===Infinity?'Infinity':v,2)+'\n';
async function atomic(file,bytes){await fs.mkdir(path.dirname(file),{recursive:true});const temporary=file+'.tmp';await fs.writeFile(temporary,bytes);await fs.rename(temporary,file);}

// Only knobs already consumed by X0e's exported packer. Its input is RGBA8;
// there is no higher-bit-depth mask path. Quality 255 is already the maximum.
function encodingPlan(rules){
  const p=rules.encoder,base={effort:p.etc1s.maskCompression??p.etc1s.compression,quality:p.etc1s.quality,mipFilter:p.mipFilter,bitDepth:8};
  return [base,...[3,4,5].filter(e=>e>base.effort).map(effort=>({...base,effort})),...['box','tent','mitchell','kaiser','lanczos4'].filter(f=>f!==base.mipFilter).map(mipFilter=>({...base,effort:5,mipFilter})),{...base,effort:5,quality:240},
    ...[0,1].map(effort=>({...base,effort})),...['catmullrom','lanczos6','lanczos12','blackman','gaussian','bell','b-spline'].map(mipFilter=>({...base,effort:5,mipFilter}))];
}
async function encodeVariant(image,row,rules,out,variant){
  const attempts=[];let chosen,chosenBytes,best=-Infinity;
  for(const encoding of encodingPlan(rules)){
    const candidate=structuredClone(rules);candidate.encoder.etc1s.maskCompression=encoding.effort;candidate.encoder.etc1s.quality=encoding.quality;candidate.encoder.mipFilter=encoding.mipFilter;
    const started=performance.now(),bytes=await encodeKtx2([image],'mask',candidate,{tiling:row.tiling}),encodeSeconds=(performance.now()-started)/1000;
    // References, thresholds and decoder always come from the unchanged rules.
    const verification=await verifyKtx2(bytes,image,'mask',rules),attempt={encoding,encodeSeconds,bytes:bytes.length,sha256:hash(bytes),verification};attempts.push(attempt);
    const score=Math.min(...verification.metrics.map(m=>m.lumaPsnr));
    if(verification.pass||score>best){chosen=attempt;chosenBytes=bytes;best=score;}
    await atomic(path.join(out,`qc/xd6/${row.id}.${variant}.attempts.json`),json({attempts}));
    if(verification.pass)break;
  }
  return {...chosen,bytes:chosenBytes,attempts};
}

export function selectSources(index,design){
  const items=index.items??index,rows=[];
  for(const item of items){
    const id=item.id;if(!/^(?:cloud_(?:clear|cloudy|overcast|drizzle|showers|thunderstorm|fog|cold|humid)|puddle_mask_(?:road|paver|scatter)|fx_(?:splash_sheet|rainstreak_sheet|lightning_bolts|lightning_intracloud))$/.test(id))continue;
    const tiling=!id.startsWith('fx_'),source=tiling?item.tileFile:item.file;
    if(tiling&&source!==`img/${id}_tile.png`)throw Error(`XD6/${id}: tileFile must name its indexed _tile PNG`);
    if(source!==`img/${id}${tiling?'_tile':''}.png`)throw Error('Unsafe or unexpected indexed source: '+id);
    if(typeof item.visualCheck!=='string'||!/^Claude Design 2026-11-05: viewed; no legible text, no logos, no brand marks$/.test(item.visualCheck))throw Error(`XD6/${id}: missing passing Claude Design visualCheck`);
    let tileM=1;
    if(id.startsWith('cloud_')){const state=id.slice(6),className=CLOUD_CLASSES[state];tileM=design.cloudShadow.tileM[className];if(!Number.isFinite(tileM))throw Error('Missing XD6 cloud tile: '+state);}
    else if(tiling)tileM={road:12,paver:6,scatter:8}[id.slice(12)]; // XD6 §5.2.
    rows.push({id,uid:'XD6/'+id,source,tiling,tileM,provenance:{source:'ai:gpt-image-2.5-sunburst',ledgerTag:'bulk:'+id,visualTextCheck:{by:'Claude Design',at:'2026-11-05',result:'pass'}}});
  }
  if(new Set(rows.map(r=>r.id)).size!==rows.length)throw Error('Duplicate XD6 texture id');
  return rows;
}

async function encodeSource({row,img,out,fullSize,liteSize}){
  const rules=await readRules(),sourceFile=path.join(img,path.basename(row.source)),source=await readImage(sourceFile);
  if(source.w!==source.h||source.w<fullSize)throw Error('XD6 square source is smaller than FULL: '+row.id);
  // Numeric Rec.709 luminance. RGB FX on black become opaque grey mask data;
  // additive/alpha interpretation belongs to XB4d, never to the colour encoder.
  for(let i=0;i<source.data.length;i+=4){const y=Math.round(.2126*source.data[i]+.7152*source.data[i+1]+.0722*source.data[i+2]);source.data[i]=source.data[i+1]=source.data[i+2]=y;source.data[i+3]=255;}source.hasAlpha=false;
  const variants=[],payloads=[];
  for(const[variant,size,base]of[['full',fullSize,'assets'],['lite',liteSize,'assets_lite']]){
    const image=await resizeImage(source,size,size,true),relative=`${base}/gfx/tex/xd6/${row.id}.mask.ktx2`,reference=`processed/xd6/${row.id}.mask.${variant}.png`;
    await writeImage(image,path.join(out,reference));const encoded=await encodeVariant(image,row,rules,out,variant),bytes=encoded.bytes;
    const {verification,encoding,attempts,encodeSeconds}=encoded;
    await atomic(path.join(out,`qc/xd6/${row.id}.${variant}.json`),json(verification));
    const quarantine=`quarantine/xd6/${row.id}.${variant}.mask.ktx2`;
    await atomic(path.join(out,quarantine),bytes);payloads.push(bytes);variants.push({variant,path:relative,quarantine,bytes:bytes.length,sha256:hash(bytes),encodeSeconds,reference,verification,encoding,attempts});
  }
  const verified=variants.every(v=>v.verification.pass);
  if(verified){for(let i=0;i<variants.length;i++){await atomic(path.join(out,variants[i].path),payloads[i]);await fs.rm(path.join(out,variants[i].quarantine),{force:true});delete variants[i].quarantine;}}
  else for(const variant of variants)await fs.rm(path.join(out,variant.path),{force:true});
  const manifestRow={uid:row.uid,kind:'mask',tiling:row.tiling,tileM:row.tileM,lite:liteSize,alphaMeaning:'none',maps:{mask:{full:variants[0].path,lite:variants[1].path,w:fullSize,h:fullSize,levels:Math.floor(Math.log2(fullSize))+1,layers:1}},provenance:row.provenance};
  const result={id:row.id,source:row.source,sourceSha256:hash(await fs.readFile(sourceFile)),verified,row:manifestRow,variants};
  await atomic(path.join(out,`qc/xd6/${row.id}.encode.json`),json(result));return result;
}
function workerEncode(task){return new Promise((resolve,reject)=>{
  const worker=new Worker(new URL(import.meta.url),{workerData:{xb4a:true,task}});let settled=false;
  worker.once('message',message=>{settled=true;message.error?reject(Error(message.error)):resolve(message.result);});worker.once('error',reject);worker.once('exit',code=>{if(!settled)reject(Error('XD6 encoder worker exited '+code));});
});}
export async function convertTextures({design,img,out,only=[],jobs=2,fullSize=1024,liteSize=512}={}){
  if(!design||!img||!out)throw Error('Usage: --design XD6 --img XD6/img --out external-dir [--only ids] [--jobs 2]');
  if(!Number.isInteger(jobs)||jobs<1||jobs>2)throw Error('--jobs must be 1 or 2 (bounded encoder heaps)');
  for(const n of [fullSize,liteSize])if(!Number.isInteger(n)||n<4||(n&(n-1)))throw Error('Mask sizes must be powers of two');
  const[index,look,rulesBytes,encoderBytes]=await Promise.all([fs.readFile(path.join(design,'index.json'),'utf8'),fs.readFile(path.join(design,'data/xd6_look.json'),'utf8'),fs.readFile(new URL('./tex_rules.json',import.meta.url)),fs.readFile(new URL('../vendor/basis/basis_encoder.wasm',import.meta.url))]);
  let selected=selectSources(JSON.parse(index),JSON.parse(look));
  if(only.length){for(const id of only)if(!selected.some(r=>r.id===id||r.uid===id))throw Error('Unknown --only texture: '+id);selected=selected.filter(r=>only.includes(r.id)||only.includes(r.uid));}
  if(!selected.length)throw Error('No XD6 textures selected');
  const results=[],errors=[],header={version:1,rulesHash:hash(rulesBytes),encoder:{tag:'v1_50_0_2',sha256:hash(encoderBytes)}};
  const manifest=()=>{const finished=selected.map(r=>results.find(x=>x.id===r.id)).filter(Boolean),ordered=finished.filter(r=>r.verified);return {...header,files:ordered.flatMap(r=>r.variants.map(({path,bytes,sha256})=>({path,bytes,sha256}))),rows:ordered.map(r=>r.row),encodingChoices:finished.flatMap(r=>r.variants.map(v=>({id:r.id,variant:v.variant,verified:r.verified,path:v.quarantine??v.path,encoding:v.encoding,sha256:v.sha256})))};};
  // Serialize writes while workers encode independently. A finished verified row
  // is immediately useful to the probe even if the remaining run is interrupted.
  let writes=Promise.resolve(),next=0;
  const lanes=Array.from({length:Math.min(jobs,selected.length)},async()=>{
    while(next<selected.length){const row=selected[next++];try{
      const task={row,img:path.resolve(img),out:path.resolve(out),fullSize,liteSize},result=jobs===1?await encodeSource(task):await workerEncode(task);results.push(result);
      if(!result.verified)errors.push({id:row.id,code:'MASK_QUALITY',variants:result.variants.filter(v=>!v.verification.pass).map(v=>v.variant)});
      writes=writes.then(async()=>{await atomic(path.join(out,'xd6_rows.json'),json(manifest()));await atomic(path.join(out,'encode_results.json'),json({results:selected.map(r=>results.find(x=>x.id===r.id)).filter(Boolean),errors}));});await writes;
      console.info(JSON.stringify({id:row.id,verified:result.verified,variants:result.variants.map(v=>({variant:v.variant,bytes:v.bytes,encodeSeconds:v.encodeSeconds}))}));
    }catch(error){errors.push({id:row.id,error:error.message});}}
  });
  await Promise.all(lanes);await writes;const final=manifest();await atomic(path.join(out,'encode_results.json'),json({results:selected.map(r=>results.find(x=>x.id===r.id)).filter(Boolean),errors}));if(errors.length)throw Error('XD6 encode failed: '+JSON.stringify(errors));return {manifest:final,results};
}
if(!isMainThread&&workerData?.xb4a){try{parentPort.postMessage({result:await encodeSource(workerData.task)});}catch(error){parentPort.postMessage({error:error.stack??error.message});}}
else if(isMainThread&&process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const args=process.argv.slice(2),get=k=>args.includes(k)?args[args.indexOf(k)+1]:undefined,only=[];if(args.includes('--only')){for(let i=args.indexOf('--only')+1;i<args.length&&!args[i].startsWith('--');i++)only.push(...args[i].split(',').filter(Boolean));}
  await convertTextures({design:get('--design'),img:get('--img'),out:get('--out'),only,jobs:Number(get('--jobs')??2)});
}
