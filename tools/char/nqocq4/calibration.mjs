#!/usr/bin/env node
import fs from 'node:fs/promises';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {measureCloth,measureHair} from './detectors.mjs';
import {freezeThreshold} from '../nqocq3/texture.mjs';
import {measurePlateBackground} from '../nqocq2/metrics.mjs';
import {decodeBound,decodeLabels,cropRaster,rectMask,summarize} from './native.mjs';
import {dilate,verifyProtectedMips} from './protected.mjs';
import {readGlb,imageBytes} from '../../lib/glb_io.mjs';
import {getSharp} from '../../npc4_lite_rebuild.mjs';
import {prepareBar} from '../nqtag/nqtagbar.mjs';
import {protectedSurfaceWitness,skinInvariant} from '../nqocq2/build.mjs';
import {encodeAccessor} from '../../npc4_lite_geom.mjs';
import {imageRoles,git,ROOT,BASE,R1,P2,PATHS,json,save,sha256,jsonBytes,need,parse} from './common.mjs';
export {assertCalibration} from './gates.mjs';
import {assertBaselineCapture} from './gates.mjs';

const annotationFile=new URL('../../../tests/nqo/fixtures/nqocq4_annotations.json',import.meta.url);
const count=a=>a.reduce((s,v)=>s+Number(!!v),0);
const inside=(i,rect,width)=>{const[x,y,w,h]=rect;return i%width>=x&&i%width<x+w&&Math.floor(i/width)>=y&&Math.floor(i/width)<y+h;};
const distance=(x,y,a,b)=>{const dx=b[0]-a[0],dy=b[1]-a[1],t=Math.max(0,Math.min(1,((x-a[0])*dx+(y-a[1])*dy)/(dx*dx+dy*dy)));return Math.hypot(x-a[0]-t*dx,y-a[1]-t*dy);};

export function authoredMask(labels,width,height,annotations,row){
  const boundary=Uint8Array.from(labels.authored);
  for(let y=1;y<height-1;y++)for(let x=1;x<width-1;x++){const i=y*width+x;if(labels.region[i]&&[i-1,i+1,i-width,i+width].some(j=>labels.region[j]&&labels.region[j]!==labels.region[i]))boundary[i]=1;}
  const out=dilate(boundary,width,height,annotations.authoredBoundaryRadiusNativePx);
  for(const f of annotations.features.filter(f=>f.id===row.id&&f.crop===row.crop)){
    for(let p=1;p<f.polyline.length;p++){const a=f.polyline[p-1],b=f.polyline[p],r=f.radiusPx;
      for(let y=Math.max(0,Math.floor(Math.min(a[1],b[1])-r));y<=Math.min(height-1,Math.ceil(Math.max(a[1],b[1])+r));y++)for(let x=Math.max(0,Math.floor(Math.min(a[0],b[0])-r));x<=Math.min(width-1,Math.ceil(Math.max(a[0],b[0])+r));x++)if(distance(x+.5,y+.5,a,b)<=r)out[y*width+x]=1;
    }
  }return out;
}

export async function nativeInput(directory,index,annotations,{id,tier,crop,mode='shaded',plateName='light',repeat=0,rect,kind=crop==='hair'?'hair':'cloth'}){
  const find=m=>index.details.find(r=>r.id===id&&r.tierName===tier&&r.crop===crop&&r.mode===m&&r.repeat===repeat&&(kind!=='hair'||r.plateName===plateName));
  const row=find(mode),image=await decodeBound(directory,row),maskRow=find('mask'),labels=decodeLabels((await decodeBound(directory,maskRow)).rgba);
  if(kind==='cloth'){
    const bit={torso:1,sleeves:2,back:4,legs:8}[crop],authored=authoredMask(labels,image.width,image.height,annotations,row);
    let mask=Uint8Array.from(labels.region,(v,i)=>Number(v>0&&(labels.roi[i]&bit)));
    const initialPixels=count(mask);let combined=false;
    // Do not drop a small sleeve crop. Merge its adjacent source-labelled
    // cloth patches, in the same native view, before enforcing A >= 1000.
    if(initialPixels<1000){const regions=new Set(Array.from(labels.region).filter((v,i)=>mask[i]&&v));mask=Uint8Array.from(labels.region,v=>Number(regions.has(v)));combined=true;}
    const input=cropRaster({...image,labels:labels.region,authored},mask);
    return{row,maskRow,input,initialPixels,combined,scoringRect:rect??null};
  }
  const hidden=await decodeBound(directory,find('hair-hidden')),exclude=Uint8Array.from(labels.region,(v,i)=>Number(v||labels.skin[i]));
  const input=cropRaster({...image,hair:labels.hair,hidden:hidden.rgba,exclude},labels.hair,{padding:10});
  return{row,maskRow,input,scoringRect:rect??null};
}

