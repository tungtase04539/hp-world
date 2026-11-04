// J10 evidence: real Chrome, one gpulock reservation per fresh browser.
// Positions/cameras are explicit QA fixtures; no production files are rewritten.
import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import os from 'node:os';
import {createRequire} from 'node:module';
import {openGame,args} from './launch.mjs';

const A=args(),mode=A.get('mode','shots'),variant=A.get('variant','after');
const out=path.resolve(A.get('out','C:/Users/Admin/hp-world-work/jobs-out/J10'));
const port=+A.get('port','18120'),tier=+A.get('tier','2');
if(!Number.isInteger(port)||!((port>=18120&&port<=18139)||(port>=18240&&port<=18259)))throw Error('J10 requires port 18120..18139 or 18240..18259');
if(!Number.isInteger(tier)||tier<0||tier>3)throw Error('TIER must be 0..3');
const runtime=['horizon_city','cityx_handoff','cityx_materials'];
const routes=[
  {id:'ho-sen',name:'Pho Ho Sen',cell:[0,6],a:[10,1512],b:[118,2393]},
  {id:'le-hong-phong',name:'Le Hong Phong',cell:[6,0],a:[1477,-376],b:[2163,538]},
  {id:'to-hieu',name:'To Hieu',cell:[-4,3],a:[-121.6,700.9],b:[-1010.3,884.3]},
];
if(A.get('targets','')==='active'){
  routes[0].cell=[1,5];routes[1].cell=[3,1];
}
const captureName=v=>A.get('targets','')==='active'?`active-${v}`:v;
const seams=[
  {id:'ho-sen',a:[10,1512],b:[118,2393]},
  {id:'le-hong-phong',a:[1477,-376],b:[2163,538]},
  {id:'ton-duc-thang',a:[-1575,994],b:[-1666,1013]},
];
fs.mkdirSync(out,{recursive:true});
const sourceHash=(v='after')=>createHash('sha256').update(runtime.map(n=>fs.readFileSync(v==='before'?path.join(out,'base','js',n+'.js'):`js/${n}.js`)).join('\n')).digest('hex');
const write=(name,value)=>fs.writeFileSync(path.join(out,name),JSON.stringify(value,null,2)+'\n');
const distance=(p,c)=>Math.hypot(Math.max(c[0]*450-p[0],0,p[0]-(c[0]+1)*450),Math.max(c[1]*450-p[1],0,p[1]-(c[1]+1)*450));
function along(route,d){
  let lo=0,hi=1;
  for(let i=0;i<48;i++){
    const t=(lo+hi)/2,p=route.a.map((v,k)=>v+(route.b[k]-v)*t);
    if(distance(p,route.cell)>d)lo=t;else hi=t;
  }
  const t=(lo+hi)/2,p=route.a.map((v,k)=>v+(route.b[k]-v)*t);
  if(Math.abs(distance(p,route.cell)-d)>.001)throw Error(`Route does not reach ${d} m: ${route.id}`);
  return {x:p[0],z:p[1],dx:route.b[0]-route.a[0],dz:route.b[1]-route.a[1],distance:d};
}
async function open(v=variant,t=tier,flag=true,identity=false){
  const g=await openGame({port,quality:'auto',seed:314159,blockServiceWorkers:true,captureNetwork:true,
    initialStorage:{'hp3d.coach.enabled':'false'},
    extra:`&qaTier=${t}${flag?'&cityx=1':''}&assetsrc=local&weather=clear&time=13.2&timefreeze=1&server=off`,
    beforeNavigate:async p=>{
      if(v==='before')for(const n of runtime)await p.route(`**/js/${n}.js`,r=>r.fulfill({status:200,contentType:'text/javascript',body:fs.readFileSync(path.join(out,'base','js',n+'.js'))}));
      if(identity)await p.route('**/js/citygen.js',async r=>{
        const response=await r.fetch(),s=await response.text(),needle='const freeArr = function () { this.array = null; };';
        if(!s.includes(needle))throw Error('Geometry observer no longer matches');
        await r.fulfill({response,body:s.replace(needle,'const freeArr = function () { (globalThis.__cityxUploadedDigests ||= new WeakMap()).set(this,crypto.subtle.digest("SHA-256",new Uint8Array(this.array.buffer,this.array.byteOffset,this.array.byteLength))); this.array = null; };')});
      });
    }});
  try{
    if(!g.hpReadyMs)throw Error('Game did not boot');
    if(g.tier!==t||!/RTX 4060/.test(g.gpu))throw Error(`Wrong device: ${g.tier} / ${g.gpu}`);
    if(flag)await g.pg.waitForFunction(()=>__hp.cityx||__hp.cityxError,null,{timeout:60000});
    await g.pg.evaluate(()=>{for(const d of document.querySelectorAll('dialog[open]'))d.close();document.querySelector('[data-coach="resident.later"]')?.click();});
    console.log(JSON.stringify({event:'browser',variant:v,tier:g.tier,gpu:g.gpu,url:g.pg.url(),camera:await g.pg.evaluate(()=>__hp.camera.position.toArray()),mode}));
    return g;
  }catch(e){await g.close();throw e;}
}
async function place(g,p,night=false){
  return g.pg.evaluate(({p,night})=>{
    const h=__hp;h.aerialOff();h.camOcclusion(false);h.setTime(night?.9:.55);
    const y=Math.max(h.gh(p.x,p.z),h.cityx?.topAt(p.x,p.z)||0);
    h.teleport(p.x,p.z,Math.atan2(-p.dx,-p.dz),0,.1);
    h.pState.pos.set(p.x,y,p.z);h.pState.vy=0;
    h.camera.position.set(p.x,y+1.6,p.z);h.camera.lookAt(p.x+p.dx,y+1.6,p.z+p.dz);h.camera.updateMatrixWorld(true);
    h._aerialCam=h.camera;
    return {position:h.camera.position.toArray(),ground:y,eyeHeight:1.6};
  },{p,night});
}
async function snap(g){return g.pg.evaluate(()=>new Promise(resolve=>{
  const h=__hp,previous=h.scene.onAfterRender,rows=[];
  h.scene.onAfterRender=function(...args){
    previous.apply(this,args);rows.push({...h.renderer.info.render});if(rows.length<3)return;h.scene.onAfterRender=previous;
    const med=k=>rows.map(r=>r[k]).sort((a,b)=>a-b)[1];
    resolve({tier:h.tier,gpu:h.gpu,url:location.href,position:h.pState.pos.toArray(),camera:{eye:h.camera.position.toArray(),direction:h.camera.getWorldDirection(new h.THREE.Vector3()).toArray(),fov:h.camera.fov},cityx:h.cityx?.stats(),cityxError:h.cityxError||null,hlod:h.horizonCity.stats(),render:{calls:med('calls'),triangles:med('triangles'),points:med('points')},renderSource:'median of 3 main-scene onAfterRender, before compositor final pass'});
  };
}));}
async function stable(g,ms=3500){await g.pg.waitForTimeout(ms);}
function evidence(g){return {errors:g.errors,failedResponses:g.failedResponses,networkFailures:g.networkFailures.map(e=>({path:new URL(e.url).pathname,error:e.error}))};}

