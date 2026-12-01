import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {openGame} from './launch.mjs';
import {bootTestServer} from '../../server/test/helpers/client.mjs';
import {guest,connectPlayer,clk} from '../../server/test/core_util.mjs';
import {S2C,ACTION,EVENT,CAPS,RIDE_KIND} from '../../js/shared/protocol.js';
import {MODE} from '../../js/shared/constants.js';
process.env.HPW_TOUCH_SERVE_ONLY='1';process.env.HPW_TOUCH_PORT='17004';
const {server}=await import('./ui3_touch_review.mjs');
const out=path.resolve(process.env.HELMET_ONLINE_OUT||'C:/Users/Admin/hp-world-work/phaseD/act/helmet/online-v2');fs.mkdirSync(out,{recursive:true});
const report={localHTTPWS:true,peer:'real protocol client, personal motorbike at its authoritative spawn',checks:[]};
const save=()=>fs.writeFileSync(out+'/online.json',JSON.stringify(report,null,2));let game,backend,peer,timer;
try{
 backend=await bootTestServer({INVITE_REQUIRED:'false',QUEST3_ENABLED:'true',LIFE_ENABLED:'true'},{ports:{game:17005,admin:17006}});
 peer=await connectPlayer(backend,'NguoiDoiMu',{auth:await guest(backend,'NguoiDoiMu',{appearance:'051011000080a400'})});
 peer.c.action(1,ACTION.CAPS,0,CAPS.SOCIAL1|CAPS.RIDE);
 peer.c.action(2,ACTION.APPEARANCE,0,1);
 report.welcomeFields=Object.keys(peer.welcome);report.spawn=peer.welcome.spawn;
 save();
 // WELCOME's authoritative coordinates, never a fabricated movement position.
 const spawn=peer.welcome.spawn??peer.welcome;
 let mode=MODE.MOTO,vehicleRef=0;
 let request=10;
 timer=setInterval(()=>{peer.c.state({x:spawn.x,z:spawn.z,y:spawn.y??2,state:mode,vehicleRef,clientMs:clk()&65535});for(const e of peer.c.drain(S2C.EVENT))if(e.type===EVENT.RIDE&&e.args[0]===RIDE_KIND.ASK)peer.c.action(request++,ACTION.RIDE_ANSWER,e.args[2],1);},100);
 for(const mobile of process.argv.includes('--touch-only')?[true]:[false,true]){
  const auth=await guest(backend,mobile?'NguoiXemCamUng':'NguoiXemPC');
  game=await openGame({port:17004,quality:'full',mobile,viewport:mobile?{width:390,height:844}:{width:1280,height:720},initialStorage:{'hp3d.mp.v1':JSON.stringify({[backend.game]:{refreshToken:auth.refreshToken,account:auth.account}})},extra:'&qaTier=2&server='+encodeURIComponent(backend.game),blockServiceWorkers:true,beforeNavigate:async p=>p.route('**/v1/status',async r=>r.fulfill({response:await r.fetch({url:backend.game+'/v1/status'})}))});
  const p=game.pg;await p.waitForFunction(()=>__hp.net?.status().conn==='live',null,{timeout:60000});
  await p.evaluate(id=>{window.helmetQAPeer=id;},peer.welcome.netId);
  await p.evaluate(()=>{for(const d of document.querySelectorAll('dialog[open]'))d.close();document.getElementById('rotateDismiss')?.click();[...document.querySelectorAll('#resident-coach button')].find(b=>/Làm sau|Later/.test(b.textContent))?.click();});
  await game.cleanUI();
  await p.keyboard.down('d');await p.waitForTimeout(1200);await p.keyboard.up('d');
  await p.waitForFunction(()=>__hp.net.avatars()?.stats().bikes>0||__hp.net.avatars()?.stats().bikesFar>0,null,{timeout:15000});
  const result=await p.evaluate(()=>({net:__hp.net.status(),remote:__hp.net.avatars().stats(),players:__hp.net.players(),geometry:__hp.scene.getObjectByName('mp_bike')?.geometry.attributes.aKit.count}));
  report.checks.push({mobile,tier:game.tier,gpu:game.gpu,...result});save();
  // Focus the actual received remote entity, retaining its original instanced kit.
  await p.evaluate(()=>{const h=__hp,peer=h.net.players().find(p=>p.netId===helmetQAPeer);if(!peer)throw Error('No remote entity');const at=h.net.avatars().poseOf(peer.netId);if(!at)throw Error('No remote pose');h.camera.position.set(at.x+1.6,at.y+1.8,at.z+2);h.camera.lookAt(at.x,at.y+1.25,at.z);h.cine.free();});
  for(const theme of ['day','night']){await p.evaluate(t=>{__hp.setTime(t==='day'?.5:22/24);hp3dTheme.setMode(t);[...document.querySelectorAll('#resident-coach button')].find(b=>/Làm sau|Later/.test(b.textContent))?.click();},theme);await p.waitForTimeout(300);await p.screenshot({path:`${out}/${mobile?'touch':'pc'}-remote-motorbike-${theme}.png`,scale:'css'});}
  await p.evaluate(()=>__hp.cine.stop());await p.keyboard.press('e');
  await p.waitForFunction(()=>!!__hp.pState.ride,null,{timeout:12000});await p.waitForFunction(()=>__hp.player.helmetStatus().on);
  report.checks.push({mobile,passenger:true,helmet:await p.evaluate(()=>__hp.player.helmetStatus())});save();
  await p.evaluate(()=>{const h=__hp,T=h.THREE,head=h.player.group.getObjectByName('N1_'+h.player.gender).getObjectByName('Head'),at=head.getWorldPosition(new T.Vector3());at.y+=.1;h.camera.position.copy(at).add(new T.Vector3(.8,.2,1.1));h.camera.lookAt(at);h.cine.free();});
  for(const theme of ['day','night']){await p.evaluate(t=>{__hp.setTime(t==='day'?.5:22/24);hp3dTheme.setMode(t);},theme);await p.waitForTimeout(200);await p.screenshot({path:`${out}/${mobile?'touch':'pc'}-passenger-real-${theme}.png`,scale:'css'});}
  await p.evaluate(()=>__hp.cine.stop());await p.keyboard.press('e');await p.waitForFunction(()=>!__hp.pState.ride);assert.equal(await p.evaluate(()=>__hp.player.helmetStatus().on),false);
  mode=MODE.WALK;await p.waitForTimeout(500);assert.equal(await p.evaluate(()=>__hp.net.avatars().stats().bikes+__hp.net.avatars().stats().bikesFar),0);report.checks.push({mobile,remoteDismount:true});
  await p.keyboard.down('d');await p.waitForTimeout(1200);await p.keyboard.up('d');
  vehicleRef=await p.evaluate(()=>__hp.vehicles.find(v=>v.type==='bike'&&v.ref)?.ref||0);assert.ok(vehicleRef,'existing shared bicycle ref');mode=MODE.CYCLO|64;
  await p.waitForFunction(()=>__hp.net.players().find(p=>p.netId===helmetQAPeer)?.state===69&&__hp.net.avatars().stats().n1>0,null,{timeout:15000});
  await p.evaluate(()=>{const h=__hp,T=h.THREE,pose=h.net.avatars().poseOf(helmetQAPeer);let helmet;h.scene.traverse(o=>{if(!o.name.startsWith('N1_')||o.parent===h.player.group||!o.visible)return;const candidate=o.getObjectByName('traffic-helmet'),at=candidate?.getWorldPosition(new T.Vector3());if(candidate?.parent.visible&&Math.hypot(at.x-pose.x,at.z-pose.z)<1)helmet=candidate;});if(!helmet)throw Error('Remote cyclist helmet absent');const at=helmet.getWorldPosition(new T.Vector3());h.camera.position.copy(at).add(new T.Vector3(.8,.1,1));h.camera.lookAt(at);h.cine.free();});
  for(const theme of ['day','night']){await p.evaluate(t=>{__hp.setTime(t==='day'?.5:22/24);hp3dTheme.setMode(t);},theme);await p.waitForTimeout(200);await p.screenshot({path:`${out}/${mobile?'touch':'pc'}-remote-bicycle-${theme}.png`,scale:'css'});}
  report.checks.push({mobile,remoteCyclist:true,vehicleRef,acceptedState:69});await p.evaluate(()=>__hp.cine.stop());vehicleRef=0;
  assert.deepEqual(game.errors,[]);assert.deepEqual(game.failedResponses,[]);
  await p.keyboard.down('d');await p.waitForTimeout(1000);await p.keyboard.up('d');
  mode=MODE.WALK;await p.waitForTimeout(500);mode=MODE.MOTO;await p.waitForTimeout(500);await game.close();game=null;
 }
 report.errors=[];report.status='passed';
}catch(error){report.failure=error.stack;report.errors=game?.errors;report.failedResponses=game?.failedResponses;await game?.pg.screenshot({path:out+'/failure.png'}).catch(()=>{});throw error;}
finally{clearInterval(timer);save();await game?.close();await peer?.c.close();await backend?.app.stop();await new Promise(r=>server.close(r));}
