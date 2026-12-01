// HELMET1 isolated GPU draw-budget comparison, using packaged runtime modules.
import fs from 'node:fs';
import {serve} from './serve.mjs';
import {PW_URL} from '../pw.mjs';
const {chromium}=await import(PW_URL);
const out='/Users/macstudio/hp-world-work/jobs-out/HELMET_SHARED/budget';fs.mkdirSync(out,{recursive:true});
const html='<!doctype html><meta charset="utf-8"><script type="importmap">{"imports":{"three":"/lib/three.module.js","three/addons/":"/lib/jsm/"}}</script><body style="margin:0">';
const report={runs:[]};let browser,server;
try {
 browser=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true,args:['--use-angle=metal','--enable-gpu','--ignore-gpu-blocklist']});
 for(const stage of ['before','after']) {
  server=await serve(stage==='before'?'E/dist-before':'E/dist-after',{html});
  for(const tier of [3,1]) {
   const p=await browser.newPage({viewport:{width:1280,height:720}}),errors=[];p.on('pageerror',e=>errors.push(e.message));
   await p.goto(`http://127.0.0.1:${server.port}/helmet-bench.html?qa=1&qaTier=${tier}&quality=full`);
   const row=await p.evaluate(async tier=>{
    const T=await import('three'),{makeHumanoid}=await import('/js/character.js'),{attachHelmet}=await import('/js/helmet.js');
    const scene=new T.Scene(),camera=new T.PerspectiveCamera(45,1280/720,.1,100),renderer=new T.WebGLRenderer({antialias:true});renderer.setSize(1280,720);document.body.append(renderer.domElement);
    scene.background=new T.Color(0xd8dedb);scene.add(new T.HemisphereLight(0xffffff,0x777777,3));const light=new T.DirectionalLight(0xffffff,2);light.position.set(2,5,3);scene.add(light);
    const rows=[];for(let i=0;i<60;i++){const r=makeHumanoid();scene.add(r.group);r.group.position.set((i%10-4.5)*.8,0,(Math.floor(i/10)-2.5)*.9);r.blob.visible=false;r.mesh.material.visible=false;
     const h=attachHelmet(r.group,r.head,{tier,seed:i,ownedGeometry:true});h.set({mounted:true,type:'motorbike'});rows.push({r,h});}
    camera.position.set(0,5.5,9);camera.lookAt(0,1.4,0);for(let i=0;i<20;i++)renderer.render(scene,camera);
    const cpu=[];for(let i=0;i<180;i++){await new Promise(requestAnimationFrame);const start=performance.now();renderer.render(scene,camera);cpu.push(performance.now()-start);}
    cpu.sort((a,b)=>a-b);const gl=renderer.getContext(),ext=gl.getExtension('WEBGL_debug_renderer_info');
    const metrics={tier,gpu:ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER),riders:60,calls:renderer.info.render.calls,triangles:renderer.info.render.triangles,trianglePerHelmet:rows[0].h.mesh.geometry.index.count/3,cpuMs:{p50:cpu[90],p95:cpu[171]}};
    window.budgetCleanup=()=>{for(const {r,h} of rows){h.dispose();r.mesh.geometry.dispose();r.mesh.skeleton.dispose();}renderer.dispose();};return metrics;
   },tier);
   await p.screenshot({path:`${out}/${stage}-tier${tier}-60-helmets.png`});await p.evaluate(()=>budgetCleanup());row.stage=stage;row.errors=errors;report.runs.push(row);fs.writeFileSync(`${out}/budget.json`,JSON.stringify(report,null,2));await p.close();
  }
  await server.close();server=null;
 }
}catch(e){report.failure=e.stack;process.exitCode=1;}
finally{await browser?.close();await server?.close();fs.writeFileSync(`${out}/budget.json`,JSON.stringify(report,null,2));}
console.log(JSON.stringify(report));
