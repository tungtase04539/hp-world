// Routes and 64x36 sampler adapted from the supplied FUF evidence; no asset extraction.
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {execFileSync,spawn} from 'node:child_process';
import {pathToFileURL} from 'node:url';
import {staticServer} from './static.mjs';
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
function log(row,step,data={}) { row.log.push({step,...data}); console.log('LTSTADFP2_NATIVE '+row.tier+' '+step); }
async function ownedProcessProof(out,label) {
 const raw=execFileSync('/bin/ps',['-axo','pid=,ppid=,lstart='],{encoding:'utf8',timeout:5000});
 const table=new Map(raw.trim().split('\n').map(line=>{const m=line.trim().match(/^(\d+)\s+(\d+)\s+(.+)$/);return m?[+m[1],{pid:+m[1],ppid:+m[2],start:m[3]}]:[0,null];}));
 const rows=[];for(const item of table.values()){if(!item)continue;let parent=item.pid;const ancestry=[];while(table.has(parent)&&parent!==process.pid&&ancestry.length<100){ancestry.push(parent);parent=table.get(parent).ppid;}if(parent!==process.pid)continue;
  try {const cwd=execFileSync('/usr/sbin/lsof',['-a','-p',String(item.pid),'-d','cwd','-Fn'],{encoding:'utf8',timeout:5000}).split('\n').find(line=>line.startsWith('n'))?.slice(1);rows.push({...item,cwd,ancestry:[...ancestry,process.pid]});}catch{}
 }
 fs.writeFileSync(path.join(out,label+'-owned-processes.json'),JSON.stringify(rows,null,2)+'\n');return rows;
}
async function client(browser,web,game,tier,profile,row) {
 const phone=profile==='phone';
 const context=await browser.newContext({viewport:phone?{width:390,height:844}:{width:1920,height:1080},deviceScaleFactor:phone?3:1,hasTouch:phone,isMobile:phone,
  ...(phone?{userAgent:'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1'}:{}),serviceWorkers:'block'});
 const page=await context.newPage(),errors=[];page.setDefaultTimeout(90000);
 page.on('pageerror',error=>errors.push({type:'pageerror',message:error.message.slice(0,300)}));
 page.on('console',message=>{if(message.type()==='error')errors.push({type:'console',message:message.text().replace(/https?:\/\/[^\s]+/g,'URL').slice(0,300)});});
 await page.route('**/*',async route=>{const u=new URL(route.request().url());if(['127.0.0.1','localhost'].includes(u.hostname)||['data:','blob:'].includes(u.protocol))await route.continue();else await route.abort('blockedbyclient');});
 await page.addInitScript(()=>{let seed=0x5a17;Math.random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};});
 await page.goto(`http://127.0.0.1:${web.port}/index.html?qa=1&qaTier=${tier}&traffic=off&timefreeze=1&perfstatic=1&server=${encodeURIComponent(game.game)}`,{waitUntil:'domcontentloaded',timeout:120000});
 await page.waitForFunction(()=>window.__hp?.world&&!document.getElementById('startBtn')?.classList.contains('loading'),null,{timeout:120000});
 await page.evaluate(()=>{for(const d of document.querySelectorAll('dialog[open]'))d.close();document.querySelector('#appearanceChoice [data-gender="male"]')?.click();[...document.querySelectorAll('button')].find(b=>/Vẫn chơi màn hình dọc/.test(b.textContent))?.click();const solo=document.querySelector('#mpSolo');if(solo&&!solo.disabled&&solo.offsetWidth)solo.click();else document.querySelector('#startBtn').click();});
 await page.waitForFunction(()=>document.querySelector('#titleScreen')?.classList.contains('hidden'),null,{timeout:120000});
 await page.evaluate(async()=>{
  const h=window.__hp;h.teleport(626.5,739.7,0,.34,13);h.pinQuality(true);h.traffic.setEnabled(false);h.weather?.force('clear',true);h.setTime(.4);
  const input=await import('/js/input.js'),hooks=await import('/js/gamehooks.js');window.__ltstadb={input,hooks,game:null};hooks.on('frame',(_dt,_t,game)=>window.__ltstadb.game=game);
 });
 await page.waitForFunction(()=>window.__ltstadb.game&&window.__hp.world.lmProc?.seats?.svd_lachtray?.length);
 const info=await page.evaluate(()=>{const h=window.__hp,gl=h.renderer.getContext(),ext=gl.getExtension('WEBGL_debug_renderer_info');return{tier:h.tier,gpu:h.gpu,renderer:gl.getParameter(ext?ext.UNMASKED_RENDERER_WEBGL:gl.RENDERER),viewport:{width:innerWidth,height:innerHeight,dpr:devicePixelRatio,touch:navigator.maxTouchPoints},n1:h.player.n1Status?.()};});
 assert.equal(info.tier,tier);assert.match(info.renderer,/Metal/);assert.doesNotMatch(info.renderer,/SwiftShader|llvmpipe|software/i);row.client=info;
 return{context,page,errors,profile};
}
async function walk(client,points,row,label){
 await client.page.bringToFront();
 const result=await client.page.evaluate(async({points,label})=>{
  const hp=window.__hp,qa=window.__ltstadb,input=qa.input.input;qa.camera=null;
  return new Promise((resolve,reject)=>{
   let index=0,bestDistance=Infinity,lastProgress=performance.now(),frames=0;const started=performance.now(),trace=[];
   const timeout=setTimeout(()=>finish(Error('walk timeout '+label+' '+JSON.stringify({index,frames,pos:{x:hp.pState.pos.x,y:hp.pState.pos.y,z:hp.pState.pos.z}}))),240000);
   function finish(error){clearTimeout(timeout);off();input.forward=0;input.right=0;if(error)reject(error);else resolve({label,frames,ms:performance.now()-started,trace,pos:{x:hp.pState.pos.x,y:hp.pState.pos.y,z:hp.pState.pos.z}});}
   const off=qa.hooks.on('frame',(dt)=>{
    const p=hp.pState.pos;if(index>=points.length){finish();return;}
    const q=points[index],dx=q[0]-p.x,dz=q[1]-p.z,d=Math.hypot(dx,dz);frames++;
    if(d<.12){trace.push({point:index,x:p.x,y:p.y,z:p.z});index++;bestDistance=Infinity;lastProgress=performance.now();input.forward=0;input.right=0;return;}
    if(d<bestDistance-.02){bestDistance=d;lastProgress=performance.now();}
    if(performance.now()-lastProgress>6000){finish(Error('walk blocked '+label+' waypoint='+index+' pos='+JSON.stringify({x:p.x,y:p.y,z:p.z})+' target='+q));return;}
    // Camera yaw was set to zero at the gate. These are real input axes;
    // main.js performs tryMove, deck stepping, gravity and collision itself.
    const magnitude=Math.min(1,d/.18),yaw=qa.game.cam.yaw;input.forward=-(dx*Math.sin(yaw)+dz*Math.cos(yaw))/d*magnitude;input.right=(dx*Math.cos(yaw)-dz*Math.sin(yaw))/d*magnitude;input.run=false;
   });
  });
 },{points,label});log(row,'walk',result);
}
async function groundRoute(client,target,row){
 await client.page.bringToFront();
 const route=await client.page.evaluate(async target=>{
  const hp=window.__hp,start={x:hp.pState.pos.x,z:hp.pState.pos.z},step=.35;
  const x0=Math.min(start.x,target[0])-40,z0=Math.min(start.z,target[1])-40;
  const nx=Math.ceil((Math.abs(start.x-target[0])+80)/step)+1,nz=Math.ceil((Math.abs(start.z-target[1])+80)/step)+1;
  const state=new Uint8Array(nx*nz),parent=new Int32Array(nx*nz).fill(-1),cost=new Float32Array(nx*nz).fill(Infinity),heap=[];
  const ix=Math.round((start.x-x0)/step),iz=Math.round((start.z-z0)/step),first=iz*nx+ix;
  const tx=Math.round((target[0]-x0)/step),tz=Math.round((target[1]-z0)/step),last=tz*nx+tx;
  const push=(index,score)=>{let i=heap.length;heap.push({index,score});while(i){const p=(i-1)>>1;if(heap[p].score<=score)break;heap[i]=heap[p];i=p;}heap[i]={index,score};};
  const pop=()=>{const first=heap[0],tail=heap.pop();if(heap.length){let i=0;while(i*2+1<heap.length){let j=i*2+1;if(j+1<heap.length&&heap[j+1].score<heap[j].score)j++;if(heap[j].score>=tail.score)break;heap[i]=heap[j];i=j;}heap[i]=tail;}return first.index;};
  const heuristic=(x,z)=>Math.abs(x-tx)+Math.abs(z-tz);
  const free=index=>{
   if(state[index])return state[index]===1;
   const x=x0+(index%nx)*step,z=z0+Math.floor(index/nx)*step,y=hp.world.surfaceY(x,z,2);
   if(Math.abs(y-2)>.1){state[index]=2;return false;}
   const p={x,y,z};hp.world.resolveCollisions(p,.56);hp.traffic.pushOut(p,.56);hp.world.decks.pushOutBelow(p,.56);
   state[index]=Math.hypot(p.x-x,p.z-z)<.001?1:2;return state[index]===1;
  };
  cost[first]=0;push(first,heuristic(ix,iz));let visited=0,found=false;
  while(heap.length){const index=pop();if(state[index]===3)continue;state[index]=3;visited++;if(index===last){found=true;break;}
   const x=index%nx,z=Math.floor(index/nx);
   for(const[dx,dz]of [[1,0],[-1,0],[0,1],[0,-1]]){const ax=x+dx,az=z+dz;if(ax<0||az<0||ax>=nx||az>=nz)continue;const next=az*nx+ax;if(state[next]===3||!free(next)||cost[next]<=cost[index]+1)continue;cost[next]=cost[index]+1;parent[next]=index;push(next,cost[next]+heuristic(ax,az));}
   if(visited%2000===0)await new Promise(r=>setTimeout(r,0));
  }
  if(!found)throw Error('actual world ground route disconnected: '+JSON.stringify({start,target,visited}));
  const nodes=[];for(let at=last;at!==first;at=parent[at]){if(at<0)throw Error('route parent');nodes.push([x0+(at%nx)*step,z0+Math.floor(at/nx)*step]);}nodes.reverse();
  const points=[];for(let i=0;i<nodes.length;i++){const a=nodes[i-1],b=nodes[i],c=nodes[i+1];if(!a||!c||Math.abs((b[0]-a[0])*(c[1]-b[1])-(b[1]-a[1])*(c[0]-b[0]))>1e-8)points.push(b);}points.push(target);
  return {visited,step,points};
 },target);log(row,'actual-ground-route',route);return route.points;
}
async function routes(A){return A.page.evaluate(async()=>{
 const {terraces,seats}=await import('/js/lm/svd_lachtray.js');
 const point=(t,u,d)=>{const f=t.frame,c=Math.cos(f.th),s=Math.sin(f.th);return [f.ox+u*c+d*s,f.oz-u*s+d*c];};
 const result={};
 for(const name of ['W','E']){
  const t=terraces.find(t=>t.id===name),stair=t.stairs[Math.floor(t.stairs.length/2)],u=(stair.u0+stair.u1)/2;
  const topY=Math.max(...seats.filter(r=>r.stand===name).map(r=>r.y));
  const candidates=[];
  for(const r of seats.filter(r=>r.stand===name)){
   const dx=r.b[0]-r.a[0],dz=r.b[1]-r.a[1],len=Math.hypot(dx,dz);
   for(let i=0;i<=Math.floor((len+1e-8)/r.pitch);i++){const f=i*r.pitch/len,x=r.a[0]+dx*f,z=r.a[1]+dz*f,lx=(x-t.frame.ox)*Math.cos(t.frame.th)-(z-t.frame.oz)*Math.sin(t.frame.th),depth=(x-t.frame.ox)*Math.sin(t.frame.th)+(z-t.frame.oz)*Math.cos(t.frame.th);candidates.push({x,z,y:r.y,yaw:r.yaw,distance:Math.abs(lx-u),u:lx,depth});}
  }
  const slot=candidates.filter(s=>Math.abs(s.y-topY)<.01).sort((a,b)=>a.distance-b.distance)[0],track=point(t,u,t.rows[0].d0-2);
  const path=slot=>[track,point(t,u,slot.depth),[slot.x,slot.z]],down=slot=>[point(t,u,slot.depth),track];
  result[name]={slot,track,up:path(slot),down:down(slot)};
  if(name==='W'){
   const columns=[];for(let at=t.u0+3;at<t.u1-2;at+=16)columns.push(point(t,at,t.rows.at(-1).d1-.35));
   const near=candidates.filter(s=>s.y===topY&&Math.hypot(s.x-slot.x,s.z-slot.z)>8).map(s=>({...s,columnDistance:Math.min(...columns.map(p=>Math.hypot(s.x-p[0],s.z-p[1])))})).sort((a,b)=>a.columnDistance-b.columnDistance)[0];
   const midY=candidates.map(s=>s.y).sort((a,b)=>Math.abs(a-7.8)-Math.abs(b-7.8))[0],mid=candidates.filter(s=>s.y===midY).sort((a,b)=>a.distance-b.distance)[0];
   result.near={slot:near,fromCentre:[[near.x,near.z]],toCentre:[[slot.x,slot.z]]};
   result.mid={slot:mid,fromCentre:[point(t,u,slot.depth),point(t,u,mid.depth),[mid.x,mid.z]],down:down(mid)};
  }
 }
 return result;
});}// Sample in the production frame hook BEFORE render. 'rendered' restores near;
// reading __hp.camera between frames would certify the wrong projection.
async function metrics(A,row,label,out) {
 const result=await A.page.evaluate(async()=>{
  const fixture=await(await fetch('/tests/fixtures/ltstada/stadium_osm.json')).json();
  const pitch=fixture.game_xz.find(way=>way.id===242712123).xz;
  return new Promise(resolve=>{
   const off=window.__ltstadb.hooks.on('frame',()=>{off();
    const h=window.__hp,T=h.THREE,camera=h.camera,origin=camera.position;
    const inside=(ring,x,z)=>{let yes=false;for(let i=0,j=ring.length-1;i<ring.length;j=i++){const a=ring[j],b=ring[i];if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])yes=!yes;}return yes;};
    const meshes=[];h.scene.traverse(o=>{if(o.isMesh&&/^lmp_svd_lachtray/.test(o.name))meshes.push(o);});
    if(!meshes.length)throw Error('actual stadium meshes missing');
    const targets=[...meshes,h.player.group];camera.updateMatrixWorld(true);for(const m of targets)m.updateMatrixWorld(true);
    const visible=o=>{for(let p=o;p;p=p.parent)if(!p.visible)return false;return true;};
    const rc=new T.Raycaster(),ndc=new T.Vector2(),grid=[];let potential=0,clear=0,ignoredHiddenSelf=0,avatarHits=0;
    for(let y=0;y<36;y++)for(let x=0;x<64;x++){
     ndc.set((x+.5)/64*2-1,1-(y+.5)/36*2);rc.setFromCamera(ndc,camera);rc.far=1000;
     const dir=rc.ray.direction,s=(2-origin.y)/dir.y;
     const isPotential=s>0&&s<1000&&inside(pitch,origin.x+dir.x*s,origin.z+dir.z*s);
     const raw=rc.intersectObjects(targets,true),stacks=[];let first=null;
     for(const hit of raw){let self=false;for(let p=hit.object;p;p=p.parent)if(p===h.player.group)self=true;
      const ignored=self&&!visible(hit.object);if(ignored)ignoredHiddenSelf++;
      stacks.push({name:hit.object.name,id:hit.object.id,face:hit.faceIndex,distance:hit.distance,point:hit.point.toArray(),self,ignored});
      if(!first&&!ignored)first={distance:hit.distance,self};
     }
     const pitchClear=isPotential&&(!first||first.distance>=s-.001);
     if(isPotential)potential++;if(pitchClear)clear++;if(first?.self)avatarHits++;
     grid.push({x,y,s,potential:isPotential,clear:pitchClear,origin:rc.ray.origin.toArray(),direction:dir.toArray(),stacks});
    }
    const aim=new T.Vector3(727.33,2,627.805).sub(origin).normalize();
    const aimDeg=camera.getWorldDirection(new T.Vector3()).angleTo(aim)*180/Math.PI;
    resolve({tier:h.tier,gpu:h.gpu,grid,clear,potential,pitchFrac:clear/2304,clearPotential:potential?clear/potential:0,aimDeg,ignoredHiddenSelf,avatarHits,
     near:camera.near,fov:camera.fov,aspect:camera.aspect,far:camera.far,camera:origin.toArray(),matrix:camera.matrixWorld.toArray(),projection:camera.projectionMatrix.toArray(),inverse:camera.projectionMatrixInverse.toArray(),pos:h.pState.pos.toArray(),sit:h.pState.sit,cam:{...window.__ltstadb.game.cam},stadium:meshes.map(m=>({name:m.name,matrix:m.matrixWorld.toArray(),vertices:m.geometry.attributes.position.count,index:m.geometry.index?.count}))});
   });
  });
 });
 Object.assign(result,{label,profile:A.profile});
 const directory=path.join(out,row.phase);fs.mkdirSync(directory,{recursive:true});
 const stem=`T${row.tier}-${A.profile}-${label}`,png=path.join(directory,stem+'.png');
 await A.page.screenshot({path:png});const bytes=fs.readFileSync(png);
 result.png={file:png,sha256:createHash('sha256').update(bytes).digest('hex'),width:bytes.readUInt32BE(16),height:bytes.readUInt32BE(20)};
 if(A.profile==='phone'){assert.equal(result.png.width,1170);assert.equal(result.png.height,2532);}
 fs.writeFileSync(path.join(directory,stem+'.json'),JSON.stringify(result,null,2)+'\n');
 row.shots.push({...result,grid:undefined});log(row,'sample',{label,pitchFrac:result.pitchFrac,clearPotential:result.clearPotential,aimDeg:result.aimDeg});return result;
}
export async function runNative({repo,out,phase,report,write}) {
 const {acquireGpu,gpuChromeArgs}=await import(pathToFileURL(path.join(repo,'tools/qa/gpulock.mjs')));
 const {PW_URL}=await import(pathToFileURL(path.join(repo,'tools/qa/pw.mjs'))),{chromium}=await import(PW_URL);
 const {bootTestServer}=await import(pathToFileURL(path.join(repo,'server/test/helpers/client.mjs')));
 let release,browser,web,game;
 try {
  release=await acquireGpu('LTSTADFP2 native stand camera',1200000);
  web=await staticServer(repo,out);game=await bootTestServer({INVITE_REQUIRED:'false',DATA_DIR:path.join(out,phase+'-data')});
  browser=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true,args:[...gpuChromeArgs(),'--use-angle=metal','--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows']});
  await ownedProcessProof(out,phase);
  for(const tier of [3,1])for(const profile of ['pc','phone']){
   const row={phase,tier,profile,log:[],shots:[],ok:false};report.runs.push(row);write(phase+'.json',report);let A;
   try{
    A=await client(browser,web,game,tier,profile,row);const r=await routes(A);row.routes=r;assert.ok(r.near.slot.columnDistance<=3);
    await walk(A,await groundRoute(A,[727.33,627.805],row),row,'gate-to-pitch');await walk(A,r.W.up,row,'W-climb-top');
    for(const[label,points]of [['W-top-centre',[]],['W-top-column',r.near.fromCentre]]){
     if(points.length)await walk(A,points,row,label);
     await A.page.evaluate(()=>window.__ltstadb.input.pressInteract());await A.page.waitForFunction(()=>window.__hp.pState.sit);await metrics(A,row,label,out);
     await A.page.evaluate(()=>window.__ltstadb.input.pressInteract());await A.page.waitForFunction(()=>!window.__hp.pState.sit);
    }
    row.errors=A.errors;row.ok=A.errors.length===0;
   }catch(error){row.error=error.message;}finally{await A?.context.close();write(phase+'.json',report);}
  }
  report.ok=report.runs.length===4&&report.runs.every(row=>row.ok);
  report.accepted=false;report.remaining=['A2 look/modes/exits/night/contrast','A3 whole-range near clearance and hidden-self GPU cross-check','A4 exact matched RGBA and BASE/BASE controls','A5 three paired600-frame performance repetitions'];
 }catch(error){report.error=error.message;}
 finally{await browser?.close();await game?.app.stop();await web?.close();release?.();report.finished=new Date().toISOString();write(phase+'.json',report);}
 if(!report.ok)process.exitCode=1;
}
export async function runDiag({repo,out,report,write}) {
 const {acquireGpu}=await import(pathToFileURL(path.join(repo,'tools/qa/gpulock.mjs')));let release,web;
 try{release=await acquireGpu('LTSTADFP2 diag full/lite',1200000);web=await staticServer(repo,out);report.commands=[];
  for(const quality of ['full','lite']){
   const args=[path.join(out,'deadline.mjs'),'300',process.execPath,path.join(repo,'tools/diag.mjs'),'--port',String(web.port),'--quality',quality];
   const stream=fs.openSync(path.join(out,'diag-'+quality+'.log'),'w');
   const code=await new Promise((resolve,reject)=>{const child=spawn(process.execPath,args,{cwd:repo,env:{...process.env,TMPDIR:path.join(out,'tmp'),HPW_DEBUG_DIR:out},stdio:['ignore',stream,stream]});child.on('error',reject);child.on('exit',resolve);});fs.closeSync(stream);report.commands.push({argv:[process.execPath,...args],exit:code});
  }
  report.ok=report.commands.every(command=>command.exit===0);
 }catch(error){report.error=error.message;}finally{await web?.close();release?.();report.finished=new Date().toISOString();write('diag.json',report);}
 if(!report.ok)process.exitCode=1;
}