async function shots(){
  const name=captureName(variant),dir=path.join(out,name);fs.mkdirSync(dir,{recursive:true});
  const result={variant,revision:execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),sourceHash:sourceHash(variant),routes,frames:[],seams:[],rides:[],fixture:'Street cameras 1.6 m above actual ground. Cell-edge distance 800 -> 600 m, 25 m steps. Fixed 13:12 / 21:36 clear skies. Pose fixtures, normal streaming and render loop. Ride is a camera rail at 12 m/s; performance is measured separately.'};
  const g=await open();
  try{
    await stable(g,8000);await g.cleanUI();
    await g.pg.addStyleTag({content:'body > :not(#scene){visibility:hidden !important}'});
    if(mode==='probe'){
      result.probe=await g.pg.evaluate(()=>({playerKeys:Object.keys(__hp.player),worldKeys:Object.keys(__hp.world),size:[innerWidth,innerHeight],cityx:__hp.cityx.stats(),hlod:__hp.horizonCity.stats()}));
    }
    for(const route of routes)for(const night of [false,true]){
      const rows=[];
      for(let d=800;d>=600;d-=25){
        const p=along(route,d),camera=await place(g,p,night);await stable(g,d===800?7000:2500);
        const file=`${route.id}-${night?'night':'day'}-${d}.png`;
        await g.pg.screenshot({path:path.join(dir,file)});const row={route:route.id,night,d,file,camera,...await snap(g)};
        rows.push(row);result.frames.push(row);write(`${name}.json`,result);
        console.log(JSON.stringify({event:'frame',file,keys:row.cityx?.keys,cost:row.cityx?.residentCost}));
        if(mode==='probe')break;
      }
      if(mode==='probe')continue;
      await place(g,along(route,800),night);await stable(g,7000);
      const start=along(route,800),end=along(route,600),length=Math.hypot(end.x-start.x,end.z-start.z);
      await g.pg.evaluate(({start,end,length})=>{
        const h=__hp,begin=performance.now(),s={begin,length,speed:12,finished:false,samples:[]};window.__j10Ride=s;
        s.off=h.hooks.on('frame',()=>{
          const t=Math.min(1,(performance.now()-begin)/1000*12/length),x=start.x+(end.x-start.x)*t,z=start.z+(end.z-start.z)*t;
          const y=Math.max(h.gh(x,z),h.cityx?.topAt(x,z)||0);
          h.pState.pos.set(x,y,z);h.camera.position.set(x,y+1.6,z);h.camera.lookAt(x+start.dx,y+1.6,z+start.dz);h.camera.updateMatrixWorld(true);
          if(t===1){s.finished=true;s.off();}
        });
      },{start,end,length});
      const ride={route:route.id,night,speed:12,length,frames:[]};
      let i=0;
      do{
        const file=`ride-${route.id}-${night?'night':'day'}-${String(i++).padStart(3,'0')}.png`;
        await g.pg.screenshot({path:path.join(dir,file)});
        ride.frames.push({file,...await snap(g)});await stable(g,450);
      }while(!await g.pg.evaluate(()=>__j10Ride.finished));
      result.rides.push(ride);write(`${name}.json`,result);
    }
    for(const seam of seams)for(const night of [false,true])for(const offset of [-12,12]){
      let lo=0,hi=1;for(let i=0;i<48;i++){const t=(lo+hi)/2,p=seam.a.map((v,k)=>v+(seam.b[k]-v)*t);if(Math.hypot(...p)<1849+offset)lo=t;else hi=t;}
      const t=(lo+hi)/2,p={x:seam.a[0]+(seam.b[0]-seam.a[0])*t,z:seam.a[1]+(seam.b[1]-seam.a[1])*t,dx:(seam.b[0]-seam.a[0])*(offset<0?1:-1),dz:(seam.b[1]-seam.a[1])*(offset<0?1:-1)};
      await place(g,p,night);await stable(g,6000);
      const file=`seam-${seam.id}-${night?'night':'day'}-${offset<0?'out':'in'}.png`;
      await g.pg.screenshot({path:path.join(dir,file)});result.seams.push({file,seam:seam.id,night,offset,...await snap(g)});write(`${name}.json`,result);
    }
  }finally{Object.assign(result,evidence(g));write(`${name}.json`,result);await g.close();}
  if(result.errors.length||result.frames.some(f=>f.cityxError||f.hlod.errors.length||f.cityx.errors.length))process.exitCode=1;
}

