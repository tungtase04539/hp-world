// Explicit functional probe: real orbit, N1 lite pose, natural wind and tree corridor.
// Manual 1/60 s clock; no GPU timing or performance claims.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {browserFixture,bootGame,settleTeleport} from './helpers/j12bH_browser.mjs';
const dest=process.env.J12BI_OUT||'/work/evidence/j12bI';fs.mkdirSync(dest,{recursive:true});
const f=await browserFixture({width:390,height:844,touch:true,dpr:1}),runs=[];
const save=()=>fs.writeFileSync(dest+'/camera-browser.json',JSON.stringify({runs,errors:f.errors},null,2));
try{
  await bootGame(f,{tier:1});
  for(const hour of [10,21])for(const seed of [1793481600000,1793481700000,1793481800000]){
    await f.page.evaluate(({seed,hour})=>{
      __j12.clock=seed;__hp.kite?.endFlight('teleport');__hp.teleport(-6,91,-1.5,.34,13);
      const g=__j12.game;g.cam.lastDrag=-Infinity;g.pState.yaw=0;g.player.group.position.copy(g.pState.pos);g.player.group.rotation.set(0,0,0);
      __hp.dayNight.t=hour/24;window.hp3dTheme?.setGameClock(hour,__hp.tier);
    },{seed,hour});
    await settleTeleport(f);
    const launched=await f.page.evaluate(async()=>{
      const {KITE_SPOTS}=await import('/js/shared/kite_spots.js'),spot=KITE_SPOTS.find(s=>s.id==='square');
      const ok=__hp.kite?await __hp.kite.start(spot,'life2_kite_phuong'):await __hp.hooks.interactions(__hp.pState.pos,__j12.game).find(h=>h.kind==='kite').run();
      __hp.kite.freeze(true);return ok;
    });assert.ok(launched,'natural launch');
    const data=await f.page.evaluate(()=>{
      const g=__j12.game,k=__hp.kite,T=__hp.THREE,previous=g.camera.quaternion.clone(),v=new T.Vector3(),rows=[];
      const project=(x,y,z)=>v.set(x,y,z).project(g.camera).toArray();
      g.camera.getWorldDirection(v);let yaw=Math.atan2(v.x,v.z),lastSign=0,signChanges=0,max=0,safe=0;
      for(let frame=0;frame<60;frame++){
        __j12.step(1/60,0,1);
        const degrees=previous.angleTo(g.camera.quaternion)*180/Math.PI;previous.copy(g.camera.quaternion);
        g.camera.getWorldDirection(v);const next=Math.atan2(v.x,v.z),angular=Math.atan2(Math.sin(next-yaw),Math.cos(next-yaw));yaw=next;
        const sign=Math.abs(angular)>1e-7?Math.sign(angular):0;if(sign&&lastSign&&sign!==lastSign)signChanges++;if(sign)lastSign=sign;
        const p=g.pState.pos,s=k.session.state,foot=project(p.x,p.y,p.z),head=project(p.x,p.y+1.8,p.z),kite=project(s.x,s.y,s.z);
        const avatar=[foot,head].every(a=>Math.abs(a[0])<=.840001&&a[1]>=-.340001&&a[1]<=.940001&&a[2]>=-1&&a[2]<=1);
        const inside=avatar&&Math.abs(kite[0])<=.840001&&kite[1]>=-.480001&&kite[1]<=.560001&&kite[2]>=-1&&kite[2]<=1;
        max=Math.max(max,degrees);safe+=inside?1:0;rows.push({frame,degrees,angular,inside,foot,head,kite,mode:s.mode,wind:{...k.session.wind},position:g.camera.position.toArray()});
      }
      __j12.render();return {max,safe,signChanges,rows,tier:__hp.tier,gpu:__hp.gpu,rig:g.player.n1Status(),assets:__hp.assetFetchLog()};
    });
    runs.push({hour,seed,...data});save();
    if(seed===1793481600000)await f.page.screenshot({path:dest+'/camera-phone-'+hour+'.png',timeout:120000});
    console.log(JSON.stringify({hour,seed,max:data.max,safe:data.safe,signChanges:data.signChanges}));
  }
  for(const r of runs){assert.equal(r.safe,60,JSON.stringify({hour:r.hour,seed:r.seed,bad:r.rows.filter(x=>!x.inside)}));assert.ok(r.max<=8+1e-6);assert.ok(r.signChanges<=1);}
  assert.equal(f.errors.page.length,0);assert.equal(runs.length,6);
}finally{save();await f.close();}
