import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {spawn,execFileSync} from 'node:child_process';
import {ffmpeg,ffprobe,sharedRoot} from './session.mjs';
import {inputs} from './session_b.mjs';
import {frameAt,retakeRevision} from './edition_b.mjs';
import {onlyLampCut,originalFrame,memoryFrame,expectedCast,sourceHash} from './only_lamp_cut.mjs';
import {yawTable} from './check_yaw.mjs';

const input='hen_tap2_picture_1080x1920.mp4',out=path.join(sharedRoot,'jobs-out/HENEP2B');
const original=path.join(sharedRoot,'jobs-out/HENEP2F',input);
const edit=path.resolve('E/only-lamp/edit'),takes=path.resolve('E/only-lamp/takes');
fs.mkdirSync(edit,{recursive:true});
const read=f=>JSON.parse(fs.readFileSync(f)),timeline=read(path.join(inputs,'timeline.json')),beats=onlyLampCut(timeline);
const digest=f=>createHash('sha256').update(fs.readFileSync(f)).digest('hex');
if(digest(original)!==sourceHash)throw Error('Sai cuộn HENEP2F');
const run=(...args)=>execFileSync(ffmpeg,['-nostdin','-loglevel','error','-xerror','-y','-threads','3','-filter_threads','2',...args],{maxBuffer:4e6});
const probe=(f,...args)=>JSON.parse(execFileSync(ffprobe,['-v','error','-of','json',...args,f],{maxBuffer:4e6}));
const encode=['-an','-threads','4','-c:v','libx264','-profile:v','high','-preset','fast','-crf','15','-pix_fmt','yuv420p',
  '-color_primaries','bt709','-color_trc','bt709','-colorspace','bt709','-color_range','tv','-video_track_timescale','15360','-movflags','+faststart'];
