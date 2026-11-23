// Resolve calibrated photo angles against the approved per-frame F sidecars.
// The double's rig never supplies head/hip/torso bearings to the H audit.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {gunzipSync,gzipSync} from 'node:zlib';
import {sharedRoot} from './session.mjs';
import {edit} from './post_cut.mjs';
const stage=path.resolve('E/ep3'),source=path.join(sharedRoot,'promo/hen/ep3/src/HENEP3F_takes');
const parent='fdcf8f1c90ec011533874f235ba423bff9ef576b9bbaf679a1f6901f9e3315e0';
const records=new Map();
const read=file=>JSON.parse(gunzipSync(fs.readFileSync(file)));
const modulo=(n,m)=>((n%m)+m)%m;
function approvedAngle(name,frame){
  if(!records.has(name))records.set(name,read(path.join(source,name+'.json.gz')));
  const r=records.get(name),p=r.frames[frame-r.start];
  if(r.pictureSource?.sha256!==parent||p?.f!==frame||p.picture.sourceFrame!==frame)throw Error('Sai khung Hến '+name+' '+frame);
  return p;
}
export function checkPhotoAngle(shot,f,picture){
  const angle=shot==='wave'?'turn':shot;
  const photographed=shot==='wave'&&f>=2858?2769+modulo(f-2769,84):f;
  if(picture.angle!==angle||picture.sourceFrame!==photographed)throw Error('Sai pha bản diễn '+f);
  const source=approvedAngle(angle,photographed);
  if(!Array.isArray(picture.quad)||picture.quad.length!==4||!picture.quad.flat().every(Number.isFinite))throw Error('Thiếu phép chiếu '+f);
  if(picture.visible){
    const area=q=>q.reduce((sum,[x,y],i)=>{const [u,v]=q[(i+1)%4];return sum+x*v-y*u;},0);
    if(!(area(picture.quad)<0))throw Error('Đảo hướng bản diễn '+f);
  }
  if(shot==='stepBite')approvedAngle('turn',2769+modulo(f-2769,84));
  return {frame:photographed,gate:source.picture.gate};
}
function prepare(){
  const {shots}=edit(JSON.parse(fs.readFileSync(path.join(sharedRoot,'promo/hen/ep3/timeline.json'))));
  for(const shot of shots.filter(s=>!s.source)){
    const name=shot.name;
    const night=path.join(stage,'g-sets-night',name,'take.json.gz');
    const r=read(fs.existsSync(night)?night:path.join(stage,'g-sets',name,'take.json.gz'));
    if(r.camera.cast.includes('hen')){
      const rendered=path.join(stage,'restored',name+'.json');
      const markers=fs.existsSync(rendered)?JSON.parse(fs.readFileSync(rendered)):null;
      if(!markers&&r.frames.some(v=>v.layer.pixels))throw Error('Thiếu ảnh diễn '+name);
      r.camera.cast=r.camera.cast.filter(id=>id!=='hen');
      delete r.camera.blockingDouble;
      r.pictureSource={sha256:parent,start:r.start,end:r.end};
      for(const [i,v] of r.frames.entries()){
        const m=markers?.[i],sourceFrame=m?.angleFrame??v.f,angle=m?.angle??name;
        if(m&&(m.f!==v.f||m.performanceFrame!==v.f))throw Error('Lệch đồng bộ '+v.f);
        delete v.actors.hen;delete v.people.hen;
        const trace=approvedAngle(angle,sourceFrame);
        v.picture={angle,sourceFrame,gate:trace.picture.gate,quad:v.layer.quad,visible:(m?.pixels??0)>0};
        checkPhotoAngle(name,v.f,v.picture);
      }
    }
    fs.writeFileSync(path.join(stage,'takes',name+'.json.gz'),gzipSync(JSON.stringify(r)));
  }
}
if(path.resolve(process.argv[1]??'.')===fileURLToPath(import.meta.url))prepare();
