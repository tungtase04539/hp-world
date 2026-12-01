// Reproducible D13 measurements. Hardware GPU access is owned by openGame/gpulock.
import fs from 'node:fs';
import os from 'node:os';
import {createHash} from 'node:crypto';
import { openGame } from './launch.mjs';
const phase = process.argv[2] || 'before';
const quality = process.argv[3] || 'lite';
const qaTier = quality==='lite'?1:quality==='auto'?2:3;
const farOnly=process.env.D13_VIEWS==='far',streetOnly=process.env.D13_VIEWS==='street',expectedViews=farOnly?8:streetOnly?5:34;
const out = new URL(`../../../d13-results/${process.env.HPW_GPU || 'igpu'}-${quality}-${phase}/`, import.meta.url);
const previous=new URL('measurements.json',out);
if(fs.existsSync(previous)){
  const prior=JSON.parse(fs.readFileSync(previous));
  if(process.env.D13_RESUME==='1'&&prior.weatherPinned==='clear'&&prior.rows.length===expectedViews&&!prior.errors.length&&prior.rows.every(row=>fs.existsSync(new URL(`${row.view.id}.png`,out)))){console.log('resume valid',quality,phase);process.exit(0);}
  if(prior.weatherPinned!=='clear')fs.renameSync(out,new URL(`../../../d13-results/preliminary-${process.env.HPW_GPU||'igpu'}-${quality}-${phase}-${Date.now()}/`,import.meta.url));
}
fs.mkdirSync(out, { recursive: true });
const standard = JSON.parse(fs.readFileSync(new URL('./views_std.json', import.meta.url)));
let views = [...standard,
  ...[0,1].map(i => ({id:`high_${i}`,kind:'cam',x:0,z:-400*i,yaw:0.5+i,pitch:0.8,dist:1500})),
  ...Array.from({length:8},(_,i)=>({id:`far_${i}`,kind:'cam',x:[0,0,-600,1300][i%4],z:[0,-1200,300,-700][i%4],yaw:i*Math.PI/4,pitch:0.65,dist:4200,time:i===7?0.9:0.55}))];
