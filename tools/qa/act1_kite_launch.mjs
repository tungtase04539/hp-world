import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {cli,OUT,game,frames,shot,save,health} from './act1_common.mjs';
const revision=cli.get('revision','final'),runs=[],profiles=cli.get('profiles','portrait,landscape,pc').split(','),hours=cli.get('hours','10,21').split(',').map(Number);
const output=path.join(OUT,'evidence',revision+'-kite'+(cli.has('images')?'-images':'')+'.json');
if(cli.has('resume')&&fs.existsSync(output))runs.push(...JSON.parse(fs.readFileSync(output,'utf8')).runs);
for(const profile of profiles)for(const hour of hours){
  let g;
  try{
    const spots=cli.has('spots')?cli.get('spots').split(','):profile==='portrait'?['square','cong_vien_pho_cau_binh_1']:['square'];
    if(spots.every(spot=>Array.from({length:Number(cli.get('runs','3'))},(_,run)=>run).every(run=>runs.some(r=>r.profile===profile&&r.hour===hour&&r.spot===spot&&r.run===run))))continue;
    g=await game(profile,hour,{extra:`&qaTier=${profile==='pc'?3:1}&time=${hour}&timefreeze=1&weather=clear&server=off&cityx=1`});
    for(const spot of spots)for(let run=Number(cli.get('run-from','0'));run<Number(cli.get('runs','3'));run++){
      if(runs.some(r=>r.profile===profile&&r.hour===hour&&r.spot===spot&&r.run===run))continue;
      await g.pg.evaluate(async({id,run})=>{
        // Each seed starts with a fresh session, so cooldowns cannot see a clock rewind.
        __hp.kite?.destroy();
        window.__act1WindClock={epoch:1793481600000+run*100000,start:performance.now()};
        const clock=window.__act1WindClock;Date.now=()=>clock.epoch+performance.now()-clock.start;
        const {KITE_SPOTS}=await import('/js/shared/kite_spots.js'),s=KITE_SPOTS.find(s=>s.id===id);if(!s)throw Error('Missing spot '+id);
        __hp.teleport(s.x+1,s.z+1,.6,.22,6);__act1Game.cam.lastDrag=-Infinity;
        __hp.pState.yaw=0;__hp.player.group.rotation.set(0,0,0);__hp.player.group.position.copy(__hp.pState.pos);
        if(!__hp.kite){const {createKiteWorld}=await import('/js/hobby/kite_world.js');await createKiteWorld(__act1Game,{linked:true});}
      },{id:spot,run});await frames(g.pg,60);
      const measurement=g.pg.evaluate(async({spot,run,images})=>{
        const {on}=await import('/js/gamehooks.js'),{KITE_SPOTS}=await import('/js/shared/kite_spots.js'),hp=__hp,T=hp.THREE,k=hp.kite,rows=[],captures=[];
        window.__act1FlightReady=false;
        const previous=hp.camera.quaternion.clone(),v=new T.Vector3();let last=performance.now(),start=last,frame=0,phase='launch',off,exitAt=0,done;
        const project=(x,y,z)=>v.set(x,y,z).project(hp.camera).toArray();
        const finished=new Promise(r=>done=r);
        // Pin wind epoch at launch, after the variable-duration warmup frames.
        // rAF/model dt still advance in real time; A/B now start the same wind.
        window.__act1WindClock.start=performance.now();
        const ok=await k.start(KITE_SPOTS.find(s=>s.id===spot),'life2_kite_phuong');if(!ok)throw Error('Launch refused '+JSON.stringify({spot:KITE_SPOTS.find(s=>s.id===spot),pos:hp.pState.pos,can:k.canLaunch(),active:k.session.active(),returning:k.session.returning(),restoring:k.session.restoring(),phone:hp.pState.phoneOpen,weather:hp.weather.current}));
        start=last=performance.now();let modelDt=0;const dtOff=on('camera',(_camera,_mounted,dt)=>{modelDt=dt;});
        off=on('rendered',()=>{
          const now=performance.now(),p=hp.pState.pos,s=k.session.state,q=hp.camera.quaternion;
          const foot=project(p.x,p.y,p.z),head=project(p.x,p.y+1.8,p.z),kite=project(s.x,s.y,s.z),angle=previous.angleTo(q)*180/Math.PI;previous.copy(q);
          const safe=[foot,head].every(a=>Math.abs(a[0])<=.840001&&a[1]>=-.340001&&a[1]<=.940001&&a[2]>=-1&&a[2]<=1)&&Math.abs(kite[0])<=.840001&&kite[1]>=-.480001&&kite[1]<=.560001&&kite[2]>=-1&&kite[2]<=1;
          rows.push({frame,ms:now-start,dt:(now-last)/1000,modelDt,angle,foot,head,kite,safe,mode:s.mode,phase:phase==='restore'&&k.session.returning()?'return':phase,q:q.toArray(),avatarHeight:head[1]-foot[1],opacity:k.mesh.material.opacity,cameraDistance:hp.camera.position.distanceTo(hp.pState.pos),wind:{...k.session.wind}});last=now;
          if(images&&[0,6,12,18,24,30,60,90].includes(frame))captures.push({frame,png:hp.renderer.domElement.toDataURL('image/png').split(',')[1]});
          frame++;
          if(phase==='launch'&&now-start>=5000)window.__act1FlightReady=true;
          if(phase==='launch'&&now-start>=6500){phase='restore';exitAt=now;k.endFlight('button');}
          if(phase==='restore'&&now-exitAt>5000){off();dtOff();done();}
        });
        await finished;return {rows,captures};
      },{spot,run,images:cli.has('images')});
      if(cli.has('images')){await g.pg.waitForFunction(()=>window.__act1FlightReady===true);await shot(g,`${revision}-kite-${profile}-${hour}-${spot}-flight`);}
      const data=await measurement;
      for(const image of data.captures){const file=path.join(OUT,'raw',`${revision}-kite-${profile}-${hour}-${spot}-r${run}-f${image.frame}.png`);fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(file,Buffer.from(image.png,'base64'));image.file=file;delete image.png;}
      const launch=data.rows.filter(r=>r.phase==='launch'&&r.mode==='launch'),restore=data.rows.filter(r=>r.phase==='restore'),steady=data.rows.filter(r=>r.phase==='launch').at(-1);
      const qangle=(a,b)=>2*Math.acos(Math.min(1,Math.abs(a.reduce((s,v,i)=>s+v*b[i],0))))*180/Math.PI;
      const settle=data.rows.findIndex((r,i)=>r.phase==='launch'&&data.rows.slice(i).filter(x=>x.phase==='launch').every(x=>qangle(x.q,steady.q)<=1));
      let sign=0,signChanges=0,lastYaw;for(const r of launch){const [x,y,z,w]=r.q,yaw=Math.atan2(-2*(x*z+w*y),-(1-2*(x*x+y*y)));if(lastYaw!==undefined){const d=Math.atan2(Math.sin(yaw-lastYaw),Math.cos(yaw-lastYaw)),s=Math.abs(d)>1e-6?Math.sign(d):0;if(s&&sign&&s!==sign)signChanges++;if(s)sign=s;}lastYaw=yaw;}
      const baselineHeight=data.rows[90]?.avatarHeight,summary={capFrames:launch.filter(r=>r.angle>=(profile==='pc'&&revision==='base'?14.9:7.9)).length,max:Math.max(...launch.map(r=>r.angle)),safe:launch.filter(r=>r.safe).length,total:launch.length,kiteX:Math.max(...launch.map(r=>Math.abs(r.kite[0]))),settleMs:data.rows[settle]?.ms??null,restorePeak:Math.max(...restore.map(r=>r.angle)),avatarMinRatio:Math.min(...data.rows.slice(0,31).map(r=>r.avatarHeight/baselineHeight)),restoreCompleteMs:restore.findLast(r=>r.angle>.5)?.ms-steady.ms,signChanges};
      const row={profile,hour,spot,run,imageRun:cli.has('images'),...health(g),summary,...data};runs.push(row);save(output,{revision,runs});console.log(JSON.stringify({profile,hour,spot,run,summary,errors:g.errors,httpErrors:g.failedResponses}));
      if(run===0&&!cli.has('images'))await shot(g,`${revision}-kite-${profile}-${hour}-${spot}-restored`);
      if(revision==='base'&&cli.has('fixtures')&&profile==='portrait'&&run===0&&!cli.has('images'))save(`tests/fixtures/act1_kite_dt_${spot}_${hour}.json`,{source:'RTX 4060, gpulock dgpu, real rAF, b5304f07',profile,hour,spot,dt:data.rows.slice(0,90).map(r=>r.modelDt),wallDt:data.rows.slice(0,90).map(r=>r.dt)});
    }
  }finally{if(g)await g.close();save(output,{revision,runs});}
}
