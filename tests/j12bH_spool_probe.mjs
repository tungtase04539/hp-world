import fs from 'node:fs';import {browserFixture,bootGame,settleTeleport} from './helpers/j12bH_browser.mjs';
const dir='/work/evidence/j12bH/spool-placement';fs.mkdirSync(dir,{recursive:true});
const f=await browserFixture({width:390,height:844,touch:true,dpr:3});
try{
 await bootGame(f);await f.page.evaluate(()=>{__hp.teleport(-6,91,0,.34,13);__j12.game.cam.lastDrag=-Infinity;});await settleTeleport(f);
 await f.page.evaluate(async()=>{const s=(await import('/js/shared/kite_spots.js')).KITE_SPOTS.find(s=>s.id==='square');await __hp.hooks.interactions(__hp.pState.pos,__j12.game).find(x=>x.kind==='kite').run();__hp.kite.freeze(true);__j12.step(9,0,1);});
 await f.page.evaluate(()=>new Promise(resolve=>{let n=0;const off=__hp.hooks.on('rendered',()=>{if(++n===3){__j12.paused=true;off();resolve();}});__j12.resume();}));
 const info=await f.page.evaluate(()=>{const T=__hp.THREE,g=__j12.game,k=__hp.kite,p=new T.Vector3(),q=new T.Vector3();const pos=o=>{o.getWorldPosition(p);q.copy(p).project(__hp.camera);return {world:p.toArray(),screen:[(q.x+1)*195,(1-q.y)*422],visible:o.visible,scale:o.scale.toArray()};};return {spool:pos(k.spool.mesh),parent:pos(k.group),right:g.player.palmWorld('R',new T.Vector3()).toArray(),yaw:g.player.group.rotation.y,hold:k.session.hold};});
 fs.writeFileSync(dir+'/placement.json',JSON.stringify(info,null,2));
 await f.page.screenshot({path:dir+'/rear.png'});
 // A close view of the real mesh and hand, unchanged light/palette/geometry.
 const box=await f.page.evaluate(()=>{const p=__hp.kite.spool.mesh.position.clone().project(__hp.camera);return {x:Math.max(0,(p.x+1)*195-45),y:Math.max(0,(1-p.y)*422-45),width:90,height:90};});
 await f.page.screenshot({path:dir+'/crop.png',clip:box});
 console.log(JSON.stringify(info));
}finally{await f.close();}