if(farOnly)views=views.filter(v=>v.id.startsWith('far_'));
if(streetOnly)views=[[826,-172.9,0],[-1066.7,197.3,Math.PI/2],[-469.9,83,Math.PI],[206.4,-407.9,3*Math.PI/2],[-61.2,-769.3,0.8]].map(([X,Z,yaw],i)=>({id:`street_extra_${i}`,kind:'cam',x:X,z:Z,yaw,pitch:0.02,dist:0.1}));
const report={schema:4,weatherPinned:'clear',expectedViews,phase, quality, seed:314159, viewport:[1280,720], scope:'main scene pass + full pipeline with forced shadow refresh; CPU submission and GPU timer separate; VRAM estimates exclude driver/render targets', rows:[], errors:[]};
const g=await openGame({port:+(process.env.D13_PORT||9668),quality,seed:314159,extra:`&qaTier=${qaTier}&time=13.2&weather=clear&timefreeze=1&traffic=off&fabfree=0&d13cells=${phase.startsWith('before')?'0':'1'}${process.env.D13_EXTRA||''}`});
try {
  Object.assign(report,{tier:g.tier,gpu:g.gpu,bootMs:g.hpReadyMs});
  if(!g.hpReadyMs) throw Error('Game did not become ready');
  if(g.tier!==qaTier)throw Error(`Tier mismatch: requested ${qaTier}, received ${g.tier}`);
  if(/SwiftShader|llvmpipe|Software/i.test(g.gpu))throw Error('Hardware GPU required for D13 measurements');
  if(!await g.pg.evaluate(()=>!!window.__hp.d13&&!!window.__hp.d13Occlusion))throw Error('HTTP port serves a different worktree');
  report.sourceHashes=Object.fromEntries(['js/main.js','js/device.js','js/spatial_cull.js','js/occlusion_cull.js','js/horizon.js','js/trees.js','tools/qa/d13.mjs'].map(name=>[name,createHash('sha256').update(fs.readFileSync(new URL(`../../${name}`,import.meta.url))).digest('hex')]));
  const times=()=>os.cpus().reduce((a,c)=>({idle:a.idle+c.times.idle,total:a.total+Object.values(c.times).reduce((s,n)=>s+n,0)}),{idle:0,total:0});
  const loadStart=times();await new Promise(resolve=>setTimeout(resolve,1000));const loadEnd=times();
  const otherLock=process.env.HPW_GPU==='dgpu'?'hpworld_gpu.lock':'hpworld_gpu_dgpu.lock';
  let otherGPUOwner=null;try{otherGPUOwner=fs.readFileSync(`${os.tmpdir()}/${otherLock}/owner.txt`,'utf8');}catch{}
  report.host={at:new Date().toISOString(),cpuBusyPct:100*(1-(loadEnd.idle-loadStart.idle)/(loadEnd.total-loadStart.total)),includesThisChrome:true,otherGPUOwner};
  await g.cleanUI();
  await g.pg.waitForTimeout(4000);
  for(const v of views){
    await g.pg.evaluate(v=>{const hp=window.__hp; hp.weather.force('clear',true);hp.setTime(v.time??0.55);hp.camOcclusion(false);hp.traffic.setEnabled(false);
      if(hp.world.trees?.uniforms?.uWind)hp.world.trees.uniforms.uWind.value=0;
      if(v.kind==='aerial')hp.aerial(v.x,v.z,v.half||400);else{hp.aerialOff();hp.teleport(v.X??v.x,v.Z??v.z,v.kind==='pano'?-v.h*Math.PI/180:v.yaw,v.pitch??0.02,v.dist??0.1);}hp.player.group.visible=false;
    },v);
    await g.pg.waitForTimeout(1800);
    const row=await g.pg.evaluate(async()=>{
      const h=window.__hp,r=h.renderer,s=h.scene,c=h._aerialCam||h.camera,gl=r.getContext();
      const shadow=r.shadowMap.enabled;r.shadowMap.enabled=false;
      const cpu=[],gpu=[],cost=new Map(),old=[];
      s.traverse(o=>{if(!o.isMesh)return;const fn=o.onBeforeRender;old.push([o,fn]);o.onBeforeRender=function(...a){fn.apply(this,a);const n=(o.geometry.index?.count??o.geometry.attributes.position?.count??0)/3*(o.isInstancedMesh?o.count:1);cost.set(o.uuid,{name:o.name||o.type,triangles:n});};});
      const ext=gl.getExtension('EXT_disjoint_timer_query_webgl2');
      try {
      r.render(s,c);for(const[o,fn]of old)o.onBeforeRender=fn;
      for(let i=0;i<8;i++){
        await new Promise(requestAnimationFrame);
        const q=ext?gl.createQuery():null;if(q)gl.beginQuery(ext.TIME_ELAPSED_EXT,q);
        const t=performance.now();r.render(s,c);cpu.push(performance.now()-t);
        if(q){gl.endQuery(ext.TIME_ELAPSED_EXT);let ready=false;for(let j=0;j<60;j++){await new Promise(resolve=>setTimeout(resolve,5));if(gl.getQueryParameter(q,gl.QUERY_RESULT_AVAILABLE)){ready=true;break;}}
          if(ready&&!gl.getParameter(ext.GPU_DISJOINT_EXT))gpu.push(gl.getQueryParameter(q,gl.QUERY_RESULT)/1e6);gl.deleteQuery(q);}
      }
      // Never read renderer.info after awaiting a timer: the game's composer may
      // have replaced it with its final fullscreen triangle in the meantime.
      r.render(s,c);
      const calls=r.info.render.calls,triangles=r.info.render.triangles;
      const fullCPU=[],fullGPU=[],fullCalls=[],fullTriangles=[];
      const autoReset=r.info.autoReset;
      r.shadowMap.enabled=shadow;
      try{for(let i=0;i<8;i++){
        await new Promise(requestAnimationFrame);
        r.info.autoReset=false;r.info.reset();if(shadow)r.shadowMap.needsUpdate=true;
        const q=ext?gl.createQuery():null;if(q)gl.beginQuery(ext.TIME_ELAPSED_EXT,q);
        const t=performance.now();
        if(h.post.composer){h.post.scenePass.camera=c;h.post.composer.render();}else r.render(s,c);
        fullCPU.push(performance.now()-t);fullCalls.push(r.info.render.calls);fullTriangles.push(r.info.render.triangles);r.info.autoReset=autoReset;
        if(q){gl.endQuery(ext.TIME_ELAPSED_EXT);let ready=false;for(let j=0;j<60;j++){await new Promise(resolve=>setTimeout(resolve,5));if(gl.getQueryParameter(q,gl.QUERY_RESULT_AVAILABLE)){ready=true;break;}}
          if(ready&&!gl.getParameter(ext.GPU_DISJOINT_EXT))fullGPU.push(gl.getQueryParameter(q,gl.QUERY_RESULT)/1e6);gl.deleteQuery(q);}
      }}finally{r.info.autoReset=autoReset;}
      const seen=new Set(),buffers=new Set();let geometryBytes=0,textureBytes=0;
      s.traverse(o=>{const geo=o.geometry;if(geo&&!seen.has(geo)){seen.add(geo);for(const a of [...Object.values(geo.attributes),geo.index].filter(Boolean)){const data=a.isInterleavedBufferAttribute?a.data:a;if(buffers.has(data))continue;buffers.add(data);geometryBytes+=data.array?.byteLength??a.count*a.itemSize*4;}}
        for(const m of [o.material].flat().filter(Boolean))for(const t of Object.values(m)){if(!t?.isTexture||seen.has(t))continue;seen.add(t);const im=t.image;if(im?.width&&im?.height)textureBytes+=im.width*im.height*4*(t.generateMipmaps?4/3:1);}});
      const stat=a=>{a.sort((x,y)=>x-y);return a.length?{p50:a[Math.floor(a.length/2)],p95:a[Math.min(a.length-1,Math.floor(a.length*.95))],n:a.length}:null;};
      return {calls,triangles,cpuSubmitMs:stat(cpu),gpuMs:stat(gpu),fullPipeline:{forcedShadowRefresh:shadow,cpuSubmitMs:stat(fullCPU),gpuMs:stat(fullGPU),calls:stat(fullCalls),triangles:stat(fullTriangles)},weather:{...h.weather.rendered},exposure:r.toneMappingExposure,hour:h.dayNight.hours,geometryBytesEstimate:geometryBytes,textureBytesEstimate:textureBytes,rendererMemory:{...r.info.memory},top10:[...cost.values()].sort((a,b)=>b.triangles-a.triangles).slice(0,10),camera:{pos:c.position.toArray(),far:c.far},d13:h.d13?.stats()??null,occlusion:h.d13Occlusion?.stats()??null};
      }finally{for(const[o,fn]of old)o.onBeforeRender=fn;r.shadowMap.enabled=shadow;}
    });
    report.rows.push({view:v,...row});report.errors=[...g.errors];fs.writeFileSync(new URL('measurements.json',out),JSON.stringify(report,null,2));
    await g.pg.screenshot({path:new URL(`${v.id}.png`,out).pathname.replace(/^\/([A-Za-z]:)/,'$1')});
    console.log(phase,quality,report.tier,v.id,row.calls,row.triangles);
  }
  report.completed=true;
}finally{report.errors=[...g.errors];fs.writeFileSync(new URL('measurements.json',out),JSON.stringify(report,null,2));await g.close();}
