import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {ffmpeg,ffprobe} from './session.mjs';
import {beats,job,previous,scratch,v4,read,timeline} from './light_inputs.mjs';
import {keepKeys,parentPictureHash} from './light_cut.mjs';
import {yawTable} from './check_yaw.mjs';
import {parentYaw,lightYaw} from './light_yaw.mjs';
import {retakeRevision} from './edition_b.mjs';

const edit=path.join(scratch,'edit'),takes=path.join(scratch,'takes');
const pictureName='hen_tap2_picture_1080x1920.mp4',parent=path.join(previous,pictureName);
const hash=f=>createHash('sha256').update(fs.readFileSync(f)).digest('hex');
const run=(...args)=>execFileSync(ffmpeg,['-nostdin','-v','error','-xerror','-y','-threads','4','-filter_threads','2',...args],{maxBuffer:8e6});
const probe=(f,...opts)=>JSON.parse(execFileSync(ffprobe,['-v','error',...opts,'-of','json',f],{maxBuffer:8e6}));
const lf=(id,suffix='.mp4')=>path.join(edit,'b'+id+suffix);
const encode=['-threads','4','-c:v','libx264','-preset','fast','-profile:v','high','-crf','15','-pix_fmt','yuv420p','-color_primaries','bt709','-color_trc','bt709','-colorspace','bt709','-color_range','tv','-video_track_timescale','15360','-movflags','+faststart'];
const seek=f=>Math.max(0,(f-.02)/30).toFixed(8);
const frameHashes=f=>run('-i',f,'-map','0:v:0','-vsync','0','-threads:v','2','-f','framehash','-hash','sha256','-').toString().split('\n').filter(l=>l&&!l.startsWith('#')).map(l=>l.split(',').at(-1).trim());
function concatenate(parts,target){
  if(parts.length===1){fs.copyFileSync(parts[0].file,target);return;}
  const list=target+'.ffconcat';
  fs.writeFileSync(list,parts.map(p=>"file '"+p.file.replaceAll("'","'\\''")+"'\nduration "+(p.count/30).toFixed(9)).join('\n')+'\n');
  run('-f','concat','-safe','0','-auto_convert','0','-i',list,'-map','0:v:0','-an','-c:v','copy','-video_track_timescale','15360','-movflags','+faststart',target);
}
function keep(s,p){
  run('-ss',(p.first/30).toFixed(7),'-i',parent,'-map','0:v:0','-an','-frames:v',String(s.end-s.start),
    '-c:v','copy','-video_track_timescale','15360',lf(s.key));
}
fs.mkdirSync(edit,{recursive:true});
const reportRows=parentYaw();
for(const s of beats.filter(s=>keepKeys.includes(s.key))){
  const p=s.segments[0],r=reportRows.get(s.key);
  if(!r||p.first!==r.first||p.first+s.end-s.start-1!==r.last)throw Error('Thiếu check_yaw cuộn B '+s.key);
  keep(s,p);
}
if(process.argv.includes('--keep-only')){
  const old=frameHashes(parent);
  for(const s of beats.filter(s=>keepKeys.includes(s.key))){
    const first=s.segments[0].first,digests=frameHashes(lf(s.key));
    if(digests.length!==s.end-s.start||digests.some((v,i)=>v!==old[first+i]))throw Error('Khác hình B '+s.key);
  }
  console.log('2741 khung giữ nguyên khớp SHA-256 YUV từng khung.');process.exit(0);
}
const evidence=[],direct=[],replays=[];
for(const s of beats){
  const parts=[];
  for(const p of s.segments){
    const n=p.end-p.start;
    if(p.kind==='keep'){parts.push({file:lf(s.key),count:n});continue;}
    if(p.kind==='render'){
      const src=path.join(takes,'b'+s.key),r=read(src+'.json');
      if(r.revision!==retakeRevision||r.canvas.join('x')!=='1080x1920'||r.tier!==3||!r.gpu.includes('Metal')||
        r.start!==p.start||r.end!==p.end||r.frames.length!==n||r.yaw.length!==n)throw Error('Cuộn mới thiếu hình '+s.key);
      const checked=yawTable([{...s,start:p.start,end:p.end}],()=>r);
      if(!checked.pass)throw Error(checked.table);
      direct.push(checked.table);
      for(const row of r.frames){
        if(row.forbiddenDraws||Object.values(row.people).some(a=>a.footError>.001||(a.bottom>.701&&a.bottom<=1)))throw Error('Bố cục hoặc chân ở '+row.frame);
        if(s.key!=='3'&&s.key!=='15'&&(row.table!=='life_chess-lake'||row.pieces!==32))throw Error('Sai bàn cờ');
      }
      if(s.key==='13b'){
        const graded=lf(s.key,'-ring.mp4');run('-i',src+'.mp4','-vf','eq=saturation=0.79','-an',...encode,graded);parts.push({file:graded,count:n});
      }else parts.push({file:src+'.mp4',count:n});
    }else{
      const src=beats.find(b=>b.key===p.fromKey),offset=p.first-src.start,target=lf(s.key,'-from-'+p.fromKey+'.mp4');
      run('-ss',seek(offset),'-i',lf(src.key),'-frames:v',String(n),'-an','-vf','eq=saturation=0.79',...encode,target);
      // Independently select by decoded display index. Compare every graded frame
      // before compression with the finished replay, including its first and last.
      const stats=lf(s.key,'-from-'+p.fromKey+'.ssim');
      run('-i',lf(src.key),'-i',target,'-filter_complex_threads','2','-filter_complex',
        '[0:v]trim=start_frame='+offset+':end_frame='+(offset+n)+',setpts=PTS-STARTPTS,eq=saturation=0.79[ref];[ref][1:v]ssim=stats_file='+stats,
        '-an','-f','null','-');
      const scores=[...fs.readFileSync(stats,'utf8').matchAll(/All:([\d.]+)/g)].map(m=>Number(m[1]));
      if(scores.length!==n||Math.min(...scores)<=.94)throw Error('Khác hình hồi tưởng '+s.key+' / '+p.fromKey);
      replays.push({beat:s.key,from:p.fromKey,first:p.first,count:n,minimum:Math.min(...scores)});
      parts.push({file:target,count:n});
    }
  }
  if(!keepKeys.includes(s.key))concatenate(parts,lf(s.key));
  evidence.push({beat:s.key,start:s.start,end:s.end,segments:s.segments});
}
const movie=path.join(edit,pictureName),preview=path.join(edit,'hen_tap2_preview_with_audio.mp4');
concatenate(beats.map(s=>({file:lf(s.key),count:s.end-s.start})),movie);
const original=frameHashes(parent),final=frameHashes(movie),count=Math.round(timeline.picture_end*30);
if(final.length!==count)throw Error('Sai số khung');
for(const s of beats){
  const src=s.segments[0],retained=keepKeys.includes(s.key),hashes=retained?original:frameHashes(lf(s.key));
  const first=retained?src.first:0;
  if(!retained&&hashes.length!==s.end-s.start)throw Error('Thiếu hình '+s.key);
  for(let f=s.start;f<s.end;f++)if(final[f]!==hashes[first+f-s.start])throw Error('Ghép khác hình tại '+f);
}
const audio=path.join(v4,'mix.wav'),caps=path.join(v4,'caps.ass');
run('-i',movie,'-i',audio,'-map','0:v','-map','1:a:0','-vf',"ass=filename='"+caps+"'",...encode,'-c:a','alac',preview);
const pcm=f=>run('-i',f,'-map','0:a','-c:a','pcm_s16le','-f','hash','-hash','sha256','-').toString().trim();
if(pcm(audio)!==pcm(preview))throw Error('PCM khác bản ghi v4');
for(const f of [movie,preview]){
  const {streams}=probe(f,'-show_streams'),v=streams[0];
  if(streams.length!==(f===movie?1:2)||v.pix_fmt!=='yuv420p'||v.codec_name!=='h264'||v.width!==1080||v.height!==1920||+v.nb_frames!==count||
    v.r_frame_rate!=='30/1'||v.avg_frame_rate!=='30/1'||v.time_base!=='1/15360')throw Error('Sai định dạng '+f);
  const packets=probe(f,'-select_streams','v:0','-show_entries','packet=pts,duration').packets.sort((a,b)=>a.pts-b.pts);
  if(packets.length!==count||packets.some((p,i)=>p.pts!==512*i||p.duration!==512))throw Error('Nhảy đồng hồ '+f);
}
const views=[5.28,7.9,13.10,19.28,29.34,37.14,45.30,52.38,58.10,61.79,65.07,70.90,80.28,84.58,88.50,93.02,97.5,103.65,112.14,120.48,127.24,132.82,135.41,138.29];
const contact=path.join(edit,'contact');fs.mkdirSync(contact,{recursive:true});
for(const [i,s] of beats.entries()){
  const f=Math.round(views[i]*30);if(f<s.start||f>=s.end)throw Error('Ảnh ngoài nhịp '+s.key);
  const label='CẢNH '+s.key+'    '+s.time.toFixed(2).replace('.',',')+' s';
  const vf="scale=216:384:flags=lanczos,pad=226:423:5:0:color=0x172128,drawtext=fontfile=/System/Library/Fonts/Helvetica.ttc:text='"+label+"':x=10:y=394:fontsize=16:fontcolor=0xffe9c9";
  run('-ss',seek(f),'-i',movie,'-vf',vf,'-frames:v','1',path.join(contact,String(i).padStart(2,'0')+'.png'));
}
const sheet=path.join(edit,'hen_tap2_contact.jpg');
run('-i',path.join(contact,'%02d.png'),'-vf','tile=6x4:color=0x172128','-frames:v','1','-q:v','2',sheet);
fs.writeFileSync(path.join(edit,'evidence.json'),JSON.stringify({count,pcm:pcm(audio),pictureHash:hash(movie),parentHash:parentPictureHash,evidence,replays},null,2));
fs.writeFileSync(path.join(edit,'yaw.md'),lightYaw(yawTable)+'\n\n'+direct.join('\n\n')+'\n');
fs.mkdirSync(job,{recursive:true});
for(const f of [movie,preview,sheet]){
  const target=path.join(job,path.basename(f));fs.copyFileSync(f,target+'.partial');fs.renameSync(target+'.partial',target);
  console.log(path.basename(f),fs.statSync(f).size,hash(f));
}