const cpuTimes=()=>os.cpus().reduce((a,c)=>({idle:a.idle+c.times.idle,total:a.total+Object.values(c.times).reduce((x,y)=>x+y,0)}),{idle:0,total:0});
async function perf(){
  const file=A.get('file','perf.json'),report={sourceHash:sourceHash(),base:JSON.parse(fs.readFileSync(path.join(out,'base.json'))).revision,
    method:'Five adjacent alternating AB/BA pairs per tier, fresh RTX4060 browsers, fixed seed/weather/clock, visible HUD. Three street camera rails at 12 m/s. Completed main-scene renders, not RAF or composer passes. All attempts retained; no FPS/CPU exclusions.',runs:[]};
  if(A.has('resume'))Object.assign(report,JSON.parse(fs.readFileSync(path.join(out,file))));
  if(report.sourceHash!==sourceHash())throw Error('Resume source mismatch');
  for(const t of A.get('tiers','2,3').split(',').map(Number))for(let pair=0;pair<+A.get('pairs','5');pair++)for(const v of pair%2?['after','before']:['before','after']){
    const id=`t${t}-p${pair}-${v}`;if(report.runs.some(r=>r.id===id&&r.done))continue;
    const row={id,tier:t,pair,variant:v,at:new Date().toISOString(),scenes:[]};report.runs.push(row);write(file,report);
    const cpu0=cpuTimes(),g=await open(v,t);
    try{
      row.gpu=g.gpu;row.actualTier=g.tier;row.url=g.pg.url();await stable(g,10000);
      for(const route of routes){
        const start=along(route,800),end=along(route,600),length=Math.hypot(end.x-start.x,end.z-start.z);
        await place(g,start);await stable(g,8000);
        const measure=await g.pg.evaluate(async({start,end,length})=>{
          const h=__hp,previous=h.scene.onAfterRender,s={intervals:[],calls:[],triangles:[],samples:[]},begin=performance.now();let last=null,lastSample=-1;
          const off=h.hooks.on('frame',()=>{
            const t=Math.min(1,(performance.now()-begin)/1000*12/length),x=start.x+(end.x-start.x)*t,z=start.z+(end.z-start.z)*t;
            const y=h.gh(x,z);h.pState.pos.set(x,y,z);h.camera.position.set(x,y+1.6,z);h.camera.lookAt(x+start.dx,y+1.6,z+start.dz);h.camera.updateMatrixWorld(true);
          });
          h.scene.onAfterRender=function(...a){
            previous.apply(this,a);const now=performance.now();if(last!==null)s.intervals.push(now-last);last=now;
            s.calls.push(h.renderer.info.render.calls);s.triangles.push(h.renderer.info.render.triangles);
            if(now-lastSample>500){s.samples.push({time:now-begin,cityx:h.cityx?.stats(),camera:h.camera.position.toArray()});lastSample=now;}
          };
          try{await new Promise(r=>setTimeout(r,Math.max(20000,length/12*1000)));}
          finally{off();h.scene.onAfterRender=previous;}
          return s;
        },{start,end,length});
        row.scenes.push({route:route.id,tier:g.tier,gpu:g.gpu,url:g.pg.url(),camera:{start,end,eyeHeight:1.6},...measure});write(file,report);
      }
      const intervals=row.scenes.flatMap(s=>s.intervals).sort((a,b)=>a-b),mean=intervals.reduce((a,b)=>a+b,0)/intervals.length;
      row.fps=1000/mean;row.p95=intervals[Math.floor(intervals.length*.95)];row.frames=intervals.length;
      row.callsMax=Math.max(...row.scenes.flatMap(s=>s.calls));row.trianglesMax=Math.max(...row.scenes.flatMap(s=>s.triangles));
      const cpu1=cpuTimes();row.hostCpu=100*(1-(cpu1.idle-cpu0.idle)/(cpu1.total-cpu0.total));row.done=true;
      console.log(JSON.stringify({id,tier:g.tier,gpu:g.gpu,url:g.pg.url(),camera:row.scenes.map(s=>s.camera),fps:row.fps,p95:row.p95,cpu:row.hostCpu}));
    }catch(e){row.failure=e.stack;throw e;}
    finally{Object.assign(row,evidence(g));write(file,report);await g.close();}
    if(row.errors.length)throw Error(`Browser errors in ${id}`);
  }
}

