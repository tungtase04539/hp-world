// Conform the photographed Hến performance one-to-one with the episode clock.
// Wide shots use a registered set plate for the portion covered in the parent.
import fs from 'node:fs';
import path from 'node:path';
import {spawn} from 'node:child_process';
import {createHash} from 'node:crypto';
import {createRequire} from 'node:module';
import {gzipSync,gunzipSync} from 'node:zlib';
import {ffmpeg,sharedRoot} from './session.mjs';
import {edit,smooth} from './post_cut.mjs';
import {wardrobe,costumeFrame} from './post_wardrobe.mjs';
import {buildFfmpegArgs,openEncoder} from '../ffmpeg.mjs';

const sharp=createRequire(path.resolve('server/package.json'))('sharp');
sharp.concurrency(2);
const width=1080,height=1920,size=width*height*3,raw={width,height,channels:3};
const input=path.join(sharedRoot,'jobs-out/HENEP3/hen_tap3_picture_1080x1920.mp4');
const approved='fdcf8f1c90ec011533874f235ba423bff9ef576b9bbaf679a1f6901f9e3315e0';
const hash=createHash('sha256');
for await(const bytes of fs.createReadStream(input))hash.update(bytes);
if(hash.digest('hex')!==approved)throw Error('Sai bản hình HENEP3');
const dir=path.resolve('E/ep3'),sets=path.join(dir,'sets'),takes=path.join(dir,'takes');
const timeline=JSON.parse(fs.readFileSync(path.join(sharedRoot,'promo/hen/ep3/timeline.json')));
const {shots}=edit(timeline);
const choices=process.argv.find(a=>a.startsWith('--shots='))?.slice(8).split(',');
const close={
  scratch:[536,252,1040],trapped:[690,465,1376],bread:[662,208,1520],
  realize:[549,340,944],together:[655,240,944],turn:[488,220,1200],wave:[590,96,1424],
  lane:[540,98,1360],
};
// Follow the shoe-to-mouth tilt. At the bite, the tighter insert keeps both
// the lips and the exposed fingers above the first caption row.
const movement=[
  [2640,630,350,928],[2652,659,342,944],[2663,619,165,1104],[2672,572,191,1104],
  [2677,554,424,864],[2682,538,755,544],[2687,523,816,480],[2692,507,802,480],[2700,470,425,864],
  [2720,406,336,944],[2743,380,137,1136],[2768,305,90,1184],
];
function aperture(name,f){
  let v=close[name];
  if(name==='farewell'){
    const t=smooth((f-4346)/69);
    v=[520,180+70*t,1056+64*t];
  }
  if(name==='stepBite'){
    const i=movement.findIndex(row=>row[0]>=f),b=movement[i],a=movement[Math.max(0,i-1)];
    const t=smooth((f-a[0])/Math.max(1,b[0]-a[0]));
    v=a.slice(1).map((x,j)=>x+(b[j+1]-x)*t);
  }
  if(!v)return null;
  const [cx,top,h]=v,hh=Math.round(h/16)*16,w=hh*9/16;
  return {left:Math.max(0,Math.min(width-w,Math.round(cx-w/2))),top:Math.round(top),width:w,height:hh};
}
async function* decode(file,ss,count,saturation=1){
  const child=spawn(ffmpeg,['-nostdin','-v','error','-xerror','-threads','3','-ss',String(Math.max(0,(ss-.1)/30)),'-i',file,
    '-frames:v',String(count),'-an','-filter_threads','2','-vf',(saturation===1?'':'eq=saturation='+saturation+',')+'scale=in_color_matrix=bt709:flags=accurate_rnd','-pix_fmt','rgb24','-f','rawvideo','-'],
    {stdio:['ignore','pipe','inherit']});
  const done=new Promise((ok,fail)=>{child.once('error',fail);child.once('close',ok);});
  let frame=Buffer.allocUnsafe(size),used=0,total=0;
  for await(const chunk of child.stdout){
    for(let off=0;off<chunk.length;){
      const len=Math.min(size-used,chunk.length-off);chunk.copy(frame,used,off,off+len);used+=len;off+=len;
      if(used===size){total++;yield frame;frame=Buffer.allocUnsafe(size);used=0;}
    }
  }
  if(used||total!==count||await done!==0)throw Error('Thiếu khung ở '+file);
}
// Undo the parent's mild vignette when joining native plates. The palette is
// measured on the opaque part of that same frame. Only recover translucent rows.
const gain=new Float32Array(width*height);
const inner=.24*width,span=.70*height-inner,dy=.04*height,aa=span*span-dy*dy;
for(let y=0;y<height;y++){
  const yy=y+.5-.35*height,bb=2*(inner*span+yy*dy);
  for(let x=0;x<width;x++){
    const xx=x+.5-.48*width,cc=inner*inner-xx*xx-yy*yy;
    const t=Math.min(1,Math.max(0,(-bb+Math.sqrt(Math.max(0,bb*bb-4*aa*cc)))/(2*aa)));
    gain[y*width+x]=1/(1-.23*t);
  }
}
function restore(frame,maxY){
  const palette=[0,0,0],row=1348;
  for(let x=32;x<width;x+=64)for(let c=0;c<3;c++)palette[c]+=frame[(row*width+x)*3+c]/17;
  for(let y=0;y<maxY;y++){
    const q=((y+.5)/height-.63)/.37;
    const alpha=q<=.1?Math.max(0,1.3*q):.13+(q-.10)*.87/.09,base=1/(1-alpha);
    let j=y*width*3;
    for(let x=0;x<width;x++){
      const g=gain[y*width+x],k=base*g,d=alpha*k;
      frame[j]=Math.min(255,Math.max(0,frame[j]*k-palette[0]*d-13*(g-1)+.5));j++;
      frame[j]=Math.min(255,Math.max(0,frame[j]*k-palette[1]*d-17*(g-1)+.5));j++;
      frame[j]=Math.min(255,Math.max(0,frame[j]*k-palette[2]*d-23*(g-1)+.5));j++;
    }
  }
}
function join(source,set,shift,mask){
  const lower=1296,overlap=44;
  for(let y=0;y<lower-shift;y++){
    const old=y+shift,mix=Math.min(1,(lower-old)/overlap);
    let dst=y*width*3,src=old*width*3;
    if(!mask&&mix===1){source.copy(set,dst,src,src+width*3);continue;}
    for(let x=0;x<width;x++){
      // Bring only Hến's side of the original two-shot into the new blocking.
      // The photographed grandfather has coverage in front of that layer.
      let a=mix;
      if(mask)a*=smooth((x-468)/95)*(1-mask[y*width+x]/255);
      for(let c=0;c<3;c++,dst++,src++)set[dst]+=(source[src]-set[dst])*a;
    }
  }
  return set;
}
const names=choices??['arrival','children','grand','scratch','trapped','bread','stepBite','turn','wave','realize','wait','smile','together','lane','watch','farewell'];
const selected=shots.filter(s=>!s.source&&names.includes(s.name));
if(new Set(names).size!==selected.length)throw Error('Tên lượt quay Hến không có trong bàn dựng');
const longPortraits=new Set(['trapped','bread']);
let dress;
if(selected.some(s=>longPortraits.has(s.name))){
  const turn=JSON.parse(gunzipSync(fs.readFileSync(path.join(sets,'turn.json.gz'))));
  for await(const photo of decode(input,costumeFrame,1)){
    restore(photo,1296);dress=await wardrobe(sharp,photo,turn);
  }
}
for(const s of selected){
  const record=JSON.parse(gunzipSync(fs.readFileSync(path.join(sets,s.name+'.json.gz'))));
  const count=s.end-s.start,cropOnly=['scratch','realize','stepBite'].includes(s.name);
  const src=decode(input,s.start,count,s.beat==='19'?1/.84:1),plate=cropOnly?null:decode(path.join(sets,s.name+'.mp4'),0,count);
  const stem=path.join(takes,s.name),temp=stem+'.partial.mp4';
  const args=buildFfmpegArgs({width,height,fps:30,crf:15,preset:'veryfast',out:temp});
  args.splice(args.indexOf('image2pipe'),5,'rawvideo','-pixel_format','rgb24','-video_size',width+'x'+height,'-framerate','30');
  args.splice(-1,0,'-video_track_timescale','15360');
  const sink=openEncoder(args,{bin:ffmpeg});
  record.pictureSource={sha256:approved,start:s.start,end:s.end};
  try{
    for(const v of record.frames){
      const f=v.f,gate=aperture(s.name,f),parent=(await src.next()).value;
      restore(parent,gate&&cropOnly?gate.top+gate.height:1296);
      let image=parent;
      const shift=Math.round(.045*height*(1.018+.018*smooth((f-s.start)/(count-1))));
      if(plate){
        const set=(await plate.next()).value;
        if(longPortraits.has(s.name))dress(set,record,f,shift,parent);
        const mask=s.name==='together'?await sharp(path.join(sets,'grandfather',f+'.png')).greyscale().raw().toBuffer():null;
        image=join(parent,set,shift,mask);
      }
      if(gate){
        const extract={...gate,top:gate.top-(plate?shift:0)};
        image=await sharp(image,{raw}).extract(extract).resize(width,height,{kernel:'lanczos3'}).raw().toBuffer();
      }
      // Map stage cheek coordinates through the actual editorial gate.
      for(const person of Object.values(v.people)){
        if(!gate)continue;
        const p=person.face;
        p.x=(p.x*width-gate.left)/gate.width;
        p.y=(p.y*height+shift-gate.top)/gate.height;p.r*=width/gate.width;
      }
      v.picture={sourceFrame:f,shift,gate};
      await sink.write(image);
    }
    if(!(await src.next()).done||plate&&!(await plate.next()).done)throw Error('Khung thừa '+s.name);
  }finally{await sink.finish();}
  fs.renameSync(temp,stem+'.mp4');
  fs.writeFileSync(stem+'.json.gz',gzipSync(JSON.stringify(record)));
  console.log('Khớp hình',s.name,count);
}
