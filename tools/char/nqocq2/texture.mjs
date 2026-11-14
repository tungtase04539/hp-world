import { rgbToLab, labToRgb, deltaE2000, getSharp } from '../../npc4_lite_rebuild.mjs';
import { inspectGLB } from '../../npcm/validate.mjs';
import { writeGlb } from '../../lib/glb_io.mjs';
import { regionMedian, logoAlpha } from '../nqo/texture.mjs';
import { createHash } from 'node:crypto';
import { bonesFor, armFrame, armCoord } from '../nqo/anatomy.mjs';
export const hash = value => createHash('sha256').update(value).digest('hex');
export { regionMedian };
export const REGIONS = Object.freeze({
  P1: [['shirt', '#F4F5F2', .55, .88], ['trousers', '#1E2433', .04, .59]],
  P2: [['blouse', '#F4F5F2', .53, .88], ['navy', '#1F2A55', .55, .88], ['trousers', '#1E2433', .04, .56]],
  P3: [['gown', '#1F2A55', .20, .88], ['stole', '#7A1E2A', .40, .88], ['trousers', '#1E2433', .035, .34]],
  P4: [['gown', '#1F2A55', .20, .88], ['stole', '#7A1E2A', .40, .88], ['trousers', '#1E2433', .035, .34]],
  P5: [['suit', '#1E2A3E', .04, .88], ['tie', '#7A1E2A', .60, .85], ['shirt', '#F4F5F2', .60, .88]],
  P6: [['aodai', '#F5F3EE', .35, .88], ['trousers', '#F5F3EE', .04, .45]],
  P7: [['jacket_white', '#F4F5F2', .55, .90], ['jacket_navy', '#1F2A55', .55, .90], ['trousers', '#1E2433', .045, .59], ['shoes', '#F4F5F2', 0, .10]],
  P8: [['jacket_white', '#F4F5F2', .55, .90], ['jacket_navy', '#1F2A55', .55, .90], ['trousers', '#1E2433', .045, .59], ['shoes', '#F4F5F2', 0, .10]],
});
// Source rectangles are declared before reading any candidate. They are cloth
// interiors in the approved square crops; no palette proximity filter is used.
export const SAMPLE_RECTS = Object.freeze({
  P1: { shirt: [[.44,.28,.48,.39]], trousers: [[.43,.48,.47,.78],[.54,.48,.57,.78]] },
  P2: { blouse: [[.44,.29,.48,.42]], navy: [[.45,.22,.478,.26],[.381,.313,.411,.333]], trousers: [[.438,.52,.471,.80],[.531,.52,.566,.80]] },
  P3: { gown: [[.43,.54,.48,.69],[.53,.54,.57,.69]], stole: [[.448,.32,.472,.44],[.543,.32,.566,.44]], trousers: [[.43,.74,.47,.83],[.54,.74,.57,.83]] },
  P4: { gown: [[.43,.54,.48,.69],[.53,.54,.57,.69]], stole: [[.448,.32,.472,.44],[.543,.32,.566,.44]], trousers: [[.43,.74,.47,.83],[.54,.74,.57,.83]] },
  P5: { suit: [[.411,.30,.448,.43],[.55,.30,.585,.43]], tie: [[.499,.26,.510,.32]], shirt: [[.475,.223,.486,.249]] },
  P6: { aodai: [[.447,.31,.48,.65],[.52,.31,.553,.65]], trousers: [[.42,.76,.47,.86],[.53,.76,.58,.86]] },
  P7: { jacket_white: [[.44,.23,.48,.26],[.53,.35,.57,.38]], jacket_navy: [[.44,.29,.48,.32],[.53,.41,.57,.45]], trousers: [[.43,.55,.47,.78],[.54,.55,.58,.78]], shoes: [[.42,.88,.445,.895],[.565,.88,.59,.895]] },
  P8: { jacket_white: [[.44,.23,.48,.26],[.53,.35,.57,.38]], jacket_navy: [[.44,.29,.48,.32],[.53,.41,.57,.45]], trousers: [[.43,.55,.47,.78],[.54,.55,.58,.78]], shoes: [[.42,.88,.445,.895],[.565,.88,.59,.895]] },
});
const rgb = hex => [1,3,5].map(i => parseInt(hex.slice(i, i + 2), 16));
const median = values => { const sorted = [...values].sort((a,b) => a-b); return sorted[Math.floor((sorted.length-1)/2)]; };
const dims = (rgba,w,h) => { if (!Number.isInteger(w)||!Number.isInteger(h)||w<1||h<1||rgba.length!==w*h*4) throw Error('NQOCQ2 texture dimensions'); };
export function closeSourceLabelHoles(labels,chart,width,height,{passes=2}={}) {
  if(labels.length!==width*height||chart.length!==labels.length)throw Error('NQOCQ2 source label dimensions');let out=Uint16Array.from(labels),changed=0;
  for(let pass=0;pass<passes;pass++){const updates=[];for(let y=1;y<height-1;y++)for(let x=1;x<width-1;x++){
    const i=y*width+x;if(!out[i]||!chart[i])continue;const counts=new Map();for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++)if(dx||dy){const j=i+dy*width+dx;if(chart[j]===chart[i]&&out[j])counts.set(out[j],(counts.get(out[j])??0)+1);}
    for(const[label,count]of counts)if(label!==out[i]&&count>=5)updates.push([i,label]);
  }for(const[i,label]of updates)out[i]=label;changed+=updates.length;}return{labels:out,changed,method:'source-only same-chart 8-neighbour majority; two bounded passes include small wrong-colour islands/outliers in the surrounding cloth population'};
}

