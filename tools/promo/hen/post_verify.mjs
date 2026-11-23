// Read both take sidecars and decoded delivery pixels. Do not infer a pixel
// colour from the light settings or an instance orientation from the script.
import fs from 'node:fs';
import path from 'node:path';
import {spawn,execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {createRequire} from 'node:module';
import {PerspectiveCamera,Vector3} from '../../../lib/three.module.js';
import {cut,city,source,scratch,timeline} from './post_yaw.mjs';
import {clockDial,smooth,squarePosition} from './post_cut.mjs';
import {ffmpeg,sharedRoot} from './session.mjs';

const sharp=createRequire(path.resolve('server/package.json'))('sharp'),out=path.join(sharedRoot,'jobs-out/HENEP3');
const movie=path.join(out,'hen_tap3_picture_1080x1920.mp4'),width=540,height=960;
const projectW=1080,projectH=1920,bytes=width*height*3,buf=Buffer.alloc(bytes),gpu=city(),dialAt=clockDial(timeline);
const names=['hen','ong'],med=a=>a.sort((x,y)=>x-y)[a.length>>1],skin={},continuity=[],audit=[];
const required={'7':['ong'],'8':['hen'],'13':['hen'],'17':['hen'],'22':['ong','hen']};
const openGrandpaCheek=new Set(['grand','wait','smile','together']);
let safe=0,foot=0,extraFoot=0,mindial=Infinity,peakBite=0,firstBurst,firstBite,prevBite=false,shots=0,frame=0,n=0;
const log=(label,x)=>{if(!x)throw Error(label+' · f'+frame);};
const faceAt=(b,actor,p)=>{
  const x=Math.round(p.x*width),y=Math.round(p.y*height),radius=Math.max(1,Math.round(p.r*width*.64));
  // The facial landmark is on the exposed cheek below the glasses. Pick each
  // channel's median in the same disk, without any hue or R–B filtering.
  const v=[[],[],[]];
  for(let j=-radius;j<=radius;j++)for(let i=-radius;i<=radius;i++){
    if(i*i+j*j>radius*radius)continue;const off=((y+j)*width+x+i)*3;
    for(let k=0;k<3;k++)v[k].push(buf[off+k]);
  }
  const rgb=v.map(med),d=rgb[0]-rgb[2],key=b.name+'/'+actor;
  const row=skin[key]??={shot:b.name,actor,frames:0,min:Infinity,max:-Infinity};
  row.frames++;if(d<row.min){row.min=d;row.rgb=rgb;row.f=frame;row.xy=[x*2,y*2];}row.max=Math.max(row.max,d);skin[key]=row;
};
const proc=spawn(ffmpeg,['-v','error','-xerror','-threads','3','-i',movie,'-map','0:v:0','-an','-filter_threads','2','-vf','scale=540:960:flags=area:in_color_matrix=bt709','-pix_fmt','rgb24','-f','rawvideo','pipe:1'],{stdio:['ignore','pipe','inherit']});
const endProc=new Promise(ok=>proc.once('close',ok));
for await(const chunk of proc.stdout){
  for(let off=0;off<chunk.length;){
    const amount=Math.min(bytes-n,chunk.length-off);chunk.copy(buf,n,off,off+amount);n+=amount;off+=amount;if(n<bytes)continue;
    while(frame>=cut.shots[shots].end)shots++;
    const s=cut.shots[shots],{r,v,k}=source(s,frame);
    log(s.name+' · bố cục',r.camera.blocks===0);
    if(r.camera.roster.length){log('Mẫu đế quần chúng '+s.name,Number.isFinite(v.extraGround));extraFoot=Math.max(extraFoot,v.extraGround);}
    for(const a of Object.values(v.people))foot=Math.max(foot,a.gap);
    const mandatory=required[s.beat]??[];
    for(const id of names){
      const p=v.people[id]?.face;
      const present=p&&p.facing>.31&&p.x>.02&&p.x<.98&&p.y>.035&&p.y<.65;
      if(mandatory.includes(id))log('Độ rõ khuôn mặt '+s.name+'/'+id,present&&p.r*projectW*9>=63);
      // Only measurable forward cheeks. The reverse and distant eyelines have
      // too few exposed pixels for this probe. Their shots remain in yaw/feet QA.
      // At the reverse close-up Grandpa is behind Hến. The walking passers
      // and lifted cup also cross his projected cheek in the wider shots.
      const openCheek=id==='ong'?openGrandpaCheek.has(s.name):!['grand','smile'].includes(s.name);
      if(openCheek&&present&&p.r*projectW>=3.25)faceAt(s,id,p);
    }
    if(v.clock){
      const expected=dialAt(k);
      log('Góc kim '+s.name,v.clock.angles.every((a,i)=>Math.abs(Math.sin((a-expected.angles[i])*Math.PI/360))<.000001));
      if(s.name!=='facade')mindial=Math.min(mindial,v.clock.width);
      if(frame>=cut.events.midnight-31&&frame<=cut.events.midnight+17)continuity.push({frame,angles:v.clock.angles,civil:v.clock.civil});
    }
    if(v.bite){peakBite+=v.bite.pose===1?1:0;if(!prevBite&&v.bite.bitten)firstBite=frame;prevBite=v.bite.bitten;}
    if(v.sparks&&firstBurst==null)firstBurst=frame;
    for(let y=Math.ceil(.70*height);y<height;y+=15){
      let lo=255,hi=0;for(let x=2;x<width-2;x+=3){const j=3*(y*width+x),l=.21*buf[j]+.72*buf[j+1]+.07*buf[j+2];lo=Math.min(lo,l);hi=Math.max(hi,l);}
      safe=Math.max(safe,hi-lo);
    }
    frame++;n=0;
  }
}
log('Giải mã đủ khung',(await endProc)===0&&frame===cut.end&&n===0);
log('Tiếp xúc đế giày',foot<.003&&extraFoot<.003);log('Kích thước mặt số',mindial>=.35);
log('Một miếng đúng tiếng cắn',peakBite===1&&firstBite===cut.events.bite);
log('Khung pháo hoa đầu tiên',firstBurst===cut.events.burst);
log('Đúng 12 giờ',continuity.some(v=>v.frame===cut.events.midnight&&v.civil===0&&v.angles.every(a=>a===0)));
const centre=new Vector3(...gpu.tower),normal=new Vector3(...gpu.normal),right=new Vector3(normal.z,0,-normal.x);
async function decodedDial(f){
  const shot=cut.shots.find(s=>f>=s.start&&f<s.end),{r,v}=source(shot,f),data=v.clock;
  const png=execFileSync(ffmpeg,['-v','error','-ss',String((f-.1)/30),'-i',movie,'-frames:v','1','-f','image2pipe','-c:v','png','-'],{maxBuffer:12e6});
  const {data:rgb}=await sharp(png).removeAlpha().raw().toBuffer({resolveWithObject:true});
  const cam=new PerspectiveCamera(shot.name==='dial'?48:51,projectW/projectH,.1,10000);
  cam.position.fromArray(r.camera.eye);cam.lookAt(...r.camera.site);cam.setViewOffset(projectW,projectH,0,projectH*.125,projectW,projectH);cam.updateMatrixWorld(true);
  const zoom=1.018+.018*smooth((f-shot.start)/(shot.end-shot.start-1)),left=(1-1/zoom)*.5,top=(1-1/zoom)*.39;
  function at(angle,radius){
    const a=angle*Math.PI/180,p=centre.clone().addScaledVector(normal,.058).addScaledVector(right,Math.sin(a)*radius);
    p.y+=Math.cos(a)*radius;p.project(cam);
    return [Math.round(((1+p.x)/2-left)*zoom*projectW),Math.round(((1-p.y)/2-top)*zoom*projectH)];
  }
  function score(angle){
    const vals=[];for(let i=0;i<30;i++){
      const [x,y]=at(angle,.36+i*.0095),j=(y*projectW+x)*3;const [red,g,b]=rgb.subarray(j,j+3);
      vals.push((red-b)*Math.min(1,Math.max(0,(220-g)/100)));
    }return med(vals);
  }
  // Measure the painted copper shaft against the black minute hand / cream dial.
  // Score an arc around XII independently of the requested angle.
  const measures=[];for(let i=-120;i<=120;i++){const deg=i/10;measures.push([deg,score(deg)]);}
  const peak=Math.max(...measures.map(a=>a[1])),topBin=measures.filter(a=>a[1]>=peak*.94);
  const angle=topBin.reduce((sum,[a])=>sum+a,0)/topBin.length;
  const [x,y]=at(data.angles[2],.59),j=(y*projectW+x)*3;
  return {f,display:data.civil,rig:data.angles,measured:Number(angle.toFixed(2)),contrast:peak,
    position:[x,y],rgb:[...rgb.subarray(j,j+3)],hash:createHash('sha256').update(rgb).digest('hex'),png};
}
const pictures=[];
for(const f of [cut.events.midnight-30,cut.events.midnight-1,cut.events.midnight,cut.events.midnight+1,cut.events.midnight+17]){
  const {png,...row}=await decodedDial(f);audit.push(row);
  if([cut.events.midnight-1,cut.events.midnight,cut.events.midnight+1].includes(f)){
    const tile=await sharp(png).extract({left:90,top:350,width:900,height:775}).resize(336,289).png().toBuffer();
    pictures.push({input:tile,left:(pictures.length)*346+9,top:14});
  }
}
const labels=audit.slice(1,4).map((row,i)=>`<text x="${i*346+17}" y="332">f${row.f}   ${row.display===0?'00:00:00':'23:59:59'}   ·   ${row.measured}°</text>`).join('');
const ww=1048,hh=350;pictures.push({input:Buffer.from(`<svg width="${ww}" height="${hh}" xmlns="http://www.w3.org/2000/svg"><g fill="#f8ebcf" font-size="18" font-family="Helvetica">${labels}</g></svg>`),left:0,top:0});
fs.mkdirSync(path.join(out,'docs'),{recursive:true});await sharp({create:{width:ww,height:hh,channels:3,background:'#182327'}}).composite(pictures).png().toFile(path.join(out,'docs/HENEP3_MIDNIGHT.png'));
const view=cut.shots.map(s=>{const {r}=source(s,s.start);return {s:s.name,beat:s.beat,extras:r.camera.roster.length,tilt:r.camera.tilt,cast:r.camera.cast};});
const wave=cut.shots.find(s=>s.name==='wave');
function crowdAttention(f){
  const {r,v}=source(wave,f);let aligned=0,max=0;
  for(const [i,[id]] of r.camera.roster.entries()){
    const {x,z}=squarePosition(id),direction=Math.atan2(-2-x,66.62-z)*180/Math.PI;
    const delta=Math.abs((v.headings[i]-direction+540)%360-180);
    if(delta<1)aligned++;
    max=Math.max(max,delta);
  }
  return {f,residents:r.camera.roster.length,aligned,max};
}
const waveStart=crowdAttention(wave.start),waveEnd=crowdAttention(wave.end-1);
const wait=cut.shots.find(s=>s.name==='wait'),arrivalPixels=source(wait,wait.end-1).v.people.hen.face;
const input=path.join(sharedRoot,'promo/hen/ep3'),preview=path.join(out,'hen_tap3_preview_with_audio.mp4');
// Re-render the supplied ASS at source resolution, then compare it to the
// actual encoded preview at the same timestamp every half second.
const stats=path.join(scratch,'subtitle-psnr.txt'),select="select='not(mod(n,15))'",small="scale=360:640:flags=area,setpts=N/(2*TB)";
execFileSync(ffmpeg,['-y','-v','error','-threads','3','-i',movie,'-threads','3','-i',preview,'-filter_complex_threads','2',
  // Libass retains collision placement across overlapping fades. It must see
  // every frame before we sample; skipping the overlap relocates a whole line.
  '-filter_complex',`[0:v]ass=filename='${path.join(input,'caps.ass')}',${select},${small}[expected];[1:v]${select},${small}[actual];[expected][actual]psnr=stats_file='${stats}'`,
  '-an','-f','null','-']);
const levels=[...fs.readFileSync(stats,'utf8').matchAll(/psnr_avg:([\w.]+)/g)].map(m=>m[1]==='inf'?Infinity:Number(m[1]));
const captionMin=Math.min(...levels);
const pcm=file=>execFileSync(ffmpeg,['-v','error','-i',file,'-vn','-ac','1','-ar','12000','-f','s16le','-'],{maxBuffer:6e6});
const a=pcm(path.join(input,'mix.wav')),b=pcm(preview);
let energyA=0,energyB=0,cross=0;
for(let j=0;j<Math.min(a.length,b.length);j+=2){
  const x=a.readInt16LE(j),y=b.readInt16LE(j);energyA+=x*x;energyB+=y*y;cross+=x*y;
}
const audioCorrelation=cross/Math.sqrt(energyA*energyB);
// This shop fascia was partially visible between two residents in the first
// square rushes. Check its native delivery pixels with the episode-2 red test.
const countFrame=cut.shots.find(s=>s.name==='count').start;
const fascia=execFileSync(ffmpeg,['-v','error','-ss',String((countFrame-.1)/30),'-i',movie,'-vf','crop=30:22:290:590',
  '-frames:v','1','-pix_fmt','rgb24','-f','rawvideo','-']);
let fasciaRed=0;
for(let i=0;i<fascia.length;i+=3){
  const red=fascia[i],g=fascia[i+1],b=fascia[i+2];
  if(red>36&&red>g*1.48+6&&red>b*1.4+6)fasciaRed++;
}
const evidence={frames:frame,foot,extraFoot,safe,mindial,firstBurst,peakBite,firstBite,skin:Object.values(skin),clock:audit,cameras:view,
  captionFrames:levels.length,captionMin,audioCorrelation,waveStart,waveEnd,arrivalPixels,fasciaRed};
fs.writeFileSync(path.join(scratch,'checks.json'),JSON.stringify(evidence,null,2));
log('Đo vạch 12 giờ trên MP4',audit.every(row=>Math.abs(row.measured-(row.display===0?0:-6))<1.0&&row.contrast>30));
log('Sắc da Hến',Object.values(skin).filter(a=>a.actor==='hen').every(a=>a.min>=20));
log('Vùng phụ đề',safe<=16);
log('Phụ đề cháy khớp bản ASS',levels.length===Math.ceil(frame/15)&&captionMin>38);
log('Bản phối trọn vẹn và đồng bộ',Math.abs(a.length-b.length)<2400&&audioCorrelation>.97);
log('Cư dân quay một lượt về Hến',waveEnd.aligned===waveEnd.residents&&waveStart.aligned<waveEnd.aligned);
log('Hến vào khung bên bàn cờ',arrivalPixels.x>.15&&arrivalPixels.x<.85&&arrivalPixels.y>.06&&arrivalPixels.y<.62);
log('Mặt biển xa sau đám đông',fascia.length===30*22*3&&fasciaRed===0);
console.log(JSON.stringify({frames:frame,foot,extraFoot,safe,mindial,firstBurst,firstBite,readback:audit.map(r=>[r.f,r.measured]),warmMin:Math.min(...Object.values(skin).filter(p=>p.actor==='hen').map(p=>p.min))}));
