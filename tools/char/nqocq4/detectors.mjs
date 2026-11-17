// Native-pixel detectors derived from the frozen NQOCQ2 algorithms.
// Cutoffs are selected on BASE controls only, within the unchanged ranges.
import { rgbToLab, deltaE2000 } from '../../npc4_lite_rebuild.mjs';
// Exact lower median, without sorting every 5–9px ring three times. A
// three-way partition also bounds work on flat cloth and duplicate colours.
const median = a => {
  if(!a.length)return NaN;const wanted=(a.length-1)>>1;let lo=0,hi=a.length-1;
  while(lo<hi){const pivot=a[(lo+hi)>>1];let left=lo,i=lo,right=hi;
    while(i<=right){if(a[i]<pivot){[a[left],a[i]]=[a[i],a[left]];left++;i++;}else if(a[i]>pivot){[a[right],a[i]]=[a[i],a[right]];right--;}else i++;}
    if(wanted<left)hi=left-1;else if(wanted>right)lo=right+1;else return a[wanted];
  }return a[wanted];
};
const sum = a => a.reduce((s,v)=>s+Number(!!v),0);
function dimensions({rgba,width,height},...arrays) {
  if(!Number.isInteger(width)||!Number.isInteger(height)||width<1||height<1||rgba?.length!==width*height*4||arrays.some(a=>a?.length!==width*height))throw Error('NQOCQ2 quality image/mask dimensions');
}
function labs(rgba) {const out=new Float32Array(rgba.length/4*3);for(let i=0;i<rgba.length/4;i++)out.set(rgbToLab(...rgba.subarray(i*4,i*4+3)),i*3);return out;}
function adjacent(i,width,height,visit) {const x=i%width,y=Math.floor(i/width);for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++)if((dx||dy)&&x+dx>=0&&x+dx<width&&y+dy>=0&&y+dy<height)visit(i+dy*width+dx);}
export function components(mask,width,height) {
  if(mask.length!==width*height)throw Error('NQOCQ2 component dimensions');const seen=new Uint8Array(mask.length),result=[];
  for(let i=0;i<mask.length;i++)if(mask[i]&&!seen[i]){const queue=[i];seen[i]=1;for(let at=0;at<queue.length;at++)adjacent(queue[at],width,height,j=>{if(mask[j]&&!seen[j]){seen[j]=1;queue.push(j);}});result.push(queue);}return result;
}
function expand(mask,width,height,radius) {
  let out=Uint8Array.from(mask);for(let r=0;r<radius;r++){const next=Uint8Array.from(out);for(let i=0;i<out.length;i++)if(out[i])adjacent(i,width,height,j=>{next[j]=1;});out=next;}return out;
}
function skeleton(mask,width,height) {
  const a=Uint8Array.from(mask);let changes=true;
  while(changes){changes=false;for(let pass=0;pass<2;pass++){const remove=[];for(let y=1;y<height-1;y++)for(let x=1;x<width-1;x++){
    const i=y*width+x;if(!a[i])continue;const p=[a[i-width],a[i-width+1],a[i+1],a[i+width+1],a[i+width],a[i+width-1],a[i-1],a[i-width-1]],n=sum(p);if(n<2||n>6)continue;
    let transitions=0;for(let k=0;k<8;k++)if(!p[k]&&p[(k+1)%8])transitions++;if(transitions!==1)continue;
    if(pass===0?(p[0]*p[2]*p[4]||p[2]*p[4]*p[6]):(p[0]*p[2]*p[6]||p[0]*p[4]*p[6]))continue;remove.push(i);
  }if(remove.length){changes=true;for(const i of remove)a[i]=0;}}}return a;
}
function ringMedian(data,mask,width,height,i,{inner=5,outer=9,labels}={}) {
  const x=i%width,y=Math.floor(i/width),values=[[],[],[]];
  for(let dy=-outer;dy<=outer;dy++)for(let dx=-outer;dx<=outer;dx++){
    const radius=Math.max(Math.abs(dx),Math.abs(dy));if(radius<inner||radius>outer||x+dx<0||x+dx>=width||y+dy<0||y+dy>=height)continue;
    const j=i+dy*width+dx;if(!mask[j]||(labels&&labels[j]!==labels[i]))continue;for(let k=0;k<3;k++)values[k].push(data[j*3+k]);
  }
  return values[0].length>=8?values.map(median):null;
}
function geodesic(component,mask,width,height,stop=4) {
  let worst=0;const starts=component.length<=16?component:[component[0],component.at(-1)];
  for(const start of starts){const dist=new Map([[start,0]]),queue=[[start,0]],visited=new Set();while(queue.length){
    queue.sort((a,b)=>b[1]-a[1]);const[i,d]=queue.pop();if(visited.has(i))continue;visited.add(i);worst=Math.max(worst,d);if(d>stop)return d;
    adjacent(i,width,height,j=>{const diagonal=i%width!==j%width&&Math.floor(i/width)!==Math.floor(j/width),next=d+(diagonal?Math.SQRT2:1);if(mask[j]&&next<(dist.get(j)??Infinity)){dist.set(j,next);queue.push([j,next]);}});
  }}return worst;
}

