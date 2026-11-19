// HELMET1: localhost packaged-build evidence; real E/W input, ephemeral port.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import {openGame} from '../launch.mjs';
const stage = process.argv[2] || 'before', tiers = (process.argv[3] || '3,1').split(',').map(Number);
const root = path.resolve('E/dist'), out = `/Users/macstudio/hp-world-work/jobs-out/HELMET_SHARED/${stage}`;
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
   beforeNavigate: async p=>p.route('**/*',route=>new URL(route.request().url()).hostname==='127.0.0.1'?route.continue():route.abort())});
  const p=game.pg,row={tier:game.tier,gpu:game.gpu,cycles:[]};report.runs.push(row);save();
  if(!game.hpReadyMs)throw Error('game not ready: '+game.errors.join(';'));
  await p.evaluate(async()=>{for(const d of document.querySelectorAll('dialog[open]'))d.close();document.getElementById('rotateDismiss')?.click();for(const id of ['titleScreen','demoToolbar']){const e=document.getElementById(id);if(e)e.style.display='none';}await __hp.player.ready;});
  for(let cycle=0;cycle<10;cycle++) {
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
    return {mounted:h.pState.mounted?.type,helmet:h.player.helmetStatus(),n1:h.player.n1Status(),meshes,head:at.toArray()};
   });row.cycles.push({cycle,...state});save();
   await p.waitForTimeout(100);await p.screenshot({path:`${out}/tier${tier}-mount-${cycle}.png`,scale:'css'});
   await p.evaluate(()=>{__hp._aerialCam=null;__hp.cine.stop();});await p.keyboard.press('e');
   await p.waitForFunction(()=>!__hp.pState.mounted,null,{timeout:5000});
   row.cycles.at(-1).dismount=await p.evaluate(()=>__hp.player.helmetStatus());save();
  }
  row.npc=await p.evaluate(()=>{const h=__hp;const rows=[];h.scene.traverse(o=>{if(o.name==='traffic-helmet'){let a=o;while(a&&!a.name.startsWith('rider:'))a=a.parent;if(a)rows.push({actor:a.name,visible:o.visible,socket:o.parent.visible});}});return {stats:h.npc4.stats(),helmets:rows};});
  row.errors=game.errors;row.failedResponses=game.failedResponses;save();await game.close();game=null;
 }
} catch(e){report.failure=e.stack;report.errors=game?.errors;report.failedResponses=game?.failedResponses;await game?.pg.screenshot({path:`${out}/failure.png`}).catch(()=>{});process.exitCode=1;}
finally{save();await game?.close();server.closeAllConnections();await new Promise(r=>server.close(r));}
console.log(JSON.stringify({stage,runs:report.runs.map(r=>({tier:r.tier,cycles:r.cycles.length,errors:r.errors})),failure:report.failure?.split('\n')[0]}));
