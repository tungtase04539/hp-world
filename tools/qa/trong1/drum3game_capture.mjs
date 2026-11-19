// DRUM3GAME: packaged full-game input, timing, stroke strips and contact grips.
// Run under gpulock; all HTTP is local and the listening port is allocated by the OS.
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import assert from 'node:assert/strict';
import {openGame} from '../launch.mjs';

const arg=(key,fallback)=>{const i=process.argv.indexOf('--'+key);return i<0?fallback:process.argv[i+1];};
const OUT=path.resolve(arg('out','/Users/macstudio/hp-world-work/jobs-out/DRUM_SHARED/shoulder'));
const roots={after:path.resolve(arg('build','E/dist')),before:path.resolve(arg('base','E/dist-base'))};
const builds=arg('builds','before,after').split(','),only=arg('cases','pc_school,pc_casual,phone_school').split(',');
const cases=[{id:'pc_school',tier:3,school:true},{id:'pc_casual',tier:3,school:false},{id:'phone_school',tier:1,school:true}].filter(c=>only.includes(c.id));
const mime={'.html':'text/html','.js':'text/javascript','.json':'application/json','.css':'text/css','.wasm':'application/wasm','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.svg':'image/svg+xml','.woff2':'font/woff2','.glb':'model/gltf-binary','.ogg':'audio/ogg'};
fs.mkdirSync(OUT,{recursive:true});
let build=builds[0];
const previous=arg('resume',null)?JSON.parse(fs.readFileSync(arg('resume'),'utf8')):null;
const report={at:new Date().toISOString(),roots,versions:{...previous?.versions,...Object.fromEntries(builds.map(b=>[b,JSON.parse(fs.readFileSync(path.join(roots[b],'version.json'),'utf8'))]))},
  runs:previous?.runs.filter(r=>!builds.includes(r.build)||!only.includes(r.case))??[]};
