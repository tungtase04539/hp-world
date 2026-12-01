// Compose the approved HENFILM5 picture and the new cast takes, then audit both deliveries.
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {makeCut,fps,pictureSeconds,gradeFilter} from './edition_a.mjs';
import {players,recastCut,rolesFor} from './recast_cut.mjs';
import {yawTable} from './check_yaw.mjs';
import {verifyMasters} from './verify.mjs';
import {ffmpeg,sharedRoot,live,marketReplay} from './session.mjs';

const takes=path.resolve(process.argv[2]??'E/takes'),portraits=path.resolve(process.argv[3]??'E/portraits');
const stem='hen_tap1A_picture_1080x1920',out=path.join(sharedRoot,'jobs-out/HENFILM6');
const original=path.join(sharedRoot,'jobs-out/HENFILM5',stem+'.mp4'),input=path.join(sharedRoot,'promo/hen/ep1b');
const audio=path.join(input,'mix.wav'),hash=f=>createHash('sha256').update(fs.readFileSync(f)).digest('hex');
if(hash(original)!=='632f0476f7e31e78c3fc5ee718e3552ff349c0ca88e196871c199ab8cf627194')throw Error('Unexpected HENFILM5 master');
const cut=recastCut(makeCut(JSON.parse(fs.readFileSync(path.join(input,'timeline.json')))));
const records=new Map(cut.map(s=>[s.key,JSON.parse(fs.readFileSync(path.join(takes,s.id+'.json')))]));
const yaw=yawTable(cut,s=>records.get(s.key));
if(!yaw.pass)throw Error(yaw.table);
const reuse=new Set(cut.filter(s=>!rolesFor(s).length).map(s=>s.key));
for(const shot of cut){
  const r=records.get(shot.key),copied=reuse.has(shot.key);
  if(r.frames!==shot.end-shot.start||r.mode!==(copied?'motion':'master')||r.revision!==(copied?marketReplay.revision:live)||
    r.pageErrors.length||r.tier!==3||!r.gpu.includes('Metal')||r.canvas.join('x')!=='1080x1920')throw Error('Incomplete take '+shot.key);
  if(copied)continue;
  if(r.cast!=='meshy')throw Error('Wrong cast in '+shot.key);
  for(const id of shot.cast){
    const a=r.subjects[id],kind=players[id]?.name??'hen_rigged';
    if(r.samples.some(s=>s.actors[id]?.kind!==kind)||a.soleError>.006||(a.seatedError??0)>.006)
      throw Error('Cast or surface contact '+shot.key+' '+id+' '+JSON.stringify(a));
    if(a.x[0]<0||a.x[1]>1||a.y[0]<0||a.y[1]>.70||!(a.bottom<.70))throw Error('Caption framing '+shot.key+' '+id+' '+JSON.stringify(a));
  }
  if(r.subjects.elder&&(r.subjects.elder.handleGap>.004||r.samples.some(p=>p.actors.elder.rod!==10||p.actors.elder.seat<=0)))
    throw Error('Fishing rod or stool');
  if(shot.key==='2'){
    const working=r.market.filter(p=>p.lower===1);
    if(!working.length||working.some(p=>p.gap==null||p.gap<0||p.gap>.003)||r.samples.some(p=>p.actors.vendor.seat!==.38))
      throw Error('Seated market performance');
  }
  if(r.subjects.caller&&r.samples.some(p=>p.actors.caller.phone!==5))throw Error('Missing telephone');
  if(['8','12'].includes(shot.key)&&!(r.shallowestBottom<-.25&&r.samples.every(p=>['kidA','kidB','kidC'].every((id,i)=>p.actors[id].deckStation===i))))
    throw Error('Boat continuity');
  if(shot.key==='12'&&r.minCompleteHulls!==r.fleetSize)throw Error('Cropped fleet');
  if(shot.key==='14b'&&r.visibility.some(v=>v.ships.join()!=='C16'))throw Error('Pilot boat insert');
  if(['14','15b'].includes(shot.key)&&r.visibility.some(v=>v.ships.length<12))throw Error('Fleet panorama');
  if(['14','14b'].includes(shot.key)&&r.subjects.hen.crossingFrames!==0)throw Error('Approach collision in '+shot.key);
  if(['15','15b'].includes(shot.key)){
    const h=r.subjects.hen;
    if(!(h.crossingFrames===0&&h.joinedGap<.045&&h.surfaceGap<.001&&h.bodyGap[0]>=.10&&h.bodyGap[1]<=.15&&h.handY[1]<.70))
      throw Error('Hand-hold '+shot.key+' '+JSON.stringify(h));
  }
}
const scratch=fs.mkdtempSync(path.join(sharedRoot,'tmp/HENFILM6-splice-')),local=file=>path.join(scratch,file);
const run=(...args)=>execFileSync(ffmpeg,['-nostdin','-v','error','-xerror','-y','-threads','3','-filter_threads','2',...args],{stdio:['ignore','ignore','inherit']});
const font='/System/Library/Fonts/Helvetica.ttc';
function caption(label,y,size){
  return `drawtext=fontfile=${font}:text='${label}':x=10:y=${y}:fontsize=${size}:fontcolor=0xf4eee6`;
}
try{
  const clip=name=>reuse.has(cut.find(s=>s.id+'.mp4'===name)?.key)?local(name):path.join(takes,name);
  for(const s of cut.filter(s=>reuse.has(s.key))){
    run('-ss',String(s.start/fps),'-i',original,'-map','0:v:0','-frames:v',String(s.end-s.start),
      '-c:v','copy','-video_track_timescale','15360',clip(s.id+'.mp4'));
  }
  const concat=local('cuts.txt');
  fs.writeFileSync(concat,cut.map(s=>"file '"+clip(s.id+'.mp4').replaceAll("'","'\\''")+"'\nduration "+((s.end-s.start)/fps).toFixed(9)).join('\n')+'\n');
  const picture=local(stem+'.mp4'),preview=local(stem+'_preview_with_audio.mp4');
  run('-f','concat','-auto_convert','0','-safe','0','-i',concat,'-map','0:v:0','-an','-c:v','copy',
    '-video_track_timescale','15360','-movflags','+faststart',picture);
  run('-i',picture,'-i',audio,'-map','0:v:0','-map','1:a:0','-c:v','copy','-c:a','alac','-t',String(pictureSeconds),
    '-video_track_timescale','15360','-movflags','+faststart',preview);
  const audit=verifyMasters(cut,clip,picture,preview,audio,{original,reuse});
  for(const s of cut){
    const label=s.key+'     '+(s.start/fps).toFixed(2).replace('.',',')+' s';
    run('-ss',String(s.sampleFrame/fps),'-i',picture,'-frames:v','1','-vf',
      'scale=216:384:flags=lanczos,pad=220:410:2:0:color=0x1e272b,'+caption(label,390,13),local(s.id+'.png'));
  }
  const contact=local('hen_tap1A_contact.jpg');
  run('-start_number','1','-i',local('f%02d.png'),'-vf','tile=5x4','-frames:v','1','-q:v','2',contact);
  const subjects=[
    ['elder','13','Ông nội'],['mother','7b','Mẹ Hến'],['vendor','2','Cô bán cá'],
    ['kidA','8','Bé trai'],['kidB','8','Bé gái'],['worker','4','Công nhân cảng'],['caller','4','Người sơ mi'],
  ];
  for(const [i,[id,key,name]] of subjects.entries()){
    const shot=cut.find(s=>s.key===key);
    run('-i',path.join(portraits,id+'.png'),'-frames:v','1','-vf',[gradeFilter[shot.grade],
      'crop=1080:1440:0:165','scale=288:384:flags=lanczos','pad=288:429:0:0:color=0x1e272b',caption(name+'  ·  '+key,397,18)].join(','),local('portrait'+i+'.png'));
  }
  const strip=local('cast_strip.jpg');
  run('-i',local('portrait%d.png'),'-vf','tile=7x1:padding=3:color=0x1e272b','-frames:v','1','-q:v','2',strip);
  fs.mkdirSync(out,{recursive:true});
  for(const file of [picture,preview,contact,strip])fs.renameSync(file,path.join(out,path.basename(file)));
  fs.writeFileSync(path.join(takes,'verify.json'),JSON.stringify(audit,null,2));
  fs.writeFileSync(path.join(takes,'yaw.md'),yaw.table+'\n');
  console.log(JSON.stringify({frames:audit.checkedPictures,copied:audit.copiedFrames,cuts:audit.verifiedCuts}));
}finally{fs.rmSync(scratch,{recursive:true,force:true});}
