// Assemble the HENEP2F replacements and prove the picture at display-frame granularity.
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {ffmpeg,ffprobe,sharedRoot} from './session.mjs';
import {inputs,destination} from './session_b.mjs';
import {makeCut,retakeKeys as keys,retakeRevision as revision} from './edition_b.mjs';

const work=path.resolve('E/retake/finish'),takes=path.resolve('E/retake/master');
const output=path.join(sharedRoot,'jobs-out/HENEP2F');
const stem='hen_tap2_picture_1080x1920.mp4',original=path.join(destination,stem),picture=path.join(work,stem);
const read=f=>JSON.parse(fs.readFileSync(f));
const timeline=makeCut(read(path.join(inputs,'timeline.json'))),total=timeline.at(-1).end;
const takeShots=timeline.filter(s=>keys.includes(s.key));
const hash=f=>createHash('sha256').update(fs.readFileSync(f)).digest('hex');
const run=(...args)=>execFileSync(ffmpeg,['-nostdin','-v','error','-xerror','-y','-threads','4','-filter_threads','2',...args],{maxBuffer:16*1024*1024});
function packets(f){
  const result=JSON.parse(execFileSync(ffprobe,['-v','error','-select_streams','v:0','-show_packets','-show_data_hash','sha256',
    '-show_entries','packet=pts,duration,flags,data_hash','-of','json',f],{maxBuffer:3*1024*1024}));
  return result.packets.sort((a,b)=>a.pts-b.pts);
}
function frameHashes(f){
  const data=run('-i',f,'-map','0:v:0','-vsync','0','-threads:v','2','-f','framehash','-hash','sha256','-').toString();
  return data.split('\n').filter(l=>l&&!l.startsWith('#')).map(l=>l.split(',').at(-1).trim());
}
const local=f=>path.join(work,f);
fs.mkdirSync(work,{recursive:true});
if(total!==4211||hash(original)!=='b3e22da989e7ae7010af72b28ccdf4b3ba1e780147832dabc2eed4011565db1f')throw Error('Unexpected source picture');
const yaw=execFileSync(process.execPath,['tools/promo/hen/check_yaw.mjs','--ep2','--input',takes,'--beats='+keys.join(',')],{encoding:'utf8'});
fs.writeFileSync(local('yaw.md'),yaw);
function checkFraming(shot,rows){
  const visible=(row,id)=>{
    const p=row.people[id],head=row.actors[id].crown;
    return p.bottom>head[1]&&p.bottom<=.7001&&head[1]>0&&head[0]>.01&&head[0]<.99;
  };
  for(const [i,row] of rows.entries()){
    if(row.frame!==shot.start+i)throw Error('Framing clock '+shot.key);
    const {key}=shot;
    if(key==='18b'){
      if(row.centreTilt<25||row.centreTilt>35||row.lamp[1]<=0||row.lamp[1]>.23||
        ['me','hen'].some(id=>!visible(row,id)||row.people[id].bottom-row.actors[id].crown[1]<.25))
        throw Error('High-angle framing at '+row.frame);
    }
    if(key==='19'||key==='19b'){
      const a=row.people.me.place,b=row.people.hen.place,gap=Math.hypot(a[0]-b[0],a[2]-b[2]);
      if(!visible(row,'me')||!visible(row,'hen')||row.actors.me.pitch>-.45||
        Math.abs(row.actors.hen.pitch-.25)>.035||gap<.35||gap>.48||
        row.lamp.some(v=>v<=0||v>=1))throw Error('Low-angle blocking at '+row.frame);
    }
    if(key==='20'&&(!visible(row,'hen')||!visible(row,'cong_nhan')||
      row.actors.hen.pitch>=0||row.actors.cong_nhan.pitch>=0||row.lamp.some(v=>v<=0||v>=1)))
      throw Error('Walking frame '+row.frame);
    if(key==='7'&&row.frame>=1543&&[row.circuits.W,row.circuits.window,row.circuits.facade].some(v=>v!==0))
      throw Error('Powered street circuit at '+row.frame);
  }
}
const parts=[];
let at=0;
function keep(from,to){
  if(from===to)return;
  const file=local('keep-'+from+'.mp4');
  run('-ss',(from/30).toFixed(6),'-i',original,'-map','0:v:0','-frames:v',String(to-from),'-c:v','copy','-video_track_timescale','15360',file);
  parts.push({file,start:from,end:to,copy:true});
}
for(const s of takeShots){
  keep(at,s.start);
  const r=read(path.join(takes,s.id+'.json')),file=path.join(takes,s.id+'.mp4');
  if(r.beat!==s.key||r.revision!==revision||r.frames!==s.end-s.start||r.framing.length!==r.frames||
    r.worstSole>.001||r.worstBottom>.7001||r.forbiddenDraws||r.crossings||r.tier!==3||!/Apple.*Metal/.test(r.gpu))throw Error('Take QA failed '+s.key);
  checkFraming(s,r.framing);
  if(!/rc=crf [^\0]*?crf=15\.0\b/.test(fs.readFileSync(file).subarray(0,320*1024).toString('latin1')))throw Error('CRF not verified '+s.key);
  parts.push({file,start:s.start,end:s.end,copy:false});at=s.end;
}
keep(at,total);
const concat=local('cuts.txt');
fs.writeFileSync(concat,parts.map(p=>"file '"+p.file.replaceAll("'","'\\''")+"'\nduration "+((p.end-p.start)/30).toFixed(9)).join('\n')+'\n');
run('-f','concat','-safe','0','-auto_convert','0','-i',concat,'-map','0:v:0','-an','-c:v','copy','-video_track_timescale','15360','-movflags','+faststart',picture);
const oldPackets=packets(original),finalPackets=packets(picture),oldFrames=frameHashes(original),finalFrames=frameHashes(picture);
const streams=JSON.parse(execFileSync(ffprobe,['-v','error','-show_streams','-of','json',picture])).streams,v=streams[0];
if(streams.length!==1||v.codec_name!=='h264'||v.width!==1080||v.height!==1920||v.pix_fmt!=='yuv420p'||
   v.time_base!=='1/15360'||v.r_frame_rate!=='30/1'||v.avg_frame_rate!=='30/1'||v.color_space!=='bt709'||
   +v.nb_frames!==total||[oldPackets,finalPackets,oldFrames,finalFrames].some(a=>a.length!==total))throw Error('Invalid picture format');
