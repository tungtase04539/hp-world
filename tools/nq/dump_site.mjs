import {NQ_PLAN} from '../../js/lm/thptnq_plan.js';
// Live geometry capture and deterministic, CPU-only site derivation.
import fs from 'node:fs/promises';
import http from 'node:http';
import path from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {execFileSync} from 'node:child_process';
import {PW_URL} from '../qa/pw.mjs';
import {acquireGpu, gpuChromeArgs} from '../qa/gpulock.mjs';

export const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const MIME = {'.html':'text/html', '.js':'text/javascript', '.mjs':'text/javascript', '.json':'application/json', '.css':'text/css', '.wasm':'application/wasm', '.png':'image/png', '.woff2':'font/woff2', '.svg':'image/svg+xml', '.glb':'model/gltf-binary'};
export async function withBrowser(run, {routes = new Map()} = {}) {
  const release = await acquireGpu('nq geometry');
  let browser, server, temporary;
  const previousTmp=process.env.TMPDIR;
  try {
    const parent=process.env.OUT ?? path.join(ROOT,'tools/nq/.tmp');
    await fs.mkdir(parent,{recursive:true});temporary=await fs.mkdtemp(path.join(parent,'nq-browser-'));
    process.env.TMPDIR=temporary;
    server = http.createServer(async (req, res) => {
      try {
        const name = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
        if (name === '/favicon.ico') {res.writeHead(204);res.end();return;}
        if (routes.has(name)) {res.setHeader('Content-Type','application/json');res.end(JSON.stringify(routes.get(name)));return;}
        const file = path.resolve(ROOT, '.' + name);
        if (!file.startsWith(ROOT) || name.split('/').some(p => p.startsWith('.'))) {res.writeHead(403);res.end();return;}
        const data = await fs.readFile(file);
        res.setHeader('Content-Type', MIME[path.extname(file)] || 'application/octet-stream');
        res.setHeader('Cache-Control','no-store');res.end(data);
      } catch {res.writeHead(404);res.end();}
    });
    await new Promise((resolve, reject) => {server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});
    const {chromium} = await import(PW_URL);
    if (!process.env.CHROME_PATH) throw new Error('CHROME_PATH required');
    browser = await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true,args:[
      ...gpuChromeArgs(), ...(process.platform === 'darwin' ? ['--use-angle=metal'] : []),
      '--enable-gpu','--ignore-gpu-blocklist','--disable-background-timer-throttling',
      '--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows'
    ]});
    const context = await browser.newContext({viewport:{width:1280,height:720},deviceScaleFactor:1,serviceWorkers:'block'});
    const page = await context.newPage();
    return await run({page, origin:`http://127.0.0.1:${server.address().port}`});
  } finally {
    try {await browser?.close();} finally {
      try {
        if (server) await new Promise(resolve => {server.close(resolve);server.closeAllConnections();});
        if(temporary)await fs.rm(temporary,{recursive:true,force:true});
      } finally {
        if(previousTmp===undefined)delete process.env.TMPDIR;else process.env.TMPDIR=previousTmp;
        release();
      }
    }
  }
}