const close=p=>new Promise((resolve,reject)=>{p.once('error',reject);p.once('close',code=>code===0?resolve():reject(Error('ffmpeg '+code)));});
const seek=f=>String(Math.max(0,(f-.25)/30));
function concat(parts,file){
  if(parts.length===1){fs.copyFileSync(parts[0].file,file);return;}
  const list=file+'.ffconcat';
  fs.writeFileSync(list,parts.map(p=>"file '"+p.file.replaceAll("'","'\\''")+"'\nduration "+(p.n/30).toFixed(9)).join('\n')+'\n');
  run('-f','concat','-safe','0','-auto_convert','0','-i',list,'-c','copy','-video_track_timescale','15360','-movflags','+faststart',file);
}
// Exact display-frame selection for elastic retiming. Feed selected decoded
// YUV planes straight to x264. No interpolation across an actor or a light cut.
async function transfer(source,indices,target,grade){
  const first=indices[0],last=indices.at(-1),n=last-first+1;
  const filter=grade?['-vf',grade]:[];
  if(indices.every((v,i)=>v===first+i)){
    run('-ss',seek(first),'-i',source,'-frames:v',String(indices.length),...filter,...encode,target);return;
  }
  const dec=spawn(ffmpeg,['-v','error','-xerror','-threads','3','-ss',seek(first),'-i',source,'-an','-frames:v',String(n),'-pix_fmt','yuv420p','-f','rawvideo','pipe:1'],{stdio:['ignore','pipe','inherit']});
  const enc=spawn(ffmpeg,['-v','error','-y','-f','rawvideo','-s','1080x1920','-pix_fmt','yuv420p','-framerate','30','-i','pipe:0','-filter_threads','2',...filter,...encode,target],{stdio:['pipe','ignore','inherit']});
  const done=Promise.all([close(dec),close(enc)]);
  const raw=Buffer.alloc(1080*1920*1.5);let used=0,current=first,sent=0;
  for await(const chunk of dec.stdout)for(let from=0;from<chunk.length;){
    const len=Math.min(chunk.length-from,raw.length-used);chunk.copy(raw,used,from,from+len);used+=len;from+=len;
    if(used!==raw.length)continue;
    while(indices[sent]===current){
      // Resolve the callback before reusing the backing buffer.
      await new Promise((ok,fail)=>enc.stdin.write(raw,err=>err?fail(err):ok()));sent++;
    }
    used=0;current++;
  }
  enc.stdin.end();await done;
  if(used||current!==last+1||sent!==indices.length)throw Error('Mất hình khi đổi tốc độ '+target);
}
const gradeNight='curves=all=0/0 0.25/0.145 0.5/0.34 1/0.75,colorbalance=bs=0.025:rs=-0.013';
const records=new Map(),parts=[];
const just=process.argv.find(v=>v.startsWith('--beats='))?.slice(8).split(',');
for(const s of beats){
  if(just&&!just.includes(s.key))continue;
  const file=path.join(edit,s.id+'.mp4'),meta=path.join(edit,s.id+'.json');
  console.log('Ghép',s.key);const segments=[],frames=[];
  for(let f=s.start;f<s.end;){
    const memory=memoryFrame(s,f);let end=f,output;
    if(memory){
      const source=beats.find(b=>b.key===memory.key),r=records.get(source.key)??read(path.join(edit,source.id+'.json'));
      const indices=[];
      while(end<s.end&&memoryFrame(s,end).key===source.key){
        const i=memoryFrame(s,end).frame-source.start;indices.push(i);
        if(!r.frames[i])throw Error('Hồi tưởng ngoài cuộn '+i);
        frames.push({...r.frames[i],frame:end,memory:[source.key,source.start+i]});end++;
      }
      output=path.join(edit,s.id+'-memory-'+f+'.mp4');
      await transfer(path.join(edit,source.id+'.mp4'),indices,output,'eq=saturation=0.77');
    }else{
      const prefix=path.join(takes,s.id+'-'+f),r=read(prefix+'.json');end=r.end;
      if(r.beat!==s.key||r.start!==f||r.revision!==retakeRevision||r.tier!==3||!r.gpu.includes('Metal')||
          r.canvas.join('x')!=='1080x1920'||r.frames.length!==end-f)throw Error('Mất dữ liệu máy '+s.key);
      if(r.raster)output=prefix+'.mp4';
      else{
        output=path.join(edit,s.id+'-source-'+f+'.mp4');
        await transfer(original,r.frames.map(v=>originalFrame(s,v.frame).frame),output,['8b','9'].includes(s.key)?gradeNight:null);
      }
      for(const entry of r.frames)frames.push({...entry,source:originalFrame(s,entry.frame)?.frame});
    }
    segments.push({file:output,n:end-f});f=end;
  }
  const record={beat:s.key,start:s.start,end:s.end,frames,yaw:frames.map(({frame,actors})=>({frame,actors}))};
  concat(segments,file);fs.writeFileSync(meta,JSON.stringify(record));records.set(s.key,record);parts.push({file,n:frames.length});
}
if(just)process.exit(0);
const checked=yawTable(beats.map(s=>({...s,castAt:f=>expectedCast(s,f,beats)})),s=>records.get(s.key));
fs.writeFileSync(path.join(edit,'yaw.md'),checked.table+'\n');
if(!checked.pass)throw Error('check_yaw FAIL');
for(const s of beats)for(const frame of records.get(s.key).frames){
  if(frame.forbiddenDraws||frame.intersection)throw Error('Lỗi biển/tiếp xúc '+s.key+' '+frame.frame);
  if(Object.values(frame.people).some(p=>p.footError>.001||(p.bottom<=1&&p.bottom>.7001)))throw Error('Chân/phụ đề '+s.key+' '+frame.frame);
  const v=frame.framing;
  if(s.key==='11'&&(v.litGrid!==1||v.litElsewhere||v.tilt<25||v.tilt>40))throw Error('Toàn cảnh một đèn '+frame.frame);
  if(s.key==='15b'){
    for(const id of ['me','hen']){
      const p=frame.people[id],y=v.actors[id].crownY;
      if(y<0||p.head[0]<0||p.head[0]>1||p.bottom-y<.25)throw Error('Cỡ khung cuối phim '+frame.frame);
    }
    if(frame.frame>=frameAt(s.marks['15b']+2.2)&&v.actors.me.pitch>-.45)throw Error('Mẹ chưa cúi '+frame.frame);
  }
}
const picture=path.join(edit,input),preview=path.join(edit,'hen_tap2_preview_with_audio.mp4');
const captions=path.join(inputs,'caps.ass'),audio=path.join(inputs,'mix.wav');
const count=beats.at(-1).end;
concat(parts,picture);
run('-i',picture,'-i',audio,'-map','0:v','-map','1:a','-vf',"ass=filename='"+captions+"'",...encode.filter(v=>v!=='-an'),'-c:a','alac',preview);
const pcm=f=>run('-i',f,'-map','0:a','-c:a','pcm_s16le','-f','hash','-hash','sha256','-').toString().trim();
for(const f of [picture,preview]){
  const streams=probe(f,'-show_streams').streams,v=streams[0];
  if(v.width!==1080||v.height!==1920||v.pix_fmt!=='yuv420p'||v.codec_name!=='h264'||v.avg_frame_rate!=='30/1'||v.r_frame_rate!=='30/1'||
      +v.nb_frames!==count||v.time_base!=='1/15360'||streams.length!==(f===picture?1:2))throw Error('Thông số MP4 '+f);
  const pts=probe(f,'-select_streams','v:0','-show_entries','packet=pts,duration').packets.sort((a,b)=>a.pts-b.pts);
  if(pts.length!==count||pts.some((p,i)=>p.pts!==512*i||p.duration!==512))throw Error('Sai đồng hồ hiển thị '+f);
}
if(pcm(preview)!==pcm(audio))throw Error('Âm thanh không trùng bản chủ');
const samples={'1':5.32,'2':7.85,'2b':13.1,'3':19.37,'4':29.43,'5':39.59,'6':51.08,'6b':54.16,'7':59.53,
  '8':63.55,'8b':66.91,'9':72.58,'10':82.1,'10b':86.52,'11':90.3,'11b':94.66,'11c':98.92,'12':104.5,'13':112.8,
  '13b':121.88,'14':126.92,'15':133.23,'15b':138.51,'16':141.17};
