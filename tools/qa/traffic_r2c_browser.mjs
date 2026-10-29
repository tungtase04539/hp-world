import fs from 'node:fs';
import path from 'node:path';
import {execFileSync,execFile} from 'node:child_process';
import {promisify} from 'node:util';
import http from 'node:http';
import os from 'node:os';
import {openGame} from './launch.mjs';
const evidence=process.env.TRAFFIC_R2C_OUT||'C:/Users/Admin/hp-world-work/traffic-r3b-out/browser';
fs.mkdirSync(evidence,{recursive:true});
const current=process.cwd(),baseline=process.env.TRAFFIC_R2C_BASELINE,port=+(process.env.TRAFFIC_R2C_PORT||17200);
const mime={'.js':'text/javascript','.mjs':'text/javascript','.html':'text/html','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.jpg':'image/jpeg','.png':'image/png','.woff2':'font/woff2'};
const servers=[];
function serve(root,port){
 const pin=fs.readFileSync(path.join(root,'js/assets.js'),'utf8').match(/ASSETS_SHA = '([^']+)'/)[1];
 const audio=JSON.parse(fs.readFileSync(path.join(root,'content/audio/manifest.json'),'utf8')).storageSha,cache=new Map();
 const server=http.createServer((req,res)=>{
  let name=decodeURIComponent(new URL(req.url,'http://localhost').pathname).slice(1)||'index.html',file=path.resolve(root,name);
  if(!file.startsWith(path.resolve(root)+path.sep)){res.writeHead(403).end();return;}
  try{let body;if(fs.existsSync(file)&&fs.statSync(file).isFile())body=fs.readFileSync(file);else if(/^(assets|assets_lite)\//.test(name)){
   if(!cache.has(name))cache.set(name,execFileSync('git',['show',`${name.includes('/audio/')?audio:pin}:${name}`],{cwd:current,maxBuffer:256*1024*1024,stdio:['ignore','pipe','pipe']}));body=cache.get(name);
  }else throw Error('missing');res.writeHead(200,{'Content-Type':mime[path.extname(file)]||'application/octet-stream','Cache-Control':'no-store'}).end(body);}catch{res.writeHead(404).end();}
 });servers.push(server);return new Promise(resolve=>server.listen(port,'127.0.0.1',resolve));
}
const report=process.env.TRAFFIC_R2C_RESUME?JSON.parse(fs.readFileSync(path.join(evidence,'browser.json'),'utf8')):{fixture:'QA player/camera teleport between observation centres and fixed daylight; vehicle/light clocks run normally',runs:[]};
const save=()=>fs.writeFileSync(path.join(evidence,'browser.json'),JSON.stringify(report,null,2));
let game;
const cpuSnapshot=()=>os.cpus().reduce((s,c)=>{for(const [k,v] of Object.entries(c.times)){s.total+=v;if(k==='idle')s.idle+=v;}return s;},{idle:0,total:0});
async function quietHost(){
 const samples=[];let previous=cpuSnapshot(),streak=0;
 for(let i=0;i<90;i++){await new Promise(r=>setTimeout(r,1000));const next=cpuSnapshot(),busy=1-(next.idle-previous.idle)/(next.total-previous.total);previous=next;samples.push(busy);streak=busy<=.2?streak+1:0;if(streak>=10)return {pass:true,samples};}
 return {pass:false,samples};
}
async function renderedHeads(){
 return game.pg.evaluate(async()=>{
  const lamps=__hp.scene.getObjectByName('traffic_signal_lamps');if(!lamps)throw Error('missing actual lamp mesh');
  const {SIGNAL_SLOTS}=await import('./js/traffic_signals.js'),rules=await import('./js/traffic_rules.js'),matrix=new __hp.THREE.Matrix4(),now=rules.trafficNow();
  const scale=(i,slot)=>{lamps.getMatrixAt(i*SIGNAL_SLOTS.count+slot,matrix);return Math.hypot(matrix.elements[0],matrix.elements[1],matrix.elements[2]);};
  const read=(i,base)=>[0,1,2].filter(k=>scale(i,base+k)>1e-6);
  const masks=[63,6,91,79,102,109,125,7,127,111];let disagreement=0,badCountdown=0,badAuthority=0,badPed=0;
  for(const [i,s] of lamps.userData.signals.entries()){
   const hi=read(i,SIGNAL_SLOTS.high),lo=read(i,SIGNAL_SLOTS.low),state=rules.signalState(s,now);
   if(hi.length!==1||lo.length!==1||hi[0]!==lo[0])disagreement++;
   if(hi[0]!==s.on)badAuthority++;
   let text='';for(let d=0;d<2;d++){let mask=0;for(let k=0;k<7;k++)if(scale(i,SIGNAL_SLOTS.digits+d*7+k)>1e-6)mask|=1<<k;if(mask)text+=String(masks.indexOf(mask));}
   if((text===''?null:+text)!==s.seconds)badCountdown++;
   if(state.remaining>.3&&(s.on!==state.vehicle||s.seconds<Math.ceil(state.remaining)||s.seconds>Math.ceil(state.remaining+.25)))badAuthority++;
   if(s.pedestrian!==state.walk&&state.walkRemaining>.3)badPed++;
  }
  return {poles:lamps.userData.signals.length,disagreement,badCountdown,badAuthority,badPed};
 });
}
async function captureWide(name,period,x,z){
 // Keep the performance camera unchanged; this explicit QA camera clears nearby roofs for review.
 await game.pg.evaluate(([x,z])=>{const hp=__hp,cam=new hp.THREE.PerspectiveCamera(60,hp.camera.aspect,.1,1000);cam.position.set(x+28,42,z+36);cam.lookAt(x,2,z);hp._aerialCam=cam;},[x,z]);
 await game.pg.waitForTimeout(300);
 await game.pg.screenshot({path:path.join(evidence,`${name}-${period}-wide.png`)});
 await game.pg.evaluate(()=>{__hp._aerialCam=null;});
}
async function captureHeads(name,period,x,z,row){
 const pole=await game.pg.evaluate(([x,z])=>{
  const hp=__hp,s=hp.world.roadNet.signals.filter(s=>Math.hypot(s.jx-x,s.jz-z)<3).sort((a,b)=>b.dz-a.dz)[0];if(!s)throw Error('missing pole');
  const cam=new hp.THREE.PerspectiveCamera(60,hp.camera.aspect,.1,1000);cam.position.set(s.x+s.nx*3.25+s.dx*6,s.y+3.5,s.z+s.nz*3.25+s.dz*6);cam.lookAt(s.x+s.nx*1.8,s.y+3.35,s.z+s.nz*1.8);hp._aerialCam=cam;
  return {jx:s.jx,jz:s.jz,phase:s.phase};
 },[x,z]);
 for(let shot=0;shot<2;shot++){
  await game.pg.waitForTimeout(1000);
  const phase=await game.pg.evaluate(async pole=>{
   const s=__hp.world.roadNet.signals.find(s=>s.jx===pole.jx&&s.jz===pole.jz&&s.phase===pole.phase),r=await import('./js/traffic_rules.js'),st=r.signalState(s);
   return {vehicle:st.vehicle,remaining:st.remaining,walk:st.walk,walkRemaining:st.walkRemaining,time:r.trafficNow()};
  },pole);
  await game.pg.screenshot({path:path.join(evidence,`${name}-${period}-heads-${shot}.png`)});row.heads??=[];row.heads.push({shot,phase});
  row.heads.at(-1).rendered=await renderedHeads();
 }
 await game.pg.evaluate(()=>{__hp._aerialCam=null;});save();
}