async function identity(){
  const record=A.has('record'),file=A.get('file',record?'flag-off-record.json':'flag-off.json');
  if(record&&variant!=='after')throw Error('--record requires --variant after');
  const expected=record?null:JSON.parse(fs.readFileSync(new URL('./cityx_flagoff_expected.json',import.meta.url)));
  const result={sourceCommit:A.get('source-commit',execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim()),record,expected,runs:[],pass:true};
  for(const t of A.get('tiers','2,3').split(',').map(Number))for(const v of record?['after']:['before','after']){
    const g=await open(v,t,false,true),row={tier:g.tier,gpu:g.gpu,variant:v,sourceHash:sourceHash(v)};
    try{
      await stable(g,10000);
      await g.pg.evaluate(()=>__hp.teleport(0,0,.35,.35,25));await stable(g,5000);
      row.geometry=await g.pg.evaluate(async()=>{
        const h=__hp,hex=b=>[...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join(''),meshes=[],rows=[];
        h.scene.traverse(o=>{if(o.isMesh&&/^(roads_|sidewalk_|fab_main_|ground_local$|ground_mid$)/.test(o.name))meshes.push(o);});
        for(const o of meshes.sort((a,b)=>a.name.localeCompare(b.name))){
          const attrs={...o.geometry.attributes,...(o.geometry.index?{index:o.geometry.index}:{})},parts=[];
          for(const k of Object.keys(attrs).sort()){
            const a=attrs[k],v=a.array&&new Uint8Array(a.array.buffer,a.array.byteOffset,a.array.byteLength),digest=v?crypto.subtle.digest('SHA-256',v):globalThis.__cityxUploadedDigests?.get(a);
            if(!digest)throw Error(`Missing uploaded geometry digest: ${o.name}/${k}`);parts.push([k,a.itemSize,a.count,a.normalized,hex(await digest)]);
          }
          rows.push([o.name,o.geometry.drawRange,parts]);
        }
        const table={};
        for(const row of rows){if(row[0] in table)throw Error('Duplicate identity mesh name: '+row[0]);table[row[0]]=hex(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(row))));}
        return {meshes:meshes.length,sha256:hex(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(rows)))),table,rows};
      });
      row.cityxRequests=g.networkRequests.map(u=>new URL(u).pathname).filter(u=>/\/cityx[/.]|\/cityx_/.test(u));
      row.differences=record?[]:[...new Set([...Object.keys(expected.table),...Object.keys(row.geometry.table)])].filter(name=>expected.table[name]!==row.geometry.table[name]);
      row.matchesExpected=record?null:row.geometry.meshes===expected.meshes&&row.geometry.sha256===expected.sha256&&row.differences.length===0;
      row.zeroCityxImports=row.cityxRequests.length===0;
      row.runtime=await snap(g);row.url=g.pg.url();row.camera=row.runtime.camera;
      console.log(JSON.stringify({tier:row.tier,gpu:row.gpu,url:row.url,camera:row.camera,variant:v,meshes:row.geometry.meshes,sha256:row.geometry.sha256,differences:row.differences,cityxRequests:row.cityxRequests}));
    }finally{Object.assign(row,evidence(g));result.runs.push(row);write(file,result);await g.close();}
    if((!record&&!row.matchesExpected)||!row.zeroCityxImports||row.errors.length||row.failedResponses.length||row.runtime.cityx)result.pass=false;
  }
  result.unchangedFromBase=record?null:A.get('tiers','2,3').split(',').map(Number).every(t=>{
    const [before,after]=result.runs.filter(r=>r.tier===t);
    return JSON.stringify(before.geometry)===JSON.stringify(after.geometry)&&JSON.stringify(before.cityxRequests)===JSON.stringify(after.cityxRequests);
  });
  write(file,result);
  if(!result.pass||(!record&&!result.unchangedFromBase))process.exitCode=1;
}

