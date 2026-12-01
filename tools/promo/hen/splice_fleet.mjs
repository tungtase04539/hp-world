// Finish the four Bến Bính takes against the approved HENFILM4 picture.
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {makeCut,fps,gradeFilter,plateHour,pictureSeconds} from './edition_a.mjs';
import {yawTable} from './check_yaw.mjs';
import {ffmpeg,ffprobe,sharedRoot,live,marketReplay} from './session.mjs';
import {verifyMasters} from './verify.mjs';
import {pngSize} from '../ffmpeg.mjs';

const takes=path.resolve(process.argv[2]??'E/finale'),out=path.join(sharedRoot,'jobs-out/HENFILM5');
const inputs=path.join(sharedRoot,'promo/hen/ep1b'),stem='hen_tap1A_picture_1080x1920';
const original=path.join(sharedRoot,'jobs-out/HENFILM4',stem+'.mp4'),audio=path.join(inputs,'mix.wav');
const originalHash=createHash('sha256').update(fs.readFileSync(original)).digest('hex');
if(originalHash!=='108e3b6636bd8943af25f7fd28ce227952166b2b18e98a8a3fb9941db2d68cc9')throw Error('Unexpected parent picture');
const cut=makeCut(JSON.parse(fs.readFileSync(path.join(inputs,'timeline.json'))));
const records=new Map(cut.map(s=>[s.key,JSON.parse(fs.readFileSync(path.join(takes,s.id+'.json')))]));
const yaw=yawTable(cut,s=>records.get(s.key));
if(!yaw.pass)throw Error(yaw.table);
for(const s of cut.slice(0,-4)){
  const r=records.get(s.key);
  if(r.mode!=='motion'||r.revision!==marketReplay.revision||r.pageErrors.length)throw Error('Expected HENFILM4 cast replay for '+s.key);
}
const shots=cut.slice(-4),first=shots[0].start,last=shots.at(-1).end;
if(shots.map(s=>s.key).join()!=='14,14b,15,15b'||shots.map(s=>s.start).join()!=='3174,3300,3426,3495'||last!==3615)
  throw Error('Unrecognised final cuts');
