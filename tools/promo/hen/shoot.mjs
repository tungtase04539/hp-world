import fs from 'node:fs';
import path from 'node:path';
import {session,ffmpeg,actorDir,sharedRoot} from './session.mjs';
import {makeCut,gradeFilter,fadeStart} from './edition_a.mjs';
import {buildFfmpegArgs,openEncoder,looksBlank,pngSize} from '../ffmpeg.mjs';
import {readHandoff} from './handoff.mjs';
import {shoutEnvelope} from './voice.mjs';
const inputs=path.join(sharedRoot,'promo/hen/ep1b');
const beats=makeCut(JSON.parse(fs.readFileSync(path.join(inputs,'timeline.json'))));

const argv=process.argv.slice(2), arg=(k,d)=>argv.includes(k)?argv[argv.indexOf(k)+1]:d;
const mode=arg('--mode','probe'), cast=arg('--cast','hen');
if(!['probe','draft','master','motion'].includes(mode)||cast!=='hen')throw Error('Unexpected capture mode or cast');
const [width,height]=['motion','master'].includes(mode)?[1080,1920]:mode==='draft'?[288,512]:[360,640];
const dir=path.resolve(arg('--out','E/'+mode+'-'+cast));fs.mkdirSync(dir,{recursive:true});
const only=arg('--only','').split(',').filter(Boolean);
const selected=beats.filter(b=>!only.length||only.includes(b.key));
if(!selected.length || only.some(k=>!selected.some(s=>s.key===k)))throw Error('Unknown beat selection');
const descriptor=selected.some(s=>s.cast.includes('hen'))?readHandoff(actorDir):{},files=new Set(descriptor.files);
if(selected.some(s=>s.key==='11'))descriptor.shoutEnvelope=shoutEnvelope(beats.find(s=>s.key==='11'),path.join(inputs,'mix.wav'));
await session(width,height,files,async(page,gpu,errors)=>{
  await page.evaluate(async()=>{window.henFilm=await import('/__hen/cast_a.mjs');window.henCut=await import('/__hen/edition_a.mjs');__promoClock.engage(30);});
  for(const shot of selected){
    const start=Date.now(), img=path.join(dir,shot.id+'.png'), meta=path.join(dir,shot.id+'.json');
    const mp4=path.join(dir,shot.id+'.mp4'), partial=path.join(dir,shot.id+'.partial.mp4');
    const step=mode==='draft'?3:1, recordFps=30/step, stamp=shot.sampleFrame;
    console.log(new Date().toISOString(),shot.id,'stage');
    await page.evaluate(async ({shot,descriptor})=>{
      henStage.action=null;
      henStage.activate(shot.eye0,shot.look0,shot.hour,shot.fov);
      // World streaming follows the player anchor while the lens moves independently.
      await henFilm.prepare(shot,descriptor);
      __hp.teleport(...shot.anchor);__hp.setTime(shot.hour/24);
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
      const payload=await page.evaluate(({shot,frame,mode})=>{
        filmTime=(frame-shot.start)/30;
        henStage.pose=henCut.poseAt(shot,frame);
        let image;
        if(mode==='motion')henStage.stepPose();else image=henStage.still();
        return {image,night:__hp.dayNight.night,actors:henFilm.manifest(),yaw:henFilm.yaw(),water:henFilm.water(),fleet:henFilm.fleetInFrame(),hulls:henFilm.completeHulls()};
      },{shot,frame,mode});
      const {image,...metrics}=payload;
      if(mode==='motion')return metrics;
      const png=Buffer.from(image,'base64'),size=pngSize(png);
      if(size.width!==width||size.height!==height||looksBlank(png,width,height))throw Error('Invalid canvas '+shot.id+' frame '+frame);
      return {png,...metrics};
    };
    const data={...gpu,cast,beat:shot.key,number:shot.number,start:shot.start,end:shot.end,grade:shot.grade,hour:shot.hour,
      sampleFrame:stamp,frames:0,samples:[],subjects:{},pageErrors:[],mode,yaw:[]};
    function measure(actors,water,fleet,hulls){
      if(hulls!=null)data.minCompleteHulls=Math.min(data.minCompleteHulls??19,hulls);
      data.minShips=Math.min(data.minShips??19,fleet.length);
      if(water)data.shallowestBottom=Math.max(data.shallowestBottom??-Infinity,water.bottom);
      for(const [id,a] of Object.entries(actors)){
        const [x,y]=a.screen;
        const summary=data.subjects[id]??={x:[1,0],y:[1,0],soleError:0};
        summary.x=[Math.min(summary.x[0],x),Math.max(summary.x[1],x)];
        summary.y=[Math.min(summary.y[0],y),Math.max(summary.y[1],y)];
        summary.soleError=Math.max(summary.soleError,Math.abs(a.sole-a.base[1]));
        if(a.hands)summary.crossingFrames=(summary.crossingFrames??0)+Number(a.hands.intersect);
        if(a.hands?.joined){
          summary.joinedGap=Math.max(summary.joinedGap??0,a.hands.gap);
          summary.surfaceGap=Math.max(summary.surfaceGap??0,a.hands.surfaceGap);
          const [hx,hy]=a.hands.screen;
          summary.handX=[Math.min(summary.handX?.[0]??1,hx),Math.max(summary.handX?.[1]??0,hx)];
          summary.handY=[Math.min(summary.handY?.[0]??1,hy),Math.max(summary.handY?.[1]??0,hy)];
        }
        if(a.railGap!=null)summary.railGap=Math.max(summary.railGap??0,a.railGap);
        if(a.seatContact!=null)summary.seatedError=Math.max(summary.seatedError??0,...[a.leftSole,a.rightSole,a.seatContact].map(v=>Math.abs(v-a.base[1])));
        if(![x,y,summary.soleError].every(Number.isFinite))throw Error(shot.id+' invalid '+id+' placement');
      }
    }
    if(mode==='probe'){
      for (const [tag,frame] of [['start',shot.start],['mid',stamp],['end',shot.end-1]]) {
        const {png,night,actors,water,fleet,hulls}=await capture(frame);measure(actors,water,fleet,hulls);
        fs.writeFileSync(tag==='mid'?img:img.replace('.png','-'+tag+'.png'),png);
        data.samples.push({frame,night,actors,water,fleet,hulls});
      }
    }else{
      const args=buildFfmpegArgs({fps:recordFps,width,height,crf:mode==='master'?15:16,preset:'fast',out:partial});
      const vf=args.indexOf('-vf')+1;args[vf]=gradeFilter[shot.grade]+','+args[vf];
      if(shot.key==='15b'){
        const offset=Math.round((fadeStart*30-shot.start)/step),length=Math.round(recordFps)-1;
        args[vf]+=',fade=t=out:s='+offset+':n='+length;
        // A black intra frame ends the fade cleanly even with B-frame prediction.
        const last=Math.ceil((shot.end-shot.start)/step)-1;
        args.splice(args.length-1,0,'-force_key_frames','expr:eq(n,'+last+')');
      }
      const encoder=mode==='motion'?null:openEncoder(args,{bin:ffmpeg});
      try {
        for(let frame=shot.start;frame<shot.end;frame+=step){
          const {png,night,actors,yaw,water,fleet,hulls}=await capture(frame);measure(actors,water,fleet,hulls);
          if(encoder)await encoder.write(png);
          if(actors.vendor?.market)(data.market??=[]).push({frame,...actors.vendor.market});
          data.yaw.push({frame,actors:yaw});data.frames++;
          if(frame===shot.start||frame===shot.start+Math.floor((stamp-shot.start)/step)*step||frame+step>=shot.end){
            data.samples.push({frame,night,actors,water,fleet,hulls});
          }
        }
      }finally{await encoder?.finish();}
      if(encoder)fs.renameSync(partial,mp4);
    }
    data.pageErrors=errors.splice(0);data.seconds=(Date.now()-start)/1000;
    if(data.pageErrors.length)throw Error(shot.id+' '+data.pageErrors.join('\n'));
    fs.writeFileSync(meta,JSON.stringify(data,null,2));
    console.log(shot.id,'done',data.frames,data.seconds+'s');
  }
});