async function stationary(){
  if(tier!==2)throw Error('Stationary handoff evidence requires TIER 2');
  const dir=path.join(out,variant);fs.mkdirSync(dir,{recursive:true});
  const result={variant,sourceHash:sourceHash(variant),frames:[],stability:[]},g=await open();
  try{
    await g.cleanUI();await g.pg.addStyleTag({content:'body > :not(#scene){visibility:hidden!important}'});
    for(const d of A.get('distances','700,650,600,550,500').split(',').map(Number)){
      await g.pg.evaluate(({d,cellX,cellZ})=>{
        const h=__hp,T=h.THREE,c=new T.PerspectiveCamera(62,1280/720,.1,6000);
        const x=(cellX+.5)*450,z=cellZ*450-d;
        c.position.set(x,120,z);c.lookAt(x,10,(cellZ+.5)*450);c.updateMatrixWorld(true);
        h.teleport(x,z,0,.05,.1);h.camOcclusion(false);h.camera.copy(c);h._aerialCam=c;h.player.group.visible=false;
      },{d,cellX:+A.get('cell','3,1').split(',')[0],cellZ:+A.get('cell','3,1').split(',')[1]});await stable(g,8000);
      const state=await g.pg.evaluate(requested=>{
        const h=__hp,T=h.THREE,keys=h.cityx.stats().keys;
        const [line,targetZ]=requested.split(',').map(Number);
        const key=keys.includes(requested)?requested:keys.filter(k=>+k.split(',')[0]===line).sort((a,b)=>Math.abs(+a.split(',')[1]-targetZ)-Math.abs(+b.split(',')[1]-targetZ))[0];
        if(!key)throw Error('No resident cell on requested line');
        const [x,z]=key.split(',').map(Number),c=h._aerialCam;
        const distance=Math.hypot(Math.max(x*450-c.position.x,0,c.position.x-(x+1)*450),Math.max(z*450-c.position.z,0,c.position.z-(z+1)*450));
        const t=Math.max(0,Math.min(1,(700-distance)/200));
        let textureMask=null;
        h.scene.traverse(o=>{for(const m of o.material?(Array.isArray(o.material)?o.material:[o.material]):[]){
          const texture=h.renderer.properties.get(m)?.uniforms?.uCityxMask?.value;
          if(texture?.image?.data&&texture.image.width===15&&texture.image.height===11)textureMask=texture.image.data[((z+3)*15+x+5)*4]/255;
        }});
        const points=[];for(const xx of [x*450,(x+1)*450])for(const zz of [z*450,(z+1)*450])for(const yy of [0,30]){const v=new T.Vector3(xx,yy,zz).project(c);points.push([(v.x+1)*640,(1-v.y)*360]);}
        const left=Math.max(0,Math.floor(Math.min(...points.map(p=>p[0])))),top=Math.max(0,Math.floor(Math.min(...points.map(p=>p[1]))));
        return {key,requested,distance,textureMask,maskAfter:Math.round(t*t*(3-2*t)*255)/255,maskMethod:textureMask===null?'computed from cityx_handoff.js distance formula after 8 s residency':'read uCityxMask byte through renderer material properties; formula also logged',crop:{left,top,width:Math.min(1280-left,Math.ceil(Math.max(...points.map(p=>p[0])))-left),height:Math.min(720-top,Math.ceil(Math.max(...points.map(p=>p[1])))-top)}};
      },A.get('cell','3,1'));
      const file=`stationary-${d}.png`;await g.pg.screenshot({path:path.join(dir,file),timeout:45000});
      result.frames.push({d,file,...state,mask:state.textureMask??(variant==='before'?1:state.maskAfter),url:g.pg.url(),...await snap(g)});
      if(d===600)for(let i=0;i<6;i++){
        await stable(g,200);const f=`stable-${i}.png`;await g.pg.screenshot({path:path.join(dir,f),timeout:45000});
        const traffic=await g.pg.evaluate(()=>{
          const h=__hp,T=h.THREE,c=h._aerialCam,boxes=[];
          h.scene.updateMatrixWorld(true);
          h.scene.traverseVisible(o=>{
            if(!o.isMesh||!/traffic|vehicle|veh_/.test(o.name+'/'+o.parent?.name))return;
            if(!o.geometry.boundingBox)o.geometry.computeBoundingBox();
            for(let j=0;j<(o.isInstancedMesh?o.count:1);j++){
              const m=o.matrixWorld.clone();if(o.isInstancedMesh){const i=new T.Matrix4(),a=o.instanceMatrix;if(a.isInterleavedBufferAttribute)i.fromArray(a.data.array,j*a.data.stride+a.offset);else o.getMatrixAt(j,i);m.multiply(i);}
              const b=o.geometry.boundingBox.clone().applyMatrix4(m),p=[];
              for(const x of [b.min.x,b.max.x])for(const y of [b.min.y,b.max.y])for(const z of [b.min.z,b.max.z]){const v=new T.Vector3(x,y,z).project(c);if(v.z>0&&v.z<1)p.push([(v.x+1)*640,(1-v.y)*360]);}
              if(p.length)boxes.push([Math.min(...p.map(v=>v[0]))-2,Math.min(...p.map(v=>v[1]))-2,Math.max(...p.map(v=>v[0]))+2,Math.max(...p.map(v=>v[1]))+2]);
            }
          });return boxes;
        });
        result.stability.push({file:f,crop:state.crop,traffic,url:g.pg.url(),...await snap(g)});
      }
      write(`stationary-${variant}.json`,result);
    }
  }finally{Object.assign(result,evidence(g));write(`stationary-${variant}.json`,result);await g.close();}
  if(result.errors.length||result.failedResponses.length)process.exitCode=1;
}

