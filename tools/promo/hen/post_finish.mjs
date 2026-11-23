import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {createRequire} from 'node:module';
import {execFileSync} from 'node:child_process';
import {ffmpeg,ffprobe,sharedRoot} from './session.mjs';
import {edit} from './post_cut.mjs';

const restored=process.argv.includes('--restore');
const edition=restored?'HENEP3H':'HENEP3G',previous=restored?'HENEP3G':'HENEP3F';
const input=path.join(sharedRoot,'promo/hen/ep3'),out=path.join(sharedRoot,'jobs-out',edition),dir=path.resolve('E/ep3',restored?'restored':'takes');
const {shots,end}=edit(JSON.parse(fs.readFileSync(path.join(input,'timeline.json'))));
const run=(...a)=>execFileSync(ffmpeg,['-nostdin','-v','error','-xerror','-y','-threads','3','-filter_threads','2',...a],{maxBuffer:12e6});
const probe=(file,parameters=false)=>JSON.parse(execFileSync(ffprobe,['-v','error','-show_streams','-show_format',...(parameters?['-show_data']:[]),'-of','json',file]));
const encode=preset=>['-c:v','libx264','-preset',preset,'-threads','4','-crf','15','-profile:v','high','-pix_fmt','yuv420p','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','-color_range','tv','-video_track_timescale','15360'];
const file=s=>path.join(dir,s.name+'.mp4');
const flashback=s=>s.name==='wait'||s.name==='smile';
const painted=new Set(['arrival','children','scratch','trapped','bread','stepBite','turn','wave','realize','memorySquare','wait','together','lane','farewell']);
const edited=s=>restored?(painted.has(s.name)?file(s):path.resolve('E/ep3/g-cut',s.name+'.mp4')):flashback(s)?path.join(dir,s.name+'-memory.mp4'):file(s);
const body=path.join(out,'hen_tap3_picture_1080x1920.mp4');
const original=process.argv.find(a=>a.startsWith('--before='))?.slice(9);
const beforeFrames=process.argv.find(a=>a.startsWith('--before-frames='))?.slice(16);
const comparison=(restored?[10,42,50,82,88,96,105,115,135,145]:[5,20,33,60,68,88,96,125,131,139]).map(t=>t*30);
if(restored&&!original)throw Error('Cần MP4 G để đối chiếu');
if(Boolean(original)===Boolean(beforeFrames))throw Error('Chọn một nguồn đối chiếu: --before hoặc --before-frames');
if(beforeFrames)for(const f of comparison)fs.accessSync(path.join(beforeFrames,f+'.png'),fs.constants.R_OK);
if(original){
  const digest=createHash('sha256');for await(const chunk of fs.createReadStream(original))digest.update(chunk);
  const expected=restored?'3d9bddda38427ae0da9abdb73c102c4796bf9a907ea6281bc37693db2dc2c106':'2b221638be61f9a3b417f66d15e7f3c8dccfb3dc1d78f34eeb91eda574f673c8';
  if(digest.digest('hex')!==expected)throw Error('Sai bản hình đối chiếu '+previous);
}
fs.mkdirSync(out,{recursive:true});
if(restored){
  const heads=JSON.parse(fs.readFileSync(path.resolve('E/ep3/g-cut/prefix.json')));
  for(const [name,count] of Object.entries(heads)){
    if(!count)continue;
    const parts=path.join(dir,name+'-parts.ffconcat');
    const head=path.resolve('E/ep3/g-cut',name+'-head.mp4'),tail=path.join(dir,name+'-tail.mp4');
    const quote=p=>"'"+p.replaceAll("'","'\\''")+"'";
    fs.writeFileSync(parts,'ffconcat version 1.0\nfile '+quote(head)+'\nduration '+(Math.round(count*1000/30)/1000).toFixed(3)+'\nfile '+quote(tail)+'\n');
    run('-f','concat','-safe','0','-auto_convert','0','-i',parts,'-an','-c:v','copy',
      '-bsf:v','setts=pts=round(PTS/512)*512:dts=round(DTS/512)*512','-video_track_timescale','15360',path.join(dir,name+'.mp4'));
  }
}
let elapsed=0,parameters;
for(const s of shots){
  if(s.source&&!restored){
    const source=shots.find(k=>k.name===s.source),offset=s.sourceFrame-source.start;
    run('-i',file(source),'-vf',`trim=start_frame=${offset}:end_frame=${offset+s.end-s.start},setpts=PTS-STARTPTS${s.source==='wave'?'':',eq=saturation=0.86'}`,'-an',...encode('veryfast'),file(s));
  }
  if(flashback(s)&&!restored)run('-i',file(s),'-vf','eq=saturation=0.84','-an',...encode('veryfast'),edited(s));
  const v=probe(edited(s),true).streams[0];if(+v.nb_frames!==s.end-s.start||v.width!==1080||v.height!==1920||v.r_frame_rate!=='30/1')throw Error('Sai cuộn '+s.name);
  parameters??=v.extradata;
  if(!parameters||v.extradata!==parameters)throw Error('SPS/PPS khác cuộn đầu ở '+s.name);
  elapsed+=s.end-s.start;
}
if(elapsed!==end)throw Error('Sai độ dài');
const list=path.join(dir,'edit.ffconcat');
// Millisecond rounding of EACH duration changes PTS at cuts. Round absolute
// frame boundaries, then subtract, so the concat offsets never accumulate.
fs.writeFileSync(list,'ffconcat version 1.0\n'+shots.map(s=>"file '"+edited(s).replaceAll("'","'\\''")+"'\nduration "+((Math.round(s.end*1000/30)-Math.round(s.start*1000/30))/1000).toFixed(3)).join('\n')+'\n');
const transfer=path.join(dir,'spliced.mp4');
run('-f','concat','-safe','0','-auto_convert','0','-i',list,'-c:v','copy','-an','-video_track_timescale','15360',transfer);
// Use setts to quantize both presentation and decoding timestamps. Keeping the
// MP4 composition offsets preserves B-frame reordering across closed GOP cuts.
const rendered=path.join(dir,'delivery-picture.mp4');
run('-i',transfer,'-c:v','copy','-bsf:v','setts=pts=round(PTS/512)*512:dts=round(DTS/512)*512','-video_track_timescale','15360','-movflags','+faststart',rendered);
run('-i',rendered,'-map','0:v:0','-an','-f','null','-');
const info=probe(rendered),v=info.streams[0];
if(info.streams.length!==1||v.codec_type!=='video'||+v.nb_frames!==end||v.width!==1080||v.height!==1920||v.pix_fmt!=='yuv420p'||v.avg_frame_rate!=='30/1')throw Error('Sai bản giao');
const pts=execFileSync(ffprobe,['-v','error','-select_streams','v:0','-show_entries','packet=pts','-of','csv=p=0',rendered],{encoding:'utf8'}).trim().split(/\s+/).map(Number).sort((a,b)=>a-b);
if(pts.length!==end||pts.some((p,i)=>p!==512*i))throw Error('PTS lệch');
fs.renameSync(rendered,body);
const sharp=createRequire(path.resolve('server/package.json'))('sharp');
const moments=Array.from({length:Math.ceil(end/75)},(_,i)=>75*i);
const backdrop='#172127',ivory='#f7ead5',gold='#e7c383';
const escape=text=>String(text).replaceAll('&','&amp;').replaceAll('<','&lt;');
function label(x,y,text,size=16,color=ivory,weight=450){
  return `<text x="${x}" y="${y}" fill="${color}" font-family="Helvetica Neue,Arial,sans-serif" font-size="${size}" font-weight="${weight}">${escape(text)}</text>`;
}
function frameImage(movie,f,w,h){
  return run('-ss',String(Math.max(0,(f-.1)/30)),'-i',movie,'-frames:v','1','-vf',`scale=${w}:${h}:flags=lanczos`,'-c:v','png','-f','image2pipe','pipe:1');
}
async function sheet(file,w,h,tiles,labels){
  tiles.push({input:Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">${labels.join('')}</svg>`),left:0,top:0});
  await sharp({create:{width:w,height:h,channels:3,background:backdrop}}).composite(tiles).jpeg({quality:95,chromaSubsampling:'4:4:4'}).toFile(path.join(out,file));
}
const tiles=[],labels=[label(22,37,'Ở PHỐ CẢNG NÀY…   /   ĐỒNG HỒ BƯU ĐIỆN',24,gold,700),
  label(22,62,'Tập 3   ·   30 hình/giây   ·   mỗi 2,5 giây một khung',16)];
for(const [i,f] of moments.entries()){
  const x=22+(i%10)*160,y=82+Math.floor(i/10)*295;
  tiles.push({input:frameImage(body,f,144,256),left:x,top:y});
  labels.push(label(x,y+279,(f/30).toFixed(1).replace('.',',')+' s   ·   f'+f,15));
}
await sheet('hen_tap3_contact.jpg',1628,82+Math.ceil(moments.length/10)*295,tiles,labels);
const pairs=[],captions=[label(22,37,'ĐỒNG HỒ BƯU ĐIỆN   /   ĐỐI CHIẾU',24,gold,700),
  label(22,65,beforeFrames?'Trước · dựng lại góc máy HENEP3F      /      Sau · HENEP3G':'Trước · '+previous+'      /      Sau · '+edition,16)];
for(const [i,f] of comparison.entries()){
  const x=22+i%5*444,y=102+Math.floor(i/5)*438;
  const left=original?frameImage(original,f,207,368):await sharp(path.join(beforeFrames,f+'.png')).resize(207,368).png().toBuffer();
  pairs.push({input:left,left:x,top:y},{input:frameImage(body,f,207,368),left:x+213,top:y});
  captions.push(label(x,y+393,`${f/30} s   ·   f${f}   ·   Trước`,16),label(x+213,y+393,'Sau',16,gold,600));
}
await sheet('before_after.jpg',2220,970,pairs,captions);
fs.writeFileSync(path.resolve('E/ep3/media.json'),JSON.stringify(info,null,2));
