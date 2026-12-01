// D6CORE1: packaged, local-only Metal comparisons. Invoke through gpulock.
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import assert from 'node:assert/strict';
import {openGame} from '../launch.mjs';
import {NQ_PLAN} from '../../../js/lm/thptnq_plan.js';
const arg=(key,value)=>process.argv.includes('--'+key)?process.argv[process.argv.indexOf('--'+key)+1]:value;
const out=path.resolve(arg('out','/Users/macstudio/hp-world-work/jobs-out/D6_SHARED'));
const builds=arg('builds','E/dist-base,E/dist').split(','),labels=arg('labels','before,after').split(',');
const q=NQ_PLAN.elements.D6,a=q.yard_face[1],b=q.yard_face[0],L=Math.hypot(b[0]-a[0],b[1]-a[1]),u=[(b[0]-a[0])/L,(b[1]-a[1])/L],n=[-u[1],u[0]];
const point=(x,z,y)=>[a[0]+u[0]*x+n[0]*z,y,a[1]+u[1]*x+n[1]*z];
const camera=(id,x,z,y,tx,tz,ty=y)=>({id,eye:point(x,z,y),target:point(tx,tz,ty)});
const cameras=[camera('owner_outside',L-1,4.5,4.1,L-14,0,3.9),camera('owner_inside',L-3,-1.1,3.68,2,-1.1),
  camera('room6',L/6,-.7,3.68,L/6,-4),camera('yard',L/2,24,3.68,L/2,0,7),
  camera('stair',L/2-1.4,-1,3.8,L/2-1.4,-8,5),camera('upper_room27',L/6,-.7,8.68,L/6,-4)];