if(finalPackets.some((p,i)=>p.pts!==512*i||p.duration!==512)||timeline.some(s=>!finalPackets[s.start].flags.includes('K')))throw Error('Invalid cut clock');
let copied=0;
for(const p of parts){
  const hashes=p.copy?oldFrames.slice(p.start,p.end):frameHashes(p.file);
  if(hashes.length!==p.end-p.start)throw Error('Missing take frames '+p.start);
  for(let i=p.start;i<p.end;i++){
    if(finalFrames[i]!==hashes[i-p.start]||p.copy&&finalPackets[i].data_hash!==oldPackets[i].data_hash)throw Error('Splice differs at '+i);
  }
  if(p.copy)copied+=hashes.length;
}
// Seek a few microseconds before the rational PTS. Accurate input seeking then
// decodes exactly this display frame, including either side of a hard cut.
const sampleTime=n=>Math.max(0,n/30-.00001).toFixed(6);
function luma(frame){
  const Y=run('-ss',sampleTime(frame),'-i',picture,'-vf','extractplanes=y','-frames:v','1','-pix_fmt','gray','-f','rawvideo','-');
  if(Y.length!==1080*1920)throw Error('Incomplete Y plane');
  return Y.reduce((sum,v)=>sum+v,0)/Y.length;
}
function relativeLuminance(frame){
  const rgb=run('-ss',sampleTime(frame),'-i',picture,'-frames:v','1','-pix_fmt','rgb24','-f','rawvideo','-');
  const linear=Array.from({length:256},(_,i)=>{
    const v=i/255;return v<.081?v/4.5:((v+.099)/1.099)**(1/.45);
  });
  if(rgb.length!==1080*1920*3)throw Error('Incomplete RGB frame');
  let sum=0;for(let i=0;i<rgb.length;i+=3)sum+=.2126*linear[rgb[i]]+.7152*linear[rgb[i+1]]+.0722*linear[rgb[i+2]];
  return sum/(1080*1920);
}
const before=luma(1542),after=luma(1543),held=luma(1573);
const linearBefore=relativeLuminance(1542),linearAfter=relativeLuminance(1543);
const street=takeShots.find(s=>s.key==='7');
const log=run('-ss',sampleTime(street.start),'-i',picture,'-frames:v',String(street.end-street.start),
  '-vf','signalstats,metadata=mode=print:key=lavfi.signalstats.YAVG:file=-','-f','null','-').toString();