const fleetAudit=[];
for(const s of shots){
  const r=records.get(s.key),n=s.end-s.start;
  if(r.mode!=='master'||r.revision!==live||r.fleetSize!==35||r.frames!==n||r.visibility.length!==n||r.pageErrors.length||r.tier!==3||
    !/Apple.*Metal/.test(r.gpu)||r.canvas.join('x')!=='1080x1920'||r.hour!==s.hour||
    r.samples.some(p=>p.actors.hen?.kind!=='hen_rigged'||p.actors.mother?.kind!=='P1_l0_f0'||p.night<.9))
    throw Error('Incomplete city or cast in beat '+s.key);
  for(const id of s.cast){
    const subject=r.subjects[id];
    if(subject.x[0]<.20||subject.x[1]>.80||subject.y[0]<0||subject.y[1]>.70)throw Error('Cast framing in '+s.key);
  }
  const wide=s.key==='14'||s.key==='15b';
  for(const [i,v] of r.visibility.entries()){
    if(v.frame!==s.start+i||!Object.keys(v.bottom).length||Object.values(v.bottom).some(y=>!(y>=0&&y<.70)))
      throw Error('Actor in caption band at '+v.frame);
    if(wide&&v.ships.length<12||s.key==='14b'&&v.ships.join()!=='C16')throw Error('Fleet readability at '+v.frame);
  }
  if(wide)for(const {evidence:e} of r.samples){
    const centers=e.boxes.filter(b=>e.readable.includes(b.id)).map(b=>(b.x[0]+b.x[1])/2);
    for(let x=0;x<540;x+=135)if(!centers.some(v=>v>=x&&v<x+135))throw Error('Empty horizontal quarter in '+s.key);
  }
  if(s.key==='14b'&&r.samples.some(p=>p.fleet.join()!=='C16'))throw Error('Unexpected vessel in the horn insert');
  const hero=r.subjects.hen;
  if(['15','15b'].includes(s.key)&&!(hero.crossingFrames===0&&hero.joinedGap<.045&&hero.surfaceGap<.01&&
    hero.handX[0]>.2&&hero.handX[1]<.8&&hero.handY[1]<.70))throw Error('Hand contact in '+s.key);
  fleetAudit.push({key:s.key,start:s.start,end:s.end,readable:[Math.min(...r.visibility.map(v=>v.ships.length)),
    Math.max(...r.visibility.map(v=>v.ships.length))],bottom:Math.max(...r.visibility.flatMap(v=>Object.values(v.bottom))),
    ids:r.samples[1].evidence.readable});
}
const plate=records.get('15b').plate;
if(!plate||plate.cast.length||plate.ships.length<12||Math.abs(plate.hour-plateHour)>.001)throw Error('Endcard city plate');
const temp=fs.mkdtempSync(path.join(sharedRoot,'tmp/HENFILM5-splice-')),local=f=>path.join(temp,f);
const run=(...args)=>execFileSync(ffmpeg,['-nostdin','-v','error','-xerror','-y','-threads','3','-filter_threads','2',...args],{stdio:['ignore','ignore','inherit']});
const prefix={key:'prefix',id:'prefix',start:0,end:first},sections=[prefix,...shots];
const clip=name=>name==='prefix.mp4'?local(name):path.join(takes,name);
try{
  run('-i',original,'-map','0:v:0','-frames:v',String(first),'-c:v','copy','-video_track_timescale','15360',clip('prefix.mp4'));
  const concat=local('cuts.txt');
  fs.writeFileSync(concat,sections.map(s=>"file '"+clip(s.id+'.mp4').replaceAll("'","'\\''")+"'\nduration "+((s.end-s.start)/fps).toFixed(9)).join('\n')+'\n');
  const picture=local(stem+'.mp4'),preview=local(stem+'_preview_with_audio.mp4');
  run('-f','concat','-auto_convert','0','-safe','0','-i',concat,'-map','0:v:0','-an','-c:v','copy',
    '-video_track_timescale','15360','-movflags','+faststart',picture);
  run('-i',picture,'-i',audio,'-map','0:v:0','-map','1:a:0','-c:v','copy','-c:a','alac','-t',String(pictureSeconds),
    '-video_track_timescale','15360','-movflags','+faststart',preview);
  const audit=verifyMasters(sections,clip,picture,preview,audio,{original,reuse:new Set(['prefix'])});
  const packets=JSON.parse(execFileSync(ffprobe,['-v','error','-select_streams','v:0','-show_packets','-show_entries',
    'packet=pts,flags','-of','json',picture],{maxBuffer:2*1024*1024})).packets;
  const keys=new Set(packets.filter(p=>p.flags.includes('K')).map(p=>p.pts/512));
  if(cut.some(s=>!keys.has(s.start)))throw Error('Missing cut keyframe');
  const endbg=local('endbg.png');
  run('-i',path.join(takes,'endbg-raw.png'),'-vf',gradeFilter[shots.at(-1).grade]+',format=rgb24','-frames:v','1',endbg);
  const {width,height}=pngSize(fs.readFileSync(endbg));
  if(width!==1080||height!==1920)throw Error('Endcard dimensions');
  const frames=[3174,3266,3314,3408,3430,3484,3538,3598],strip=local('final_strip.jpg');
  const select=frames.map(n=>'eq(n,'+n+')').join('+');
  run('-i',picture,'-vf',"select='"+select+"',scale=360:640:flags=lanczos",'-vsync','0',local('frame%d.png'));
  for(const [i,n] of frames.entries()){
    const beat=shots.find(s=>n>=s.start&&n<s.end);
    const label=beat.key+'     '+(n/fps).toFixed(2).replace('.',',')+' s';
    run('-i',local('frame'+(i+1)+'.png'),'-vf',"pad=360:680:0:0:color=0x1e272b,drawtext=fontfile=/System/Library/Fonts/Helvetica.ttc:text='"+
      label+"':fontsize=18:fontcolor=0xf4edde:x=12:y=651",'-frames:v','1',local('cell'+i+'.png'));
  }
  run('-i',local('cell%d.png'),'-vf','tile=4x2:padding=4:color=0x1e272b','-frames:v','1','-q:v','2',strip);
  fs.mkdirSync(out,{recursive:true});
  for(const file of [picture,preview,endbg,strip])fs.renameSync(file,path.join(out,path.basename(file)));
  fs.writeFileSync(path.join(takes,'verify.json'),JSON.stringify({...audit,cutKeyframes:cut.length,originalHash,fleetAudit,plate,stripFrames:frames},null,2));
  fs.writeFileSync(path.join(takes,'yaw.md'),yaw.table+'\n');
  console.log(JSON.stringify({checked:audit.checkedPictures,prefix:audit.copiedFrames,cutKeyframes:cut.length,fleetAudit,plate}));
}finally{fs.rmSync(temp,{recursive:true,force:true});}
