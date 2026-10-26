// PERF-NEXT: live CPU profiles + native rAF, separate GPU submission probes.
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {openGame} from './launch.mjs';

const phase=process.env.PERF_PHASE||'before',port=Number(process.env.PERF_PORT||10800);
const out=path.resolve(process.env.PERF_OUT||'C:/Users/Admin/hp-world-work/phaseD/qa/perf-next');
const cache=process.env.PERF_ASSETS||'C:/Users/Admin/AppData/Local/Temp/npc4prod-pages';
const root=process.cwd(), tiers=(process.env.PERF_TIERS||'1,2,3').split(',').map(Number);
fs.mkdirSync(out,{recursive:true});
const sourceFiles=['js/main.js','js/device.js','js/npc4.js','js/npc4_frame.js','js/traffic.js','js/discover.js','tools/qa/perf_next.mjs'];
const sourceHashes=Object.fromEntries(sourceFiles.map(file=>[file,createHash('sha256').update(fs.readFileSync(file==='js/npc4.js'&&process.env.PERF_SOURCE==='before'?path.join(out,'npc4-before.js'):file)).digest('hex')]));
const head=execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim();
const mime={'.js':'text/javascript','.json':'application/json','.css':'text/css','.html':'text/html','.png':'image/png','.webp':'image/webp','.svg':'image/svg+xml','.wasm':'application/wasm'};
const server=http.createServer((req,res)=>{
  const rel=decodeURIComponent(new URL(req.url,'http://localhost').pathname).replace(/^\/+/, '')||'index.html';
  if(rel.split('/').includes('..')){res.writeHead(403).end();return;}
  let file=path.join(root,rel);
  if(rel==='js/npc4.js'&&process.env.PERF_SOURCE==='before')file=path.join(out,'npc4-before.js');
  if(!fs.existsSync(file)&&/^(assets|assets_lite)\//.test(rel))file=path.join(cache,rel);
  if(!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404).end();return;}
  res.setHeader('Content-Type',mime[path.extname(file)]||'application/octet-stream');
  fs.createReadStream(file).pipe(res);
});
await new Promise((resolve,reject)=>server.once('error',reject).listen(port,'127.0.0.1',resolve));
const rows=[],spots=[['opera',-10.7,75.6,1.82],['tambac',-909.6,339.3,-1.37],['market',-1179.8,150.6,-.81]];
try{for(const tier of tiers){
  let g;
  // Entire lease including boot is bounded below 15 minutes; normal tier batch ~2 min.
  const deadline=setTimeout(()=>{g?.close().finally(()=>process.exit(2));},14*60000);
  try{
    g=await openGame({port,quality:'full',extra:`&assetsrc=pages&qaTier=${tier}&weather=clear`,seed:26010,
      chromeArgs:['--disable-frame-rate-limit','--disable-gpu-vsync'],captureNetwork:true});
    if(!g.hpReadyMs)throw Error(g.errors.join(';'));
    await g.cleanUI();
    const cdp=await g.ctx.newCDPSession(g.pg);await cdp.send('Profiler.enable');
    for(const tod of ['day','night'])for(const [spot,x,z,yaw] of spots){
      console.log(`start ${phase} T${tier} ${spot} ${tod}`);
      await g.pg.evaluate(({x,z,yaw,tod})=>{const h=__hp;h.camOcclusion(false);h.weather.force('clear',true);h.setTime(tod==='day'?.55:.9);h.teleport(x,z,yaw,.05,12);},{x,z,yaw,tod});
      await g.pg.waitForTimeout(6000);
      await cdp.send('Profiler.start');
      const row=await g.pg.evaluate(async()=>{
        const h=__hp,r=h.renderer,frames=[],npc=[];let last=performance.now(),end=last+4000;
        while(performance.now()<end){await new Promise(requestAnimationFrame);const now=performance.now();frames.push(now-last);last=now;npc.push(h.npc4?.stats().cpuMs??0);}
        const stat=a=>{a.sort((x,y)=>x-y);return {n:a.length,p50:a[Math.floor(a.length*.5)]??null,p95:a[Math.floor(a.length*.95)]??null};};
        return {tier:h.tier,gpu:h.gpu,rafMs:stat(frames),npcCpuMs:stat(npc),npc:h.npc4?.stats(),traffic:h.traffic.stats(),experience:!!h.experience,
          heap:performance.memory?.usedJSHeapSize,weather:h.weather.rendered,programs:r.info.programs.length};
      });
      const {profile}=await cdp.send('Profiler.stop');
      fs.writeFileSync(path.join(out,`${phase}-t${tier}-${spot}-${tod}.cpuprofile`),JSON.stringify(profile));
      row.render=await g.pg.evaluate(async()=>{
        const h=__hp,r=h.renderer,gl=r.getContext(),ext=gl.getExtension('EXT_disjoint_timer_query_webgl2'),cpu=[],gpu=[],calls=[],tri=[];
        const reset=r.info.autoReset;
        try{for(let i=0;i<20;i++){
          await new Promise(requestAnimationFrame);r.info.autoReset=false;r.info.reset();
          const q=ext?gl.createQuery():null;if(q)gl.beginQuery(ext.TIME_ELAPSED_EXT,q);
          const t=performance.now();
          if(h.post.composer)h.post.composer.render();else r.render(h.scene,h.camera);
          cpu.push(performance.now()-t);calls.push(r.info.render.calls);tri.push(r.info.render.triangles);r.info.autoReset=reset;
          if(q){gl.endQuery(ext.TIME_ELAPSED_EXT);for(let j=0;j<100&&!gl.getQueryParameter(q,gl.QUERY_RESULT_AVAILABLE);j++)await new Promise(resolve=>setTimeout(resolve,5));
            if(gl.getQueryParameter(q,gl.QUERY_RESULT_AVAILABLE)&&!gl.getParameter(ext.GPU_DISJOINT_EXT))gpu.push(gl.getQueryParameter(q,gl.QUERY_RESULT)/1e6);gl.deleteQuery(q);}
        }}finally{r.info.autoReset=reset;}
        const stat=a=>{a.sort((x,y)=>x-y);return {n:a.length,p50:a[Math.floor(a.length*.5)]??null,p95:a[Math.floor(a.length*.95)]??null};};
        return {cpuSubmitMs:stat(cpu),gpuMs:stat(gpu),calls:stat(calls),triangles:stat(tri)};
      });
      const fixture=await g.pg.evaluate(()=>({tier:__hp.tier,limit:__hp.npc4.budget.total-__hp.npc4.walkerReserve,
        camera:{x:__hp.camera.position.x,z:__hp.camera.position.z},
        actors:__hp.npc4.actors.map(a=>({id:a.id,namedRef:!!a.namedRef,home:a.home,lod:a.lod,open:a.open,interactingNow:a.interactingNow,inView:a.inView,camDist:a.camDist,state:a.state,model:!!a.model,walking:a.walking}))}));
      fs.writeFileSync(path.join(out,`${phase}-t${tier}-${spot}-${tod}-actors.json`),JSON.stringify(fixture));
      row.visualHour=await g.pg.evaluate(()=>__hp.dayNight.hours);
      if(tier===3){
        const empty=await g.pg.evaluate(()=>{
          const h=__hp,r=h.renderer,gl=r.getContext(),meshes=[];
          h.scene.traverse(o=>{if(o.isInstancedMesh&&o.count===0&&o.visible&&/^(traffic_|npc4_)/.test(o.name))meshes.push(o);});
          const render=()=>{if(h.post.composer)h.post.composer.render();else r.render(h.scene,h.camera);};
          const read=()=>{const data=new Uint8Array(gl.drawingBufferWidth*gl.drawingBufferHeight*4);gl.readPixels(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight,gl.RGBA,gl.UNSIGNED_BYTE,data);return data;};
          render();const before=read(),pngBefore=r.domElement.toDataURL('image/png');
          for(const mesh of meshes)mesh.visible=false;
          render();const after=read(),pngAfter=r.domElement.toDataURL('image/png');
          let changed=0,maxDelta=0;for(let i=0;i<before.length;i++){const d=Math.abs(before[i]-after[i]);if(d)changed++;maxDelta=Math.max(maxDelta,d);}
          const a=[],b=[];
          for(let i=0;i<20;i++)for(const hidden of (i%2?[true,false]:[false,true])){
            for(const mesh of meshes)mesh.visible=!hidden;
            const t=performance.now();render();(hidden?b:a).push(performance.now()-t);
          }
          for(const mesh of meshes)mesh.visible=true;
          a.sort((x,y)=>x-y);b.sort((x,y)=>x-y);
          return {meshes:meshes.map(o=>o.name),changedChannels:changed,maxDelta,beforeCpuMs:a[10],afterCpuMs:b[10],pngBefore,pngAfter};
        });
        for(const name of ['Before','After']){fs.writeFileSync(path.join(out,`${phase}-${spot}-${tod}-empty-${name.toLowerCase()}.png`),Buffer.from(empty[`png${name}`].split(',')[1],'base64'));delete empty[`png${name}`];}
        row.emptyBatchProbe=empty;
      }
      Object.assign(row,{phase,spot,tod,errors:[...g.errors],failedResponses:[...g.failedResponses]});rows.push(row);
      if(tier===3)await g.pg.screenshot({path:path.join(out,`${phase}-${spot}-${tod}.png`)});
      fs.writeFileSync(path.join(out,`${phase}.json`),JSON.stringify({head,sourceHashes,scope:'native live rAF and CPU profiler; separate repeated full-pipeline render probes (20 GPU samples), shared host',rows},null,2));
      console.log(JSON.stringify(row));
    }
  }finally{clearTimeout(deadline);await g?.close();}
}}finally{await new Promise(resolve=>server.close(resolve));}
