import fs from 'node:fs';
import assert from 'node:assert/strict';
import {PW_URL} from './pw.mjs';
import {gpuChromeArgs} from './gpulock.mjs';
const {chromium}=await import(PW_URL),out='C:/Users/Admin/hp-world-work/phaseD/club-qa',software=process.argv.includes('--software'),quality=process.argv.includes('--lite')?'lite':'full',tag=(software?'-cpu':'')+(quality==='lite'?'-lite':'');
const br=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:software?['--use-angle=swiftshader','--enable-unsafe-swiftshader']:gpuChromeArgs()}),errors=[];
try{
 const pg=await br.newPage({viewport:{width:1000,height:800}});pg.on('pageerror',e=>errors.push(e.message));pg.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
 const f=await(await fetch('http://127.0.0.1:9731/fixture')).json();await pg.goto(`http://127.0.0.1:9730/tools/qa/club.html?account=${f.ids[0]}&quality=${quality}`);
 const report=await pg.evaluate(async()=>{
  window.dispose?.();document.body.replaceChildren();
  const THREE=await import('three'),{makeN1Player}=await import('/js/n1_character.js'),{configureN1Assets}=await import('/js/n1_assets.js'),{createClubWorld}=await import('/js/club_world.js');
  configureN1Assets({male:'assets/N1_Nam.glb',female:'assets/N1_Nu.glb'},p=>'/'+p,p=>'/'+p.replace('assets/','assets_lite/'));
  const renderer=new THREE.WebGLRenderer({antialias:true});renderer.setSize(1000,800);document.body.append(renderer.domElement);
  const scene=new THREE.Scene();scene.background=new THREE.Color('#16484c');const camera=new THREE.PerspectiveCamera(40,1.25,.1,100);camera.position.set(0,1.1,3.3);camera.lookAt(0,1,0);
  scene.add(new THREE.HemisphereLight(0xffffff,0x7c796f,2));const light=new THREE.DirectionalLight(0xffffff,2);light.position.set(2,4,3);scene.add(light);
  const player=makeN1Player();scene.add(player.group);await player.ready;player.tickN1(.1,0);await renderer.compileAsync(scene,camera);renderer.render(scene,camera);const baseline=renderer.info.render.calls;
  await player.setClubUniform({part:'anchor',color:'#168b88'});await renderer.compileAsync(scene,camera);renderer.render(scene,camera);const uniform=renderer.info.render.calls;
  window.renderState={renderer,scene,camera,player};
  const extension=renderer.getContext().getExtension('WEBGL_debug_renderer_info'),gpu=extension?renderer.getContext().getParameter(extension.UNMASKED_RENDERER_WEBGL):'';
  const world=createClubWorld({scene,surfaceY:()=>0});const hqs=[-6,0,6].map((x,i)=>({id:'front-'+i,x,z:-3,yaw:0}));
  const state={serverAt:Date.now(),headquarters:hqs,trophies:[{club_id:'c0'}],clubs:hqs.map((h,i)=>({id:'c'+i,name:'Hội phố '+i,badge:{part:['flower','anchor','wave'][i],color:'#168b88'},level:10,furnished:true,headquarters:h.id,lease_until:new Date(Date.now()+86400000).toISOString(),notice:'Ghé ngồi cùng nhé.'}))};
  state.leasedClubs=state.clubs;state.clubs=[];
  const parts=['flower','anchor','wave','motorbike','camera','music'];state.flags=Array.from({length:120},(_,i)=>({clubId:'flag-'+i,point:'point-'+i%3,x:(i%12-6)*1.2,z:-5-Math.floor(i/12)*1.2,badge:{part:parts[i%6],color:'#168b88'}}));
  camera.position.set(0,4,17);camera.lookAt(0,2,-3);
  const start=performance.now();await world.apply(state);if(scene.getObjectByName('club-frontages').children[0].children.length!==3)throw Error('public leases omitted');renderer.render(scene,camera);const calls=renderer.info.render.calls,textures=renderer.info.memory.textures;
  for(let i=0;i<10;i++){state.leasedClubs[0].notice='Lịch hội '+i;await world.apply(state);renderer.render(scene,camera);}
  const after=renderer.info.memory.textures,ms=performance.now()-start;window.renderState.world=world;
  return {gpu,tier:(await import('/js/device.js')).TIER,baseline,uniform,banners:{calls,textures,after,updatesMs:ms},n1:player.n1Status()};
 });
 fs.writeFileSync(`${out}/render${tag}.json`,JSON.stringify({...report,errors},null,2));
 await pg.screenshot({path:`${out}/frontages${tag}.jpg`,quality:90});
 await pg.evaluate(()=>{const {renderer,scene,camera,world}=renderState;world.dispose();camera.position.set(0,1.1,3.3);camera.lookAt(0,1,0);renderer.render(scene,camera);});
 await pg.screenshot({path:`${out}/uniform${tag}.jpg`,quality:90});
 report.female=await pg.evaluate(async()=>{const {renderer,scene,camera,player}=renderState;player.setGender('female');await player.ready;player.tickN1(.1,0);await renderer.compileAsync(scene,camera);renderer.render(scene,camera);return player.n1Status();});
 await pg.screenshot({path:`${out}/uniform-female${tag}.jpg`,quality:90});assert.ok(report.female.loaded);assert.equal(report.female.gender,'female');
 if(software)assert.match(report.gpu,/SwiftShader/i);
 assert.ok(report.n1.loaded);assert.equal(report.uniform,report.baseline);assert.equal(report.banners.after,report.banners.textures);assert.ok(report.banners.calls-report.uniform<=22);assert.deepEqual(errors,[]);fs.writeFileSync(`${out}/render${tag}.json`,JSON.stringify({...report,errors},null,2));
 await pg.evaluate(()=>{const {renderer,player}=renderState;player.disposeN1();renderer.dispose();});
}finally{await br.close();}
