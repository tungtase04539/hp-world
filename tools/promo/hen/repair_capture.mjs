// Render only Hến's repaired head and its change mask at the original camera pose.
import fs from 'node:fs';
import path from 'node:path';
import {openCity} from './session_b.mjs';
import {beats, read, spokenEnvelope} from './light_inputs.mjs';
import {retakeRevision, ramp} from './edition_b.mjs';
import {checkBeat} from './check_yaw.mjs';

const root=path.resolve('E/repair'), actor=path.join(root,'actor'), patch=path.join(root,'patch');
const out=path.join(root,'render'), entries=read(path.join(actor,'plates.json'));
const turns=read(path.join(patch,'turn.json')), files=new Map(), plates=[];
function plate(name, base, file, mask){
  const row=entries.find(r=>r.name===base);
  plates.push({...row,name});
  files.set(name+'.png',file);
  if(mask)files.set(name+'-mask.png',mask);
}
for(const r of entries.filter(r=>r.name.startsWith('walk')||r.name==='standing')){
  const fixed=path.join(patch,r.name), mask=fixed+'-mask.png';
  plate(r.name,r.name,fixed+'.png',mask);
  if(r.name.startsWith('walk'))plate(r.name+'-close',r.name,fixed+'-close.png',mask);
}
for(const name of Object.keys(turns))plate(name,'side',path.join(patch,name+'.png'),path.join(patch,name+'-mask.png'));
fs.mkdirSync(out,{recursive:true});
await openCity(1080,1920,new Set(),async(page,gpu,errors)=>{
  if(gpu.revision!==retakeRevision)throw Error('Sai phiên bản thành phố');
  await page.route('**/__plates/*.png',route=>{
    const file=files.get(decodeURIComponent(new URL(route.request().url()).pathname).split('/').at(-1));
    return file?route.fulfill({contentType:'image/png',path:file}):route.abort();
  });
  await page.evaluate(async()=>{
    window.film=await import('/__hen/light_cast.mjs');
    window.masking=await import('/__hen/repair_mask.mjs');
    __promoClock.engage(30);
  });
  for(const s of beats.filter(b=>['15','16','17'].includes(b.key))){
    const frames=Array.from({length:s.end-s.start},(_,i)=>i+s.start);
    if(s.key==='17')s.dialogue=spokenEnvelope(s);
    s.repair=frames.map(f=>{
      const u=f/30-s.time;
      if(s.key==='17'){
        const name='side'+Math.max(4111,Math.min(4124,f));
        return {name,viewYaw:27+20-turns[name]};
      }
      if(s.key==='16'&&1-ramp(u,0,2.08)<=.015)return {name:'standing'};
      const name='walk'+(Math.floor((u*30)%38+38)%38)+(f<3742?'-close':'');
      return {name};
    });
    await page.evaluate(async({s,plates})=>{
      await film.prepare(s,{plates});
      window.seconds=s.start/30;film.cue(seconds);henStage.action=()=>film.play(seconds);
      await masking.prepare([...new Set(s.repair.map(p=>p.name))]);
    },{s,plates});
    let quiet=0;
    for(let j=0;j<100;j++){
      const busy=await page.evaluate(async()=>{henStage.step();return (await import('/js/assets.js')).assetsBusy()||!!__hp.world.lmProc?.pending;});
      quiet=busy?0:quiet+1;if(j>=18&&quiet>=7)break;
    }
    await page.evaluate(()=>film.refresh());
    const rec={...gpu,beat:s.key,start:s.start,end:s.end,yaw:[],frames:[]};
    for(const f of frames){
      const rect=f<3742?[286,407,363,332]:f<3873?[377,762,242,258]:
        f<4017?[0,590,536,403]:[53,652,317,324];
      const data=await page.evaluate(({f,rect})=>{
        seconds=f/30;film.cue(seconds);
        const png=film.still((graded,raw)=>masking.tile(graded,raw,rect,f<3742));
        return {png,...film.audit()};
      },{f,rect});
      const {png,actors,...measure}=data;
      fs.writeFileSync(path.join(out,f+'.png'),Buffer.from(png,'base64'));
      rec.yaw.push({frame:f,actors});rec.frames.push({frame:f,rect,...measure});
    }
    if(errors.length)throw Error(errors.join('\n'));
    if(checkBeat(s,rec).some(r=>!r.pass))throw Error('check_yaw '+s.key);
    if(rec.frames.some(r=>r.forbiddenDraws||Object.values(r.people).some(a=>a.footError>.001||(a.bottom>.70&&a.bottom<=1))))throw Error('Bố cục/chân '+s.key);
    fs.writeFileSync(path.join(out,'b'+s.key+'.json'),JSON.stringify(rec));
    console.log(s.key,frames.length);
  }
});
