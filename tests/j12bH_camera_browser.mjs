// Production orbit + real N1 pose, real trees/HUD and natural wind. Manual clock;
// angles are geometric bounds, never SwiftShader timing/performance estimates.
import fs from 'node:fs';import assert from 'node:assert/strict';
import {browserFixture,bootGame,settleTeleport} from './helpers/j12bH_browser.mjs';
const view=process.argv[2]||'landscape',sizes={phone:[390,844,true],landscape:[844,390,true],pc:[1280,720,false]};
const [width,height,touch]=sizes[view],f=await browserFixture({width,height,touch,dpr:1});
const dest='/work/evidence/j12bH/browser-camera-'+view+'.json';
try{
 await bootGame(f);await f.page.evaluate(()=>{__hp.teleport(-6,91,0,.34,13);__j12.game.cam.lastDrag=-Infinity;});await settleTeleport(f);
 await f.page.evaluate(async()=>{await __hp.hooks.interactions(__hp.pState.pos,__j12.game).find(h=>h.kind==='kite').run();__hp.kite.freeze(true);});
 const result=await f.page.evaluate(()=>{
  const g=__j12.game,k=__hp.kite,T=__hp.THREE,previous=g.camera.quaternion.clone(),p=new T.Vector3(),rows=[];
  const project=(x,y,z)=>{p.set(x,y,z).project(g.camera);return [(p.x+1)*innerWidth/2,(1-p.y)*innerHeight/2,p.z];};
  const rects=['.kite-strip','.kite-exit','.kite-place'].map(selector=>{const r=document.querySelector(selector).getBoundingClientRect();return {selector,x:r.x,y:r.y,w:r.width,h:r.height};});
  let frame=0;
  function tick(phase,mx=0,mz=0){
   g.pState.pos.x+=mx/60;g.pState.pos.z+=mz/60;__j12.step(1/60,0,phase==='launch'||phase==='flight'&&k.session.state.L<30?1:0);
   const degrees=previous.angleTo(g.camera.quaternion)*180/Math.PI;previous.copy(g.camera.quaternion);
   const s=k.session.state,feet=project(g.pState.pos.x,g.pState.pos.y,g.pState.pos.z),head=project(g.pState.pos.x,g.pState.pos.y+1.8,g.pState.pos.z),kite=project(s.x,s.y,s.z);
   const lost=[feet,head].some(a=>a[0]<0||a[0]>innerWidth||a[1]<0||a[1]>innerHeight||a[2]>1);
   // 16 CSS px around the kite centre includes its phone sail half-width floor.
   const covered=phase==='flight'&&rects.filter(r=>kite[0]+16>r.x&&kite[0]-16<r.x+r.w&&kite[1]+16>r.y&&kite[1]-16<r.y+r.h).map(r=>r.selector);
   rows.push({frame:frame++,phase,degrees,lost,covered,feet,head,kite,wind:k.session.wind.ms,mode:s.mode});
  }
  for(let i=0;i<630;i++)tick(i<30?'launch':'flight');
  k.endFlight('button');for(let i=0;i<360;i++)tick(k.session.returning()?'return':k.session.restoring()?'restore':'restored',0,i>12?4:0);
  const summary={};for(const r of rows){const s=summary[r.phase]??={frames:0,max:0,lost:0,covered:0};s.frames++;s.max=Math.max(s.max,r.degrees);s.lost+=r.lost?1:0;s.covered+=r.covered?.length?1:0;}
  return {summary,rects,rows,rig:g.player.n1Status(),naturalWind:true};
 });
 fs.writeFileSync(dest,JSON.stringify({view,width,height,...result,errors:f.errors},null,2));console.log(JSON.stringify({view,...result.summary}));
 const cap=view==='landscape'?6:15;
 for(const phase of ['launch','flight','return','restore'])assert.ok(result.summary[phase]?.max<=cap+1e-6,phase+' angle');
 assert.equal(result.summary.launch.lost,0);assert.equal(result.summary.flight.frames,600);
 if(view==='landscape')assert.equal(result.summary.flight.covered,0,'sail touches actual HUD');
 assert.equal(f.errors.page.length,0);
}finally{await f.close();}
