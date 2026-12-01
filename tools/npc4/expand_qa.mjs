import fs from 'node:fs';
import crypto from 'node:crypto';
import os from 'node:os';
import {spawn} from 'node:child_process';
import {openGame,args} from '../qa/launch.mjs';
const A=args(),slot=process.env.HPW_GPU||'igpu',quality=A.get('quality','full'),root='C:/Users/Admin/hp-world-work/npc4/expand',port=slot==='igpu'?8195:Number(A.get('port','8194'));
fs.mkdirSync(root+'/qa_'+slot,{recursive:true});
const log=fs.openSync(root+'/server_'+slot+'.log','a');
const server=spawn('python',['-m','http.server',String(port),'--bind','127.0.0.1'],{stdio:['ignore',log,log],windowsHide:true});
let g;const result={slot,quality,seed:314159,clockMode:'uncapped rAF; GPU vsync and frame limit disabled',sourceHash:crypto.createHash('sha256').update(fs.readFileSync('js/npc4.js')).update(fs.readFileSync('content/npc4/expand.json')).update(fs.readFileSync('js/assets.js')).update(fs.readFileSync('js/npc4_policy.js')).update(fs.readFileSync('js/npcs.js')).digest('hex'),views:[],errors:[]};
if(A.get('only','')){const prev=JSON.parse(fs.readFileSync(root+'/qa_'+slot+'/evidence.json'));if(prev.sourceHash!==result.sourceHash)throw Error('Cannot combine different runtime sources');result.views=prev.views;}
try{
 await new Promise((resolve,reject)=>{server.once('error',reject);server.once('exit',code=>reject(Error('QA server exited '+code)));setTimeout(resolve,1200);});
 result.machineCpuBefore=[];for(let i=0;i<3;i++){const totals=()=>os.cpus().reduce((a,c)=>({idle:a.idle+c.times.idle,total:a.total+Object.values(c.times).reduce((n,v)=>n+v,0)}),{idle:0,total:0});const a=totals();await new Promise(r=>setTimeout(r,1000));const b=totals();result.machineCpuBefore.push(100*(1-(b.idle-a.idle)/(b.total-a.total)));}
 g=await openGame({port,quality,extra:'&npc4=1&quest3=1&timefreeze=1',seed:314159,chromeArgs:['--disable-gpu-vsync','--disable-frame-rate-limit']});
 result.tier=g.tier;result.gpu=g.gpu;
 if(!g.hpReadyMs)throw Error('Game boot failed '+g.errors.join(';'));
 await g.cleanUI();await g.pg.evaluate(()=>{const el=document.getElementById('dot3q-host');if(el)el.style.display='none';});await g.pg.waitForTimeout(5000);
 result.initial=await g.pg.evaluate(()=>({npc4:window.__hp.npc4?.check(),diag:window.__hp.diag(),viewport:{width:innerWidth,height:innerHeight,dpr:devicePixelRatio,drawingBuffer:[window.__hp.renderer.domElement.width,window.__hp.renderer.domElement.height]}}));
 if(!result.initial.npc4)throw Error('N4 controller missing');
 const views=[['station_morning',6.75,'station'],['market_morning',10,'market'],['lake_morning',6,'lake'],['quanhoa_day',10,'quanhoa'],['opera_evening',17.5,'opera'],['lake_evening',17,'lake'],['station_night',21,'station'],['school_afternoon',16.5,'thptnq']];
 for(const [id,hour,anchor] of views.filter(v=>!A.get('only','')||v[0]===A.get('only','')).slice(0,Number(A.get('limit','8')))){
  const pos=await g.pg.evaluate(([hour,anchor])=>{const hp=window.__hp;hp.setTime(hour/24);hp.camOcclusion(false);const list=hp.npc4.actors.filter(a=>!a.namedRef&&a.anchorId===anchor&&a.role.schedule.some(([s,e])=>hour>=s&&hour<e));const p=[...list].sort((a,b)=>list.filter(v=>Math.hypot(v.x-b.x,v.z-b.z)<45).length-list.filter(v=>Math.hypot(v.x-a.x,v.z-a.z)<45).length)[0];if(!p)throw Error('No safe NPC slots for '+anchor);let yaw=0;for(let k=0;k<8;k++){const angle=k*Math.PI/4;if(!hp.footprints.blocked(p.x+Math.sin(angle)*14,p.z+Math.cos(angle)*14)){yaw=angle;break;}}const elevated=anchor==='market';if(elevated)yaw+=Math.PI;hp.teleport(p.x,p.z,yaw,elevated?.4:.12,elevated?18:14);return {x:p.x,z:p.z};},[hour,anchor]);
  await g.pg.waitForTimeout(3000);
  const samples=[];
  for(const on of [false,true,false,true]){
   const row=await g.pg.evaluate(async on=>{const hp=window.__hp;hp.npc4.setEnabled(on);await new Promise(r=>setTimeout(r,700));const frames=[],npc=[];let last=performance.now();for(let i=0;i<90;i++){await new Promise(r=>requestAnimationFrame(r));const now=performance.now();frames.push(now-last);last=now;npc.push(hp.npc4.stats().cpuMs);}const p=(a,n)=>[...a].sort((a,b)=>a-b)[Math.ceil(a.length*n)-1];return {on,p50:p(frames,.5),p95:p(frames,.95),npcP95:p(npc,.95),rawFrames:frames,traffic:hp.traffic.stats(),npc:hp.npc4.check(),calls:hp.renderer.info.render.calls,triangles:hp.renderer.info.render.triangles,heap:performance.memory?.usedJSHeapSize,tier:hp.tier,gpu:hp.gpu};},on);samples.push(row);
  }
  await g.pg.screenshot({path:root+'/qa_'+slot+'/'+id+'.jpg',type:'jpeg',quality:88});
  const record={id,hour,anchor,pos,samples};const old=result.views.findIndex(v=>v.id===id);if(old>=0)result.views[old]=record;else result.views.push(record);
  fs.writeFileSync(root+'/qa_'+slot+'/evidence.json',JSON.stringify(result,null,2));
  console.log(JSON.stringify({id,tier:result.tier,gpu:result.gpu,stats:samples.at(-1).npc,p95:samples.at(-1).p95}));
 }
 result.errors=g.errors;result.final=await g.pg.evaluate(()=>window.__hp.npc4.check());if(result.errors.length||result.views.some(v=>v.samples.some(s=>s.npc.invalid.length||s.npc.overCap||s.npc.modelFailures)))process.exitCode=1;
} catch(e){result.errors.push(e.message);console.error(e.message);process.exitCode=1;}
finally{if(g)await g.close();server.kill();fs.closeSync(log);fs.writeFileSync(root+'/qa_'+slot+'/evidence.json',JSON.stringify(result,null,2));}
