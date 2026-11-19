import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';

const args=process.argv.slice(2),arg=(k,d)=>args.includes(k)?args[args.indexOf(k)+1]:d;
const shared='/Users/macstudio/hp-world-work/jobs-out/PROMO_SHARED';
const input=path.resolve(arg('--input','E/native-v3')),out=path.resolve(arg('--out','E/owner/final'));
const name=arg('--name','film_v3f'),base=shared+'/film_v3e_master_2160x2880.mp4';
const audio=shared+'/audio/mix_female_v2.wav';
fs.mkdirSync(out,{recursive:true});
const run=(bin,a)=>execFileSync(shared+'/bin/'+bin,a,{encoding:'utf8',timeout:1800000,maxBuffer:32*1024*1024});
const ff=a=>run('ffmpeg',['-hide_banner','-loglevel','error','-y','-threads','4',...a]);
const probe=file=>JSON.parse(run('ffprobe',['-v','error','-show_streams','-show_data_hash','sha256','-show_format','-of','json',file]));
const packets=file=>JSON.parse(run('ffprobe',['-v','error','-select_streams','v:0','-show_packets','-show_data_hash','sha256','-show_entries','packet=pts_time,flags,data_hash','-of','json',file])).packets.sort((a,b)=>+a.pts_time-+b.pts_time);
const old=packets(base),reference=probe(base).streams.find(s=>s.codec_type==='video');
if(old.length!==3060)throw Error('Base frame count changed');
// The first city triptych slides over a frozen C1 tail. Refresh that tail too;
// the old city composite otherwise brings the short flag back for 30 frames.
const transitionEnd=old.findIndex((p,i)=>i>=1410&&p.flags.includes('K'));
if(transitionEnd<1410)throw Error('Missing city IDR after the transition');
const transitionFrames=transitionEnd-1380,transition=path.join(out,'city_transition.mp4');
const bands=[[0,936,0],[972,1908,6],[1944,2880,12]];
const exposed=bands.map(([lo,hi,delay])=>
  `gte(Y,H*${lo}/2880)*lt(Y,H*${hi}/2880)*lt(X,floor(W*pow(1-min(1,max(0,(N-1-${delay})/18)),3)))`).join('+');
const tailFilter=`[1:v]trim=start_frame=179:end_frame=180,setpts=PTS-STARTPTS,tpad=stop_mode=clone:stop=${transitionFrames-1}[tail];`+
  `[0:v]trim=end_frame=${transitionFrames},setpts=PTS-STARTPTS[city];`+
  `[city][tail]blend=all_expr='if(${exposed},B,A)':enable='lt(n,30)',setsar=0[fixed]`;
ff(['-ss','23','-i',base,'-i',path.join(input,'f07_vuon_len.mp4'),
  '-filter_complex_threads','2','-filter_complex',tailFilter,'-map','[fixed]',
  '-frames:v',String(transitionFrames),'-an','-c:v','libx264','-threads','4','-preset','fast','-crf','12',
  '-profile:v','high','-pix_fmt','yuv420p','-color_primaries','bt709','-color_trc','bt709',
  '-colorspace','bt709','-color_range','tv','-video_track_timescale','15360',transition]);