export async function captureLive(tier) {
  if (!Number.isInteger(tier) || tier < 0 || tier > 3) throw new TypeError('tier must be 0..3');
  const sourceSha = execFileSync('git',['rev-parse','HEAD'],{cwd:ROOT,encoding:'utf8'}).trim();
  return withBrowser(async ({page,origin}) => {
    const errors=[];page.on('pageerror',e=>errors.push(e.message));
    await page.goto(`${origin}/index.html?qa=1&qaTier=${tier}&lmproc=only:thptnq`,{waitUntil:'domcontentloaded',timeout:120000});
    await page.waitForFunction(()=>!!(window.__hp?.teleport && window.__hp.world?.lmProc?.built?.thptnq),{timeout:300000});
    await page.evaluate(()=>{
      for (const d of document.querySelectorAll('dialog.demo-dialog[open]')) d.close();
      document.querySelector('#appearanceChoice [data-gender="male"]')?.click();
      document.getElementById('startBtn')?.click();
      window.__hp.pinQuality?.(true);
    });
    await page.waitForFunction(()=>!document.getElementById('startBtn')?.classList.contains('loading'),{timeout:100000});
    const data = await page.evaluate(async () => {
      const {LM_POLY} = await import('/js/landmark_polys.js');
      const hp=window.__hp,world=hp.world,poly=LM_POLY.thptnq;
      const dist=(x,z,a,b)=>{const dx=b[0]-a[0],dz=b[1]-a[1],t=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz)));return Math.hypot(x-a[0]-t*dx,z-a[1]-t*dz);};
      const inside=(x,z)=>{let yes=false;for(let i=0,j=poly.length-1;i<poly.length;j=i++){const a=poly[i],b=poly[j];if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])yes=!yes;}return yes;};
      const colliders=world.colliders.filter(c=>inside(c.x,c.z)||poly.some((a,i)=>dist(c.x,c.z,a,poly[(i+1)%poly.length])<=2)).map(c=>({x:c.x,z:c.z,r:c.r,...(c.proc?{proc:true}:{})}));
      const flags=colliders.filter(c=>c.proc&&Math.abs(c.r-.4)<1e-9&&inside(c.x,c.z));
      if(flags.length!==1||Math.abs(flags[0].r-.4)>1e-9)throw Error('expected one procedural flag collider');
      // Walkable terrace footprints also appear in lmMasses. Capture the
      // installed wall/bed solids, without treating an upper deck as a wall.
      const plan=world.lmProc.planned.thptnq;
      const rings=world.lmMasses.filter(r=>r.key==='thptnq'&&r.proc&&plan.solids.some(s=>s.ring===r.ring&&s.h===r.h)).map(r=>({ring:r.ring,h:r.h,proc:true}));
      const layout=world.lmProc.layout.thptnq.layout;
      if(layout.solids!==rings.length)throw Error('live rings/layout mismatch');
      return {tier:hp.tier,gpu:hp.gpu,poly,layout,rings,flag:flags[0],colliders};
    });
    if(data.tier!==tier)throw Error('live tier mismatch');
    if(process.platform==='darwin'&&(!/Apple/i.test(data.gpu??'')||/SwiftShader|D3D11/i.test(data.gpu)))throw Error('expected native Metal renderer');
    if(errors.length)throw Error('game pageerror: '+errors.join('; '));
    return {sourceSha,...data};
  });
}

export function inside(x,z,poly) {
  let yes=false;
  for(let i=0,j=poly.length-1;i<poly.length;j=i++) {
    const a=poly[i],b=poly[j];
    if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])yes=!yes;
  }
  return yes;
}
export function distance(x,z,a,b) {
  const dx=b[0]-a[0],dz=b[1]-a[1],t=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz)));
  return Math.hypot(x-a[0]-t*dx,z-a[1]-t*dz);
}
export function sideFrames(poly) {
  const arg=f=>poly.reduce((best,p,i)=>f(p)>f(poly[best])?i:best,0);
  const A=arg(([x,z])=>x-z),F=arg(([x,z])=>x+z),D=arg(([x,z])=>-x-z),E=arg(([x,z])=>-x+z);
  const centre=poly.reduce((s,p)=>[s[0]+p[0]/poly.length,s[1]+p[1]/poly.length],[0,0]);
  return Object.fromEntries(Object.entries({N:[A,D],E:[A,F],S:[F,E],W:[D,E]}).map(([key,[i,j]])=>{
    const a=poly[i],b=poly[j],L=Math.hypot(b[0]-a[0],b[1]-a[1]),t=[(b[0]-a[0])/L,(b[1]-a[1])/L];
    let n=[-t[1],t[0]];if((centre[0]-a[0])*n[0]+(centre[1]-a[1])*n[1]<0)n=n.map(v=>-v);
    return [key,{a,t,n,L}];
  }));
}

