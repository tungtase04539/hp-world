// Derive the performing actor from the approved B picture using Apple's local instance matte.
import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import {ffmpeg} from './session.mjs';
import {job,previous,scratch} from './light_inputs.mjs';
import {parentPictureHash} from './light_cut.mjs';
if(!process.env.HPWORLD_GPU_LOCK)throw Error('Vision cần gpulock');
// The C master contains the same decoded B takes. Keep the original geometry
// and foot samples when preparing replacement head textures for the repair.
const repair=process.argv.includes('--from-light'),work=repair?path.resolve('E/repair'):scratch;
const sharp=createRequire(path.resolve('server/package.json'))('sharp'),dir=path.join(work,'actor');
const src=path.join(repair?job:previous,'hen_tap2_picture_1080x1920.mp4');
const expected=repair?'bf2e32d3d636db95dad74319a705873b4d88ce7a01bb5b5684c2cb591d07884c':parentPictureHash;
if(createHash('sha256').update(fs.readFileSync(src)).digest('hex')!==expected)throw Error('Sai cuộn nguồn');
fs.mkdirSync(dir,{recursive:true});
const tool=path.join(dir,'matte');
execFileSync('xcrun',['swiftc','-module-cache-path',path.join(work,'swift-cache'),fileURLToPath(new URL('./light_matte.swift',import.meta.url)),'-o',tool]);
const rows=[
  ...Array.from({length:38},(_,i)=>({name:'walk'+i,frame:1333+i,x:.417,y:.47})),
  {name:'standing',frame:3010,x:.36,y:.43},{name:'side',frame:2889,x:.285,y:.525},{name:'portrait',frame:3794,x:.51,y:.64},
];
if(repair)for(const a of rows){
  if(a.name==='portrait')Object.assign(a,{frame:4017,x:.55,y:.36});
  else a.frame-=55;
}
// In the two-shot the silhouettes touch at the cuff and shoe. This holdout follows
// the seam in that source frame. Coordinates are full-resolution source pixels.
for(const a of rows){
  const name=path.join(dir,a.name+'.png'),raw=path.join(dir,'source.png'),mask=path.join(dir,'mask.png');
  const rgbName=path.join(dir,a.name+'-rgb.png');
  if(fs.existsSync(name)&&fs.existsSync(name+'.json')&&(!repair||fs.existsSync(rgbName))&&JSON.parse(fs.readFileSync(name+'.json')).feet)continue;
  execFileSync(ffmpeg,['-v','error','-y','-threads','2','-ss',String((a.frame-.02)/30),'-i',src,'-frames:v','1',raw]);
  execFileSync(tool,[raw,mask,String(a.x),String(a.y)],{stdio:['ignore','ignore','inherit']});
  const {data,info}=await sharp(mask).ensureAlpha().raw().toBuffer({resolveWithObject:true});
  if(a.name==='standing'){
    const edge=[[0,150],[100,143],[124,147],[145,150],[160,153],[181,158],[203,163],[226,164],[260,165],[378,165],[392,166],[402,170],[420,170]];
    for(let y=0;y<info.height;y++){
      const h=(y-273)*420/1010;
      const j=Math.max(1,edge.findIndex(p=>p[0]>=h)),[y0,x0]=edge[j-1],[y1,x1]=edge[j];
      const stop=182+(x0+(x1-x0)*Math.max(0,Math.min(1,(h-y0)/(y1-y0))))*1010/420;
      for(let x=Math.max(0,Math.ceil(stop));x<info.width;x++)data[(y*info.width+x)*4+3]=0;
    }
  }
  let l=info.width,r=0,t=info.height,b=0;
  for(let y=0;y<info.height;y++)for(let x=0;x<info.width;x++){
    if(data[(y*info.width+x)*4+3]<48)continue;
    l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);b=Math.max(b,y);
  }
  if(l>=r||t>=b)throw Error('Mặt nạ rỗng '+a.name);
  const crop={left:Math.max(0,l-2),top:Math.max(0,t-2),width:r-l+1,height:b-t+1};
  crop.width=Math.min(info.width-crop.left,crop.width+4);crop.height=Math.min(info.height-crop.top,crop.height+4);
  const feet=[];
  if(a.name!=='portrait')for(let x=l;x<=r;x+=6){
    for(let y=b;y>t+(b-t)*.80;y--){
      if(data[(y*info.width+x)*4+3]<80)continue;
      feet.push([(x-crop.left)/crop.width,1-(y-crop.top)/crop.height]);break;
    }
  }
  await sharp(data,{raw:{width:info.width,height:info.height,channels:4}}).extract(crop).png().toFile(name);
  if(repair)await sharp(raw).extract(crop).png().toFile(rgbName);
  fs.writeFileSync(name+'.json',JSON.stringify({...a,crop,feet}));
}
fs.writeFileSync(path.join(dir,'plates.json'),JSON.stringify(rows.map(a=>JSON.parse(fs.readFileSync(path.join(dir,a.name+'.png.json'))))));