export function score(result,input,rect){
  if(!rect)return{area:result.eligiblePixels,pixels:result.faultPixels,fraction:result.faultFraction,longRidges:result.longSegments?.length??0,components:result.largeComponents?.length??0};
  const [ox,oy]=input.sourceRect;
  let area=0,pixels=0;const mask=result.faultMask??result.mask;
  for(let i=0;i<input.width*input.height;i++){
    const native=(Math.floor(i/input.width)+oy)*1280+i%input.width+ox;if(!inside(native,rect,1280))continue;
    if(result.eligibleMask?.[i]||(input.hair?.[i]&&!input.exclude?.[i]))area++;if(mask[i])pixels++;
  }
  need(area>=(input.hair?100:1000),'healthy/defect '+(input.hair?'hair':'cloth')+' control has insufficient eligible pixels');
  const inRect=first=>inside((Math.floor(first/input.width)+oy)*1280+first%input.width+ox,rect,1280);
  const longRidges=result.longSegments?.filter(c=>{const[x,y,w,h]=c.sourceRect;return inside((y+oy)*1280+x+ox,rect,1280)||inside((h-1+oy)*1280+w-1+ox,rect,1280);}).length??0;
  return{area,pixels,fraction:pixels/area,longRidges,components:result.largeComponents?.filter(c=>inRect(c.first)).length??0};
}

export function selectCutoffs(trials){
  // The first admissible BASE-only trial is the smallest permitted cutoff.
  // A diagnostic maximum is never silently promoted when no trial passes.
  const group=s=>[s.mode??'shaded',s.plateName??'none'].join('/');
  const selected=trials.find(r=>r.healthy.length>0&&r.defects.length>0&&r.healthy.every(s=>s.area>=(r.kind==='cloth'?1000:100)&&Number.isFinite(s.fraction)&&s.fraction<=.005&&s.longRidges===0&&(r.kind!=='hair'||s.components===0))&&
    r.defects.every(s=>{const controls=r.healthy.filter(h=>group(h)===group(s));return controls.length>0&&s.fraction>Math.max(1/s.area,...controls.map(h=>h.fraction));}));
  return selected??null;
}