async function ride(){
  const report={method:'Existing motorbike, one initial mount/position fixture, then real W only. Eye follows the rider at 1.6 m above the road; no position or velocity writes after mount.',runs:[]};
  const route=routes[0],start=along(route,800),end=along(route,600),heading=Math.atan2(start.dx,start.dz);
  for(const v of ['before','after'])for(const night of [false,true]){
    const g=await open(v,2),row={variant:v,night,tier:g.tier,gpu:g.gpu,frames:[]};
    const dir=path.join(out,`real-ride-${v}-${night?'night':'day'}`);fs.mkdirSync(dir,{recursive:true});
    try{
      await stable(g,8000);
      await g.pg.evaluate(({start,heading,night})=>{
        const h=__hp,v=h.vehicles.find(v=>v.type==='motorbike');if(!v)throw Error('No motorbike');
        h.teleport(start.x,start.z,heading+Math.PI,.13,7);v.pos.set(start.x,h.gh(start.x,start.z),start.z);v.mesh.position.copy(v.pos);v.heading=heading;v.vel=0;h.mount(v);h.setTime(night?.9:.55);
        h._aerialCam=h.camera;window.__j10RideOff=h.hooks.on('frame',()=>{
          const x=h.pState.pos.x,z=h.pState.pos.z,y=h.gh(x,z);
          h.camera.position.set(x,y+1.6,z);h.camera.lookAt(x+start.dx,y+1.6,z+start.dz);h.camera.updateMatrixWorld(true);
        });
      },{start,heading,night});
      await stable(g,8000);await g.cleanUI();await g.pg.addStyleTag({content:'body > :not(#scene){visibility:hidden !important}'});
      await g.pg.keyboard.down('w');const begin=Date.now();
      for(let i=0;Date.now()-begin<120000;i++){
        const state=await g.pg.evaluate(()=>({position:__hp.pState.pos.toArray(),speed:__hp.vehicle()?.vel,mounted:__hp.vehicle()?.type,tier:__hp.tier,gpu:__hp.gpu,cityx:__hp.cityx.stats()}));
        const file=`${String(i).padStart(3,'0')}.png`;await g.pg.screenshot({path:path.join(dir,file)});
        row.frames.push({file,elapsed:(Date.now()-begin)/1000,...state});
        if(state.position[2]>=end.z){row.completed=true;break;}
        if(state.mounted!=='motorbike')throw Error('Unexpected dismount');
        await stable(g,500);
      }
      row.duration=(Date.now()-begin)/1000;
    }finally{
      await g.pg.keyboard.up('w').catch(()=>{});await g.pg.evaluate(()=>window.__j10RideOff?.()).catch(()=>{});
      Object.assign(row,evidence(g));report.runs.push(row);write('real-ride.json',report);await g.close();
    }
    console.log(JSON.stringify({event:'ride',variant:v,night,completed:row.completed,frames:row.frames.length,duration:row.duration,errors:row.errors}));
    if(row.errors.length||!row.completed)process.exitCode=1;
  }
}

