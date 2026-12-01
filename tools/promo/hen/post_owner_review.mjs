// Review the delivered YUV picture. Color samples use the visible plaster matte
// from the game, with an interior margin to avoid 4:2:0 edge contamination.
import fs from 'node:fs';
import path from 'node:path';
import {createRequire} from 'node:module';
import {execFileSync} from 'node:child_process';
import {PerspectiveCamera,Vector3} from '../../../lib/three.module.js';
import {cut,scratch,city,source,timeline} from './post_yaw.mjs';
import {clockDial,smooth,squarePosition,distantCast,nearCast} from './post_cut.mjs';
import {ffmpeg,ffprobe,sharedRoot} from './session.mjs';

const sharp=createRequire(path.resolve('server/package.json'))('sharp');
const out=path.join(sharedRoot,'jobs-out/HENEP3G'),movie=path.join(out,'hen_tap3_picture_1080x1920.mp4');
const evidence=path.join(scratch,'evidence'),W=1080,H=1920;
const probe=JSON.parse(execFileSync(ffprobe,['-v','error','-count_frames','-show_streams','-of','json',movie]));
const video=probe.streams[0];
const ok=(test,msg)=>{if(!test)throw Error(msg);};
ok(probe.streams.length===1&&video.codec_name==='h264'&&video.pix_fmt==='yuv420p'&&video.width===W&&video.height===H&&
  Number(video.nb_read_frames)===4416&&video.avg_frame_rate==='30/1','Sai thông số bản hình');
const crfs=[];let tail='';
// A split SEI string may cross a file-read boundary.
for await(const chunk of fs.createReadStream(movie)){
  const block=tail+chunk.toString('latin1');
  for(const m of block.matchAll(/\bcrf=(\d+\.\d+)\s/g))if(m.index+m[0].length>tail.length)crfs.push(Number(m[1]));
  tail=block.slice(-32);
}
ok(crfs.length===cut.shots.length&&crfs.every(c=>c<=16),'Thiếu CRF của cuộn');
const decoded=f=>execFileSync(ffmpeg,['-v','error','-nostdin','-threads','2','-ss',String(Math.max(0,(f-.1)/30)),'-i',movie,
  '-frames:v','1','-filter_threads','1','-vf','scale=in_color_matrix=bt709:flags=accurate_rnd','-pix_fmt','rgb24','-f','rawvideo','-'],{maxBuffer:W*H*3+1024});
