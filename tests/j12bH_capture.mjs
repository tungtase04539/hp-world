// Natural-wind action matrix. Explicit browser driver; images/logs only in evidence.
import fs from 'node:fs';import {browserFixture,bootGame,settleTeleport} from './helpers/j12bH_browser.mjs';
const view=process.argv[2]||'probe',tier=Number(process.argv[3]||1),dir='/work/evidence/j12bH/captures';fs.mkdirSync(dir,{recursive:true});
const sizes={probe:[640,360,false,1],phone:[390,844,true,3],landscape:[844,390,true,3],pc:[1280,720,false,1]};const [width,height,touch,dpr]=sizes[view];
const f=await browserFixture({width,height,touch,dpr}),shots=[],attempts=[];
const save=()=>fs.writeFileSync(dir+'/'+view+'-tier'+tier+'.json',JSON.stringify({view,width,height,dpr,tier,shots,attempts,errors:f.errors},null,2));
async function paint(){await f.page.evaluate(()=>new Promise(resolve=>{__hp.kite?.freeze(true);let n=0;const off=__hp.hooks.on('rendered',()=>{if(++n===3){__j12.paused=true;off();resolve();}});__j12.resume();}));}
async function step(seconds,steer=0,line=0){await f.page.evaluate(([seconds,steer,line])=>__j12.step(seconds,steer,line),[seconds,steer,line]);}
async function capture(spot,hour,action){
 await paint();
 if(await f.page.locator('#rotateHint:not(.hidden)').count())throw Error('Portrait gate still open');
 const data=await f.page.evaluate(()=>{
  const h=__hp,k=h.kite,g=__j12.game,T=h.THREE,s=k.session.state;
  const project=v=>{const p=v.clone().project(h.camera);return {x:(p.x+1)*innerWidth/2,y:(1-p.y)*innerHeight/2,z:p.z};};
  const rect=e=>{const r=e.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height};};
  const a=Array.from(k.string.points),handL=g.player.palmWorld('L',new T.Vector3()),handR=g.player.palmWorld('R',new T.Vector3());
  const head=g.player.group.getObjectByName('Head')||g.player.head;
  const mesh=k.group.getObjectByName('kite_sail_tail_lantern'),uniforms=h.renderer.properties.get(mesh.material).uniforms,scale=uniforms?.uKitePaperScale?.value||1;
  const lantern=project(mesh.localToWorld(new T.Vector3(0,-.23*scale,.04*scale)));
  return {clock:__j12.clock,wind:{...k.session.wind},state:{...s},kite:project(new T.Vector3(s.x,s.y,s.z)),lantern,spool:{...project(k.spool.mesh.position),shader:k.spool.mesh.material.customProgramCacheKey()},feet:project(g.pState.pos),left:project(handL),right:project(handR),head:project(head.getWorldPosition(new T.Vector3())),hold:JSON.parse(JSON.stringify(k.session.hold)),fov:h.camera.fov,cam:{...g.cam},position:g.pState.pos.toArray(),avatar:g.player.n1Status?.(),strip:document.querySelector('.kite-strip')?rect(document.querySelector('.kite-strip')):null,lineStart:a.slice(0,9),assetFetch:h.assetFetchLog()};
 });
 const name=view+'-tier'+tier+'-'+spot+'-'+hour+'-'+action;
 await f.page.screenshot({path:dir+'/'+name+'.jpg',type:'jpeg',quality:86});shots.push({file:name+'.jpg',spot,hour,action,...data});save();
 console.log(JSON.stringify({file:name,mode:data.state.mode,wind:data.wind.ms,kite:data.kite,left:data.left,avatar:data.avatar?.error}));
 if(action==='flying'&&hour===10&&(view==='phone'||view==='pc')){
  const x=Math.max(0,Math.min(data.left.x,data.right.x,data.head.x)-65),y=Math.max(0,Math.min(data.left.y,data.right.y,data.head.y)-35),w=Math.min(180,width-x),h=Math.min(190,height-y);
  await f.page.screenshot({path:dir+'/'+name+'-hands.png',clip:{x,y,width:w,height:h}});
 }
 if(action==='flying'&&hour===21){
  const x=Math.max(0,data.lantern.x-24),y=Math.max(0,data.lantern.y-24);
  await f.page.screenshot({path:dir+'/'+name+'-lantern.png',clip:{x,y,width:48,height:48}});
 }
}
try{
 await bootGame(f,{tier});save();
 const spots=await f.page.evaluate(async()=>{const {KITE_SPOTS}=await import('/js/shared/kite_spots.js');return [KITE_SPOTS.find(s=>s.id==='square'),KITE_SPOTS.find(s=>s.area==='Vườn hoa Nguyễn Du')];});
 for(const spot of (view==='probe'?spots.slice(0,1):spots))for(const hour of (view==='probe'?[10]:[10,21])){
  await f.page.evaluate(({spot,hour})=>{if(__hp.kite){__hp.kite.endFlight('teleport');__j12.clock+=10000;}__hp.teleport(spot.x,spot.z,0,.34,13);__j12.game.cam.lastDrag=-Infinity;__j12.game.pState.yaw=0;__hp.player.group.position.copy(__hp.pState.pos);__hp.player.group.rotation.set(0,0,0);__hp.dayNight.t=hour/24;window.hp3dTheme?.setGameClock(hour,__hp.tier);},{spot,hour});
  await settleTeleport(f);
  let launched=false;
  for(let attempt=0;attempt<6&&!launched;attempt++){
   const ok=await f.page.evaluate(async spot=>{const k=__hp.kite;if(k)return k.start(spot,'life2_kite_phuong');const hit=__hp.hooks.interactions(__hp.pState.pos,__j12.game).find(x=>x.kind==='kite');return hit?.run();},spot);
   if(!ok)throw Error('Could not start kite '+spot.id);
   await f.page.evaluate(()=>__hp.kite.freeze(true));await step(.3);if(attempt===0)await capture(spot.id,hour,'launch');
   await step(8.4,0,1);await step(1);
   const state=await f.page.evaluate(()=>({active:__hp.kite.active(),mode:__hp.kite.session.state.mode,clock:__j12.clock}));attempts.push({spot:spot.id,hour,attempt,...state});save();
   launched=state.active;if(!launched)await step(6);
  }
  if(!launched)throw Error('Natural launch never stabilized');
  await capture(spot.id,hour,'flying');await step(.6,0,-1);await capture(spot.id,hour,'reeling');await step(.5,-1,0);await capture(spot.id,hour,'left');await step(1,1,0);await capture(spot.id,hour,'right');
 }
 if(process.env.J12BH_FISH==='1'){const {fishingCycle}=await import('./helpers/j12bH_fishing.mjs');await fishingCycle(f,dir);}
 save();
} catch(error){save();fs.writeFileSync(dir+'/'+view+'-tier'+tier+'-fatal.log',String(error.stack));throw error;}
finally{await f.close();}
