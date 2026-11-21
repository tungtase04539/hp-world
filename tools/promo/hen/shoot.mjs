import fs from 'node:fs';
import path from 'node:path';
import {session,ffmpeg,actorDir} from './session.mjs';
import {beats,gradeFilter} from './episode.mjs';
import {buildFfmpegArgs,openEncoder,looksBlank,pngSize} from '../ffmpeg.mjs';

const argv=process.argv.slice(2), arg=(k,d)=>argv.includes(k)?argv[argv.indexOf(k)+1]:d;
const mode=arg('--mode','probe'), cast=arg('--cast','standin');
if(!['probe','draft','master'].includes(mode)||!['hen','standin'].includes(cast))throw Error('Unexpected capture mode or cast');
const [width,height]=mode==='master'?[1080,1920]:mode==='draft'?[288,512]:[360,640];
const dir=path.resolve(arg('--out','E/'+mode+'-'+cast));fs.mkdirSync(dir,{recursive:true});
const only=arg('--only','').split(',').filter(Boolean).map(Number);
let files=new Set(), descriptor=null;
if(cast==='hen'){
  if(!fs.existsSync(path.join(actorDir,'READY')))throw Error('Hến handoff incomplete');
  const {readHandoff}=await import('./handoff.mjs');
  descriptor=readHandoff(actorDir);files=new Set(descriptor.files);
  const {shoutEnvelope}=await import('./voice.mjs');descriptor.shoutEnvelope=shoutEnvelope();
}
const selected=beats.filter(b=>!only.length||only.includes(b.number));
const thumbFrame = [54,39,30,182,77,53,98,130,43,141,24,163,72,147];
await session(width,height,files,async(page,gpu,errors)=>{
  await page.evaluate(async()=>{window.henFilm=await import('/__hen/cast.mjs');window.henCut=await import('/__hen/episode.mjs');__promoClock.engage(30);});
  for(const shot of selected){
    const start=Date.now(), img=path.join(dir,shot.id+'.png'), meta=path.join(dir,shot.id+'.json');
    const mp4=path.join(dir,shot.id+'.mp4'), partial=path.join(dir,shot.id+'.partial.mp4');
    const step=mode==='draft'?3:1, recordFps=30/step, stamp=shot.start+thumbFrame[shot.number-1];
    console.log(new Date().toISOString(),shot.id,'stage');
    await page.evaluate(async ({shot,descriptor})=>{
      henStage.action=null;
      henStage.activate(shot.eye0,shot.look0,shot.hour,shot.fov);
      // Camera back to the city on room exit. World streaming follows the player anchor.
      await henFilm.prepare(shot.number,descriptor);
      if(shot.number!==5){__hp.teleport(...shot.anchor);__hp.setTime(shot.hour/24);}
      henStage.pose=henCut.poseAt(shot,shot.start);
      window.filmTime=0;henStage.action=()=>henFilm.stage(filmTime);
    },{shot,descriptor});
    // The browser must yield between holds for real asset fetch, decode and upload.
    let quiet=0;
    for(let j=0;j<110;j++){
      const busy=await page.evaluate(async()=>{
        henStage.step();
        return (await import('/js/assets.js')).assetsBusy()||!!__hp.world.lmProc?.pending;
      });
      quiet=busy?0:quiet+1;
      if(j>=25 && quiet>=8)break;
    }
    await page.evaluate(()=>henStage.hideLabels());
    const capture=async frame=>{
      const payload=await page.evaluate(({shot,frame})=>{
        filmTime=(frame-shot.start)/30;
        henStage.pose=henCut.poseAt(shot,frame);
        const image=henStage.still();
        return {image,night:__hp.dayNight.night,actors:henFilm.manifest(),water:henFilm.water()};
      },{shot,frame});
      const png=Buffer.from(payload.image,'base64'),size=pngSize(png);
      if(size.width!==width||size.height!==height||looksBlank(png,width,height))throw Error('Invalid canvas '+shot.id+' frame '+frame);
      return {png,night:payload.night,actors:payload.actors,water:payload.water};
    };
    const data={...gpu,cast,number:shot.number,start:shot.start,end:shot.end,grade:shot.grade,hour:shot.hour,
      sampleFrame:stamp,frames:0,samples:[],subjects:{},pageErrors:[]};
    function measure(actors,water){
      if(water)data.shallowestBottom=Math.max(data.shallowestBottom??-Infinity,water.bottom);
      for(const [id,a] of Object.entries(actors)){
        const [x,y]=a.screen;
        const summary=data.subjects[id]??={x:[1,0],y:[1,0],soleError:0};
        summary.x=[Math.min(summary.x[0],x),Math.max(summary.x[1],x)];
        summary.y=[Math.min(summary.y[0],y),Math.max(summary.y[1],y)];
        summary.soleError=Math.max(summary.soleError,Math.abs(a.sole-a.base[1]));
        if(![x,y,summary.soleError].every(Number.isFinite))throw Error(shot.id+' invalid '+id+' placement');
      }
    }
    if(mode==='probe'){
      for (const [tag,frame] of [['start',shot.start],['mid',stamp],['end',shot.end-1]]) {
        const {png,night,actors,water}=await capture(frame);measure(actors,water);
        fs.writeFileSync(tag==='mid'?img:img.replace('.png','-'+tag+'.png'),png);
        data.samples.push({frame,night,actors,water});
      }
    }else{
      const args=buildFfmpegArgs({fps:recordFps,width,height,crf:mode==='master'?15:16,preset:'fast',out:partial});
      const vf=args.indexOf('-vf')+1;args[vf]=gradeFilter[shot.grade]+','+args[vf];
      const encoder=openEncoder(args,{bin:ffmpeg});
      try {
        for(let frame=shot.start;frame<shot.end;frame+=step){
          const {png,night,actors,water}=await capture(frame);measure(actors,water);
          await encoder.write(png);data.frames++;
          if(frame===shot.start||frame===shot.start+Math.floor((stamp-shot.start)/step)*step||frame+step>=shot.end){
            data.samples.push({frame,night,actors,water});
          }
        }
      }finally{await encoder.finish();}
      fs.renameSync(partial,mp4);
    }
    data.pageErrors=errors.splice(0);data.seconds=(Date.now()-start)/1000;
    if(data.pageErrors.length)throw Error(shot.id+' '+data.pageErrors.join('\n'));
    fs.writeFileSync(meta,JSON.stringify(data,null,2));
    console.log(shot.id,'done',data.frames,data.seconds+'s');
  }
});
