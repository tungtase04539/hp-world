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
const base = '10255deea7747c9a38a3835b22cfe9310b126c1b';
const sha = /ASSETS_SHA = '([a-f0-9]+)'/.exec(fs.readFileSync('js/assets.js', 'utf8'))[1];
fs.mkdirSync(OUT, {recursive: true});
const changed = ['js/n1_character.js','js/nq/world/drum.js','js/nq/world/drum_strike.js','js/nq/interior/write_gesture.js','js/hobby/fish_mesh.js','js/hobby/kite_session.js'];
const before = new Map(changed.map(file => [file, execFileSync('git', ['show', base + ':' + file], {maxBuffer: 1 << 24})]));
let build = 'after';
const mime = {'.html':'text/html','.js':'text/javascript','.json':'application/json','.wasm':'application/wasm','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.glb':'model/gltf-binary'};
const html = '<!doctype html><meta charset="utf-8"><style>body{margin:0;background:#c9d0d5}canvas{display:block}</style><script type="importmap">{"imports":{"three":"/lib/three.module.js","three/addons/":"/lib/jsm/"}}</script><script type="module">import * as T from "three"; window.T=T;</script>';
const server = http.createServer((req,res) => {
  try {
    const rel = decodeURIComponent(new URL(req.url, 'http://localhost').pathname).slice(1);
    res.setHeader('Cache-Control','no-store');
    if (rel === 'grip1.html') {res.setHeader('Content-Type','text/html');res.end(html);return;}
    const file = path.resolve(served, rel); if (!file.startsWith(served + path.sep)) throw Error('path');
    res.setHeader('Content-Type',mime[path.extname(file)] ?? 'application/octet-stream');
    if (build === 'before' && before.has(rel)) {res.end(before.get(rel));return;}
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
  for (build of (process.env.GRIP1_BUILDS ?? 'before,after').split(',')) for (const tier of [3,1]) {
    const context = await browser.newContext({viewport:{width:1100,height:850},serviceWorkers:'block'}), pg = await context.newPage();
    const run = {build,tier,errors:[],shots:[]}; report.runs.push(run);
    pg.on('pageerror', e => run.errors.push(e.message));
    try {
      await pg.goto(`http://127.0.0.1:${server.address().port}/grip1.html?qa=1&qaTier=${tier}&quality=${tier===3?'full':'lite'}`);
      await pg.waitForFunction(() => !!window.T);
      run.info = await pg.evaluate(async tier => {
        const T=window.T,{configureN1Assets}=await import('/js/n1_assets.js'),{makeN1Player}=await import('/js/n1_character.js');
        configureN1Assets({male:'assets/N1_Nam.glb',female:'assets/N1_Nu.glb'},s=>'/'+s,s=>'/'+s.replace('assets/','assets_lite/'));
        const rig=makeN1Player({gender:'male'});await rig.ready;rig.tickN1(.1);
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
        window.capture={T,rig,scene,renderer,camera,game,drum,setNow:t=>{now=t;}};
        const gl=renderer.getContext(),ext=gl.getExtension('WEBGL_debug_renderer_info');
        return {n1:rig.n1Status(),opened,chosen,gpu:gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)};
      },tier);
      assert.equal(run.info.n1.loaded,true);assert.equal(run.info.n1.lod,tier===3?'full':'lite');assert.ok(run.info.opened&&run.info.chosen);
      assert.match(run.info.gpu,/Apple|Metal/i);assert.doesNotMatch(run.info.gpu,/SwiftShader|llvmpipe/i);
      for (const [phase,time] of [['windup',3080],['contact',3200],['rebound',3290]]) {
        const measure = await pg.evaluate(({phase,time}) => {
          const {T,rig,scene,renderer,camera,drum,setNow}=capture;setNow(time);rig.tickN1(.016);drum.tick();if(phase==='contact')drum.strike('mat');
          const s=drum.snapshot().strike,palm=new T.Vector3(...s.palm),dir=new T.Vector3(...s.tip).sub(palm).normalize();
          const offset=new T.Vector3(.45,.32,.83).normalize();camera.position.copy(palm).add(offset);camera.lookAt(palm);camera.updateMatrixWorld();
          rig.group.updateMatrixWorld(true);let maxHand=0,vertices=0;const v=new T.Vector3(),w=new T.Vector3();
          rig.group.traverse(m=>{if(!m.isSkinnedMesh||!m.visible)return;const si=m.geometry.attributes.skinIndex,sw=m.geometry.attributes.skinWeight;if(!si||!sw)return;
            const i=m.skeleton.bones.findIndex(b=>b.name==='RightHand');if(i<0)return;m.skeleton.bones[i].getWorldPosition(w);
            for(let n=0;n<si.count;n++){let weight=0;for(let k=0;k<4;k++)if(si.getComponent(n,k)===i)weight+=sw.getComponent(n,k);if(weight<.5)continue;m.getVertexPosition(n,v);m.localToWorld(v);maxHand=Math.max(maxHand,v.distanceTo(w));vertices++;}});
          const root=rig.group.getObjectByName('N1_male'),bounds=new T.Box3().setFromObject(root,true).getSize(new T.Vector3()).toArray();
          const hand=rig.group.getObjectByName('RightHand'),axis=new T.Vector3(0,0,1).applyQuaternion(hand.getWorldQuaternion(new T.Quaternion()));
          renderer.render(scene,camera);return {...s,maxHand,vertices,bounds,cameraDistance:camera.position.distanceTo(palm),axisDot:Math.abs(axis.dot(dir)),tipError:new T.Vector3(...s.tip).distanceTo(new T.Vector3(...s.contact))};
        },{phase,time});
        const name=`${packaged?'dist':'source'}_${build}_t${tier}_drum_${phase}.png`;await pg.screenshot({path:path.join(OUT,name)});run.shots.push({name,phase,...measure});
        if(build==='after'){assert.ok(measure.maxHand<=.1205,'hand within 12 cm: '+measure.maxHand);assert.ok(measure.axisDot>.999,'stick inside curl axis');if(phase==='contact')assert.ok(measure.tipError<=.04);}
      }
      assert.equal(run.errors.length,0);
      console.log('GRIP1_CAPTURE',build,tier,run.info.gpu,JSON.stringify(run.shots.map(s=>({phase:s.phase,maxHand:s.maxHand,axisDot:s.axisDot,tipError:s.tipError}))));
    } catch(e) {run.fatal=String(e.stack??e);console.error(run.fatal);}
    finally {await context.close();fs.writeFileSync(path.join(OUT,packaged?'dist-capture.json':'source-capture.json'),JSON.stringify(report,null,2));}
  }
} finally {await browser?.close();release();server.closeAllConnections();await new Promise(resolve=>server.close(resolve));}
if(report.runs.some(r=>r.fatal||r.errors.length))process.exitCode=1;
