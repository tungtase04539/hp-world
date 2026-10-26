import fs from 'node:fs';
import path from 'node:path';
// Called by tools/tour.mjs --exp, under openGame's GPU lease.
export async function tourExpansion(g,out){
 const result={tier:g.tier,gpu:g.gpu,stops:[],errors:g.errors};
 try{
  if(!g.hpReadyMs)throw Error('Game not ready');
  result.landmarks=await g.pg.evaluate(()=>{
   const hp=window.__hp,meshes=[];hp.scene.traverse(o=>{if(o.userData.detailLandmark)meshes.push(o.name);});
   return {built:hp.world.lmProc.built,meshes};
  });
  if(!result.landmarks.meshes.some(n=>n.startsWith('lmp_expmall')))throw Error('Expansion mall shell was removed by core trim');
  await g.cleanUI();
  const stops=[
   {name:'nvl',x:-510.88,z:2571.46,yaw:-.6,pitch:.28,dist:70},
   {name:'mall',x:-70,z:2665,yaw:Math.PI,pitch:.1,dist:.1},
   {name:'mall_entrance',x:-135,z:2703,yaw:Math.PI,pitch:.06,dist:.1},
   {name:'lhp',x:2314.29,z:764.50,yaw:.7,pitch:.3,dist:75},
   {name:'towers',x:2800,z:1470,yaw:0,pitch:.5,dist:160},
  ];
  for(const s of stops){
   // Prefetch through the same runtime update, before teleport: ordinary movement
   // correctly refuses entry into an unloaded cell. Teleport alone is not a journey.
   await g.pg.evaluate(async s=>{
    const hp=window.__hp,tiles=hp.world.detailTiles;hp.setTime(.4);
    const update=tiles.update;
    tiles.update=(_,dt)=>update({...s,heading:s.yaw},dt);
    try{tiles.update(s,1);for(let i=0;i<300;i++){
      if(tiles.canEnter(s.x,s.z,3)&&!tiles.engine?.pending&&!tiles.engine?.queue.length)break;
      await new Promise(r=>setTimeout(r,100));
    }}finally{tiles.update=update;}
    if(!tiles.canEnter(s.x,s.z,3))throw Error('Tile unavailable: '+s.name+' '+tiles.error);
    hp.aerialOff();hp.camOcclusion(false);hp.teleport(s.x,s.z,s.yaw,s.pitch,s.dist);
    hp.player.group.visible=false;
   },s);
   await g.pg.waitForTimeout(5000);
   const sample=await g.pg.evaluate(async()=>{
    const hp=window.__hp,t=hp.world.detailTiles,frames=[],renderFrames=[];
    // Disable per-pass resets only during this sample, so composer passes
    // contribute to one complete RAF interval. Restore even on cancellation.
    const info=hp.renderer.info,autoReset=info.autoReset;
    info.autoReset=false;info.reset();
    let last=performance.now();
    try{for(let i=0;i<90;i++){
     await new Promise(requestAnimationFrame);const now=performance.now();frames.push(now-last);last=now;
     renderFrames.push({calls:info.render.calls,triangles:info.render.triangles});info.reset();
    }}finally{info.autoReset=autoReset;info.reset();}
    frames.sort((a,b)=>a-b);
    return {pose:{x:hp.pState.pos.x,z:hp.pState.pos.z},resident:[...t.engine.resident.keys()],
     tiles:{...t.engine.stats},traffic:hp.traffic.stats(),check:hp.traffic.check(),
     expansionActors:hp.traffic.agents.filter(a=>Math.hypot(a.x,a.z)>1600).length,
     frameMs:{p50:frames[45],p95:frames[85]},
     renderFrames,
     heap:performance.memory?{used:performance.memory.usedJSHeapSize,total:performance.memory.totalJSHeapSize,limit:performance.memory.jsHeapSizeLimit}:null,
     render:renderFrames.at(-1),memory:{...hp.renderer.info.memory},error:t.error};
   });
   result.stops.push({name:s.name,...sample});
   if(sample.tiles.errors||sample.error)throw Error('Tile errors: '+JSON.stringify(sample));
   const c=sample.check;
   if(c.wrongWay||c.outside||c.wrongSide>.01*Math.max(1,c.vehicles)||c.offRoad>.01*Math.max(1,c.vehicles)||c.overlap>.01*Math.max(1,c.vehicles)||c.walkInBuilding>.01*Math.max(1,c.walkers)||c.walkOnRoad>.03*Math.max(1,c.walkers))throw Error('Traffic invariants: '+JSON.stringify(c));
   if(!sample.expansionActors)throw Error('No actors in expansion at '+s.name);
   if(Math.hypot(sample.pose.x-s.x,sample.pose.z-s.z)>25)throw Error('Player clamped away from '+s.name);
   await g.pg.screenshot({path:path.join(out,`tour-exp-${s.name}.png`)});
  }
  // Verify the actual solo interior and return to the same exterior place.
  result.mall=await g.pg.evaluate(async()=>{
   const hp=window.__hp,p=hp.interior.places.find(p=>p.id==='exp-mall');
   if(!p)throw Error('Missing expansion mall place');
   const t=hp.world.detailTiles,update=t.update;t.update=(_,dt)=>update({x:p.x,z:p.z},dt);
   try{t.update(p,1);for(let i=0;i<300&&!t.canEnter(p.x,p.z,3);i++)await new Promise(r=>setTimeout(r,100));}
   finally{t.update=update;}
   hp.teleport(p.x,p.z,p.yaw,0,.1);await new Promise(r=>setTimeout(r,500));
   await hp.interior.enter(p);if(!hp.interior.active)throw Error('Mall did not enter');
   return {id:hp.interior.snapshot.place.id,kind:hp.interior.snapshot.place.kind,stats:hp.interior.stats};
  });
  await g.pg.waitForTimeout(500);await g.pg.screenshot({path:path.join(out,'tour-exp-interior.png')});
  await g.pg.evaluate(()=>window.__hp.interior.leave());
  result.returned=await g.pg.evaluate(()=>({active:window.__hp.interior.active,x:window.__hp.pState.pos.x,z:window.__hp.pState.pos.z}));
  if(result.returned.active)throw Error('Interior did not leave');
  result.disposed=await g.pg.evaluate(()=>{const t=window.__hp.world.detailTiles;t.dispose();return {...t.engine.stats,registries:Object.fromEntries(Object.entries(t.registry.stores).map(([k,v])=>[k,v.size]))};});
  if(g.errors.length)throw Error(g.errors.join('\n'));
 }catch(e){result.failure=e.stack;throw e;}
 finally{fs.writeFileSync(path.join(out,'exp-browser.json'),JSON.stringify(result,null,2));}
 console.log(JSON.stringify(result,null,2));
}