const pieces=[
  {id:'f01_cong_mo',start:0,frames:300},
  {id:'f02_chao_co',start:300,frames:150},
  {id:'retained_f03_f04_f05_f06',start:450,frames:600,retained:true},
  {id:'f06b_san_hoang_hon',start:1050,frames:150},
  {id:'f07_vuon_len',start:1200,frames:180},
  {id:'city_transition',start:1380,frames:transitionFrames,file:transition},
  {id:'retained_city',start:transitionEnd,frames:3060-transitionEnd,retained:true}
];
for(const p of pieces){
  p.file??=path.join(p.retained?out:input,p.id+'.mp4');
  if(p.retained){
    if(!old[p.start].flags.includes('K'))throw Error('Retained section does not start at IDR: '+p.start);
    // A duration cutoff uses DTS and can retain two extra reordered frames.
    ff(['-ss',String(p.start/60),'-i',base,'-frames:v',String(p.frames),'-map','0:v:0','-c:v','copy','-an',p.file]);
  }
  const v=probe(p.file).streams.find(s=>s.codec_type==='video');
  // With auto_convert=0 every segment must share the exact SPS/PPS too.
  for(const key of ['codec_name','profile','width','height','pix_fmt','level','r_frame_rate','time_base','color_space','color_transfer','color_primaries','extradata_hash'])
    if(v[key]!==reference[key])throw Error('Incompatible '+p.id+': '+key);
  if(+v.nb_frames!==p.frames||+v.start_time!==0)throw Error('Invalid section timing: '+p.id);
  p.packets=packets(p.file);
  if(p.retained&&p.packets.some((v,i)=>v.data_hash!==old[p.start+i].data_hash))throw Error('Retained packets changed: '+p.id);
}
const list=path.join(out,name+'-concat.txt');
// MP4's millisecond duration rounds 250/60; explicit durations preserve 60 Hz.
fs.writeFileSync(list,pieces.map(p=>`file '${p.file.replaceAll("'","'\\''")}'\nduration ${p.frames/60}`).join('\n')+'\n');
const master=path.join(out,name+'_master_2160x2880.mp4');
ff(['-f','concat','-safe','0','-auto_convert','0','-i',list,'-map','0:v:0','-c:v','copy','-an','-movflags','+faststart',master]);
const joined=packets(master),expected=pieces.flatMap(p=>p.packets);
if(joined.length!==3060||joined.some((p,i)=>Math.abs(+p.pts_time-i/60)>1e-6||p.data_hash!==expected[i].data_hash))throw Error('Film packet/timestamp verification failed');
ff(['-xerror','-err_detect','explode','-i',master,'-map','0:v:0','-f','null','-']);
const female=path.join(out,name+'_master_2160x2880_female.mp4');
ff(['-i',master,'-i',audio,'-map','0:v:0','-map','1:a:0','-c:v','copy','-c:a','aac','-b:a','256k','-t','51','-movflags','+faststart',female]);
const products=[master,female],colour=['-color_primaries','bt709','-color_trc','bt709','-colorspace','bt709','-color_range','tv'];
for(const [suffix,width,height,quality,rate] of [
  ['_1080x1440_female.mp4',1080,1440,['-crf','16'],'256k'],
  ['_web_810x1080.mp4',810,1080,['-b:v','1850k','-maxrate','2700k','-bufsize','5400k'],'128k']]){
  const file=path.join(out,name+suffix);
  ff(['-i',female,'-map','0:v:0','-map','0:a:0','-filter_threads','2','-vf',`scale=${width}:${height}:flags=lanczos`,'-c:v','libx264','-threads','4','-preset','fast',...quality,'-profile:v','high','-pix_fmt','yuv420p',...colour,'-c:a','aac','-b:a',rate,'-t','51','-movflags','+faststart',file]);
  products.push(file);
}
if(fs.statSync(products.at(-1)).size>=14000000)throw Error('Web film exceeds 14 MB');
const reports=products.map(file=>{
  const p=probe(file),v=p.streams.find(s=>s.codec_type==='video');
  if(+v.nb_frames!==3060||+v.duration!==51||v.r_frame_rate!=='60/1')throw Error('Invalid delivery: '+file);
  return {file,bytes:fs.statSync(file).size,...p};
});
const contact=path.join(out,name+'_contact.png'),jpg=path.join(out,name+'_contact.jpg'),poster=path.join(out,name+'_poster.jpg');
const frames=Array.from({length:28},(_,i)=>Math.round(i*3059/27));
ff(['-i',master,'-filter_threads','2','-vf',`select='${frames.map(i=>`eq(n,${i})`).join('+')}',scale=270:360:flags=lanczos,tile=4x7:padding=4:margin=4:color=0x162d31`,'-frames:v','1',contact]);
ff(['-i',contact,'-filter_threads','2','-vf','scale=1800:-2:flags=lanczos','-frames:v','1','-q:v','3',jpg]);
ff(['-ss','6.25','-i',master,'-filter_threads','2','-vf','scale=810:1080:flags=lanczos','-frames:v','1','-q:v','2',poster]);
const metadata=path.join(out,name+'.json');
const retainedPackets=pieces.filter(p=>p.retained).reduce((sum,p)=>sum+p.frames,0);
fs.writeFileSync(metadata,JSON.stringify({name,base,audio,frames:3060,fps:60,duration:51,retainedPackets,replacedPackets:3060-retainedPackets,
  transition:{start:1380,backgroundFrames:30,reencodedUntil:transitionEnd,tailFrame:1379,slideFrames:18,stagger:6},
  allCompressedVideoPacketsIdenticalToInputs:true,pieces:pieces.map(({packets,...p})=>p),products:reports},null,2)+'\n');
if(args.includes('--publish'))for(const file of [...products,contact,jpg,poster,metadata]){
  const dest=path.join(shared,path.basename(file)),temp=dest+'.FLAGFILM.tmp';fs.copyFileSync(file,temp);fs.renameSync(temp,dest);
}
const stamp=new Date().toLocaleString('sv-SE',{timeZone:'Asia/Ho_Chi_Minh'});
const note=`${stamp} +07 | FLAG FILM V3F FILES: 3060 frames; ${retainedPackets} retained packets identical; C1 transition refreshed; mix_female_v2.wav; ${args.includes('--publish')?'shared':'local'}\n`;
fs.appendFileSync(shared+'/FLAG_NOTE.txt',note);fs.appendFileSync('E/PROGRESS.txt',note);console.log(note);
