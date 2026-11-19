import fs from 'node:fs';
import path from 'node:path';
import {buildFfmpegArgs,openEncoder} from '../ffmpeg.mjs';

// Optional PROMOB handover: keep the same live actors and animation phase through the crane.
export function loadRise(file) {
  if(!file)return null;
  const input=JSON.parse(fs.readFileSync(file,'utf8')),shot=input.shot??input;
  if(shot.frames?.[0]!==1200||![2,3].includes(shot.duration)||shot.frames[1]-1200!==shot.duration*60)throw Error('Expected a two- or three-second city handover');
  delete shot.crowd;delete shot.setup;delete shot.events;
  shot.traffic={enabled:false};
  shot.camera.craneEaseFrames=36;
  return shot;
}

export async function warmRise(page,rise,school,size) {
  await page.evaluate(async({rise,size})=>{
    const opt={pixelRatio:1,seed:20261120,fps:60,expectCanvas:size,maxQuality:true};
    await window.__promo.begin(rise,{...opt,duration:rise.duration});
  },{rise,size});
  for(const t of [0,.2,.4,.6,.8,.995].map(u=>u*rise.duration)) {
    await page.evaluate(t=>{for(let i=0;i<30;i++)window.__school.frame('warm',i,false,t);},t);
    await new Promise(resolve=>setTimeout(resolve,200));
  }
  await page.evaluate(async({school,size})=>window.__promo.begin(school,{pixelRatio:1,seed:20261120,fps:60,expectCanvas:size,maxQuality:true,duration:school.duration}),{school,size});
}

export async function captureRise({page,rise,school,size,out,ffmpeg,crf,side,progress,stopped,samplesOnly=false}) {
  const total=rise.duration*60,file=path.join(out,rise.id+'.mp4'),samples=new Set([...Array.from({length:6},(_,i)=>Math.round(i*(total-1)/5)),60]);
  const golden=school.expect.night[1][1]<=.01;
  if(golden){
    rise.expect.night=[[0,.01],[0,.01]];
    rise.render={...rise.render,exposureScale:[school.render.exposureScale,rise.render.exposureScale],fogDensity:[school.render.fogDensity,rise.render.fogDensity.at(-1)]};
  }
  const meta={id:rise.id,version:side.version,filmFrames:rise.frames,expectedFrames:total,fps:60,size,canvas:size,recorded:0,status:'failed',samples:[],network:side.network,
    tier:side.tier,gpu:side.gpu,quality:side.quality,build:side.build,gestureBuild:side.gestureBuild??null,flagPose:side.flagPose,
    continuity:'Same browser, rig instances and virtual clock as frame 1199'};
  let encoder;
  try {
    meta.camera=await page.evaluate(async({rise,seconds,golden})=>{
      const hp=window.__hp;
      rise.camera.path[0]=hp.camera.position.toArray();
      rise.camera.look.from=hp.camera.getWorldDirection(new hp.THREE.Vector3()).multiplyScalar(20).add(hp.camera.position).toArray();
      rise.camera.lens={fov:[hp.camera.fov,rise.camera.lens.fov?.at(-1)??73.73979529168804]};
      rise.time[0]=hp.dayNight.t*24;
      if(golden)delete rise.timeRel;
      await window.__promo.begin(rise,{pixelRatio:1,seed:20261120,fps:60,duration:rise.duration,maxQuality:true});
      window.__school.continueAt(seconds,rise.duration);
      return rise.camera;
    },{rise,seconds:school.duration,golden});
    if(!samplesOnly)encoder=openEncoder(buildFfmpegArgs({fps:60,width:size[0],height:size[1],codec:'h264',crf,preset:'fast',out:file}),{bin:ffmpeg});
    for(let i=0;i<total;i++) {
      if(stopped())throw Error('Capture interrupted');
      const r=await page.evaluate(({i,capture})=>window.__school.frame('record',i,capture),{i,capture:!samplesOnly||samples.has(i)});
      if(r.lost||!r.rendered||r.cw!==size[0]||r.ch!==size[1])throw Error('Invalid crane frame '+i);
      if(r.rigCounts?.n1!==r.rigCounts?.drawn)throw Error('Crane actor lost its rig at '+i);
      meta.minFullRigs=Math.min(meta.minFullRigs??Infinity,r.rigCounts.n1);
      (meta.cameraFrames??=[]).push({frame:i,cam:r.cam});
      const png=r.png?Buffer.from(r.png,'base64'):null;
      if(encoder){await encoder.write(png);meta.recorded++;}
      if(samples.has(i)){const name=rise.id+'.'+String(i).padStart(5,'0')+'.png';fs.writeFileSync(path.join(out,name),png);meta.samples.push(name);}
      if(i===0||i===total-1){delete r.png;meta[i===0?'first':'last']=r;}
    }
    if(encoder){await encoder.finish();encoder=null;}
    meta.clockErrors=await page.evaluate(()=>window.__promoClock.errors.slice());
    meta.finalSchool=await page.evaluate(()=>window.__school.stats());
    meta.lighting=rise.expect.night.map((range,i)=>({range,value:(i?meta.last:meta.first).night,pass:(i?meta.last:meta.first).night>=range[0]&&(i?meta.last:meta.first).night<=range[1]}));
    if(meta.clockErrors.length||meta.lighting.some(r=>!r.pass))throw Error('Crane clock or lighting assertion failed');
    meta.status='done';progress('School continuous C1: '+(samplesOnly?meta.samples.length+' samples':total+' frames')+' ready at '+out);
  } catch(error){meta.error=String(error.stack||error);throw error;}
  finally{if(encoder)await encoder.finish().catch(()=>{});fs.writeFileSync(path.join(out,rise.id+'.json'),JSON.stringify(meta,null,2)+'\n');}
  return meta;
}