export function deriveSite(live) {
  if(live.layout.version===4)return derivePlanSite(live);
  const sides=sideFrames(live.poly),N=sides.N,E=sides.E;
  const at=(u,v,S=N)=>({x:S.a[0]+S.t[0]*u+S.n[0]*v,z:S.a[1]+S.t[1]*u+S.n[1]*v});
  const uv=p=>[(p[0]-N.a[0])*N.t[0]+(p[1]-N.a[1])*N.t[1],(p[0]-N.a[0])*N.n[0]+(p[1]-N.a[1])*N.n[1]];
  const poly=live.poly.map(uv),rings=live.rings.map(r=>r.ring.map(uv));
  const flags=live.colliders.filter(c=>c.proc&&Math.abs(c.r-.4)<1e-9&&inside(c.x,c.z,live.poly));
  if(flags.length!==1||Math.abs(flags[0].r-.4)>1e-9)throw new Error('derive requires the unique live flag collider');
  const flagpole={...at(...uv([live.flag.x,live.flag.z])),r:.4,h:11};
  const yaw=S=>Math.atan2(S.n[0],S.n[1])*180/Math.PI;
  const gate={...at(live.layout.gate.uG,live.layout.fence.vG,E),yaw:yaw(E)};
  // Clear the east wing before joining the full-width diagonal yard corridor.
  const gateWalkways=[['gate_n',-4.55],['gate_s',4.55]].map(([id,delta])=>({id,...at(live.layout.gate.uG+delta,live.layout.fence.vG,E),inner:at(live.layout.gate.uG+delta,live.layout.fence.vG+12,E)}));
  const sideGate={...at(18,live.layout.fence.vN),yaw:yaw(N)};
  const clock=live.layout.clock;
  if(clock?.side!=='W')throw new Error('missing live west clock wing');
  const {u0,u1,v0,v1,h}=clock,M=sides[clock.side];
  const mainWing={side:clock.side,u0,u1,v0,v1,h,ring:[[u0,v0],[u1,v0],[u1,v1],[u0,v1]].map(([u,v])=>{const p=at(u,v,M);return [p.x,p.z];})};
  const face=(S,a,b,v)=>({a:at(a,v,S),b:at(b,v,S),centre:at((a+b)/2,v,S),yaw:yaw(S)});
  // Facades are ranges, not every individual pier/wall collider. Otherwise
  // the walkable campus would attach hundreds of duplicate decoration rows.
  const north=live.layout.main,corner=live.layout.corner,en=live.layout.eastN,es=live.layout.eastS;
  const wingFaces={main:face(M,u0,u1,v1),north:face(N,north.u0,north.u1,north.v0+12.5),
    corner:face(N,corner.u0,corner.u1,live.layout.fence.vN+14.2),
    eastN:face(E,en.u0,en.u1,live.layout.fence.vG+13.7),
    eastS:face(E,es.u0,es.u1,live.layout.fence.vG+18),
    south:face(sides.S,17.5,sides.S.L-14,12)};
  const d1={...at((u0+u1)/2,v1+.8,M),yaw:yaw(M)};
  // A grid square is admitted only if its entire boundary clears every segment.
  const bounds=p=>({x0:Math.min(...p.map(v=>v[0])),x1:Math.max(...p.map(v=>v[0])),z0:Math.min(...p.map(v=>v[1])),z1:Math.max(...p.map(v=>v[1]))});
  const edges=p=>p.map((a,i)=>[a,p[(i+1)%p.length]]);
  const ringData=rings.map(p=>({p,edges:edges(p),...bounds(p)})),polyEdges=edges(poly);
  function segmentBox(a,b,x0,z0,x1,z1){
    let low=0,high=1;
    for(const [origin,delta,min,max]of [[a[0],b[0]-a[0],x0,x1],[a[1],b[1]-a[1],z0,z1]]){
      if(Math.abs(delta)<1e-12){if(origin<min||origin>max)return false;}
      else {let t0=(min-origin)/delta,t1=(max-origin)/delta;if(t0>t1)[t0,t1]=[t1,t0];low=Math.max(low,t0);high=Math.min(high,t1);if(low>high)return false;}
    }return true;
  }
  const boxPoint=(p,x0,z0,x1,z1)=>Math.hypot(Math.max(x0-p[0],0,p[0]-x1),Math.max(z0-p[1],0,p[1]-z1));
  function boxEdge(a,b,x0,z0,x1,z1){
    if(segmentBox(a,b,x0,z0,x1,z1))return 0;
    return Math.min(boxPoint(a,x0,z0,x1,z1),boxPoint(b,x0,z0,x1,z1),distance(x0,z0,a,b),distance(x1,z0,a,b),distance(x1,z1,a,b),distance(x0,z1,a,b));
  }
  const circles=live.colliders.filter(c=>!c.proc).map(c=>({p:uv([c.x,c.z]),r:c.r}));
  const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
  const segmentDistance=(a,b,c,d)=>{
    const overlaps=[0,1].every(i=>Math.max(Math.min(a[i],b[i]),Math.min(c[i],d[i]))<=Math.min(Math.max(a[i],b[i]),Math.max(c[i],d[i]))+1e-9);
    if(overlaps&&cross(a,b,c)*cross(a,b,d)<=0&&cross(c,d,a)*cross(c,d,b)<=0)return 0;
    return Math.min(distance(...a,c,d),distance(...b,c,d),distance(...c,a,b),distance(...d,a,b));
  };
  const flagUV=uv([flagpole.x,flagpole.z]);
  for(const walkway of gateWalkways){
    const initial=walkway.inner,deltas=[0,...Array.from({length:32},(_,i)=>[-(i+1)*.25,(i+1)*.25]).flat()];
    const inner=deltas.map(d=>({x:initial.x+E.t[0]*d,z:initial.z+E.t[1]*d})).find(p=>{
      const a=uv([p.x,p.z]);
      return inside(...a,poly)&&ringData.every(r=>!inside(...a,r.p)&&r.edges.every(([c,d])=>segmentDistance(a,flagUV,c,d)>=1.5+.002))
        &&circles.every(c=>distance(...c.p,a,flagUV)>=c.r+1.5+.002);
    });
    if(!inner)throw new Error('no clear inner gate corridor: '+walkway.id);
    walkway.inner=inner;
  }
  const grid=.25,pb=bounds(poly),minCol=Math.floor(pb.x0/grid),maxCol=Math.ceil(pb.x1/grid),minRow=Math.floor(pb.z0/grid),maxRow=Math.ceil(pb.z1/grid);
  const [fu,fv]=uv([flagpole.x,flagpole.z]),flagCol=Math.floor(fu/grid),flagRow=Math.floor(fv/grid);
  const safe=(col,row)=>{
    const x0=col*grid,z0=row*grid,x1=x0+grid,z1=z0+grid;
    if(![[x0,z0],[x1,z0],[x1,z1],[x0,z1]].every(([x,z])=>inside(x,z,poly)))return false;
    if(polyEdges.some(([a,b])=>boxEdge(a,b,x0,z0,x1,z1)<1-1e-9))return false;
    for(const r of ringData){
      if(r.x1<x0-1||r.x0>x1+1||r.z1<z0-1||r.z0>z1+1)continue;
      if(inside((x0+x1)/2,(z0+z1)/2,r.p)||r.edges.some(([a,b])=>boxEdge(a,b,x0,z0,x1,z1)<1-1e-9))return false;
    }
    return circles.every(c=>boxPoint(c.p,x0,z0,x1,z1)>=c.r-1e-9);
  };
  const rows=new Map();
  for(let row=minRow;row<maxRow;row++){
    if(!safe(flagCol,row))continue;
    let left=flagCol,right=flagCol+1;
    while(left>minCol&&safe(left-1,row))left--;
    while(right<maxCol&&safe(right,row))right++;
    rows.set(row,{left,right});
  }
  let top=flagRow,bottom=flagRow;
  while(rows.has(top-1))top--;while(rows.has(bottom+1))bottom++;
  let best;
  for(let row0=top;row0<=flagRow;row0++){
    let left=minCol,right=maxCol;
    for(let row1=row0;row1<=bottom;row1++){
      const row=rows.get(row1);if(!row)break;left=Math.max(left,row.left);right=Math.min(right,row.right);
      if(row1<flagRow)continue;
      const candidate={u0:left*grid,u1:right*grid,v0:row0*grid,v1:(row1+1)*grid},area=(right-left)*(row1+1-row0);
      const rank=[candidate.u0,candidate.v0,candidate.u1,candidate.v1];
      const firstDifference=best?rank.findIndex((v,i)=>v!==best.rank[i]):-1;
      if(!best||area>best.area||(area===best.area&&firstDifference>=0&&rank[firstDifference]<best.rank[firstDifference]))best={...candidate,area,rank};
    }
  }
  if(!best)throw new Error('no clear grid rectangle contains the flag');
  const {area,rank,...yardRect}=best;
  const yard={side:'N',...yardRect,corners:[[best.u0,best.v0],[best.u1,best.v0],[best.u1,best.v1],[best.u0,best.v1]].map(([u,v])=>at(u,v)),centre:at((best.u0+best.u1)/2,(best.v0+best.v1)/2)};
  const corridors=[...gateWalkways.flatMap(g=>[[g,flagpole],[g.inner,flagpole],[g,g.inner]]),[d1,flagpole]].map(([a,b])=>[[a.x,a.z],[b.x,b.z]]);
  const placed=[];
  const stageSightlines=()=>{
    const stage=placed.find(p=>p.id==='stage');if(!stage)return [];
    let a=stage.yaw*Math.PI/180,x=stage.x,z=stage.z;
    if(Math.sin(a)*(yard.centre.x-x)+Math.cos(a)*(yard.centre.z-z)<0){
      x+=Math.sin(a)*.82;z+=Math.cos(a)*.82;a+=Math.PI;
    }
    return [-2.5,-1.25,0,1.25,2.5].map(offset=>[[yard.centre.x,yard.centre.z],
      [x+offset*Math.cos(a)+1.53*Math.sin(a),z-offset*Math.sin(a)+1.53*Math.cos(a)]]);
  };
  const slots=[
    ['stage',6,3,best.u0,best.v1],['photo',2,2,best.u0,best.v0],['board',2.4,.5,best.u1,best.v0],
    ['stall_a',2.5,2,best.u0,best.v1],['stall_b',2.5,2,best.u1,best.v1],['plant',1,1,(best.u0+best.u1)/2,best.v1]
  ];
  for(const [id,w,d,tu,tv]of slots){
    const radius=Math.hypot(w,d)/2;let chosen;
    for(let u=best.u0;u<=best.u1;u+=grid)for(let v=best.v0;v<=best.v1;v+=grid){
      if(u<best.u0+1+radius||u>best.u1-1-radius||v<best.v0+1+radius||v>best.v1-1-radius)continue;
      const p=at(u,v);
      if(Math.hypot(p.x-flagpole.x,p.z-flagpole.z)<radius+(id==='stage'?4:1.5)+.003)continue;
      if(corridors.some(([a,b])=>distance(p.x,p.z,a,b)<radius+1.5+.003))continue;
      if(id.startsWith('stall_')&&stageSightlines().some(([a,b])=>distance(p.x,p.z,a,b)<radius+.1))continue;
      if(id.startsWith('stall_')&&placed.some(q=>q.id.startsWith('stall_')&&Math.hypot(p.x-q.x,p.z-q.z)<8.01))continue;
      if(placed.some(q=>Math.hypot(p.x-q.x,p.z-q.z)<radius+Math.hypot(q.w,q.d)/2+.253))continue;
      const score=(u-tu)**2+(v-tv)**2;
      if(!chosen||score<chosen.score)chosen={id,...p,w,d,yaw:yaw(N),score};
    }
    if(!chosen)throw new Error('no clear anchor: '+id);
    const {score,...anchor}=chosen;placed.push(anchor);
  }
  const byId=Object.fromEntries(placed.map(p=>[p.id,p]));
  const round=value=>typeof value==='number'?Number(value.toFixed(3)):Array.isArray(value)?value.map(round):value&&typeof value==='object'?Object.fromEntries(Object.entries(value).map(([k,v])=>[k,round(v)])):value;
  return {poly:live.poly,site:round({gate,gateWalkways,sideGate,flagpole,mainWing,wingFaces,d1,yard,photo:byId.photo,board:byId.board,stage:byId.stage,stalls:[byId.stall_a,byId.stall_b],plant:byId.plant})};
}

