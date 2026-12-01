import fs from 'node:fs';
import path from 'node:path';
import {execFileSync,execFile} from 'node:child_process';
import {promisify} from 'node:util';
import os from 'node:os';
import {serveActivities} from './act_overlay_host.mjs';
import {openGame} from './launch.mjs';
const evidence=process.env.TRAFFIC_R2C_OUT||'C:/Users/Admin/hp-world-work/traffic-r3a-out/browser';
fs.mkdirSync(evidence,{recursive:true});
const current=process.cwd(),baseline=process.env.TRAFFIC_R3_BASELINE_REV||process.env.TRAFFIC_R2C_BASELINE;
const PORT=+(process.env.TRAFFIC_R3_PORT||17160);
const servers=[];
async function serve(root,port,revision=null){const server=await serveActivities({root:path.resolve(root),port,revision});servers.push(server);}
async function quiet(){
 const total=()=>os.cpus().reduce((r,c)=>{r.idle+=c.times.idle;r.total+=Object.values(c.times).reduce((a,b)=>a+b,0);return r;},{idle:0,total:0});
 let prev=total(),consecutive=0;const samples=[];
 for(let i=0;i<180;i++){await new Promise(r=>setTimeout(r,1000));const next=total(),busy=1-(next.idle-prev.idle)/(next.total-prev.total);samples.push(busy);prev=next;consecutive=busy<.2?consecutive+1:0;if(consecutive===10)return {pass:true,samples};}
 return {pass:false,samples};
}
const report=process.env.TRAFFIC_R2C_RESUME?JSON.parse(fs.readFileSync(path.join(evidence,'browser.json'),'utf8')):{fixture:'QA camera placement and fixed daylight only; vehicle/light clocks run normally',runs:[]};
const save=()=>fs.writeFileSync(path.join(evidence,'browser.json'),JSON.stringify(report,null,2));
let game;
async function captureWide(name,period,x,z){
 // Keep the performance camera unchanged; this explicit QA camera clears nearby roofs for review.
 await game.pg.evaluate(([x,z])=>{const hp=__hp,cam=new hp.THREE.PerspectiveCamera(60,hp.camera.aspect,.1,1000);cam.position.set(x+28,42,z+36);cam.lookAt(x,2,z);hp._aerialCam=cam;},[x,z]);
 await game.pg.waitForTimeout(300);
 await game.pg.screenshot({path:path.join(evidence,`${name}-${period}-wide.png`)});
 await game.pg.evaluate(()=>{__hp._aerialCam=null;});
}
async function captureHeads(name,period,x,z,row){
 const pole=await game.pg.evaluate(([x,z])=>{
  const hp=__hp,lamps=hp.scene.getObjectByName('traffic_signal_lamps'),s=lamps.userData.signals.filter(s=>Math.hypot(s.jx-x,s.jz-z)<3).sort((a,b)=>b.dz-a.dz)[0];if(!s)throw Error('missing pole');
  const cam=new hp.THREE.PerspectiveCamera(60,hp.camera.aspect,.1,1000);cam.position.set(s.x+s.nx*3.25+s.dx*6,s.y+3.5,s.z+s.nz*3.25+s.dz*6);cam.lookAt(s.x+s.nx*1.8,s.y+3.35,s.z+s.nz*1.8);hp._aerialCam=cam;
  return {jx:s.jx,jz:s.jz,phase:s.phase};
 },[x,z]);
 for(let shot=0;shot<2;shot++){
  await game.pg.waitForTimeout(1000);
  const phase=await game.pg.evaluate(async pole=>{
   const s=__hp.world.roadNet.signals.find(s=>s.jx===pole.jx&&s.jz===pole.jz&&s.phase===pole.phase),r=await import('./js/traffic_rules.js'),st=r.signalState(s);
   const now=r.trafficNow(),lamps=__hp.scene.getObjectByName('traffic_signal_lamps'),signals=lamps.userData.signals,i=signals.findIndex(s=>s.jx===pole.jx&&s.jz===pole.jz&&s.phase===pole.phase);
   const {SIGNAL_SLOTS}=await import('./js/traffic_signals.js'),base=i*SIGNAL_SLOTS.count,mat=new __hp.THREE.Matrix4();
   const visible=slot=>{lamps.getMatrixAt(slot,mat);return Math.hypot(mat.elements[0],mat.elements[1],mat.elements[2])>1e-5;};
   const hi=[0,1,2].filter(k=>visible(base+k)),lo=[0,1,2].filter(k=>visible(base+3+k));
   const masks=[0,1].map(d=>{let mask=0;for(let k=0;k<7;k++)if(visible(base+SIGNAL_SLOTS.digits+d*7+k))mask|=1<<k;return mask;});
   const digits=Number(masks.map(mask=>mask===0?'':[0x3f,0x06,0x5b,0x4f,0x66,0x6d,0x7d,0x07,0x7f,0x6f].indexOf(mask)).join(''));
   return {vehicle:st.vehicle,remaining:st.remaining,walk:st.walk,walkRemaining:st.walkRemaining,time:now,rendered:{hi,lo,digits,headsAgree:hi.length===1&&String(hi)===String(lo),digitsCorrect:digits>=Math.ceil(st.remaining)&&digits<=Math.ceil(st.remaining+.25)}};
  },pole);
  await game.pg.screenshot({path:path.join(evidence,`${name}-${period}-heads-${shot}.png`)});row.heads??=[];row.heads.push({shot,phase});
 }
 await game.pg.evaluate(()=>{__hp._aerialCam=null;});save();
}

