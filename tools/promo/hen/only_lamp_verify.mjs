// Verify the picture at phone scale as well as the actual rig and circuit traces.
import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {ffmpeg,sharedRoot} from './session.mjs';
import {inputs} from './session_b.mjs';
import {onlyLampCut,originalFrame,memoryFrame,expectedCast} from './only_lamp_cut.mjs';
import {checkBeat} from './check_yaw.mjs';
import {frameAt} from './edition_b.mjs';

const dir=path.resolve('E/only-lamp/edit'),job=path.join(sharedRoot,'jobs-out/HENEP2B');
const timeline=JSON.parse(fs.readFileSync(path.join(inputs,'timeline.json'))),beats=onlyLampCut(timeline);
const picture=path.join(job,'hen_tap2_picture_1080x1920.mp4');
const preview=path.join(job,'hen_tap2_preview_with_audio.mp4');
const assert=(ok,msg)=>{if(!ok)throw Error(msg);};
const range=values=>[Math.min(...values),Math.max(...values)];
const rows=[],special={},records=new Map();
const points=(a,b)=>Math.hypot(a[0]-b[0],a[2]-b[2]);
const w=180,h=320;
const pixels=(first,n,movie=picture)=>execFileSync(ffmpeg,['-v','error','-xerror','-threads','3','-ss',String(Math.max(0,(first-.25)/30)),
  '-i',movie,'-an','-frames:v',String(n),'-filter_threads','2','-vf','scale=180:320:flags=area',
  '-f','rawvideo','-pix_fmt','rgb24','pipe:1'],{maxBuffer:n*w*h*3+1024});
function poolAt(rgb){
  const mask=new Uint8Array(w*h),queue=new Int32Array(w*h),pools=[];
  for(let i=0;i<mask.length;i++){
    const [r,g,b]=rgb.subarray(i*3,i*3+3);
    mask[i]=Number(r>78&&r>g*1.09&&g>b*1.16);
  }
  for(let i=0;i<mask.length;i++){
    if(!mask[i])continue;
    let used=1,lo=w,hi=0,top=h,bottom=0;queue[0]=i;mask[i]=0;
    for(let j=0;j<used;j++){
      const p=queue[j],x=p%w,y=Math.floor(p/w);lo=Math.min(lo,x);hi=Math.max(hi,x);top=Math.min(top,y);bottom=Math.max(bottom,y);
      for(const q of [x>0?p-1:-1,x<w-1?p+1:-1,p-w,p+w]){
        if(q<0||q>=mask.length||!mask[q])continue;mask[q]=0;queue[used++]=q;
      }
    }
    if(used>=42)pools.push({width:hi-lo+1,height:bottom-top+1,area:used,box:[lo,top,hi,bottom]});
  }
  return pools;
}
for(const s of beats){
  const r=JSON.parse(fs.readFileSync(path.join(dir,s.id+'.json')));records.set(s.key,r);
  const yaw=checkBeat({...s,castAt:f=>expectedCast(s,f,beats)},r);
  assert(yaw.every(v=>v.pass),'check_yaw '+s.key);
  assert(r.frames.every((f,i)=>f.frame===s.start+i&&!f.forbiddenDraws&&!f.intersection),'Sai khung/biển/tiếp xúc '+s.key);
  const people=r.frames.flatMap(f=>Object.values(f.people));
  const sole=Math.max(0,...people.map(p=>p.footError));
  const bottom=Math.max(0,...people.map(p=>p.bottom).filter(b=>b>=0&&b<=1));
  assert(sole<.001&&bottom<=.7001,'Chân/phụ đề '+s.key);
  const reversals=Math.max(0,...yaw.flatMap(a=>[a.hips,a.torso,a.face,a.body].map(v=>v.reversals)));
  rows.push({beat:s.key,start:s.start,end:s.end-1,n:r.frames.length,sole,bottom,reversals,cast:yaw.map(v=>v.id),
    reused:r.frames.filter(f=>originalFrame(s,f.frame)&&!(s.key==='1'&&f.frame<90)).length,
    memory:r.frames.filter(f=>memoryFrame(s,f.frame)).length});
}
function intervals(key,field){
  const r=records.get(key),out=[];
  for(const f of r.frames){const val=field(f);if(val!==out.at(-1)?.val)out.push({from:f.frame,through:f.frame,val});else out.at(-1).through=f.frame;}
  return out;
}
const castPitch=(k,who)=>range(records.get(k).frames.map(f=>f.framing.actors[who].pitch));
special.naPitch=castPitch('4','be_gai');special.meUp=castPitch('5','me');
special.henDown=['10','10b','11'].map(k=>castPitch(k,'hen'));
assert(special.naPitch[1]<-.45&&special.meUp[0]>.12&&special.henDown.every(p=>p[1]<-.45),'Độ cúi ở manh mối hoặc ngõ tối');
special.market=intervals('4',f=>f.framing.k>1.12);
special.meFirst=intervals('5',f=>f.framing.k>0);
special.flicker=intervals('10b',f=>f.framing.k>0);
special.home=intervals('15b',f=>f.framing.k>0);
assert(special.market[1].from===frameAt(28.64)&&special.meFirst[1].from===frameAt(39.25),'Mốc hai manh mối');
assert(special.flicker.length===6&&special.flicker[1].from===frameAt(85.59),'Hai chớp của Hến');
assert(special.home.length===4&&special.home[1].from===frameAt(136.26),'Mốc Đèn Mẹ');
for(const key of ['8','9','10','10b','11','11b','11c','12','14']){
  for(const f of records.get(key).frames.filter(f=>f.framing?.litGrid!=null)){
    const v=f.framing;assert(v.litElsewhere===0&&v.window===0&&v.litGrid===Number(v.k>0),'Mạch điện '+key+'/'+f.frame);
  }
}
const wide=records.get('11'),bytes=pixels(wide.start,wide.frames.length),pools=[];
for(let j=0;j<wide.frames.length;j++){
  const region=poolAt(bytes.subarray(j*w*h*3,(j+1)*w*h*3));
  assert(region.length===1&&region[0].width>=.21*w,'Vũng sáng trên điện thoại '+(wide.start+j));
  pools.push(region[0]);
}
special.wide={degrees:range(wide.frames.map(v=>v.framing.tilt)),width:range(pools.map(p=>p.width)),area:range(pools.map(p=>p.area)),box:pools[0].box};
const hero=wide.frames[0];special.wide.henPx=h*Math.min(hero.people.hen.bottom-hero.framing.actors.hen.crownY,1);
for(const k of ['11b','11c']){
  const r=records.get(k);
  for(const id of ['be_gai','be_trai']){
    const distances=r.frames.map(f=>points(f.people[id].place,f.people.hen.place));
    assert(distances.every((d,i)=>!i||d<=distances[i-1]+.00001),'Trẻ đổi hướng '+k+' '+id);
    (special.approach??={})[k+' '+id]=[distances[0],distances.at(-1)];
  }
}
const last=records.get('15b').frames;
special.heights=Object.fromEntries(['hen','me'].map(id=>[id,range(last.map(f=>f.people[id].bottom-f.framing.actors[id].crownY))]));
special.distance=range(last.map(f=>points(f.people.hen.place,f.people.me.place)));
special.bowAt=last.find(f=>f.framing.actors.me.pitch<=-.45).frame;
special.bow=last.at(-1).framing.actors.me.pitch;
special.headsBehind=Object.fromEntries(['15','15b','16'].map(k=>[k,range(records.get(k).frames.map(f=>f.framing.otherHeads.length))]));
for(const key of ['15','15b','16'])for(const f of records.get(key).frames){
  const v=f.framing;
  assert(v.litElsewhere>0&&v.window>0&&v.otherHeads.length>0&&v.litGrid-v.litElsewhere===Number(v.k>0),'Mạch điện tối hôm sau '+f.frame);
}
assert(special.bow<=-.45&&special.distance[0]>=.35&&special.distance[1]<=.48&&
  Object.values(special.heights).every(v=>v[0]>=.25)&&special.headsBehind['15'][0]>=1,'Bố cục mẹ con');
