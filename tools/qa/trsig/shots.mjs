import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {openGame} from '../launch.mjs';
import {serveRoot} from './server.mjs';
import {auditScene} from './scene_audit.mjs';
import {headVisibility} from './visibility.mjs';
const argv=process.argv.slice(2),opt=(k,d)=>{const i=argv.indexOf('--'+k);return i<0?d:argv[i+1];};
const root=path.resolve(opt('root',fileURLToPath(new URL('../../../',import.meta.url))));
const out=path.resolve(opt('out',process.env.OUT||'jobs-out/TRSIG')),version=opt('version','final');
fs.mkdirSync(path.join(out,'shots'),{recursive:true});
const server=await serveRoot(root,out),records=[],boots=[],audits=[];
const sourceHashes=Object.fromEntries(['js/world.js','js/roadnet.js','js/roadmarks.js','js/traffic_signals.js'].map(file=>[file,createHash('sha256').update(fs.readFileSync(path.join(root,file))).digest('hex')]));
const targets=[[41,59],[-39.2,-4.2],[36.3,-101.9],[357.5,-261.1],[220,401],[-541,-470],[-35,79]];
const modes=argv.includes('--audit-only')?[['full',12]]:[['full',12],['full',21],['lite',12],['lite',21]];
const nearOnly=argv.includes('--near-only');
const source=fs.readFileSync(path.join(root,'js/world.js'),'utf8'),marker='  world.freezeStatic = (shadowOn) => {';
if(!source.includes(marker))throw Error('pre-freeze observation site missing');
const observed=source.replace(marker,marker+'\n    globalThis.__trsigPreFreezeResult = globalThis.__trsigAuditScene?.({scene,world,THREE});');
fs.writeFileSync(path.join(out,`${version}-scene-observer.json`),JSON.stringify({sourceSha256:createHash('sha256').update(source).digest('hex'),
  observation:'capture original meshes before freezeStatic merges away the decorative signal spheres',injectedStatement:'globalThis.__trsigPreFreezeResult = globalThis.__trsigAuditScene?.({scene,world,THREE});'},null,2)+'\n');
