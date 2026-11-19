// DRUM2GAME: packaged full-game input, timing, stroke strips and contact grips.
// Run under gpulock; all HTTP is local and the listening port is allocated by the OS.
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import assert from 'node:assert/strict';
import {openGame} from '../launch.mjs';

const arg=(key,fallback)=>{const i=process.argv.indexOf('--'+key);return i<0?fallback:process.argv[i+1];};
const OUT=path.resolve(arg('out','/Users/macstudio/hp-world-work/jobs-out/DRUM_SHARED'));
const roots={after:path.resolve(arg('build','E/dist')),before:path.resolve(arg('base','E/dist-base'))};
const builds=arg('builds','before,after').split(','),only=arg('cases','pc_school,pc_casual,phone_school').split(',');
const cases=[{id:'pc_school',tier:3,school:true},{id:'pc_casual',tier:3,school:false},{id:'phone_school',tier:1,school:true}].filter(c=>only.includes(c.id));
const mime={'.html':'text/html','.js':'text/javascript','.json':'application/json','.css':'text/css','.wasm':'application/wasm','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.svg':'image/svg+xml','.woff2':'font/woff2','.glb':'model/gltf-binary','.ogg':'audio/ogg'};
fs.mkdirSync(OUT,{recursive:true});
let build=builds[0];
const previous=arg('resume',null)?JSON.parse(fs.readFileSync(arg('resume'),'utf8')):null;
const report={at:new Date().toISOString(),roots,versions:{...previous?.versions,...Object.fromEntries(builds.map(b=>[b,JSON.parse(fs.readFileSync(path.join(roots[b],'version.json'),'utf8'))]))},
  runs:previous?.runs.filter(r=>!builds.includes(r.build)||!only.includes(r.case))??[]};
