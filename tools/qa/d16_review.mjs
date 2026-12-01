import fs from 'node:fs';
import path from 'node:path';
import { openGame } from './launch.mjs';
const out='C:/Users/Admin/hp-world-work/phaseD/traffic_review';
const port=+(process.env.D16_PORT||9910);
const g=await openGame({port,quality:'lite',seed:1616,extra:'&time=12&timefreeze=1'});
try {
  if(!g.hpReadyMs)throw Error('World not ready');
  await g.cleanUI();
  const sites=await g.pg.evaluate(()=>{
    const hp=window.__hp, result=[];
    const js=[...new Set([...hp.traffic.junctionControl.controls.values()].filter(c=>c.j.signal).map(c=>c.j))].sort((a,b)=>Math.hypot(a.x,a.z)-Math.hypot(b.x,b.z));
    for(const j of js){if(result.some(p=>Math.hypot(p.x-j.x,p.z-j.z)<100))continue;result.push({name:`signal-${result.length+1}`,x:j.x,z:j.z});if(result.length===3)break;}
    for(const [name,predicate] of [['roundabout',e=>e.traffic?.roundabout],['oneway',e=>e.oneway&&!e.traffic?.roundabout]]){
      const es=hp.traffic.graph.edges.filter(predicate).sort((a,b)=>Math.hypot(a.mx,a.mz)-Math.hypot(b.mx,b.mz));
      const e=es[0];if(e)result.push({name,x:e.mx,z:e.mz,street:e.name,id:e.osmId});
    }
    return result;
  });
  const observations=[];
  for(const site of sites){
    await g.pg.evaluate(s=>{const hp=window.__hp;hp.teleport(s.x,s.z,0,.8,46);},site);
    const phases=new Set();let prior='',i=0,started=Date.now();
    while(Date.now()-started<(site.name.startsWith('signal')?115000:14000)){
      await g.pg.waitForTimeout(i?500:4000);
      const phase=await g.pg.evaluate(async s=>{
        const {signalPhase}=await import('./js/traffic_rules.js');
        const c=[...window.__hp.traffic.junctionControl.controls.values()].find(c=>c.j.signal&&Math.hypot(c.jx-s.x,c.jz-s.z)<3);
        const p=c?signalPhase(c):null;return p?`${p.vehicle}:${p.pedestrian}`:'road';
      },site);
      if(site.name.startsWith('signal') && phase===prior)continue;
      prior=phase;phases.add(phase);
      const frame=`${site.name}-${i}.png`;
      await g.pg.screenshot({path:path.join(out,frame)});
      observations.push({site,frame,...await g.pg.evaluate(async()=>{
        const hp=window.__hp, {signalPhase,trafficNow}=await import('./js/traffic_rules.js');
        return {time:trafficNow(),stats:hp.traffic.stats(),check:hp.traffic.check(),controls:hp.traffic.junctionControl.controls.size,
          signals:[...hp.traffic.junctionControl.controls.values()].filter(c=>Math.hypot(c.jx-hp.pState.pos.x,c.jz-hp.pState.pos.z)<70).map(c=>({x:c.jx,z:c.jz,phase:c.phase,...signalPhase(c)}))};
      })});
      i++;
      if(site.name.startsWith('signal') && ['0:false','1:false','2:false','0:true'].every(p=>phases.has(p)))break;
      if(!site.name.startsWith('signal'))await g.pg.waitForTimeout(3000);
    }
  }
  // Independent pages boot at different instants and receive the same existing server clock.
  const peer=await g.ctx.newPage();
  await peer.goto(`http://127.0.0.1:${port}/privacy.html`);
  const authority=Date.now();
  const phaseClient=async now=>{const m=await import('./js/traffic_rules.js');m.setTrafficClock(()=>now);return [0,1].map(phase=>m.signalPhase({jx:-35,jz:79,phase}));};
  const clientA=await g.pg.evaluate(phaseClient,authority),clientB=await peer.evaluate(phaseClient,authority);
  if(JSON.stringify(clientA)!==JSON.stringify(clientB))throw Error('Client phases differ');
  await peer.close();
  fs.writeFileSync(path.join(out,'observations.json'),JSON.stringify({sites,observations,clientA,clientB,errors:g.errors},null,2));
  fs.writeFileSync(path.join(out,'index.html'),'<!doctype html><meta charset="utf-8"><title>D16 traffic review</title><style>body{font:16px sans-serif;background:#18202a;color:white}img{width:48%}section{margin-bottom:3em}</style><h1>D16 — chuỗi quan sát thực, cách nhau 6 giây</h1><p>Không ghim thời gian đèn. Xem observations.json cho pha, tọa độ, tier và lỗi.</p>'+sites.map(s=>`<section><h2>${s.name}: ${s.street||''} (${s.x.toFixed(1)}, ${s.z.toFixed(1)})</h2>${observations.filter(o=>o.site.name===s.name).map(o=>`<a href="${o.frame}"><img src="${o.frame}"></a>`).join('')}</section>`).join(''));
  console.log(JSON.stringify({sites,errors:g.errors}));
} finally {await g.close();}
