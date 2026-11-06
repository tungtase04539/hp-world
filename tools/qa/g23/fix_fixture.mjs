// Focused G23 fixture: production controller/scenes/CSS plus the real stock touch
// markup. Only host transition/adopt and the clock are injected. No world assets.
import * as THREE from 'three';
import {installSpecialPlaces} from '../../../js/interior/special/index.js';
import {V2_CLOCK_EPOCH_MS,GAME_DAY_S} from '../../../js/shared/v2/clock.js';
const params=new URLSearchParams(location.search),tier=Number(params.get('tier')??3);
const html=await (await fetch('../../../index.html')).text();
const stock=new DOMParser().parseFromString(html,'text/html').getElementById('touchControls');
for(const use of stock.querySelectorAll('use'))use.setAttribute('href','/'+use.getAttribute('href'));
document.body.classList.toggle('touch',navigator.maxTouchPoints>0);
document.body.append(stock);stock.classList.remove('hidden');
stock.querySelector('#joystick').classList.remove('hidden');stock.querySelector('#joystick').style.cssText='left:80px;top:calc(100% - 90px)';
stock.querySelector('#ctxBtn').classList.remove('hidden');stock.querySelector('#ctxBtn').textContent='E';
for(const button of stock.querySelectorAll('#touchButtons button'))button.classList.add('u3-touch-action');
if(!navigator.maxTouchPoints)stock.style.display='none';
const renderer=new THREE.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});renderer.setPixelRatio(1);document.body.prepend(renderer.domElement);
const ext=renderer.getContext().getExtension('WEBGL_debug_renderer_info');
const gpu=ext?renderer.getContext().getParameter(ext.UNMASKED_RENDERER_WEBGL):'unknown';
let adapter,scene,camera,clock=Math.floor(V2_CLOCK_EPOCH_MS+GAME_DAY_S*1000/3);
const render=renderer.render.bind(renderer);renderer.render=(s,c)=>{scene=s;camera=c;return render(s,c);};
const game={tier,pState:{pos:{x:0,y:0,z:0}},releaseKeys(){},ui:{toast:console.info},
 interior:{get active(){return !!adapter;},async transition(fn){document.body.classList.add('interiorFade');try{await fn();}finally{document.body.classList.remove('interiorFade');}},adopt(a){adapter=a;document.body.classList.toggle('interiorInside',!!a);}}};
const api=installSpecialPlaces(game,{enabled:true,now:()=>clock,eventsTable:await(await fetch('../../../content/v2/events.json')).json(),openPhone:(...args)=>window.__phone=args});
window.__g23=api;window.__hp={tier,gpu};
window.draw=(dt=0)=>{clock+=dt*1000;renderer.setSize(innerWidth,innerHeight);adapter?.render(renderer);return api.snapshot;};
window.__scene=()=>scene;window.__camera=()=>camera;
window.__render=()=>render(scene,camera);
window.__meta=()=>({tier,gpu,viewport:{w:innerWidth,h:innerHeight},stats:api.snapshot?.stats,player:api.snapshot?.player,calls:renderer.info.render.calls,triangles:renderer.info.render.triangles});
window.__ready=true;
// Shade a 2 m swatch at the actor's aisle under the actual hall lights. Keep
// material maps, exposure and tone mapping; hide geometry so no object occludes
// the measurement. This is colour/readability QA, not a performance measurement.
window.__luminance=async()=>{
 const {HALL_READABILITY:H}=await import('../../../js/interior/special/nhahat.js');
 const floor=scene.getObjectByName('special-floor')??scene.children.find(g=>g.name?.startsWith('special-cell:')).children.find(o=>o.geometry?.type==='PlaneGeometry');
 const fabric=scene.getObjectByName('d3:b:fabric'),meshVisibility=[];scene.traverse(o=>{if(o.isMesh){meshVisibility.push([o,o.visible]);o.visible=false;}});
 const camera=new THREE.OrthographicCamera(-1,1,1,-1,.1,40),geo=new THREE.PlaneGeometry(2,2),patch=new THREE.Mesh(geo);scene.add(patch);
 const size=renderer.getSize(new THREE.Vector2()),tone=renderer.toneMapping,exposure=renderer.toneMappingExposure;
 renderer.setSize(64,64,false);renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=.92;
 const linear=x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4,values={};
 try{for(const [name,normal] of [['floor','up'],['seat','back'],['carpet','up']]){
  const mat=(name==='floor'?floor.material:fabric.material).clone();mat.vertexColors=false;mat.onBeforeCompile=()=>{};mat.customProgramCacheKey=()=>`g23-qa-swatch`;
  if(name!=='floor')mat.color.set(H?.[name]??'#7E1D1D');patch.material=mat;patch.position.set(11,name==='seat'?1:.03,9.2);
  patch.rotation.x=normal==='up'?-Math.PI/2:0;camera.position.set(11,normal==='up'?15:1,normal==='up'?9.2:20);camera.up.set(0,normal==='up'?0:1,normal==='up'?-1:0);camera.lookAt(patch.position);camera.updateProjectionMatrix();
  render(scene,camera);const pixels=new Uint8Array(8*8*4),gl=renderer.getContext();gl.readPixels(28,28,8,8,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
  const ls=[];for(let i=0;i<pixels.length;i+=4)ls.push(.2126*linear(pixels[i]/255)+.7152*linear(pixels[i+1]/255)+.0722*linear(pixels[i+2]/255));ls.sort((a,b)=>a-b);values[name]=ls[32];mat.dispose();
 }}finally{scene.remove(patch);geo.dispose();for(const [o,visible] of meshVisibility)o.visible=visible;renderer.setSize(size.x,size.y,false);renderer.toneMapping=tone;renderer.toneMappingExposure=exposure;draw();}
 values.seatContrast=(values.seat+.05)/(values.floor+.05);values.carpetContrast=(values.carpet+.05)/(values.floor+.05);return values;
};