const montage=path.join(edit,'contact');fs.mkdirSync(montage,{recursive:true});
const font='/System/Library/Fonts/Helvetica.ttc';
for(const [i,row] of [...beats,{key:'17',start:count}].entries()){
  const marker=row.key==='17',f=marker?count-1:frameAt(samples[row.key]),time=marker?timeline.picture_end:row.time;
  const label='CẢNH '+row.key+'    '+time.toFixed(2).replace('.',',')+' s';
  const vf="scale=216:384:flags=lanczos,pad=224:423:4:0:color=0x172128,drawtext=fontfile="+font+":text='"+label+"':x=10:y=394:fontsize=16:fontcolor=0xffe9c9";
  const endNote=marker?",drawtext=fontfile="+font+":text='KẾT HÌNH':x=(w-tw)/2:y=177:fontsize=19:fontcolor=0xc5cbd0":"";
  run('-ss',seek(f),'-i',picture,'-vf',vf+endNote,'-frames:v','1',path.join(montage,String(i).padStart(2,'0')+'.png'));
}
const sheet=path.join(edit,'hen_tap2_contact.jpg');
run('-i',path.join(montage,'%02d.png'),'-vf','tile=5x5:color=0x172128','-frames:v','1','-q:v','2',sheet);
fs.mkdirSync(out,{recursive:true});
for(const source of [picture,preview,sheet]){
  const file=path.join(out,path.basename(source));fs.copyFileSync(source,file+'.partial');fs.renameSync(file+'.partial',file);
}
console.log(count+' hình, '+pcm(preview));
