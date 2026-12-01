import fs from 'node:fs';
import path from 'node:path';
import {gunzipSync} from 'node:zlib';
import {sharedRoot} from './session.mjs';
import {edit} from './post_cut.mjs';
import {checkPhotoAngle} from './post_restore_poses.mjs';

export const scratch=path.resolve('E/ep3'),takeDir=path.join(scratch,'takes');
export const timeline=JSON.parse(fs.readFileSync(path.join(sharedRoot,'promo/hen/ep3/timeline.json')));
export const cut=edit(timeline);
export const city=()=>JSON.parse(fs.readFileSync(path.join(takeDir,'city.json')));
const loaded=new Map();
export function take(name){
  if(!loaded.has(name)){
    const file=path.join(takeDir,name+'.json.gz');
    const r=JSON.parse(gunzipSync(fs.readFileSync(file)));
    if(r.frames.length!==r.end-r.start||r.frames.some((v,i)=>v.f!==r.start+i))throw Error('Thiếu khung '+name);
    let angles;
    for(const entry of r.frames){
      if(entry.crowd!==undefined){
        const bytes=Buffer.from(entry.crowd,'base64');
        if(bytes.length!==r.camera.roster.length*2)throw Error('Thiếu hướng diễn viên quần chúng '+name);
        angles=Array.from({length:bytes.length/2},(_,i)=>bytes.readInt16LE(i*2)/100);
      }
      entry.headings=angles;
    }
    loaded.set(name,r);
  }return loaded.get(name);
}
export function source(s,f){
  const r=take(s.source??s.name);
  const k=s.source?s.sourceFrame+f-s.start:f;
  return {r,v:r.frames[k-r.start],k};
}
export function checkPost(checkBeat){
  const bases=city().bases,summary=[],details=[];
  let certified;
  for(const b of cut.beats.filter(b=>b.start<b.end)){
    const yaw=[],expect=[];let inherited=0;
    for(const s of cut.shots.filter(s=>s.beat===b.key)){
      for(let f=s.start;f<s.end;f++){
        const {r,v,k}=source(s,f),angles={...v.actors},ids=[...r.camera.cast];
        if(r.pictureSource){
          if(!certified){
            const parentReport=fs.readFileSync(new URL('../../../docs/HENEP3_REPORT.md',import.meta.url),'utf8');
            certified=new Set([...parentReport.matchAll(/^\| (\d+b?) \| .*?\| PASS ·/gm)].map(m=>m[1]));
          }
          const {gate,sourceFrame}=v.picture;
          const exposure=v.picture.angle?checkPhotoAngle(r.name,k,v.picture).frame:k;
          const originalBeat=cut.beats.find(q=>q.start<=exposure&&q.end>exposure);
          if(!certified.has(originalBeat.key)||sourceFrame!==exposure||r.pictureSource.start!==r.start||r.pictureSource.end!==r.end||
              r.pictureSource.sha256!=='fdcf8f1c90ec011533874f235ba423bff9ef576b9bbaf679a1f6901f9e3315e0'||
              gate&&(!(gate.width>0)||gate.width*16!==gate.height*9))throw Error('Sai nguồn chuyển động '+s.name+' / '+f);
          inherited++;
        }
        if(!v.headings||!r.camera.cast.every(id=>v.actors[id]))throw Error('Thiếu bằng chứng '+s.name);
        for(const [j,[id,variant]] of r.camera.roster.entries()){
          const name=r.camera.zone+'/'+id,bearing=v.headings[j];
          angles[name]=bases[variant].map(off=>bearing+off);
          ids.push(name);
        }
        yaw.push({frame:f,actors:angles});expect.push(ids);
      }
    }
    const rows=checkBeat({...b,castAt:f=>expect[f-b.start]},{beat:b.key,start:b.start,end:b.end,yaw});
    const fails=rows.filter(row=>!row.pass);
    const peak=(prop,k)=>Math.max(0,...rows.map(row=>row[prop][k]));
    summary.push({beat:b.key,frames:yaw.length,actors:rows.length,inherited,reversals:Math.max(...['face','torso','hips','body'].map(k=>peak(k,'reversals'))),
      headChest:peak('torso','span'),failed:fails.map(a=>a.id),pass:!fails.length});
    details.push({beat:b.key,rows});
  }
  fs.writeFileSync(path.join(scratch,'yaw.json'),JSON.stringify(summary,null,2));
  fs.writeFileSync(path.join(scratch,'yaw-actors.json'),JSON.stringify(details));
  return summary;
}