async function watchPedestrians(x,z,row){
 row.pedestrianCycle=await game.pg.evaluate(async([x,z])=>{
  const hp=__hp,{signalState,trafficNow}=await import('./js/traffic_rules.js'),{SIGNAL_SLOTS}=await import('./js/traffic_signals.js');
  const lamps=hp.scene.getObjectByName('traffic_signal_lamps'),poles=lamps.userData.signals;
  const index=poles.findIndex(s=>Math.hypot(s.jx-x,s.jz-z)<3);if(index<0)throw Error('pedestrian pole missing');
  const pole=poles[index],start=trafficNow(),duration=(pole.plan?.C||pole.plan?.cycle||84)+1,samples=[],colour=new hp.THREE.Color();
  while(trafficNow()-start<duration){
   const now=trafficNow(),st=signalState(pole,now),base=index*SIGNAL_SLOTS.count+SIGNAL_SLOTS.pedestrian;
   lamps.getColorAt(base,colour);const red=colour.r>.5&&colour.r>colour.g*2;
   lamps.getColorAt(base+9,colour);const green=colour.g>.5&&colour.g>colour.r*2;
   const rendered=poles[index],stable=Math.abs(rendered.pedestrian-st.walk)===0;
   samples.push({time:now,vehicle:st.vehicle,walk:st.walk,remaining:st.walkRemaining,red,green,stable,
    valid:stable&&((st.walk&&!red&&(green||rendered.blink))||(!st.walk&&red&&!green))&&!(st.walk&&st.vehicle!==0)});
   await new Promise(r=>setTimeout(r,250));
  }
  return {duration:trafficNow()-start,samples,pass:samples.filter(s=>s.stable).length>=.98*samples.length&&samples.filter(s=>s.stable).every(s=>s.valid)&&samples.some(s=>s.walk)&&samples.some(s=>!s.walk)};
 },[x,z]);save();
}

