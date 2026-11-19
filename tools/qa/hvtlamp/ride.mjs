// Continuous real keyboard input through production updateVehicle/movement.
import fs from 'node:fs';import path from 'node:path';import http from 'node:http';
import {openGame} from '../launch.mjs';
const out='/Users/macstudio/hp-world-work/jobs-out/LAMP_SHARED',root=path.resolve('E/dist');
const tier=+(process.argv[2]||3),reverse=tier===1;
const mime={'.html':'text/html','.js':'text/javascript','.json':'application/json','.css':'text/css','.png':'image/png','.webp':'image/webp','.svg':'image/svg+xml','.wasm':'application/wasm','.woff2':'font/woff2'};
const server=http.createServer((req,res)=>{const u=new URL(req.url,'http://localhost'),f=path.resolve(root,'.'+u.pathname);if(!f.startsWith(root+path.sep)){res.writeHead(403).end();return;}res.setHeader('Content-Type',mime[path.extname(f)]||'application/octet-stream');fs.createReadStream(f).on('error',()=>res.writeHead(404).end()).pipe(res);});
await new Promise(r=>server.listen(0,'127.0.0.1',r));let g;
const result={tier,reverse,input:'Playwright keyboard W/A/S/D, no pose writes after initial mount',traffic:'disabled to isolate static bridge furniture',samples:[],shots:[]};
try{
 g=await openGame({port:server.address().port,quality:tier===1?'lite':'full',viewport:{width:960,height:540},mobile:tier===1,deviceScaleFactor:1,seed:2401,blockServiceWorkers:true,extra:`&qaTier=${tier}&server=off&v2=0&nq2011=0&schools2011=0&time=21&timefreeze=1&weather=clear&aq=0&assetsrc=pages`});
 const pg=g.pg;result.gpu=g.gpu;result.actualTier=g.tier;
 result.route=await pg.evaluate(async reverse=>{
  const h=__hp,{BRIDGE_WAYS}=await import('/js/mapdata.js');const W=BRIDGE_WAYS.filter(w=>['span','ramp'].includes(w.kind)),pts=[];
  for(const w of W){const P=w.pts.filter(p=>p[1]>=-1556);if(pts.length&&w.id===930885732){const a=pts.at(-1),b=P[0],cx=(a.x+b[0])/2,r=(a.x-b[0])/2,cz=(a.z+b[1])/2;for(let i=1;i<30;i++){const t=Math.PI*i/30;pts.push({x:cx+r*Math.cos(t),z:cz-r*Math.sin(t),y:(a.y+b[2])/2,way:'turn'});}}
   for(const p of P)pts.push({x:p[0],z:p[1],y:p[2],way:w.id});
  }
  if(reverse)pts.reverse();
  const route=pts.map((p,i)=>{const a=pts[Math.max(0,i-1)],b=pts[Math.min(pts.length-1,i+1)],dx=b.x-a.x,dz=b.z-a.z,l=Math.hypot(dx,dz)||1;return {...p,x:p.x-dz/l*(reverse?-2.4:2.4),z:p.z+dx/l*(reverse?-2.4:2.4)};});
  h._aerialCam=null;h.traffic.setEnabled(false);for(const d of document.querySelectorAll('dialog[open]'))d.close();
  const ui=await import('/js/ui.js');for(let i=0;i<12&&ui.isAnyModalOpen();i++)if(!ui.closeTopModal())break;
  const first=route[1],next=route[3];h.teleport(first.x,first.z,Math.atan2(first.x-next.x,first.z-next.z),.22,6);
  const v=h.vehicles.find(v=>v.type==='motorbike');v.pos.set(first.x,first.y+.02,first.z);v.mesh.position.copy(v.pos);v.heading=Math.atan2(next.x-first.x,next.z-first.z);v.vel=0;h.pState.pos.copy(v.pos);h.mount(v);
  let bumps=0;const bump=v.v2onBump;v.v2onBump=(...args)=>{bumps++;bump?.(...args);};
  window.__lampRide={route,index:1,bumps:()=>bumps};return {points:route.length,start:route[1],end:route.at(-2)};
 },reverse);
 await pg.keyboard.down('w');let throttle='w',held='',lastShot=0,lastProgress=Date.now(),previousIndex=1;
 for(let tick=0;tick<6500;tick++){
  await pg.waitForTimeout(100);
  const p=await pg.evaluate(()=>{const h=__hp,v=h.pState.mounted,q=__lampRide;let best=q.index,d=Infinity;for(let i=Math.max(0,q.index-3);i<Math.min(q.route.length,q.index+18);i++){const p=q.route[i],dd=Math.hypot(v.pos.x-p.x,v.pos.z-p.z,3*(v.pos.y-p.y));if(dd<d){d=dd;best=i;}}q.index=Math.max(q.index,best);let j=q.index,dist=0;while(j<q.route.length-1&&dist<Math.max(3,Math.min(7,3+v.vel*.35))){dist+=Math.hypot(q.route[j+1].x-q.route[j].x,q.route[j+1].z-q.route[j].z);j++;}const target=q.route[j],want=Math.atan2(target.x-v.pos.x,target.z-v.pos.z),error=Math.atan2(Math.sin(want-v.heading),Math.cos(want-v.heading));const limit=q.route.slice(Math.max(0,q.index-3),q.index+12).some(p=>p.way==='turn')?3.5:11.11;return {limit,t:performance.now(),x:v.pos.x,y:v.pos.y,z:v.pos.z,vel:v.vel,heading:v.heading,error,index:q.index,n:q.route.length,way:q.route[q.index].way,off:Math.hypot(v.pos.x-q.route[best].x,v.pos.z-q.route[best].z),heightError:Math.abs(v.pos.y-q.route[best].y),bumps:q.bumps(),input:[h.input.forward,h.input.right]};});
  result.samples.push(p);
  const gas=p.vel>p.limit+.5?'s':p.vel<p.limit-.2?'w':'';if(gas!==throttle){if(throttle)await pg.keyboard.up(throttle);if(gas)await pg.keyboard.down(gas);throttle=gas;}
  const want=p.error>.035?'a':p.error<-.035?'d':'';
  if(want!==held){if(held)await pg.keyboard.up(held);if(want)await pg.keyboard.down(want);held=want;}
  if(p.index>previousIndex){lastProgress=Date.now();previousIndex=p.index;}
  if(Date.now()-lastShot>10000){const file=`ride-t${tier}-${result.shots.length}.png`;await pg.screenshot({path:path.join(out,file)});result.shots.push(file);lastShot=Date.now();fs.writeFileSync(path.join(out,`ride-t${tier}.json`),JSON.stringify(result));}
  if(p.index>=p.n-3){result.completed=true;break;}
  if(Date.now()-lastProgress>15000||p.off>6||p.heightError>1||p.bumps){result.stopped={reason:p.bumps?'collision':p.off>6?'route deviation':p.heightError>1?'left supporting ribbon':'no progress',sample:p};break;}
 }
 if(throttle)await pg.keyboard.up(throttle);if(held)await pg.keyboard.up(held);result.pageErrors=g.errors;
}catch(e){result.error=String(e.stack||e);}finally{await g?.close();server.closeAllConnections();await new Promise(r=>server.close(r));fs.writeFileSync(path.join(out,`ride-t${tier}.json`),JSON.stringify(result,null,2));}
console.log('HVTLAMP_RIDE '+JSON.stringify({...result,samples:result.samples.length,shots:result.shots.length}));
process.exit(!result.completed||result.pageErrors?.length?1:0);
