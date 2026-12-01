import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {actorDir,sharedRoot,ffmpeg} from './session.mjs';
import {openCity,inputs,destination,liveSha} from './session_b.mjs';
import {readHandoff,glbClips} from './handoff.mjs';
import {servePlayers} from './recast_handoff.mjs';
import {makeCut,flashback,frameAt,retakeKeys,retakeRevision} from './edition_b.mjs';
import {buildFfmpegArgs,openEncoder,pngSize} from '../ffmpeg.mjs';
const argv=process.argv.slice(2),mode=argv.includes('--master')?'master':argv.includes('--contacts')?'contacts':'stills';
const retake=argv.includes('--retake');
const selected=argv.find(a=>a.startsWith('--beats='))?.slice(8).split(',')??(retake?retakeKeys:mode==='contacts'?['11','18b','19','19b']:null);
const [width,height]=mode==='master'?[1080,1920]:[360,640];
const dir=path.resolve('E',retake?'retake':'.',mode),take=f=>path.join(dir,f);
const timeline=JSON.parse(fs.readFileSync(path.join(inputs,'timeline.json')));
const kerb=JSON.parse(fs.readFileSync(path.join(destination,'probe/kerb.json')));
const cut=makeCut(timeline),shots=cut.filter(s=>!selected||selected.includes(s.key));
if(!shots.length||selected?.some(id=>!shots.some(s=>s.key===id)))throw Error('Unknown beat');
if(retake){
  if(shots.some(s=>!retakeKeys.includes(s.key)))throw Error('Beat outside reshoot');
  for(const s of shots)s.retake=true;
}
const hero=readHandoff(actorDir),files=new Map();
for(const id of ['ong','me','ban_ca','be_gai','be_trai','so_mi','cong_nhan']){
  const file=id+'_anim_all.glb',disk=path.join(sharedRoot,'promo/cast',id,file);
  if(!glbClips(disk).length)throw Error('Missing actor clips '+id);files.set(file,disk);
}
fs.mkdirSync(dir,{recursive:true});
const recollection=path.resolve('E','memory-'+mode);fs.mkdirSync(recollection,{recursive:true});
const sampleTimes={'1':[2.5,4.95,5.03,5.23,5.84],'2':[7.8,9.88,11.5],'3':[20.0],'4':[27.48,29.18],'5':[39.02,41.43],
 '7':[50.9,51.40,51.44],'10':[67.65],'12':[72.77,75.06],'14':[82.35,84.04,86.8],'16':[93.59,93.84,94.23,94.63],
 '17':[107.51,109.1],'18':[113.18,114.6],'18b':[116.7,119.1,122.22],'19':[125.40,126.9],'20b':[135.23,137.26]};
