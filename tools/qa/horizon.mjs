// D13b acceptance capture. openGame owns the hardware GPU lock and closes Chrome.
import fs from 'node:fs';
import os from 'node:os';
import {createHash} from 'node:crypto';
import {openGame} from './launch.mjs';
const phase=process.argv[2]||'after',quality=process.argv[3]||'lite';
const before=phase.startsWith('before'),oblique=process.env.HORIZON_VIEWS==='oblique';
const quick=process.env.HORIZON_VIEWS==='quick';
const nightOnly=process.env.HORIZON_VIEWS==='night';
const software=process.env.HORIZON_SOFTWARE==='1';
const out=new URL(`../../../horizon-results/${software?'software':process.env.HPW_GPU||'igpu'}-${quality}-${phase}/`,import.meta.url);fs.mkdirSync(out,{recursive:true});
const result={phase,quality,rows:[],zoom:[],errors:[],at:new Date().toISOString(),noise:'Shared machine, other agents active. C2 must repeat on idle host.'};
result.sourceHashes=Object.fromEntries(['js/main.js','js/world.js','js/assets.js','js/horizon.js','js/horizon_city.js','js/horizon_policy.js','js/horizon_worker.js','js/horizon_silhouette.js','js/daynight.js','content/horizon/manifest.json'].map(p=>[p,createHash('sha256').update(fs.readFileSync(new URL(`../../${p}`,import.meta.url))).digest('hex')]));
const g=await openGame({port:+(process.env.HORIZON_PORT||9793),quality,seed:314159,software,extra:`&qaTier=${quality==='lite'?1:3}&weather=clear&time=13.2&timefreeze=1&traffic=off&d13cells=0&hlod=${before?0:1}`});
try {
  Object.assign(result,{tier:g.tier,gpu:g.gpu,hardware:!software,bootMs:g.hpReadyMs,cpu:os.loadavg()});
  if(!g.hpReadyMs)throw Error('Game boot failed');if(!software&&/SwiftShader|llvmpipe|Software/i.test(g.gpu))throw Error('Real hardware GPU required');
  if(!before){
    await g.pg.waitForFunction(()=>window.__hp.horizonCity.ready||window.__hp.horizonCity.stats().state==='error',{},{timeout:180000});
    const status=await g.pg.evaluate(()=>window.__hp.horizonCity.stats());if(status.errors.length)throw Error(status.errors.join('; '));
  }
  await g.cleanUI();
  let views=[...Array.from({length:8},(_,i)=>({id:`far_${i}`,x:[0,0,-600,1300][i%4],z:[0,-1200,300,-700][i%4],yaw:i*Math.PI/4,pitch:.65,dist:4200})),
    ...[150,300,600].map(h=>({id:`height_${h}`,x:0,z:0,yaw:1.3,pitch:1.25,dist:h/Math.sin(1.25)})),
    ...[0,1].map(i=>({id:`night_${i}`,x:0,z:0,yaw:.8+i*1.7,pitch:.8,dist:640,night:true}))];
  if(oblique)views=[150,300,600].map(h=>({id:`oblique_${h}`,x:0,z:0,yaw:1.3,pitch:.35,dist:h/Math.sin(.35)}));
  if(nightOnly)views=[0,1].map(i=>({id:`night_horizon_${i}`,x:0,z:0,yaw:.8+i*1.7,pitch:.35,dist:640,night:true}));
  if(quick)views=views.filter(v=>['far_0','far_7','height_600','night_0'].includes(v.id));
  if(software)views=views.filter(v=>v.id==='far_0');
  for(const v of views){
    await g.pg.evaluate(v=>{const h=window.__hp;h.aerialOff();h.setTime(v.night?.9:.55);h.camOcclusion(false);h.teleport(v.x,v.z,v.yaw,v.pitch,v.dist);h.player.group.visible=false;},v);
    await g.pg.waitForTimeout(2000);
    if(!before)await g.pg.waitForFunction(()=>window.__hp.horizonCity.stats().pending===0,{},{timeout:120000});
    const row=await g.pg.evaluate(async()=>{
      const h=window.__hp,r=h.renderer,c=h.camera,frames=[];let last=performance.now();
      for(let i=0;i<40;i++){await new Promise(requestAnimationFrame);const now=performance.now();frames.push(now-last);last=now;}
      const old=r.shadowMap.enabled;r.shadowMap.enabled=false;r.render(h.scene,c);const calls=r.info.render.calls,triangles=r.info.render.triangles;r.shadowMap.enabled=old;
      frames.sort((a,b)=>a-b);
      return {calls,triangles,frameMs:{p50:frames[20],p95:frames[38]},memory:{...r.info.memory,heap:performance.memory?.usedJSHeapSize},horizon:h.horizonCity.stats(),weather:{...h.weather.rendered},hours:h.dayNight.hours,camera:{position:c.position.toArray(),near:c.near,far:c.far}};
    });
    result.rows.push({view:v,...row});await g.pg.screenshot({path:new URL(`${v.id}.png`,out).pathname.replace(/^\/([A-Za-z]:)/,'$1')});console.log(phase,quality,v.id,row.calls,row.triangles);
    if(row.horizon.errors.length)throw Error(`HLOD errors: ${row.horizon.errors.join('; ')}`);
    fs.writeFileSync(new URL('measurements.json',out),JSON.stringify(result,null,2));
  }
  for(let i=0;i<(oblique||quick||nightOnly?0:3);i++){
    await g.pg.evaluate(yaw=>{const h=window.__hp;h.setTime(.55);h.teleport(0,0,yaw,1.25,3);},i*Math.PI*2/3);
    const trace=[];
    for(let k=0;k<100;k++){
      await g.pg.mouse.wheel(0,120);await g.pg.waitForTimeout(45);
      trace.push(await g.pg.evaluate(()=>({distance:window.__hp.camDist(),y:window.__hp.camera.position.y,hlod:window.__hp.horizonCity.stats().resident})));
      if([0,25,50,75,99].includes(k))await g.pg.screenshot({path:new URL(`zoom_${i}_${k}.png`,out).pathname.replace(/^\/([A-Za-z]:)/,'$1')});
    }
    await g.pg.waitForTimeout(2000);
    trace.push(await g.pg.evaluate(()=>({distance:window.__hp.camDist(),y:window.__hp.camera.position.y,hlod:window.__hp.horizonCity.stats().resident})));
    await g.pg.screenshot({path:new URL(`zoom_${i}_max.png`,out).pathname.replace(/^\/([A-Za-z]:)/,'$1')});
    result.zoom.push({yaw:i*Math.PI*2/3,trace});
  }
}catch(e){result.errors.push(e.stack);result.horizon=await g.pg.evaluate(()=>window.__hp?.horizonCity?.stats()).catch(()=>null);throw e;}
finally{result.errors.push(...g.errors);fs.writeFileSync(new URL('measurements.json',out),JSON.stringify(result,null,2));await g.close();}
