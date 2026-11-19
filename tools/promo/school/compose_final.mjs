import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
const args=process.argv.slice(2),arg=(k,d)=>args.includes(k)?args[args.indexOf(k)+1]:d;
const shared='/Users/macstudio/hp-world-work/jobs-out/PROMO_SHARED',original='/Users/macstudio/hp-world-work/jobs-out/PROMOD/native';
const input=path.resolve(arg('--input','E/master-final')),out=path.resolve(arg('--out','E/owner')),name=arg('--name','film_v3');
const owner=arg('--owner','PROMOE');if(!/^[A-Z0-9_]+$/.test(owner))throw Error('Invalid owner');
const draft=args.includes('--draft'),ffmpeg=shared+'/bin/ffmpeg',ffprobe=shared+'/bin/ffprobe';
fs.mkdirSync(out,{recursive:true});
const run=(bin,a,timeout=1800000)=>execFileSync(bin,a,{timeout,encoding:'utf8',maxBuffer:64*1024*1024});
const ff=a=>run(ffmpeg,['-hide_banner','-loglevel','error','-y','-threads','4',...a]);
const probe=file=>JSON.parse(run(ffprobe,['-v','error','-show_streams','-show_format','-of','json',file],60000));
const ids=['f01_cong_mo','f02_chao_co','f03_trong','f04_bang_tri_an','f05_tang_hoa','f06_anh_lop','f06b_san_hoang_hon','f07_vuon_len'];
const counts=[300,150,150,150,150,150,150,180],fallback=[];
const parts=ids.map((id,i)=>{
  let file=path.join(i<2&&!args.includes('--refresh-opening')?original:input,id+'.mp4');
  if(!fs.existsSync(file)){
    if(!draft&&!args.includes('--allow-fallback'))throw Error('Missing required native source: '+id);
    file=id==='f06_anh_lop'?'/Users/macstudio/hp-world-work/macq/wt/PROMOD/E/owner/base-05.mp4':path.join(original,id+'.mp4');
    fallback.push(id);
  }
  return {id,file,frames:counts[i]};
});
parts.push({id:'approved-city-v2',file:path.resolve(arg('--city','E/native/city_v2_1380_3059.mp4')),frames:1680});
for(const p of parts){
  const v=probe(p.file).streams.find(s=>s.codec_type==='video');
  if(v.width!==2160||v.height!==2880||v.r_frame_rate!=='60/1'||+v.nb_frames!==p.frames)throw Error('Invalid source '+p.id);
  p.video=v;
}
const list=path.join(out,name+'-concat.txt');fs.writeFileSync(list,parts.map(p=>`file '${p.file.replaceAll("'","'\\''")}'`).join('\n')+'\n');
const master=path.join(out,name+'_master_2160x2880.mp4');
// Already compatible AVC sources can retain their original packet bytes, including IDRs.
const copyMode=args.includes('--preserve-packets')?['-auto_convert','0']:[];
ff(['-f','concat','-safe','0',...copyMode,'-i',list,'-map','0:v:0','-c:v','copy','-an','-movflags','+faststart',master]);
const audio=shared+'/audio/mix_female.wav',products=[master];
const colour=['-color_primaries','bt709','-color_trc','bt709','-colorspace','bt709','-color_range','tv'];
if(draft){
  const review=path.join(out,name+'_810x1080_female.mp4');
  ff(['-i',master,'-i',audio,'-map','0:v:0','-map','1:a:0','-filter_threads','2','-vf','scale=810:1080:flags=lanczos','-c:v','libx264','-threads','4','-preset','fast','-crf','16','-pix_fmt','yuv420p',...colour,'-c:a','aac','-b:a','256k','-t','51','-movflags','+faststart',review]);products.push(review);
}else{
  const female=path.join(out,name+'_master_2160x2880_female.mp4');
  ff(['-i',master,'-i',audio,'-map','0:v:0','-map','1:a:0','-c:v','copy','-c:a','aac','-b:a','256k','-t','51','-movflags','+faststart',female]);products.push(female);
  const hd=path.join(out,name+'_1080x1440_female.mp4');
  ff(['-i',master,'-i',audio,'-map','0:v:0','-map','1:a:0','-filter_threads','2','-vf','scale=1080:1440:flags=lanczos','-c:v','libx264','-threads','4','-preset','fast','-crf','16','-profile:v','high','-pix_fmt','yuv420p',...colour,'-c:a','aac','-b:a','256k','-t','51','-movflags','+faststart',hd]);products.push(hd);
  const web=path.join(out,name+'_web_810x1080.mp4');
  ff(['-i',master,'-i',audio,'-map','0:v:0','-map','1:a:0','-filter_threads','2','-vf','scale=810:1080:flags=lanczos','-c:v','libx264','-threads','4','-preset','fast','-b:v','1850k','-maxrate','2700k','-bufsize','5400k','-profile:v','high','-pix_fmt','yuv420p',...colour,'-c:a','aac','-b:a','128k','-t','51','-movflags','+faststart',web]);products.push(web);
  if(fs.statSync(web).size>=14000000)throw Error('Web film exceeds 14 MB');
}
const reports=products.map(file=>{
  const result=probe(file),v=result.streams.find(s=>s.codec_type==='video');
  if(+v.nb_frames!==3060||v.r_frame_rate!=='60/1'||Math.abs(+v.duration-51)>1e-6)throw Error('Delivery must have 3060 frames / 51.000 seconds: '+file);
  return {file,bytes:fs.statSync(file).size,...result};
});
const frames=Array.from({length:28},(_,i)=>Math.round(i*3059/27)),contact=path.join(out,name+'_contact.png');
ff(['-i',master,'-filter_threads','2','-vf',`select='${frames.map(i=>`eq(n,${i})`).join('+')}',scale=270:360:flags=lanczos,tile=4x7:padding=4:margin=4:color=0x1c2557`,'-frames:v','1',contact]);
const jpg=path.join(out,name+'_contact.jpg');ff(['-i',contact,'-filter_threads','2','-vf','scale=1800:-2:flags=lanczos','-frames:v','1','-q:v','3',jpg]);
const poster=path.join(out,name+'_poster.jpg');ff(['-ss','18.8','-i',master,'-filter_threads','2','-vf','scale=810:1080:flags=lanczos','-frames:v','1','-q:v','2',poster]);
const meta={name,draft,frames:3060,duration:51,fps:60,parts,fallback,products:reports,contact,poster,audio,cityGeneration:'V2 master decoded once; CRF10 city intermediate; stream-copy concat, no further master encode'};
fs.writeFileSync(path.join(out,name+'.json'),JSON.stringify(meta,null,2)+'\n');
if(args.includes('--publish')){
  for(const file of [...products,contact,jpg,poster,path.join(out,name+'.json')]){
    const dest=path.join(shared,path.basename(file)),temp=dest+'.'+owner+'.tmp';fs.copyFileSync(file,temp);fs.renameSync(temp,dest);
  }
}
const stamp=new Date().toLocaleString('sv-SE',{timeZone:'Asia/Ho_Chi_Minh'});
const note=`${stamp} +07 | ${name} ${draft?'ROUGH':'FILM FILES'}: 3060 frames / 51s; fallback=${fallback.join(',')||'none'}; ${args.includes('--publish')?'shared':'E/owner'}\n`;
fs.appendFileSync(shared+'/'+owner+'_NOTE.txt',note);fs.appendFileSync('E/PROGRESS.txt',note);console.log(note);
