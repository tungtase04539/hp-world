// NQROOMS2: packaged city, fixed room/yard cameras; run through gpulock.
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
const out=path.resolve(arg('out','/Users/macstudio/hp-world-work/jobs-out/ROOMS2_SHARED'));
const attach=arg('attach',process.env.MAC_ATTACH_DIR);
const label=arg('label','before');
const overlay=arg('overlay','');
assert.ok(attach,'--attach or MAC_ATTACH_DIR is required');
fs.mkdirSync(out,{recursive:true});
const cameras=[];
const photos=JSON.parse(fs.readFileSync(path.join(attach,'jobs-out/NQMAP/photos/photo_links.json'))).photos;
for(const id of ['N124','N039','N037','N047','N083','N085','N130','N146','N187']){
  const c=photos.find(p=>p.id===id),yaw=c.dir_deg*Math.PI/180,eye=[c.cam[0],3.65,c.cam[1]];
  const pitch=id==='N124'?.20:id==='N037'?.08:0;
  cameras.push({id,photo:id,eye,target:[eye[0]+Math.sin(yaw)*10,eye[1]+pitch*10,eye[2]-Math.cos(yaw)*10],hFOV:id==='N047'?80:90,roll:0});
}
const E=NQ_PLAN.elements;
const frame=q=>{let f=basis(...q.yard_face);return uv(f,centre(q.poly))[1]>0?basis(q.yard_face[1],q.yard_face[0]):f;};
// NQWIN1: photo_links used an earlier room grid. Anchor close views to the
// approved current door catalogue, then use identical cameras in both packages.
{const f=frame(E.D7),bw=f.L/13;
 for(const [id,u,v,tu,tv,y,ty]of [['N124',6.6*bw,7,8.6*bw,-2.2,3.65,7],['N047',1.3*bw,1.0,1.5*bw,-2.3,3.65,3.8]]){
  const c=cameras.find(c=>c.id===id),p=at(f,u,v),t=at(f,tu,tv);Object.assign(c,{eye:[p[0],y,p[1]],target:[t[0],ty,t[1]],hFOV:id==='N047'?80:90});
 }
}
for(const id of ['D7','D8','J1','J2'])for(const row of [0,1]){
  const q=E[id],f=frame(q),p=at(f,Math.min(2,f.L*.2),-1.1),t=at(f,f.L-.6,-1.2),y=2.08+row*q.upperFloor+1.6;
  cameras.push({id:id+'_veranda_'+row,eye:[p[0],y,p[1]],target:[t[0],y,t[1]],hFOV:90});
}
{const P=E.D4.loggia,f=basis(P[3],P[2]);for(const row of [0,1]){const p=at(f,1.3,-1.1),t=at(f,f.L-1,-1.15),y=3.68+row*4.5;cameras.push({id:'D4_veranda_'+row,eye:[p[0],y,p[1]],target:[t[0],y,t[1]],hFOV:90});}}
for(const id of ['S2','S8','S9']){
  const q=E[id],host=E[id==='S9'?'D8':'D7'],f=frame(host),box=q.poly.map(p=>uv(f,p)),u=(Math.min(...box.map(p=>p[0]))+Math.max(...box.map(p=>p[0])))/2;
  const p=at(f,u,-.8),t=centre(q.poly);
  cameras.push({id:id+'_hall',eye:[p[0],3.65,p[1]],target:[t[0],4.5,t[1]],hFOV:90});
}
for(const id of ['D7','D8']){const q=E[id],f=frame(q),p=at(f,f.L*.4,-4),t=at(f,f.L*.4,1);cameras.push({id:id+'_inside',eye:[p[0],3.65,p[1]],target:[t[0],3.65,t[1]],hFOV:90});}
const yard=centre(E.Y1.poly);
for(const [id,d]of [['north',[0,-1]],['east',[1,0]],['south',[0,1]],['west',[-1,0]]])cameras.push({id:'yard_'+id,eye:[yard[0],3.68,yard[1]],target:[yard[0]+d[0]*25,6,yard[1]+d[1]*25],hFOV:90});
for(const [id,eye,d]of [
  ['junction_D6_north',[-269.278,8.555,269.924],[-1.126,.6,-.472]],
  ['junction_D6_south',[-261.421,9.695,306.052],[-.828,.6,.897]],
  ['junction_J2',[-259.765,9.67,313.693],[.977,0,-.213]],
])cameras.push({id,eye,target:eye.map((v,i)=>v+d[i]*10),hFOV:90});
// NQROOMS2: camera pairs share the exact baseline catalogue, not edited runtime metadata.
const entries=JSON.parse(fs.readFileSync(path.join(root,'content/nq/entries.json'))).rooms;
const openings=JSON.parse(fs.readFileSync('E/base-openings.json'));
for(const [id,offset]of [['N048',-.45],['N050',.55]]){
 const e=entries.find(e=>e.id==='P11'),a=e.door,yaw=a.yaw*Math.PI/180;
 cameras.push({id,photo:id,eye:[a.x+Math.sin(yaw)*1.15+Math.cos(yaw)*offset,a.y+1.6,a.z+Math.cos(yaw)*1.15-Math.sin(yaw)*offset],target:[a.x,a.y+1.5,a.z],hFOV:72});
}
for(const host of ['D7','D8','D6','D4','D1','J1','J2','G1a','G1b'])for(const floor of [0,1]){
 const rows=openings.filter(o=>o.host===host&&o.row===floor&&o.type!=='shutter'&&(o.door||host==='D1'));
 for(const [index,o]of [rows[0],rows[Math.floor(rows.length/2)],rows.at(-1)].entries()){
  if(!o)continue;const x=(o.u0+o.u1)/2,f=o.frame,p=at(f,x,.9),t=at(f,x,-1.3),y=2.08+(o.floor||0)+1.6;
  cameras.push({id:`${host}_into_${floor}_${index}`,eye:[p[0],y,p[1]],target:[t[0],y,t[1]],hFOV:80});
 }
}
for(const floor of [0,1]){const f=frame(E.D6),p=at(f,2,-1.2),t=at(f,f.L-2,-1.2),y=3.68+floor*E.D6.upperFloor;cameras.push({id:'D6_veranda_'+floor,eye:[p[0],y,p[1]],target:[t[0],y,t[1]],hFOV:90});}
const colourOpenings={N047:openings.find(o=>o.host==='D7'&&o.room===11&&o.door),colour_D6:openings.find(o=>o.host==='D6'&&o.room===6&&o.door)};
{const o=colourOpenings.colour_D6,f=o.frame,x=(o.u0+o.u1)/2,p=at(f,x,2.2),t=at(f,x,-.225),y=2.08+(o.v0+o.v1)/2;cameras.push({id:'colour_D6',eye:[p[0],y,p[1]],target:[t[0],y,t[1]],hFOV:80});}
const only=arg('cameras','').split(',').filter(Boolean),selected=only.length?cameras.filter(c=>only.includes(c.id)):cameras;
const report={label,overlay:overlay||null,version:JSON.parse(fs.readFileSync(path.join(root,'version.json'))),cameras:selected,runs:[]};
const expected=arg('expect-commit',report.version.sha);
assert.equal(report.version.sha,expected,'packaged commit must match before opening the browser');
const save=()=>fs.writeFileSync(path.join(out,label+'_capture.json'),JSON.stringify(report,null,2)+'\n');
const mime={'.html':'text/html','.js':'text/javascript','.json':'application/json','.css':'text/css','.wasm':'application/wasm','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.svg':'image/svg+xml','.woff2':'font/woff2','.ogg':'audio/ogg'};
const server=http.createServer((req,res)=>{
  try{
    const rel=decodeURIComponent(new URL(req.url,'http://localhost').pathname).slice(1)||'index.html';
    const source=overlay&&/^(js\/lm\/(thptnq_[a-z_]+|night_glow)|js\/nq\/world\/drum_strike)\.js$/.test(rel)&&fs.existsSync(path.resolve(overlay,rel))?path.resolve(overlay):root,file=path.resolve(source,rel);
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
      console.log('NQROOMS2_CAPTURE_STAGE',label,tier,time,'acquiring GPU / boot');
      game=await openGame({port:server.address().port,quality:tier===3?'full':'lite',viewport:tier===3||arg('equal-view','0')==='1'?{width:1280,height:960}:{width:390,height:844},mobile:tier===1,deviceScaleFactor:1,blockServiceWorkers:true,seed:321,
        chromeArgs:['--use-angle=metal'],extra:'&server=off&assetsrc=pages&nq2011=1&time='+ (time==='day'?12:21)+'&timefreeze=1&qaTier='+tier,
        beforeNavigate:pg=>{pg.on('pageerror',e=>run.pageErrors.push(e.message));return pg.route('**/*',r=>{const u=new URL(r.request().url());return ['127.0.0.1','localhost'].includes(u.hostname)||['data:','blob:'].includes(u.protocol)?r.continue():r.abort();});}});
      assert.ok(game.hpReadyMs,'boots to city');assert.equal(game.tier,tier);assert.match(game.gpu,/Apple|Metal/i);assert.doesNotMatch(game.gpu,/SwiftShader|software|llvmpipe/i);
      run.gpu=game.gpu;run.bootMs=game.hpReadyMs;run.traffic='off';
      console.log('NQROOMS2_CAPTURE_STAGE',label,tier,time,'campus readiness');
      const pg=game.pg;await pg.evaluate(async()=>{let timer;try{await Promise.race([__hp.nq?.ready,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('Campus readiness exceeded 90 seconds')),90000);})]);}finally{clearTimeout(timer);}for(const d of document.querySelectorAll('dialog[open]'))d.close();__hp.teleport(-240,283,0,.3,8);__hp.traffic.setEnabled(false);});
      await pg.waitForTimeout(10000);
      if(arg('shadow-ranges','')){
        run.experiment='exclude only mapped room layers from shadow passes';
        await pg.evaluate(async ranges=>{
          const T=await import('/lib/three.module.js'),mesh=__hp.scene.getObjectByName('lmp_thptnq_nq_opening_frames'),g=mesh.geometry,mask=new Float32Array(g.attributes.position.count);
          for(const [start,count]of ranges)for(let i=start;i<start+count;i++)mask[g.index.array[i]]=1;
          g.setAttribute('nqRoomLayer',new T.Float32BufferAttribute(mask,1));
          for(const [key,Type]of [['customDepthMaterial',T.MeshDepthMaterial],['customDistanceMaterial',T.MeshDistanceMaterial]]){
            const m=new Type({map:mesh.material.map,alphaTest:mesh.material.alphaTest,side:mesh.material.side});
            if(key==='customDepthMaterial')m.depthPacking=T.RGBADepthPacking;
            m.onBeforeCompile=s=>{s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute float nqRoomLayer;').replace('#include <project_vertex>','#include <project_vertex>\nif(nqRoomLayer>0.5)gl_Position=vec4(2.0,2.0,2.0,1.0);');};
            m.customProgramCacheKey=()=> 'nqrooms2-shadow-probe';mesh[key]=m;
          }
          __hp.renderer.shadowMap.needsUpdate=true;
        },JSON.parse(fs.readFileSync(arg('shadow-ranges',''))));
      }
      if(arg('light-probe','0')==='1'){
        run.experiment='skip BRDF for lights whose contribution is exactly zero';
        await pg.evaluate(async()=>{
          const T=await import('/lib/three.module.js'),m=__hp.scene.getObjectByName('lmp_thptnq_nq_opening_frames').material,prior=m.onBeforeCompile;
          m.onBeforeCompile=function(s,...args){prior.call(this,s,...args);s.fragmentShader=s.fragmentShader.replace('#include <lights_fragment_begin>',T.ShaderChunk.lights_fragment_begin.replaceAll('RE_Direct( directLight,','if ( directLight.visible ) RE_Direct( directLight,'));};
          m.customProgramCacheKey=()=> 'nqrooms2-zero-light-probe';m.needsUpdate=true;
        });
      }
      if(arg('ambient-probe','')){
        run.experiment='room atlas receives ambient sky and stable emission, without exterior direct lights';
        await pg.evaluate(async ranges=>{
          const T=await import('/lib/three.module.js'),mesh=__hp.scene.getObjectByName('lmp_thptnq_nq_opening_frames'),g=mesh.geometry,m=mesh.material,mask=new Float32Array(g.attributes.position.count),prior=m.onBeforeCompile;
          for(const [start,count]of ranges)for(let i=start;i<start+count;i++)mask[g.index.array[i]]=1;
          g.setAttribute('nqRoomLayer',new T.Float32BufferAttribute(mask,1));
          m.onBeforeCompile=function(s,...args){
            prior.call(this,s,...args);
            s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute float nqRoomLayer; varying float vNqRoomLayer;').replace('#include <begin_vertex>','#include <begin_vertex>\nvNqRoomLayer=nqRoomLayer;');
            s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying float vNqRoomLayer;').replace('#include <lights_physical_fragment>','if(vNqRoomLayer<0.5){\n#include <lights_physical_fragment>').replace('#include <aomap_fragment>',`#include <aomap_fragment>
}else{
vec3 roomIrradiance=getAmbientLightIrradiance(ambientLightColor);
#if NUM_HEMI_LIGHTS > 0
#pragma unroll_loop_start
for ( int i = 0; i < NUM_HEMI_LIGHTS; i ++ ) {
roomIrradiance+=getHemisphereLightIrradiance(hemisphereLights[ i ],normal);
}
#pragma unroll_loop_end
#endif
reflectedLight.indirectDiffuse=diffuseColor.rgb*roomIrradiance*RECIPROCAL_PI;
}`);
          };
          m.customProgramCacheKey=()=> 'nqrooms2-ambient-room-probe';m.needsUpdate=true;
        },JSON.parse(fs.readFileSync(arg('ambient-probe',''))));
      }
      console.log('NQROOMS2_CAPTURE_STAGE',label,tier,time,'fixed cameras');
      run.openingMeshes=await pg.evaluate(()=>{const rows=[];__hp.scene.traverse(o=>{const m=o.material;if(m?.userData?.nqwin2)rows.push({name:o.name,triangles:o.geometry.index?.count/3,type:m.type,transparent:m.transparent,depthWrite:m.depthWrite,alphaTest:m.alphaTest,emissiveIntensity:m.emissiveIntensity,map:[m.map.image.width,m.map.image.height],roughnessMap:!!m.roughnessMap,dielectric:m.metalness===0,skyEnvironment:!!__hp.scene.environment,closure:o.userData.nqrooms2Night?.state()??null});});return rows;});
      if(arg('closure-test','0')==='1'){
        run.closure=await pg.evaluate(async time=>{
          const mesh=__hp.scene.getObjectByName('lmp_thptnq_nq_opening_frames'),state=mesh?.userData.nqrooms2Night;
          if(!state)return null;
          const rows=[];for(const hour of [18.499,18.5,5.999,6]){__hp.setTime(hour/24);await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(r))));rows.push({hour,...state.state()});}
          __hp.setTime((time==='day'?12:21)/24);await new Promise(requestAnimationFrame);return rows;
        },time);
        assert.deepEqual(run.closure?.map(r=>r.closed),[false,true,true,false]);
      }
      await pg.evaluate(()=>{__hp.renderer.domElement.dataset.nqfinal='';});
      await pg.addStyleTag({content:'body *{visibility:hidden!important}canvas[data-nqfinal]{visibility:visible!important}'});
      for(const c of selected){
        await pg.evaluate(c=>{const hp=__hp,cam=hp.camera;cam.position.set(...c.eye);cam.up.set(0,1,0);cam.fov=2*Math.atan(Math.tan(c.hFOV*Math.PI/360)/cam.aspect)*180/Math.PI;cam.updateProjectionMatrix();cam.lookAt(...c.target);if(c.roll)cam.rotateZ(c.roll*Math.PI/180);cam.updateMatrixWorld();hp._aerialCam=cam;},c);
        await pg.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
        if(colourOpenings[c.id]){
          run.patches||={};run.patches[c.id]=await pg.evaluate(async ({o,tier})=>{
            const T=await import('/lib/three.module.js'),z=tier<2&&!o.arch?-.001:-o.depth,y=o.v1-(o.rise||0)-Math.max((o.v1-o.v0)*9/124,(o.v1-o.v0-(o.rise||0))*.17);
            // Builder foundation is 2 m; 2.08 m is the walking deck, not the atlas origin.
            return [.18,.32,.68,.82].map(t=>{const x=o.u0+(o.u1-o.u0)*t,p=new T.Vector3(o.frame.a[0]+o.frame.u[0]*x+o.frame.n[0]*z,y+2,o.frame.a[1]+o.frame.u[1]*x+o.frame.n[1]*z).project(__hp.camera);return {x:(p.x*.5+.5)*innerWidth,y:(.5-p.y*.5)*innerHeight};});
          },{o:colourOpenings[c.id],tier});
        }
        const name=label+'_T'+tier+'_'+time+'_'+c.id+'.jpg';await pg.screenshot({path:path.join(out,name),type:'jpeg',quality:88});assert.ok(fs.statSync(path.join(out,name)).size<=2e6);
        run.shots.push({camera:c.id,file:name});
        if(['yard_west','D7_veranda_0'].includes(c.id)){run.perfs||={};run.perfs[c.id]=await pg.evaluate(async()=>{
          const renderer=__hp.renderer,gl=renderer.getContext(),ext=gl.getExtension('EXT_disjoint_timer_query_webgl2'),old=renderer.render,cpu=[],queries=[],samples=[],counts=[];let frame=0,passFrame=-1,pass=0;
          renderer.render=function(...args){const t=performance.now(),q=ext&&!gl.getQuery(ext.TIME_ELAPSED_EXT,gl.CURRENT_QUERY)?gl.createQuery():null;if(q)gl.beginQuery(ext.TIME_ELAPSED_EXT,q);
            if(passFrame!==frame){passFrame=frame;pass=0;}const ordinal=pass++;
            try{return old.apply(this,args);}finally{if(q){gl.endQuery(ext.TIME_ELAPSED_EXT);queries.push({q,frame,pass:ordinal});}cpu.push({frame,ms:performance.now()-t});counts.push({frame,calls:renderer.info.render.calls,triangles:renderer.info.render.triangles});}};
          let last=performance.now();try{for(let i=0;i<180;i++){frame=i;await new Promise(requestAnimationFrame);const now=performance.now();if(i>29)samples.push(now-last);last=now;}}finally{renderer.render=old;}
          for(let i=0;i<120&&queries.some(({q})=>!gl.getQueryParameter(q,gl.QUERY_RESULT_AVAILABLE));i++)await new Promise(requestAnimationFrame);
          const gpu=!ext||gl.getParameter(ext.GPU_DISJOINT_EXT)?[]:queries.filter(({q})=>gl.getQueryParameter(q,gl.QUERY_RESULT_AVAILABLE)).map(({q,frame,pass})=>({frame,pass,ms:gl.getQueryParameter(q,gl.QUERY_RESULT)/1e6}));for(const {q} of queries)gl.deleteQuery(q);
          const perFrame=(rows,key='ms')=>{const sums=new Map();for(const r of rows)sums.set(r.frame,(sums.get(r.frame)||0)+r[key]);return [...sums.values()];};
          const stats=a=>{a=a.slice(30).sort((a,b)=>a-b);return a.length?{n:a.length,medianMs:a[Math.floor(a.length/2)],p95Ms:a[Math.floor(a.length*.95)]}:null;};samples.sort((a,b)=>a-b);
          // Metal can assign several pass queries the same command-buffer interval.
          // One query around the entire frame measures their union, without summing overlaps.
          const frameQueries=[];let current=null;
          renderer.render=function(...args){if(ext&&!current&&!gl.getQuery(ext.TIME_ELAPSED_EXT,gl.CURRENT_QUERY)){current=gl.createQuery();gl.beginQuery(ext.TIME_ELAPSED_EXT,current);}return old.apply(this,args);};
          try{for(let i=0;i<180;i++){await new Promise(requestAnimationFrame);if(current){gl.endQuery(ext.TIME_ELAPSED_EXT);frameQueries.push(current);current=null;}}}
          finally{renderer.render=old;if(current){gl.endQuery(ext.TIME_ELAPSED_EXT);gl.deleteQuery(current);}}
          for(let i=0;i<120&&frameQueries.some(q=>!gl.getQueryParameter(q,gl.QUERY_RESULT_AVAILABLE));i++)await new Promise(requestAnimationFrame);
          const frameTimes=!ext||gl.getParameter(ext.GPU_DISJOINT_EXT)?[]:frameQueries.filter(q=>gl.getQueryParameter(q,gl.QUERY_RESULT_AVAILABLE)).map(q=>gl.getQueryParameter(q,gl.QUERY_RESULT)/1e6);
          for(const q of frameQueries)gl.deleteQuery(q);
          return {tier:__hp.tier,gpu:__hp.gpu,medianMs:samples[Math.floor(samples.length/2)],p95Ms:samples[Math.floor(samples.length*.95)],renderCpu:stats(perFrame(cpu)),renderGpu:stats(perFrame(gpu)),frameGpu:stats(frameTimes),gpuPasses:[...new Set(gpu.map(q=>q.pass))].map(pass=>({pass,...stats(gpu.filter(q=>q.pass===pass).map(q=>q.ms))})),frameCalls:stats(perFrame(counts,'calls'))?.medianMs,frameTriangles:stats(perFrame(counts,'triangles'))?.medianMs,render:{...renderer.info.render}};
        });}save();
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
    console.log('NQROOMS2_GPU',JSON.stringify({label,tier,time,ok:run.ok,shots:run.shots.length,gpu:run.gpu,failure:run.failure}));
  }
}finally{await game?.close();server.closeAllConnections();await new Promise(r=>server.close(r));save();}

process.exit(process.exitCode||0);
