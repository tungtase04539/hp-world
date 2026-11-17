import fs from 'node:fs/promises';
import path from 'node:path';
import {readGlb,imageBytes} from '../../lib/glb_io.mjs';
import {getSharp} from '../../npc4_lite_rebuild.mjs';
import {texelAnatomy} from '../nqo/anatomy.mjs';
import {prepareBar} from '../nqtag/nqtagbar.mjs';
import {imageRoles,git,R1,need,save,sha256} from './common.mjs';

export function dilate(mask,width,height,radius){
  const out=Uint8Array.from(mask);
  for(let i=0;i<mask.length;i++)if(mask[i]){const x=i%width,y=Math.floor(i/width);for(let dy=-radius;dy<=radius;dy++)for(let dx=-radius;dx<=radius;dx++)if(x+dx>=0&&x+dx<width&&y+dy>=0&&y+dy<height)out[i+dy*width+dx]=1;}
  return out;
}
export function mipLevel(rgba,width,height){
  need(rgba.length===width*height*4&&width>0&&height>0,'mip dimensions');
  const w=Math.max(1,width>>1),h=Math.max(1,height>>1),out=Buffer.alloc(w*h*4);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    let alpha=0,count=0;const rgb=[0,0,0];
    for(let dy=0;dy<Math.min(2,height);dy++)for(let dx=0;dx<Math.min(2,width);dx++){const i=(Math.min(height-1,2*y+dy)*width+Math.min(width-1,2*x+dx))*4,a=rgba[i+3];count++;alpha+=a;for(let k=0;k<3;k++)rgb[k]+=rgba[i+k]*a;}
    const j=(y*w+x)*4;for(let k=0;k<3;k++)out[j+k]=alpha?Math.round(rgb[k]/alpha):0;out[j+3]=Math.round(alpha/count);
  }return{rgba:out,width:w,height:h};
}
export function mipMask(mask,width,height){
  const w=Math.max(1,width>>1),h=Math.max(1,height>>1),out=new Uint8Array(w*h);
  for(let i=0;i<mask.length;i++)if(mask[i])out[Math.min(h-1,Math.floor(Math.floor(i/width)/2))*w+Math.min(w-1,Math.floor((i%width)/2))]=1;
  return out;
}
export function verifyProtectedMips(before,after,mask,width,height){
  need(Number.isInteger(width)&&Number.isInteger(height)&&width>0&&height>0&&before.length===width*height*4&&before.length===after.length&&mask.length===width*height,'protected image dimensions');
  const rows=[];let a={rgba:before,width,height},b={rgba:after,width,height},m=mask,level=0;
  for(;;){let pixels=0,changed=0;const old=[],now=[];
    for(let i=0;i<m.length;i++)if(m[i]){pixels++;old.push(...a.rgba.subarray(i*4,i*4+4));now.push(...b.rgba.subarray(i*4,i*4+4));if([0,1,2,3].some(k=>a.rgba[i*4+k]!==b.rgba[i*4+k]))changed++;}
    rows.push({level,width:a.width,height:a.height,pixels,changed,oldSha256:sha256(Buffer.from(old)),newSha256:sha256(Buffer.from(now)),pass:changed===0});
    if(a.width===1&&a.height===1)break;m=mipMask(m,a.width,a.height);a=mipLevel(a.rgba,a.width,a.height);b=mipLevel(b.rgba,b.width,b.height);level++;
  }return{pass:rows.every(r=>r.pass),method:'RGBA8 premultiplied-alpha 2x2 full mip pyramid; frozen support propagated to every ancestor including 1x1',rows};
}

export async function freezeProtected(out,inputs){
  const sharp=getSharp(),rows=[];let frame;
  for(const row of inputs.files){
    const bytes=await fs.readFile(path.join(out,'preimages',row.path)),glb=readGlb(bytes),roles=imageRoles(glb);
    const {data,info}=await sharp(imageBytes(glb,roles.base)).ensureAlpha().raw().toBuffer({resolveWithObject:true});
    let sleeve=new Uint8Array(info.width*info.height),bar=new Uint8Array(sleeve.length);
    if(/^P[1278]$/.test(row.id)){
      const a=texelAnatomy(glb,info.width,info.height),f=a.arms.right,centre=f.start.map((v,k)=>v+f.down[k]*f.length*.40);
      for(let i=0;i<sleeve.length;i++)if(a.island[i]&&a.right[i]>.5&&a.skin[i]<=.1){
        const d=[a.x[i],a.y[i],a.z[i]].map((v,k)=>v-centre[k]),dot=v=>d.reduce((s,x,k)=>s+x*v[k],0);
        if(Math.abs(dot(f.front))<=.105/2+.008&&Math.abs(dot(f.down))<=.075/2+.008&&dot(f.lateral)>=0&&[a.nx[i],a.ny[i],a.nz[i]].reduce((s,v,k)=>s+v*f.lateral[k],0)>.5)sleeve[i]=1;
      }
      sleeve=dilate(sleeve,info.width,info.height,8);need(sleeve.some(Boolean),'empty protected sleeve '+row.path);
    }
    if(row.id==='P2'){
      const p=await prepareBar(git(['show',R1+':'+row.path]),{frame});frame??=p.frame;
      bar=dilate(p.support,info.width,info.height,4);need(bar.some(Boolean),'empty protected P2 bar');
    }
    const mask=Uint8Array.from(sleeve,(v,i)=>Number(v||bar[i])),file='protected/'+row.id+'_'+row.tier+'.bin';
    await fs.mkdir(path.join(out,'protected'),{recursive:true});await fs.writeFile(path.join(out,file),mask,{mode:0o444});
    const proof=verifyProtectedMips(data,data,mask,info.width,info.height);
    rows.push({path:row.path,id:row.id,tier:row.tier,sourceSha256:row.sha256,width:info.width,height:info.height,file,maskSha256:sha256(mask),sleevePixels:sleeve.reduce((s,v)=>s+v,0),barPixels:bar.reduce((s,v)=>s+v,0),baselineMips:proof});
  }
  const result={schema:'hp.nqocq4-protected-regions/1',authority:'NQOCQ4: Q3 sleeve-logo excluded; approved P2 plain bar retained',rows};
  await save(path.join(out,'protected_regions.json'),result);return result;
}