const blackout=frameAt(59.64),Y=execFileSync(ffmpeg,['-loglevel','error','-ss',String((blackout-1.25)/30),
  '-i',picture,'-frames:v','2','-vf','extractplanes=y','-f','rawvideo','-pix_fmt','gray','-'],{maxBuffer:5e6});
const plane=1080*1920,mean=a=>a.reduce((sum,v)=>sum+v,0)/a.length;
special.blackout=[mean(Y.subarray(0,plane)),mean(Y.subarray(plane))];
assert(Y.length===2*plane&&special.blackout[1]<.55*special.blackout[0],'Cắt điện không đủ rõ');
const tail=pixels(beats.at(-1).end-18,18),luma=[];
for(let j=0;j<18;j++)luma.push(mean(tail.subarray(j*w*h*3,(j+1)*w*h*3)));
assert(luma.at(-1)<1&&luma[0]>25&&luma.every((v,i)=>!i||v<=luma[i-1]+.18),'18 khung tối dần');
special.fade=luma;
// Look for actual light caption strokes introduced by libass, away from the
// opening tag. The silent lamp exchanges must leave the picture clear.
special.captionSamples=[];
for(const [time,spoken] of [[82.10,true],[85.65,false],[125.00,true],[133.50,true],[136.60,false]]){
  const f=frameAt(time),a=pixels(f,1),b=pixels(f,1,preview);
  let top=h,bottom=-1,ink=0;
  for(let i=0;i<w*h;i++){
    const j=i*3;
    if(Math.min(b[j],b[j+1],b[j+2])<=155||b[j]+b[j+1]+b[j+2]-a[j]-a[j+1]-a[j+2]<=215)continue;
    const y=Math.floor(i/w);top=Math.min(top,y);bottom=Math.max(bottom,y);ink++;
  }
  assert(spoken?ink>=60&&top>h*.58&&bottom<h*.79:ink<=3,'Chữ phụ đề ở khung '+f);
  special.captionSamples.push({frame:f,ink,rows:ink?[top,bottom]:[]});
}
fs.writeFileSync(path.join(dir,'checks.json'),JSON.stringify({rows,special},null,2));
console.log(JSON.stringify(special,null,2));
