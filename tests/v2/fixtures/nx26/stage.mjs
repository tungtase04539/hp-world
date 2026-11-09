import * as THREE from '/lib/three.module.js';
import {init as initQuests} from '/js/dot3q.js';
import {createV2Registry} from '/js/v2/registry.js';
import {startI1Client} from '/js/v2/integration/boot.js';
import {createWorldClock} from '/js/v2/world.js';
import {V2_CLOCK_EPOCH_MS,GAME_DAY_S} from '/js/shared/v2/clock.js';
import {emit} from '/js/gamehooks.js';
import {scoreLog} from '/js/shared/v2/jobs_api.js';
import {eventsHash} from '/js/shared/v2/jobs/score_util.js';

// Explicit integration fixture. No game main/asset/performance certification.
// The producer, dot3q entry, I1, G6, runner, G2 and IndexedDB album are unmodified.
const state=document.getElementById('state'),root=document.getElementById('job');
const trace=[],shots=[],copies=[],actors=new THREE.Group(),assetCalls=[];
let client,controller,runner,offer,offset=0,latest=0,submittedLog=[];
const mono=()=>performance.now()+offset;
const renderer=new THREE.WebGLRenderer({antialias:false,preserveDrawingBuffer:false});
renderer.setSize(innerWidth,innerHeight);renderer.setPixelRatio(1);renderer.outputColorSpace=THREE.SRGBColorSpace;document.body.prepend(renderer.domElement);
const scene=new THREE.Scene();scene.background=new THREE.Color('#adcacb');scene.add(actors);
scene.add(new THREE.HemisphereLight('#fff6e6','#537c75',2));
const light=new THREE.DirectionalLight('#fff2cc',2.3);light.position.set(3,8,5);scene.add(light);
const camera=new THREE.PerspectiveCamera(50,innerWidth/innerHeight,.1,3000);camera.position.set(0,3,7);camera.lookAt(0,1,0);
const floor=new THREE.Mesh(new THREE.PlaneGeometry(120,120,12,12),new THREE.MeshStandardMaterial({color:'#a9bbb1',roughness:1}));floor.rotation.x=-Math.PI/2;scene.add(floor);
const backdrop=new THREE.Group();scene.add(backdrop);
const game={v2:{buildFlag:true,getV2Enabled:()=>true},scene,camera,renderer,pState:{pos:new THREE.Vector3()},surfaceY:()=>0,tier:0,net:{online:false},
  dayNight:{mode:'pho',hours:10,clockString:'10:00'},weather:{current:{state:'clear',precipitation:0}},
  quest3Content:{},signs:[],questEntries:[],ui:{toast:text=>trace.push({kind:'toast',text})},releaseKeys(){}};
const anchored=createWorldClock(game,{utc:()=>Math.ceil(V2_CLOCK_EPOCH_MS+GAME_DAY_S*1000/3),monotonic:mono});
function clear(group){for(const child of [...group.children]){group.remove(child);child.traverse(o=>{o.geometry?.dispose();if(Array.isArray(o.material))o.material.forEach(m=>m.dispose());else o.material?.dispose();});}}
function mesh(geometry,color,x,y,z,parent){const m=new THREE.Mesh(geometry,new THREE.MeshStandardMaterial({color,roughness:.85}));m.position.set(x,y,z);parent.add(m);return m;}
function stageActors({origin,actors:rows}){
  clear(actors);floor.position.set(origin.x,0,origin.z);
  for(const row of rows){
    const group=new THREE.Group();group.name=row.id;group.position.set(row.position.x,row.position.y,row.position.z);actors.add(group);
    if(row.kind==='npc'){
      mesh(new THREE.CapsuleGeometry(.22,.65,3,8),'#cf6549',0,0,0,group);
      mesh(new THREE.SphereGeometry(.18,10,8),'#dda97a',0,.62,0,group);
      for(const side of [-1,1]){
        mesh(new THREE.CylinderGeometry(.075,.075,.65,6),'#314c59',side*.13,-.6,0,group);
        const arm=mesh(new THREE.CylinderGeometry(.065,.065,.6,6),'#dda97a',side*.31,.05,row.size.z===.4?-.12:.08,group);
        arm.rotation.z=side*(row.size.z===.4?.65:.12);
      }
    }else mesh(new THREE.BoxGeometry(row.size.x,row.size.y,row.size.z),row.kind==='prop'?'#d8caa6':'#4e8581',0,0,0,group);
  }
  trace.push({kind:'scene',at:mono(),actors:rows.map(r=>structuredClone(r))});
}
const scenePort={mount(){return {update(){},dispose(){clear(actors);trace.push({kind:'scene-disposed'});}};},set:stageActors};
const assets={acquire(id){assetCalls.push(id);return {id,status:'placeholder',dispose(){assetCalls.push('released:'+id);}};}};

