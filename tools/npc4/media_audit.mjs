import fs from 'node:fs';
import crypto from 'node:crypto';
import {spawnSync} from 'node:child_process';
const root='C:/Users/Admin/hp-world-work/npc4';
const ff='C:/Users/Admin/AppData/Local/Microsoft/WinGet/Packages/Gyan.FFmpeg_Microsoft.Winget.Source_8wekyb3d8bbwe/ffmpeg-8.1.1-full_build/bin/ffprobe.exe';
const report=[];
for(const id of ['P1','P2','P3','P4','P5','P6']){
 const file=root+'/video/'+id+'_dong_tac.mp4';
 const p=spawnSync(ff,['-v','error','-select_streams','v:0','-show_entries','stream=codec_name,width,height,r_frame_rate,nb_frames','-show_entries','format=duration','-of','json',file],{encoding:'utf8',windowsHide:true});
 if(p.status!==0)throw Error('ffprobe failed '+id);
 const meta=JSON.parse(p.stdout),s=meta.streams[0];
 if(s.codec_name!=='h264'||s.width!==360||s.height!==540||s.r_frame_rate!=='12/1'||Number(s.nb_frames)!==84||Math.abs(Number(meta.format.duration)-7)>.01)throw Error('Video contract failed '+id);
 report.push({id,file,...s,duration:Number(meta.format.duration),sha256:crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex')});
}
fs.writeFileSync(root+'/media_audit.json',JSON.stringify(report,null,2));console.log(JSON.stringify({videos:report.length,seconds:7,framesEach:84,format:'H264 360x540 12fps'}));
