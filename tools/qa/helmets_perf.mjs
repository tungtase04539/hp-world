// Same 90 RAF / 120 MessageChannel sampler as tools/perf.mjs; existing QA
// teleport hook remounts the actual bike so the sampler observes real W driving.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {execFileSync} from 'node:child_process';
import {openGame} from './launch.mjs';
process.env.HPW_TOUCH_SERVE_ONLY='1';process.env.HPW_TOUCH_PORT='17002';
const {server}=await import('./ui3_touch_review.mjs');
const out=path.resolve(process.env.HELMET_PERF_OUT||'C:/Users/Admin/hp-world-work/phaseD/act/helmet/perf');fs.mkdirSync(out,{recursive:true});
const git=(...a)=>execFileSync('git',a,{encoding:'utf8',maxBuffer:16*1024*1024});
const base=git('rev-parse','ea3e845a').trim(),src=git('show',base+':tools/perf.mjs');
const start=src.indexOf('async ([x, z, yaw, pitch, dist]) => {'),end=src.indexOf('}, [x, z, yaw, pitch, dist]);',start);
const sample=new Function(`return (${src.slice(start,end+1)})`)();
const files=['js/character.js','js/models_kit.js','js/n1_character.js','js/net/remote_avatars.js','js/npc4.js','js/ui/appearance.js'];
const overrides=Object.fromEntries(files.map(f=>[f,git('show',base+':'+f)]));
const times=()=>os.cpus().reduce((a,c)=>({idle:a.idle+c.times.idle,total:a.total+Object.values(c.times).reduce((x,y)=>x+y,0)}),{idle:0,total:0});
const report={base,sampler:'tools/perf.mjs unchanged 90 RAF + 120 MessageChannel; original teleport followed by actual motorbike mount; real W held, seed 314159, local source baseline overlay of all six changed existing runtime files',runs:[]};
const save=()=>fs.writeFileSync(out+'/perf.json',JSON.stringify(report,null,2));let game;
try{
 for(let pair=0;pair<3;pair++)for(const variant of pair%2?['helmet','baseline']:['baseline','helmet']){
  const row={pair,variant,hostCpu:[]};report.runs.push(row);save();
  game=await openGame({port:17002,quality:'full',viewport:{width:1280,height:720},seed:314159,extra:'&qaTier=2&time=12&timefreeze=1',blockServiceWorkers:true,
   beforeLaunch:async()=>{for(let i=0;i<3;i++){const a=times();await new Promise(r=>setTimeout(r,1000));const b=times();row.hostCpu.push(100*(1-(b.idle-a.idle)/(b.total-a.total)));}},
   beforeNavigate:async p=>{if(variant==='baseline')await p.route('**/*',route=>{const f=new URL(route.request().url()).pathname.slice(1);return Object.hasOwn(overrides,f)?route.fulfill({body:overrides[f],contentType:'text/javascript'}):route.continue();});}
  });
  if(!game.hpReadyMs)throw Error('Game did not start');const p=game.pg;
  await p.evaluate(()=>{for(const d of document.querySelectorAll('dialog[open]'))d.close();[...document.querySelectorAll('#resident-coach button')].find(b=>/Làm sau|Later/.test(b.textContent))?.click();});
  await p.waitForTimeout(5000);
  const at=await p.evaluate(()=>{const hp=__hp,v=hp.vehicles.find(v=>v.type==='motorbike');window.helmetPerfTeleport=hp.teleport;hp.teleport=(...a)=>{helmetPerfTeleport(...a);hp.mount(v);};return [v.pos.x,v.pos.z,v.heading+Math.PI,.08,5];});
  await p.keyboard.down('w');row.measure=await p.evaluate(sample,at);await p.keyboard.up('w');
  row.state=await p.evaluate(()=>({mounted:__hp.pState.mounted?.type,pos:__hp.pState.pos,speed:__hp.pState.mounted?.vel,npc:__hp.npc4.stats(),programs:__hp.renderer.info.programs.length,programKeys:__hp.renderer.info.programs.map(p=>p.cacheKey)}));
  row.errors=game.errors;row.status=game.errors.length?'errors':Math.max(...row.hostCpu)>10?'machine_busy':'measured';save();await game.close();game=null;
 }
 const diff=key=>Array.from({length:3},(_,pair)=>{const a=report.runs.find(r=>r.pair===pair&&r.variant==='baseline').measure[key],b=report.runs.find(r=>r.pair===pair&&r.variant==='helmet').measure[key];return b-a;});
 const summary=key=>{const values=diff(key),mean=values.reduce((a,b)=>a+b)/values.length,sd=Math.sqrt(values.reduce((a,b)=>a+(b-mean)**2,0)/(values.length-1)),margin=4.303*sd/Math.sqrt(values.length);return {values,mean,ci95:[mean-margin,mean+margin]};};
 report.delta={fps:summary('fps'),p95:summary('p95'),cpuP95Ms:summary('cpuP95Ms'),calls:summary('calls')};
 report.status=report.runs.every(r=>r.status==='measured')?'measured':'NO-GO: busy host or errors; measurements do not certify performance';
}catch(error){report.failure=error.stack;throw error;}
finally{save();await game?.close();await new Promise(r=>server.close(r));}