if(retake)Object.assign(sampleTimes,{
 '1':[.2,3,4.65,4.95,5.07,5.5,5.9,6.24],'7':[51.40,51.44,52.2],
 '18b':[116.24,117.6,118.4,119.4,120.5,124.6],'19':[124.74,127.0,129.12],
 '19b':[129.20,129.96,130.43],'20':[130.5,131.2,132.2,132.74,133.9]
});
const checksum=b=>createHash('sha256').update(b).digest('hex');
await openCity(width,height,new Set(hero.files),async(page,gpu,errors)=>{
  if(mode==='master'&&gpu.revision!==(retake?retakeRevision:liveSha()))throw Error('Master needs latest merged live package');
  await servePlayers(page,files);
  await page.evaluate(async()=>{
    window.film=await import('/__hen/cast_b.mjs');
    __promoClock.engage(30);
  });
  for(const shot of shots){
    const begin=Date.now();console.log('Đặt cảnh',shot.key);
    await page.evaluate(async({shot,hero,kerb})=>{
      henStage.action=null;
      await film.prepare(shot,hero,kerb.rows);
      window.seconds=shot.time;film.cue(seconds);henStage.action=()=>film.play(seconds);
    },{shot,hero,kerb});
    let quiet=0;
    for(let j=0;j<95;j++){
      const busy=await page.evaluate(async()=>{henStage.step();return (await import('/js/assets.js')).assetsBusy()||!!__hp.world.lmProc?.pending;});
      quiet=busy?0:quiet+1;if(j>=14&&quiet>=6)break;
    }
    await page.evaluate(()=>{henStage.hideLabels();film.refresh();});
    const samples=new Set([...(sampleTimes[shot.key]??[]).map(frameAt),shot.sample]);
    const frames=mode!=='stills'?Array.from({length:shot.end-shot.start},(_,i)=>shot.start+i):[...samples].sort((a,b)=>a-b);
    const meta={...gpu,beat:shot.key,start:shot.start,end:shot.end,yaw:[],frames:0,worstSole:0,worstBottom:0,
      coatGap:0,crossings:0,crossingFrames:[],forbiddenDraws:0,samples:[],replays:[]};
    let encoder;
    if(mode==='master'){
      const args=buildFfmpegArgs({fps:30,width,height,crf:15,preset:'fast',out:take(shot.id+'.partial.mp4')});
      const vf=args.indexOf('-vf')+1;
      if(shot.key==='20b')args[vf]+=',fade=t=out:s='+(shot.end-shot.start-15)+':n=14';
      if(shot.key==='1'){
        const font='/System/Library/Fonts/Supplemental/Georgia Italic.ttf';
        const alpha="if(lt(t,0.5),(t-0.1)/0.4,if(lt(t,2.5),1,(3.0-t)/0.5))";
        for(const [line,y] of [['Đèn đường',824],['không thích cúi đầu',899]])args[vf]+=",drawtext=fontfile='"+font+"':text='"+line+"':fontsize=62:fontcolor=0xfff2cc:shadowcolor=black:shadowx=2:shadowy=3:x=(w-tw)/2:y="+y+":alpha='"+alpha+"':enable='between(t,0.1,3)'";
      }
      encoder=openEncoder(args,{bin:ffmpeg});
    }
    try{
      for(const frame of frames){
        const replay=shot.key==='18'&&frame>=flashback.start&&frame<flashback.start+flashback.frames;
        let result,png;
        if(replay&&mode==='master'){
          const from=flashback.source+frame-flashback.start;
          png=fs.readFileSync(path.join(recollection,from+'.png'));
          result=JSON.parse(fs.readFileSync(path.join(recollection,from+'.json')));
          if(checksum(png)!==result.hash)throw Error('Lost flashback source frame '+from);
          meta.replays.push([frame,from,result.hash]);
        }else{
          const data=await page.evaluate(({frame,exact,poseOnly})=>{
            seconds=frame/30;film.cue(seconds);
            if(poseOnly){henStage.stepPose();return film.audit(true);}
            const image=henStage.still();return {image,...film.audit(exact)};
          },{frame,exact:mode==='master'||samples.has(frame),poseOnly:mode==='contacts'});
          const {image,...metrics}=data;result=metrics;
          if(image){png=Buffer.from(image,'base64');
            const size=pngSize(png);if(size.width!==width||size.height!==height)throw Error('Unexpected capture size');
          }
          if(shot.key==='4'&&frame>=flashback.source&&frame<flashback.source+flashback.frames){
            fs.writeFileSync(path.join(recollection,frame+'.png'),png);
            fs.writeFileSync(path.join(recollection,frame+'.json'),JSON.stringify({...result,hash:checksum(png)}));
          }
        }
        if(encoder)await encoder.write(png);
        if(retake)(meta.framing??=[]).push({frame,...result.framing,people:result.people});
        if(png&&(samples.has(frame)||mode==='stills')){
          fs.writeFileSync(take(shot.id+'-'+frame+'.png'),png);
          meta.samples.push({frame,people:result.people});
        }
        for(const a of Object.values(result.people)){meta.worstSole=Math.max(meta.worstSole,a.footError);
          if(a.bottom>=0&&a.bottom<=1)meta.worstBottom=Math.max(meta.worstBottom,a.bottom);}
        meta.coatGap=Math.max(meta.coatGap,result.coatGap??0);if(result.intersection){meta.crossings++;meta.crossingFrames.push(frame);}
        meta.forbiddenDraws+=result.forbiddenDraws;
        meta.yaw.push({frame,actors:result.actors});meta.frames++;
      }
    }finally{await encoder?.finish();}
    if(errors.length)throw Error(errors.join('\n'));
    if(encoder)fs.renameSync(take(shot.id+'.partial.mp4'),take(shot.id+'.mp4'));
    meta.seconds=(Date.now()-begin)/1000;fs.writeFileSync(take(shot.id+'.json'),JSON.stringify(meta));
    console.log(shot.key,meta.frames,meta.seconds,meta.worstBottom,meta.coatGap,meta.crossings);
  }
});