// Read-only observation of the runner's actual submission clone; all values
// returned to production code are the native clone, without editing the log.
const clone=globalThis.structuredClone;
globalThis.structuredClone=function(value,options){const result=clone(value,options);
  if(Array.isArray(value)&&value.some(e=>e?.kind==='shot')&&value.at(-1)?.kind==='deliver')submittedLog=clone(value);
  return result;
};
const draw=CanvasRenderingContext2D.prototype.drawImage;
CanvasRenderingContext2D.prototype.drawImage=function(source,...args){
  if(source===renderer.domElement&&this.canvas.width===source.width&&this.canvas.height===source.height&&runner){
    const at=mono();copies.push({mono:at,startedAt:runner.snapshot().startedAt,elapsedMs:at-runner.snapshot().startedAt,
      camera:game.photoMode?.camera?.position.toArray(),fov:game.photoMode?.camera?.fov});
  }
  return draw.call(this,source,...args);
};
window.addEventListener('hp-photo-shot',e=>{shots.push(e.detail);trace.push({kind:'public-shot',capturedAtMs:e.detail.capturedAtMs,fields:Object.keys(e.detail),blobSize:e.detail.blob.size});});
function frame(){
  const at=performance.now(),dt=Math.min(.1,(at-latest)/1000);latest=at;
  emit('frame',dt);client?.jobs.sample();renderer.render(scene,game.photoMode?.camera??camera);emit('rendered');requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
const api=window.__nx26={ready:false,error:null,game,trace,copies,shots,
  get runner(){return runner;},get task(){return offer?.task;},
  advanceTo(ms){offset+=Math.max(0,ms-(runner?.snapshot().elapsedMs??0));client.jobs.sample();},
  async begin(){
    offer=client.jobs.solo.offers().find(r=>r.jobId==='chup_anh');if(!offer?.available)throw Error('offer unavailable:'+offer?.reason);
    // QA setup places the actual fixture avatar before acceptance. The host
    // receives no movement port, and cannot perform this setup itself.
    game.pState.pos.set(offer.task.view.position.x,0,offer.task.view.position.z);
    floor.position.set(offer.task.subject.x,0,offer.task.subject.z);
    clear(backdrop);
    for(let i=-3;i<=3;i++)mesh(new THREE.BoxGeometry(.7,1.2,.7),i%2?'#4b8d78':'#d8b36a',offer.task.subject.x+i*2,-.15,offer.task.subject.z-4,backdrop);
    runner=client.jobs.runner('chup_anh');await runner.start(offer,{root});state.textContent='G6 → Photo4 → Album';return offer.task;
  },
  async album(){await client.so.whenIdle();return {metrics:{...client.so.metrics},result:await client.so.api.albumList(),status:client.so.status,error:client.so.error};},
  export(){return {ready:api.ready,task:offer?.task,runner:runner?.snapshot(),captures:shots.map(s=>({fields:Object.keys(s),capturedAtMs:s.capturedAtMs,photoId:s.photoId,width:s.width,height:s.height,position:s.position,camera:s.camera,blobSize:s.blob.size})),
    copies,trace,assetCalls,submittedLog,eventsHash:eventsHash(submittedLog),score:submittedLog.length?scoreLog(client.jobs.tables.jobs,client.jobs.plugins.find(p=>p.id==='chup_anh'),submittedLog,offer.task):null};},
  abort(){runner?.dispose();},
  async reopen(){const row=client.jobs.state().active;if(!row)throw Error('no accepted task');runner=client.jobs.runner('chup_anh');await runner.start(row,{root});},
  releaseBox(){window.__hp={teleport(){},renderer,scene,camera,tier:0,gpu:'SwiftShader integration fixture'};},
  dispose(){client?.dispose();controller?.destroy();globalThis.structuredClone=clone;CanvasRenderingContext2D.prototype.drawImage=draw;},
};
try{
  game.quest3Content.collections=await(await fetch('/content/dot3q/collections.json')).json();
  controller=await initQuests(game); // The real dot3q owner installs openPhoto.
  const registry=createV2Registry();registry.init(game);
  client=await startI1Client(game,{registry,now:anchored,
    jobs:{clock:mono,rng:()=>.713,serviceMount:()=>({scene:scenePort,assets})},
    startWorld:async()=>({sample(){},dispose(){}}),installSpecial:()=>({setLotStates(){},dispose(){}}),mountNeeds:()=>({refresh(){},dispose(){}})});
  if(!(await game.photoJobHost.ready).ok)throw Error('Photo4 readiness failed');
  const begin=document.getElementById('begin');begin.disabled=false;begin.onclick=()=>api.begin().catch(error=>{api.error=error.stack;});
  api.ready=true;state.textContent='I1 sẵn sàng · Photo4 được chuẩn bị ẩn';
}catch(error){api.error=error.stack;state.textContent=error.message;console.error(error);api.releaseBox();}