const readings=[...log.matchAll(/lavfi\.signalstats\.YAVG=([\d.]+)/g)].map(x=>Number(x[1])).slice(0,street.end-street.start);
if(readings.length!==street.end-street.start)throw Error('Missing street luminance measurements');
const cut=1543-street.start,mean=a=>a.reduce((s,v)=>s+v,0)/a.length;
const litMean=mean(readings.slice(0,cut)),darkMean=mean(readings.slice(cut)),darkMax=Math.max(...readings.slice(cut));
if(Math.max(after,held,darkMax)/before>.55||darkMean/litMean>.55||linearAfter/linearBefore>.55)throw Error('Blackout luminance ratio '+JSON.stringify({before,after,held,darkMax}));
const samples=[
 ['1','Chú công nhân',[149,157,177]],['7','Mất điện trên phố',[1542,1543,1573]],
 ['18b','Hến ngẩng đầu',[3527,3569,3616]],['19 + 19b','Hai mẹ con dưới đèn',[3752,3868,3892]],
 ['20','Tối hôm sau',[3927,3966,3988]]
];
const cellW=218,cellH=388,gap=4,margin=16,rowH=459,sheetW=1378,sheetH=56+rowH*samples.length+12;
const font='/System/Library/Fonts/Helvetica.ttc';
const label=(txt,x,y,size,color='0xf4eee3')=>"drawtext=fontfile='"+font+"':text='"+txt+"':x="+x+':y='+y+':fontsize='+size+':fontcolor='+color;
const sheets=[];
for(const [i,[key,title,frames]] of samples.entries()){
  const strips=[];
  for(const [j,f] of frames.entries())for(const [n,file] of [original,picture].entries()){
    const tile=local('cell-'+i+'-'+j+'-'+n+'.png');
    run('-ss',sampleTime(f),'-i',file,'-vf','scale='+cellW+':'+cellH+':flags=lanczos','-frames:v','1',tile);
    strips.push(tile);
  }
  const row=local('row-'+i+'.png'),filters=[];
  for(let c=0;c<6;c++)filters.push('['+c+':v]setsar=1[v'+c+']');
  const x=c=>margin+c*(cellW+gap)+Math.floor(c/2)*9;
  filters.push(Array.from({length:6},(_,c)=>'[v'+c+']').join('')+'xstack=inputs=6:layout='+Array.from({length:6},(_,c)=>(x(c)-margin)+'_0').join('|')+':fill=0x172125,pad='+sheetW+':'+rowH+':'+margin+':38:color=0x172125,'+
    label('Cảnh '+key+'   '+title,margin,7,21)+','+frames.map((f,j)=>label('f'+f+'   '+(f/30).toFixed(2).replace('.',',')+' s',x(j*2)+145,434,16,'0xc6c7bc')).join(',')+'[row]');
  run(...strips.flatMap(f=>['-i',f]),'-filter_complex_threads','2','-filter_complex',filters.join(';'),'-map','[row]','-frames:v','1',row);
  sheets.push(row);
}
const sheet=local('fix_contact.jpg');
run(...sheets.flatMap(f=>['-i',f]),'-filter_complex_threads','2','-filter_complex',
  'vstack=inputs=5,pad='+sheetW+':'+sheetH+':0:56:color=0x172125'+','+
  label('TẬP 2     ĐÈN ĐƯỜNG KHÔNG THÍCH CÚI ĐẦU',margin,15,24)+','+
  label('Từng cặp ảnh     TRƯỚC  /  SAU',910,17,20,'0xffcf8b'),'-frames:v','1','-q:v','2',sheet);
fs.mkdirSync(output,{recursive:true});
fs.copyFileSync(picture,path.join(output,stem));fs.copyFileSync(sheet,path.join(output,'fix_contact.jpg'));
const audit={total,copied,replaced:total-copied,before,after,held,litMean,darkMean,darkMax,linearBefore,linearAfter,ratio:after/before,signalRatio:(after-16)/(before-16),
  source:hash(original),sha256:hash(picture),sheet:hash(sheet),samples};
fs.writeFileSync(local('audit.json'),JSON.stringify(audit,null,2)+'\n');
console.log(JSON.stringify(audit));