export async function calibrate(out){
  need(!await fs.stat(path.join(out,'calibration.json')).catch(()=>null),'calibration already frozen; use a fresh output');
  need(!await fs.stat(path.join(out,'run1')).catch(()=>null)&&!await fs.stat(path.join(out,'run2')).catch(()=>null),'calibration must precede every repair');
  const inputs=await json(path.join(out,'inputs.json')),directory=path.join(out,'baseline-preview'),index=await json(path.join(directory,'index.json'));
  const annotationsBytes=await fs.readFile(annotationFile),annotations=JSON.parse(annotationsBytes),failures=[],rows=[],plates=[],selections=[],controlRows=[],negativeControls=[];
  const tools=[];for(const dir of ['tools/char/nqocq4'])for(const name of (await fs.readdir(path.join(ROOT,dir))).sort())if(/\.(mjs|html)$/.test(name))tools.push({path:dir+'/'+name,sha256:sha256(await fs.readFile(path.join(ROOT,dir,name)))});
  for(const file of ['tools/char/nqocq3/build.mjs','tools/char/nqocq3/audit.mjs','tools/char/nqocq3/texture.mjs','tools/char/nqocq3/geometry.mjs','tools/char/nqocq3/preview.html','tools/char/nqocq2/metrics.mjs','tools/char/nqocq2/build.mjs','tools/char/nqo/runtime_motion.mjs','tools/npc4_lite_geom.mjs','js/n1_character.js'])tools.push({path:file,sha256:sha256(await fs.readFile(path.join(ROOT,file)))});
  assertBaselineCapture(index,inputs);
  need(index.inputsSha256===sha256(await fs.readFile(path.join(out,'inputs.json'))),'capture inputs binding');
  need(index.cleanup?.browserClosed&&index.cleanup?.gpuLeaseReleased&&index.cleanup?.serverClosed,'BASE browser/lease cleanup');
  need(JSON.stringify(index.files.map(r=>r.path))===JSON.stringify(PATHS)&&index.files.every(r=>inputs.files.some(f=>f.path===r.path&&f.sha256===r.sha256)),'16 preimage hashes');
  need(new Set(annotations.rows.map(a=>a.name)).size===annotations.rows.length,'duplicate BASE annotation');
  for(const a of annotations.rows){const r=index.details.find(r=>r.file===a.sourceFile);need(r&&r.id===a.id&&r.tierName===a.tier&&r.crop===a.crop&&r.mode==='shaded'&&r.repeat===0&&r.pngSha256===a.sourcePngSha256&&r.sha256===a.sourceGlbSha256,'BASE annotation binding '+a.name);}
  const repeatRows=[];
  for(const row of index.details.filter(r=>r.repeat===0)){
    const matches=index.details.filter(r=>r.id===row.id&&r.tierName===row.tierName&&r.type===row.type&&r.crop===row.crop&&r.mode===row.mode&&r.plateName===row.plateName);
    need(matches.length===3,'missing/extra BASE repeat');
    for(const r of matches)await decodeBound(directory,r);
    repeatRows.push({id:row.id,tier:row.tierName,type:row.type,crop:row.crop,mode:row.mode,plateName:row.plateName,count:3,uniquePngHashes:new Set(matches.map(r=>r.pngSha256)).size});
  }
  for(const row of index.details.filter(r=>r.type==='hair'&&r.mode!=='mask')){const image=await decodeBound(directory,row);plates.push({file:row.file,pngSha256:row.pngSha256,...measurePlateBackground(image,row.plateName==='light'?[232,238,245]:[32,36,42])});}
  if(plates.length!==192||plates.some(r=>!r.pass))failures.push('Q2 native plate RGB/population');

  const cache=new Map(),nativeCache=new Map();
  async function controlInput(a,repeat){
    const key=[a.name,a.id,a.tier,a.crop,a.mode,a.plateName,repeat].join('/');
    if(!nativeCache.has(key))nativeCache.set(key,await nativeInput(directory,index,annotations,{...a,repeat}));
    return nativeCache.get(key);
  }
  async function evaluate(a,cutoff,repeat=0){
    const key=[a.name,a.id,a.tier,a.crop,a.rect?.join(),a.kind,JSON.stringify(cutoff),repeat].join('/');
    if(cache.has(key))return cache.get(key);
    try{const native=await controlInput(a,repeat),result=a.kind==='cloth'?measureCloth({...native.input,cutoff:cutoff.cloth}):measureHair({...native.input,exterior:cutoff.exterior,interior:cutoff.interior});
      const s=score(result,native.input,a.rect),value={...s,mode:native.row.mode,plateName:native.row.plateName??'none',pass:result.pass,file:native.row.file,pngSha256:native.row.pngSha256,sourceRect:native.input.sourceRect,cutoffs:cutoff,legacy:summarize(result)};cache.set(key,value);return value;
    }catch(e){return{area:0,pixels:null,fraction:null,longRidges:null,error:e.message,cutoffs:cutoff};}
  }
  for(const kind of ['cloth','hair'])for(const tier of ['full','lite']){
    const aa=annotations.rows.filter(a=>a.kind===kind&&a.tier===tier).flatMap(a=>kind==='hair'?['light','dark'].map(plateName=>({...a,name:a.name+'/'+plateName,plateName})):['albedo','shaded'].map(mode=>({...a,name:a.name+'/'+mode,mode}))),healthy=aa.filter(a=>a.label==='healthy'),defects=aa.filter(a=>a.label==='defect'),trials=[];
    const cutoffs=kind==='cloth'?Array.from({length:17},(_,i)=>({cloth:8+i*.25})):Array.from({length:13},(_,e)=>Array.from({length:13},(_,i)=>({exterior:3+e*.25,interior:12+i*.5}))).flat();
    let selected=null;
    for(const cutoff of cutoffs){
      const h=[],d=[];for(const a of healthy)h.push(await evaluate(a,cutoff));for(const a of defects)d.push(await evaluate(a,cutoff));
      const trial={kind,tier,cutoffs:cutoff,healthy:h,defects:d};trials.push(trial);
      if(selectCutoffs([trial])){selected=trial;break;}
    }
    const diagnostic=selected??trials.at(-1),all=[];
    for(const a of aa){const repeats=[];for(let r=0;r<3;r++)repeats.push(await evaluate(a,diagnostic.cutoffs,r));all.push({...a,repeats});controlRows.push({...a,repeats});}
    selections.push({kind,tier,selected:Boolean(selected),cutoffs:selected?.cutoffs??null,diagnosticCutoffs:diagnostic.cutoffs,trials,repeats:3});
    await save(path.join(out,'calibration-progress.json'),{selections,controls:controlRows,rows,failures,publicationAuthorized:false});
    if(!selected)failures.push(kind+'/'+tier+': no permitted cutoff accepts all healthy controls and rejects all defect controls');
    console.log('NQOCQ4_CALIBRATION '+kind+' '+tier+' selected='+Boolean(selected)+' cutoffs='+JSON.stringify(diagnostic.cutoffs)+' trials='+trials.length);
    for(const asset of inputs.files.filter(r=>r.tier===tier))for(const crop of kind==='cloth'?['torso','sleeves','back','legs']:['hair'])for(const mode of kind==='cloth'?['albedo','shaded']:['shaded'])for(const plateName of kind==='cloth'?['none']:['light','dark']){
      const repeats=[];let native;
      try{
        for(let r=0;r<3;r++){native=await nativeInput(directory,index,annotations,{id:asset.id,tier,crop,mode,plateName,kind,repeat:r});const result=kind==='cloth'?measureCloth({...native.input,cutoff:diagnostic.cutoffs.cloth}):measureHair({...native.input,exterior:diagnostic.cutoffs.exterior,interior:diagnostic.cutoffs.interior});repeats.push({...score(result,native.input),file:native.row.file,pngSha256:native.row.pngSha256,legacy:summarize(result)});}
        const sameCapture=a=>(a.mode??'shaded')===mode&&(kind==='cloth'||a.plateName===plateName);
        const hs=all.filter(a=>a.label==='healthy'&&sameCapture(a)).map(a=>a.repeats.map(r=>r.fraction)),ds=all.filter(a=>a.label==='defect'&&sameCapture(a)).map(a=>a.repeats.map(r=>r.fraction));
        const threshold=freezeThreshold({area:repeats[0].area,healthy:hs,defects:ds,minimum:kind==='cloth'?1000:100});
        const row={path:asset.path,id:asset.id,tier,kind,crop,mode,plateName,cutoffs:diagnostic.cutoffs,cutoffSelected:Boolean(selected),sourceRect:native.input.sourceRect,maskFile:native.maskRow.file,maskPngSha256:native.maskRow.pngSha256,initialPixels:native.initialPixels,combinedAdjacentCloth:native.combined??false,threshold,repeats,affected:repeats.some(r=>r.fraction>threshold.threshold),pass:Boolean(selected)&&threshold.pass};rows.push(row);
        if(!row.pass)failures.push('calibration '+[asset.id,tier,crop,mode,plateName].join('/'));
      }catch(e){rows.push({path:asset.path,id:asset.id,tier,kind,crop,mode,plateName,cutoffSelected:Boolean(selected),repeats,pass:false,error:e.message});failures.push('calibration '+[asset.id,tier,crop,mode,plateName].join('/')+': '+e.message);}
    }
  }

  // Inject into actual healthy native originals, with locations chosen from
  // BASE support before any injected colour is examined. Witness clearance is
  // mandatory even when a tiny component lies below the fraction threshold.
  for(const tier of ['full','lite']){
    const a=annotations.rows.find(a=>a.kind==='cloth'&&a.label==='healthy'&&a.id==='P6'&&a.tier===tier),selection=selections.find(s=>s.kind==='cloth'&&s.tier===tier),native=await nativeInput(directory,index,annotations,a),base=measureCloth({...native.input,cutoff:selection.diagnosticCutoffs.cloth});
    let origin=-1;
    for(let i=0;i<native.input.mask.length&&origin<0;i++)if(native.input.mask[i]&&!native.input.authored[i]){const x=i%native.input.width,y=Math.floor(i/native.input.width),[ox,oy]=native.input.sourceRect;if(x<10||y<10||x+10>=native.input.width||y+10>=native.input.height||!inside((y+oy)*1280+x+ox,a.rect,1280))continue;let valid=true;for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=6;dx++){const j=i+dy*native.input.width+dx;if(!native.input.mask[j]||native.input.authored[j]||native.input.labels[j]!==native.input.labels[i])valid=false;}if(valid)origin=i;}
    need(origin>=0,'no BASE-supported injection location');
    for(const [kind,length]of [['ridge',6],['speckle',3]]){
      const rgba=Buffer.from(native.input.rgba),ids=Array.from({length},(_,k)=>origin+k);for(const i of ids)rgba.set([0,0,0],i*4);
      const result=measureCloth({...native.input,rgba,cutoff:selection.diagnosticCutoffs.cloth}),hits=ids.filter(i=>result.faultMask[i]).length,detected=hits===length&&(kind!=='ridge'||result.longSegments.length>base.longSegments.length);
      negativeControls.push({kind,tier,baseFile:native.row.file,basePngSha256:native.row.pngSha256,sourceRect:native.input.sourceRect,localPixels:ids,sourceRgb:ids.map(i=>Array.from(native.input.rgba.subarray(i*4,i*4+3))),injectedRgb:[0,0,0],hits,detected,witnesses:hits,gatePass:!detected});
    }
    const hairA=annotations.rows.find(a=>a.kind==='hair'&&a.label==='healthy'&&a.id==='P8'&&a.tier===tier),hs=selections.find(s=>s.kind==='hair'&&s.tier===tier),hn=await nativeInput(directory,index,annotations,hairA),rgba=Buffer.from(hn.input.rgba);let first=-1;
    for(let i=0;i<hn.input.hair.length-1;i++)if(hn.input.hair[i]&&hn.input.hair[i+1]&&!hn.input.exclude[i]&&!hn.input.exclude[i+1]){const [ox,oy]=hn.input.sourceRect,ni=(Math.floor(i/hn.input.width)+oy)*1280+i%hn.input.width+ox;if(inside(ni,hairA.rect,1280)){first=i;break;}}
    need(first>=0,'hair negative BASE support');for(const i of [first,first+1])rgba.set([255,0,255],i*4);
    const hm=measureHair({...hn.input,rgba,exterior:hs.diagnosticCutoffs.exterior,interior:hs.diagnosticCutoffs.interior}),hits=[first,first+1].filter(i=>hm.mask[i]).length;
    negativeControls.push({kind:'hair-fleck',tier,baseFile:hn.row.file,basePngSha256:hn.row.pngSha256,localPixels:[first,first+1],hits,detected:hits===2,witnesses:hits,gatePass:hits!==2});
    let exterior=-1;
    for(let i=hn.input.width;i<hn.input.hair.length-hn.input.width-1&&exterior<0;i++)if(i%hn.input.width<hn.input.width-1&&!hn.input.hair[i]&&!hn.input.hair[i+1]&&!hn.input.exclude[i]&&!hn.input.exclude[i+1]&&hn.input.hair[i+hn.input.width]&&hn.input.hair[i+1+hn.input.width]&&[i,i+1].every(j=>[0,1,2].every(k=>hn.input.rgba[j*4+k]===hn.input.hidden[j*4+k])))exterior=i;
    need(exterior>=0,'hair exterior negative BASE background support');
    const outside=Buffer.from(hn.input.rgba);for(const i of [exterior,exterior+1])outside.set([255,0,255],i*4);
    const em=measureHair({...hn.input,rgba:outside,exterior:hs.diagnosticCutoffs.exterior,interior:hs.diagnosticCutoffs.interior}),exteriorHits=[exterior,exterior+1].filter(i=>em.mask[i]).length;
    negativeControls.push({kind:'hair-exterior-fleck',tier,baseFile:hn.row.file,basePngSha256:hn.row.pngSha256,localPixels:[exterior,exterior+1],hits:exteriorHits,detected:exteriorHits===2,witnesses:exteriorHits,gatePass:exteriorHits!==2});
  }
  const pr=await json(path.join(out,'protected_regions.json')),p2=inputs.files.find(r=>r.id==='P2'&&r.tier==='lite'),p2glb=readGlb(await fs.readFile(path.join(out,'preimages',p2.path))),{data,info}=await getSharp()(imageBytes(p2glb,imageRoles(p2glb).base)).ensureAlpha().raw().toBuffer({resolveWithObject:true}),protectedRow=pr.rows.find(r=>r.path===p2.path),protectedMask=await fs.readFile(path.join(out,protectedRow.file));
  const bar=await prepareBar(git(['show',R1+':'+p2.path]));
  for(const kind of ['deleted-badge','boxed-badge']){
    const changed=Buffer.from(data),ids=[];
    for(let i=0;i<bar.support.length;i++)if(kind==='deleted-badge'?bar.support[i]:bar.repair[i]&&!bar.support[i]){changed.set(kind==='deleted-badge'?[220,220,220]:bar.navy,i*4);ids.push(i);}
    need(ids.length>0,'badge negative support');const badge=verifyProtectedMips(data,changed,protectedMask,info.width,info.height);
    negativeControls.push({kind,tier:'lite',path:p2.path,sourceSha256:p2.sha256,mutatedPixels:ids.length,detected:!badge.pass,gatePass:badge.pass,mipProof:badge});
  }
  const geometry=await json(path.join(out,'baseline_geometry.json')),donor=geometry.donors.find(r=>r.id==='P2'),body=await json(path.join(out,donor.file));let finger=-1;
  for(let i=0;i<body.positions.length/3;i++){let hand=0;for(let k=0;k<4;k++)if(/Hand/.test(body.names[body.joints[i*4+k]]))hand+=body.weights[i*4+k];if(hand>.75){finger=i;break;}}
  need(finger>=0,'finger BASE donor');const original=body.positions.slice(finger*3,finger*3+3),displaced=[original[0]+.01,...original.slice(1)],delta=Math.hypot(...original.map((v,k)=>v-displaced[k]));
  const fullDonor=readGlb(await fs.readFile(path.join(out,'preimages',donor.sourcePath))),mutated={json:structuredClone(fullDonor.json),bin:Buffer.from(fullDonor.bin)},positions=body.positions.slice();positions.splice(finger*3,3,...displaced);
  const encoded=encodeAccessor(positions,'VEC3',5126),offset=Math.ceil(mutated.bin.length/4)*4,view=mutated.json.bufferViews.length;
  mutated.bin=Buffer.concat([mutated.bin,Buffer.alloc(offset-mutated.bin.length),encoded.bytes]);
  mutated.json.bufferViews.push({buffer:0,byteOffset:offset,byteLength:encoded.bytes.length});
  mutated.json.meshes[0].primitives[0].attributes.POSITION=mutated.json.accessors.length;
  mutated.json.accessors.push({...encoded.accessor,bufferView:view});mutated.json.buffers[0].byteLength=mutated.bin.length;
  const healthySurface=protectedSurfaceWitness(fullDonor,fullDonor),healthyWeights=skinInvariant(fullDonor,fullDonor),injectedSurface=protectedSurfaceWitness(fullDonor,mutated),injectedWeights=skinInvariant(fullDonor,mutated);
  need(healthySurface.pass&&healthyWeights.pass,'healthy full finger donor does not pass the actual geometry gates');
  const fingerDetected=!injectedSurface.pass&&!injectedWeights.pass;
  negativeControls.push({kind:'displaced-finger',tier:'full',path:donor.sourcePath,sourceSha256:donor.sourceSha256,vertex:finger,original,displaced,deltaM:delta,toleranceM:1e-4,healthySurface,healthyWeights,injectedSurface,injectedWeights,detected:fingerDetected,gatePass:injectedSurface.pass&&injectedWeights.pass});
  if(negativeControls.some(r=>!r.detected||r.gatePass))failures.push('injected negative not rejected');
  need(sha256(await fs.readFile(annotationFile))===sha256(annotationsBytes),'annotations changed during calibration');
  for(const tool of tools)need(sha256(await fs.readFile(path.join(ROOT,tool.path)))===tool.sha256,'tool changed during calibration '+tool.path);
  const inputPass=!inputs.missingInputs.length;if(!inputPass)failures.push('required original source crops unavailable: '+inputs.missingInputs.length);
  const detectorPass=selections.every(s=>s.selected)&&rows.length===160&&rows.every(r=>r.pass)&&negativeControls.every(r=>r.detected&&!r.gatePass)&&plates.length===192&&plates.every(r=>r.pass);
  const result={schema:'hp.nqocq4-calibration/1',BASE,R1,P2,inputsSha256:sha256(await fs.readFile(path.join(out,'inputs.json'))),previewSha256:sha256(await fs.readFile(path.join(directory,'index.json'))),geometrySha256:sha256(await fs.readFile(path.join(out,'baseline_geometry.json'))),protectedRegionsSha256:sha256(await fs.readFile(path.join(out,'protected_regions.json'))),annotationsSha256:sha256(await fs.readFile(annotationFile)),tools,renderer:index.renderer,capturedBeforeRepairs:true,candidateCreated:false,repeatRows,plates,selections,controls:controlRows,rows,negativeControls,detectorPass,inputPass,missingInputs:inputs.missingInputs,repairAuthorizedByCalibration:detectorPass&&inputPass,pass:detectorPass&&inputPass,failures};
  await save(path.join(out,'calibration.json'),result);await fs.writeFile(path.join(out,'calibration.json.sha256'),sha256(jsonBytes(result))+'  calibration.json\n');await fs.chmod(path.join(out,'calibration.json'),0o444);
  console.log('NQOCQ4_CALIBRATION_FROZEN sha256='+sha256(jsonBytes(result))+' rows='+rows.length+' controls='+controlRows.length+' negatives='+negativeControls.length+' detectorPass='+detectorPass+' inputPass='+inputPass);return result;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){try{const p=parse(process.argv.slice(2));need(p.out,'--out');const result=await calibrate(path.resolve(p.out));if(!result.pass)process.exitCode=1;}catch(e){console.error(e.stack);process.exitCode=1;}}