export function measureCloth(input) {
  const cutoff=input.cutoff??8;if(!Number.isFinite(cutoff)||cutoff<8||cutoff>12)throw Error('NQOCQ4 cloth cutoff outside [8,12]');
  const{rgba,width,height,mask,authored=new Uint8Array(width*height),labels,minimum=1000}=input;dimensions(input,mask,authored);const count=sum(mask);
  if(count<minimum)throw Error('NQOCQ2 cloth ROI <'+minimum+' pixels');const data=labs(rgba),defect=new Uint8Array(mask.length),eligibleMask=new Uint8Array(mask.length),ringMask=Uint8Array.from(mask,(v,i)=>Number(v&&!authored[i]));let eligible=0,speckles=0;
  for(let i=0;i<mask.length;i++)if(mask[i]&&!authored[i]){
    const ring=ringMedian(data,ringMask,width,height,i,{labels});if(!ring)continue;eligible++;eligibleMask[i]=1;
    if(deltaE2000(Array.from(data.subarray(i*3,i*3+3)),ring)>cutoff)defect[i]=1;
    if(input.dark&&data[i*3]>60)speckles++;
  }
  if(eligible<minimum)throw Error('NQOCQ2 cloth ROI has insufficient same-cloth ring support');
  // Measure width along the skeleton, so a narrow crack attached to a broad
  // fold cannot disappear merely because they share an 8-connected component.
  const depth=new Uint16Array(defect.length).fill(65535),queue=[];
  for(let i=0;i<defect.length;i++)if(defect[i]){let edge=i%width===0||i%width===width-1||i<width||i>=defect.length-width;adjacent(i,width,height,j=>{if(!defect[j])edge=true;});if(edge){depth[i]=1;queue.push(i);}}
  for(let at=0;at<queue.length;at++){const i=queue[at];adjacent(i,width,height,j=>{if(defect[j]&&depth[j]>depth[i]+1){depth[j]=depth[i]+1;queue.push(j);}});}
  const skel=skeleton(defect,width,height);for(let i=0;i<skel.length;i++)if(depth[i]>2)skel[i]=0;
  const thin=skel,segments=components(skel,width,height).map(c=>({pixels:c.length,geodesicPx:geodesic(c,skel,width,height),sourceRect:[Math.min(...c.map(i=>i%width)),Math.min(...c.map(i=>Math.floor(i/width))),Math.max(...c.map(i=>i%width))+1,Math.max(...c.map(i=>Math.floor(i/width)))+1]})),longSegments=segments.filter(s=>s.geodesicPx>4),speckleFraction=speckles/count;
  const fault=Uint8Array.from(thin);for(const c of components(defect,width,height))if(c.length<=9)for(const i of c)fault[i]=1;
  const faultPixels=sum(fault),faultFraction=faultPixels/eligible;
  return{faultPixels,faultFraction,eligiblePixels:eligible,eligibleMask,faultMask:fault,pass:longSegments.length===0&&(!input.dark||speckleFraction<=.001),clothPixels:count,ringSupportedPixels:eligible,ridgePixels:sum(thin),segments,longSegments,speckles,speckleFraction,thresholds:{deltaE00:cutoff,ring:[5,9],centreExcluded:[3,3],width:[1,3],maxGeodesicPx:4,darkLightness:60,maxSpeckleFraction:.001},mask:defect,skeleton:skel};
}

export function measureHair(input) {
  const exterior=input.exterior??3,interiorCutoff=input.interior??12;if(!Number.isFinite(exterior)||exterior<3||exterior>6||!Number.isFinite(interiorCutoff)||interiorCutoff<12||interiorCutoff>18)throw Error('NQOCQ4 hair cutoffs outside permitted ranges');
  const{rgba,width,height,hidden,hair,referenceHair=hair,actualHair=hair,exclude=new Uint8Array(width*height)}=input;dimensions(input,hair,referenceHair,actualHair,exclude);
  if(hidden?.length!==rgba.length)throw Error('NQOCQ2 hair-hidden plate missing');const count=sum(hair);if(count<100)throw Error('NQOCQ2 hair ROI <100 pixels');
  const outside=expand(hair,width,height,6),data=labs(rgba),background=labs(hidden),bad=new Uint8Array(hair.length),interior=new Uint8Array(hair.length);
  let intersection=0,union=0;
  for(let i=0;i<hair.length;i++){
    intersection+=Number(!!actualHair[i]&&!!referenceHair[i]);union+=Number(!!actualHair[i]||!!referenceHair[i]);
    if(exclude[i])continue;
    if(outside[i]&&!hair[i]&&deltaE2000(Array.from(data.subarray(i*3,i*3+3)),Array.from(background.subarray(i*3,i*3+3)))>exterior)bad[i]=1;
    if(hair[i]){const ring=ringMedian(data,hair,width,height,i);if(ring&&Math.abs(data[i*3]-ring[0])>interiorCutoff){bad[i]=1;interior[i]=1;}}
  }
  const groups=components(bad,width,height),large=groups.filter(c=>c.length>=2),total=sum(bad),iou=union?intersection/union:0;
  return{faultPixels:total,faultFraction:total/count,eligiblePixels:count,pass:large.length===0&&total/count<=.001&&iou>=.99,hairPixels:count,totalFaultPixels:total,largeComponents:large.map(c=>({pixels:c.length,first:c[0]})),interiorFaultPixels:sum(interior),iou,mask:bad,thresholds:{exteriorDeltaE00:exterior,interiorDeltaL:interiorCutoff,exteriorRing:[1,6],maxFraction:.001,minIou:.99,minComponentPx:2}};
}
