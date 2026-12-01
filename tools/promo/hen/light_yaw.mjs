import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {beats,previous,scratch,read,parentFrames} from './light_inputs.mjs';
import {parentPictureHash} from './light_cut.mjs';

const picture='hen_tap2_picture_1080x1920.mp4';
const hash=file=>createHash('sha256').update(fs.readFileSync(file)).digest('hex');
export function parentYaw(){
  if(hash(path.join(previous,picture))!==parentPictureHash)throw Error('Sai bản hình đối chiếu HENEP2B');
  return parentFrames;
}
// Inherit only certified, contiguous source frames. A new camera cut starts a
// new observation. Changes of saturation do not change any performer's bearing.
export function lightYaw(yawTable){
  const dir=path.join(scratch,'edit'),certificates=parentYaw(),proof=read(path.join(dir,'evidence.json'));
  if(proof.pictureHash!==hash(path.join(dir,picture))||proof.parentHash!==parentPictureHash)
    throw Error('Sai bản hình đối chiếu HENEP2C');
  const lines=['| Nhịp | Khung đầu–cuối | Nguồn đo | check_yaw |','| --- | ---: | --- | --- |'];
  const raw=new Map(),byKey=new Map(beats.map(s=>[s.key,s]));
  function certify(s,first,count){
    if(first<s.start||first+count>s.end)throw Error('Ngoài cuộn '+s.key);
    if(s.segments[0].kind==='keep'){
      const p=s.segments[0],cert=certificates.get(s.key);
      if(p.first!==cert?.first||cert.last-cert.first+1!==s.end-s.start||cert.count!==s.end-s.start)
        throw Error('Thiếu phép đo B '+s.key);
      return 'B'+s.key+' · '+(p.first+first-s.start)+'–'+(p.first+first-s.start+count-1);
    }
    if(!raw.has(s.key))raw.set(s.key,read(path.join(scratch,'takes','b'+s.key+'.json')));
    const src=raw.get(s.key),yaw=src.yaw.slice(first-s.renderStart,first-s.renderStart+count);
    const result=yawTable([{key:s.key,cast:s.cast,start:first,end:first+count}],
      ()=>({beat:s.key,start:first,end:first+count,yaw}));
    if(!result.pass)throw Error(result.table);
    return 'C'+s.key+' · '+first+'–'+(first+count-1);
  }
  for(const [i,s] of beats.entries()){
    const measured=proof.evidence[i];
    if(measured.beat!==s.key||measured.start!==s.start||measured.end!==s.end||
      JSON.stringify(measured.segments)!==JSON.stringify(s.segments))throw Error('Thiếu đối chiếu hình '+s.key);
    const origins=s.segments.map(p=>{
      if(p.kind==='replay'&&!proof.replays.some(r=>r.beat===s.key&&r.from===p.fromKey&&r.first===p.first&&r.count===p.end-p.start&&r.minimum>.94))
        throw Error('Thiếu đối chiếu hồi tưởng '+s.key);
      return certify(byKey.get(p.fromKey),p.kind==='keep'?p.start:p.first,p.end-p.start);
    });
    lines.push('| '+[s.key,s.start+'–'+(s.end-1),origins.join(' / '),'PASS'].join(' | ')+' |');
  }
  return lines.join('\n');
}