export async function sampleConcept(bytes, id) {
  const sharp = getSharp(), { data, info } = await sharp(bytes).ensureAlpha().raw().toBuffer({resolveWithObject:true}), rows = [];
  for (const [name] of REGIONS[id] ?? []) {
    const rects = SAMPLE_RECTS[id][name], mask = new Uint8Array(info.width * info.height), pixelRects = [];
    for (const [x0,y0,x1,y1] of rects) {
      const rect = [Math.floor(x0*info.width), Math.floor(y0*info.height), Math.ceil(x1*info.width), Math.ceil(y1*info.height)]; pixelRects.push(rect);
      for (let y=rect[1];y<rect[3];y++) for (let x=rect[0];x<rect[2];x++) if (data[(y*info.width+x)*4+3]===255) mask[y*info.width+x]=1;
    }
    const count=mask.reduce((s,v)=>s+v,0), colour=regionMedian(data,mask); if (!count||!colour) throw Error('NQOCQ2 empty concept sample '+id+'/'+name);
    rows.push({name,sha256:hash(bytes),rects,pixelRects,size:[info.width,info.height],count,rgb:colour,lab:rgbToLab(...colour),maskSha256:hash(mask),selection:'fixed cloth interiors; all opaque samples, no colour threshold'});
  }
  if (rows.length!==(REGIONS[id]?.length??0)||!rows.length) throw Error('NQOCQ2 missing concept regions'); return rows;
}

export function correctRegion(rgba, mask, target) {
  if (rgba.length!==mask.length*4||target.length!==3||target.some(v=>!Number.isFinite(v))) throw Error('NQOCQ2 colour dimensions');
  const ids=[];for(let i=0;i<mask.length;i++)if(mask[i])ids.push(i);if(!ids.length)throw Error('NQOCQ2 empty cloth region');
  const sourceLab=[[],[],[]]; for(const i of ids){const lab=rgbToLab(...rgba.subarray(i*4,i*4+3));for(let k=0;k<3;k++)sourceLab[k].push(lab[k]);}
  const centre=sourceLab.map(median),goal=rgbToLab(...target),ratio=goal[0]/Math.max(.01,centre[0]),out=Buffer.from(rgba);
  for(const i of ids){const lab=rgbToLab(...rgba.subarray(i*4,i*4+3)),c=labToRgb(lab[0]*ratio,lab[1]+goal[1]-centre[1],lab[2]+goal[2]-centre[2]);out.set(c,i*4);}
  const result=regionMedian(out,mask),lab=rgbToLab(...result);return{rgba:out,count:ids.length,median:result,labMedianBefore:centre,lightnessRatio:ratio,deltaE76:Math.hypot(...lab.map((v,k)=>v-goal[k])),deltaE00:deltaE2000(lab,goal)};
}

