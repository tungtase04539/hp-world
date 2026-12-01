import fs from 'node:fs';
import path from 'node:path';
import {actorDir,ffmpeg,sharedRoot} from './session.mjs';
import {openCity,inputs,destination} from './session_b.mjs';
import {readHandoff} from './handoff.mjs';
import {servePlayers} from './recast_handoff.mjs';
import {buildFfmpegArgs,openEncoder} from '../ffmpeg.mjs';
import {retakeRevision,frameAt} from './edition_b.mjs';
import {onlyLampCut,originalFrame,memoryFrame,oldShot} from './only_lamp_cut.mjs';

const master=process.argv.includes('--master'),selected=process.argv.find(a=>a.startsWith('--beats='))?.slice(8).split(',');
const size=master?[1080,1920]:[360,640],out=path.resolve('E/only-lamp',master?'takes':'stills');
const read=f=>JSON.parse(fs.readFileSync(f)),cut=onlyLampCut(read(path.join(inputs,'timeline.json')));
const hero=readHandoff(actorDir),players=new Map();
for(const id of ['ong','me','ban_ca','be_gai','be_trai','so_mi','cong_nhan']){
  const name=id+'_anim_all.glb';players.set(name,path.join(sharedRoot,'promo/cast',id,name));
}
const bollards=read(path.join(destination,'probe/kerb.json')).rows;
const views={
  '1':[1.6,5.27],'4':[22.6,26.7,28.55,29.1,31.6],'5':[33.6,38.99,39.31,41.5],
  '8':[61.8,64.4,65.8],'9':[71.3],'10':[76.9,82.5],'10b':[84.85,85.62,85.9,86.5],
  '11':[88.6,93.1],'11b':[94.0,95.95],'11c':[96.4,98.9],'12':[104.2],
  '14':[124.9,127.3],'15':[129.09,131.0,133.96],'15b':[135.7,136.3,137.8,138.5],'16':[140.5,144.1]
};
fs.mkdirSync(out,{recursive:true});
if(selected?.some(k=>!cut.some(b=>b.key===k)))throw Error('Nhịp ngoài timeline');
await openCity(...size,new Set(hero.files),async(page,gpu,errors)=>{
  if(gpu.revision!==retakeRevision)throw Error('Sai gói thành phố '+gpu.revision);
  await servePlayers(page,players);
  await page.evaluate(async()=>{window.film=await import('/__hen/cast_b.mjs');__promoClock.engage(30);});
  for(const s of cut.filter(s=>!selected||selected.includes(s.key))){
    if(memoryFrame(s,s.start))continue;
    const runs=[];
    for(let f=s.start;f<s.end;f++){
      const original=originalFrame(s,f),raster=!original||s.key==='1'&&f<90;
      const director=original?oldShot(original.key):s;
      const prev=runs.at(-1);
      if(!prev||prev.raster!==raster||prev.director.key!==director.key)runs.push({start:f,end:f,raster,director});
      runs.at(-1).end=f+1;
    }
    for(const {start,end,raster,director} of runs){
      const prefix=path.join(out,s.id+'-'+start);
      if(master&&process.argv.includes('--resume')&&fs.existsSync(prefix+'.json')&&(!raster||fs.existsSync(prefix+'.mp4')))continue;
      const samples=(views[s.key]??[]).map(frameAt).filter(f=>f>=start&&f<end);
      if(!master&&(!raster||!samples.length))continue;
      const seconds=f=>(originalFrame(s,f)?.frame??f)/30;
      const started=Date.now();console.log(s.key,start,end,raster?'quay':'đo tư thế cuộn cũ');
      await page.evaluate(async({director,hero,bollards,time})=>{
        henStage.action=null;
        await film.prepare(director,hero,bollards);
        window.seconds=time;film.cue(time);henStage.action=()=>film.play(seconds);
      },{director,hero,bollards,time:seconds(start)});
      let quiet=0;
      for(let i=0;i<115;i++){
        const busy=await page.evaluate(async()=>{henStage.step();return (await import('/js/assets.js')).assetsBusy()||!!__hp.world.lmProc?.pending;});
        quiet=busy?0:quiet+1;if(i>=19&&quiet>=7)break;
      }
      await page.evaluate(()=>{henStage.hideLabels();film.refresh();});
      const frames=master?Array.from({length:end-start},(_,i)=>start+i):samples;
      const record={...gpu,beat:s.key,start,end,raster,frames:[],seconds:0};
      let encoder;
      if(master&&raster){
        const args=buildFfmpegArgs({width:size[0],height:size[1],fps:30,crf:15,preset:'fast',out:prefix+'.partial.mp4'});
        const vf=args.indexOf('-vf')+1;
        if(s.key==='1')args[vf]+=",drawtext=fontfile='/System/Library/Fonts/Supplemental/Georgia Italic.ttf':text='Ngọn đèn duy nhất':fontcolor=0xffe8bd:shadowcolor=black@0.8:shadowx=2:shadowy=3:fontsize=67:x=(w-tw)/2:y=365:alpha='min(1,min(max(0,(t-.1)/.4),max(0,(2.95-t)/.45)))'";
        if(s.key==='16')args[vf]+=',fade=t=out:s='+(end-start-18)+':n=17';
        encoder=openEncoder(args,{bin:ffmpeg});
      }
      try{
        for(const f of frames){
          const result=await page.evaluate(({time,raster})=>{
            seconds=time;film.cue(time);
            let image;
            if(raster)image=film.still(time);else henStage.stepPose();
            return {...film.audit(true),image};
          },{time:seconds(f),raster});
          const {image,...metrics}=result;
          if(image){const png=Buffer.from(image,'base64');if(encoder)await encoder.write(png);
            if(!master)fs.writeFileSync(prefix+'-f'+f+'.png',png);}
          record.frames.push({frame:f,...metrics});
        }
      }finally{await encoder?.finish();}
      if(errors.length)throw Error(errors.join('\n'));
      if(encoder)fs.renameSync(prefix+'.partial.mp4',prefix+'.mp4');
      record.seconds=(Date.now()-started)/1000;
      fs.writeFileSync(prefix+'.json',JSON.stringify(record));
      console.log('Xong',s.key,record.frames.length,record.seconds);
    }
  }
});
