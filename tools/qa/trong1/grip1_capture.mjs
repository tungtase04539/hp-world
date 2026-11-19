// GRIP1: real production rigs/controllers, isolated close-up scene, native GPU lease.
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {PW_URL} from '../pw.mjs';
import {acquireGpu, gpuChromeArgs} from '../gpulock.mjs';

const ROOT = process.cwd(), OUT = path.resolve(process.argv[2] ?? 'E/grip1');
const served = path.resolve(process.env.GRIP1_DIST ?? ROOT), packaged = served !== ROOT;
const baseDist = process.env.GRIP1_BASE_DIST ? path.resolve(process.env.GRIP1_BASE_DIST) : null;
const base = '10255deea7747c9a38a3835b22cfe9310b126c1b';
const sha = /ASSETS_SHA = '([a-f0-9]+)'/.exec(fs.readFileSync('js/assets.js', 'utf8'))[1];
fs.mkdirSync(OUT, {recursive: true});
const changed = ['js/n1_character.js','js/nq/world/drum.js','js/nq/world/drum_strike.js','js/nq/interior/write_gesture.js','js/nq/shared/gesture_yard_write.js','js/hobby/fish_mesh.js','js/hobby/kite_session.js','js/hobby/kite_world.js'];
const before = new Map(changed.map(file => [file, execFileSync('git', ['show', base + ':' + file], {maxBuffer: 1 << 24})]));
let build = 'after';
const mime = {'.html':'text/html','.js':'text/javascript','.json':'application/json','.wasm':'application/wasm','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.glb':'model/gltf-binary'};
const html = '<!doctype html><meta charset="utf-8"><style>body{margin:0;background:#c9d0d5}canvas{display:block}</style><script type="importmap">{"imports":{"three":"/lib/three.module.js","three/addons/":"/lib/jsm/"}}</script><script type="module">import * as T from "three"; window.T=T;</script>';
const server = http.createServer((req,res) => {
  try {
    const rel = decodeURIComponent(new URL(req.url, 'http://localhost').pathname).slice(1);
    res.setHeader('Cache-Control','no-store');
    if (rel === 'grip1.html') {res.setHeader('Content-Type','text/html');res.end(html);return;}
    const root = build === 'before' && baseDist ? baseDist : served;
    const file = path.resolve(root, rel); if (!file.startsWith(root + path.sep)) throw Error('path');
    res.setHeader('Content-Type',mime[path.extname(file)] ?? 'application/octet-stream');
    if (build === 'before' && !baseDist && before.has(rel)) {res.end(before.get(rel));return;}
    if (!packaged && /^assets(?:_lite)?\/.*\.glb$/.test(rel)) {res.end(execFileSync('git',['show',sha+':'+rel],{maxBuffer:1<<28}));return;}
    res.end(fs.readFileSync(file));
  } catch {res.writeHead(404);res.end('missing');}
});
await new Promise(resolve => server.listen(0,'127.0.0.1',resolve));
const release = await acquireGpu('GRIP1 hand close-up');
const {chromium} = await import(PW_URL), report = {packaged, served, base, runs: []};
let browser;
try {
  browser = await chromium.launch({executablePath:process.env.CHROME_PATH ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true,
    args:['--use-angle=metal','--enable-gpu','--ignore-gpu-blocklist',...gpuChromeArgs()]});
  for (build of (process.env.GRIP1_BUILDS ?? 'before,after').split(',')) for (const tier of [3,1]) for (const gender of (process.env.GRIP1_GENDERS ?? 'male').split(',')) {
    const context = await browser.newContext({viewport:{width:1100,height:850},isMobile:tier===1,hasTouch:tier===1,deviceScaleFactor:1,serviceWorkers:'block'}), pg = await context.newPage();
    const run = {build,tier,gender,errors:[],shots:[]}; report.runs.push(run);
    const prefix=`${packaged?'dist':'source'}_${build}_t${tier}${gender==='male'?'':'_'+gender}`;
    pg.on('pageerror', e => run.errors.push(e.message));
    try {
      await pg.goto(`http://127.0.0.1:${server.address().port}/grip1.html?qa=1&qaTier=${tier}&quality=${tier===3?'full':'lite'}`);
      await pg.waitForFunction(() => !!window.T);
      run.info = await pg.evaluate(async ({tier,gender}) => {
        const T=window.T,{configureN1Assets}=await import('/js/n1_assets.js'),{makeN1Player}=await import('/js/n1_character.js');
        configureN1Assets({male:'assets/N1_Nam.glb',female:'assets/N1_Nu.glb'},s=>'/'+s,s=>'/'+s.replace('assets/','assets_lite/'));
        const rig=makeN1Player({gender});await rig.ready;rig.tickN1(.1);
        const scene=new T.Scene();scene.background=new T.Color(0xc9d0d5);scene.add(rig.group);
        scene.add(new T.HemisphereLight(0xffffff,0x6b665d,2));const key=new T.DirectionalLight(0xffffff,3);key.position.set(-3,5,4);scene.add(key);
        const renderer=new T.WebGLRenderer({antialias:true});renderer.setSize(1100,850);renderer.setPixelRatio(1);renderer.toneMapping=T.ACESFilmicToneMapping;document.body.append(renderer.domElement);
        const camera=new T.PerspectiveCamera(24,1100/850,.01,3000),game={scene,player:rig,tier,pState:{pos:{x:0,y:0,z:0},yaw:0},interior:{active:false}};
        const hooks={addInteraction:()=>()=>{},on:()=>()=>{}},uiFactory=()=>({menu(){},close(){},session(){},hit(){},update(){},result(){},dispose(){},toast(){}});
        const {createNqDrum}=await import('/js/nq/world/drum.js');let now=0;
        const drum=createNqDrum({game,THREE:T,hooks,uiFactory,claim:()=>()=>{},now:()=>now});
        Object.assign(game.pState.pos,drum.pose.standPoint,{y:drum.y0+drum.pose.floorY});game.pState.yaw=drum.pose.yaw;
        rig.group.position.set(game.pState.pos.x,game.pState.pos.y,game.pState.pos.z);rig.group.rotation.y=game.pState.yaw;
        rig.tickN1(.1);const opened=drum.open(),chosen=drum.choose('vao_lop');
        window.capture={T,rig,scene,renderer,camera,game,drum,gender,setNow:t=>{now=t;}};
        const gl=renderer.getContext(),ext=gl.getExtension('WEBGL_debug_renderer_info');
        return {n1:rig.n1Status(),opened,chosen,gpu:gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)};
      },{tier,gender});
      assert.equal(run.info.n1.loaded,true);assert.equal(run.info.n1.lod,tier===3?'full':'lite');assert.ok(run.info.opened&&run.info.chosen);
      assert.match(run.info.gpu,/Apple|Metal/i);assert.doesNotMatch(run.info.gpu,/SwiftShader|llvmpipe/i);
      for (const [phase,time] of [['windup',2880],['contact',3000],['rebound',3090]]) {
        const measure = await pg.evaluate(({phase,time,build}) => {
          const {T,rig,scene,renderer,camera,drum,setNow}=capture;setNow(time);rig.tickN1(.016);drum.tick();if(phase==='contact')drum.strike('mat');
          const s=drum.snapshot().strike,palm=new T.Vector3(...s.palm),dir=new T.Vector3(...s.tip).sub(palm).normalize();
          const offset=new T.Vector3(.45,.32,.83).normalize();camera.position.copy(palm).add(offset);camera.lookAt(palm);camera.updateMatrixWorld();
          rig.group.updateMatrixWorld(true);let maxHand=0,vertices=0,minAlong=0;const v=new T.Vector3(),w=new T.Vector3();
          rig.group.traverse(m=>{if(!m.isSkinnedMesh||!m.visible)return;const si=m.geometry.attributes.skinIndex,sw=m.geometry.attributes.skinWeight;if(!si||!sw)return;
            const i=m.skeleton.bones.findIndex(b=>b.name==='RightHand');if(i<0)return;m.skeleton.bones[i].getWorldPosition(w);
            for(let n=0;n<si.count;n++){let weight=0;for(let k=0;k<4;k++)if(si.getComponent(n,k)===i)weight+=sw.getComponent(n,k);if(weight<.5)continue;m.getVertexPosition(n,v);m.localToWorld(v);maxHand=Math.max(maxHand,v.distanceTo(w));minAlong=Math.min(minAlong,v.sub(palm).dot(dir));vertices++;}});
          const root=rig.group.getObjectByName('N1_'+capture.gender),bounds=new T.Box3().setFromObject(root,true).getSize(new T.Vector3()).toArray();
          const hand=rig.group.getObjectByName('RightHand'),axis=new T.Vector3(0,0,1).applyQuaternion(hand.getWorldQuaternion(new T.Quaternion()));
          const fore=rig.group.getObjectByName('RightForeArm').getWorldPosition(new T.Vector3()),wrist=hand.getWorldPosition(new T.Vector3());
          const off=drum.stick.getWorldPosition(new T.Vector3()).sub(palm);off.addScaledVector(dir,-off.dot(dir));
          const positions=drum.stick.geometry.attributes.position;let butt=0;for(let i=0;i<positions.count;i++)butt=Math.max(butt,positions.getY(i));
          renderer.render(scene,camera);return {...s,maxHand,vertices,bounds,axisDistance:off.length(),buttVisible:butt+minAlong,cameraDistance:camera.position.distanceTo(palm),wristDegrees:wrist.sub(fore).angleTo(dir)*180/Math.PI,axisDot:Math.abs(axis.dot(dir)),tipError:new T.Vector3(...s.tip).distanceTo(new T.Vector3(...s.contact))};
        },{phase,time,build});
        const name=`${prefix}_drum_${phase}.png`;await pg.screenshot({path:path.join(OUT,name)});run.shots.push({name,phase,...measure});
        if(build==='after'){assert.ok(measure.maxHand<=.1205,'hand within 12 cm: '+measure.maxHand);assert.ok(measure.axisDot>.999,'stick inside curl axis');assert.ok(measure.axisDistance<=.012);assert.ok(measure.buttVisible>=.06&&measure.buttVisible<=.08,'6-8 cm visible butt: '+measure.buttVisible);if(phase==='contact')assert.ok(measure.tipError<=.04);}
      }
      if (process.env.GRIP1_OBJECTS === '1') {
        await pg.evaluate(() => {
          const {T,rig,drum,game,camera,renderer}=capture;drum.stop();drum.dispose();rig.group.position.set(0,2,0);rig.group.rotation.set(0,0,0);rig.tickN1(.1);
          Object.assign(game,{world:{},camera,renderer,cam:{yaw:0,pitch:.3,dist:5,reduceMotion:true},input:{forward:0,right:0},net:{online:false},life2:{},weather:{current:{wind:.4,precipitation:0}},dayNight:{hours:12},releaseKeys(){}});
          game.pState.pos=new T.Vector3(0,2,0);game.pState.yaw=0;window.__hp=game;
          capture.measure=(side,axis=null,object=null)=>{
            rig.group.updateMatrixWorld(true);const palm=rig.palmWorld(side,new T.Vector3()),bone=rig.group.getObjectByName((side==='L'?'Left':'Right')+'Hand'),w=bone.getWorldPosition(new T.Vector3()),v=new T.Vector3();let maxHand=0,vertices=0;
            let surfaceGap=Infinity;const propScale=new T.Vector3(),near=new T.Vector3();if(object){object.geometry.computeBoundingBox();object.updateWorldMatrix(true,false);object.getWorldScale(propScale);}
            rig.group.traverse(m=>{if(!m.isSkinnedMesh||!m.visible)return;const si=m.geometry.attributes.skinIndex,sw=m.geometry.attributes.skinWeight;if(!si||!sw)return;const j=m.skeleton.bones.indexOf(bone);if(j<0)return;
              for(let i=0;i<si.count;i++){let weight=0;for(let k=0;k<4;k++)if(si.getComponent(i,k)===j)weight+=sw.getComponent(i,k);if(weight<.5)continue;m.getVertexPosition(i,v);m.localToWorld(v);maxHand=Math.max(maxHand,v.distanceTo(w));if(object){object.worldToLocal(v);object.geometry.boundingBox.clampPoint(v,near);surfaceGap=Math.min(surfaceGap,near.sub(v).multiply(propScale).length());}vertices++;}});
            const curl=new T.Vector3(0,0,1).applyQuaternion(bone.getWorldQuaternion(new T.Quaternion()));
            return {side,palm:palm.toArray(),maxHand,vertices,surfaceGap:object?surfaceGap:null,axisDot:axis?Math.abs(curl.dot(axis)):null,bounds:new T.Box3().setFromObject(rig.group.getObjectByName('N1_'+capture.gender),true).getSize(new T.Vector3()).toArray()};
          };
        });
        for (const item of ['chalk_classroom','chalk_yard','fishing','kite']) {
          const measures=await pg.evaluate(async item=>{
            const {T,rig,scene,game}=capture;rig.setHold(null);rig.group.position.set(0,2,0);rig.group.rotation.set(0,0,0);game.pState.pos.set(0,2,0);game.pState.yaw=0;rig.tickN1(.1);
            if(item.startsWith('chalk')){
              if(item==='chalk_classroom'){
                const {createWriteGesture,writingSpot}=await import('/js/nq/interior/write_gesture.js'),board={x0:-1.1,x1:1.1,y0:2.8,y1:4.1,z:.45,normal:[0,0,-1]},spot=writingSpot(board,{x:0},.45);
                const g=createWriteGesture({THREE:T,rig,board,spot,floorY:2,scene});g.tick(.65,true);capture.cleanup=()=>g.dispose();capture.object=g.chalk();capture.writing=g.state();
              }else{
                const {writeOnYardBoard}=await import('/js/nq/shared/gesture_yard_write.js');
                const g=writeOnYardBoard({THREE:T,rig,scene,origin:[0,2,.45],yaw:Math.PI});
                rig.group.position.set(g.spot.x,g.spot.y,g.spot.z);rig.group.rotation.y=g.spot.yaw;g.update(.65,true);capture.cleanup=()=>g.dispose();capture.object=scene.getObjectByName('nq_chalk');capture.writing=g.state();
              }
              const q=capture.object.getWorldQuaternion(new T.Quaternion()),axis=new T.Vector3(0,1,0).applyQuaternion(q);
              return [{...capture.measure('R',axis,capture.object),tipError:Math.hypot(...capture.writing.tip.map((v,i)=>v-capture.writing.target[i]))}];
            }
            if(item==='fishing'){
              const {createFishMeshes}=await import('/js/hobby/fish_mesh.js'),m=createFishMeshes(game);m.start({cx:5,cz:5});m.update({active:true,phase:'floating',elapsed:1,tension:0,progress:0},.016,1,false);capture.cleanup=()=>m.destroy();capture.object=m.rod;
              const axis=new T.Vector3(0,1,0).applyQuaternion(m.rod.getWorldQuaternion(new T.Quaternion())),origin=m.rod.getWorldPosition(new T.Vector3());
              return ['R','L'].map(side=>{const r=capture.measure(side,axis),off=new T.Vector3(...r.palm).sub(origin);off.addScaledVector(axis,-off.dot(axis));return {...r,axisDistance:off.length()};});
            }
            const {createKiteWorld}=await import('/js/hobby/kite_world.js');const world=await createKiteWorld(game);game.kite.setWind(5);
            if(!await world.start({id:'grip1',x:0,z:0,r:30,kind:'park'},'life2_kite_phuong'))throw Error('kite start failed');
            const qa=game.kite;qa.freeze(true);qa.frame(.016,1);capture.cleanup=()=>world.destroy();capture.object=qa.spool.mesh;
            const axis=new T.Vector3(1,0,0).applyQuaternion(qa.spool.mesh.getWorldQuaternion(new T.Quaternion()));
            const line=new T.Vector3(qa.session.state.x,qa.session.state.y,qa.session.state.z).sub(rig.palmWorld('L',new T.Vector3())).normalize();
            return [capture.measure('R',axis),capture.measure('L',line)];
          },item);
          for(const m of measures){
            await pg.evaluate(m=>{const {T,camera,renderer,scene,rig}=capture,palm=new T.Vector3(...m.palm),offset=new T.Vector3(m.side==='L'?.65:-.65,.32,.70).normalize().applyQuaternion(rig.group.quaternion);camera.position.copy(palm).add(offset);camera.fov=24;camera.updateProjectionMatrix();camera.lookAt(palm);camera.updateMatrixWorld();renderer.render(scene,camera);},m);
            const name=`${prefix}_${item}_${m.side}.png`;await pg.screenshot({path:path.join(OUT,name)});run.shots.push({name,item,...m});
            if(build==='after'){assert.ok(m.maxHand<=.1205,item+' hand radius '+m.maxHand);assert.ok(m.bounds.every(v=>v<2.5),'human body bounds');if(item.startsWith('chalk')){assert.ok(m.tipError<=.015,'chalk tip contact');assert.ok(m.surfaceGap<=.003,'chalk contacts the pinch: '+m.surfaceGap);}if(item==='fishing')assert.ok(m.axisDistance<=.012,'rod axis through palm');}
          }
          await pg.evaluate(()=>{capture.cleanup();capture.cleanup=null;});
        }
      }
      run.rawMorph=await pg.evaluate(()=>{
        const {T,rig,drum}=capture;drum.stop();rig.setHold(null);rig.group.rotation.set(0,0,0);rig.tickN1(.1);
        rig.setHold({right:[-.2,1.2,.3],grip:1});rig.group.updateMatrixWorld(true);
        const bounds=new T.Box3().setFromObject(rig.group.getObjectByName('N1_'+capture.gender),true).getSize(new T.Vector3()).toArray();
        rig.setHold(null);return {forcedLegacyGrip:1,bounds};
      });
      if(build==='after')assert.ok(run.rawMorph.bounds.every(v=>v<2.5),'load-time grip never makes a plank');
      assert.equal(run.errors.length,0);
      console.log('GRIP1_CAPTURE',build,tier,run.info.gpu,JSON.stringify(run.shots.map(s=>({phase:s.phase,maxHand:s.maxHand,axisDot:s.axisDot,tipError:s.tipError}))));
    } catch(e) {run.fatal=String(e.stack??e);console.error(run.fatal);}
    finally {await context.close();fs.writeFileSync(path.join(OUT,packaged?'dist-capture.json':'source-capture.json'),JSON.stringify(report,null,2));}
  }
} finally {await browser?.close();release();server.closeAllConnections();await new Promise(resolve=>server.close(resolve));}
if(report.runs.some(r=>r.fatal||r.errors.length))process.exitCode=1;
