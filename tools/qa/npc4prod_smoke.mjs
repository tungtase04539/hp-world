import fs from 'node:fs';
import path from 'node:path';
import { openGame } from './launch.mjs';

const out = process.env.HPW_NPC4_OUT || 'C:/Users/Admin/hp-world-work/phaseD/npc4prod/review';
const port = Number(process.env.HPW_NPC4_PORT || 10560);
fs.mkdirSync(out, { recursive: true });
const g = await openGame({ port, quality: 'full', qa: false, publicEntry: true, captureNetwork: true, extra: '&assetsrc=pages',
  viewport: { width: 1280, height: 720 }, seed: 26010 });
const rows = [];
try {
  if (!g.hpReadyMs) throw new Error('Boot failed: ' + g.errors.join('; '));
  await g.cleanUI();
  await g.pg.waitForTimeout(5000);
  const spots = [['opera', -10.7, 75.6, 1.82], ['tambac', -909.6, 339.3, -1.37], ['market', -1179.8, 150.6, -.81]];
  for (const [timeName, t] of [['day', .55], ['night', .9]]) {
    for (const [name, x, z, yaw] of spots) {
      const target = await g.pg.evaluate(async ({x,z,t}) => {
        const {authoredShift,shiftOpen}=await import('./js/npc4_policy.js'),hour=t*24;
        const residents=__hp.npc4.actors.filter(a=>!a.namedRef&&Math.hypot(a.home.x-x,a.home.z-z)<105
          &&(a.authored?authoredShift(a.authoredKind,hour,a.timeSeed):shiftOpen(a.role.schedule,hour,a.role.featureGate,{})));
        const best=residents.sort((a,b)=>residents.filter(v=>Math.hypot(v.home.x-b.home.x,v.home.z-b.home.z)<28).length
          -residents.filter(v=>Math.hypot(v.home.x-a.home.x,v.home.z-a.home.z)<28).length)[0];
        return best?{x:best.home.x,z:best.home.z}: {x,z};
      },{x,z,t});
      for (const [distanceName, distance] of [['near', 4], ['mid', 25], ['far', 85]]) {
        await g.pg.evaluate(({x,z,yaw,t,distance}) => {
          const h=window.__hp; h.setTime(t); h.weather.force('clear',true); h.camOcclusion(false); h.teleport(x,z,yaw,.05,distance);
        }, {...target,yaw,t,distance});
        await g.pg.waitForTimeout(distanceName === 'near' ? 3500 : 1250);
        const state = await g.pg.evaluate(() => ({ tier: __hp.tier, gpu: __hp.gpu, npc: __hp.npc4?.stats(), traffic: __hp.traffic.stats(),
          heapMB: performance.memory ? Math.round(performance.memory.usedJSHeapSize/1e6) : null }));
        const file = `${timeName}_${name}_${distanceName}.png`;
        await g.pg.screenshot({ path: path.join(out,file) });
        rows.push({file, target, ...state});
      }
    }
  }
  // Two close views expose face, feet and handlebar contact for visual review.
  await g.pg.evaluate(() => {
    const h=window.__hp,a=h.npc4?.actors.find(a=>a.id==='coba');
    if(a){h.setTime(.55);h.teleport(a.x,a.z+1,0,.04,2);h.player.group.visible=false;
      a.namedRef?.sprite?.layers.set(31);a.namedRef?.board?.layers.set(31);}
  });
  await g.pg.waitForTimeout(6000);
  await g.pg.screenshot({path:path.join(out,'story_coba_close.png')});
  rows.push({file:'story_coba_close.png',...await g.pg.evaluate(()=>({tier:__hp.tier,gpu:__hp.gpu,npc:__hp.npc4?.stats()}))});
  const rider=await g.pg.evaluate(()=>{
    const h=window.__hp,agents=h.traffic.agents;
    const bikes=agents.filter(a=>a.type==='bike'&&a.npc4Skinned&&Number.isFinite(a.y)&&Math.hypot(a.x-h.pState.pos.x,a.z-h.pState.pos.z)<100);
    const choices=bikes.flatMap(a=>[-1,1].map(side=>{
      const x=a.x+side*Math.cos(a.h)*2.6,z=a.z-side*Math.sin(a.h)*2.6;
      const clearance=Math.min(12,...agents.filter(v=>v!==a&&v.type!=='walk').map(v=>Math.hypot(v.x-x,v.z-z)));
      return {a,x,z,clearance};
    })).sort((u,v)=>v.clearance-u.clearance);
    const choice=choices[0],a=choice?.a;if(!a)return null;
    const c=h.camera.clone();c.position.set(choice.x,a.y+2.15,choice.z);c.lookAt(a.x,a.y+1.05,a.z);c.updateMatrixWorld(true);h._aerialCam=c;
    return {id:a.audioId,x:a.x,z:a.z};
  });
  if(rider){await g.pg.waitForTimeout(2500);await g.pg.screenshot({path:path.join(out,'rider_close.png')});
    rows.push({file:'rider_close.png',rider,...await g.pg.evaluate(()=>({tier:__hp.tier,gpu:__hp.gpu,npc:__hp.npc4?.stats()}))});
    await g.pg.evaluate(()=>{window.__hp._aerialCam=null;});}
  const roomImage=await g.pg.evaluate(async()=>{
    const [{createRoomScene},{interiorPlaces}]=await Promise.all([import('./js/interior/scene.js'),import('./js/shared/interior.js')]);
    const room=createRoomScene(interiorPlaces().find(p=>p.kind==='mall'),__hp.tier);
    await new Promise(resolve=>setTimeout(resolve,5000));
    room.render(__hp.renderer);const wide=__hp.renderer.domElement.toDataURL('image/png');
    room.camera.position.set(5,2.5,6.5);room.camera.lookAt(5,1,2);room.camera.updateMatrixWorld(true);
    __hp.renderer.render(room.scene,room.camera);const close=__hp.renderer.domElement.toDataURL('image/png');
    room.dispose();return {wide,close};
  });
  fs.writeFileSync(path.join(out,'interior_seller.png'),Buffer.from(roomImage.wide.split(',')[1],'base64'));
  fs.writeFileSync(path.join(out,'interior_seller_close.png'),Buffer.from(roomImage.close.split(',')[1],'base64'));
  rows.push({file:'interior_seller.png',tier:g.tier,gpu:g.gpu});
  rows.push({file:'interior_seller_close.png',tier:g.tier,gpu:g.gpu});
  fs.writeFileSync(path.join(out,'smoke.json'), JSON.stringify({rows,errors:g.errors,networkFailures:g.networkFailures},null,2));
  console.log(JSON.stringify({tier:g.tier,gpu:g.gpu,shots:rows.length,npc:rows.at(0)?.npc,errors:g.errors,networkFailures:g.networkFailures},null,2));
  if (g.errors.length || !rows.at(0)?.npc?.enabled) process.exitCode=1;
} finally { await g.close(); }
