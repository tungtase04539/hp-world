// Inherit a C pose certificate only when every decoded sample of the entire
// beat is unchanged. The patched performances use their own captured bearings.
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {beats,job,read} from './light_inputs.mjs';
function digest(file){
  const hash=createHash('sha256'),buffer=Buffer.allocUnsafe(1024*1024);
  const fd=fs.openSync(file,'r');
  try{
    let count;
    while((count=fs.readSync(fd,buffer,0,buffer.length,null))>0)hash.update(buffer.subarray(0,count));
  }finally{fs.closeSync(fd);}
  return hash.digest('hex');
}

export function repairYaw(yawTable){
  const root=path.resolve('E/repair'),dest=path.join(path.dirname(job),'HENEP2D');
  const name='hen_tap2_picture_1080x1920.mp4',tsv=path.join(dest,'docs/HENEP2D_FRAME_SHA256.tsv');
  const seal=read(path.join(root,'edit/conform.json'));
  const source=fs.readFileSync('docs/HENEP2C_REPORT.md','utf8');
  if(digest(path.join(job,name))!==seal.source||!source.includes(seal.source)||
     digest(path.join(dest,name))!==seal.picture||digest(tsv)!==seal.frames)throw Error('Sai cuộn đối chiếu');
  const frames=fs.readFileSync(tsv,'utf8').trimEnd().split('\n').slice(1).map(r=>r.split('\t'));
  if(frames.length!==4221||frames.some((r,i)=>Number(r[0])!==i))throw Error('Thiếu SHA-256 theo khung');
  const lines=['| Nhịp | Khung | Nguồn | check_yaw |','| --- | --- | --- | --- |'],details=[];
  for(const s of beats){
    let evidence;
    if(['15','16','17'].includes(s.key)){
      const f=path.join(root,'render','b'+s.key+'.json');
      if(digest(f)!==seal.records[s.key])throw Error('Sai phiếu quay '+s.key);
      const measured=yawTable([s],()=>read(f));
      if(!measured.pass)throw Error(measured.table);
      details.push(measured.table);evidence='Góc đo D';
    }else{
      const match=source.split('\n').find(l=>l.startsWith('| '+s.key+' | '+s.start+'–'+(s.end-1)+' |')&&l.endsWith(' | PASS |'));
      if(!match||frames.slice(s.start,s.end).some(r=>r[1]!==r[2]))throw Error('Thiếu chứng nhận C '+s.key);
      evidence='C · SHA-256 từng khung';
    }
    lines.push('| '+[s.key,s.start+'–'+(s.end-1),evidence,'PASS'].join(' | ')+' |');
  }
  return [...lines,'',...details].join('\n');
}