try{
  for(const [quality,time]of modes){
    const g=await openGame({port:server.port,quality,seed:1616,extra:`&time=${time}&timefreeze=1&weather=clear&assetsrc=pages`,viewport:{width:1440,height:900},blockServiceWorkers:true,
      // Coach persists its disabled boolean as "off"; set it before boot.
      initialStorage:{'hp3d.coach.enabled':'off'},
      beforeNavigate:async pg=>{
        await pg.route('**/*',route=>new URL(route.request().url()).hostname==='127.0.0.1'?route.continue():route.abort());
        await pg.addInitScript({content:`globalThis.__trsigAuditScene = ${auditScene.toString()};`});
        await pg.route('**/js/world.js',route=>route.fulfill({contentType:'text/javascript',body:observed}));
      }});
    const boot={version,quality,time,tier:g.tier,gpu:g.gpu,hpReadyMs:g.hpReadyMs,errors:g.errors,sourceHashes};boots.push(boot);
    try{
      if(!g.hpReadyMs)throw Error('World not ready');
      if(!/Apple/i.test(g.gpu)||!/Metal/i.test(g.gpu)||/SwiftShader|D3D11|software|llvmpipe/i.test(g.gpu))throw Error('Apple Metal GPU required');
      await g.cleanUI();
      await g.pg.waitForFunction(()=>!!window.__hp.resident?.coach&&
        (window.__hp.resident.progress.state.paused||!!document.querySelector('[data-coach="resident.later"]')),null,{timeout:30000});
      boot.coach=await g.pg.evaluate(()=>{
        const coach=window.__hp.resident?.coach;
        if(!coach)throw Error('resident coach API missing');
        coach.setEnabled(false);
        // The resident lesson card is separate from the pointer overlay.
        document.querySelector('[data-coach="resident.later"]')?.click();
        return {enabled:coach.enabled,stored:localStorage.getItem('hp3d.coach.enabled'),lessonPaused:window.__hp.resident.progress.state.paused};
      });
      if(boot.coach.enabled!==false)throw Error('coach still enabled');
      if(!boot.coach.lessonPaused)throw Error('resident lesson still active');
      await g.pg.addStyleTag({content:'#coach-overlay,#resident-coach{display:none!important;visibility:hidden!important}'});
      boot.coach.visible=await g.pg.evaluate(()=>['coach-overlay','resident-coach'].some(id=>
        document.getElementById(id)?.checkVisibility({checkOpacity:true,checkVisibilityCSS:true})));
      if(boot.coach.visible)throw Error('coach still visible');
      const snapshot=await g.pg.evaluate(()=>globalThis.__trsigPreFreezeResult);
      if(!snapshot)throw Error('pre-freeze audit did not run');
      audits.push({...snapshot,version,quality,time,tier:g.tier,gpu:g.gpu});
      if(argv.includes('--audit-only'))continue;
      // Retain the 12/25 m review poses as diagnostics. The evidence pose is
      // closer (8 m), before the canopy; no world placement is changed here.
      for(let target=0;target<targets.length;target++)for(const [view,driverDistance] of
        (target===3?[['driver',25],['driver-check',12],['driver-near',8],...(!nearOnly?[['pedestrian',null]]:[])]:!nearOnly?[['driver',25],['pedestrian',null]]:[])){
        const pose=await g.pg.evaluate(async({point,view,driverDistance})=>{
          const hp=window.__hp,T=hp.THREE,net=hp.world.roadNet;
          const candidates=net.signals.filter(s=>Math.hypot(s.jx-point[0],s.jz-point[1])<3);
          // The first approach remains the 12/25 m obstruction diagnostic.
          // Show the neighbouring approach for the clear 8 m evidence frame.
          const approachIndex=view==='driver-near'?1:0;
          const s=candidates.sort((a,b)=>(a.entry??0)-(b.entry??0))[approachIndex];
          if(!s)return {missing:true,junction:point};
          let l=net.signalLines?.find(l=>l.ref===s.entry);
          if(!l){const control=hp.traffic.junctionControl.controls.get(s.entry),edge=hp.traffic.graph.edges[s.entry>>1];
            if(control&&edge){const {edgePoint}=await import('./js/roadgraph.js');l={...edgePoint(edge,s.entry&1,control.stop,{}),sw:control.a.sw??3.5};}}
          const dx=l?-l.tx:s.dx,dz=l?-l.tz:s.dz;
          const nx=l?l.tz:s.nx,nz=l?-l.tx:s.nz,side=s.side??1;
          hp.teleport(s.x,s.z);if(hp.player)hp.player.visible=false;
          const cam=new T.PerspectiveCamera(view.startsWith('driver')?48:55,1440/900,.05,1200);
          let eye,look;
          if(view.startsWith('driver')){
            const lateral=view==='driver-near'?.5:Math.min(s.hw*.5,3),x=l?.x??s.x,z=l?.z??s.z;
            eye=[x+dx*driverDistance-nx*lateral,s.y+1.5,z+dz*driverDistance-nz*lateral];
            look=[s.x+side*nx*1.7,s.y+3.7,s.z+side*nz*1.7];
          }else{
            const lateral=2*s.hw+(l?.sw??3.5)/2;
            eye=[s.x+side*nx*lateral+dx*2,s.y+1.6,s.z+side*nz*lateral+dz*2];
            look=[s.x+side*nx*.215,s.y+1.85,s.z+side*nz*.215];
          }
          cam.position.set(...eye);cam.lookAt(...look);cam.updateMatrixWorld();hp._aerialCam=cam;
          return {junction:point,driverDistance,approachIndex,pole:{x:s.x,y:s.y,z:s.z,side:s.side,entry:s.entry,phase:s.phase},eye,look};
        },{point:targets[target],view,driverDistance});
        if(pose.missing){records.push({version,quality,time,view,...pose});continue;}
        await g.pg.waitForTimeout(700);
        const phase=await g.pg.evaluate(async entry=>{
          const s=window.__hp.world.roadNet.signals.find(s=>s.entry===entry),{signalState}=await import('./js/traffic_rules.js'),state=signalState(s);
          return {vehicle:state.vehicle,pedestrian:state.pedestrian,remaining:state.remaining,walkRemaining:state.walkRemaining};
        },pose.pole.entry);
        const visibility=target===3&&view.startsWith('driver')?await g.pg.evaluate(headVisibility,{eye:pose.eye,entry:pose.pole.entry}):null;
        const ui=await g.pg.evaluate(()=>({coach:window.__hp.resident.coach.enabled,lessonPaused:window.__hp.resident.progress.state.paused,
          visible:['coach-overlay','resident-coach'].some(id=>document.getElementById(id)?.checkVisibility({checkOpacity:true,checkVisibilityCSS:true}))}));
        if(ui.coach||!ui.lessonPaused||ui.visible)throw Error('coach/lesson visible before screenshot');
        const file=`${version}-t${g.tier}-${time}-j${target+1}-${view}.png`;
        await g.pg.screenshot({path:path.join(out,'shots',file)});
        records.push({file,version,quality,time,tier:g.tier,gpu:g.gpu,view,phase,visibility,ui,...pose});
        if(visibility)console.log('TRSIG_HEAD_VISIBILITY '+JSON.stringify({tier:g.tier,time,view,distance:driverDistance,heads:visibility}));
      }
    }finally{await g.close();}
    fs.writeFileSync(path.join(out,`${version}-shots.json`),JSON.stringify({boots,records},null,2)+'\n');
    fs.writeFileSync(path.join(out,`${version}-scene_audit.json`),JSON.stringify(audits,null,2)+'\n');
  }
}finally{
  await server.close();
  fs.writeFileSync(path.join(out,`${version}-shots.json`),JSON.stringify({boots,records},null,2)+'\n');
  fs.writeFileSync(path.join(out,`${version}-scene_audit.json`),JSON.stringify(audits,null,2)+'\n');
}
const contact=`<!doctype html><meta charset="utf-8"><title>TRSIG ${version}</title><style>body{background:#222;color:#eee;font:14px system-ui}main{display:grid;grid-template-columns:repeat(4,1fr);gap:8px}img{width:100%}figure{margin:0}figcaption{padding:4px}</style><main>`+
  records.filter(r=>r.file).map(r=>`<figure><a href="shots/${r.file}"><img src="shots/${r.file}"></a><figcaption>${r.file}</figcaption></figure>`).join('')+'</main>';
fs.writeFileSync(path.join(out,`${version}-contact.html`),contact);
console.log(JSON.stringify({version,boots:boots.length,frames:records.filter(r=>r.file).length,errors:boots.flatMap(b=>b.errors)}));
if(boots.some(b=>b.errors.length))process.exitCode=1;
