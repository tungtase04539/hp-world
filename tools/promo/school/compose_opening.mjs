import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';

const args=process.argv.slice(2),arg=(key,fallback)=>args.includes(key)?args[args.indexOf(key)+1]:fallback;
const shared='/Users/macstudio/hp-world-work/jobs-out/PROMO_SHARED';
const input=path.resolve(arg('--input','E/master/f01_cong_mo.mp4')),out=path.resolve(arg('--out','E/owner/final'));
const name=arg('--name','film_v3d'),publish=args.includes('--publish');
fs.mkdirSync(out,{recursive:true});
const run=(bin,a)=>execFileSync(shared+'/bin/'+bin,a,{encoding:'utf8',timeout:1800000,maxBuffer:32*1024*1024});
const ff=a=>run('ffmpeg',['-hide_banner','-loglevel','error','-y','-threads','4',...a]);
const probe=file=>JSON.parse(run('ffprobe',['-v','error','-show_streams','-show_format','-of','json',file]));
const packets=file=>JSON.parse(run('ffprobe',['-v','error','-select_streams','v:0','-show_packets','-show_data_hash','sha256','-show_entries','packet=pts_time,flags,data_hash','-of','json',file])).packets.sort((a,b)=>+a.pts_time-+b.pts_time);
const ready=fs.readFileSync(shared+'/DRUM2_NOTE.txt','utf8').includes('DRUM2 FILM V3C READY');
const base=ready?'v3c':'v3b',baseFile=shared+`/film_${base}_master_2160x2880.mp4`;
const baseVideo=probe(baseFile).streams.find(s=>s.codec_type==='video'),opening=probe(input).streams.find(s=>s.codec_type==='video');
for(const key of ['codec_name','profile','width','height','pix_fmt','level','r_frame_rate','time_base','color_space','color_transfer','color_primaries'])
  if(opening[key]!==baseVideo[key])throw Error('Incompatible opening stream: '+key);
if(+opening.nb_frames!==300)throw Error('Opening must have exactly 300 frames');
const oldPackets=packets(baseFile);
if(oldPackets.length!==3060||!oldPackets[300].flags.includes('K')||+oldPackets[300].pts_time!==5)throw Error('Base needs an IDR at frame 300');
const tail=path.join(out,'retained-0300-3059.mp4');
ff(['-ss','5','-i',baseFile,'-map','0:v:0','-c:v','copy','-an',tail]);
if(+probe(tail).streams[0].nb_frames!==2760)throw Error('Wrong retained tail length');
const list=path.join(out,name+'-concat.txt');
fs.writeFileSync(list,[input,tail].map(p=>`file '${p.replaceAll("'","'\\''")}'`).join('\n')+'\n');
const master=path.join(out,name+'_master_2160x2880.mp4');
ff(['-f','concat','-safe','0','-auto_convert','0','-i',list,'-map','0:v:0','-c:v','copy','-an','-movflags','+faststart',master]);
const joined=packets(master),newPackets=packets(input);
if(joined.length!==3060||joined.some((p,i)=>Math.abs(+p.pts_time-i/60)>1e-6))throw Error('Non-exact film timestamps');
if(joined.some((p,i)=>p.data_hash!==(i<300?newPackets[i]:oldPackets[i]).data_hash))throw Error('Compressed video packet changed');
const audio=shared+'/audio/mix_female.wav',female=path.join(out,name+'_master_2160x2880_female.mp4');
ff(['-i',master,'-i',audio,'-map','0:v:0','-map','1:a:0','-c:v','copy','-c:a','aac','-b:a','256k','-t','51','-movflags','+faststart',female]);
const colour=['-color_primaries','bt709','-color_trc','bt709','-colorspace','bt709','-color_range','tv'];
const products=[master,female];
for(const [suffix,width,height,quality,audioRate] of [
  ['_1080x1440_female.mp4',1080,1440,['-crf','16'],'256k'],
  ['_web_810x1080.mp4',810,1080,['-b:v','1850k','-maxrate','2700k','-bufsize','5400k'],'128k']]) {
  const file=path.join(out,name+suffix);
  ff(['-i',female,'-map','0:v:0','-map','0:a:0','-filter_threads','2','-vf',`scale=${width}:${height}:flags=lanczos`,'-c:v','libx264','-threads','4','-preset','fast',...quality,'-profile:v','high','-pix_fmt','yuv420p',...colour,'-c:a','aac','-b:a',audioRate,'-t','51','-movflags','+faststart',file]);
  products.push(file);
}
if(fs.statSync(products.at(-1)).size>=14000000)throw Error('Web film exceeds 14 MB');
const reports=products.map(file=>{
  const data=probe(file),v=data.streams.find(s=>s.codec_type==='video');
  if(+v.nb_frames!==3060||+v.duration!==51||v.r_frame_rate!=='60/1')throw Error('Invalid product timing: '+file);
  return {file,bytes:fs.statSync(file).size,...data};
});
const contact=path.join(out,name+'_contact.png'),jpg=path.join(out,name+'_contact.jpg'),poster=path.join(out,name+'_poster.jpg');
const frames=Array.from({length:28},(_,i)=>Math.round(i*3059/27));
ff(['-i',master,'-filter_threads','2','-vf',`select='${frames.map(i=>`eq(n,${i})`).join('+')}',scale=270:360:flags=lanczos,tile=4x7:padding=4:margin=4:color=0x1c2557`,'-frames:v','1',contact]);
ff(['-i',contact,'-filter_threads','2','-vf','scale=1800:-2:flags=lanczos','-frames:v','1','-q:v','3',jpg]);
ff(['-ss','18.8','-i',master,'-filter_threads','2','-vf','scale=810:1080:flags=lanczos','-frames:v','1','-q:v','2',poster]);
const metadata=path.join(out,name+'.json');
fs.writeFileSync(metadata,JSON.stringify({name,base,baseFile,input,frames:3060,fps:60,duration:51,
  retainedPackets:2760,openingPackets:300,allCompressedVideoPacketsIdentical:true,audio,products:reports},null,2)+'\n');
if(publish)for(const file of [...products,contact,jpg,poster,metadata]) {
  const dest=path.join(shared,path.basename(file)),temp=dest+'.F01SMOOTH.tmp';fs.copyFileSync(file,temp);fs.renameSync(temp,dest);
}
const stamp=new Date().toLocaleString('sv-SE',{timeZone:'Asia/Ho_Chi_Minh'});
const note=`${stamp} +07 | F01 FILM FILES: ${name}, base=${base}, 3060 frames, 2760 retained compressed packets unchanged; ${publish?'shared':'local'}.\n`;
fs.appendFileSync(shared+'/F01_NOTE.txt',note);fs.appendFileSync('E/PROGRESS.txt',note);console.log(note);
