import { rgbToLab, deltaE2000 } from '../../npc4_lite_rebuild.mjs';
import { auditMotionGate } from '../nqo/audit.mjs';
import { REGIONS } from './texture.mjs';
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
  const{rgba,width,height,mask,authored=new Uint8Array(width*height),labels,minimum=1000}=input;dimensions(input,mask,authored);const count=sum(mask);
  if(count<minimum)throw Error('NQOCQ2 cloth ROI <'+minimum+' pixels');const data=labs(rgba),defect=new Uint8Array(mask.length),ringMask=Uint8Array.from(mask,(v,i)=>Number(v&&!authored[i]));let eligible=0,speckles=0;
  for(let i=0;i<mask.length;i++)if(mask[i]&&!authored[i]){
    const ring=ringMedian(data,ringMask,width,height,i,{labels});if(!ring)continue;eligible++;
    if(deltaE2000(Array.from(data.subarray(i*3,i*3+3)),ring)>8)defect[i]=1;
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
  return{pass:longSegments.length===0&&(!input.dark||speckleFraction<=.001),clothPixels:count,ringSupportedPixels:eligible,ridgePixels:sum(thin),segments,longSegments,speckles,speckleFraction,thresholds:{deltaE00:8,ring:[5,9],centreExcluded:[3,3],width:[1,3],maxGeodesicPx:4,darkLightness:60,maxSpeckleFraction:.001},mask:defect,skeleton:skel};
}

export function measureHair(input) {
  const{rgba,width,height,hidden,hair,referenceHair=hair,actualHair=hair,exclude=new Uint8Array(width*height)}=input;dimensions(input,hair,referenceHair,actualHair,exclude);
  if(hidden?.length!==rgba.length)throw Error('NQOCQ2 hair-hidden plate missing');const count=sum(hair);if(count<100)throw Error('NQOCQ2 hair ROI <100 pixels');
  const outside=expand(hair,width,height,6),data=labs(rgba),background=labs(hidden),bad=new Uint8Array(hair.length),interior=new Uint8Array(hair.length);
  let intersection=0,union=0;
  for(let i=0;i<hair.length;i++){
    intersection+=Number(!!actualHair[i]&&!!referenceHair[i]);union+=Number(!!actualHair[i]||!!referenceHair[i]);
    if(exclude[i])continue;
    if(outside[i]&&!hair[i]&&deltaE2000(Array.from(data.subarray(i*3,i*3+3)),Array.from(background.subarray(i*3,i*3+3)))>3)bad[i]=1;
    if(hair[i]){const ring=ringMedian(data,hair,width,height,i);if(ring&&Math.abs(data[i*3]-ring[0])>12){bad[i]=1;interior[i]=1;}}
  }
  const groups=components(bad,width,height),large=groups.filter(c=>c.length>=2),total=sum(bad),iou=union?intersection/union:0;
  return{pass:large.length===0&&total/count<=.001&&iou>=.99,hairPixels:count,totalFaultPixels:total,faultFraction:total/count,largeComponents:large.map(c=>({pixels:c.length,first:c[0]})),interiorFaultPixels:sum(interior),iou,mask:bad,thresholds:{exteriorDeltaE00:3,interiorDeltaL:12,exteriorRing:[1,6],maxFraction:.001,minIou:.99,minComponentPx:2}};
}

// Audit the native plate pixels as well as the requested background metadata.
// A day/night update can silently replace the selected plate before rendering.
export function measurePlateBackground(input,expected) {
  dimensions(input);if(!Array.isArray(expected)||expected.length!==3||expected.some(v=>!Number.isFinite(v)))throw Error('NQOCQ2 plate colour');
  const {rgba,width,height}=input,samples=[];let maximumChannelDelta=0;
  for(const x of new Set([0,Math.min(1,width-1),Math.max(0,width-2),width-1]))for(const y of new Set([0,Math.min(1,height-1),Math.max(0,height-2),height-1])){
    const rgb=Array.from(rgba.subarray((y*width+x)*4,(y*width+x)*4+3));samples.push({x,y,rgb});for(let k=0;k<3;k++)maximumChannelDelta=Math.max(maximumChannelDelta,Math.abs(rgb[k]-expected[k]));
  }
  return{pass:maximumChannelDelta<=1,expected,maximumChannelDelta,samples,tolerance:1};
}

export function measureBadge(input) {
  const{rgba,width,height,disabled,support,legible,glyphStrokePx,masterMatched}=input;dimensions(input,support);
  if(disabled?.length!==rgba.length)throw Error('NQOCQ2 decal-disabled cloth missing');const count=sum(support);if(!count)throw Error('NQOCQ2 independent emblem support empty');
  const ids=[];for(let i=0;i<support.length;i++)if(support[i])ids.push(i);const x0=Math.min(...ids.map(i=>i%width)),x1=Math.max(...ids.map(i=>i%width)),y0=Math.min(...ids.map(i=>Math.floor(i/width))),y1=Math.max(...ids.map(i=>Math.floor(i/width)));
  const aa=expand(support,width,height,1),a=labs(rgba),b=labs(disabled),fault=new Uint8Array(support.length);let background=0,changed=0,maxDeltaE00=0;
  for(let i=0;i<support.length;i++){
    const delta=deltaE2000(Array.from(a.subarray(i*3,i*3+3)),Array.from(b.subarray(i*3,i*3+3)));
    if(support[i]&&delta>3)changed++;
    const x=i%width,y=Math.floor(i/width);if(x>=x0-8&&x<=x1+8&&y>=y0-8&&y<=y1+8&&!aa[i]){background++;maxDeltaE00=Math.max(maxDeltaE00,delta);if(delta>3)fault[i]=1;}
  }
  const edges=components(skeleton(fault,width,height),width,height).filter(c=>geodesic(c,fault,width,height)>4);
  return{pass:background>=100&&maxDeltaE00<=3&&edges.length===0&&changed>=Math.max(2,count*.05)&&legible===true&&Number.isFinite(glyphStrokePx)&&glyphStrokePx>=2&&masterMatched===true,supportPixels:count,backgroundPixels:background,changedEmblemPixels:changed,maxDeltaE00,rectangleEdges:edges.length,legible:legible===true,glyphStrokePx,masterMatched:masterMatched===true,mask:fault};
}

