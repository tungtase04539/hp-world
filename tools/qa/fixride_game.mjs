import fs from 'node:fs';
import {openGame} from './launch.mjs';
const out='C:/Users/Admin/hp-world-work/phaseD/fix-ride-ref/after';
const quality=process.env.HPW_RIDE_QUALITY||'full';
const g=await openGame({port:process.env.HPW_RIDE_PORT||10073,quality,software:process.env.HPW_RIDE_SOFTWARE==='1',viewport:{width:800,height:700}});
const results=[];
try{
 if(!g.hpReadyMs)throw Error('boot failed');
 await g.pg.waitForFunction(()=>!document.getElementById('hud')?.classList.contains('hidden')||!document.getElementById('startBtn')?.disabled);
 await g.pg.evaluate(()=>{document.querySelector('#appearanceChoice [data-gender="male"]')?.click();document.getElementById('startBtn')?.click();});
 await g.pg.waitForFunction(()=>!document.getElementById('hud')?.classList.contains('hidden'),{timeout:15000});
 await g.pg.waitForTimeout(1200);
 await g.pg.evaluate(async()=>{const ui=await import('./js/ui.js');for(let i=0;i<12&&ui.isAnyModalOpen();i++)if(!ui.closeTopModal())break;});
 await g.cleanUI();
 for(const gender of ['male','female']){
  await g.pg.evaluate(async gender=>{const h=window.__hp;h.player.setGender(gender);await h.player.ready;h.traffic.setEnabled(false);h.setTime(.55);
   const v=h.vehicles.find(v=>v.type==='motorbike');v.pos.set(0,h.gh(0,72),72);v.mesh.position.copy(v.pos);v.heading=0;v.vel=0;
   if(!h.pState.mounted)h.mount(v);
  },gender);
  for(const state of ['idle','moving','turn']){
   await g.pg.evaluate(state=>{window.__hp.pState.mounted.vel=state==='idle'?0:5;},state);
   if(state==='turn')await g.pg.keyboard.down('d');
   await g.pg.waitForTimeout(700);
   await g.pg.evaluate(async()=>{const ui=await import('./js/ui.js');for(let i=0;i<12&&ui.isAnyModalOpen();i++)if(!ui.closeTopModal())break;});
   await g.pg.waitForTimeout(200);
   // A first mount may compile the rider shader. Measure after the first
   // mounted simulation frame, rather than the pre-mount spawn transform.
   await g.pg.waitForFunction(()=>{
    const h=window.__hp,v=h.pState.mounted;
    return v&&Number.isFinite(v.steerAngle)&&h.player.group.position.distanceTo(v.pos)<3;
   },null,{timeout:60000});
   const measurement=await g.pg.evaluate(()=>{
    const h=window.__hp,T=h.THREE,v=h.pState.mounted,r=h.player.group.getObjectByName('N1_'+h.player.gender);h.scene.updateMatrixWorld(true);
    const errors=[];for(const [name,side]of [['LeftHand',1],['RightHand',-1]]){
     const b=r.getObjectByName(name),s=b.getWorldScale(new T.Vector3()),p=b.localToWorld(new T.Vector3(0,.065/s.y,.025/s.z));
     const grip=new T.Vector3(side*.30,1.06,-.003).applyAxisAngle(new T.Vector3(0,1,0),v.steerAngle||0);grip.z+=.4;v.mesh.localToWorld(grip);errors.push(p.distanceTo(grip)*100);
    }
    return {n1:h.player.n1Status(),palmCm:errors,velocity:v.vel,steer:v.steerAngle,lean:v.lean};
   });
   results.push({gender,state,...measurement});
   for(const view of ['top','side','front','rear']){
    const png=await g.pg.evaluate(view=>{const h=window.__hp,T=h.THREE,v=h.pState.mounted,p=v.pos;
     const offsets={top:[.1,5,.1],side:[4,1.3,0],front:[0,1.5,4],rear:[0,1.5,-4]};
     h.camera.position.copy(p).add(new T.Vector3(...offsets[view]).applyAxisAngle(new T.Vector3(0,1,0),v.heading));h.camera.lookAt(p.x,p.y+1,p.z);
     h.renderer.render(h.scene,h.camera);return h.renderer.domElement.toDataURL('image/png').split(',')[1];
    },view);fs.writeFileSync(`${out}/game_${quality}_${gender}_${state}_${view}.png`,Buffer.from(png,'base64'));
   }
   if(state==='turn')await g.pg.keyboard.up('d');
  }
 }
 fs.writeFileSync(`${out}/game_${quality}.json`,JSON.stringify({results,errors:g.errors,tier:g.tier,gpu:g.gpu},null,2));
 console.log(JSON.stringify({results,errors:g.errors}));
 if(g.errors.length||results.some(r=>r.palmCm.some(e=>e>3)))throw Error('mounted game grip regression');
}finally{await g.close();}
