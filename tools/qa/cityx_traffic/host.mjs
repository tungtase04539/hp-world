// E14 only: actual hardware, bounded servers/children, raw frames and camera data.
// CLI: node tools/qa/cityx_traffic/host.mjs --base BEFORE --root AFTER --views tools/qa/cityx_traffic/views.json --tiers 1,3 --hours 10,21 --frames 300 --pairs 5 --out OUT
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {gunzipSync,gzipSync} from 'node:zlib';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
const argv=process.argv.slice(2),opt=(k,d)=>{const i=argv.indexOf('--'+k);return i<0?d:argv[i+1];};
const base=path.resolve(opt('base','/work/e5-base')),root=path.resolve(opt('root',process.cwd())),out=path.resolve(opt('out','/work/evidence/e14/visual-perf'));
const tiers=opt('tiers','1,3').split(',').map(Number),hours=opt('hours','10,21').split(',').map(Number),frames=+opt('frames','300'),pairs=+opt('pairs','5');
const viewsFile=path.resolve(opt('views','tools/qa/cityx_traffic/views.json')),views=JSON.parse(fs.readFileSync(viewsFile));
if(JSON.stringify(tiers)!=='[1,3]'||JSON.stringify(hours)!=='[10,21]'||frames!==300||pairs!==5||views.views.length!==8)throw Error('E14 requires 8 views, tiers 1,3, hours 10,21, 300 frames and 5 pairs');
fs.mkdirSync(out,{recursive:true});const sha=b=>createHash('sha256').update(b).digest('hex');
const report={schema:'hp.e5.host/1',base,root,node:process.version,tiers,hours,frames,pairs,viewsSha:sha(fs.readFileSync(viewsFile)),views:[],routes:[],cold:[],pass:false};
const save=()=>fs.writeFileSync(path.join(out,'summary.json'),JSON.stringify(report,null,2));save();
const servers=[];let game=null;
function serve(dir,port){const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.css':'text/css','.gz':'application/gzip','.glb':'model/gltf-binary','.wasm':'application/wasm'};const server=http.createServer((req,res)=>{const rel=decodeURIComponent(new URL(req.url,'http://localhost').pathname).replace(/^\/+/,''),file=path.resolve(dir,rel);if(!file.startsWith(dir+path.sep)||!fs.statSync(file,{throwIfNoEntry:false})?.isFile()){res.writeHead(404).end('404');return;}res.writeHead(200,{'Content-Type':mime[path.extname(file)]||'application/octet-stream','Cache-Control':'no-store'});fs.createReadStream(file).pipe(res);});servers.push(server);return new Promise((resolve,reject)=>{server.once('error',reject);server.listen(port,'127.0.0.1',resolve);});}
const {openGame}=await import(pathToFileURL(path.join(root,'tools/qa/launch.mjs')));
const data=JSON.parse(gunzipSync(fs.readFileSync(path.join(root,'content/cityx/traffic.json.gz'))));
const {ROADS_DT}=await import(pathToFileURL(path.join(root,'js/mapdata.js')));
const routeDefinitions=['Lê Hồng Phong','Hồ Sen'].map(name=>{const ids=new Set(ROADS_DT.filter(r=>r.name?.includes(name)&&!r.name.includes('nội bộ')).map(r=>parseInt(r.id)));const edge=data.graph.edges.filter(e=>ids.has(e.osmId)&&e.L>80).sort((a,b)=>b.L-a.L)[0];if(!edge)throw Error('No E5a graph route for '+name);return {name,stableId:edge.key,edge:edge.id,dir:edge.oneway===2?1:0,from:5,to:Math.min(edge.L-5,300)};});
const position=(edge,dir,s)=>{const e=data.graph.edges[edge],u=dir?e.L-s:s;let k=0;while(k<e.cum.length-2&&e.cum[k+1]<u)k++;const t=(u-e.cum[k])/(e.cum[k+1]-e.cum[k]);return [e.xs[k]+t*(e.xs[k+1]-e.xs[k]),e.zs[k]+t*(e.zs[k+1]-e.zs[k])];};
async function boot(side,tier,on,extra={}){const g=await openGame({port:side==='before'?18241:18240,quality:tier===1?'lite':'full',start:false,viewport:{width:960,height:540},blockServiceWorkers:true,captureNetwork:true,extra:`&qaTier=${tier}&aq=0${on?'&cityx=1':''}`,...extra});game=g;if(g.tier!==tier||!/RTX 4060/.test(g.gpu))throw Error(`HOST_REQUIRED RTX 4060 T${tier}; actual ${g.gpu} T${g.tier}`);await g.pg.waitForFunction(()=>!document.getElementById('startBtn')?.classList.contains('loading'),null,{timeout:300000});await g.pg.evaluate(()=>{document.querySelector('#appearanceChoice [data-gender="male"]')?.click();const s=document.getElementById('mpSolo');if(s&&!s.disabled&&getComputedStyle(s).display!=='none')s.click();else document.getElementById('startBtn')?.click();});await g.pg.waitForFunction(()=>document.getElementById('titleScreen')?.classList.contains('hidden'),null,{timeout:120000});return g;}
async function setView(g,view,hour,on){await g.pg.evaluate(({view,hour})=>{const h=__hp;h.setTime(hour/24);h.teleport(view.x,view.z,view.heading||0,.1,8);const y=h.world.footSurfaceY(view.x,view.z,h.gh(view.x,view.z)),camera=h.camera.clone();camera.position.set(view.x,y+8,view.z);const target=view.lookAt||[view.x+Math.sin(view.heading||0)*35,view.z+Math.cos(view.heading||0)*35];camera.lookAt(target[0],y+3.5,target[1]);camera.updateMatrixWorld();h._aerialCam=camera;},{view,hour});if(on)await g.pg.waitForFunction(({x,z})=>(__hp.cityx?.stats?.().keys||[]).includes(`${Math.floor(x/450)},${Math.floor(z/450)}`),view,{timeout:180000});}
async function snapshot(g){return g.pg.evaluate(()=>{const h=__hp,c=h._aerialCam||h.camera,p=h.pState.pos,cy=h.cityx?.stats?.(),ct=h.world.cityxTraffic?.stats?.();return {tier:h.tier,gpu:h.gpu,position:p.toArray(),hours:h.dayNight.hours,weather:h.weather?.stats?.()||null,renderScale:h.renderer.getPixelRatio(),camera:{matrix:c.matrixWorld.toArray(),projection:c.projectionMatrix.toArray()},roadLevel:h.world.footSurfaceY(p.x,p.z,h.gh(p.x,p.z)),collisionTop:h.cityx?.topAt?.(p.x,p.z),cityx:cy,traffic:ct,coreCheck:h.traffic.check(),fleet:h.traffic.stats(),npc4:h.npc4?.check?.(),signalCalls:ct?.signalCalls};});}
async function frameSample(g,points){return g.pg.evaluate(({frames,points})=>new Promise((resolve,reject)=>{const h=__hp,scene=h.scene,old=scene.onAfterRender,samples=[],poses=[];let last=null;const timer=setTimeout(()=>{scene.onAfterRender=old;reject(Error('main-scene frame timeout'));},120000);scene.onAfterRender=function(...args){old?.apply(this,args);const now=performance.now();if(last!==null)samples.push(now-last);last=now;const i=samples.length;if(points?.length){const [x,z]=points[Math.min(points.length-1,i)];h.teleport(x,z,0,.1,8);delete h._aerialCam;}if(i===1||i===frames)poses.push({position:h.pState.pos.toArray(),camera:(h._aerialCam||h.camera).matrixWorld.toArray()});if(i>=frames){scene.onAfterRender=old;clearTimeout(timer);resolve({samples,poses});}};}),{frames,points});}
try{
  await serve(base,18241);await serve(root,18240);
  report.sources=Object.fromEntries([['before',base],['after',root]].map(([side,dir])=>[side,execFileSync('git',['rev-parse','HEAD'],{cwd:dir,encoding:'utf8'}).trim()]));
  for(const tier of tiers)for(const side of ['before','after'])for(const flag of [false,true]){
    const g=await boot(side,tier,flag);
    try{for(const hour of hours)for(const view of views.views){const row={side,tier,flag,hour,view};report.views.push(row);try{await setView(g,view,hour,flag);row.state=await snapshot(g);const file=path.join(out,`${side}-t${tier}-${flag?'on':'off'}-${hour}-${view.id}.png`);await g.pg.screenshot({path:file});row.image=file;}catch(e){row.error=String(e.stack);}row.errors=[...g.errors];save();}}finally{await g.close();game=null;}
  }
  for(const tier of tiers)for(const flag of [false,true])for(let pair=0;pair<pairs;pair++)for(const side of pair%2?['after','before']:['before','after']){
    const g=await boot(side,tier,flag);
    try{for(const route of routeDefinitions){const points=Array.from({length:frames+1},(_,i)=>position(route.edge,route.dir,route.from+(route.to-route.from)*i/frames));await setView(g,{x:points[0][0],z:points[0][1],heading:0},10,flag);const raw=await frameSample(g,points),sorted=[...raw.samples].sort((a,b)=>a-b),row={tier,flag,pair,side,route,state:await snapshot(g),median:sorted[Math.floor(sorted.length/2)],p95:sorted[Math.ceil(sorted.length*.95)-1],errors:[...g.errors],failedResponses:[...g.failedResponses]};const file=path.join(out,`route-t${tier}-${flag?'on':'off'}-${pair}-${side}-${route.edge}.json.gz`);fs.writeFileSync(file,gzipSync(JSON.stringify(raw)));row.raw=file;report.routes.push(row);save();}}finally{await g.close();game=null;}
  }
  for(const side of ['before','after'])for(let run=0;run<5;run++){
    const heap=[];let timer;const start=performance.now();
    const g=await boot(side,1,false,{viewport:{width:390,height:844},mobile:true,deviceScaleFactor:3,beforeNavigate:async pg=>{const cdp=await pg.context().newCDPSession(pg);await cdp.send('Performance.enable');timer=setInterval(()=>cdp.send('Performance.getMetrics').then(r=>{heap.push(r.metrics.find(v=>v.name==='JSHeapUsedSize')?.value||0);}).catch(()=>{}),100);}});
    clearInterval(timer);report.cold.push({side,run,startMs:performance.now()-start,peakHeap:Math.max(0,...heap),heap,state:await snapshot(g),errors:g.errors});await g.close();game=null;save();
  }
  const avg=(side,k)=>report.cold.filter(r=>r.side===side).reduce((s,r)=>s+r[k],0)/5;
  report.coldGate={heapRatio:avg('after','peakHeap')/avg('before','peakHeap'),startDeltaMs:avg('after','startMs')-avg('before','startMs')};
  report.coldGate.pass=report.coldGate.heapRatio<=1.05&&report.coldGate.startDeltaMs<=300;
  report.pending=['Three full seam corridors in both directions with identified agents; live retire/restore races; signal-head/control agreement and skin/contact visual review.'];
  report.pass=false; // Evidence collection cannot certify the pending owner review.
}catch(error){report.error=String(error.stack);}finally{await game?.close().catch(()=>{});for(const server of servers)server.close();save();console.log(JSON.stringify({pass:report.pass,views:report.views.length,routes:report.routes.length,cold:report.cold.length,error:report.error,pending:report.pending}));if(!report.pass)process.exitCode=1;}
