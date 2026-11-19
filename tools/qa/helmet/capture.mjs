// HELMET1: localhost packaged-build evidence; real E/W input, ephemeral port.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import {openGame} from '../launch.mjs';
const stage = process.argv[2] || 'before', tiers = (process.argv[3] || '3,1').split(',').map(Number);
const root = path.resolve(process.env.HELMET_DIST || 'E/dist'), out = `/Users/macstudio/hp-world-work/jobs-out/HELMET_SHARED/${stage}`;
const extended = process.argv.includes('--extended');
fs.mkdirSync(out, {recursive:true});
const mime = {'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.css':'text/css','.png':'image/png','.jpg':'image/jpeg','.svg':'image/svg+xml','.wasm':'application/wasm','.woff2':'font/woff2'};
const server = http.createServer((req,res) => {
  const p = path.resolve(root, '.' + new URL(req.url,'http://localhost').pathname);
  try {
    const file = fs.statSync(p).isDirectory() ? path.join(p,'index.html') : p;
    if (!file.startsWith(root + path.sep)) throw Error('path');
    res.setHeader('Content-Type',mime[path.extname(file)] || 'application/octet-stream');
    res.setHeader('Cache-Control','no-store'); fs.createReadStream(file).pipe(res);
  } catch { res.writeHead(404);res.end('missing'); }
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const report = {stage,packaged:root,runs:[]}; let game;
const save=()=>fs.writeFileSync(`${out}/capture.json`,JSON.stringify(report,null,2));
try {
 for (const tier of tiers) {
  game = await openGame({port:server.address().port,quality:'full',mobile:tier===1,
   viewport:tier===1?{width:430,height:932}:{width:1280,height:720},seed:314159,
   extra:`&server=off&qaTier=${tier}&time=12&timefreeze=1&assetsrc=pages`,blockServiceWorkers:true,
   initialStorage:extended?{'hp3d.nq.role.v1':JSON.stringify({role:'alumni',name:'Người Thử Mũ',khoa:'2000–2003',share:false,at:Date.now()}),'hp3d.nq.uniform.v1':JSON.stringify({on:false,look:'hs'})}:null,
   beforeNavigate: async p=>p.route('**/*',route=>new URL(route.request().url()).hostname==='127.0.0.1'?route.continue():route.abort())});
  const p=game.pg,row={tier:game.tier,gpu:game.gpu,cycles:[]};report.runs.push(row);save();
  if(!game.hpReadyMs)throw Error('game not ready: '+game.errors.join(';'));
  await p.evaluate(async()=>{for(const d of document.querySelectorAll('dialog[open]'))d.close();document.getElementById('rotateDismiss')?.click();for(const id of ['titleScreen','demoToolbar']){const e=document.getElementById(id);if(e)e.style.display='none';}await __hp.player.ready;});
  for(let cycle=0;cycle<10;cycle++) {
   if(extended&&(cycle===2||cycle===3)) {
    await p.evaluate(async()=>{const {SITE}=await import('/js/nq/site.js');const g=SITE.gateWalkways[0];__hp.teleport(g.inner.x,g.inner.z);await __hp.nq.ready;});
    if(tier===1)await p.getByRole('button',{name:'Thêm',exact:true}).click();
    await p.getByRole('button',{name:'Bật/tắt đồng phục',exact:true}).click();await p.waitForTimeout(1000);await p.evaluate(()=>__hp.player.ready);
    (row.transitions??=[]).push({cycle,event:'uniform toggle',state:await p.evaluate(()=>({uniform:__hp.nq.state().uniform,n1:__hp.player.n1Status()}))});
   }
   if(extended&&cycle===4) {
    await p.evaluate(async()=>{const {SITE}=await import('/js/nq/site.js');__hp.teleport(SITE.d1.x,SITE.d1.z,SITE.d1.yaw*Math.PI/180);});
    await p.waitForTimeout(600);await p.keyboard.press('e');await p.waitForFunction(()=>__hp.nq.state().indoor,null,{timeout:15000});
    (row.transitions??=[]).push({cycle,event:'school interior',state:await p.evaluate(()=>__hp.nq.state().cell)});await p.keyboard.press('Escape');await p.waitForFunction(()=>!__hp.interior.active);
   }
   if(extended&&cycle===5) {
    const place=await p.evaluate(()=>{const p=__hp.interior.places.find(p=>p.kind==='shop');__hp.teleport(p.x,p.z);return {id:p.id,x:p.x,z:p.z};});
    await p.waitForTimeout(600);await p.keyboard.press('e');await p.waitForFunction(()=>__hp.interior.active,null,{timeout:15000});
    (row.transitions??=[]).push({cycle,event:'shop interior',place});await p.keyboard.press('Escape');await p.waitForFunction(()=>!__hp.interior.active);
   }
   if(extended&&cycle===7){await p.evaluate(async()=>{__hp.player.setGender('female');await __hp.player.ready;});}
   await p.evaluate(night=>__hp.setTime(night?22/24:.5),extended&&cycle>=5);
   await p.evaluate(cycle=>{const h=__hp;h._aerialCam=null;h.cine.stop();
    const [x,z]=cycle<2?[0,60]:cycle<6?[-165,482]:[-1202,310];h.teleport(x,z,0,.1,3);
   },cycle);
   await p.waitForTimeout(700);
   if(tier===1) {await p.locator('#btnRideT').tap();await p.waitForTimeout(300);if(!await p.evaluate(()=>!!__hp.pState.mounted))await p.locator('#btnRideT').tap();}
   else {await p.keyboard.press('Escape');await p.locator('#hud-pc-menu button').filter({hasText:'Gọi / cất xe'}).click({timeout:5000});}
   await p.waitForFunction(()=>!!__hp.pState.mounted,null,{timeout:5000});
   await p.keyboard.down('w');await p.waitForTimeout(180);await p.keyboard.up('w');await p.waitForTimeout(2500);
   const state=await p.evaluate(()=>{
    const h=__hp,T=h.THREE,head=h.player.group.getObjectByName('N1_'+h.player.gender)?.getObjectByName('Head')||h.player.head;
    const at=head.getWorldPosition(new T.Vector3());at.y+=.08;
    h._aerialCam=h.camera;h.camera.position.copy(at).add(new T.Vector3(.55,.12,.65).applyQuaternion(h.player.group.quaternion));h.camera.lookAt(at);
    const meshes=[];h.player.group.traverse(o=>{if(o.name==='traffic-helmet')meshes.push({count:o.count,visible:o.visible,socketVisible:o.parent.visible,position:o.getWorldPosition(new T.Vector3()).toArray(),scale:o.getWorldScale(new T.Vector3()).toArray()});});
    return {mounted:h.pState.mounted?.type,helmet:h.player.helmetStatus(),n1:h.player.n1Status(),meshes,head:at.toArray(),batches:h.scene.children.filter(o=>o.name==='rider-gear-batch').map(o=>({count:o.count,visible:o.visible,triangles:o.geometry.index.count/3}))};
   });row.cycles.push({cycle,...state});save();
   await p.waitForTimeout(100);await p.screenshot({path:`${out}/tier${tier}-mount-${cycle}.png`,scale:'css'});
   if(extended&&[0,7].includes(cycle))for(const view of ['front','side','chase']){
    await p.evaluate(view=>{const h=__hp,T=h.THREE,head=h.player.group.getObjectByName('N1_'+h.player.gender)?.getObjectByName('Head')||h.player.head,at=head.getWorldPosition(new T.Vector3());at.y+=.06;
     const offset=view==='front'?new T.Vector3(0,.03,.7):view==='side'?new T.Vector3(.8,.03,0):new T.Vector3(0,.2,-2.4);h.camera.position.copy(at).add(offset.applyQuaternion(h.player.group.quaternion));h.camera.lookAt(at);
    },view);await p.waitForTimeout(120);await p.screenshot({path:`${out}/tier${tier}-${cycle===0?'male-day':'female-night'}-${view}.png`,scale:'css'});
   }
   if(extended&&cycle===8)row.performance=await p.evaluate(async()=>{const h=__hp,frames=[],rider=[];let prev=performance.now();for(let i=0;i<180;i++){await new Promise(requestAnimationFrame);const now=performance.now();frames.push(now-prev);prev=now;rider.push(h.npc4.stats().riderCpuMs);}const stats=a=>{a.sort((x,y)=>x-y);return{p50:a[90],p95:a[171]};};return{frames:stats(frames),riderCpuMs:stats(rider),tier:h.tier,gpu:h.gpu,npc:h.npc4.stats()};});
   await p.evaluate(()=>{__hp._aerialCam=null;__hp.cine.stop();});await p.keyboard.press('e');
   await p.waitForFunction(()=>!__hp.pState.mounted,null,{timeout:5000});
   row.cycles.at(-1).dismount=await p.evaluate(()=>__hp.player.helmetStatus());save();
  }
  row.npc=await p.evaluate(()=>{const h=__hp;const rows=[];h.scene.traverse(o=>{if(o.name==='traffic-helmet'){let a=o;while(a&&!a.name.startsWith('rider:'))a=a.parent;if(a)rows.push({actor:a.name,visible:o.visible,socket:o.parent.visible});}});return {stats:h.npc4.stats(),helmets:rows};});
  if(extended){
   row.street=await p.evaluate(()=>{const h=__hp,bikes=h.traffic.agents.filter(a=>a.type==='bike');let best=null;
    for(const a of bikes){const close=bikes.filter(b=>Math.hypot(a.x-b.x,a.z-b.z)<12),count=close.reduce((n,b)=>n+1+((b.opt|0)&1),0);if(!best||count>best.count)best={x:a.x,z:a.z,count};}
    h._aerialCam=null;h.teleport(best.x,best.z);return best;});
   await p.waitForTimeout(6500);
   const street=await p.evaluate(()=>{const h=__hp,T=h.THREE,rows=[];h.scene.traverse(o=>{if(o.name!=='traffic-helmet'||!o.parent.visible)return;let a=o;while(a&&!a.name.startsWith('rider:'))a=a.parent;if(!a||!a.visible)return;const pos=o.getWorldPosition(new T.Vector3());rows.push({o,a,pos,d:pos.distanceTo(h.pState.pos)});});rows.sort((a,b)=>a.d-b.d);const chosen=rows.slice(0,8);if(chosen.length<8)return{found:chosen.length};
    window.helmetTrafficUpdate=h.traffic.update;h.traffic.update=()=>{};
    const center=chosen.reduce((sum,r)=>sum.add(r.pos),new T.Vector3()).multiplyScalar(1/chosen.length),radius=Math.max(...chosen.map(r=>r.pos.distanceTo(center)),5);
    h._aerialCam=h.camera;h.camera.position.copy(center).add(new T.Vector3(radius*1.4,radius*.9,radius*1.7));h.camera.lookAt(center);h.camera.updateMatrixWorld();window.helmetStreetChosen=chosen;
    return{found:chosen.length,actors:chosen.map(r=>({id:r.a.name,position:r.pos.toArray(),visible:r.o.visible,count:r.o.count,screen:r.pos.clone().project(h.camera).toArray()})),camera:h.camera.position.toArray()};});
   Object.assign(row.street,street);save();
   for(const night of [false,true]){await p.evaluate(n=>__hp.setTime(n?22/24:.5),night);await p.waitForTimeout(250);await p.screenshot({path:`${out}/tier${tier}-npc-eight-${night?'night':'day'}.png`,scale:'css'});}
   if(street.found===8)for(const view of ['front','side','chase']){
    await p.evaluate(view=>{const h=__hp,T=h.THREE,r=helmetStreetChosen[0],at=r.o.getWorldPosition(new T.Vector3()),offset=view==='front'?new T.Vector3(0,.03,.75):view==='side'?new T.Vector3(.8,.03,0):new T.Vector3(0,.3,-2.4);h.camera.position.copy(at).add(offset.applyQuaternion(r.a.quaternion));h.camera.lookAt(at);},view);
    await p.waitForTimeout(100);await p.screenshot({path:`${out}/tier${tier}-npc-${view}.png`,scale:'css'});
   }
   await p.evaluate(()=>{if(window.helmetTrafficUpdate)__hp.traffic.update=helmetTrafficUpdate;__hp._aerialCam=null;});
  }
  row.errors=game.errors;row.failedResponses=game.failedResponses;save();await game.close();game=null;
 }
} catch(e){report.failure=e.stack;report.errors=game?.errors;report.failedResponses=game?.failedResponses;await game?.pg.screenshot({path:`${out}/failure.png`}).catch(()=>{});process.exitCode=1;}
finally{save();await game?.close();server.closeAllConnections();await new Promise(r=>server.close(r));}
console.log(JSON.stringify({stage,runs:report.runs.map(r=>({tier:r.tier,cycles:r.cycles.length,errors:r.errors})),failure:report.failure?.split('\n')[0]}));