// v2b positions are measured from the installed production plan, including
// its actual wall rings, raised podium and two independent gate apertures.
export function derivePlanSite(live){
  const L=live.layout,sides=sideFrames(live.poly),N=sides.N,W=sides.W;
  const obj=p=>({x:p[0],z:p[1]}),mid=P=>P.reduce((a,p)=>a.map((v,i)=>v+p[i]/P.length),[0,0]);
  const uv=(p,S=N)=>[(p[0]-S.a[0])*S.t[0]+(p[1]-S.a[1])*S.t[1],(p[0]-S.a[0])*S.n[0]+(p[1]-S.a[1])*S.n[1]];
  const at=(u,v)=>({x:N.a[0]+N.t[0]*u+N.n[0]*v,z:N.a[1]+N.t[1]*u+N.n[1]*v});
  const gate={...obj(L.gate.point),yaw:-L.gate.facing_deg},inward=[Math.sin(gate.yaw*Math.PI/180),Math.cos(gate.yaw*Math.PI/180)];
  const gateWalkways=L.gate.pedestrian.map((p,i)=>({id:i===0?'gate_n':'gate_s',...obj(p),inner:{x:p[0]+inward[0]*3,z:p[1]+inward[1]*3}}));
  const flagpole={...L.flagpole},sideGate={...obj(L.sideGate.point),yaw:-L.sideGate.facing_deg};
  const bounds=P=>({u0:Math.min(...P.map(p=>p[0])),u1:Math.max(...P.map(p=>p[0])),v0:Math.min(...P.map(p=>p[1])),v1:Math.max(...P.map(p=>p[1]))});
  const d6=L.footprints.D6,b=bounds(d6.map(p=>uv(p,W))),mainWing={side:'W',...b,h:L.buildings.D6.eave,ring:d6};
  const face=P=>{const a=P[0],b=P[1],dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz);return {a:obj(a),b:obj(b),centre:obj(mid([a,b])),yaw:Math.atan2(-dz/len,dx/len)*180/Math.PI};};
  const wingFaces=Object.fromEntries([['main','D6'],['north','D1'],['corner','D2'],['eastN','D3'],['eastS','D4'],['south','D8']].map(([key,id])=>[key,face(L.footprints[id])]));
  const yardBounds=bounds(L.yard.map(p=>uv(p))),inset=3;
  const yr={u0:yardBounds.u0+inset,u1:yardBounds.u1-inset,v0:yardBounds.v0+inset,v1:yardBounds.v1-inset};
  const yard={side:'N',poly:L.yard,...yr,corners:[[yr.u0,yr.v0],[yr.u1,yr.v0],[yr.u1,yr.v1],[yr.u0,yr.v1]].map(p=>at(...p)),centre:obj(mid(L.yard))};
  const c=mid(L.podium),normal=L.clock.normal,stage={id:'stage',...obj(c),w:11,d:9.7,y:.8,yaw:Math.atan2(normal[0],normal[1])*180/Math.PI,existingPodium:true,ring:L.podium};
  const clockP=L.clock.point,d1={x:clockP[0]+normal[0]*.9,z:clockP[1]+normal[1]*.9,yaw:stage.yaw};
  const distRing=(p,P)=>inside(...p,P)?-1:Math.min(...P.map((a,i)=>distance(...p,a,P[(i+1)%P.length])));
  const sight=[L.gate.point,mid([L.podium[1],L.podium[2]])],placed=[];
  const safe=(p,r)=>inside(...p,live.poly)&&live.poly.every((a,i)=>distance(...p,a,live.poly[(i+1)%live.poly.length])>=r+.25)
    &&live.rings.every(q=>distRing(p,q.ring)>=r+.45)
    &&live.colliders.every(q=>Math.hypot(p[0]-q.x,p[1]-q.z)>=r+q.r+.45)
    &&distance(...p,...sight)>=r+2
    &&gateWalkways.every(w=>distance(...p,[w.inner.x,w.inner.z],[flagpole.x,flagpole.z])>=r+1.5)
    &&distRing(p,L.podium)>=r+.45
    &&placed.every(q=>Math.hypot(p[0]-q.x,p[1]-q.z)>=r+q.radius+.5);
  // Keep the visitor stalls and notice board in the entrance forecourt.
  // The central yard remains available for sport and the gate-to-clock view.
  const tangent=[-inward[1],inward[0]],forecourt=offset=>[gate.x+inward[0]*8+tangent[0]*offset,gate.z+inward[1]*8+tangent[1]*offset];
  const slots=[['photo',2,2,addSouth(L.doors.D3,3.4)],['board',2.4,.5,forecourt(12)],['stall_a',2.5,2,forecourt(7)],['stall_b',2.5,2,forecourt(-11)],['plant',1,1,mid(L.yard)]];
  function addSouth(p,d){return [p.x,p.z+d];}
  for(const [id,w,d,target]of slots){let best;const r=Math.hypot(w,d)/2;
    for(let u=0;u<N.L;u+=.5)for(let v=0;v<115;v+=.5){const p=at(u,v),p2=[p.x,p.z];
      if(!safe(p2,r))continue;
      if(id.startsWith('stall')&&placed.some(q=>q.id.startsWith('stall')&&Math.hypot(q.x-p.x,q.z-p.z)<8.01))continue;
      const score=(p.x-target[0])**2+(p.z-target[1])**2;
      if(!best||score<best.score)best={id,...p,w,d,yaw:stage.yaw,radius:r,score};
    }
    if(!best)throw Error('no v2b event anchor '+id);placed.push(best);
  }
  const by=Object.fromEntries(placed.map(({score,radius,...q})=>[q.id,q]));
  // L2 is an anchor only: the production D8 upper veranda already has a deck.
  const entry=NQ_PLAN.elements.L2,d8=NQ_PLAN.elements.D8;
  let [ea,eb]=d8.yard_face;const interior=mid(d8.poly);
  let dx=eb[0]-ea[0],dz=eb[1]-ea[1],length=Math.hypot(dx,dz),nx=-dz/length,nz=dx/length;
  if((interior[0]-ea[0])*nx+(interior[1]-ea[1])*nz>0){[ea,eb]=[eb,ea];dx=-dx;dz=-dz;nx=-nx;nz=-nz;}
  const along=entry.bayFromEast*length/d8.bays;
  const doors={...L.doors,L2:{x:ea[0]+dx/length*along-nx*entry.verandaInset,z:ea[1]+dz/length*along-nz*entry.verandaInset,
    y:NQ_PLAN.Y0+d8.upperFloor+.08,yaw:Math.atan2(nx,nz)*180/Math.PI,host:'D8',floor:entry.floor,bayFromEast:entry.bayFromEast}};

  const round=v=>typeof v==='number'?+v.toFixed(3):Array.isArray(v)?v.map(round):v&&typeof v==='object'?Object.fromEntries(Object.entries(v).map(([k,x])=>[k,round(x)])):v;
  return {poly:live.poly,site:round({groundY:2,gate,gateWalkways,sideGate,flagpole,mainWing,wingFaces,d1,doors,yard,stage,photo:by.photo,board:by.board,stalls:[by.stall_a,by.stall_b],plant:by.plant})};
}