const shotAt=f=>cut.shots.find(s=>s.start<=f&&f<s.end);
const rgbAt=(buf,x,y)=>{const off=(Math.round(y)*W+Math.round(x))*3;return [...buf.subarray(off,off+3)];};
const median=array=>array.sort((a,b)=>a-b)[array.length>>1];
function hsv(r,g,b){
  const hi=Math.max(r,g,b),lo=Math.min(r,g,b),d=hi-lo;
  const h=d===0?0:hi===r?(g-b)/d:hi===g?2+(b-r)/d:4+(r-g)/d;
  return [(h*60+360)%360,hi?d/hi:0,hi/255];
}
const wall=[];
for(const frame of [150,'dayTheatre',1800,2850,3930,4110]){
  const stem=path.join(evidence,String(frame)),day=frame==='dayTheatre';
  const pic=day?await sharp(stem+'.png').removeAlpha().raw().toBuffer():decoded(frame);
  const {data:mask,info}=await sharp(stem+'-wall.png').extractChannel(0).raw().toBuffer({resolveWithObject:true});
  ok(info.width===W&&info.height===H&&pic.length===W*H*3,'Sai kích thước mẫu vữa '+frame);
  let count=0,xsum=0,ysum=0,sat=0,value=0;
  for(let y=3;y<H-3;y++)for(let x=3;x<W-3;x++){
    const i=y*W+x;
    if(mask[i]!==255||mask[i-3]!==255||mask[i+3]!==255||mask[i-3*W]!==255||mask[i+3*W]!==255)continue;
    const [h,s,v]=hsv(pic[3*i],pic[3*i+1],pic[3*i+2]);
    xsum+=Math.cos(h*Math.PI/180);ysum+=Math.sin(h*Math.PI/180);sat+=s;value+=v;count++;
  }
  ok(count>500,'Thiếu mảng vữa thật ở '+frame);
  wall.push({frame,count,h:(Math.atan2(ysum,xsum)*180/Math.PI+360)%360,s:100*sat/count,v:100*value/count});
}
for(const row of wall.slice(2)){
  row.ratio=row.s/wall[1].s;row.delta=(row.h-wall[1].h+540)%360-180;
  ok(row.ratio>=.7&&Math.abs(row.delta)<=10,'Màu tường ngoài giới hạn ở '+row.frame+' '+JSON.stringify(row));
}
const gpu=city(),normal=new Vector3(...gpu.normal),right=new Vector3(normal.z,0,-normal.x),centre=new Vector3(...gpu.tower);
const midnight=[];
for(const f of [3872,3873,3874]){
  const s=shotAt(f),{r,v}=source(s,f),cfg=r.camera,pic=decoded(f);
  const camera=new PerspectiveCamera(cfg.fov,W/H,.1,10000);camera.position.fromArray(cfg.eye);camera.lookAt(...cfg.site);
  camera.setViewOffset(W,H,0,H*cfg.offset,W,H);camera.updateMatrixWorld(true);
  const zoom=1.018+.018*smooth((f-s.start)/(s.end-s.start-1));
  function response(a){
    const rad=a*Math.PI/180,scores=[];
    for(let i=0;i<45;i++){
      const length=.36+.010*i,pos=centre.clone().addScaledVector(normal,.058).addScaledVector(right,length*Math.sin(rad));
      pos.y+=length*Math.cos(rad);pos.project(camera);
      const x=W*((pos.x+1)/2-(1-1/zoom)*.5)*zoom,y=H*((1-pos.y)/2-(1-1/zoom)*.39)*zoom;
      const [rr,g,b]=rgbAt(pic,x,y);
      scores.push((rr-b)*Math.min(1,Math.max(0,(210-g)/90)));
    }
    return median(scores);
  }
  const bins=Array.from({length:241},(_,i)=>[(i-120)/10,response((i-120)/10)]);
  const max=Math.max(...bins.map(b=>b[1])),top=bins.filter(b=>b[1]>=max*.96);
  const measured=top.reduce((sum,b)=>sum+b[0],0)/top.length;
  midnight.push({f,measured,contrast:max,angles:v.clock.angles,width:v.clock.width,civil:v.clock.civil});
}
const clock=clockDial(timeline);
let bite=0,firstBite,firstSpark,lastSpark,foot=0,extraFoot=0,clockFrames=0,blockingDouble=false;
const captionFaces=[],centres={};
for(const s of cut.shots){
  for(let f=s.start;f<s.end;f++){
    const {r,v,k}=source(s,f);
    ok(r.camera.blocks===0,'Có biển bị chặn trong khung '+f);
    if(['square','gag'].includes(r.camera.zone))ok(r.camera.squareMeshes.front.length===1&&r.camera.squareMeshes.paving.length===1,'Thiếu Nhà hát ở '+s.name);
    if(r.camera.blockingDouble)blockingDouble=true;
    extraFoot=Math.max(extraFoot,v.extraGround);
    for(const [id,p] of Object.entries(v.people)){
      foot=Math.max(foot,p.gap);
      if(p.face.x>.01&&p.face.x<.99&&p.face.y>=.70&&p.face.y<1.01)captionFaces.push({f,id,y:p.face.y});
      if(id==='hen'&&[2580,2640,2660,2687,2850,2880,2940,4110,4170].includes(f))centres[f]=p.face;
    }
    if(v.clock){
      clockFrames++;const expected=clock(k);
      ok(v.clock.angles.every((a,i)=>Math.abs(Math.sin((a-expected.angles[i])*Math.PI/360))<.000001),'Kim sai '+f);
      if(s.name==='late'){
        const [x,y]=v.clock.center,radius=v.clock.width/2;
        ok(x>radius&&x<1-radius&&y>radius*W/H&&y<.70-radius*W/H,'Mặt số ngoài góc người chạy ở '+f);
        if(f===600){
          const runners=Object.values(v.people).map(p=>p.face.x).sort((a,b)=>a-b);
          ok(runners.length===3&&runners[0]>0&&runners[2]<1&&runners.slice(1).every((x,i)=>x-runners[i]>.06),'Ba người chạy che nhau ở f600');
        }
      }
    }
    if(v.bite?.pose===1)bite++;
    if(v.bite?.bitten&&firstBite===undefined)firstBite=f;
    if(v.sparks){firstSpark??=f;lastSpark=f;}
  }
}
const warm=[];
for(const f of [1500,1574,2516,2580,2687,2850,2880,3245,4070,4110,4170]){
  const {v}=source(shotAt(f),f),pic=decoded(f);
  for(const [name,p] of Object.entries(v.people)){
    const {x,y,r,facing}=p.face;
    if(!['hen','ong'].includes(name)||facing<.45||x<.025||x>.975||y<.025||y>.675||r*W<1.8)continue;
    const red=[],green=[],blue=[],rad=Math.max(1,Math.round(r*W*.55)),cx=Math.round(x*W),cy=Math.round(y*H);
    for(let j=-rad;j<=rad;j++)for(let i=-rad;i<=rad;i++)if(i*i+j*j<=rad*rad){
      const [rr,g,b]=rgbAt(pic,cx+i,cy+j);red.push(rr);green.push(g);blue.push(b);
    }
    const rgb=[median(red),median(green),median(blue)];warm.push({f,name,rgb,redMinusBlue:rgb[0]-rgb[2]});
  }
}
const attention=[];
for(const f of [2850,2880,2940,2964]){
  const {r,v}=source(shotAt(f),f);
  let looking=0;
  for(const [i,[id]] of r.camera.roster.entries()){
    const p=squarePosition(id),bearing=Math.atan2(-2-p.x,66.62-p.z)*180/Math.PI;
    if(Math.abs((v.headings[i]-bearing+540)%360-180)<5)looking++;
  }
  attention.push({f,looking,count:r.camera.roster.length});
}
const profiles=[...distantCast,...nearCast].map(s=>s.split('_')[0]),neighbours=[];
for(const name of ['festival','count','alarm','trapped','turn','wave','countLead','countdown','together','lane','watch','farewell']){
  const shot=cut.shots.find(s=>s.name===name),{r}=source(shot,shot.start);
  const [x,,z]=r.camera.eye;
  const cast=r.camera.roster.map(([i,v,tint,scale,phase])=>({...squarePosition(i),face:profiles[v],tint,scale,phase}))
    .filter(a=>Math.hypot(a.x-x,a.z-z)<18);
  let pairs=0,repeatedFace=0,identical=0;
  for(let i=0;i<cast.length;i++){
    const a=cast[i];
    ok(a.scale>=.95&&a.scale<=1.05,'Tỉ lệ cư dân '+name);
    for(let j=i+1;j<cast.length;j++){
      const b=cast[j];if(Math.hypot(a.x-b.x,a.z-b.z)>1.5)continue;
      pairs++;
      if(a.face===b.face){repeatedFace++;if(a.tint===b.tint)identical++;}
      ok(a.phase!==b.phase,'Pha trùng '+name);
    }
  }
  neighbours.push({name,people:cast.length,pairs,repeatedFace,identical});
}
const roof={x:386,y:679,w:308,h:134},fire=[];
for(const f of [3891,3941,3954,4017]){
  const stem=path.join(scratch,'fire-reference','fireworks-'+f);
  const [lit,unlit]=await Promise.all([stem+'.png',stem+'-unlit.png'].map(p=>sharp(p).removeAlpha().raw().toBuffer()));
  const rgb=[0,0,0],facade=[0,0,0],sky=[],white=[0,0],samples=[0,0];let wallSamples=0;
  for(let y=0;y<H;y+=2)for(let x=0;x<W;x+=2){
    const i=(y*W+x)*3;
    if(y<650)sky.push(.2126*lit[i]+.7152*lit[i+1]+.0722*lit[i+2]);
    if(x>=roof.x&&x<roof.x+roof.w&&y>=roof.y&&y<roof.y+roof.h){
      for(let k=0;k<3;k++)rgb[k]+=lit[i+k]-unlit[i+k];samples[0]++;
      if(Math.max(...lit.subarray(i,i+3))>=250)white[0]++;
    }
    if(x>=350&&x<730&&y>=830&&y<995){
      for(let k=0;k<3;k++)facade[k]+=lit[i+k]-unlit[i+k];
      wallSamples++;
    }
    if(Math.min(lit[i],lit[i+1],lit[i+2])>=245)white[1]++;
    samples[1]++;
  }
  fire.push({f,skyMedian:median(sky),roofClipped:white[0]/samples[0],neutralWhite:white[1]/samples[1],
    roofDelta:rgb.map(v=>v/samples[0]),facadeDelta:facade.map(v=>v/wallSamples)});
}
// Select by decoded frame index, independently of the timestamp seeks used
// to lay out the sheets. Compare the JPEG tiles to their complete source frames.
async function sheetQuality(name,frames,width,height,position){
  const select=frames.map(f=>'eq(n,'+f+')').join('+'),size=width*height*3;
  const pictures=execFileSync(ffmpeg,['-nostdin','-v','error','-threads','3','-i',movie,'-an','-filter_threads','2',
    '-vf',`select='${select}',scale=${width}:${height}:flags=lanczos`,'-vsync','0','-pix_fmt','rgb24','-f','rawvideo','-'],
    {maxBuffer:size*frames.length+1024});
  ok(pictures.length===size*frames.length,'Sai số ô '+name);
  let minimum=Infinity;
  for(const [i] of frames.entries()){
    const [left,top]=position(i);
    const jpeg=await sharp(path.join(out,name)).extract({left,top,width,height}).raw().toBuffer();
    let error=0;const start=i*size;
    for(let j=0;j<size;j+=3){
      const difference=.2126*(pictures[start+j]-jpeg[j])+.7152*(pictures[start+j+1]-jpeg[j+1])+.0722*(pictures[start+j+2]-jpeg[j+2]);
      error+=difference*difference;
    }
    minimum=Math.min(minimum,10*Math.log10(255*255*width*height/error));
  }
  return {samples:frames.length,minimum};
}
const sheets={
  contact:await sheetQuality('hen_tap3_contact.jpg',Array.from({length:59},(_,i)=>75*i),144,256,i=>[22+i%10*160,82+Math.floor(i/10)*295]),
  after:await sheetQuality('before_after.jpg',[5,20,33,60,68,88,96,125,131,139].map(s=>30*s),207,368,i=>[235+i%5*444,102+Math.floor(i/5)*438])
};
const checks={wall,midnight,firstBite,bite,firstSpark,lastSpark,clockFrames,foot,extraFoot,captionFaces,centres,warm,attention,neighbours,fire,sheets,blockingDouble,crfs,albedo:gpu.albedo};
const jaws=JSON.parse(fs.readFileSync(path.join(scratch,'caption-faces.json')));
const originals=cut.shots.filter(s=>!s.source);
ok(jaws.length===originals.length&&originals.every(s=>jaws.some(row=>row.name===s.name&&row.bottom<.70)),'Kiểm hàm theo toàn bộ cảnh gốc');
checks.lowestJaw=jaws.reduce((a,b)=>a.bottom>b.bottom?a:b);
fs.writeFileSync(path.join(scratch,'owner-checks.json'),JSON.stringify(checks,null,2));
ok(midnight.every(m=>m.contrast>25&&Math.abs(m.measured-(m.f===3872?-6:0))<1.6)&&midnight[1].angles.every(a=>a===0),'Khung XII '+JSON.stringify(midnight));
ok(bite===1&&firstBite===2687&&firstSpark===3891&&foot<.003&&extraFoot<.003,'Mốc diễn hoặc tiếp đất');
ok(lastSpark<4110,'Pháo còn sáng ở đoạn kết');
ok(!captionFaces.length,'Khuôn mặt lọt vào phụ đề '+JSON.stringify(captionFaces.slice(0,4)));
ok(warm.length&&warm.every(s=>s.redMinusBlue>=18),'Vùng má '+JSON.stringify(warm));
ok(attention.at(-1).looking===attention.at(-1).count,'Hướng đám đông');
ok(neighbours.every(s=>s.repeatedFace===0),'Hai hàng xóm trùng mẫu nhân vật');
ok(fire.every(s=>s.skyMedian<50&&s.roofClipped<.015&&s.neutralWhite<.015),'Phơi sáng pháo hoa');
ok(Object.values(sheets).every(sheet=>sheet.minimum>35),'Ô ảnh không khớp khung MP4');
console.log(JSON.stringify({frames:video.nb_read_frames,bite:firstBite,midnight,wall,attention,fire,blockingDouble}));
