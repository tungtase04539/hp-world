// HELMET1: pause a naturally occurring traffic cluster for an unobstructed photo.
// Actor positions, models, outfits, helmet state and tier budgets are unmodified.
import fs from 'node:fs';
import {serve} from './serve.mjs';
import {openGame} from '../launch.mjs';
const stage=process.argv[2]||'after',out=`/Users/macstudio/hp-world-work/jobs-out/HELMET_SHARED/${stage}-street`;
fs.mkdirSync(out,{recursive:true});const report={fixture:'Natural traffic positions; simulation paused only for the still photos',runs:[]};
const save=()=>fs.writeFileSync(`${out}/street.json`,JSON.stringify(report,null,2));let server,game;
try{
 server=await serve(process.env.HELMET_DIST||'E/dist-after');
 for(const tier of (process.argv[3]||'3,1').split(',').map(Number)){
  game=await openGame({port:server.port,quality:'full',mobile:tier===1,viewport:tier===1?{width:430,height:932}:{width:1280,height:720},seed:314159,blockServiceWorkers:true,
   extra:`&qaTier=${tier}&server=off&assetsrc=pages&time=12&timefreeze=1`,beforeNavigate:async p=>p.route('**/*',r=>new URL(r.request().url()).hostname==='127.0.0.1'?r.continue():r.abort())});
  const p=game.pg,row={tier:game.tier,gpu:game.gpu};report.runs.push(row);save();
  await p.evaluate(()=>{for(const d of document.querySelectorAll('dialog[open]'))d.close();document.getElementById('rotateDismiss')?.click();});
  await p.waitForTimeout(3000);
  row.cluster=await p.evaluate(()=>{
   const h=__hp,bikes=h.traffic.agents.filter(a=>a.type==='bike'&&Number.isFinite(a.y)&&Number.isFinite(a.renderPose?.x)&&Number.isFinite(a.renderPose?.h)),points=[...bikes];let best=null;
   for(const a of bikes)for(const b of bikes)if(a!==b&&Math.hypot(a.x-b.x,a.z-b.z)<40)points.push({x:(a.x+b.x)/2,z:(a.z+b.z)/2});
   for(const a of points){const sorted=bikes.map(b=>({b,d:Math.hypot(a.x-b.x,a.z-b.z)})).sort((a,b)=>a.d-b.d),close=sorted.filter(v=>v.d<20),far=sorted.filter(v=>v.d>=20).slice(0,2),count=[...close,...far].reduce((n,v)=>n+1+((v.b.opt|0)&1),0);if(!best||count>best.count)best={x:a.x,z:a.z,count,near:close.length};}
   const nearest=bikes.reduce((a,b)=>Math.hypot(b.x-best.x,b.z-best.z)<Math.hypot(a.x-best.x,a.z-best.z)?b:a);
   h.teleport(nearest.x,nearest.z);window.helmetStreet={traffic:h.traffic.update};h.traffic.update=()=>{};
   h._aerialCam=h.camera;h.camera.position.set(best.x,12,best.z+.001);h.camera.lookAt(best.x,2,best.z);return best;
  });
  // Only initialized traffic was selected; dormant agents with no road height
  // or renderPose are never used as a photo fixture.
  await p.waitForTimeout(7000);
  row.state=await p.evaluate(()=>({position:__hp.pState.pos.toArray(),camera:__hp.camera.position.toArray(),npc:__hp.npc4.stats()}));
  row.audit=await p.evaluate(()=>{const out=[];__hp.scene.traverse(o=>{if(!/^rider:\d+(?::p)?:mesh$/.test(o.name)||!o.visible)return;const helmet=o.getObjectByName('traffic-helmet'),hidden=[];let parent=helmet;while(parent){if(!parent.visible)hidden.push(parent.name||parent.type);parent=parent.parent;}out.push({actor:o.name,helmet:!!helmet,on:!!helmet?.parent.visible,hidden,position:helmet?.getWorldPosition(new __hp.THREE.Vector3()).toArray()});});return out;});save();
  row.actors=await p.evaluate(()=>{
   const h=__hp,T=h.THREE,rows=[];h.scene.traverse(o=>{if(o.name!=='traffic-helmet')return;let parent=o,visible=true,a=null;while(parent){if(!parent.visible)visible=false;if(parent.name.startsWith('rider:'))a=parent;parent=parent.parent;}if(!visible||!a)return;
    const pos=o.getWorldPosition(new T.Vector3()),d=Math.hypot(pos.x-h.pState.pos.x,pos.z-h.pState.pos.z);if(d<80)rows.push({o,a,pos,d});});rows.sort((a,b)=>a.d-b.d);
   const chosen=rows.slice(0,8);if(chosen.length<8)throw Error(`Only ${chosen.length} nearby riders in natural cluster`);
   Object.assign(helmetStreet,{prepare:h.npc4.prepareRiders,riders:h.npc4.updateRiders,chosen});h.npc4.prepareRiders=()=>{};h.npc4.updateRiders=()=>{};
   const center=chosen.reduce((v,r)=>v.add(r.pos),new T.Vector3()).multiplyScalar(1/8),radius=Math.max(6,...chosen.map(r=>r.pos.distanceTo(center)));
   h._aerialCam=h.camera;h.camera.position.copy(center).add(new T.Vector3(0,Math.max(18,radius*2.8),.01));h.camera.lookAt(center);h.camera.updateMatrixWorld();
   return chosen.map(r=>({id:r.a.name,position:r.pos.toArray(),visible:r.o.visible,count:r.o.count,screen:r.pos.clone().project(h.camera).toArray()}));
  });
  for(const night of [false,true]){await p.evaluate(n=>__hp.setTime(n?22/24:.5),night);await p.waitForTimeout(300);await p.screenshot({path:`${out}/tier${tier}-eight-${night?'night':'day'}.png`,scale:'css'});}
  await p.evaluate(()=>__hp.setTime(.5));
  for(let index=0;index<8;index++){
   await p.evaluate(index=>{const h=__hp,T=h.THREE,r=helmetStreet.chosen[index],at=r.o.getWorldPosition(new T.Vector3());h.camera.position.copy(at).add(new T.Vector3(.6,.15,.7).applyQuaternion(r.a.quaternion));h.camera.lookAt(at);},index);
   await p.waitForTimeout(100);await p.screenshot({path:`${out}/tier${tier}-rider-${index}.png`,scale:'css'});
  }
  row.errors=game.errors;row.failedResponses=game.failedResponses;save();await game.close();game=null;
 }
}catch(e){report.failure=e.stack;report.errors=game?.errors;await game?.pg.screenshot({path:`${out}/failure.png`}).catch(()=>{});process.exitCode=1;}
finally{save();await game?.close();await server?.close();}
console.log(JSON.stringify({runs:report.runs.map(r=>({tier:r.tier,count:r.actors?.length,errors:r.errors})),failure:report.failure?.split('\n')[0]}));
