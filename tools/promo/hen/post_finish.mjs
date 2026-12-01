import fs from 'node:fs';
import path from 'node:path';
import {createRequire} from 'node:module';
import {execFileSync} from 'node:child_process';
import {ffmpeg,ffprobe,sharedRoot} from './session.mjs';
import {edit} from './post_cut.mjs';

const input=path.join(sharedRoot,'promo/hen/ep3'),out=path.join(sharedRoot,'jobs-out/HENEP3F'),dir=path.resolve('E/ep3/takes');
const {shots,beats,end}=edit(JSON.parse(fs.readFileSync(path.join(input,'timeline.json'))));
const run=(...a)=>execFileSync(ffmpeg,['-nostdin','-v','error','-xerror','-y','-threads','3','-filter_threads','2',...a],{maxBuffer:12e6});
const probe=(file,parameters=false)=>JSON.parse(execFileSync(ffprobe,['-v','error','-show_streams','-show_format',...(parameters?['-show_data']:[]),'-of','json',file]));
const encode=preset=>['-c:v','libx264','-preset',preset,'-threads','4','-crf','15','-profile:v','high','-pix_fmt','yuv420p','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','-color_range','tv','-video_track_timescale','15360'];
const file=s=>path.join(dir,s.name+'.mp4');
const edited=s=>s.beat==='19'?path.join(dir,s.name+'-memory.mp4'):file(s);
const body=path.join(out,'hen_tap3_picture_1080x1920.mp4');
const original=path.join(sharedRoot,'jobs-out/HENEP3',path.basename(body));
fs.mkdirSync(out,{recursive:true});
let elapsed=0,parameters;
for(const s of shots){
  if(s.source){
    const source=shots.find(k=>k.name===s.source),offset=s.sourceFrame-source.start;
    run('-i',file(source),'-vf',`trim=start_frame=${offset}:end_frame=${offset+s.end-s.start},setpts=PTS-STARTPTS,eq=saturation=0.76`,'-an',...encode('veryfast'),file(s));
  }
  if(s.beat==='19')run('-i',file(s),'-vf','eq=saturation=0.84','-an',...encode('veryfast'),edited(s));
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
const names={'1':'Đồng hồ Bưu điện','2':'Đến bàn cờ','3':'Sáng thứ Hai','4':'Cà phê vỉa hè','5':'Quả bóng đứng yên','5b':'Vàooo!','6':'Hến rùa','7':'Lời ông','8':'Gãi đầu','9':'Đêm Giao thừa','10':'Kim quay','11':'Loa quảng trường','12':'Cả phố cuống','13':'Cậu bé cuối sân','14':'Một miếng bánh','15':'Cả phố nhìn Hến','16':'Kim bắt nhịp','17':'Hến hiểu ra','18':'Ba ánh nhìn','19':'Người đợi ở đầu ngõ','20':'Ba, hai, một','21':'Đúng giây đầu năm','22':'Hai ông cháu','23':'Trả công theo giờ'};
const sample={'1':1.85,'2':12.18,'3':14.1,'4':24.4,'5':33.42,'5b':38.17,'6':43.9,'7':48.1,'8':51.92,'9':57.4,'10':67.35,'11':72.83,'12':75.2,'13':83.6,'14':89.58,'15':97.4,'16':101.61,'17':106.1,'18':117.3,'19':123.30,'20':128.91,'21':131.38,'22':135.66,'23':140.7};
const cols=6,cw=232,ch=444,margin=24,header=91,tw=216,th=384,items=[];
const esc=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;');
const texts=[];
function label(x,y,str,size,fill='#f4e8d3',weight=400){texts.push(`<text x="${x}" y="${y}" fill="${fill}" font-family="Helvetica Neue,Arial,sans-serif" font-size="${size}" font-weight="${weight}">${esc(str)}</text>`);}
label(margin,43,'Ở PHỐ CẢNG NÀY…',28,'#e8c98b',700);label(margin,71,'Tập 3   /   Đồng hồ Bưu điện',21);
label(margin+4*cw,49,'24 nhịp hình  ·  30 khung/giây',18,'#c8c7bf');
for(const [i,b] of beats.filter(b=>b.end>b.start).entries()){
  const f=Math.min(b.end-1,Math.max(b.start,Math.round(sample[b.key]*30))),x=margin+i%cols*cw,y=header+Math.floor(i/cols)*ch;
  const img=thumbnail(body,f,tw,th);
  items.push({input:img,left:x,top:y});label(x,y+th+23,b.key+'   '+names[b.key],16,'#f7ead1',700);
  label(x,y+th+44,(f/30).toFixed(2)+' s  ·  f'+f,13,'#bec9c8');
}
const width=margin*2+cols*cw-16,height=header+4*ch+40;
label(margin,height-18,'24   Kết hình · 147,21 s · 0 khung',15,'#e8c98b');
items.push({input:Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">${texts.join('')}</svg>`),top:0,left:0});
await sharp({create:{width,height,channels:3,background:'#172125'}}).composite(items).jpeg({quality:94}).toFile(path.join(out,'hen_tap3_contact.jpg'));

function thumbnail(movie,f,w,h){
  return run('-ss',String((f-.1)/30),'-i',movie,'-frames:v','1','-vf',`scale=${w}:${h}:flags=lanczos`,'-c:v','png','-f','image2pipe','pipe:1');
}
const frames=[56,1317,2922,3941,4070,4221],w=288,h=512,gutter=10,pairWidth=2*w+gutter;
const compare=[],compareW=2*margin+3*pairWidth+40,compareH=2*(h+55)+100;
texts.length=0;
label(margin,42,'Đồng hồ Bưu điện   /   Đối chiếu khung hình',27,'#f7ead1',700);
for(const [i,f] of frames.entries()){
  const x=margin+(i%3)*(pairWidth+20),y=96+Math.floor(i/3)*(h+55);
  label(x,y-12,'f'+f+'   ·   Trước',17,'#c9c8c2',600);label(x+w+gutter,y-12,'Sau',17,'#e8c98b',600);
  for(const [j,film] of [original,body].entries())compare.push({input:thumbnail(film,f,w,h),left:x+j*(w+gutter),top:y});
}
compare.push({input:Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${compareW}" height="${compareH}">${texts.join('')}</svg>`),left:0,top:0});
await sharp({create:{width:compareW,height:compareH,channels:3,background:'#172125'}}).composite(compare).jpeg({quality:95}).toFile(path.join(out,'before_after.jpg'));
fs.writeFileSync(path.resolve('E/ep3/media.json'),JSON.stringify(info,null,2));