async function main(argv) {
  const value=key=>argv[argv.indexOf(key)+1];
  if(argv.includes('--derive')) {
    const live=JSON.parse(await fs.readFile(value('--derive'),'utf8'));
    const data=deriveSite(live);
    const generated='export const POLY = deepFreeze('+JSON.stringify(data.poly,null,2)+');\nexport const SITE = deepFreeze('+JSON.stringify(data.site,null,2)+');';
    if(argv.includes('--write')){
      const file=path.join(ROOT,'js/nq/site.js'),old=await fs.readFile(file,'utf8');
      let helper=old.slice(old.indexOf('// Frames follow the raw boundary'));
      if(live.layout.version===4)helper=helper.replace(/export function inYard\(x,z,margin=0\) \{[\s\S]*$/,`export function inYard(x,z,margin=0) {
  if(!Number.isFinite(x)||!Number.isFinite(z)||!Number.isFinite(margin)||margin<0)return false;
  const P=SITE.yard.poly;let yes=false,d=Infinity;
  for(let i=0,j=P.length-1;i<P.length;j=i++){
    const a=P[j],b=P[i],dx=b[0]-a[0],dz=b[1]-a[1],t=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz)));
    d=Math.min(d,Math.hypot(x-a[0]-t*dx,z-a[1]-t*dz));
    if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])yes=!yes;
  }return (yes||d<1e-8)&&d>=margin-1e-8;
}
`);
      const head='// GENERATED by tools/nq/dump_site.mjs live capture + --derive --write.\n// Capture '+live.sourceSha+'; T'+live.tier+'; metres rounded to 0.001 m.\nfunction deepFreeze(v){if(v&&typeof v===\'object\'){Object.values(v).forEach(deepFreeze);Object.freeze(v);}return v;}\n';
      await fs.writeFile(file,head+generated+'\n\n'+helper);
      if(argv.includes('--mirror')){
        const dir=path.join(ROOT,'content/schoolpacks/thpt_ngo_quyen');
        const packFile=path.join(dir,'pack.json'),pack=JSON.parse(await fs.readFile(packFile,'utf8'));
        Object.assign(pack.legacy.site,{poly:data.poly,gate:data.site.gate,flagpole:data.site.flagpole,centre:data.site.yard.centre});
        pack.map.center=data.site.yard.centre;
        await fs.writeFile(packFile,JSON.stringify(pack,null,2)+'\n');
      }
      console.log(JSON.stringify({file,sourceSha:live.sourceSha,tier:live.tier}));
    }else console.log(generated);return;
  }
  if(!argv.includes('--live')||!argv.includes('--out')||!argv.includes('--tier'))throw new Error('use --live --tier N --out F or --derive F');
  const data=await captureLive(Number(value('--tier')));
  await fs.writeFile(value('--out'),JSON.stringify(data,null,2)+'\n');
  console.log(JSON.stringify({sourceSha:data.sourceSha,tier:data.tier,rings:data.rings.length,colliders:data.colliders.length}));
}
if(process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href===import.meta.url)main(process.argv.slice(2)).catch(e=>{console.error(e.message);process.exitCode=1;});
