// Finish only the Chợ Sắt reshoot against the approved HENFILM3 picture.
import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {makeCut, fps, pictureSeconds} from './edition_a.mjs';
import {checkBeat} from './check_yaw.mjs';
import {ffmpeg, sharedRoot} from './session.mjs';
import {verifyMasters} from './verify.mjs';

const takeDir=path.resolve(process.argv[2]??'E/market-master');
const output=path.join(sharedRoot,'jobs-out/HENFILM4'),inputs=path.join(sharedRoot,'promo/hen/ep1b');
const stem='hen_tap1A_picture_1080x1920', original=path.join(sharedRoot,'jobs-out/HENFILM3',stem+'.mp4');
const cut=makeCut(JSON.parse(fs.readFileSync(path.join(inputs,'timeline.json'))));
const beat=cut.find(s=>s.key==='2'), record=JSON.parse(fs.readFileSync(path.join(takeDir,beat.id+'.json')));
const [actor]=checkBeat(beat,record), samples=record.market;
if(beat.start!==168||beat.end!==306||record.frames!==138||record.mode!=='master'||record.hour!==8.25||
   record.pageErrors.length||record.tier!==3||/software|swiftshader|llvmpipe/i.test(record.gpu)||
   record.canvas.join('x')!=='1080x1920'||samples?.length!==record.frames||
   record.samples.some(s=>s.actors.vendor.kind!=='coba'||s.night!==0)||record.subjects.vendor.soleError>.006)
  throw Error('Missing Chợ Sắt master, morning light or original vendor');
const subject=record.subjects.vendor;
if(actor.id!=='vendor'||!actor.pass||actor.face.span<15||
   [actor.hips,actor.torso,actor.face,actor.body].some(trace=>trace.reversals!==0))
  throw Error('Vendor must make a single purposeful turn and hold');
const contacts=samples.filter(s=>s.gap!==null);
const safe=([x,y])=>x>=0&&x<=1&&y>=0&&y<=.7;
if(samples.some((s,i)=>s.frame!==beat.start+i||!safe(s.handScreen)||!safe(s.catchScreen)||
     !(s.basinBottom>0&&s.basinBottom<=.70)||(i>0&&s.turn<samples[i-1].turn))||
   subject.y[1]>.70||subject.x[0]<.2||subject.x[1]>.8)
  throw Error('Caption clearance or continuity failed');
if(samples[0].mouth!==0||!samples.some(s=>s.mouth===1&&s.turn===0)||
   !samples.some(s=>s.mouth===1&&s.turn>0&&s.turn<1&&s.lower===0)||
   !samples.some(s=>s.turn===1&&s.mouth===1&&s.lower===0)||
   !contacts.length||contacts[0].frame>beat.end-30||contacts.at(-1).frame!==beat.end-1||
   contacts.some((s,i)=>s.frame!==contacts[0].frame+i||s.lower!==1||s.turn!==1||s.mouth!==0||
     !Array.isArray(s.contact)||!(Math.abs(s.gap)<=.002)))
  throw Error('Mouth, glance or hand-to-fish contact failed');
const sweep=Math.hypot(...contacts[0].contact.map((v,i)=>v-contacts.at(-1).contact[i]));
if(sweep<.06||sweep>.14)throw Error('Expected one short smoothing gesture across the catch');

const sections=[{key:'before',id:'before',start:0,end:beat.start},beat,
  {key:'after',id:'after',start:beat.end,end:cut.at(-1).end}];
const stage=fs.mkdtempSync(path.join(sharedRoot,'tmp/HENFILM4-splice-'));
const local=name=>path.join(stage,name);
const clip=name=>name===beat.id+'.mp4'?path.join(takeDir,name):local(name);
const run=(...args)=>execFileSync(ffmpeg,['-nostdin','-v','error','-xerror','-y','-threads','3','-filter_threads','2',...args],{stdio:['ignore','ignore','inherit']});
try{
  for(const s of [sections[0],sections[2]]){
    run('-ss',String(s.start/fps),'-i',original,'-map','0:v:0','-frames:v',String(s.end-s.start),
      '-c:v','copy','-video_track_timescale','15360',clip(s.id+'.mp4'));
  }
  const concat=local('cuts.txt');
  fs.writeFileSync(concat,sections.map(s=>"file '"+clip(s.id+'.mp4').replaceAll("'","'\\''")+"'\nduration "+((s.end-s.start)/fps).toFixed(9)).join('\n')+'\n');
  const picture=local('picture.mp4'),preview=local('preview.mp4'),audio=path.join(inputs,'mix.wav');
  run('-f','concat','-auto_convert','0','-safe','0','-i',concat,'-map','0:v:0','-an','-c:v','copy',
    '-video_track_timescale','15360','-movflags','+faststart',picture);
  run('-i',picture,'-i',audio,'-map','0:v:0','-map','1:a:0','-c:v','copy','-c:a','alac','-t',String(pictureSeconds),
    '-video_track_timescale','15360','-movflags','+faststart',preview);
  const audit=verifyMasters(sections,clip,picture,preview,audio,{original,reuse:new Set(['before','after'])});
  const stripFrames=[168,189,212,234,268,305];
  const strip=local('beat2_strip.jpg'), select=stripFrames.map(n=>'eq(n,'+n+')').join('+');
  run('-i',picture,'-vf',"select='"+select+"',scale=360:640:flags=lanczos,tile=6x1:padding=4:color=0x26302e",
    '-frames:v','1','-q:v','2',strip);
  fs.mkdirSync(output,{recursive:true});
  fs.renameSync(picture,path.join(output,stem+'.mp4'));
  fs.renameSync(preview,path.join(output,stem+'_preview_with_audio.mp4'));
  fs.renameSync(strip,path.join(output,'beat2_strip.jpg'));
  const result={...audit,stripFrames,yaw:actor,firstContact:contacts[0].frame,contactFrames:contacts.length,
    maxAbsGap:Math.max(...contacts.map(s=>Math.abs(s.gap))),sweep,
    lowestBasin:Math.max(...samples.map(s=>s.basinBottom)),lowestHand:Math.max(...samples.map(s=>s.handScreen[1]))};
  fs.writeFileSync(path.join(takeDir,'verify.json'),JSON.stringify(result,null,2));
  console.log(JSON.stringify({checked:audit.checkedPictures,copied:audit.copiedFrames,firstContact:result.firstContact,contactFrames:contacts.length}));
}finally{fs.rmSync(stage,{recursive:true,force:true});}
