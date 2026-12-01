// Real LIFE2 solo receipts + input + renderer after the kite matrix. Hooks observe;
// they never replace a command result or fake a catch.
import fs from 'node:fs';import {settleTeleport} from './j12bH_browser.mjs';
export async function fishingCycle(f,dir){
 const trace=[];const save=()=>fs.writeFileSync(dir+'/fishing-cycle.json',JSON.stringify({trace,errors:f.errors},null,2));
 await f.page.evaluate(async()=>{
  const {FishSession}=await import('/js/hobby/fish_state.js');const start=FishSession.prototype.start;
  FishSession.prototype.start=function(...args){__j12.fish=this;return start.apply(this,args);};
  __j12.fishCommands=[];for(const name of ['sendCast','sendReel']){const original=FishSession.prototype[name];FishSession.prototype[name]=async function(...args){const already=name==='sendCast'?this.castSent:this.reelSent;await original.apply(this,args);if(!already)__j12.fishCommands.push({name,cast:this.cast,caught:this.caught,fishId:this.fishId,clock:Date.now()});};}
  __j12.fishStep=async seconds=>{
   const original=performance.now.bind(performance);__j12.perf=Math.max(__j12.perf||0,original());Object.defineProperty(performance,'now',{value:()=>__j12.perf,configurable:true});
   try{for(let i=0;i<Math.ceil(seconds*60);i++){__j12.clock+=1000/60;__j12.perf+=1000/60;__hp.player.animate(1/60,0,__j12.clock/1000);__hp.player.tickN1?.(1/60);__hp.hooks.emit('frame',1/60,__j12.clock/1000,__j12.game);await Promise.resolve();}__hp.world.updateDynMatrices();}finally{Object.defineProperty(performance,'now',{value:original,configurable:true});}
  };
  const {FISHING_SPOTS}=await import('/js/shared/life2.js');__j12.fishSpot=FISHING_SPOTS.filter(s=>s.zone==='core').sort((a,b)=>Math.hypot(a.x+6,a.z-91)-Math.hypot(b.x+6,b.z-91))[0];
 });
 async function begin(){
  await f.page.evaluate(()=>{__hp.kite?.endFlight('teleport');__j12.clock+=10000;const s=__j12.fishSpot;__hp.teleport(s.x,s.z,s.yaw+Math.PI,.3,9);__j12.game.cam.lastDrag=-Infinity;const hit=__hp.hooks.interactions(__hp.pState.pos,__j12.game).find(h=>h.kind==='life2-fish');if(!hit)throw Error('No fishing interaction');hit.run();});
  await f.page.waitForFunction(()=>window.__j12.fish?.active&&document.getElementById('hobbyHud'),{},{timeout:30000,polling:200});
  await settleTeleport(f);
 }
 async function snapshot(stage){const r=await f.page.evaluate(stage=>({stage,phase:__j12.fish?.phase,active:__j12.fish?.active,cast:__j12.fish?.cast,caught:__j12.fish?.caught,kite:__hp.kite?.active(),fishHud:!!document.querySelector('#hobbyHud'),spool:__hp.kite?.spool.mesh.visible,commands:__j12.fishCommands.slice(),bag:JSON.parse(localStorage.getItem('hp3d.life2.solo.v1')).items,rig:__hp.player.n1Status?.()}),stage);trace.push(r);save();return r;}
 await begin();await snapshot('first-fishing-ready');
 for(let attempt=0;attempt<4;attempt++){
  await f.page.keyboard.press('Space');await f.page.evaluate(()=>__j12.fishStep(1.5));await snapshot('cast-'+attempt);
  await f.page.evaluate(()=>{__j12.clock=__j12.fish.biteAt+40;__j12.fish.step(0,__j12.clock);});
  await f.page.keyboard.down('Space');await f.page.evaluate(()=>__j12.fishStep(.3));
  if(await f.page.evaluate(()=>__j12.fish.runLock)){await f.page.keyboard.up('Space');await f.page.evaluate(()=>__j12.fishStep(.2));await f.page.keyboard.down('Space');}
  await f.page.evaluate(()=>__j12.fishStep(.8));await f.page.keyboard.up('Space');const result=await snapshot('result-'+attempt);
  if(result.caught)break;await f.page.evaluate(()=>__j12.fishStep(1.3));
 }
 const caught=await snapshot('catch-finished');if(!caught.caught)throw Error('No actual catch in four legal attempts');
 await f.page.evaluate(()=>new Promise(resolve=>{const off=__hp.hooks.on('rendered',()=>{__j12.paused=true;off();resolve();});__j12.resume();}));
 await f.page.screenshot({path:dir+'/fishing-caught.jpg',type:'jpeg',quality:86});
 await f.page.keyboard.press('Escape');await snapshot('stowed-before-kite');
 await f.page.evaluate(async()=>{const {KITE_SPOTS}=await import('/js/shared/kite_spots.js'),s=KITE_SPOTS.find(s=>s.id==='square');__hp.teleport(s.x,s.z,0,.34,13);__j12.game.cam.lastDrag=-Infinity;__j12.clock+=10000;await __hp.kite.start(s,'life2_kite_phuong');__j12.step(2);});
 const kite=await snapshot('kite-after-fishing');if(kite.fishHud||kite.active||!kite.kite)throw Error('Fishing hold did not release before kite');
 await begin();await f.page.evaluate(()=>__j12.fishStep(.1));const fish=await snapshot('fishing-after-kite');
 if(fish.kite||fish.spool||!fish.active)throw Error('Kite did not release before fishing');
 await f.page.keyboard.press('Space');await f.page.evaluate(()=>__j12.fishStep(1.5));const cast=await snapshot('cast-after-kite');if(!cast.cast)throw Error('Second fishing cast failed');
 await f.page.keyboard.press('Escape');await f.page.evaluate(()=>__j12.fishStep(.5));await snapshot('all-stowed');
}