try{
 await serve(current,PORT);if(baseline)await serve(current,PORT+1,baseline);
 // Sequential fresh browsers, both revisions in the same process/adapter/quality/viewport.
 const revisions=process.env.TRAFFIC_R2C_RESUME?['current']:baseline?['baseline','current','baseline','current']:['current'];
 for(let pair=0;pair<revisions.length;pair++){
  const revision=revisions[pair],quietHost=await quiet();game=await openGame({port:revision==='baseline'?PORT+1:PORT,quality:'lite',seed:1616,extra:'&qaTier=2&time=12&timefreeze=1',blockServiceWorkers:true});
  const row={revision,pair,quietHost,tier:game.tier,gpu:game.gpu,readyMs:game.hpReadyMs,views:[],errors:game.errors};report.runs.push(row);save();
  if(!game.hpReadyMs)throw Error('world not ready');
  await game.pg.evaluate(()=>{for(const d of document.querySelectorAll('dialog[open]'))d.close();document.querySelector('[data-coach="resident.skip"]')?.click();document.querySelector('[data-coach="resident.later"]')?.click();});
  for(const [name,x,z]of [['central',-35,79],['dbp',53,-459],['caudat',326.2171920320431,606.5328376374802]]){
   await game.pg.evaluate(([x,z])=>{__hp.camOcclusion(false);__hp.teleport(x,z,1,.3,35);},[x,z]);await game.pg.waitForTimeout(4500);
   const sample=await game.pg.evaluate(async()=>{
    const hp=__hp,frames=[];let last=performance.now();for(let i=0;i<180;i++){await new Promise(requestAnimationFrame);const now=performance.now();frames.push(now-last);last=now;}
    const ordered=frames.slice().sort((a,b)=>a-b);return {tier:hp.tier,gpu:hp.gpu,fps:1000/(frames.reduce((s,n)=>s+n,0)/frames.length),p95:ordered[Math.ceil(ordered.length*.95)-1],trafficMs:hp.traffic.stats().ms,stats:hp.traffic.stats(),trafficCheck:hp.traffic.check(),diag:hp.diag(),frames};
   });row.views.push({name,...sample});save();
   if(revision==='current'&&pair===revisions.lastIndexOf('current')){
    await captureWide(name,'day',x,z);
    await captureHeads(name,'day',x,z,row.views.at(-1));
   }
  }
  // Finish all FPS views before the longer pedestrian observation changes run age.
  if(revision==='current'&&pair===revisions.lastIndexOf('current'))for(const[name,x,z]of [['central',-35,79],['dbp',53,-459],['caudat',326.2171920320431,606.5328376374802]]){
   await game.pg.evaluate(([x,z])=>{__hp.teleport(x,z,1,.3,35);},[x,z]);await game.pg.waitForTimeout(4500);
   await watchPedestrians(x,z,row.views.find(v=>v.name===name));
  }
  await game.close();game=null;
 }
 // Night is a fresh game using the project's existing lighting query.
 game=await openGame({port:PORT,quality:'lite',seed:1616,extra:'&qaTier=2&time=21&timefreeze=1',blockServiceWorkers:true});
 const night={revision:'current-night',tier:game.tier,gpu:game.gpu,readyMs:game.hpReadyMs,errors:game.errors,views:[]};report.runs.push(night);save();
 if(!game.hpReadyMs)throw Error('night world not ready');
 for(const[name,x,z]of [['central',-35,79],['dbp',53,-459],['caudat',326.2171920320431,606.5328376374802]]){
  await game.pg.evaluate(([x,z])=>{for(const d of document.querySelectorAll('dialog[open]'))d.close();__hp.camOcclusion(false);__hp.teleport(x,z,1,.3,35);},[x,z]);await game.pg.waitForTimeout(4500);await captureWide(name,'night',x,z);
  const observation=await game.pg.evaluate(()=>({tier:__hp.tier,gpu:__hp.gpu,stats:__hp.traffic.stats(),check:__hp.traffic.check(),diag:__hp.diag()}));night.views.push({name,...observation});await captureHeads(name,'night',x,z,night.views.at(-1));await watchPedestrians(x,z,night.views.at(-1));save();
 }
 await game.close();game=null;
 try{const result=await promisify(execFile)(process.execPath,['tools/diag.mjs','--port',String(PORT),'--quality','lite'],{cwd:current,timeout:180000,maxBuffer:8*1024*1024});fs.writeFileSync(path.join(evidence,'diag-lite.log'),result.stdout+'\n'+result.stderr);report.diagExit=0;}catch(error){fs.writeFileSync(path.join(evidence,'diag-lite.log'),(error.stdout||'')+'\n'+(error.stderr||''));report.diagExit=error.code||1;}
  report.meshChecks=report.runs.flatMap(r=>r.views).flatMap(v=>v.heads||[]).every(h=>h.phase.rendered.headsAgree&&h.phase.rendered.digitsCorrect);
  report.pedestrianChecks=report.runs.flatMap(r=>r.views).filter(v=>v.pedestrianCycle).length===6&&report.runs.flatMap(r=>r.views).filter(v=>v.pedestrianCycle).every(v=>v.pedestrianCycle.pass);
  if(!report.meshChecks||!report.pedestrianChecks)process.exitCode=1;
} catch(error){report.failure=String(error.stack||error);process.exitCode=1;save();}
finally{if(game)await game.close();for(const server of servers)await new Promise(resolve=>server.close(resolve));save();}
