import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {ffmpeg,ffprobe} from './session.mjs';
import {destination,inputs,liveSha} from './session_b.mjs';
import {makeCut,castAtFrame} from './edition_b.mjs';
import {yawTable} from './check_yaw.mjs';
const dir=path.resolve('E/master'),job=path.resolve('E/finish');
fs.mkdirSync(job,{recursive:true});
const read=file=>JSON.parse(fs.readFileSync(file));
const beats=makeCut(read(path.join(inputs,'timeline.json'))),records=Object.fromEntries(beats.map(s=>[s.key,read(path.join(dir,s.id+'.json'))]));
const revision=liveSha();
for(const s of beats){
  const r=records[s.key];
  if(r.revision!==revision)throw Error('Take uses a different live city '+s.key+' '+r.revision);
  if(r.frames!==s.end-s.start||r.forbiddenDraws||r.crossings||r.worstSole>.006||r.worstBottom>.7001||(s.key==='11'&&r.coatGap>.024))throw Error('Take QA '+s.key+' '+JSON.stringify([r.frames,r.forbiddenDraws,r.crossings,r.worstSole,r.worstBottom,r.coatGap]));
  for(const {frame,actors} of r.yaw)for(const id of castAtFrame(s,frame))if(!actors[id])throw Error('Missing '+id+' frame '+frame);
}
for(const id of ['11','18b','19','19b']){
  const proof=read(path.resolve('E/contacts','b'+id+'.json')),take=records[id];
  if(proof.revision!==revision||proof.frames!==take.frames||proof.crossings||proof.worstSole>.006||
    (id==='11'&&proof.coatGap>.024))throw Error('Contact geometry '+id+' '+JSON.stringify([proof.frames,proof.crossings,proof.coatGap]));
  for(let i=0;i<take.frames;i++)for(const actor of ['hen',id==='11'?'be_gai':'me']){
    const rendered=take.yaw[i].actors[actor],replayed=proof.yaw[i].actors[actor];
    if(rendered.some((v,j)=>Math.abs(v-replayed[j])>.002))throw Error('Contact pose differs from take '+id+' '+i);
  }
}
const checker=yawTable(beats.map(s=>({...s,castAt:f=>castAtFrame(s,f)})),s=>records[s.key]);
fs.writeFileSync(path.join(job,'yaw.md'),checker.table+'\n');
if(!checker.pass)throw Error('check_yaw FAIL');
const run=(...args)=>execFileSync(ffmpeg,['-nostdin','-v','error','-y',...args],{stdio:['ignore','inherit','inherit']});
const probe=(f,args)=>JSON.parse(execFileSync(ffprobe,['-v','error',...args,'-of','json',f],{encoding:'utf8',maxBuffer:4e6}));
const picture=path.join(job,'hen_tap2_picture_1080x1920.mp4'),preview=path.join(job,'hen_tap2_preview_with_audio.mp4'),sheet=path.join(job,'hen_tap2_contact.jpg');
const concat=path.join(job,'cuts.txt');
fs.writeFileSync(concat,beats.map(s=>"file '"+path.join(dir,s.id+'.mp4')+"'\nduration "+((s.end-s.start)/30).toFixed(9)).join('\n')+'\n');
run('-f','concat','-safe','0','-auto_convert','0','-i',concat,'-map','0:v','-an','-c:v','copy','-video_track_timescale','15360','-movflags','+faststart',picture);
const audio=path.join(inputs,'mix.wav'),captions=path.join(inputs,'caps.ass');
const pcm=f=>execFileSync(ffmpeg,['-v','error','-i',f,'-map','0:a:0','-c:a','pcm_s16le','-f','hash','-hash','sha256','-'],{encoding:'utf8'}).trim();
const audioDuration=Number(probe(audio,['-show_format']).format.duration),pictures=beats.at(-1).end;
const extra=Math.max(0,Math.round(audioDuration*30)-pictures);
run('-i',picture,'-i',audio,'-map','0:v','-map','1:a:0','-vf',`tpad=stop_mode=clone:stop=${extra},ass=filename='${captions}'`,
  '-threads','4','-filter_threads','2','-c:v','libx264','-crf','15','-preset','fast','-pix_fmt','yuv420p','-c:a','alac',
  '-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','-video_track_timescale','15360','-movflags','+faststart',preview);
const info=probe(picture,['-show_streams']),pv=probe(preview,['-show_streams']);
for(const [v,count] of [[info.streams[0],pictures],[pv.streams[0],pictures+extra]]){
  if(v.width!==1080||v.height!==1920||v.r_frame_rate!=='30/1'||+v.nb_frames!==count||v.pix_fmt!=='yuv420p'||v.codec_name!=='h264')throw Error('Master stream '+JSON.stringify(v));
}
if(info.streams.length!==1||pv.streams.length!==2||pv.streams[1].codec_name!=='alac'||pcm(audio)!==pcm(preview))throw Error('Audio integrity');
const stamps=probe(picture,['-select_streams','v:0','-show_entries','packet=pts,duration']).packets.sort((a,b)=>a.pts-b.pts);
if(stamps.length!==pictures||stamps.some((p,i)=>p.pts!==512*i||p.duration!==512))throw Error('Discontinuous display clock');
const sample={'1':2.5,'2':7.8,'3':20.0,'4':27.48,'5':41.43,'7':50.9,'10':67.62,'12':72.8,'14':86.8,'16':94.65,'17':107.51,'18b':122.22,'19':126.9,'20b':137.23};
for(const [i,s] of beats.entries()){
  const frame=sample[s.key]!=null?Math.round(sample[s.key]*30):s.sample;
  const vf="scale=216:384:flags=lanczos,pad=224:416:4:0:color=0x172127,drawtext=fontfile=/System/Library/Fonts/Helvetica.ttc:text='"+s.key+"     "+(s.start/30).toFixed(2)+" s':x=10:y=392:fontsize=15:fontcolor=white";
  run('-ss',String(frame/30),'-i',picture,'-vf',vf,'-frames:v','1',path.join(job,'contact-'+String(i).padStart(2,'0')+'.png'));
}
const endLabel="drawtext=fontfile=/System/Library/Fonts/Helvetica.ttc:text='21     Kết hình':fontsize=19:fontcolor=white:x=1360:y=1425,drawtext=fontfile=/System/Library/Fonts/Helvetica.ttc:text='140,37 s · 0 khung':fontsize=15:fontcolor=0xaebdc1:x=1360:y=1456";
run('-start_number','0','-i',path.join(job,'contact-%02d.png'),'-vf','tile=7x4:color=0x172127,'+endLabel,'-frames:v','1','-q:v','2',sheet);
const seconds=Object.values(records).reduce((n,s)=>n+s.seconds,0);
for(const f of [picture,preview,sheet])fs.copyFileSync(f,path.join(destination,path.basename(f)));
fs.writeFileSync(path.join(job,'audit.json'),JSON.stringify({pictures,extra,audioDuration,pcm:pcm(audio),seconds,checker:checker.pass,revision:records['1'].revision},null,2));