try{
 await serve(current,port);if(baseline)await serve(baseline,port+1);
 // Sequential fresh browsers, both revisions in the same process/adapter/quality/viewport.
 const revisions=process.env.TRAFFIC_R2C_RESUME?['current']:baseline?Array.from({length:10},(_,i)=>i%2?'current':'baseline'):['current'];
 for(let pair=0;pair<revisions.length;pair++){
  const revision=revisions[pair],quiet=await quietHost();game=await openGame({port:revision==='baseline'?port+1:port,quality:'lite',seed:1616,extra:'&qaTier=2&time=12&timefreeze=1',blockServiceWorkers:true});
  const row={revision,pair,quiet,tier:game.tier,gpu:game.gpu,readyMs:game.hpReadyMs,views:[],errors:game.errors};report.runs.push(row);save();
  if(!game.hpReadyMs)throw Error('world not ready');
  await game.pg.evaluate(()=>{for(const d of document.querySelectorAll('dialog[open]'))d.close();document.querySelector('[data-coach="resident.skip"]')?.click();document.querySelector('[data-coach="resident.later"]')?.click();});
  for(const [name,x,z]of [['central',-35,79],['dbp',53,-459],['caudat',326.2,606.5]]){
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
  await game.close();game=null;
 }
 // Night is a fresh game using the project's existing lighting query.
 game=await openGame({port:port,quality:'lite',seed:1616,extra:'&qaTier=2&time=21&timefreeze=1',blockServiceWorkers:true});
 const night={revision:'current-night',tier:game.tier,gpu:game.gpu,readyMs:game.hpReadyMs,errors:game.errors,views:[]};report.runs.push(night);save();
 if(!game.hpReadyMs)throw Error('night world not ready');
 for(const[name,x,z]of [['central',-35,79],['dbp',53,-459],['caudat',326.2,606.5]]){
  await game.pg.evaluate(([x,z])=>{for(const d of document.querySelectorAll('dialog[open]'))d.close();__hp.camOcclusion(false);__hp.teleport(x,z,1,.3,35);},[x,z]);await game.pg.waitForTimeout(4500);await captureWide(name,'night',x,z);
  const observation=await game.pg.evaluate(()=>({tier:__hp.tier,gpu:__hp.gpu,stats:__hp.traffic.stats(),check:__hp.traffic.check(),diag:__hp.diag()}));night.views.push({name,...observation});await captureHeads(name,'night',x,z,night.views.at(-1));save();
 }
 await game.close();game=null;
 try{const result=await promisify(execFile)(process.execPath,['tools/diag.mjs','--port',String(port),'--quality','lite'],{cwd:current,timeout:180000,maxBuffer:8*1024*1024});fs.writeFileSync(path.join(evidence,'diag-lite.log'),result.stdout+'\n'+result.stderr);report.diagExit=0;}catch(error){fs.writeFileSync(path.join(evidence,'diag-lite.log'),(error.stdout||'')+'\n'+(error.stderr||''));report.diagExit=error.code||1;}
 try{const result=await promisify(execFile)(process.execPath,['tools/tour.mjs','--port',String(port),'--quality','lite','--wait','900','--out',path.join(evidence,'..','tour')],{cwd:current,timeout:600000,maxBuffer:8*1024*1024});fs.writeFileSync(path.join(evidence,'tour.log'),result.stdout+'\n'+result.stderr);report.tourExit=0;}catch(error){fs.writeFileSync(path.join(evidence,'tour.log'),(error.stdout||'')+'\n'+(error.stderr||''));report.tourExit=error.code||1;}
} catch(error){report.failure=String(error.stack||error);process.exitCode=1;save();}
finally{if(game)await game.close();for(const server of servers)await new Promise(resolve=>server.close(resolve));save();}