// Multi-source exact squared Euclidean nearest search within the requested
// radius. Seeds are original occupied texels; ties use the source raster index.
// Each destination receives one chart/region owner. No occupied texel is edited.
export function padCharts(rgba,width,height,{occupied,chart,region},{radius=Math.ceil(width/64)}={}) {
  dims(rgba,width,height);const n=width*height;
  if([occupied,chart,region].some(a=>a.length!==n)||!Number.isInteger(radius)||radius<0)throw Error('NQOCQ2 chart padding dimensions');
  const owner=new Int32Array(n).fill(-1),horizontalOwner=new Int32Array(n).fill(-1),distance=new Uint32Array(n).fill(0xffffffff),out=Buffer.from(rgba),r2=radius*radius;
  // Exact separable Euclidean distance transform, linear in atlas area. The
  // lower envelope uses original seeds throughout, never generated gutters.
  for(let y=0;y<height;y++){
    let seed=-1;for(let x=0;x<width;x++){const i=y*width+x;if(occupied[i]){if(!chart[i])throw Error('NQOCQ2 occupied texel has no chart');seed=i;}if(seed>=0){horizontalOwner[i]=seed;distance[i]=(i-seed)**2;}}
    seed=-1;for(let x=width-1;x>=0;x--){const i=y*width+x;if(occupied[i])seed=i;if(seed>=0){const d=(seed-i)**2;if(d<distance[i]||(d===distance[i]&&seed<horizontalOwner[i])){horizontalOwner[i]=seed;distance[i]=d;}}}
  }
  const v=new Int32Array(height),z=new Float64Array(height+1);let pixels=0;
  for(let x=0;x<width;x++){
    let k=-1;for(let q=0;q<height;q++){
      const f=distance[q*width+x];if(f===0xffffffff)continue;let s=-Infinity;
      while(k>=0){const p=v[k];s=(f+q*q-distance[p*width+x]-p*p)/(2*(q-p));if(s>z[k])break;k--;}
      k++;v[k]=q;z[k]=k?s:-Infinity;z[k+1]=Infinity;
    }
    if(k<0)continue;const last=k;k=0;
    for(let y=0;y<height;y++){
      while(k<last&&z[k+1]<y)k++;const i=y*width+x,p=v[k],d=distance[p*width+x]+(y-p)**2;if(d>r2)continue;
      const seed=horizontalOwner[p*width+x];owner[i]=seed;if(!occupied[i]){rgba.copy(out,i*4,seed*4,seed*4+4);pixels++;}
    }
  }
  return{rgba:out,owner,pixels,radius,method:'nearest original chart/region owner; squared Euclidean distance; raster-index ties; unused destinations only'};
}

