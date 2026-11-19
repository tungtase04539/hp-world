// NQROOF1: local packaged city, fixed reference cameras, native GPU only.
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import assert from 'node:assert/strict';
import {openGame} from '../launch.mjs';
import {NQ_PLAN} from '../../../js/lm/thptnq_plan.js';
const centre=P=>[0,1].map(i=>P.reduce((s,p)=>s+p[i],0)/P.length);
const basis=(a,b)=>{const L=Math.hypot(b[0]-a[0],b[1]-a[1]),u=[(b[0]-a[0])/L,(b[1]-a[1])/L];return {a,L,u,n:[-u[1],u[0]]};};
const at=(f,u,v)=>f.a.map((p,i)=>p+f.u[i]*u+f.n[i]*v);
const uv=(f,p)=>[f.u,f.n].map(d=>d[0]*(p[0]-f.a[0])+d[1]*(p[1]-f.a[1]));

const arg=(key,fallback)=>{const i=process.argv.indexOf('--'+key);return i<0?fallback:process.argv[i+1];};
const root=path.resolve(arg('build','E/dist-base'));
const out=path.resolve(arg('out','/Users/macstudio/hp-world-work/jobs-out/ROOF_SHARED'));
const label=arg('label','before');
const overlay='';
fs.mkdirSync(out,{recursive:true});
const E=NQ_PLAN.elements, cameras=[
 {id:'owner_D1_D2',eye:[-188,44,192],target:[-238,8,240],hFOV:65},
 {id:'owner_D4',eye:[-165,34,338],target:[-201,8,304],hFOV:60},
 {id:'campus_top',eye:[-242,150,274],target:[-242,0,274],hFOV:65,ortho:135},
 {id:'ground_yard',eye:[-231,3.68,278],target:[-264,10,282],hFOV:100},
 {id:'ground_street_north',eye:[-216,3.68,210],target:[-240,13,232],hFOV:90},
 {id:'ground_street_D4',eye:[-185,3.68,311],target:[-201,10,305],hFOV:85},
];
// Extra roofs are framed independently of the larger campus blocks.
const subjects={...E};
const roofFrame=q=>{let f=basis(...(q.yard_face||q.poly));return q.yard_face&&uv(f,centre(q.poly))[1]>0?basis(q.yard_face[1],q.yard_face[0]):f;};
const rectangle=(f,u0,u1,v0,v1)=>[[u0,v0],[u1,v0],[u1,v1],[u0,v1]].map(p=>at(f,...p));
const cf=roofFrame(E.D6);
subjects.D6_stage_canopy={poly:rectangle(cf,cf.L/3,2*cf.L/3,E.D6.projection,E.D6.projection+E.D6.canopyDepth),ridge:E.D6.canopyHeight+.3};
const area=P=>P.reduce((s,p,i)=>s+p[0]*P[(i+1)%P.length][1]-p[1]*P[(i+1)%P.length][0],0)/2;
const R=area(E.D1.poly)<0?E.D1.poly:E.D1.poly.slice().reverse(),sf=R.map((p,i)=>basis(p,R[(i+1)%R.length])).sort((a,b)=>b.n[1]-a.n[1])[0];
subjects.detail_Y5_canopy={poly:rectangle(sf,0,Math.min(13.8,sf.L*.36),0,3.68),ridge:3.9};
const g=E.G1,gt=[Math.cos(g.facing_deg*Math.PI/180),Math.sin(g.facing_deg*Math.PI/180)],gf=basis(g.point.map((v,i)=>v-gt[i]*9.6),g.point.map((v,i)=>v+gt[i]*9.6));
for(const cu of [5.875,13.325])subjects['G1_side_'+cu]={poly:rectangle(gf,cu-1.3,cu+1.3,-.6,.65),ridge:4.15};
for(const id of ['D1','D2','D3','D4','D6','D7','D8','J1','J2','S2','S8','S9','G1','G2','G1a','G1b','N1','H1','H2','H3','H4','D9','D6_stage_canopy','detail_Y5_canopy','G1_side_5.875','G1_side_13.325']){
 const q=subjects[id],P=[...q.poly,...(q.loggia||[])],p=centre(P),height=q.ridge??q.height_m?.top??9;
 const size=Math.max(...[0,1].map(i=>Math.max(...P.map(p=>p[i]))-Math.min(...P.map(p=>p[i]))))+4;
 cameras.push({id:id+'_top',eye:[p[0],height+80,p[1]],target:[p[0],height,p[1]],hFOV:70,ortho:size*1.18});
 for(const [dir,dx,dz] of [['NE',1,-1],['SE',1,1],['SW',-1,1],['NW',-1,-1]]){
 const distance=size*.8;
 cameras.push({id:id+'_'+dir,eye:[p[0]+dx*distance, height-2+distance*Math.SQRT2,p[1]+dz*distance],target:[p[0],height-2,p[1]],hFOV:62});
 }
}
if(arg('undersides','0')==='1')cameras.splice(0,cameras.length,...['H1','H2','H3','H4','N1','detail_Y5_canopy'].map(id=>{
 const q=subjects[id],c=centre(q.poly),top=NQ_PLAN.Y0+(q.height_m?.top??q.ridge);
 return {id:id+'_under',eye:[c[0],top-1.4,c[1]],target:[c[0]+.1,top,c[1]],hFOV:90};
}));
const only=arg('cameras','').split(',').filter(Boolean),selected=only.length?cameras.filter(c=>only.includes(c.id)):cameras;
const report={label,overlay:overlay||null,version:JSON.parse(fs.readFileSync(path.join(root,'version.json'))),cameras:selected,runs:[]};
const expected=arg('expect-commit',report.version.sha);
assert.equal(report.version.sha,expected,'packaged commit must match before opening the browser');
const save=()=>fs.writeFileSync(path.join(out,'capture_'+label+'.json'),JSON.stringify(report,null,2)+'\n');
const mime={'.html':'text/html','.js':'text/javascript','.json':'application/json','.css':'text/css','.wasm':'application/wasm','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.svg':'image/svg+xml','.woff2':'font/woff2','.ogg':'audio/ogg'};
const server=http.createServer((req,res)=>{
  try{
    const rel=decodeURIComponent(new URL(req.url,'http://localhost').pathname).slice(1)||'index.html';
    const source=overlay&&/^(js\/lm\/(thptnq_[a-z_]+|night_glow)|js\/nq\/world\/drum_strike)\.js$/.test(rel)?path.resolve(overlay):root,file=path.resolve(source,rel);
    if(!file.startsWith(source+path.sep)||!fs.statSync(file).isFile())throw Error('missing');
    res.setHeader('Content-Type',mime[path.extname(file)]??'application/octet-stream');res.setHeader('Cache-Control','no-store');fs.createReadStream(file).pipe(res);
  }catch{res.writeHead(404);res.end('missing');}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
let game;
try{
  for(const tier of arg('tiers','3,1').split(',').map(Number))for(const time of arg('times','day,night').split(',')){
    const run={tier,time,pageErrors:[],shots:[]};report.runs.push(run);save();
    try{
      game=await openGame({port:server.address().port,quality:tier===3?'full':'lite',viewport:tier===3?{width:1280,height:960}:{width:390,height:844},mobile:tier===1,deviceScaleFactor:1,blockServiceWorkers:true,seed:321,
        chromeArgs:['--use-angle=metal'],extra:'&server=off&assetsrc=pages&nq2011=1&time='+ (time==='day'?10.5:21)+'&timefreeze=1&qaTier='+tier,
        beforeNavigate:pg=>{pg.on('pageerror',e=>run.pageErrors.push(e.message));return pg.route('**/*',r=>{const u=new URL(r.request().url());return ['127.0.0.1','localhost'].includes(u.hostname)||['data:','blob:'].includes(u.protocol)?r.continue():r.abort();});}});
      assert.ok(game.hpReadyMs,'boots to city');assert.equal(game.tier,tier);assert.match(game.gpu,/Apple|Metal/i);assert.doesNotMatch(game.gpu,/SwiftShader|software|llvmpipe/i);
      run.gpu=game.gpu;run.bootMs=game.hpReadyMs;
      const pg=game.pg;await pg.evaluate(async()=>{await __hp.nq?.ready;for(const d of document.querySelectorAll('dialog[open]'))d.close();__hp.teleport(-240,283,0,.3,8);});
      await pg.waitForTimeout(5000);
      run.openingMeshes=await pg.evaluate(()=>{const rows=[];__hp.scene.traverse(o=>{if(o.material?.userData?.nqFinalInstances)rows.push({name:o.name,instances:o.isInstancedMesh,count:o.count,installed:o.userData.nqFinalInstalled,noCull:o.userData.noCull,turns:o.geometry.getAttribute('nqOpeningTurn')?.count});});return rows;});
      await pg.evaluate(()=>{__hp.renderer.domElement.dataset.nqfinal='';});
      await pg.addStyleTag({content:'body *{visibility:hidden!important}canvas[data-nqfinal]{visibility:visible!important}'});
      for(const c of selected){
        await pg.evaluate(async c=>{const hp=__hp,T=await import('three'),aspect=hp.camera.aspect,span=c.ortho/Math.min(1,aspect),cam=c.ortho?new T.OrthographicCamera(-span*aspect/2,span*aspect/2,span/2,-span/2,.1,500):hp.camera;cam.position.set(...c.eye);cam.up.set(0,c.ortho?0:1,c.ortho?-1:0);cam.fov=2*Math.atan(Math.tan(c.hFOV*Math.PI/360)/cam.aspect)*180/Math.PI;cam.updateProjectionMatrix();cam.lookAt(...c.target);if(c.roll)cam.rotateZ(c.roll*Math.PI/180);cam.updateMatrixWorld();hp._aerialCam=cam;},c);
        await pg.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
        const name=label+'_T'+tier+'_'+time+'_'+c.id+'.jpg';await pg.screenshot({path:path.join(out,name),type:'jpeg',quality:88});assert.ok(fs.statSync(path.join(out,name)).size<=2e6);
        run.shots.push({camera:c.id,file:name});
        if(c.id==='yard_west')run.perf=await pg.evaluate(async()=>{
          const samples=[];let last=performance.now();for(let i=0;i<180;i++){await new Promise(requestAnimationFrame);const now=performance.now();if(i>29)samples.push(now-last);last=now;}samples.sort((a,b)=>a-b);
          return {tier:__hp.tier,gpu:__hp.gpu,medianMs:samples[Math.floor(samples.length/2)],p95Ms:samples[Math.floor(samples.length*.95)],render:{...__hp.renderer.info.render}};
        });save();
      }
      assert.deepEqual(run.pageErrors,[]);assert.deepEqual(game.errors,[]);assert.deepEqual(game.failedResponses,[]);run.ok=true;
    }catch(e){run.ok=false;run.failure=e.stack;process.exitCode=1;}
    finally{
      const closing=game;
      try{await closing?.close();}catch(e){run.ok=false;run.failure=e.stack;process.exitCode=1;}
      run.errors=closing?.errors??[];run.http=closing?.failedResponses??[];
      if(run.pageErrors.length||run.errors.length||run.http.length){run.ok=false;process.exitCode=1;}
      if(JSON.parse(fs.readFileSync(path.join(root,'version.json'))).sha!==expected){run.ok=false;run.failure='Packaged commit changed during capture';process.exitCode=1;}
      game=null;save();
    }
    console.log('NQROOF1_GPU',JSON.stringify({label,tier,time,ok:run.ok,shots:run.shots.length,gpu:run.gpu,failure:run.failure}));
  }
}finally{await game?.close();const closed=new Promise(r=>server.close(r));server.closeAllConnections();await closed;save();}

process.exit(process.exitCode||0);