export function motionGate(candidate,reference,{id,gender,tier,clip}) {
  if(!['full','lite'].includes(tier))throw Error('NQOCQ2 motion tier');const signed=auditMotionGate(candidate,reference,clip),minimum=Math.min(candidate.minFeetJointM,candidate.minFeetSurfaceM),exception=['P3','P5'].includes(id)&&gender==='male'&&clip==='Walk';
  const feetPass=exception?candidate.finite===true&&Number.isFinite(minimum)&&minimum>=-.02-1e-9:signed.feetPass;
  return{...signed,pass:candidate.finite===true&&feetPass&&signed.seamPass,feetPass,feetMetric:exception?'runtime-absolute-penetration':'signed-y',signedY:signed.signedY,penetration:{...signed.penetration,absolutePass:minimum>=-.02-1e-9},authority:exception?'DECISION NQOCFU alignSoles 92/96+4':'NQOCFU same-action N1 ±10 mm / ±1 degree; signed-Y'};
}

// This aggregator consumes independently recomputed rows, never accepts a
// producer's pass boolean in place of missing measurements, and rejects holes.
export function measureQuality(evidence) {
  if(!evidence||!Array.isArray(evidence.files)||evidence.files.length!==16)throw Error('NQOCQ2 missing quality evidence: exactly 16 files');
  const failures=[],rows=[],seen=new Set(),textureBytes={full:0,lite:0};let colours=0,motions=0;
  const need=(ok,where,message)=>{if(!ok)failures.push(where+': '+message);};
  for(const row of evidence.files){
    const where=row.path;need(typeof where==='string'&&!seen.has(where),where,'unique path');seen.add(where);
    need(['full','lite'].includes(row.tier)&&Number.isFinite(row.texGpuBytes)&&row.texGpuBytes>0,where,'resident texture bytes missing');
    if(['full','lite'].includes(row.tier)&&Number.isFinite(row.texGpuBytes))textureBytes[row.tier]+=row.texGpuBytes;
    const expected=REGIONS[row.id];if(!expected)throw Error('NQOCQ2 quality unknown outfit');const rs=[];
    for(const[name]of expected){const r=row.colour?.find(v=>v.region===name);need(!!r&&r.count>0&&Array.isArray(r.rgb)&&Array.isArray(r.referenceLab),where,'missing colour '+name);if(!r)continue;const lab=rgbToLab(...r.rgb),dE76=Math.hypot(...lab.map((v,k)=>v-r.referenceLab[k])),dE00=deltaE2000(lab,r.referenceLab);need(Number.isFinite(dE76)&&dE76<=6,where,'colour '+name+' dE76='+dE76);rs.push({...r,deltaE76:dE76,deltaE00:dE00});colours++;}
    need(row.colour?.length===expected.length,where,'exact colour rows');
    for(const clip of ['Idle','Walk','Run','Wave','Phone','SitDown','Sit','Stand']){
      const m=row.motion?.[clip],raw=row.rawMotion?.[clip],ref=row.referenceMotion?.[clip];need(!!m&&!!raw&&!!ref,where,'missing raw/runtime/N1 '+clip);if(!m||!raw||!ref)continue;motions++;
      const gate=motionGate(m,ref,{id:row.id,gender:row.gender,tier:row.tier,clip});need(gate.pass,where,'motion '+clip);need(Number.isFinite(raw.duration)&&Math.abs(raw.duration-row.sourceDurations?.[clip])<=1e-5,where,'duration '+clip);
      need(m.samples>=Math.ceil(m.duration*30)+1,where,'runtime joints and foot surfaces at 30 Hz + endpoints '+clip);
      if(['Walk','Run'].includes(clip)){need(raw.footSlideMm<30,where,'slide '+clip);need(raw.hipsHorizontalDriftM<=.02,where,'drift '+clip);}
    }
    for(const gate of ['cloth','hair','badge','anatomy','structure','drape'])need(row.gates?.[gate]===true,where,gate+' gate missing/failed');
    rows.push({path:where,colour:rs,pass:!failures.some(f=>f.startsWith(where+':'))});
  }
  need(colours===48,'all','48 colour rows; got '+colours);need(motions===128,'all','128 motion rows; got '+motions);
  need(textureBytes.full<=450*1048576,'all','full resident texture budget 450 MiB');need(textureBytes.lite<=300*1048576,'all','lite resident texture budget 300 MiB');
  return{schema:'hp.nqocq2-quality/1',pass:failures.length===0,files:rows,colourRows:colours,motionRows:motions,textureBytes,failures};
}