// Rasterize original source UV topology. Region classification is frozen from
// source colour + anatomical height, including outliers without an upper dE cut.
// The per-tier consumer samples this immutable UV domain, not candidate colour.
export function freezeSurface(glb,rgba,width,height,id) {
  dims(rgba,width,height);const model=inspectGLB(writeGlb(glb)),g=model.json,p=g.meshes[0].primitives[0],pos=model.accessor(p.attributes.POSITION),uv=model.accessor(p.attributes.TEXCOORD_0),idx=model.accessor(p.indices),ji=model.accessor(p.attributes.JOINTS_0),jw=model.accessor(p.attributes.WEIGHTS_0),names=g.skins[0].joints.map(i=>g.nodes[i].name),n=width*height;
  const count=pos.length/3,parent=Int32Array.from({length:count},(_,i)=>i),find=i=>{let q=i;while(parent[q]!==q)q=parent[q];while(i!==q){const next=parent[i];parent[i]=q;i=next;}return q;};
  const union=(a,b)=>{a=find(a);b=find(b);if(a!==b)parent[Math.max(a,b)]=Math.min(a,b);};for(let t=0;t<idx.length;t+=3){union(idx[t],idx[t+1]);union(idx[t],idx[t+2]);}
  const chartIds=new Map();for(let i=0;i<count;i++){const key=find(i);if(!chartIds.has(key))chartIds.set(key,chartIds.size+1);}
  const occupied=new Uint8Array(n),chart=new Uint32Array(n),region=new Uint16Array(n),skin=new Uint8Array(n),hair=new Uint8Array(n),triangle=new Int32Array(n).fill(-1),authored=new Uint8Array(n);
  const weight=Array.from({length:count},()=>({head:0,hand:0,neck:0,arm:0,foot:0,right:0,left:0}));let lo=Infinity,hi=-Infinity;
  for(let i=0;i<count;i++){lo=Math.min(lo,pos[i*3+1]);hi=Math.max(hi,pos[i*3+1]);for(let k=0;k<4;k++){const name=names[ji[i*4+k]],w=jw[i*4+k];if(/head/i.test(name))weight[i].head+=w;if(/Hand/.test(name))weight[i].hand+=w;if(/neck/i.test(name))weight[i].neck+=w;if(/Arm/.test(name))weight[i].arm+=w;if(name==='RightArm')weight[i].right+=w;if(name==='LeftArm')weight[i].left+=w;if(/Foot|Toe/.test(name))weight[i].foot+=w;}}
  const bones=id==='P2'?bonesFor(glb):null,arms=bones?{right:armFrame(bones),left:armFrame(bones,'Left')}:null;let authoredPocketPixels=0;
  const table=REGIONS[id];if(!table)throw Error('NQOCQ2 unknown source outfit');const targets=table.map(([,hex])=>rgbToLab(...rgb(hex)));
  for(let t=0;t<idx.length;t+=3){
    const ids=Array.from(idx.slice(t,t+3)),[a,b,c]=ids,ax=uv[a*2]*width,ay=uv[a*2+1]*height,bx=uv[b*2]*width,by=uv[b*2+1]*height,cx=uv[c*2]*width,cy=uv[c*2+1]*height,den=(by-cy)*(ax-cx)+(cx-bx)*(ay-cy);if(Math.abs(den)<1e-10)continue;
    for(let y=Math.max(0,Math.floor(Math.min(ay,by,cy)));y<=Math.min(height-1,Math.ceil(Math.max(ay,by,cy)));y++)for(let x=Math.max(0,Math.floor(Math.min(ax,bx,cx)));x<=Math.min(width-1,Math.ceil(Math.max(ax,bx,cx)));x++){
      const u=((by-cy)*(x+.5-cx)+(cx-bx)*(y+.5-cy))/den,v=((cy-ay)*(x+.5-cx)+(ax-cx)*(y+.5-cy))/den,w=1-u-v;if(Math.min(u,v,w)<-1e-7)continue;
      const i=y*width+x;occupied[i]=1;chart[i]=chartIds.get(find(a));triangle[i]=t/3;
      const mix=key=>u*weight[a][key]+v*weight[b][key]+w*weight[c][key],head=mix('head'),hand=mix('hand'),neck=mix('neck'),arm=mix('arm'),foot=mix('foot'),h=(u*pos[a*3+1]+v*pos[b*3+1]+w*pos[c*3+1]-lo)/(hi-lo),[r,gg,bb]=rgba.subarray(i*4,i*4+3),skinColour=r>80&&r>gg+6&&gg>bb+3&&r-bb<150;
      skin[i]=Number(hand>.25||(head>.25&&skinColour)||(skinColour&&(neck>.1||arm>.2)));
      hair[i]=Number(head>.5&&!skin[i]&&h>.83);if(skin[i]||hair[i]||head>.25||hand>.25)continue;
      const world=[0,1,2].map(k=>u*pos[a*3+k]+v*pos[b*3+k]+w*pos[c*3+k]),lab=rgbToLab(r,gg,bb);let best=-1,dist=Infinity;
      const p2Allowed=()=>{const[x,y,z]=world,H=hi-lo,neck=Math.abs(x)<.10*H&&y>.76*H&&y<.88*H,lapels=z>0&&Math.abs(x)<.12*H&&y>.68*H&&y<.84*H,patch=x>.01*H&&x<.12*H&&y>.66*H&&y<.78*H&&z>.025,R=armCoord(world,arms.right),L=armCoord(world,arms.left),cuffs=(mix('right')>.4&&R.t>.52&&R.t<1.03)||(mix('left')>.4&&L.t>.52&&L.t<1.03);return neck||lapels||patch||cuffs;};
      for(let k=0;k<table.length;k++){const[name,,min,max]=table[k];if(h<min||h>max||(foot>.5&&name!=='shoes')||(name==='shoes'&&foot<.4)||(id==='P2'&&name==='navy'&&!p2Allowed()))continue;const d=Math.hypot(...lab.map((v,j)=>v-targets[k][j]));if(d<dist){dist=d;best=k;}}
      if(best>=0)region[i]=best+1;
      // The approved male pocket is an authored grey stitch in the left-chest
      // cloth. Its source-only anatomical window excludes the blue rectangle.
      if(id==='P1'&&world[0]>.03&&world[0]<.15&&h>.67&&h<.75&&world[2]>.025&&Math.max(r,gg,bb)-Math.min(r,gg,bb)<=18&&Math.min(r,gg,bb)>=45&&Math.max(r,gg,bb)<210){authored[i]=1;authoredPocketPixels++;}
    }
  }
  const closed=closeSourceLabelHoles(region,chart,width,height);region.set(closed.labels);
  // Freeze only source design boundaries; these are never derived from output.
  // This excludes stripes/collars/panels, but does not exclude UV chart borders.
  for(let y=1;y<height-1;y++)for(let x=1;x<width-1;x++){const i=y*width+x;if(!region[i])continue;for(const j of [i-1,i+1,i-width,i+width])if(region[j]&&region[j]!==region[i]&&chart[j]===chart[i])authored[i]=1;}
  const digest={};for(const[k,v]of Object.entries({occupied,chart,region,skin,hair,triangle,authored}))digest[k]=hash(Buffer.from(v.buffer,v.byteOffset,v.byteLength));
  return{width,height,occupied,chart,region,skin,hair,triangle,authored,regions:table.map(([name],i)=>({name,label:i+1,count:region.reduce((s,v)=>s+Number(v===i+1),0)})),labelHoleRepair:{changed:closed.changed,method:closed.method},authoredPocketPixels,sha256:digest,sourceSha256:hash(rgba),charts:chartIds.size};
}

