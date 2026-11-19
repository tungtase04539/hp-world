import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
const args=process.argv.slice(2),arg=(key,value)=>args.includes(key)?args[args.indexOf(key)+1]:value;
const shared='/Users/macstudio/hp-world-work/jobs-out/PROMO_SHARED',out=path.resolve(arg('--out','E/owner')),name='film_v3h';
const base=arg('--base','v3g'),source=path.join(shared,`film_${base}_master_2160x2880.mp4`),shot=path.resolve(arg('--shot','E/native/f03_trong.mp4'));
const ffmpeg=shared+'/bin/ffmpeg',ffprobe=shared+'/bin/ffprobe',audio=shared+'/audio/mix_female_v2.wav';
const run=(bin,a,timeout=900000)=>execFileSync(bin,a,{encoding:'utf8',timeout,maxBuffer:32*1024*1024});
const ff=a=>run(ffmpeg,['-hide_banner','-loglevel','error','-y','-threads','4',...a]);
const probe=file=>JSON.parse(run(ffprobe,['-v','error','-show_streams','-show_format','-of','json',file],60000));
const packets=file=>JSON.parse(run(ffprobe,['-v','error','-select_streams','v:0','-show_packets','-show_data_hash','sha256','-show_entries','packet=pts_time,dts_time,flags,data_hash','-of','json',file],60000)).packets.sort((a,b)=>+a.pts_time-+b.pts_time);
const check=(file,frames,w=2160,h=2880)=>{const r=probe(file),v=r.streams.find(s=>s.codec_type==='video');if(v.width!==w||v.height!==h||v.r_frame_rate!=='60/1'||+v.nb_frames!==frames||Math.abs(+v.duration-frames/60)>1e-6)throw Error('Video contract: '+file+' '+JSON.stringify(v));return r;};
check(source,3060);check(shot,150);
const before=packets(source);for(const n of [450,600])if(!before[n]?.flags.includes('K')||Math.abs(+before[n].pts_time-n/60)>1e-6)throw Error('Missing cut IDR at '+n);
fs.mkdirSync(out,{recursive:true});const parts=path.join(out,'wallfilm-parts');fs.mkdirSync(parts,{recursive:true});
ff(['-i',source,'-map','0:v:0','-c:v','copy','-an','-f','segment','-segment_frames','450,600','-reset_timestamps','1',path.join(parts,'base-%02d.mp4')]);
const clips=[path.join(parts,'base-00.mp4'),shot,path.join(parts,'base-02.mp4')],counts=[450,150,2460];
for(let i=0;i<clips.length;i++){
  const v=check(clips[i],counts[i]).streams.find(s=>s.codec_type==='video');
  if(+v.start_time){const corrected=path.join(parts,'zero-'+i+'.mp4');ff(['-copyts','-itsoffset',String(-Number(v.start_time)),'-i',clips[i],'-map','0:v:0','-c:v','copy','-an','-avoid_negative_ts','disabled',corrected]);clips[i]=corrected;check(corrected,counts[i]);}
}
const list=path.join(parts,'concat.txt');fs.writeFileSync(list,clips.map((f,i)=>`file '${f.replaceAll("'","'\\''")}'\nduration ${counts[i]/60}`).join('\n')+'\n');
const master=path.join(out,name+'_master_2160x2880.mp4');
ff(['-f','concat','-safe','0','-auto_convert','0','-i',list,'-map','0:v:0','-c:v','copy','-an','-movflags','+faststart',master]);check(master,3060);
const after=packets(master);if(after.length!==3060)throw Error('Packet count');
let preserved=0;for(let i=0;i<3060;i++){
  if(Math.abs(+after[i].pts_time-i/60)>1e-6)throw Error('PTS differs at '+i);
  if(i<450||i>=600){if(before[i].data_hash!==after[i].data_hash)throw Error('Retained video packet changed: '+i);preserved++;}
}
const female=path.join(out,name+'_master_2160x2880_female.mp4');
ff(['-i',master,'-i',audio,'-map','0:v:0','-map','1:a:0','-c:v','copy','-c:a','aac','-b:a','256k','-t','51','-movflags','+faststart',female]);
const products=[master,female],colour=['-color_primaries','bt709','-color_trc','bt709','-colorspace','bt709','-color_range','tv'];
for(const [w,h,suffix,settings]of [[1080,1440,'1080x1440_female',['-crf','16']],[810,1080,'web_810x1080',['-b:v','1850k','-maxrate','2700k','-bufsize','5400k']]]){
  const file=path.join(out,name+'_'+suffix+'.mp4');
  ff(['-i',master,'-i',audio,'-map','0:v:0','-map','1:a:0','-filter_threads','2','-vf',`scale=${w}:${h}:flags=lanczos`,'-c:v','libx264','-threads','4','-preset','fast',...settings,'-profile:v','high','-pix_fmt','yuv420p',...colour,'-c:a','aac','-b:a',w===810?'128k':'256k','-t','51','-movflags','+faststart',file]);
  check(file,3060,w,h);products.push(file);if(w===810&&fs.statSync(file).size>=14000000)throw Error('Web exceeds 14 MB');
}
const frames=[0,150,299,300,375,449,450,480,510,570,599,600,675,749,750,810,899,900,975,1049,1050,1199,1200,1379,1600,2000,2600,3059];
const contact=path.join(out,name+'_contact.png'),jpg=path.join(out,name+'_contact.jpg'),poster=path.join(out,name+'_poster.jpg');
ff(['-i',master,'-filter_threads','2','-vf',`select='${frames.map(n=>`eq(n,${n})`).join('+')}',scale=270:360:flags=lanczos,tile=4x7:padding=4:margin=4:color=0x1c2557`,'-frames:v','1','-threads','2',contact]);
ff(['-i',contact,'-frames:v','1','-threads','2','-q:v','2',jpg]);
ff(['-ss','8.5','-i',master,'-filter_threads','2','-vf','scale=810:1080:flags=lanczos','-frames:v','1','-threads','2','-q:v','2',poster]);
const capture=JSON.parse(fs.readFileSync(shot.replace(/\.mp4$/,'.json'))),meta={base,source,shot,audio,frames:3060,fps:60,duration:51,replaced:[450,600],preservedPackets:preserved,retainedPacketsIdentical:true,frameTimestampsExact:true,tier:capture.tier,gpu:capture.gpu,canvas:capture.canvas,quality:capture.quality,captureBuild:capture.build,products:products.map(file=>({file,bytes:fs.statSync(file).size,...probe(file)})),contactFrames:frames};
fs.writeFileSync(path.join(out,name+'.json'),JSON.stringify(meta,null,2)+'\n');
if(args.includes('--publish'))for(const file of [...products,contact,jpg,poster,path.join(out,name+'.json')]){const dest=path.join(shared,path.basename(file)),tmp=dest+'.WALLFILM.tmp';fs.copyFileSync(file,tmp);fs.renameSync(tmp,dest);}
console.log(JSON.stringify({base,preservedPackets:preserved,products,frames:3060}));
