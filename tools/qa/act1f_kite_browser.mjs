// Paired fixed-wind replays through the city, actual N1 pose, obstacles and orbit.
// No software-render frame duration is used as simulation dt or a GPU metric.
import fs from 'node:fs';
import path from 'node:path';
import {browserFixture,bootGame,settleTeleport} from '../../tests/helpers/j12bH_browser.mjs';
import {out,save} from './act1f_browser.mjs';
const f=await browserFixture({width:390,height:844,touch:true,dpr:1}),runs=[],shots=[];
const summary={method:'Actual city/session/N1/trees; fixed seed at launch; paused rAF; production orbit; 60Hz simulation. A/B identical camera files because the preliminary recheck passes, so no spring change.',runs,shots};
try{
 await bootGame(f,{tier:1,hour:10});
 for(const spot of ['square','cong_vien_pho_cau_binh_1'])for(const hour of [10,21])for(let run=0;run<3;run++)for(const revision of ['before','after']){
  console.log(JSON.stringify({spot,hour,run,revision}));
  await f.page.evaluate(async({spot,hour,run})=>{
   __hp.kite?.destroy();__hp.setTime(hour/24);__j12.clock=1793481600000+run*100000;
   const {KITE_SPOTS}=await import('/js/shared/kite_spots.js'),s=KITE_SPOTS.find(s=>s.id===spot);__hp.teleport(s.x+1,s.z+1,.6,.22,6);__j12.game.cam.lastDrag=-Infinity;
   __hp.pState.yaw=0;__hp.player.group.rotation.set(0,0,0);__hp.player.group.position.copy(__hp.pState.pos);
   const {createKiteWorld}=await import('/js/hobby/kite_world.js');await createKiteWorld(__j12.game,{linked:true});
  },{spot,hour,run});await settleTeleport(f);
  const row=await f.page.evaluate(async({spot,hour,run,revision,images})=>{
   const {KITE_SPOTS}=await import('/js/shared/kite_spots.js'),k=__hp.kite,g=__j12.game,T=__hp.THREE,rows=[],captures=[],previous=g.camera.quaternion.clone(),p=new T.Vector3();
   __j12.clock=1793481600000+run*100000;const ok=await k.start(KITE_SPOTS.find(s=>s.id===spot),'life2_kite_phuong');if(!ok)throw Error('Launch refused');k.freeze(true);
   const project=(x,y,z)=>p.set(x,y,z).project(g.camera).toArray();
   for(let i=0;i<390;i++){
    __j12.step(1/60,0,0);const s=k.session.state,foot=project(g.pState.pos.x,g.pState.pos.y,g.pState.pos.z),head=project(g.pState.pos.x,g.pState.pos.y+1.8,g.pState.pos.z),kite=project(s.x,s.y,s.z),q=g.camera.quaternion;
    const safe=[foot,head].every(a=>Math.abs(a[0])<=.840001&&a[1]>=-.340001&&a[1]<=.940001&&Math.abs(a[2])<=1)&&Math.abs(kite[0])<=.840001&&kite[1]>=-.480001&&kite[1]<=.560001&&Math.abs(kite[2])<=1;
    rows.push({frame:i,ms:(i+1)*1000/60,mode:s.mode,angle:previous.angleTo(q)*180/Math.PI,q:q.toArray(),safe,foot,head,kite,avatarHeight:head[1]-foot[1]});previous.copy(q);
    if(images&&[0,6,12,18,24,30,90,180].includes(i)){__j12.render();captures.push({frame:i,png:__hp.renderer.domElement.toDataURL('image/png').split(',')[1]});}
   }
   const final=rows.at(-1).q,dist=q=>2*Math.acos(Math.min(1,Math.abs(q.reduce((v,x,i)=>v+x*final[i],0))))*180/Math.PI;
   const settled=rows.find((r,i)=>rows.slice(i).every(x=>dist(x.q)<=1));const launch=rows.filter(r=>r.mode==='launch'),flight=rows.filter(r=>r.mode==='flying');
   return {spot,hour,run,revision,rows,captures,settleMs:settled.ms,launchMax:Math.max(...launch.map(r=>r.angle)),flightMax:Math.max(...flight.map(r=>r.angle)),safe:launch.filter(r=>r.safe).length,total:launch.length,avatarMinRatio:Math.min(...rows.slice(0,30).map(r=>r.avatarHeight/rows[90].avatarHeight))};
  },{spot,hour,run,revision,images:spot==='square'&&hour===10&&run===0});
  for(const c of row.captures){c.file=`kite-${revision}-f${c.frame}.png`;fs.writeFileSync(path.join(out,c.file),Buffer.from(c.png,'base64'));delete c.png;shots.push(c.file);}runs.push(row);save('kite-browser.json',summary);
 }
 summary.pairs=runs.filter(r=>r.revision==='after').map(r=>{const b=runs.find(b=>b.revision==='before'&&b.spot===r.spot&&b.hour===r.hour&&b.run===r.run);return {spot:r.spot,hour:r.hour,run:r.run,base:b.settleMs,final:r.settleMs,deltaMs:r.settleMs-b.settleMs,launch:r.launchMax,flight:r.flightMax,safe:r.safe,total:r.total};});
 summary.pass=summary.pairs.every(r=>r.deltaMs<=300&&r.launch<=8.000001&&r.flight<=6.000001&&r.safe===r.total);summary.errors=f.errors;
 const images=shots.map(file=>'data:image/png;base64,'+fs.readFileSync(path.join(out,file)).toString('base64'));
 const strip=await f.page.evaluate(async images=>{const pics=await Promise.all(images.map(async src=>{const i=new Image();i.src=src;await i.decode();return i;})),c=document.createElement('canvas');c.width=960;c.height=560;const x=c.getContext('2d');x.fillStyle='#17212b';x.fillRect(0,0,c.width,c.height);x.fillStyle='#fff';x.font='14px sans-serif';for(let i=0;i<pics.length;i++){const col=i%8,row=i>>3;x.fillText((row?'ACT1F':'ACT1')+' f'+[0,6,12,18,24,30,90,180][col],col*120+3,row*280+18);x.drawImage(pics[i],col*120,row*280+22,120,258);}return c.toDataURL('image/png').split(',')[1];},images);
 fs.writeFileSync(path.join(out,'kite-portrait-strip.png'),Buffer.from(strip,'base64'));if(!summary.pass)process.exitCode=1;
}catch(e){summary.error=String(e.stack||e);process.exitCode=1;}finally{summary.errors=f.errors;save('kite-browser.json',summary);await f.close();}
