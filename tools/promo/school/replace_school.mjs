#!/usr/bin/env node
// Remux only the three approved reshoots; the other four shots retain every pixel.
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {schoolShots} from './scene.mjs';

const argv=process.argv.slice(2),arg=(k,d)=>argv.includes(k)?argv[argv.indexOf(k)+1]:d;
const shared='/Users/macstudio/hp-world-work/jobs-out/PROMO_SHARED';
const source=path.resolve(arg('--source','E/base-schoolA_master.mp4'));
const input=path.resolve(arg('--input','E/master-reshoot'));
const out=path.resolve(arg('--out','E/owner/schoolA_PROMOA2_master_2160x2880.mp4'));
const ffmpeg=arg('--ffmpeg',shared+'/bin/ffmpeg'),ffprobe=arg('--ffprobe',shared+'/bin/ffprobe');
const shots=schoolShots(JSON.parse(fs.readFileSync('tools/promo/film_tri_an_30s.json','utf8')));
const changed=new Set(arg('--only','f01_cong_mo,f04_bang_tri_an,f06_anh_lop').split(','));
if([...changed].some(id=>!shots.some(s=>s.id===id)))throw Error('Unknown replacement shot');
const run=(bin,args,timeout=900000)=>execFileSync(bin,args,{encoding:'utf8',timeout,maxBuffer:16*1024*1024});
const probe=file=>JSON.parse(run(ffprobe,['-v','error','-select_streams','v:0','-show_entries','stream=width,height,r_frame_rate,nb_frames,duration,pix_fmt','-of','json',file],60000)).streams[0];
const check=(v,n)=>{if(v.width!==2160||v.height!==2880||v.r_frame_rate!=='60/1'||+v.nb_frames!==n||Math.abs(+v.duration-n/60)>1e-6)throw Error('Wrong master geometry or frame count: '+JSON.stringify(v));};
const hash=file=>createHash('sha256').update(fs.readFileSync(file)).digest('hex');
check(probe(source),1200);
const sourceHash=hash(source),parts=path.join(path.dirname(out),'reshoot-parts');
fs.mkdirSync(parts,{recursive:true});
run(ffmpeg,['-hide_banner','-loglevel','error','-y','-threads','2','-i',source,'-map','0:v:0','-c','copy','-f','segment',
  '-segment_frames',shots.slice(1).map(s=>s.frames[0]).join(','),'-reset_timestamps','1',path.join(parts,'base-%02d.mp4')]);
const rows=shots.map((s,i)=>{
  const replaced=changed.has(s.id),file=replaced?path.join(input,s.id+'.mp4'):path.join(parts,`base-${String(i).padStart(2,'0')}.mp4`);
  const video=probe(file);check(video,s.frames[1]-s.frames[0]);
  let capture=null;
  if(replaced){
    capture=JSON.parse(fs.readFileSync(path.join(input,s.id+'.json'),'utf8'));
    if(capture.status!=='done'||capture.recorded!==+video.nb_frames||capture.errors.length||capture.clockErrors.length||capture.tier!==3||!capture.quality.antialias||!capture.clearance.ok)throw Error('Incomplete capture: '+s.id);
  }
  return {id:s.id,file,frames:s.frames,replaced,video,capture};
});
const list=path.join(parts,'concat.txt');
fs.writeFileSync(list,rows.map(r=>"file '"+r.file.replaceAll("'","'\\''")+"'").join('\n')+'\n');
run(ffmpeg,['-hide_banner','-loglevel','error','-y','-threads','2','-f','concat','-safe','0','-i',list,'-c','copy','-movflags','+faststart',out]);
const video=probe(out);check(video,1200);
run(ffmpeg,['-hide_banner','-loglevel','error','-threads','2','-i',out,'-f','null','-']);
const frameHashes=file=>run(ffmpeg,['-hide_banner','-loglevel','error','-threads','2','-i',file,'-f','framemd5','-']).split('\n').filter(l=>l&&!l.startsWith('#')).map(l=>l.split(',').at(-1).trim());
const before=frameHashes(source),after=frameHashes(out);
if(before.length!==1200||after.length!==1200)throw Error('Decoded frame count differs');
let preservedFrames=0;
for(const row of rows.filter(r=>!r.replaced))for(let i=row.frames[0];i<row.frames[1];i++){
  if(before[i]!==after[i])throw Error('Approved frame changed: '+i);preservedFrames++;
}
const packetHashes=file=>JSON.parse(run(ffprobe,['-v','error','-select_streams','v:0','-show_packets','-show_data_hash','sha256',
  '-show_entries','packet=pts_time,data_hash','-of','json',file],60000)).packets.sort((a,b)=>Number(a.pts_time)-Number(b.pts_time)).map(p=>p.data_hash);