export function tierMask(source,width,height,key='region') {
  const labels=source[key],out=key==='chart'?new Uint32Array(width*height):key==='region'?new Uint16Array(width*height):new Uint8Array(width*height);
  for(let y=0;y<height;y++)for(let x=0;x<width;x++)out[y*width+x]=labels[Math.min(source.height-1,Math.floor((y+.5)*source.height/height))*source.width+Math.min(source.width-1,Math.floor((x+.5)*source.width/width))];return out;
}

export function repairOutliers(rgba,width,height,frozen,{hairOnly=false}={}) {
  dims(rgba,width,height);const out=Buffer.from(rgba),changes=[],{region,chart,occupied,skin,hair,authored}=frozen;
  const eligible=i=>occupied[i]&&!skin[i]&&!authored[i]&&(hairOnly?hair[i]:region[i]>0),labels=i=>hairOnly?1:region[i];
  const lab=new Float32Array(width*height*3);for(let i=0;i<width*height;i++)if(eligible(i))lab.set(rgbToLab(...rgba.subarray(i*4,i*4+3)),i*3);
  const difference=(a,b)=>hairOnly?Math.abs(a[0]-b[0]):deltaE2000(a,b),threshold=hairOnly?12:8;
  for(let y=2;y<height-2;y++)for(let x=2;x<width-2;x++){
    const i=y*width+x;if(!eligible(i))continue;const local=[0,0,0];let localCount=0;
    // A wider symmetric probe reaches the centre of a small fleck. Comparing
    // lightness alone misses coloured ridges with the same L as their cloth.
    for(const radius of [1,5])for(const[dx,dy]of [[-radius,0],[radius,0],[0,-radius],[0,radius],[-radius,-radius],[radius,-radius],[-radius,radius],[radius,radius]]){
      if(x+dx<0||x+dx>=width||y+dy<0||y+dy>=height)continue;const j=i+dy*width+dx;
      if(eligible(j)&&chart[j]===chart[i]&&labels(j)===labels(i)){for(let k=0;k<3;k++)local[k]+=lab[j*3+k];localCount++;}
    }
    const centre=Array.from(lab.subarray(i*3,i*3+3));if(!localCount||difference(centre,local.map(v=>v/localCount))<=threshold/3)continue;
    const peers=[];for(let dy=-9;dy<=9;dy++)for(let dx=-9;dx<=9;dx++){
      if(Math.max(Math.abs(dx),Math.abs(dy))<5||x+dx<0||x+dx>=width||y+dy<0||y+dy>=height)continue;
      const j=i+dy*width+dx;if(eligible(j)&&chart[j]===chart[i]&&labels(j)===labels(i))peers.push(j);
    }
    if(peers.length<8)continue;const middle=[0,1,2].map(k=>median(peers.map(j=>lab[j*3+k])));
    if(difference(centre,middle)<=threshold)continue;
    // Copy original RGB from this chart and cloth, preserving alpha, silhouettes,
    // skin, authored boundaries and broad folds; no iterative averaging.
    const good=peers.filter(j=>difference(Array.from(lab.subarray(j*3,j*3+3)),middle)<=3).sort((a,b)=>((a%width-x)**2+(Math.floor(a/width)-y)**2)-((b%width-x)**2+(Math.floor(b/width)-y)**2)||a-b);
    if(!good.length)continue;const j=good[0];rgba.copy(out,i*4,j*4,j*4+3);changes.push([i,j]);
  }
  return{rgba:out,changes,pixels:changes.length,method:'frozen original chart/region; chromatic cloth or lightness hair probe at 1/5 texels; 5–9 texel robust source ring; nearest original RGB donor; alpha unchanged; no averaging or blur'};
}