async function cost(){
  const report={runs:[],manifest:[]},manifest=JSON.parse(fs.readFileSync('content/cityx/manifest.json'));
  for(const t of [0,1,2,3]){
    const max={triangles:0,calls:0,bytes:0};for(const tile of manifest.tiles)for(const key of Object.keys(max))max[key]=Math.max(max[key],tile.tierCosts[t][key]);
    report.manifest.push({tier:t,tiles:manifest.tiles.length,...max});
  }
  for(const t of [0,1,2,3])for(const v of ['before','after']){
    const g=await open(v,t),row={tier:g.tier,gpu:g.gpu,variant:v,views:[]};
    try{
      await stable(g,8000);
      for(const [x,z] of [[2025,1125],[2475,2475],[64,1950]]){
        await place(g,{x,z,dx:0,dz:1});await stable(g,12000);
        const snapshot=await snap(g),meshes=await g.pg.evaluate(()=>{
          const rows=[];for(const group of __hp.scene.children.filter(o=>/^cityx_-?\d+,-?\d+$/.test(o.name))){
            const row={key:group.name.slice(6),triangles:0,calls:0};group.traverse(o=>{if(o.isMesh){row.calls++;row.triangles+=(o.geometry.index?.count||o.geometry.attributes.position.count)/3*(o.isInstancedMesh?o.count:1);}});rows.push(row);
          }return rows;
        });row.views.push({...snapshot,meshes});write('cost.json',report);
      }
    }finally{Object.assign(row,evidence(g));report.runs.push(row);write('cost.json',report);await g.close();}
    console.log(JSON.stringify({event:'cost',tier:t,variant:v,gpu:row.gpu,costs:row.views.map(r=>({triangles:r.cityx.triangles,calls:r.cityx.calls,keys:r.cityx.keys})),errors:row.errors}));
    if(row.errors.length||row.views.some(r=>r.cityxError||r.cityx.errors.length||['triangles','calls','bytes'].some(k=>r.cityx[k]>r.cityx.budget[k])))throw Error('Runtime cost or error gate failed');
  }
}

