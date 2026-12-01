import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {makeCut,gradeFilter,pictureSeconds} from './edition_a.mjs';
import {verifyMasters} from './verify.mjs';
import {yawTable} from './check_yaw.mjs';
import {ffmpeg,ffprobe,output,sharedRoot} from './session.mjs';

const argv=process.argv.slice(2),opt=(k,d)=>argv.includes(k)?argv[argv.indexOf(k)+1]:d;
const mode=opt('--mode','master'), dir=path.resolve(opt('--input','E/master-hen'));
if(!['probe','draft','master'].includes(mode))throw Error('Unknown finish mode '+mode);
const inputs=path.join(sharedRoot,'promo/hen/ep1b');
const beats=makeCut(JSON.parse(fs.readFileSync(path.join(inputs,'timeline.json'))));
const reuse=new Set(opt('--reuse','').split(',').filter(Boolean));
if([...reuse].some(key=>!beats.some(b=>b.key===key))||reuse.size&&mode!=='master')throw Error('Invalid beats for stream copy');
const stage=fs.mkdtempSync(path.join(sharedRoot,'tmp/HENFILM3-compose-'));
const probe=file=>JSON.parse(execFileSync(ffprobe,['-v','error','-show_streams','-show_format','-of','json',file]));
const codec=(...args)=>execFileSync(ffmpeg,['-nostdin','-hide_banner','-v','error','-y','-threads','3','-filter_threads','2',...args],{stdio:['ignore','pipe','inherit']});
const sheetName=opt('--sheet',mode==='master'?'hen_tap1A_contact.jpg':'draft_contact.jpg');
const destination=output;
fs.mkdirSync(destination,{recursive:true});
const sheet=path.join(destination,sheetName), note=path.join(sharedRoot,'jobs-out/PROMO_SHARED/HENFILM3_NOTE.txt');
const copied=new Set(beats.filter(s=>reuse.has(s.key)).map(s=>s.id+'.mp4'));
const at=(name)=>path.join(copied.has(name)?stage:dir,name), stem='hen_tap1A_picture_1080x1920';
const picture=path.join(output,stem+'.mp4'), preview=path.join(output,stem+'_preview_with_audio.mp4');
const original=path.join(sharedRoot,'jobs-out/HENFILM2',stem+'.mp4');
try{
  const meta=beats.map(s=>JSON.parse(fs.readFileSync(at(s.id+'.json'))));
  if(mode==='master'){
    const {table,pass}=yawTable(beats,s=>meta[s.number-1]);
    console.log(table);
    if(!pass)throw Error('Actor yaw failed');
  }
  if(mode!=='probe'){
    for(const [i,s] of beats.entries()){
      if(mode==='master'&&meta[i].mode!==(reuse.has(s.key)?'motion':'master'))throw Error(s.id+' wrong pose source');
      if(reuse.has(s.key)){
        codec('-ss',String(s.start/30),'-i',original,'-map','0:v:0','-frames:v',String(s.end-s.start),
          '-c:v','copy','-video_track_timescale','15360',at(s.id+'.mp4'));
      }
      const stream=probe(at(s.id+'.mp4')).streams;
      const step=mode==='master'?1:3, n=Math.ceil((s.end-s.start)/step);
      if(stream.length!==1||stream[0].codec_name!=='h264'||+stream[0].nb_frames!==n||+meta[i].frames!==n||stream[0].r_frame_rate!==(30/step)+'/1')throw Error(s.id+' incomplete');
      if(mode==='master'){
        const record=meta[i],hero=record.subjects.hen;
        if(record.pageErrors.length||record.tier!==3||record.canvas.join('x')!=='1080x1920')throw Error(s.id+' capture audit');
        for(const id of s.cast){
          const subject=record.subjects[id];
          if(!subject||subject.x[0]<.2||subject.x[1]>.8||subject.y[0]<0||subject.y[1]>.70)
            throw Error(s.id+' framing: '+id+' '+JSON.stringify(subject));
        }
        const identities={hen:'hen_rigged',mother:'P1_l0_f0',kidA:'P8_l2_f1',kidB:'P5_l1_f0',kidC:'P5_l2_f1',elder:'captain'};
        if(Object.values(record.subjects).some(a=>a.soleError>.006||a.seatedError>.006))throw Error(s.id+' shoe support');
        for(const sample of record.samples){
          for(const id of s.cast)if(identities[id]&&sample.actors[id].kind!==identities[id])throw Error(s.id+' cast: '+id);
          if(sample.actors.elder && sample.actors.elder.rod!==10)throw Error(s.id+' live fishing rod');
          if(s.key==='14b' && sample.fleet.join()!=='C16')throw Error(s.id+' lone pilot boat');
          const a=sample.actors.hen;
          if(a?.seatContact==null)continue;
          if(Math.max(Math.abs(a.leftSole-a.base[1]),Math.abs(a.rightSole-a.base[1]),Math.abs(a.seatContact-a.base[1]-a.seat))>.006)
            throw Error(s.id+' seated support');
        }
        if(s.key==='12' && (record.minShips!==(record.fleetSize??19)||record.minCompleteHulls!==(record.fleetSize??19)))throw Error('Full fleet outside the crane frame');
        if(s.key==='9' && !(hero.railGap<.025))throw Error('Rail out of reach');
        if(['15','15b'].includes(s.key) && !(hero.crossingFrames===0 && hero.joinedGap<.045 && hero.surfaceGap<.01 &&
          hero.handX[0]>=.2 && hero.handX[1]<=.8 && hero.handY[0]>=0 && hero.handY[1]<=.70))throw Error(s.id+' hand contact');
        if(s.key==='8'&&!(record.shallowestBottom<=-.25))throw Error(s.id+' boat off its navigable route');
      }
    }
  }
  const timeLabel=frame=>(frame/30).toFixed(2)+' s';
  const font='/System/Library/Fonts/Helvetica.ttc';
  for(const [i,s] of beats.entries()){
    const src=mode==='probe'?at(s.id+'.png'):at(s.id+'.mp4');
    const n=Math.floor((meta[i].sampleFrame-s.start)/(mode==='draft'?3:1));
    const sel=mode==='probe'?gradeFilter[s.grade]:`select=eq(n\\,${n})`;
    const label=s.key+'     '+timeLabel(s.start);
    const filter=[sel,'scale=216:384:flags=lanczos','pad=220:408:2:0:color=0x182329',
      `drawtext=fontfile=${font}:text='${label}':x=11:y=389:fontsize=12:fontcolor=0xf1eee6`].join(',');
    codec('-i',src,'-vf',filter,'-frames:v','1',path.join(stage,s.id+'.png'));
  }
  const tempSheet=path.join(stage,path.basename(sheetName));
  codec('-start_number','1','-i',path.join(stage,'f%02d.png'),'-vf','tile=5x4','-frames:v','1','-q:v','2',tempSheet);
  if(mode!=='master')fs.renameSync(tempSheet,sheet);
  if(mode!=='master'){
    // A new contact sheet must preserve a terminal handoff from this job.
    try{fs.writeFileSync(note,'DRAFT_READY\n',{flag:'wx'});}
    catch(error){if(error.code!=='EEXIST')throw error;}
  }
  if(mode==='master'){
    const concat=path.join(stage,'concat.txt');
    fs.writeFileSync(concat,beats.map(s=>"file '"+at(s.id+'.mp4').replaceAll("'","'\\''")+"'\nduration "+((s.end-s.start)/30).toFixed(9)).join('\n')+'\n');
    const p=path.join(stage,'picture.mp4'),v=path.join(stage,'preview.mp4');
    // Explicit clip durations retain display order and frame-accurate offsets across B-frames.
    codec('-f','concat','-auto_convert','0','-safe','0','-i',concat,'-map','0:v:0','-an','-c:v','copy','-video_track_timescale','15360','-movflags','+faststart',p);
    const audio=path.join(inputs,'mix.wav');
    codec('-i',p,'-i',audio,'-map','0:v:0','-map','1:a:0','-c:v','copy','-c:a','alac','-t',String(pictureSeconds),'-video_track_timescale','15360','-movflags','+faststart',v);
    const audit=verifyMasters(beats,at,p,v,audio,reuse.size?{original,reuse}:undefined);
    fs.renameSync(p,picture);fs.renameSync(v,preview);fs.renameSync(tempSheet,sheet);
    fs.writeFileSync(at('verify.json'),JSON.stringify(audit,null,2));
  }
  console.log(sheet);
}finally{fs.rmSync(stage,{recursive:true,force:true});}