const oldPackets=packetHashes(source),newPackets=packetHashes(out);
if(oldPackets.length!==1200||newPackets.length!==1200)throw Error('Unexpected packet count');
for(const row of rows.filter(r=>!r.replaced))for(let i=row.frames[0];i<row.frames[1];i++){
  if(oldPackets[i]!==newPackets[i])throw Error('Approved encoded packet changed: '+i);
}
const contact=out.replace(/\.mp4$/,'.contact.png');
const frames=Array.from({length:12},(_,i)=>Math.round(i*1199/11));
run(ffmpeg,['-hide_banner','-loglevel','error','-y','-threads','2','-i',out,'-filter_threads','2','-vf',
  "select='"+frames.map(n=>`eq(n,${n})`).join('+')+"',scale=270:360:flags=lanczos,tile=4x3:padding=4:margin=4:color=0x1c2557",'-frames:v','1','-threads','2',contact]);
const meta={version:arg('--version','PROMOA2-v3'),file:out,contact,source,sourceSha256:sourceHash,sha256:hash(out),video,frameRange:[0,1200],inclusiveLastFrame:1199,
  audio:false,decodedAllFrames:true,preservedFrames,preservedFramesPixelExact:true,preservedSourcePacketsExact:true,shots:rows};
const capture=rows.find(r=>r.capture)?.capture;
Object.assign(meta,{tier:capture?.tier,gpu:capture?.gpu,canvas:[video.width,video.height],quality:capture?.quality});
const sidecar=out.replace(/\.mp4$/,'.json');fs.writeFileSync(sidecar,JSON.stringify(meta,null,2)+'\n');
if(argv.includes('--publish')){
  const current=path.join(shared,'schoolA_master.mp4'),previous=path.join(shared,'schoolA_master.prev.mp4');
  if(hash(current)!==sourceHash)throw Error('Shared master changed since source copy; review before replacement');
  if(fs.existsSync(previous)&&hash(previous)!==sourceHash)throw Error('A different previous master already exists');
  if(!fs.existsSync(previous))fs.copyFileSync(current,previous,fs.constants.COPYFILE_EXCL);
  const next=path.join(shared,'schoolA_master.PROMOA2.tmp.mp4');
  fs.copyFileSync(out,next,fs.constants.COPYFILE_EXCL);fs.renameSync(next,current);
  fs.copyFileSync(sidecar,path.join(shared,'schoolA_master.json'));
  const time=new Date().toLocaleString('sv-SE',{timeZone:'Asia/Ho_Chi_Minh'});
  const note=`PROMOA2 COMPLETE ${time} +07 | schoolA_master.mp4: 2160x2880, 60 fps, 1200 frames, 20.000 s; three reshoots replaced; 600 approved frames pixel-exact; C1 unchanged.\n`;
  fs.appendFileSync(path.join(shared,'PROMOA_NOTE.txt'),note);fs.appendFileSync('E/PROGRESS.txt',note);
}
console.log('PROMOA2_MASTER',JSON.stringify({out,video,preservedFrames,sha256:meta.sha256,published:argv.includes('--publish')}));
