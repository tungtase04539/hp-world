import fs from 'node:fs';
import { openGame } from './launch.mjs';
const out=process.env.HPW_PHONE_OUT||'C:/Users/Admin/hp-world-work/phaseD/phone_review';fs.mkdirSync(out,{recursive:true});
const g=await openGame({port:Number(process.env.HPW_PHONE_PORT||9770),quality:'full',viewport:{width:1366,height:768}});
const result={tier:g.tier,gpu:g.gpu,errors:g.errors};
try{
  const pg=g.pg;
  await pg.waitForFunction(()=>{const t=document.getElementById('titleScreen');return t&&(t.hidden||getComputedStyle(t).display==='none');},null,{timeout:45000});
  await pg.evaluate(async()=>{const ui=await import('./js/ui.js');for(let i=0;i<5&&ui.isAnyModalOpen();i++)ui.closeTopModal();});
  result.before=await pg.evaluate(async()=>{const m=await import('./js/map2/index.js'),{LANDMARKS}=await import('./js/landmarks.js');const lm=LANDMARKS.find(l=>l.name?.vi?.includes('Chợ Sắt'));m.setDestination(lm||{x:-500,z:0,label:'Điểm thử'});m.openMap();const p=__hp.pState.pos,pts=m.map2State.route?.points;return {player:[p.x,p.z],routeStart:pts?.[0],routeEnd:pts?.at(-1),points:pts?.length};});
  if(process.env.HPW_PHONE_CLOSED==='1')await pg.evaluate(async()=>{const {closePhone}=await import('./js/phone/registry.js');closePhone();});
  if(!result.before.points)throw Error('No route at spawn');
  const candidate=await pg.evaluate(async()=>{const {map2State}=await import('./js/map2/index.js'),{distanceToPolyline}=await import('./js/map2/core.js');const p=__hp.pState.pos,a=map2State.route.points[0],b=map2State.route.points.find(q=>Math.hypot(q[0]-a[0],q[1]-a[1])>30)||map2State.route.points.at(-1),dx=b[0]-a[0],dz=b[1]-a[1],L=Math.hypot(dx,dz)||1;const options=[1,-1].map(sign=>({x:p.x-sign*dz/L*100,z:p.z+sign*dx/L*100}));return options.sort((u,v)=>distanceToPolyline(v,map2State.route.points).metres-distanceToPolyline(u,map2State.route.points).metres)[0];});
  for(let i=1;i<=10;i++){await pg.evaluate(({candidate,from,i})=>{__hp.teleport(from[0]+(candidate.x-from[0])*i/10,from[1]+(candidate.z-from[1])*i/10);},{candidate,from:result.before.player,i});await pg.waitForTimeout(400);}
  await pg.waitForTimeout(1000);
  result.after=await pg.evaluate(async()=>{const m=await import('./js/map2/index.js'),p=__hp.pState.pos;return {player:[p.x,p.z],routeStart:m.map2State.route?.points?.[0],status:document.getElementById('map2Status')?.textContent};});
  result.rerouted=Math.hypot(result.after.routeStart[0]-result.before.routeStart[0],result.after.routeStart[1]-result.before.routeStart[1])>20;
  if(process.env.HPW_PHONE_CLOSED==='1')await pg.evaluate(async()=>{const {openPhone}=await import('./js/phone/registry.js');openPhone('maps');});
  await pg.screenshot({path:`${out}/reroute-${process.env.HPW_PHONE_CLOSED==='1'?'stowed':'real'}.jpg`,quality:82});
}catch(e){result.failure=String(e.stack||e);}finally{await g.close();}
fs.writeFileSync(`${out}/reroute-${process.env.HPW_PHONE_CLOSED==='1'?'stowed':'real'}.json`,JSON.stringify(result,null,2));console.log(JSON.stringify(result,null,2));
if(result.failure||!result.rerouted||result.errors.length)process.exitCode=1;