const save=()=>fs.writeFileSync(path.join(OUT,'drum2game-capture.json'),JSON.stringify(report,null,2)+'\n');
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
async function camera(pg,close=false){
  await pg.evaluate(close=>{
    const hp=__hp,d=hp.nq.qa.drum,p=d.pose,c=hp.camera,V=c.position.constructor;
    const h=new V(-p.axis[0],0,-p.axis[1]),u=new V(h.z,0,-h.x),centre=new V(p.frontHead.x,d.y0+p.axisY,p.frontHead.z);
    const side=Math.sign(new V(d.spot.x-centre.x,0,d.spot.z-centre.z).dot(u))||1;
    const target=close?new V(...d.snapshot().strike.palm):new V((d.spot.x+centre.x)/2,d.y0+p.floorY+1.25,(d.spot.z+centre.z)/2);
    c.position.copy(target).addScaledVector(h,close?.75:3.1).addScaledVector(u,-side*(close?.35:1.6));c.position.y+=close?.22:.55;
    c.fov=close?27:47;c.updateProjectionMatrix();c.lookAt(target);c.updateMatrixWorld();hp._aerialCam=c;
  },close);
  await frames(pg);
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
    const width=decoded[0].width<600?195:320,height=Math.round(width*decoded[0].height/decoded[0].width);
    const c=document.createElement('canvas');c.width=width*4;c.height=height*3;const g=c.getContext('2d');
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
        const hp=__hp,render=hp.renderer.render;hp.renderer.domElement.dataset.drum2Proof='';
        hp.renderer.render=function(...args){for(const child of hp.player.group.children)if(child.isSprite)child.visible=false;return render.apply(this,args);};
      });
      await pg.addStyleTag({content:'body *{visibility:hidden!important}canvas[data-drum2-proof]{visibility:visible!important}'});
      await pg.evaluate(()=>{
        const real=performance.now.bind(performance);window.__drum2Clock={real,value:real()+120000};performance.now=()=>__drum2Clock.value;
        window.__drum2Trusted=0;
        window.addEventListener('keydown',e=>{if(e.isTrusted&&['KeyJ','KeyF'].includes(e.code))window.__drum2Trusted++;},true);
      });
      for(const id of ['vao_lop','ba_hoi'])for(const surface of ['mat','tang']){
        const pattern=patterns[id],index=surface==='tang'?pattern.notes.findIndex(n=>n.surface==='tang'):id==='vao_lop'?1:9;
        await pg.evaluate(()=>{__drum2Clock.value+=100000;});await startPattern(pg,id);
        const origin=await pg.evaluate(()=>performance.now()-__hp.nq.qa.drum.snapshot().t*1000);
        for(const note of pattern.notes.slice(0,index)){
          await pg.evaluate(at=>{__drum2Clock.value=at;__hp.nq.qa.drum.tick();},origin+note.t*1000);
          await pg.keyboard.press(note.surface==='mat'?'j':'f');
        }
        const note=pattern.notes[index],gap=note.t-pattern.notes[index-1].t,wind=Math.min(.33,gap*.66);
        const offsets=[-wind,-wind*.8,-wind*.6,-wind*.4,-wind*.2,-.005,0,.025,.05,.075,.125,.20];
        const entry={pattern:id,surface,index,gap,frames:[]};run.strips.push(entry);
        for(const [i,offset]of offsets.entries()){
          await pg.evaluate(at=>{__drum2Clock.value=at;__hp.player.tickN1(.016);__hp.nq.qa.drum.tick();},origin+(note.t+offset)*1000);
          if(offset===0)await pg.keyboard.press(surface==='mat'?'j':'f');
          await camera(pg);await pg.evaluate(()=>{document.querySelector('.nqDrum')?.style.setProperty('visibility','hidden');});
          const receipt=await pg.evaluate(()=>{
            const hp=__hp,d=hp.nq.qa.drum,s=d.snapshot(),V=hp.camera.position.constructor,Q=hp.camera.quaternion.constructor;
            const pos=name=>hp.player.group.getObjectByName(name).getWorldPosition(new V());
            const hand=hp.player.group.getObjectByName('RightHand'),palm=new V(...s.strike.palm),axis=new V(...s.strike.tip).sub(palm).normalize(),wrist=pos('RightHand'),elbow=pos('RightForeArm');
            const shoulder=pos('RightArm'),reach=wrist.distanceTo(shoulder),upper=elbow.distanceTo(shoulder),fore=wrist.distanceTo(elbow);
            const along=(upper*upper-fore*fore+reach*reach)/(2*reach),cone=Math.acos(Math.max(-1,Math.min(1,(reach-along)/fore)))*180/Math.PI;
            const bearing=wrist.clone().sub(shoulder).angleTo(axis)*180/Math.PI;
            return {...s,shoulder:shoulder.toArray(),elbow:elbow.toArray(),wrist:wrist.toArray(),
              elbowFlex:180-shoulder.sub(elbow).angleTo(wrist.clone().sub(elbow))*180/Math.PI,
              wristBest:Math.max(Math.abs(bearing-cone),Math.min(180,bearing+cone,25)),
              wristCock:wrist.sub(elbow).angleTo(axis)*180/Math.PI,curlDot:Math.abs(new V(0,0,1).applyQuaternion(hand.getWorldQuaternion(new Q())).dot(axis)),
              skinAngle:Math.asin(Math.abs(axis.dot(new V(-d.pose.axis[0],0,-d.pose.axis[1]))))*180/Math.PI,
              feet:['LeftFoot','RightFoot'].map(n=>pos(n).toArray())};
          });
          const name=prefix+'_'+id+'_'+surface+'_'+String(i).padStart(2,'0')+'.png';
          await pg.screenshot({path:path.join(OUT,name)});entry.frames.push({name,offset,...receipt});
          if(offset===0){
            await camera(pg,true);entry.closeup=prefix+'_'+id+'_'+surface+'_hand.png';await pg.screenshot({path:path.join(OUT,entry.closeup)});
            entry.hand=await pg.evaluate(()=>{
              const hp=__hp,d=hp.nq.qa.drum,s=d.snapshot().strike,V=hp.camera.position.constructor,palm=new V(...s.palm),axis=new V(...s.tip).sub(palm).normalize();
              let rear=0,maxHand=0,vertices=0;hp.player.group.traverse(m=>{
                if(!m.isSkinnedMesh||!m.visible)return;const si=m.geometry.attributes.skinIndex,sw=m.geometry.attributes.skinWeight;
                const index=m.skeleton.bones.findIndex(b=>b.name==='RightHand');if(index<0||!si||!sw)return;
                const wrist=m.skeleton.bones[index].getWorldPosition(new V());
                for(let i=0;i<si.count;i++){let w=0;for(let k=0;k<4;k++)if(si.getComponent(i,k)===index)w+=sw.getComponent(i,k);if(w<.5)continue;
                  const v=m.localToWorld(m.getVertexPosition(i,new V()));maxHand=Math.max(maxHand,v.distanceTo(wrist));rear=Math.max(rear,-v.sub(palm).dot(axis));vertices++;}
              });
              const p=d.stick.geometry.attributes.position;let butt=0;for(let i=0;i<p.count;i++)butt=Math.max(butt,p.getY(i));
              return {maxHand,vertices,buttVisible:butt-rear,tipError:new V(...s.tip).distanceTo(new V(...s.contact))};
            });
            assert.ok(entry.hand.vertices>0);assert.ok(entry.hand.maxHand<=.1205);assert.ok(entry.hand.buttVisible>=.06&&entry.hand.buttVisible<=.08);
            if(build==='after'){
              assert.ok(entry.hand.tipError<=.04,'final contact reaches the target');
              assert.ok(Math.abs(receipt.wristCock-receipt.wristBest)<=1,'live wrist chooses the nearest feasible 25-degree balance');
            }
          }
        }
        entry.maxFootDrift=Math.max(...entry.frames.flatMap(f=>f.feet.map((foot,i)=>Math.hypot(...foot.map((v,k)=>v-entry.frames[0].feet[i][k])))));
        if(build==='after'){
          assert.ok(entry.frames.every(f=>f.curlDot>.999),'final grip follows every sampled pose');
          assert.ok(entry.maxFootDrift<.001,'feet stay planted within 1 mm: '+entry.maxFootDrift);
        }
        entry.strip=prefix+'_'+id+'_'+surface+'_strip.png';await strip(pg,entry.frames.map(f=>f.name),entry.strip);save();
      }
      run.trustedCaptureKeys=await pg.evaluate(()=>__drum2Trusted);
      assert.ok(run.trustedCaptureKeys>0,'capture uses trusted browser key input');
      await pg.evaluate(()=>{
        __hp.nq.qa.drum.stop(null);
        // Resume real-time cadence without rewinding the monotonic clock seen by physics.
        const {real,value}=__drum2Clock,at=real();performance.now=()=>value+real()-at;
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
    console.log('DRUM2GAME_GPU',JSON.stringify({build,case:c.id,ok:run.ok,failure:run.failure?.slice(0,400),pageErrors:run.pageErrors}));
  }
}finally{save();await game?.close();server.closeAllConnections();await new Promise(r=>server.close(r));}
