import fs from 'node:fs';
import path from 'node:path';
import {spawn,execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
const [file,output='E/verification']=process.argv.slice(2),shared='/Users/macstudio/hp-world-work/jobs-out/PROMO_SHARED';
const ffmpeg=shared+'/bin/ffmpeg',ffprobe=shared+'/bin/ffprobe';fs.mkdirSync(output,{recursive:true});
const run=(bin,a,timeout=600000)=>execFileSync(bin,a,{timeout,encoding:'utf8',maxBuffer:16*1024*1024});
const meta=JSON.parse(run(ffprobe,['-v','error','-show_streams','-show_format','-of','json',file]));
const v=meta.streams.find(s=>s.codec_type==='video'),a=meta.streams.find(s=>s.codec_type==='audio');
if(v.width!==2160||v.height!==2880||+v.nb_frames!==3060||v.r_frame_rate!=='60/1'||+v.duration!==51||v.profile!=='High'||v.pix_fmt!=='yuv420p'||v.color_space!=='bt709')throw Error('Video format gate failed');
if(!a||Math.abs(+a.duration-51)>.024||Math.abs(+a.start_time)>.024)throw Error('Audio timing gate failed');
const packets=JSON.parse(run(ffprobe,['-v','error','-select_streams','v:0','-show_packets','-show_data_hash','sha256','-show_entries','packet=pts_time,data_hash','-of','json',file])).packets.sort((a,b)=>+a.pts_time-+b.pts_time);
if(packets.length!==3060||packets.some((p,i)=>Math.abs(+p.pts_time-i/60)>.000001))throw Error('Frame timestamps are not exact 60 Hz');
const child=spawn(ffmpeg,['-hide_banner','-loglevel','error','-threads','4','-i',file,'-an','-filter_threads','2','-vf','scale=135:180:flags=area','-vsync','0','-f','rawvideo','-pix_fmt','rgb24','pipe:1'],{stdio:['ignore','pipe','pipe']});
const done=new Promise(resolve=>child.on('close',resolve));
const frameBytes=135*180*3,rows=[];let pending=Buffer.alloc(0),previous=null,error='';
child.stderr.on('data',d=>error+=d);
for await(const chunk of child.stdout){
  pending=Buffer.concat([pending,chunk]);
  while(pending.length>=frameBytes){
    const frame=pending.subarray(0,frameBytes);pending=pending.subarray(frameBytes);
    let light=0,diff=0;for(let i=0;i<frame.length;i+=3){light+=.2126*frame[i]+.7152*frame[i+1]+.0722*frame[i+2];if(previous)diff+=Math.abs(frame[i]-previous[i])+Math.abs(frame[i+1]-previous[i+1])+Math.abs(frame[i+2]-previous[i+2]);}
    rows.push({frame:rows.length,meanLuma:light/(135*180),difference:previous?diff/frame.length:null,sha256:createHash('sha256').update(frame).digest('hex')});previous=Buffer.from(frame);
  }
}
const code=await done;if(code||error||rows.length!==3060||pending.length)throw Error('Full decode failed: '+error);
const duplicates=rows.filter((r,i)=>i&&r.sha256===rows[i-1].sha256).map(r=>r.frame),black=rows.filter(r=>r.meanLuma<3).map(r=>r.frame);
if(black.length)throw Error('Black frames: '+black.join(','));
if(duplicates.some(frame=>[1199,1200,1379,1380].includes(frame)))throw Error('Duplicate frame at a required cut');
const cuts=[1198,1199,1200,1201,1378,1379,1380,1381];
run(ffmpeg,['-hide_banner','-loglevel','error','-y','-threads','4','-i',file,'-filter_threads','2','-vf',`select='${cuts.map(i=>`eq(n,${i})`).join('+')}'`,'-vsync','0','-frames:v','8',path.join(output,'cut-%02d.png')]);
run(ffmpeg,['-hide_banner','-loglevel','error','-y','-threads','2','-i',path.join(output,'cut-%02d.png'),'-filter_threads','2','-vf','scale=540:720:flags=lanczos,tile=4x2:padding=4:margin=4:color=0x1c2557','-frames:v','1',path.join(output,'cuts.png')]);
const result={file,video:v,audio:a??null,decodedFrames:rows.length,frameTimestampsExact:true,black,duplicates,cuts:cuts.map((frame,i)=>({frame,file:`cut-${String(i+1).padStart(2,'0')}.png`,...rows[frame]})),streamHash:createHash('sha256').update(packets.map(p=>p.data_hash).join('\n')).digest('hex')};
fs.writeFileSync(path.join(output,'verification.json'),JSON.stringify(result,null,2)+'\n');fs.writeFileSync(path.join(output,'frame-metrics.json'),JSON.stringify(rows)+'\n');console.log(JSON.stringify(result,null,2));
