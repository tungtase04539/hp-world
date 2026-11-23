// A repeated horizontal image has the same oriented edges at a fixed offset.
// Run the detector on the encoded crowd takes and on a known doubled control.
import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {createRequire} from 'node:module';
import {cut,source,scratch} from './post_yaw.mjs';
import {ffmpeg,sharedRoot} from './session.mjs';
const sharp=createRequire(path.resolve('server/package.json'))('sharp');
const movie=path.join(sharedRoot,'jobs-out/HENEP3F/hen_tap3_picture_1080x1920.mp4');
const w=270,h=480,size=w*h;
const samples=[];
for(const s of cut.shots){
  const {r}=source(s,s.start);
  if(!r.camera.roster.length)continue;
  for(const f of new Set([s.start,Math.floor((s.start+s.end)/2),s.end-1,...[2922,3941,4070,4221].filter(f=>s.start<=f&&f<s.end)]))
    samples.push({f,beat:s.beat,shot:s.name});
}
samples.sort((a,b)=>a.f-b.f);
const select=samples.map(({f})=>'eq(n,'+f+')').join('+');
const frames=execFileSync(ffmpeg,['-v','error','-threads','3','-i',movie,'-filter_threads','2','-vf',`select='${select}',extractplanes=y,scale=270:480:flags=area,format=gray`,
  '-vsync','0','-f','rawvideo','-'],{maxBuffer:(samples.length+1)*size});
if(frames.length!==samples.length*size)throw Error('Thiếu mẫu toàn cảnh');
function repeatScore(y){
  const dx=new Int16Array(size),dy=new Int16Array(size);
  for(let j=w+1;j<size-w-1;j++){dx[j]=y[j+1]-y[j-1];dy[j]=y[j+w]-y[j-w];}
  let best={ncc:-1};
  for(let offset=54;offset<=163;offset++)for(const vertical of [-1,0,1]){
    let xy=0,aa=0,bb=0;
    for(let row=34;row<375;row+=4)for(let col=4;col<w-offset-4;col+=3){
      const i=row*w+col,j=i+offset+vertical*w;
      xy+=dx[i]*dx[j]+dy[i]*dy[j];aa+=dx[i]**2+dy[i]**2;bb+=dx[j]**2+dy[j]**2;
    }
    const ncc=xy/Math.sqrt(aa*bb);
    if(ncc>best.ncc)best={ncc,offset,vertical};
  }
  return best;
}
let control;
for(const [i,s] of samples.entries()){
  const frame=frames.subarray(i*size,(i+1)*size);
  Object.assign(s,repeatScore(frame));
  if(s.ncc>.82)throw Error('Khung lặp '+s.f+' '+s.ncc);
  if(s.f===3941){
    const doubled=Buffer.from(frame);
    for(let y=0;y<h;y++)doubled.copy(doubled,y*w+w/2,y*w,y*w+w/2);
    control=repeatScore(doubled);
    if(control.ncc<.995||control.offset!==w/2)throw Error('Mẫu đối chứng lặp');
  }
}
const spill=[];
for(const f of [3891,3941,3954,4017]){
  const prefix=path.join(scratch,'fire-reference','fireworks-'+f);
  const [lit,off]=await Promise.all(['.png','-unlit.png'].map(s=>sharp(prefix+s).removeAlpha().raw().toBuffer()));
  const row={f};
  for(const [name,[x,y,ww,hh]] of Object.entries({facade:[350,830,380,165],crowd:[158,1145,760,352],sky:[0,0,1080,830]})){
    const sum=[0,0,0];let bright=0,loX=1080,loY=1920,hiX=0,hiY=0;
    for(let v=y;v<y+hh;v++)for(let u=x;u<x+ww;u++){
      const i=3*(v*1080+u);let delta=0;
      for(let c=0;c<3;c++){const d=lit[i+c]-off[i+c];sum[c]+=d;delta=Math.max(d,delta);}
      if(delta>=22){bright++;loX=Math.min(loX,u);loY=Math.min(loY,v);hiX=Math.max(hiX,u);hiY=Math.max(hiY,v);}
    }
    row[name]={delta:sum.map(v=>v/(ww*hh)),fraction:bright/(ww*hh),extent:[loX,loY,hiX,hiY]};
  }
  spill.push(row);
}
const wow=spill.find(r=>r.f===3941);
if(!control||Math.max(...wow.facade.delta)<8||Math.max(...wow.crowd.delta)<5||wow.sky.fraction<.10)throw Error('Thiếu ánh pháo trên Nhà hát, cư dân hoặc bầu trời');
fs.writeFileSync(path.join(scratch,'square-checks.json'),JSON.stringify({samples,control,spill},null,2));
console.log(samples.length,'mẫu quảng trường/phố; NCC lớn nhất',Math.max(...samples.map(s=>s.ncc)), 'đối chứng',control.ncc,JSON.stringify(wow));
