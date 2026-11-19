#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {schoolShots} from './scene.mjs';

const args=process.argv.slice(2),arg=(k,f)=>args.includes(k)?args[args.indexOf(k)+1]:f;
const input=path.resolve(arg('--input','E/owner/v1-shots')),version=arg('--version','v1');
const owner=path.resolve(arg('--out','E/owner')),shared='/Users/macstudio/hp-world-work/jobs-out/PROMO_SHARED';
const ffmpeg=arg('--ffmpeg','E/ffmpeg'),ffprobe=arg('--ffprobe',shared+'/bin/ffprobe');
const doc=JSON.parse(fs.readFileSync(arg('--film',new URL('./film_school.json',import.meta.url)),'utf8')),shots=schoolShots(doc);
const probe=file=>JSON.parse(execFileSync(ffprobe,['-v','error','-select_streams','v:0','-show_entries','stream=width,height,r_frame_rate,nb_frames,duration','-of','json',file],{encoding:'utf8',timeout:60000})).streams[0];
const rows=shots.map(shot=>{
  const file=path.join(input,shot.id+'.mp4'),side=JSON.parse(fs.readFileSync(path.join(input,shot.id+'.json'),'utf8')),video=probe(file);
  if(side.status!=='done'||+video.nb_frames!==shot.frames[1]-shot.frames[0]||video.r_frame_rate!=='60/1')throw Error('Incomplete shot: '+shot.id);
  return {file,shot:shot.id,frames:shot.frames,video,sidecar:path.join(input,shot.id+'.json')};
});
const {width,height}=rows[0].video;if(rows.some(r=>r.video.width!==width||r.video.height!==height))throw Error('Mixed dimensions');
fs.mkdirSync(owner,{recursive:true});
const list=path.join(input,'school-concat.txt'),file=path.join(owner,`schoolA_${version}_${width}x${height}.mp4`);
fs.writeFileSync(list,rows.map(r=>"file '"+r.file.replaceAll("'","'\\''")+"'").join('\n')+'\n');
execFileSync(ffmpeg,['-hide_banner','-loglevel','error','-y','-threads','2','-f','concat','-safe','0','-i',list,'-c','copy','-movflags','+faststart',file],{timeout:900000});
const video=probe(file);
if(+video.nb_frames!==1200||+video.duration!==20)throw Error('Segment must contain exactly 1200 frames / 20.000 seconds');
execFileSync(ffmpeg,['-hide_banner','-loglevel','error','-threads','2','-i',file,'-f','null','-'],{timeout:900000});
const contact=file.replace(/\.mp4$/,'.contact.png'),frames=Array.from({length:12},(_,i)=>Math.round(i*1199/11));
const filter="select='"+frames.map(n=>`eq(n,${n})`).join('+')+"',scale=270:360:flags=lanczos,tile=4x3:padding=4:margin=4:color=0x1C2557";
execFileSync(ffmpeg,['-hide_banner','-loglevel','error','-y','-threads','2','-i',file,'-filter_threads','2','-vf',filter,'-frames:v','1','-threads','2',contact],{timeout:900000});
const meta={version,file,contact,video,frameRange:[0,1200],inclusiveLastFrame:1199,audio:false,decodedAllFrames:true,shots:rows};
fs.writeFileSync(file.replace(/\.mp4$/,'.json'),JSON.stringify(meta,null,2)+'\n');
fs.copyFileSync(file,path.join(shared,width>=1620?'schoolA_master.mp4':'schoolA_latest.mp4'));
fs.writeFileSync(path.join(shared,width>=1620?'schoolA_master.json':'schoolA_latest.json'),JSON.stringify(meta,null,2)+'\n');
const time=new Date().toLocaleString('sv-SE',{timeZone:'Asia/Ho_Chi_Minh'});
fs.appendFileSync('E/PROGRESS.txt',`${time} +07 | Published ${file}: 1200 frames, 20.000 s, 60 fps, decoded fully; contact sheet ready.\n`);
console.log('SCHOOL_DELIVERED',JSON.stringify(meta));
