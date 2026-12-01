// Locate the published cheek landmarks on each source image, independently of
// the body animation. The output gate then maps that actual patch into the MP4.
import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {cut,source,scratch} from './post_yaw.mjs';
import {ffmpeg,sharedRoot} from './session.mjs';

const refs={scratch:[1574,546,790],trapped:[2516,508,782],bread:[2561,468,548],realize:[3245,566,842],together:[4136,820,772]};
const w=270,h=480,size=w*h*3;
const parent=path.join(sharedRoot,'jobs-out/HENEP3/hen_tap3_picture_1080x1920.mp4');
const picture=path.join(sharedRoot,'jobs-out/HENEP3F/hen_tap3_picture_1080x1920.mp4');
function block(file,start,count){
  return execFileSync(ffmpeg,['-nostdin','-v','error','-threads','3','-ss',String((start-.1)/30),'-i',file,'-frames:v',String(count),
    '-an','-filter_threads','2','-vf','scale=270:480:flags=area:in_color_matrix=bt709','-pix_fmt','rgb24','-f','rawvideo','-'],{maxBuffer:(count+2)*size});
}
function rgb(frame,x,y){
  const left=Math.floor(x),top=Math.floor(y),dx=x-left,dy=y-top,k=3*(top*w+left),next=k+3*w;
  return [0,1,2].map(c=>(1-dy)*((1-dx)*frame[k+c]+dx*frame[k+3+c])+dy*((1-dx)*frame[next+c]+dx*frame[next+3+c]));
}
function template(frame,x,y){
  const samples=[];
  // Include the rim of the glasses and the hairline above the cheek.
  for(let dy=-16;dy<=5;dy+=2)for(let dx=-9;dx<=9;dx+=2)samples.push({dx,dy,v:rgb(frame,x+dx,y+dy)});
  return samples;
}
function match(frame,samples,x,y){
  let least=Infinity,best;
  for(let dy=-4;dy<=4;dy++)for(let dx=-4;dx<=4;dx++){
    let cost=0;
    for(const p of samples){
      const k=3*((y+dy+p.dy)*w+x+dx+p.dx);
      for(let c=0;c<3;c++)cost+=Math.min(55,Math.abs(frame[k+c]-p.v[c]));
      if(cost>least)break;
    }
    if(cost<least){least=cost;best=[x+dx,y+dy];}
  }
  return best;
}
const evidence={};
for(const [name,[ref,xx,yy]] of Object.entries(refs)){
  const shot=cut.shots.find(s=>s.name===name),count=shot.end-shot.start;
  const raw=block(parent,shot.start,count),final=block(picture,shot.start,count);
  if(raw.length!==count*size||final.length!==raw.length)throw Error('Thiếu ảnh má '+name);
  const at=(data,f)=>data.subarray((f-shot.start)*size,(f-shot.start+1)*size);
  const x0=Math.round(xx/4),y0=Math.round(yy/4),sample=template(at(raw,ref),x0,y0);
  const centers=new Map([[ref,[x0,y0]]]);
  for(const dir of [-1,1]){
    let xy=[x0,y0];
    for(let f=ref+dir;f>=shot.start&&f<shot.end;f+=dir){
      xy=match(at(raw,f),sample,...xy);centers.set(f,xy);
    }
  }
  for(let f=shot.start;f<shot.end;f++){
    const [x,y]=centers.get(f),v=source(shot,f).v,{gate}=v.picture;
    const map=(a,b)=>[((a+.5)*4-gate.left)/gate.width,((b+.5)*4-gate.top)/gate.height];
    const [u,t]=map(x,y),a=at(raw,f),b=at(final,f);let dot=0,s1=0,s2=0,avg1=0,avg2=0,n=0;
    for(const p of sample){
      const left=rgb(a,x+p.dx,y+p.dy),[sx,sy]=map(x+p.dx,y+p.dy),right=rgb(b,sx*w-.5,sy*h-.5);
      const l=.2126*left[0]+.7152*left[1]+.0722*left[2],r=.2126*right[0]+.7152*right[1]+.0722*right[2];
      avg1+=l;avg2+=r;s1+=l*l;s2+=r*r;dot+=l*r;n++;
    }
    const correlation=(dot-avg1*avg2/n)/Math.sqrt((s1-avg1**2/n)*(s2-avg2**2/n));
    if(!Number.isFinite(correlation)||correlation<.88)throw Error('Sai ảnh mặt Hến '+f+' '+correlation);
    evidence[f]={x:u,y:t,r:7/gate.width,correlation,source:[4*x,4*y]};
  }
}
fs.writeFileSync(path.join(scratch,'performance.json'),JSON.stringify(evidence));
console.log(Object.keys(evidence).length,'khung chân dung, NCC thấp nhất',Math.min(...Object.values(evidence).map(v=>v.correlation)));
