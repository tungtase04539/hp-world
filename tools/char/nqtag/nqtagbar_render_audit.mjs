import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {getSharp} from '../../npc4_lite_rebuild.mjs';
import {sha256} from './nqtagplain.mjs';
const W=1280,H=720,N=W*H;
const luma=(d,i)=>.2126*d[i*4]+.7152*d[i*4+1]+.0722*d[i*4+2];
const srgbToLinear=Float64Array.from({length:256},(_,v)=>{const s=v/255;return s<=.04045?s/12.92:((s+.055)/1.055)**2.4;});
const luminance=(d,i)=>.2126*srgbToLinear[d[i*4]]+.7152*srgbToLinear[d[i*4+1]]+.0722*srgbToLinear[d[i*4+2]];
function dilate(mask,radius){
  const out=new Uint8Array(N),offset=[];
  for(let dy=-radius;dy<=radius;dy++)for(let dx=-radius;dx<=radius;dx++)if(dx*dx+dy*dy<=radius*radius)offset.push([dx,dy]);
  for(let i=0;i<N;i++)if(mask[i]){const x=i%W,y=Math.floor(i/W);for(const[dx,dy]of offset)if(x+dx>=0&&x+dx<W&&y+dy>=0&&y+dy<H)out[i+dy*W+dx]=1;}
  return out;
}
function components(mask){
  const seen=new Uint8Array(N),rows=[];
  for(let i=0;i<N;i++)if(mask[i]&&!seen[i]){
    const q=[i];seen[i]=1;let x0=W,y0=H,x1=-1,y1=-1,sx=0,sy=0;
    for(let h=0;h<q.length;h++){const j=q[h],x=j%W,y=Math.floor(j/W);sx+=x+.5;sy+=y+.5;x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);
      for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++)if(x+dx>=0&&x+dx<W&&y+dy>=0&&y+dy<H){const k=j+dy*W+dx;if(mask[k]&&!seen[k]){seen[k]=1;q.push(k);}}
    }rows.push({pixels:q.length,bounds:[x0,y0,x1,y1],centroid:[sx/q.length,sy/q.length]});
  }return rows.sort((a,b)=>b.pixels-a.pixels);
}
export async function auditRenders({game,out}){
  const sharp=getSharp(),index=JSON.parse(await fs.readFile(path.join(game,'index.json'),'utf8')),rows=[];
  assert.equal(index.failures.length,0);await fs.mkdir(out,{recursive:true});
  for(const tier of [3,1]){
    const row=index.shots.find(r=>r.tier===tier&&r.phase==='candidate'&&r.camera.distanceM===1&&r.camera.angle===0);
    const png=await fs.readFile(path.join(game,row.file));assert.equal(sha256(png),row.sha256);
    const raw=await sharp(png).ensureAlpha().raw().toBuffer();
    const mask=async key=>{const d=await sharp(path.join(game,row.maskFile.replace('_mask.png','_'+key+'_mask.png'))).ensureAlpha().raw().toBuffer();return Uint8Array.from({length:N},(_,i)=>Number(Math.min(d[i*4],d[i*4+1],d[i*4+2])>200));};
    const old=await mask('old'),ghost=await mask('ghost'),blouse=await mask('blouse'),collar=dilate(await mask('collar'),2),core=await mask('core');
    const oldComponents=components(old);assert(oldComponents.length>0);const ob=oldComponents[0].bounds,chest=dilate(old,20),navy=new Uint8Array(N);
    for(let i=0;i<N;i++)if(chest[i]&&!collar[i]){const[r,g,b]=raw.subarray(i*4,i*4+3);
      // Hue ratios survive the different real T1 Lambert illumination. Its
      // navy core is [35,35,46], so an absolute B-R>15 loses that whole core.
      if(r<110&&g<120&&b<150&&b>r*1.15&&b>g*1.12)navy[i]=1;
    }
    const blobs=components(navy);
    await fs.writeFile(path.join(out,'T'+tier+'_navy_components.json'),JSON.stringify(blobs,null,2)+'\n');
    const diagnostic=Buffer.alloc(N*4);for(let i=0;i<N;i++)diagnostic.set(navy[i]?[255,255,255,255]:[0,0,0,255],i*4);
    await sharp(diagnostic,{raw:{width:W,height:H,channels:4}}).png().toFile(path.join(out,'T'+tier+'_navy_mask.png'));
    assert.equal(blobs.length,1,'actual shaded chest must contain exactly one navy blob');
    const bar=blobs[0],[x0,y0,x1,y1]=bar.bounds;
    const shoulderPx=Math.abs(row.anatomyImage.LeftArm[0]-row.anatomyImage.RightArm[0]);
    const shoulderCm=100*Math.hypot(...row.anatomyWorld.LeftArm.map((v,k)=>v-row.anatomyWorld.RightArm[k]));
    const cmPerPx=shoulderCm/shoulderPx;
    const measurement={widthCm:(x1-x0+1)*cmPerPx,heightCm:(y1-y0+1)*cmPerPx,aspect:(x1-x0+1)/(y1-y0+1),
      centreLeftCm:(bar.centroid[0]-row.anchorImage.sternum[0])*cmPerPx,topBelowLapelCm:(y0-row.anchorImage.lapel[1])*cmPerPx,
      shoulderPx,shoulderCm,cmPerPx,sternumPx:row.anchorImage.sternum,lapelTipPx:row.anchorImage.lapel};
    const gates={width:measurement.widthCm>=7&&measurement.widthCm<=10,height:measurement.heightCm>=1.5&&measurement.heightCm<=2.8,
      aspect:measurement.aspect>=3&&measurement.aspect<=5.5,centre:measurement.centreLeftCm>=4&&measurement.centreLeftCm<=9,
      lapelGap:measurement.topBelowLapelCm>=.5&&measurement.topBelowLapelCm<=4,oneBlob:blobs.length===1};
    const ghostRows=[];
    // Fixed 12 px ring (~2 cm); 8/16 px sensitivity is reported too. These
    // masks come from shipped UV/geometry, never from candidate brightness.
    for(const radius of [8,12,16]){
      const surrounding=dilate(old,radius);let a=0,b=0,sa=0,sb=0,na=0,nb=0;
      for(let i=0;i<N;i++){if(ghost[i]){a+=luminance(raw,i);sa+=luma(raw,i);na++;}if(surrounding[i]&&!old[i]&&blouse[i]){b+=luminance(raw,i);sb+=luma(raw,i);nb++;}}
      assert(na>100&&nb>100);ghostRows.push({radiusPx:radius,oldPixels:na,ringPixels:nb,oldMean:a/na,ringMean:b/nb,relativeDifference:Math.abs(a/na-b/nb)/(b/nb),
        encodedSrgbLuma:{oldMean:sa/na,ringMean:sb/nb,relativeDifference:Math.abs(sa/na-sb/nb)/(sb/nb)}});
    }
    const ghostCheck=ghostRows.find(r=>r.radiusPx===12);gates.ghost=ghostCheck.relativeDifference<=.03;gates.ghostEncodedSrgb=ghostCheck.encodedSrgbLuma.relativeDifference<=.03;
    const crop={left:Math.max(0,ob[0]-18),top:Math.max(0,ob[1]-18),width:ob[2]-ob[0]+37,height:ob[3]-ob[1]+37};
    for(const phase of ['before','candidate']){
      const shot=index.shots.find(r=>r.tier===tier&&r.phase===phase&&r.camera.distanceM===1&&r.camera.angle===0);
      await sharp(path.join(game,shot.file)).extract(crop).resize(crop.width*2,crop.height*2,{kernel:'nearest'}).png().toFile(path.join(out,'T'+tier+'_'+phase+'_old_patch_2x.png'));
    }
    const tops=[],bottoms=[];
    for(let x=x0+3;x<=x1-3;x++){const ys=[];for(let y=y0;y<=y1;y++)if(navy[y*W+x])ys.push(y);if(ys.length){tops.push(Math.min(...ys));bottoms.push(Math.max(...ys));}}
    const edgeVariationPx={top:Math.max(...tops)-Math.min(...tops),bottom:Math.max(...bottoms)-Math.min(...bottoms)};
    // Lighting can desaturate a fold at the edge. Judge the printed rectangle
    // with its independently rendered 50%-coverage UV stencil as well.
    const edgeSamples={top:[],bottom:[]};
    for(let x=x0+3;x<=x1-3;x++){const ys=[];for(let y=y0-3;y<=y1+3;y++)if(y>=0&&y<H&&core[y*W+x])ys.push(y);if(ys.length){edgeSamples.top.push(Math.min(...ys));edgeSamples.bottom.push(Math.max(...ys));}}
    const coverageEdgeDeviationPx=Object.fromEntries(Object.entries(edgeSamples).map(([key,values])=>{const ordered=[...values].sort((a,b)=>a-b),mid=ordered[Math.floor(ordered.length/2)];return[key,Math.max(...values.map(v=>Math.abs(v-mid)))];}));
    gates.straightEdges=coverageEdgeDeviationPx.top<=2&&coverageEdgeDeviationPx.bottom<=2;
    rows.push({tier,file:row.file,pngSha256:row.sha256,bar,measurement,edgeVariationPx,coverageEdgeDeviationPx,ghost:ghostRows,crop,barMask:components(core),gates,
      anchorWorld:row.anchorWorld,hipsAnchor:row.hipsAnchor,actorAlignment:row.actorAlignment});
  }
  const worldDeltaM=Math.hypot(...rows[0].anchorWorld.bar.map((v,k)=>v-rows[1].anchorWorld.bar[k]));
  const report={schema:'hp.nqtagbar-render-audit/1',sourceIndexSha256:sha256(await fs.readFile(path.join(game,'index.json'))),
    method:'unscaled native 1280x720 game PNG; actual shaded navy connected components; calibrated with acromial world shoulder span / projected shoulder span',
    ghostMethod:'linear-light Rec.709 luminance after inverse sRGB transfer, plus encoded sRGB luma; both <=3%; old shipped patch excluding new bar support; 12px surrounding ring intersected with independent blouse mask; 8/16px sensitivity retained',
    worldComparison:'same Idle@0.5 and Hips world anchor, compensating production whole-actor sole alignment only; no mesh/skin/animation edits',worldDeltaM,rows};
  await fs.writeFile(path.join(out,'render_audit.json'),JSON.stringify(report,null,2)+'\n');
  for(const r of rows)assert(Object.values(r.gates).every(Boolean),'render gate failed T'+r.tier+' '+JSON.stringify(r.gates));
  assert(worldDeltaM<.002,'full/lite bar world positions differ by more than 2mm');
  console.log('NQTAGBAR_RENDER '+JSON.stringify(report));return report;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){const p={};for(let i=2;i<process.argv.length;i+=2)p[process.argv[i].slice(2)]=process.argv[i+1];await auditRenders(p);}