export function decontaminateHairEdges(rgba,width,height,frozen,{radius=Math.ceil(width/64)}={}) {
  dims(rgba,width,height);const out=Buffer.from(rgba),changes=[];
  for(let i=0;i<frozen.hair.length;i++)if(frozen.hair[i]&&rgba[i*4+3]<255){const x=i%width,y=Math.floor(i/width);let best=-1,distance=Infinity;
    for(let dy=-radius;dy<=radius;dy++)for(let dx=-radius;dx<=radius;dx++){const d=dx*dx+dy*dy;if(d>radius*radius||d>distance||x+dx<0||x+dx>=width||y+dy<0||y+dy>=height)continue;const j=i+dy*width+dx;if(frozen.hair[j]&&frozen.chart[j]===frozen.chart[i]&&rgba[j*4+3]===255&&(d<distance||(d===distance&&j<best))){best=j;distance=d;}}
    if(best>=0){rgba.copy(out,i*4,best*4,best*4+3);changes.push([i,best]);}
  }
  return{rgba:out,changes,pixels:changes.length,radius,method:'edge RGB only from original same-chart opaque hair; alpha, silhouette, skin and normal/MR unchanged'};
}

export function copyClothSurface(rgba,anatomy,destinationMask,donorMask) {
  const n=anatomy.width*anatomy.height;if(rgba.length!==n*4||destinationMask.length!==n||donorMask.length!==n)throw Error('NQOCQ2 cloth surface dimensions');
  // One original donor per 2 mm surface/normal cell limits duplicate UV texels;
  // the retained raster index and the kd-tree tie order are deterministic.
  const bins=new Map();for(let i=0;i<n;i++)if(donorMask[i]&&!destinationMask[i]&&anatomy.island[i]){const point=[anatomy.x[i],anatomy.y[i],anatomy.z[i]],normal=[anatomy.nx[i],anatomy.ny[i],anatomy.nz[i]],key=[...point.map(v=>Math.round(v/.002)),...normal.map(v=>Math.round(v*3))].join(',');if(!bins.has(key))bins.set(key,{i,point,normal});}
  const points=[...bins.values()];if(!points.length)throw Error('NQOCQ2 no same-cloth source surface donors');
  const tree=(list,depth=0)=>{if(!list.length)return null;const axis=depth%3;list.sort((a,b)=>a.point[axis]-b.point[axis]||a.i-b.i);const middle=list.length>>1;return{value:list[middle],axis,left:tree(list.slice(0,middle),depth+1),right:tree(list.slice(middle+1),depth+1)};},node=tree(points),out=Buffer.from(rgba),changes=[];let maximumDistanceM=0;
  for(let i=0;i<n;i++)if(destinationMask[i]){
    const point=[anatomy.x[i],anatomy.y[i],anatomy.z[i]],normal=[anatomy.nx[i],anatomy.ny[i],anatomy.nz[i]];let best=null,distance=Infinity;
    const visit=node=>{if(!node)return;const v=node.value,d=v.point.reduce((s,x,k)=>s+(x-point[k])**2,0),dot=v.normal.reduce((s,x,k)=>s+x*normal[k],0);if(dot>.25&&(d<distance||(d===distance&&v.i<best?.i))){best=v;distance=d;}const split=point[node.axis]-v.point[node.axis];visit(split<0?node.left:node.right);if(split*split<=distance)visit(split<0?node.right:node.left);};visit(node);
    if(!best)throw Error('NQOCQ2 source cloth normal has no compatible donor');rgba.copy(out,i*4,best.i*4,best.i*4+3);changes.push([i,best.i]);maximumDistanceM=Math.max(maximumDistanceM,Math.sqrt(distance));
  }
  return{rgba:out,pixels:changes.length,changes,donorSamples:points.length,maximumDistanceM,method:'nearest original same-cloth 3D surface sample; compatible normal; stable source-index ties; RGB copy only; non-target texels and alpha byte-identical'};
}