const save=()=>fs.writeFileSync(path.join(OUT,'drum3game-capture.json'),JSON.stringify(report,null,2)+'\n');
const server=http.createServer((req,res)=>{
  try{
    const rel=decodeURIComponent(new URL(req.url,'http://localhost').pathname).slice(1)||'index.html';
    const file=path.resolve(roots[build],rel);
    if(!file.startsWith(roots[build]+path.sep)||!fs.statSync(file).isFile())throw Error('missing');
    res.setHeader('Content-Type',mime[path.extname(file)]??'application/octet-stream');res.setHeader('Cache-Control','no-store');
    fs.createReadStream(file).pipe(res);
  }catch{res.writeHead(404);res.end('missing');}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const port=server.address().port;
async function frames(pg){await pg.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));}
async function camera(pg,shoulder=false){
  await pg.evaluate(shoulder=>{
    const hp=__hp,d=hp.nq.qa.drum,p=d.pose,c=hp.camera,V=c.position.constructor;
    const h=new V(-p.axis[0],0,-p.axis[1]),u=new V(h.z,0,-h.x),centre=new V(p.frontHead.x,d.y0+p.axisY,p.frontHead.z);
    const side=Math.sign(new V(d.spot.x-centre.x,0,d.spot.z-centre.z).dot(u))||1;
    const target=new V((d.spot.x+centre.x)/2,d.y0+p.floorY+1.25,(d.spot.z+centre.z)/2);
    c.position.copy(target).addScaledVector(h,3.1).addScaledVector(u,-side*1.6);c.position.y+=.55;c.fov=47;
    if(shoulder){
      const forward=new V(0,0,1).applyQuaternion(hp.player.group.quaternion),right=new V(-1,0,0).applyQuaternion(hp.player.group.quaternion);
      target.copy(hp.player.group.position).addScaledVector(forward,.10).addScaledVector(right,.08);target.y=d.y0+p.floorY+1.38;
      c.position.copy(target).addScaledVector(right,2.3).addScaledVector(forward,-.9);c.position.y+=.18;
      const crop=Math.min(innerWidth,innerHeight);
      c.fov=2*Math.atan(1.4*innerHeight/crop/(2*c.position.distanceTo(target)))*180/Math.PI;
    }
    c.updateProjectionMatrix();c.lookAt(target);c.updateMatrixWorld();hp._aerialCam=c;
  },shoulder);
  await frames(pg);
}
async function shoulderShot(pg,name){
  await camera(pg,true);
  const {width,height}=pg.viewportSize(),size=Math.min(width,height);
  await pg.screenshot({path:path.join(OUT,name),clip:{x:(width-size)/2,y:(height-size)/2,width:size,height:size}});
}
async function receipt(pg){
  return pg.evaluate(()=>{
    const hp=__hp,d=hp.nq.qa.drum,s=d.snapshot(),V=hp.camera.position.constructor,Q=hp.camera.quaternion.constructor;
    const bone=n=>hp.player.group.getObjectByName(n),pos=n=>bone(n).getWorldPosition(new V()),local=p=>hp.player.group.worldToLocal(p.clone());
    const palm=new V(...s.strike.palm),axis=new V(...s.strike.tip).sub(palm).normalize(),wrist=pos('RightHand'),elbow=pos('RightForeArm'),shoulder=pos('RightArm');
    const upper=local(elbow).sub(local(shoulder)).normalize(),deg=180/Math.PI;
    let rear=0,maxHand=0,vertices=0,receiving=0;
    hp.player.group.traverse(m=>{
      if(!m.isSkinnedMesh||!m.visible)return;
      if(m.skeleton.bones.includes(bone('RightArm'))&&m.receiveShadow)receiving++;
      const si=m.geometry.attributes.skinIndex,sw=m.geometry.attributes.skinWeight,index=m.skeleton.bones.indexOf(bone('RightHand'));
      if(index<0||!si||!sw)return;
      for(let i=0;i<si.count;i++){let weight=0;for(let k=0;k<4;k++)if(si.getComponent(i,k)===index)weight+=sw.getComponent(i,k);if(weight<.5)continue;
        const v=m.localToWorld(m.getVertexPosition(i,new V()));maxHand=Math.max(maxHand,v.distanceTo(wrist));rear=Math.max(rear,-v.sub(palm).dot(axis));vertices++;}
    });
    const p=d.stick.geometry.attributes.position;let butt=0;for(let i=0;i<p.count;i++)butt=Math.max(butt,p.getY(i));
    return {...s,shoulder:shoulder.toArray(),elbow:elbow.toArray(),wrist:wrist.toArray(),
      elevation:upper.angleTo(new V(0,-1,0))*deg,extension:Math.atan2(-upper.z,Math.abs(upper.x))*deg,abduction:Math.atan2(-upper.x,-upper.y)*deg,
      elbowFlex:180-shoulder.clone().sub(elbow).angleTo(wrist.clone().sub(elbow))*deg,
      wristCock:wrist.clone().sub(elbow).angleTo(axis)*deg,curlDot:Math.abs(new V(0,0,1).applyQuaternion(bone('RightHand').getWorldQuaternion(new Q())).dot(axis)),
      skinAngle:Math.asin(Math.abs(axis.dot(new V(-d.pose.axis[0],0,-d.pose.axis[1]))))*deg,
      feet:['LeftFoot','RightFoot'].map(n=>pos(n).toArray()),hand:{vertices,maxHand,buttVisible:butt-rear,tipError:new V(...s.strike.tip).distanceTo(new V(...s.strike.contact))},receiving};
  });
}
async function startPattern(pg,id){
  assert.equal(await pg.evaluate(id=>{
    const hp=__hp,d=hp.nq.qa.drum;d.stop(null);
    hp.teleport(d.pose.standPoint.x,d.pose.standPoint.z,d.pose.yaw,.3,3);
    hp.pState.pos.y=d.y0+d.pose.floorY;hp.pState.yaw=d.pose.yaw;
    return d.open()&&d.choose(id);
  },id),true);
}
async function strip(pg,files,dest){
  const images=files.map(f=>'data:image/png;base64,'+fs.readFileSync(path.join(OUT,f)).toString('base64'));
  const data=await pg.evaluate(async images=>{
    const decoded=await Promise.all(images.map(src=>new Promise((resolve,reject)=>{const i=new Image();i.onload=()=>resolve(i);i.onerror=reject;i.src=src;})));
    const width=320,height=320;
    const c=document.createElement('canvas');c.width=width*4;c.height=height*4;const g=c.getContext('2d');
    decoded.forEach((i,n)=>g.drawImage(i,n%4*width,Math.floor(n/4)*height,width,height));return c.toDataURL('image/png').split(',')[1];
  },images);
  fs.writeFileSync(path.join(OUT,dest),Buffer.from(data,'base64'));
}
let game;
try{
  for(build of builds)for(const c of cases){
    const prefix=build+'_'+c.id,run={build,sha:report.versions[build].sha,case:c.id,tier:c.tier,school:c.school,pageErrors:[],pageErrorDetails:[],live:[],strips:[]};report.runs.push(run);save();
    try{
      game=await openGame({port,quality:c.tier===3?'full':'lite',viewport:c.tier===3?{width:1280,height:900}:{width:390,height:844},
        mobile:c.tier===1,deviceScaleFactor:1,blockServiceWorkers:true,chromeArgs:['--use-angle=metal'],
        extra:'&server=off&assetsrc=pages&nq2011=1&time=10.5&timefreeze=1&qaTier='+c.tier,
        initialStorage:{'hp3d.nq.role.v1':JSON.stringify({role:'student',name:'Minh An',khoa:'2026\u20132029',at:Date.now()}),'hp3d.nq.uniform.v1':JSON.stringify({on:c.school,look:'hs'})},
        beforeNavigate:pg=>{pg.on('pageerror',e=>{run.pageErrors.push(e.message);run.pageErrorDetails.push(e.stack);});return pg.route('**/*',r=>{
          const u=new URL(r.request().url());return u.hostname==='127.0.0.1'||u.protocol==='data:'||u.protocol==='blob:'?r.continue():r.abort();
        });}});
      const pg=game.pg;
      assert.ok(game.hpReadyMs,'game booted');assert.equal(game.tier,c.tier);assert.match(game.gpu,/Apple|Metal/i);assert.doesNotMatch(game.gpu,/SwiftShader|software|llvmpipe/i);
      await pg.waitForFunction(()=>window.__hp?.nq?.qa?.drum,null,{timeout:120000});await pg.evaluate(()=>__hp.nq.ready);
      if(c.tier===1){const dismiss=pg.locator('#rotateDismiss');if(await dismiss.isVisible())await dismiss.click();}
      await pg.evaluate(()=>{
        for(const d of document.querySelectorAll('dialog[open]'))d.close();
        const hp=__hp,d=hp.nq.qa.drum;hp.teleport(d.pose.standPoint.x,d.pose.standPoint.z,d.pose.yaw,.3,3);hp.pState.pos.y=d.y0+d.pose.floorY;hp.pState.yaw=d.pose.yaw;
      });
      await pg.waitForTimeout(12000);
      await pg.evaluate(async school=>{const {outfitControl}=await import('/js/nq/role/outfit.js');const u=outfitControl();u.setPreference(school);if(school)u.setLook('hs');await __hp.player.ready;},c.school);
      await pg.waitForTimeout(1000);
      run.info=await pg.evaluate(()=>({tier:__hp.tier,gpu:__hp.gpu,n1:__hp.player.n1Status(),uniform:__hp.nq.state().uniform}));
      assert.ok(run.info.n1.loaded&&!run.info.n1.compatibility);assert.equal(run.info.n1.lod,c.tier===3?'full':'lite');assert.equal(run.info.uniform,c.school);
      const patterns=await pg.evaluate(async()=>{const {DRUM_PATTERNS}=await import('/js/nq/world/drum_patterns.js');return DRUM_PATTERNS;});
      // First play with the original real clock. No authored pose or synthetic DOM event.
      for(const id of ['vao_lop','ba_hoi']){
        await startPattern(pg,id);await camera(pg);
        if(id==='vao_lop'){run.menuShot=prefix+'_gameplay.png';await pg.screenshot({path:path.join(OUT,run.menuShot)});}
        const origin=await pg.evaluate(()=>performance.now()-__hp.nq.qa.drum.snapshot().t*1000),hits=[];
        for(const note of patterns[id].notes){
          const remaining=await pg.evaluate(at=>at-performance.now(),origin+note.t*1000);
          if(remaining>12)await pg.waitForTimeout(remaining-12);
          await pg.waitForFunction(at=>performance.now()>=at,origin+note.t*1000,{polling:2,timeout:10000});
          await pg.evaluate(()=>__hp.nq.qa.drum.tick());
          await pg.keyboard.press(note.surface==='mat'?'j':'f');
          hits.push(await pg.evaluate(()=>__hp.nq.qa.drum.snapshot().lastHit));
        }
        const snapshot=await pg.evaluate(()=>__hp.nq.qa.drum.snapshot());
        run.live.push({pattern:id,hits,result:snapshot.result});save();
        assert.equal(hits.length,patterns[id].notes.length);assert.ok(hits.every(h=>h?.sounded),'real keys trigger sound');
        assert.equal(snapshot.result.judged,snapshot.result.total);assert.equal(snapshot.result.miss,0,'all live inputs within the unchanged timing windows');
        await pg.keyboard.press('Escape');
      }
      // Freeze only the monotonic QA clock for exact frame/hand inspection. A >60 s offset
      // exercises the controller's existing invalid-stamp fallback for native key events.
      // The real-clock scores above are the timing proof; these strips are pose proof.
      await pg.evaluate(()=>{
        const hp=__hp,render=hp.renderer.render;hp.renderer.domElement.dataset.drum3Proof='';
        hp.renderer.render=function(...args){for(const child of hp.player.group.children)if(child.isSprite)child.visible=false;return render.apply(this,args);};
      });
      await pg.addStyleTag({content:'body *{visibility:hidden!important}canvas[data-drum3-proof]{visibility:visible!important}'});
      await pg.evaluate(()=>{
        const real=performance.now.bind(performance);window.__drum3Clock={real,value:real()+120000};performance.now=()=>__drum3Clock.value;
        window.__drum3Trusted=0;
        window.addEventListener('keydown',e=>{if(e.isTrusted&&['KeyJ','KeyF'].includes(e.code))window.__drum3Trusted++;},true);
      });
      for(const id of ['vao_lop','ba_hoi'])for(const surface of ['mat','tang']){
        const pattern=patterns[id],index=surface==='tang'?pattern.notes.findIndex(n=>n.surface==='tang'):id==='vao_lop'?1:9;
        await pg.evaluate(()=>{__drum3Clock.value+=100000;});await startPattern(pg,id);
        const origin=await pg.evaluate(()=>performance.now()-__hp.nq.qa.drum.snapshot().t*1000);
        const note=pattern.notes[index],gap=note.t-pattern.notes[index-1].t,wind=Math.min(.33,gap*.66),down=Math.min(.115,wind*.45);
        const start=note.t-.4,end=start+150/60,entry={pattern:id,surface,index,gap,fps:60,every:10,frames:[],closeups:{}};run.strips.push(entry);
        const events=[{t:-.5,kind:'ready'},...Array.from({length:151},(_,frame)=>({t:start+frame/60,kind:'frame',frame})),
          {t:note.t-down,kind:'windup'},{t:note.t,kind:'contact'},...pattern.notes.filter(n=>n.t<=end).map(n=>({t:n.t,kind:'hit',surface:n.surface}))];
        events.sort((a,b)=>a.t-b.t||(a.kind==='hit'?-1:b.kind==='hit'?1:0));
        for(const event of events){
          await pg.evaluate(at=>{__drum3Clock.value=at;__hp.player.tickN1(1/60);__hp.nq.qa.drum.tick();},origin+event.t*1000);
          if(event.kind==='hit'){await pg.keyboard.press(event.surface==='mat'?'j':'f');continue;}
          if(event.kind==='frame'&&event.frame%10)continue;
          const name=prefix+'_'+id+'_'+surface+'_'+(event.kind==='frame'?String(event.frame).padStart(3,'0'):event.kind)+'.png';
          await shoulderShot(pg,name);const row={name,frame:event.frame,offset:event.t-note.t,...await receipt(pg)};
          if(event.kind==='frame')entry.frames.push(row);else entry.closeups[event.kind]=row;
          if(build==='after'){
            assert.ok(row.curlDot>.999,'closed hand stays aligned with the stick');
            assert.ok(row.hand.vertices>0&&row.hand.maxHand<=.1205,'bounded final GRIP1 hand');
            assert.ok(row.hand.buttVisible>=.06&&row.hand.buttVisible<=.08,'final butt fit retained');
            assert.ok(row.elevation<=100+1e-6,'humerus elevation: '+row.elevation);
            assert.ok(row.extension<=10,'elbow stays in front: '+row.extension);
            if(row.strike.motion.phase==='ready')assert.ok(row.abduction>=20&&row.abduction<=28,'ready elbow abduction: '+row.abduction);
            assert.equal(row.receiving,0,'active shirt does not receive its own sleeve shadow');
            if(event.kind==='contact')assert.ok(row.hand.tipError<=.04,'contact on the unchanged hit target');
          }
        }
        assert.equal(entry.frames.length,16);
        entry.maxFootDrift=Math.max(...entry.frames.flatMap(f=>f.feet.map((foot,i)=>Math.hypot(...foot.map((v,k)=>v-entry.frames[0].feet[i][k])))));
        // The longer 2.5 s baseline strips include up to 1.72 mm of N1 ankle drift.
        entry.footTolerance=.002;
        if(build==='after')assert.ok(entry.maxFootDrift<entry.footTolerance,'feet stay planted within 2 mm: '+entry.maxFootDrift);
        entry.strip=prefix+'_'+id+'_'+surface+'_strip.png';await strip(pg,entry.frames.map(f=>f.name),entry.strip);save();
      }
      run.trustedCaptureKeys=await pg.evaluate(()=>__drum3Trusted);
      assert.ok(run.trustedCaptureKeys>0,'capture uses trusted browser key input');
      await pg.evaluate(()=>{
        __hp.nq.qa.drum.stop(null);
        // Resume real-time cadence without rewinding the monotonic clock seen by physics.
        const {real,value}=__drum3Clock,at=real();performance.now=()=>value+real()-at;
      });
      await frames(pg);
      run.errors=game.errors;run.http=game.failedResponses;assert.deepEqual(run.pageErrors,[]);run.ok=true;
    }catch(e){run.ok=false;run.failure=e.stack;process.exitCode=1;}
    finally{
      if(game){run.errors=game.errors;run.http=game.failedResponses;}await game?.close();game=null;
      // Browser errors can arrive during close; include them before declaring a clean run.
      if(run.ok&&(run.pageErrors.length||run.errors.length||run.http.length)){
        run.ok=false;run.failure='Browser or HTTP errors; inspect pageErrorDetails/errors/http';process.exitCode=1;
      }
      save();
    }
    console.log('DRUM3GAME_GPU',JSON.stringify({build,case:c.id,ok:run.ok,failure:run.failure?.slice(0,400),pageErrors:run.pageErrors}));
  }
}finally{
  save();await game?.close();
  await new Promise(resolve=>{server.close(resolve);server.closeAllConnections();});
  report.closed=true;save();
}
// Browser leases and the local server are closed; do not retain QA helper handles.
process.exit(process.exitCode??0);
