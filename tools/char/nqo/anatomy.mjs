import { inspectGLB } from '../../npcm/validate.mjs';
import { writeGlb } from '../../lib/glb_io.mjs';
import { rgbToLab } from '../../npc4_lite_rebuild.mjs';
import { hexRgb } from './texture.mjs';
const dot=(a,b)=>a.reduce((s,v,k)=>s+v*b[k],0),sub=(a,b)=>a.map((v,k)=>v-b[k]),norm=a=>{const l=Math.hypot(...a);return a.map(v=>v/l);};
export function bonesFor(glb){
  const model=inspectGLB(writeGlb(glb));return Object.fromEntries(model.json.nodes.map((n,i)=>[n.name,model.world(i).slice(12,15)]));
}
export function armFrame(bones,side='Right'){
  const start=bones[side+'Arm'],end=bones[side+'ForeArm'],axis=sub(end,start),length=Math.hypot(...axis),down=norm(axis),sign=side==='Right'?-1:1;
  const lateral=norm([sign, -down[0]*sign/down[1],0]);
  // A local tangent toward the front, orthogonal to both arm directions.
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  let front=norm(cross(lateral,down));if(front[2]<0)front=front.map(x=>-x);
  return{start,end,down,lateral,front,length};
}
export function armCoord(p,frame){const delta=sub(p,frame.start);return{t:dot(delta,frame.down)/frame.length,side:dot(delta,frame.lateral),front:dot(delta,frame.front)};}
export function texelAnatomy(glb,width,height){
  const model=inspectGLB(writeGlb(glb)),g=model.json,count=width*height,bones=bonesFor(glb),right=armFrame(bones),left=armFrame(bones,'Left');
  const data={width,height,island:new Uint8Array(count),x:new Float32Array(count),y:new Float32Array(count),z:new Float32Array(count),nx:new Float32Array(count),ny:new Float32Array(count),nz:new Float32Array(count),skin:new Float32Array(count),neck:new Float32Array(count),arm:new Float32Array(count),chest:new Float32Array(count),right:new Float32Array(count),left:new Float32Array(count),bones,arms:{right,left},heightM:0};
  let lo=Infinity,hi=-Infinity;
  for(const node of g.nodes.filter(n=>n.mesh!==undefined))for(const p of g.meshes[node.mesh].primitives){
    const pos=model.accessor(p.attributes.POSITION),uv=model.accessor(p.attributes.TEXCOORD_0),normal=model.accessor(p.attributes.NORMAL),ji=model.accessor(p.attributes.JOINTS_0),jw=model.accessor(p.attributes.WEIGHTS_0),idx=p.indices===undefined?Array.from({length:pos.length/3},(_,i)=>i):model.accessor(p.indices),names=g.skins[node.skin].joints.map(i=>g.nodes[i].name);
    const weights={skin:new Float32Array(pos.length/3),neck:new Float32Array(pos.length/3),arm:new Float32Array(pos.length/3),chest:new Float32Array(pos.length/3),right:new Float32Array(pos.length/3),left:new Float32Array(pos.length/3)};
    for(let i=0;i<pos.length/3;i++){lo=Math.min(lo,pos[i*3+1]);hi=Math.max(hi,pos[i*3+1]);for(let k=0;k<4;k++){const name=names[ji[i*4+k]],w=jw[i*4+k];if(/head|hand/i.test(name))weights.skin[i]+=w;if(name==='neck')weights.neck[i]+=w;if(/(?:Fore)?Arm$/.test(name))weights.arm[i]+=w;if(/^Spine(?:0[12])?$/.test(name))weights.chest[i]+=w;if(name==='RightArm')weights.right[i]+=w;if(name==='LeftArm')weights.left[i]+=w;}}
    for(let t=0;t<idx.length;t+=3){const ids=Array.from(idx.slice(t,t+3)),[ia,ib,ic]=ids,ax=uv[ia*2]*width,ay=uv[ia*2+1]*height,bx=uv[ib*2]*width,by=uv[ib*2+1]*height,cx=uv[ic*2]*width,cy=uv[ic*2+1]*height,den=(by-cy)*(ax-cx)+(cx-bx)*(ay-cy);if(Math.abs(den)<1e-9)continue;
      const x0=Math.max(0,Math.floor(Math.min(ax,bx,cx))),x1=Math.min(width-1,Math.ceil(Math.max(ax,bx,cx))),y0=Math.max(0,Math.floor(Math.min(ay,by,cy))),y1=Math.min(height-1,Math.ceil(Math.max(ay,by,cy)));
      for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){const a=((by-cy)*(x+.5-cx)+(cx-bx)*(y+.5-cy))/den,b=((cy-ay)*(x+.5-cx)+(ax-cx)*(y+.5-cy))/den,c=1-a-b;if(Math.min(a,b,c)<-1e-7)continue;const i=y*width+x;data.island[i]=1;
        for(let k=0;k<3;k++){data[['x','y','z'][k]][i]=a*pos[ia*3+k]+b*pos[ib*3+k]+c*pos[ic*3+k];data[['nx','ny','nz'][k]][i]=a*normal[ia*3+k]+b*normal[ib*3+k]+c*normal[ic*3+k];}
        for(const name of Object.keys(weights))data[name][i]=a*weights[name][ia]+b*weights[name][ib]+c*weights[name][ic];
      }
    }
  }
  data.heightM=hi-lo;data.floor=lo;return data;
}
export function chestBand(a,{shoulderSupplement=false}={}){
  const mask=new Uint8Array(a.island.length),h=a.heightM;
  for(let i=0;i<mask.length;i++)if(a.island[i]&&a.chest[i]>(shoulderSupplement?.10:.40)&&a.skin[i]<.1&&a.z[i]>.015&&a.y[i]>.59*h&&a.y[i]<.79*h&&Math.abs(a.x[i])<.20*h)mask[i]=1;
  return mask;
}
export function p2NavyAllowed(a,i){
  const h=a.heightM,x=a.x[i],y=a.y[i]/h,z=a.z[i],p=[x,a.y[i],z];
  const neck=Math.abs(x)<.10*h&&y>.76&&y<.88;
  const lapels=z>0&&Math.abs(x)<.12*h&&y>.68&&y<.84;
  const patch=x>.01*h&&x<.12*h&&y>.66&&y<.78&&z>.025;
  const r=armCoord(p,a.arms.right),l=armCoord(p,a.arms.left);
  const cuffs=(a.right[i]>.4&&r.t>.52&&r.t<1.03)||(a.left[i]>.4&&l.t>.52&&l.t<1.03);
  return neck||lapels||patch||cuffs;
}
const TABLE={
  P1:[['shirt','#F4F5F2',.55,.87],['trousers','#1E2433',.04,.59]],
  P2:[['blouse','#F4F5F2',.53,.87],['navy','#1F2A55',.55,.88],['trousers','#1E2433',.04,.56]],
  P3:[['gown','#1F2A55',.20,.86],['stole','#7A1E2A',.40,.87],['trousers','#1E2433',.035,.34]],
  P4:[['gown','#1F2A55',.20,.86],['stole','#7A1E2A',.40,.87],['trousers','#1E2433',.035,.34]],
  P5:[['suit','#1E2A3E',.04,.86],['tie','#7A1E2A',.60,.85],['shirt','#F4F5F2',.60,.88]],
  P6:[['aodai','#F5F3EE',.35,.87],['trousers','#F5F3EE',.04,.45]],
};
export function colourRegions(rgba,a,id){
  const count=a.island.length,protectedPixels=new Uint8Array(count),clusters=new Map();
  // Derive skin colours from the face/hands/head seeds. Hair stays protected by
  // its head weights; matching its dark colour globally would erase trousers.
  for(let i=0;i<count;i++)if(a.island[i]&&a.skin[i]>.55){
    protectedPixels[i]=1;const[r,g,b]=rgba.subarray(i*4,i*4+3);
    if(r>100&&r>g+6&&g>b+3&&r-b<135){const lab=rgbToLab(r,g,b),key=lab.map(v=>Math.round(v/5)).join(',');let bin=clusters.get(key);if(!bin)clusters.set(key,bin={count:0,sum:[0,0,0]});bin.count++;for(let k=0;k<3;k++)bin.sum[k]+=lab[k];}
  }
  const skinSeeds=[...clusters.values()].sort((a,b)=>b.count-a.count).slice(0,12).map(c=>c.sum.map(v=>v/c.count));
  for(let i=0;i<count;i++)if(a.island[i]&&!protectedPixels[i]&&(a.neck[i]>.1||a.arm[i]>.2||a.y[i]>.83*a.heightM)){
    const lab=rgbToLab(...rgba.subarray(i*4,i*4+3));if(skinSeeds.some(seed=>Math.hypot(...lab.map((v,k)=>v-seed[k]))<=12))protectedPixels[i]=1;
  }
  const regions=TABLE[id].map(([name,token,min,max])=>({name,token,target:hexRgb(token),lab:rgbToLab(...hexRgb(token)),heightBand:[min,max],mask:new Uint8Array(count)}));
  for(let i=0;i<count;i++)if(a.island[i]&&!protectedPixels[i]&&a.skin[i]<.25){const y=(a.y[i]-a.floor)/a.heightM,lab=rgbToLab(...rgba.subarray(i*4,i*4+3));
    for(const r of regions){if(y<r.heightBand[0]||y>r.heightBand[1]||(id==='P2'&&r.name==='navy'&&!p2NavyAllowed(a,i)))continue;if(Math.hypot(...lab.map((v,k)=>v-r.lab[k]))<=20)r.mask[i]=1;}
  }
  return{regions,protectedPixels,seedCount:skinSeeds.length,skinSeedsLab:skinSeeds};
}
export function projectDecal(a,art,frame,{widthM=.07,heightM=.05,t=.40,centre,normal,front,down,select}={}){
  const overlay=Buffer.alloc(a.island.length*4),footprint=new Uint8Array(a.island.length),pixels=[];
  const center=centre??frame.start.map((v,k)=>v+frame.down[k]*frame.length*t),u=front??frame.front,v=down??frame.down,n=normal??frame.lateral;
  let x0=a.width,y0=a.height,x1=-1,y1=-1;
  for(let i=0;i<footprint.length;i++)if(a.island[i]&&(!select||select(i))){const pos=[a.x[i],a.y[i],a.z[i]],delta=sub(pos,center),sx=dot(delta,u)/widthM+.5,sy=dot(delta,v)/heightM+.5,cos=dot([a.nx[i],a.ny[i],a.nz[i]],n);if(sx<0||sx>1||sy<0||sy>1||cos<=.5||dot(delta,n)<0)continue;
    const x=clampInt(Math.floor(sx*art.width),0,art.width-1),y=clampInt(Math.floor(sy*art.height),0,art.height-1),source=(y*art.width+x)*4;overlay.set(art.rgba.subarray(source,source+4),i*4);footprint[i]=1;pixels.push(i);const tx=i%a.width,ty=Math.floor(i/a.width);x0=Math.min(x0,tx);x1=Math.max(x1,tx);y0=Math.min(y0,ty);y1=Math.max(y1,ty);
  }
  // Area/physical-area avoids overestimating density from disjoint UV charts.
  const texelWidth=Math.sqrt(pixels.length/Math.max(.01,art.height/art.width));
  return{overlay,footprint,metrics:{pixels:pixels.length,texelWidth,physicalM:[widthM,heightM],t,uvBounds:x1>=0?[x0,y0,x1,y1]:null,frame:{center,u,v,normal:n}}};
}
const clampInt=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