// An output texel belongs to one original surface. Filter only samples from
// that chart/region, using premultiplied alpha, then pad the output again.
// Thus a narrow gutter cannot mix another island into an occupied texel.
export function resizeSurface(rgba,width,height,size,frozen) {
  dims(rgba,width,height);
  if(!Number.isInteger(size)||size<1||size>width||width!==height)throw Error('NQOCQ2 surface resize size');
  const padded=padCharts(rgba,width,height,frozen),out=Buffer.alloc(size*size*4),occupied=tierMask(frozen,size,size,'occupied'),chart=tierMask(frozen,size,size,'chart'),region=tierMask(frozen,size,size),scale=width/size;
  let isolated=0,fallback=0;
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const i=y*size+x,cx=Math.min(width-1,Math.floor((x+.5)*scale)),cy=Math.min(height-1,Math.floor((y+.5)*scale)),centre=cy*width+cx,owner=padded.owner[centre];
    if(owner<0)continue;
    const label=frozen.region[owner],island=frozen.chart[owner];
    // Even an unused output texel gets an original owner, never a neighbour's
    // generated gutter. Occupied output masks remain the frozen source masks.
    if(!occupied[i]){chart[i]=island;region[i]=label;}
    const sum=[0,0,0,0];let weight=0,foreign=false;
    for(let sy=Math.floor(y*scale);sy<Math.ceil((y+1)*scale);sy++)for(let sx=Math.floor(x*scale);sx<Math.ceil((x+1)*scale);sx++){
      const j=sy*width+sx,donor=padded.owner[j];
      if(donor<0||frozen.chart[donor]!==island||frozen.region[donor]!==label){foreign=true;continue;}
      const area=(Math.min(sx+1,(x+1)*scale)-Math.max(sx,x*scale))*(Math.min(sy+1,(y+1)*scale)-Math.max(sy,y*scale)),a=rgba[donor*4+3]/255;
      for(let k=0;k<3;k++)sum[k]+=rgba[donor*4+k]*a*area;sum[3]+=a*area;weight+=area;
    }
    if(weight&&sum[3])for(let k=0;k<3;k++)out[i*4+k]=Math.round(sum[k]/sum[3]);
    else {rgba.copy(out,i*4,owner*4,owner*4+3);fallback++;}
    out[i*4+3]=weight?Math.round(255*sum[3]/weight):rgba[owner*4+3];isolated+=Number(foreign);
  }
  const final=padCharts(out,size,size,{occupied,chart,region});
  return{rgba:final.rgba,report:{sourceSize:[width,height],size,isolatedPixels:isolated,fallbackPixels:fallback,sourcePaddingRadius:padded.radius,tierPaddingRadius:final.radius,method:'original chart/region area filter in premultiplied alpha; original texel ties; independent padding before and after resize'}};
}

