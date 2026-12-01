// Compare the same live NPC with reversible hair compression enabled/disabled.
// The source-only route exposes swaps to QA; production exports remain unchanged.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {openGame} from './launch.mjs';
process.env.HPW_TOUCH_SERVE_ONLY='1';process.env.HPW_TOUCH_PORT='17012';
const {server}=await import('./ui3_touch_review.mjs');
const out='C:/Users/Admin/hp-world-work/phaseD/act/helmet/npc-compare';fs.mkdirSync(out,{recursive:true});
let game;
try{
 game=await openGame({port:17012,quality:'full',seed:314159,extra:'&qaTier=2&time=12&timefreeze=1',blockServiceWorkers:true,beforeNavigate:async p=>p.route('**/js/helmet.js',r=>r.fulfill({contentType:'text/javascript',body:fs.readFileSync('js/helmet.js','utf8').replace('let on = false, started', 'globalThis.helmetQASwaps ??= []; globalThis.helmetQASwaps.push(...swaps); let on = false, started')}))});
 const p=game.pg;assert.ok(game.hpReadyMs);
 await p.evaluate(()=>{for(const d of document.querySelectorAll('dialog[open]'))d.close();[...document.querySelectorAll('#resident-coach button')].find(b=>/Làm sau|Later/.test(b.textContent))?.click();__hp.teleport(-165,482,0,.07,7);});
 await p.waitForTimeout(5000);
 const actor=await p.evaluate(()=>{const h=__hp,T=h.THREE,c=[];h.scene.traverse(o=>{if(o.name!=='traffic-helmet'||!o.parent.visible)return;let a=o.parent;while(a&&!a.name.startsWith('rider:'))a=a.parent;if(a)c.push({o,a,d:o.getWorldPosition(new T.Vector3()).distanceTo(h.pState.pos)});});c.sort((a,b)=>a.d-b.d);const q=c[0];if(!q)throw Error('NPC absent');window.helmetQAActor=q.a;window.helmetQAMesh=q.o;return q.a.name;});
 for(const compressed of [true,false]){
  await p.evaluate(compressed=>{for(const s of helmetQASwaps)if(helmetQAActor.getObjectById(s.body.id))s.body.geometry=compressed?s.entry.geometry:s.original;const h=__hp,T=h.THREE,at=helmetQAMesh.getWorldPosition(new T.Vector3());h.camera.position.copy(at).add(new T.Vector3(.65,.18,.85).applyQuaternion(helmetQAActor.quaternion));h.camera.lookAt(at);h.cine.free();},compressed);
  await p.waitForTimeout(70);await p.screenshot({path:`${out}/${compressed?'compressed':'original'}-head.png`,scale:'css'});
 }
 const result={actor,tier:game.tier,gpu:game.gpu,errors:game.errors};assert.deepEqual(game.errors,[]);await game.close();game=null;
 // Explicit existing legacy fallback: inspect its real far instanced batch,
 // retaining a >42m camera distance and zooming optically for visible evidence.
 game=await openGame({port:17012,quality:'lite',seed:314159,extra:'&qaTier=1&npc4=0&time=12&timefreeze=1',blockServiceWorkers:true});
 const q=game.pg;await q.evaluate(()=>{for(const d of document.querySelectorAll('dialog[open]'))d.close();__hp.teleport(-165,482,0,.07,7);});await q.waitForTimeout(3000);await game.cleanUI();
 result.far=await q.evaluate(()=>{const h=__hp,T=h.THREE,m=h.scene.getObjectByName('traffic_bike_far');if(!m?.count)throw Error('No distant kit riders');const a=m.instanceMatrix.data.array,at=new T.Vector3(a[12],a[13]+1.5,a[14]);let vertices=0;const k=m.geometry.attributes.aKit;for(let i=0;i<k.count;i++)if(k.getX(i)===3||k.getX(i)===10)vertices++;h.camera.position.copy(at).add(new T.Vector3(2,50,3));h.camera.zoom=12;h.camera.updateProjectionMatrix();h.camera.lookAt(at);h.cine.free();return {count:m.count,helmetVertices:vertices,distance:h.camera.position.distanceTo(at)};});
 assert.ok(result.far.helmetVertices>0);assert.ok(result.far.distance>42);await q.waitForTimeout(100);await q.screenshot({path:out+'/far-kit-tier1.png',scale:'css'});
 await q.evaluate(async()=>{const h=__hp;h.cine.stop();h.camera.zoom=1;h.camera.updateProjectionMatrix();const v=h.vehicles.find(v=>v.type==='bike');h.teleport(v.pos.x,v.pos.z);h.mount(v);await h.player.ready;});await q.waitForTimeout(200);
 result.low=await q.evaluate(()=>{const h=__hp,T=h.THREE,head=h.player.group.getObjectByName('N1_'+h.player.gender).getObjectByName('Head'),at=head.getWorldPosition(new T.Vector3());at.y+=.12;h.camera.position.copy(at).add(new T.Vector3(.65,.12,.82).applyQuaternion(h.player.group.quaternion));h.camera.lookAt(at);h.cine.free();return {tier:h.tier,gpu:h.gpu,helmet:h.player.helmetStatus()};});
 assert.equal(result.low.helmet.lod,'simple');await q.waitForTimeout(100);await q.screenshot({path:out+'/low-tier1-bike.png',scale:'css'});assert.deepEqual(game.errors,[]);result.low.errors=game.errors;
 fs.writeFileSync(out+'/result.json',JSON.stringify(result,null,2));
}finally{await game?.close();await new Promise(r=>server.close(r));}
