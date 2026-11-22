import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {openCity} from './session_b.mjs';
import {ffmpeg} from './session.mjs';
import {buildFfmpegArgs,openEncoder} from '../ffmpeg.mjs';
import {retakeRevision,frameAt} from './edition_b.mjs';
import {beats,scratch,v4} from './light_inputs.mjs';
const arg=k=>process.argv.find(v=>v.startsWith('--'+k+'='))?.split('=').slice(1).join('=');
const master=process.argv.includes('--master'),size=master?[1080,1920]:[360,640];
const out=path.join(scratch,master?'takes':'stills'),selection=arg('beats')?.split(',');
const shots=beats.filter(s=>s.segments.some(p=>p.kind==='render')&&(!selection||selection.includes(s.key)));
if(!shots.length||selection?.some(key=>!shots.some(s=>s.key===key)))throw Error('Không có nhịp quay');
const needsHero=shots.some(s=>s.cast.includes('hen'));
const plateDir=path.join(scratch,'actor');
const hero=needsHero?{plates:JSON.parse(fs.readFileSync(path.join(plateDir,'plates.json')))}:null;
function spokenEnvelope(s){
  const id='m'+s.key,block=400,rate=12000,count=s.end-s.start;
  const [start,end]=s.speech[id],offset=Math.round((start-s.start/30)*rate);
  const pcm=execFileSync(ffmpeg,['-v','error','-i',path.join(v4,'vo',id+'.mp3'),'-af','highpass=f=220,lowpass=f=3000',
    '-ac','1','-ar',String(rate),'-f','s16le','-']);
  let previous=0;
  return Array.from({length:count},(_,f)=>{
    let energy=0;
    for(let j=0;j<block;j++){
      const i=f*block+j-offset;
      if(i>=0&&i*2+1<pcm.length&&i<(end-start)*rate)energy+=(pcm.readInt16LE(i*2)/32768)**2;
    }
    const level=Math.max(0,Math.min(1,(10*Math.log10(energy/block+1e-12)+43)/32));
    previous+=(level>previous?.82:.56)*(level-previous);return previous;
  });
}
const views={'3':[16.4,18.85,19.13,19.55,20.60,21.45],'5':[32.4,34.4,37.2,40.4],'13b':[119.0,120.0,121.7],
  '15':[123.2,125.46,126.18,127.48,128.59],'16':[129.3,131.16,131.64,133.6],'16b':[134.1,135.15,136.3],'17':[136.85,137.48,138.28,140.6]};
const samples=s=>views[s.key].map(frameAt).filter(f=>f>=s.renderStart&&f<s.end);
fs.mkdirSync(out,{recursive:true});
await openCity(...size,new Set(),async(page,gpu,errors)=>{
  if(gpu.revision!==retakeRevision)throw Error('Sai bản thành phố');
  if(hero?.plates){
    const plateNames=new Set(hero.plates.map(r=>r.name+'.png'));
    await page.route('**/__plates/*.png',route=>{const file=path.basename(new URL(route.request().url()).pathname);
      return plateNames.has(file)?route.fulfill({contentType:'image/png',path:path.join(plateDir,file)}):route.abort();});
  }
  await page.evaluate(async()=>{window.film=await import('/__hen/light_cast.mjs');__promoClock.engage(30);});
  for(const s of shots){
    const prefix=path.join(out,'b'+s.key);
    if(s.key==='16b'||s.key==='17')s.dialogue=spokenEnvelope(s);
    await page.evaluate(async({s,hero})=>{
      await film.prepare(s,hero);window.seconds=s.renderStart/30;film.cue(seconds);
      henStage.action=()=>film.play(seconds);
    },{s,hero});
    let quiet=0;
    for(let j=0;j<100;j++){
      const busy=await page.evaluate(async()=>{henStage.step();return (await import('/js/assets.js')).assetsBusy()||!!__hp.world.lmProc?.pending;});
      quiet=busy?0:quiet+1;if(j>=18&&quiet>=7)break;
    }
    await page.evaluate(()=>film.refresh());
    const record={...gpu,beat:s.key,start:s.renderStart,end:s.end,yaw:[],frames:[]};
    const encoder=master?openEncoder(buildFfmpegArgs({width:size[0],height:size[1],fps:30,crf:15,preset:'fast',out:prefix+'.partial.mp4'}),{bin:ffmpeg}):null;
    const range=master?Array.from({length:s.end-s.renderStart},(_,i)=>i+s.renderStart):samples(s);
    try{
      for(const frame of range){
        const data=await page.evaluate(f=>{
          seconds=f/30;film.cue(seconds);const image=film.still();return {...film.audit(),image};
        },frame);
        const {image,actors,...metrics}=data,png=Buffer.from(image,'base64');
        if(encoder)await encoder.write(png);
        if(samples(s).includes(frame))fs.writeFileSync(prefix+'-'+frame+'.png',png);
        record.yaw.push({frame,actors});record.frames.push({frame,...metrics});
      }
    }finally{await encoder?.finish();}
    if(errors.length)throw Error(errors.join('\n'));
    if(encoder)fs.renameSync(prefix+'.partial.mp4',prefix+'.mp4');
    fs.writeFileSync(prefix+'.json',JSON.stringify(record));console.log(s.key,record.frames.length);
  }
});