export async function encodeTier(rgba,width,height,size,{alpha=false,png=false,frozen}={}) {
  const sharp=getSharp();dims(rgba,width,height);
  // libvips sharp resizes with premultiplied alpha internally. Keeping alpha
  // through resize is essential; removing it before this point creates fringes.
  const surface=frozen?resizeSurface(rgba,width,height,size,frozen):null;
  const resized=surface?.rgba??await sharp(rgba,{raw:{width,height,channels:4}}).resize(size,size,{kernel:'lanczos3'}).raw().toBuffer();
  const image=sharp(resized,{raw:{width:size,height:size,channels:4}});
  return{raw:resized,bytes:alpha||png?await image.png().toBuffer():await image.removeAlpha().jpeg({quality:90,chromaSubsampling:'4:4:4'}).toBuffer(),mimeType:alpha||png?'image/png':'image/jpeg',surface:surface?.report};
}

export async function cleanOwnerLogo(bytes,size=512) {
  if(![256,512].includes(size))throw Error('NQOCQ2 logo size');const sharp=getSharp(),{data,info}=await sharp(bytes).ensureAlpha().raw().toBuffer({resolveWithObject:true});
  const cleaned=logoAlpha(data,info.width,info.height),canvasHeight=Math.round(size*.075/.105),scale=Math.min(size/info.width,canvasHeight/info.height),artWidth=Math.round(info.width*scale),artHeight=Math.round(info.height*scale),resized=await sharp(cleaned,{raw:{width:info.width,height:info.height,channels:4}}).resize(artWidth,artHeight).raw().toBuffer(),reference=await sharp(data,{raw:{width:info.width,height:info.height,channels:4}}).resize(artWidth,artHeight).raw().toBuffer();
  let sum=0,count=0;for(let i=0;i<artWidth*artHeight;i++)if(resized[i*4+3]===255){sum+=deltaE2000(rgbToLab(...resized.subarray(i*4,i*4+3)),rgbToLab(...reference.subarray(i*4,i*4+3)));count++;}
  const aspectErrorPct=100*Math.abs(((artWidth/size*.105)/(artHeight/canvasHeight*.075))/(info.width/info.height)-1);if(!count||sum/count>3||aspectErrorPct>.5)throw Error('NQOCQ2 logo fidelity');
  const top=Math.floor((canvasHeight-artHeight)/2),left=Math.floor((size-artWidth)/2),png=await sharp(resized,{raw:{width:artWidth,height:artHeight,channels:4}}).extend({top,bottom:canvasHeight-artHeight-top,left,right:size-artWidth-left,background:{r:0,g:0,b:0,alpha:0}}).png().toBuffer();
  return{png,width:size,height:canvasHeight,metrics:{sourceSha256:hash(bytes),sha256:hash(png),aspectErrorPct,meanDeltaE00:sum/count,opaquePixels:count,artSize:[artWidth,artHeight],padding:[left,top,size-artWidth-left,canvasHeight-artHeight-top],physicalM:[.105,.075],provenance:'owner-permitted school logo 14/11/2026',method:'border-connected background flood only; original RGB retained; enclosed whites retained; premultiplied-alpha resize'}};
}