async function analyze(){
  const sharp=createRequire(new URL('../../server/package.json',import.meta.url))('sharp');
  const bands={far:[.4,.4,.6,.52],wide:[.25,.32,.75,.52]},result={definition:{bands,luminance:[.2126,.7152,.0722],edge:'Mean absolute horizontal/vertical first derivative',step:'(mean absolute luminance change + mean absolute edge magnitude change)/2',threshold:'maximum step <= 2 * median step; unregistered consecutive 25 m screenshots'},series:[]};
  const median=a=>{const s=a.slice().sort((x,y)=>x-y),n=s.length;return n%2?s[n>>1]:(s[n/2-1]+s[n/2])/2;};
  async function pixels(file,band){
    const {data,info}=await sharp(file).removeAlpha().raw().toBuffer({resolveWithObject:true});
    const [x0,y0,x1,y1]=band.map((n,i)=>Math.floor(n*(i%2?info.height:info.width))),w=x1-x0,h=y1-y0;
    const luma=new Float64Array(w*h),edge=new Float64Array((w-1)*(h-1));
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
      const i=((y+y0)*info.width+x+x0)*info.channels;luma[y*w+x]=(data[i]*.2126+data[i+1]*.7152+data[i+2]*.0722)/255;
    }
    for(let y=0;y<h-1;y++)for(let x=0;x<w-1;x++)edge[y*(w-1)+x]=(Math.abs(luma[y*w+x+1]-luma[y*w+x])+Math.abs(luma[(y+1)*w+x]-luma[y*w+x]))/2;
    return {luma,edge};
  }
  const difference=(a,b)=>a.reduce((s,v,i)=>s+Math.abs(v-b[i]),0)/a.length;
  async function sheet(items,file,columns=3,width=400){
    const height=Math.round(width*9/16),row=height+26,composites=[];
    for(let i=0;i<items.length;i++){
      const x=i%columns*width,y=Math.floor(i/columns)*row;
      composites.push({input:await sharp(items[i].file).resize(width,height).png().toBuffer(),left:x,top:y+26});
      const label=items[i].label.replaceAll('&','&amp;').replaceAll('<','&lt;');
      composites.push({input:Buffer.from(`<svg width="${width}" height="26"><text x="8" y="18" fill="#edf2ee" font-family="monospace" font-size="13">${label}</text></svg>`),left:x,top:y});
    }
    await sharp({create:{width:columns*width,height:Math.ceil(items.length/columns)*row,channels:3,background:'#17232a'}}).composite(composites).png().toFile(file);
  }
  for(const raw of ['before','after']){
    const v=captureName(raw),report=JSON.parse(fs.readFileSync(path.join(out,v+'.json'))),dir=path.join(out,v);
    for(const route of routes)for(const night of [false,true]){
      const rows=report.frames.filter(r=>r.route===route.id&&r.night===night);
      if(rows.length!==9)throw Error(`Incomplete sequence ${v}/${route.id}/${night}`);
      for(const [band,rect] of Object.entries(bands)){
        const steps=[];let last=null;
        for(const r of rows){
          const p=await pixels(path.join(dir,r.file),rect);
          if(last){const luma=difference(p.luma,last.luma),edge=difference(p.edge,last.edge);steps.push({distance:r.d,luma,edge,combined:(luma+edge)/2});}last=p;
        }
        const values=steps.map(s=>s.combined),med=median(values),max=Math.max(...values);
        result.series.push({variant:v,route:route.id,night,band,steps,median:med,max,ratio:max/med,pass:max<=2*med});
      }
      await sheet(rows.map(r=>({file:path.join(dir,r.file),label:`${v} ${route.id} ${night?'night':'day'} ${r.d}m`})),path.join(out,`${v}-${route.id}-${night?'night':'day'}-contact.png`));
    }
    await sheet(report.seams.map(r=>({file:path.join(dir,r.file),label:r.file.replace('.png','')})),path.join(out,`${v}-seams.png`),2,640);
    for(const ride of report.rides)await sheet(ride.frames.map((r,i)=>({file:path.join(dir,r.file),label:`${v} ${ride.route} 12m/s frame ${i}`})),path.join(out,`${v}-ride-${ride.route}-${ride.night?'night':'day'}.png`),5,256);
  }
  const after=JSON.parse(fs.readFileSync(path.join(out,captureName('after')+'.json'))),prefix=A.get('targets','')==='active'?'active-':'';
  for(const route of routes)for(const night of [false,true]){
    const rows=after.frames.filter(r=>r.route===route.id&&r.night===night),items=[];
    for(const row of rows)for(const raw of ['before','after']){const v=captureName(raw);items.push({file:path.join(out,v,row.file),label:`${v} ${route.id} ${night?'night':'day'} ${row.d}m`});}
    await sheet(items,path.join(out,`${prefix}compare-${route.id}-${night?'night':'day'}.png`),2,640);
  }
  for(const seam of after.seams)await sheet(['before','after'].map(raw=>{const v=captureName(raw);return {file:path.join(out,v,seam.file),label:`${v} ${seam.file.replace('.png','')}`};}),path.join(out,prefix+'compare-'+seam.file),2,640);
  const rideFile=path.join(out,'real-ride.json');
  if(fs.existsSync(rideFile))for(const run of JSON.parse(fs.readFileSync(rideFile)).runs){
    const name=`real-ride-${run.variant}-${run.night?'night':'day'}`;
    await sheet(run.frames.map(r=>({file:path.join(out,name,r.file),label:`${run.variant} ${r.elapsed.toFixed(1)}s ${r.speed.toFixed(1)}m/s`})),path.join(out,name+'-strip.png'),5,256);
  }
  const referenceFile=path.join(out,'quality-reference.json');
  if(fs.existsSync(referenceFile)){
    const refs=JSON.parse(fs.readFileSync(referenceFile)).references;
    for(const light of ['day','night']){
      const ref=refs.find(r=>r.file.endsWith(`game-pc-${light}.png`));
      if(ref)await sheet([
        {file:path.join(out,captureName('after'),`to-hieu-${light}-650.png`),label:`J10 To Hieu ${light} 650m`},
        {file:ref.file,label:`Phocang canvas ${light} / different camera`},
      ],path.join(out,`J10-hlod-vs-design-${light}.png`),2,640);
    }
  }
  write(prefix+'pop-metric.json',result);
  console.log(JSON.stringify(result.series.map(({steps,...r})=>r),null,2));
  if(result.series.some(s=>s.variant===captureName('after')&&!s.pass))process.exitCode=1;
}

if(mode==='shots'||mode==='probe')await shots();
else if(mode==='perf')await perf();
else if(mode==='identity')await identity();
else if(mode==='stationary')await stationary();
else if(mode==='ride')await ride();
else if(mode==='cost')await cost();
else if(mode==='analyze')await analyze();
else throw Error(`Unknown mode: ${mode}`);
