import fs from 'node:fs/promises';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {getSharp} from '../../npc4_lite_rebuild.mjs';
import {sha256} from './nqtagplain.mjs';

// Landmarks are recorded in the original 1500x500 front view, never in a
// resized presentation. A half-pixel edge uncertainty dominates this JPEG.
export async function measureConcept(input,out){
  const bytes=await fs.readFile(input),sharp=getSharp();
  const {data,info}=await sharp(bytes).removeAlpha().raw().toBuffer({resolveWithObject:true});
  if(info.width!==1500||info.height!==500)throw Error('unexpected approved concept dimensions');
  let x0=Infinity,y0=Infinity,x1=-1,y1=-1,n=0;
  for(let y=137;y<148;y++)for(let x=258;x<285;x++){
    const i=(y*info.width+x)*3;
    if(data[i]<130&&data[i+1]<130&&data[i+2]<150){n++;x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);}
  }
  const heightPx=455-44,cmPerPx=158/heightPx,shoulderPx=290-215;
  const widthPx=x1-x0+1,heightBarPx=y1-y0+1,centre=[(x0+x1+1)/2,(y0+y1+1)/2];
  const measured={schema:'hp.nqtagbar-concept/1',source:path.basename(input),sourceSha256:sha256(bytes),sourceSize:[info.width,info.height],
    recordedBeforePainting:new Date().toISOString(),frontFigure:{crownY:44,soleY:455,heightPx,heightCm:158,cmPerPx},
    shoulders:{leftImage:[215,120],rightImage:[290,120],widthPx:shoulderPx,widthCm:shoulderPx*cmPerPx,kind:'approximate acromial/seam landmarks, not cuff span'},
    sternumLine:{x:252},wearerLeftLapelTip:{xy:[276,131],kind:'lower lapel endpoint; JPEG landmark uncertainty +/-1 px'},
    bar:{darkPixelBounds:[x0,y0,x1+1,y1+1],darkPixels:n,centrePx:centre,widthPx,heightPx:heightBarPx,
      widthOverShoulder:widthPx/shoulderPx,heightOverShoulder:heightBarPx/shoulderPx,centreLeftOverShoulder:(centre[0]-252)/shoulderPx,
      topBelowLapelOverShoulder:(y0-131)/shoulderPx,darkWidthCm:widthPx*cmPerPx,darkHeightCm:heightBarPx*cmPerPx,
      centreLeftCm:(centre[0]-252)*cmPerPx,topBelowLapelCm:(y0-131)*cmPerPx,aspect:widthPx/heightBarPx,
      edgeUncertaintyPx:.5,widthCmInterval:[(widthPx-1)*cmPerPx,(widthPx+1)*cmPerPx]},
    target:{widthCm:7.2,heightCm:1.95,centreLeftCm:7.3,topBelowLapelCm:3.5,aspect:7.2/1.95,
      reason:'round the small JPEG measurement within its +/-0.385 cm width interval; include the antialiased edge and meet the owner 7 cm lower acceptance bound'},
    axes:'wearer left = image right; horizontal bar; one connected component'};
  await fs.mkdir(out,{recursive:true});
  await fs.writeFile(path.join(out,'concept_measure.json'),JSON.stringify(measured,null,2)+'\n');
  await sharp(bytes).extract({left:185,top:90,width:135,height:105}).resize(810,630,{kernel:'nearest'}).png().toFile(path.join(out,'concept_measure_crop.png'));
  console.log(JSON.stringify(measured,null,2));return measured;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)await measureConcept(process.argv[2],process.argv[3]);