for(const floor of [0,1])for(let angle=0;angle<360;angle+=45){
  const t=angle*Math.PI/180;cameras.push(camera('corridor'+floor+'_'+angle,L*.26,-1.1,3.68+floor*5,L*.26+Math.sin(t)*3,-1.1+Math.cos(t)*3));
}
for(let angle=0;angle<360;angle+=45){const t=angle*Math.PI/180;cameras.push(camera('landing_'+angle,L/2,-10.6,6.2,L/2+Math.sin(t)*3,-10.6+Math.cos(t)*3));}
const only=arg('cameras','').split(',').filter(Boolean),selected=cameras.filter(c=>!only.length||only.includes(c.id));
fs.mkdirSync(out,{recursive:true});let root=path.resolve(builds[0]),game;
const report={started:new Date().toISOString(),cameras:selected,runs:[]};
const reportPath=path.join(out,arg('receipt','capture')+'.json'),save=()=>fs.writeFileSync(reportPath,JSON.stringify(report,null,2)+'\n');
const mime={'.html':'text/html','.js':'text/javascript','.json':'application/json','.css':'text/css','.wasm':'application/wasm','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.svg':'image/svg+xml','.woff2':'font/woff2','.ogg':'audio/ogg'};
const server=http.createServer((req,res)=>{try{
  const rel=decodeURIComponent(new URL(req.url,'http://localhost').pathname).slice(1)||'index.html',file=path.resolve(root,rel);
  if(!file.startsWith(root+path.sep)||!fs.statSync(file).isFile())throw Error('missing');
  res.setHeader('Content-Type',mime[path.extname(file)]||'application/octet-stream');fs.createReadStream(file).pipe(res);
}catch{res.writeHead(404);res.end();}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
try{
  for(let build=0;build<builds.length;build++)for(const tier of arg('tiers','3,1').split(',').map(Number))for(const time of arg('times','day,night').split(',')){
    root=path.resolve(builds[build]);const label=labels[build],version=JSON.parse(fs.readFileSync(path.join(root,'version.json')));
    const run={label,version,tier,time,shots:[]};report.runs.push(run);save();
    try{
      game=await openGame({port:server.address().port,quality:tier===3?'full':'lite',viewport:tier===3?{width:1280,height:960}:{width:390,height:844},
        mobile:tier===1,deviceScaleFactor:1,seed:321,blockServiceWorkers:true,chromeArgs:['--use-angle=metal'],
        extra:'&server=off&assetsrc=pages&nq2011=1&time='+(time==='day'?12:21)+'&timefreeze=1&qaTier='+tier,
        beforeNavigate:pg=>pg.route('**/*',r=>{const url=new URL(r.request().url());return ['localhost','127.0.0.1'].includes(url.hostname)||['data:','blob:'].includes(url.protocol)?r.continue():r.abort();})});
      assert.ok(game.hpReadyMs);assert.equal(game.tier,tier);assert.match(game.gpu,/Apple|Metal/i);assert.doesNotMatch(game.gpu,/SwiftShader|software|llvmpipe/i);run.gpu=game.gpu;
      const pg=game.pg;
      await pg.waitForFunction(()=>window.__hp?.nq?.ready,null,{timeout:120000});
      await pg.evaluate(async()=>{await __hp.nq.ready;for(const d of document.querySelectorAll('dialog[open]'))d.close();__hp.teleport(-250,285,0,.3,8);__hp.traffic.setEnabled(false);});
      await pg.waitForTimeout(7000);await pg.evaluate(()=>{__hp.renderer.domElement.dataset.d6core='';});
      await pg.addStyleTag({content:'body *{visibility:hidden!important}canvas[data-d6core]{visibility:visible!important}'});
      for(const c of selected){
        await pg.evaluate(c=>{const cam=__hp.camera;cam.position.set(...c.eye);cam.up.set(0,1,0);cam.fov=2*Math.atan(Math.tan(Math.PI/4)/cam.aspect)*180/Math.PI;cam.updateProjectionMatrix();cam.lookAt(...c.target);cam.updateMatrixWorld();__hp._aerialCam=cam;},c);
        await pg.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
        const file=label+'_T'+tier+'_'+time+'_'+c.id+'.jpg';await pg.screenshot({path:path.join(out,file),type:'jpeg',quality:88});assert.ok(fs.statSync(path.join(out,file)).size<=2e6);run.shots.push(file);
        if(c.id==='yard')run.timing=await pg.evaluate(async()=>{
          const renderer=__hp.renderer,gl=renderer.getContext(),ext=gl.getExtension('EXT_disjoint_timer_query_webgl2'),old=renderer.render;
          const queries=[],raf=[],cpu=[],counts=[];let current=null,work=0,calls=0;
          renderer.render=function(...args){if(ext&&!current&&!gl.getQuery(ext.TIME_ELAPSED_EXT,gl.CURRENT_QUERY)){current=gl.createQuery();gl.beginQuery(ext.TIME_ELAPSED_EXT,current);}const t=performance.now();try{return old.apply(this,args);}finally{work+=performance.now()-t;calls+=renderer.info.render.calls;}};
          let last=performance.now();try{for(let i=0;i<180;i++){await new Promise(requestAnimationFrame);const now=performance.now();raf.push(now-last);last=now;cpu.push(work);counts.push(calls);work=0;calls=0;if(current){gl.endQuery(ext.TIME_ELAPSED_EXT);queries.push(current);current=null;}}}
          finally{renderer.render=old;if(current){gl.endQuery(ext.TIME_ELAPSED_EXT);gl.deleteQuery(current);}}
          for(let i=0;i<120&&queries.some(q=>!gl.getQueryParameter(q,gl.QUERY_RESULT_AVAILABLE));i++)await new Promise(requestAnimationFrame);
          const gpu=!ext||gl.getParameter(ext.GPU_DISJOINT_EXT)?[]:queries.filter(q=>gl.getQueryParameter(q,gl.QUERY_RESULT_AVAILABLE)).map(q=>gl.getQueryParameter(q,gl.QUERY_RESULT)/1e6);
          for(const q of queries)gl.deleteQuery(q);const stats=a=>{a=a.slice(30).sort((a,b)=>a-b);return {n:a.length,median:a[Math.floor(a.length/2)],p95:a[Math.floor(a.length*.95)]};};
          return {raf:stats(raf),cpu:stats(cpu),gpu:stats(gpu),calls:stats(counts)};
        });
        save();
      }
      assert.deepEqual(game.errors,[]);assert.deepEqual(game.failedResponses,[]);run.ok=true;
    }catch(e){run.ok=false;run.error=e.stack;process.exitCode=1;}
    finally{run.errors=game?.errors||[];run.http=game?.failedResponses||[];await game?.close();game=null;save();}
    console.log('D6CORE1_GPU '+JSON.stringify({label,tier,time,ok:run.ok,gpu:run.gpu,error:run.error}));
  }
}finally{await game?.close();server.closeAllConnections();await new Promise(r=>server.close(r));save();}
