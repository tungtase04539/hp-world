import {buildClubFurniture} from './club-furniture.js';
import * as THREE from 'three';
import {roomResidents} from './cast_residents.js';
import { makeHumanoid } from '../character.js';
import {ROOM_BUDGETS} from '../shared/interior.js';
import {PLACE_TEXT,placeLabel} from './place_text.js';
import {contentText,userText,uiSlice,uiPlain,drawUiText} from '../shared/ui_text.js';
import {checkBoardText} from '../shared/board_text.js';
// Furniture batched by material, AO baked into per-face vertex colors at construction.
export function createRoomScene(place,tier=1){
 const scene=new THREE.Scene();scene.background=new THREE.Color('#192e35');
 const camera=new THREE.PerspectiveCamera(43,1,.1,100);scene.add(new THREE.HemisphereLight('#fff1cf','#698486',.95));const sun=new THREE.DirectionalLight('#ffddac',1.05);sun.position.set(2,10,6);scene.add(sun);
 const resources=[],cells=[],people=new THREE.Group();scene.add(people);
 const npcSources=new Map(),npcMixers=[],npcFallbacks=[];
 let disposed=false;
 function cloneRig(source){const copy=source.clone(true),mapping=new Map();function pair(a,b){mapping.set(a,b);a.children.forEach((child,i)=>pair(child,b.children[i]));}pair(source,copy);source.traverse(o=>{if(!o.isSkinnedMesh)return;const target=mapping.get(o),skeleton=o.skeleton.clone();skeleton.bones=o.skeleton.bones.map(b=>mapping.get(b));target.bind(skeleton,o.bindMatrix.clone());});return copy;}
 function resident(group,x,z,base,color){
  const fallback=makeHumanoid({shirt:color,shorts:0x394954,hair:0x292622,backpack:0});
  fallback.group.position.set(x,0,z);group.add(fallback.group);npcFallbacks.push(fallback);
  let source=npcSources.get(base);
  if(!source){source=import('../cast/skin.js').then(async m=>{const g=await m.acquireCast(m.castURL(base,tier));return {scene:g.scene,height:m.castHeights[base],animations:g.animations.filter(c=>/^idle$/i.test(c.name))};});npcSources.set(base,source);}
  source.then(gltf=>{
    if(disposed)return;
    const model=cloneRig(gltf.scene),box=new THREE.Box3().setFromObject(model),size=box.getSize(new THREE.Vector3());
    if(!(size.y>.1)){const skeletons=new Set();model.traverse(o=>{if(o.skeleton)skeletons.add(o.skeleton);});for(const skeleton of skeletons)skeleton.dispose();return;}
    const scale=gltf.height/size.y;model.scale.multiplyScalar(scale);
    model.position.set(-((box.min.x+box.max.x)/2)*scale,-box.min.y*scale,-((box.min.z+box.max.z)/2)*scale);
    const holder=new THREE.Group();holder.name="resident:"+base;holder.userData.shopkeeper=base==='P15';model.name="cast:"+base;holder.position.set(x,0,z);holder.add(model);group.add(holder);fallback.group.visible=false;
    const clip=gltf.animations.find(c=>/idle|rest/i.test(c.name));if(clip){const mixer=new THREE.AnimationMixer(model);mixer.clipAction(clip).play();npcMixers.push(mixer);}
  }).catch(()=>{}); // The kit resident remains visible when an asset is unavailable.
 }
 if(tier>=2){const faces=[];for(let i=0;i<6;i++){const c=document.createElement('canvas');c.width=c.height=32;const g=c.getContext('2d'),gradient=g.createLinearGradient(0,0,0,32);gradient.addColorStop(0,i===2?'#ead8b2':'#c7beaa');gradient.addColorStop(1,'#3f6168');g.fillStyle=gradient;g.fillRect(0,0,32,32);g.fillStyle='#f3ddb3';g.fillRect(8,5,14,3);faces.push(c);}const environment=new THREE.CubeTexture(faces);environment.needsUpdate=true;scene.environment=environment;resources.push(environment);}
 const cube=new THREE.BoxGeometry(1,1,1),colors=[];const normals=cube.attributes.normal;
 for(let i=0;i<normals.count;i++){const k=normals.getY(i)>.5?1:normals.getY(i)<-.5?.52:.78;colors.push(k,k,k);}cube.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));resources.push(cube);
 const personMaterial=new THREE.MeshStandardMaterial({color:'#d39c72',vertexColors:true,roughness:.8});resources.push(personMaterial);const actors=new THREE.InstancedMesh(cube,personMaterial,180);actors.count=0;actors.instanceMatrix.setUsage(THREE.DynamicDrawUsage);people.add(actors);resources.push(actors);
 const dummy=new THREE.Object3D();let cell=0;
 function build(index){
  const group=new THREE.Group(),batches=new Map();scene.add(group);cells[index]=group;if(place.kind==='mall'&&[2,3,4].includes(index))group.position.y=4.6;
  const palette=[['#eaddc5','#4a8986','#b9784e'],['#e7dfd0','#6e7c9b','#b38a55'],['#f1dfcf','#ae6556','#70534b']][place.variant||0];
  const box=(x,y,z,w,h,d,color)=>{if(!batches.has(color))batches.set(color,[]);batches.get(color).push([x,y,z,w,h,d]);};
  const shadows=[];
  const w=24,d=16,mall=place.kind==='mall',club=place.kind==='club',clubLevel=Math.max(1,Math.min(10,Number(place.level)||1)),zone=mall?index:place.kind==='quan'||club?2:place.type==='THỜI TRANG'?0:place.type==='ĐIỆN THOẠI'?5:place.type==='TẠP HOÁ'||place.type==='NHÀ THUỐC'?1:2;
  box(11.5,-.18,7.5,w,.36,d,palette[0]);box(11.5,2,-.5,w,4,.22,palette[0]);box(-.5,2,7.5,.22,4,d,palette[1]);
  // Inlaid floor and cornice, self-authored procedural architecture.
  for(let x=0;x<24;x+=2)box(x,.008,7.5,.025,.018,16,'#b6ac97');for(let z=0;z<16;z+=2)box(11.5,.008,z,24,.018,.025,'#b6ac97');
  box(11.5,3.65,-.35,24,.13,.3,'#f5e7b9');box(-.35,3.65,7.5,.3,.13,16,'#f5e7b9');
  if(mall){box(1.3,1.6,1.5,2.7,3.2,.2,'#52717c');box(1.3,1.6,1.65,.05,2.8,.08,'#dec18a');box(2.85,1.3,1.7,.22,.5,.12,'#e8c772');if(tier>=2){box(11.5,4.3,-.4,24,.22,2,'#d4c6aa');for(let x=0;x<24;x+=2){box(x,4.9,.65,.07,1.2,.07,'#526d76');}box(11.5,5.5,.65,24,.08,.08,'#526d76');}}
  // Door opening and clear return path on the left.
  box(-.32,1.4,7,.14,2.8,2.3,'#315564');box(-.2,1.4,7,.1,2.55,1.95,'#deb86d');box(-.12,1.4,7,.06,2.25,1.6,'#527e83');
  for(const x of [4,10,17,22]){box(x,3.5,2,1.7,.08,.65,'#fff0c1');box(x,3.5,12,1.7,.08,.65,'#fff0c1');}
  const chair=(x,z)=>{box(x,.5,z,.6,.13,.65,palette[1]);box(x,.92,z-.27,.6,.72,.1,palette[1]);for(const dx of [-.22,.22])for(const dz of [-.24,.24])box(x+dx,.25,z+dz,.07,.5,.07,palette[2]);};
  const table=(x,z)=>{shadows.push([x,z,3.4,3.7]);box(x,.82,z,2.3,.16,1.5,palette[2]);for(const dx of [-.95,.95])for(const dz of [-.55,.55])box(x+dx,.4,z+dz,.09,.8,.09,palette[2]);chair(x,z+1.3);chair(x,z-1.3);box(x,.96,z,.5,.1,.4,'#f9efdc');};
  if(zone===2&&!club){for(const x of [7,13,19])for(const z of [7,12])table(x,z);box(13,.6,2,17,1.2,1.4,palette[1]);box(13,1.26,2,17,.12,1.6,palette[2]);for(let x=6;x<22;x+=3){box(x,1.5,1.9,1.4,.4,.65,'#a4b4b1');box(x,1.8,1.9,.8,.13,.6,'#e4c471');}box(13,2.1,.2,9,.5,.6,'#b4b8af');}
  if(zone===0||zone===1||zone===5){for(const x of [7,13,19])for(const z of [4,10]){box(x,.8,z,3.6,1.6,.6,palette[2]);for(let h=.4;h<1.8;h+=.55)for(let xx=-1.3;xx<1.5;xx+=.6)box(x+xx,h,z+.38,.36,.38,.26,['#cc7958','#73a5a2','#ddc97e'][Math.abs(Math.floor(xx*10))%3]);}box(4,.65,13,4,1.3,1.1,palette[1]);if(zone===0){box(22,1.5,2,2.8,3,.2,'#536776');box(20.5,1.5,2,.15,3,3,'#d0bca0');}}
  if(zone===3){for(let i=0;i<3;i++){const x=7+i*6;box(x,1,5,3,2,2,palette[1]);box(x,2.5,4.3,2.9,1.2,.2,'#243e56');box(x,2.5,4.45,2.2,.65,.08,['#edb15e','#9acdbf','#e49b93'][i]);box(x,1.65,5.8,2.5,.2,1.2,'#ca8356');}box(7,3,4.65,.95,.05,.95,'#df9c55');}
  if(zone===4){box(13,.35,4,15,.7,6,palette[2]);box(13,2.2,.1,13,3.2,.2,palette[1]);for(const x of [5,21])box(x,1.2,2,.8,2.4,.8,'#293e48');for(const x of [7,12,17])for(const z of [10,13])chair(x,z);}
  if(club)buildClubFurniture(box,{...place,level:clubLevel});
  for(const x of [2,22]){box(x,.3,14,.65,.6,.65,'#b87453');for(let i=0;i<3;i++)box(x+(i-1)*.2,1+i*.15,14,.45,.9,.45,'#4f7e63');}
  // Seller and two local customers use the same N4 sources as the street.
  if(!club&&typeof location!=='undefined'&&new URLSearchParams(location.search).get('npc4')==='0'){
   for(const [x,z] of [[5,2],[10,9],[18,11]]){box(x,.65,z,.22,.8,.24,'#304a59');box(x,1.2,z,.5,.6,.35,palette[1]);box(x,1.72,z,.35,.4,.36,'#e2ad85');}
  }else if(!club){resident(group,zone===2?3.5:5,2,'P15',0x698b89);resident(group,10,9,'P10',0x9d7972);resident(group,18,11,'P9',0x889184);}
  if(shadows.length){
   const canvas=document.createElement('canvas');canvas.width=128;canvas.height=128;const c=canvas.getContext('2d'),gradient=c.createRadialGradient(64,64,12,64,64,63);gradient.addColorStop(0,'rgba(20,32,30,.4)');gradient.addColorStop(1,'rgba(20,32,30,0)');c.fillStyle=gradient;c.fillRect(0,0,128,128);const texture=new THREE.CanvasTexture(canvas),material=new THREE.MeshBasicMaterial({map:texture,transparent:true,depthWrite:false}),geometry=new THREE.PlaneGeometry(1,1),mesh=new THREE.InstancedMesh(geometry,material,shadows.length);shadows.forEach(([x,z,w,d],i)=>{dummy.position.set(x,.035,z);dummy.rotation.x=-Math.PI/2;dummy.scale.set(w,d,1);dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix);});dummy.rotation.set(0,0,0);mesh.computeBoundingSphere();group.add(mesh);resources.push(texture,material,geometry,mesh);
  }
  for(const [color,list] of batches){const mat=new THREE.MeshStandardMaterial({color,vertexColors:true,envMapIntensity:.18,roughness:color===palette[0]?.55:.85});resources.push(mat);const mesh=new THREE.InstancedMesh(cube,mat,list.length);list.forEach((p,i)=>{dummy.position.set(...p.slice(0,3));dummy.scale.set(...p.slice(3));dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix);});mesh.computeBoundingSphere();group.add(mesh);resources.push(mesh);}
  const canvas=document.createElement('canvas');canvas.width=1024;canvas.height=128;const c=canvas.getContext('2d');c.fillStyle=place.badge?.color||palette[1];c.fillRect(0,0,1024,128);c.fillStyle='#fff0cc';c.font='bold 46px sans-serif';c.textAlign='center';const label=mall?contentText(PLACE_TEXT,['mall_zones',index]):placeLabel(place,document.documentElement?.lang==='en'?'en':'vi');drawUiText(c,uiSlice(label,0,uiPlain(label).length),512,80,990);const tex=new THREE.CanvasTexture(canvas),mat=new THREE.MeshBasicMaterial({map:tex}),geo=new THREE.PlaneGeometry(9,1.125),sign=new THREE.Mesh(geo,mat);sign.position.set(13,3.1,-.35);group.add(sign);resources.push(tex,mat,geo);
  if(club){const notice=document.createElement('canvas');notice.width=768;notice.height=192;const ng=notice.getContext('2d');ng.fillStyle='#25474d';ng.fillRect(0,0,768,192);ng.fillStyle='#fff0cc';ng.font='bold 24px sans-serif';drawUiText(ng,contentText(PLACE_TEXT,'club.bulletin',document.documentElement?.lang==='en'?'en':'vi'),24,38);ng.font='20px sans-serif';const raw=place.notice?Array.from(place.notice).slice(0,140).reduce((a,b)=>a+b):place.notice;const text=userText(checkBoardText(raw, {freeSay: true}))||contentText(PLACE_TEXT,'club.welcome');const plain=uiPlain(text);let a=0;for(let i=0;i<3&&a<plain.length;i++){let b=Math.min(a+52,plain.length);if(b<plain.length&&plain.charCodeAt(b)>=0xdc00&&plain.charCodeAt(b)<=0xdfff)b--;drawUiText(ng,uiSlice(text,a,b),24,78+i*32,720);a=b;}const nt=new THREE.CanvasTexture(notice),nm=new THREE.MeshBasicMaterial({map:nt}),ngm=new THREE.PlaneGeometry(6,1.5),board=new THREE.Mesh(ngm,nm);board.position.set(6,2.25,-.18);group.add(board);resources.push(nt,nm,ngm);}
  return group;
 }
 function select(index){cell=index;people.position.y=place.kind==='mall'&&[2,3,4].includes(cell)?4.6:0;for(let i=0;i<cells.length;i++)if(cells[i])cells[i].visible=i===cell;if(!cells[cell])build(cell);}
 select(0);
 let lastSnapshot={};
 const residents=roomResidents(people,tier,60,{onChange:()=>{if(!disposed)update(lastSnapshot);}});
 function update(snapshot){lastSnapshot=snapshot;select(snapshot.cell||0);let n=0;const present=(snapshot.people??[]).filter(p=>(p.cell||0)===cell);
 for(const p of residents.sync(present)){if((p.cell||0)!==cell||n>=180)continue;for(const [y,w,h,d] of [[.4,.3,.8,.3],[1.1,.5,.65,.35],[1.65,.36,.4,.36]]){dummy.position.set(p.x,p.seated?(y===.4?.45:y-.38):y,p.z+(p.seated&&y===.4?.25:0));dummy.scale.set(w,p.seated&&y===.4?.28:h,p.seated&&y===.4?.8:d);dummy.updateMatrix();actors.setMatrixAt(n++,dummy.matrix);}}actors.count=n;actors.instanceMatrix.needsUpdate=true;actors.computeBoundingSphere();}
 const npcClock=new THREE.Timer();let npcClockStarted=false;
 function render(renderer){if(!npcClockStarted){npcClock.reset();npcClockStarted=true;}npcClock.update();const delta=Math.min(.05,npcClock.getDelta());residents.frame();for(const mixer of npcMixers)mixer.update(delta);const previousTone=renderer.toneMapping,previousExposure=renderer.toneMappingExposure;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=.92;const size=renderer.getSize(new THREE.Vector2());camera.aspect=size.x/size.y;const k=Math.max(1,.9/camera.aspect);const floor=people.position.y;camera.position.set(28*k,26*k+floor,32*k);camera.lookAt(11,floor,7);camera.updateProjectionMatrix();renderer.setRenderTarget(null);try{renderer.render(scene,camera);}finally{renderer.toneMapping=previousTone;renderer.toneMappingExposure=previousExposure;}}
 return {scene,camera,update,render,budget:ROOM_BUDGETS[tier]||ROOM_BUDGETS[1],dispose(){
  if(disposed)return;disposed=true;residents.dispose();
  for(const mixer of npcMixers){mixer.stopAllAction();mixer.uncacheRoot(mixer.getRoot());}
  npcMixers.length=0;
  const skeletons=new Set();scene.traverse(o=>{if(o.skeleton)skeletons.add(o.skeleton);});
  for(const skeleton of skeletons)skeleton.dispose();
  for(const r of resources)r.dispose();
  const fallbackResources=new Set();
  for(const rig of npcFallbacks){rig.group.traverse(o=>{if(o.geometry)fallbackResources.add(o.geometry);for(const m of Array.isArray(o.material)?o.material:o.material?[o.material]:[]){fallbackResources.add(m);for(const v of Object.values(m))if(v?.isTexture)fallbackResources.add(v);}});}
  for(const r of fallbackResources)r.dispose();
  for(const source of npcSources.values())source.then(gltf=>{if(gltf.scene.userData.releaseCastTemplate){gltf.scene.userData.releaseCastTemplate();return;}const geometries=new Set(),materials=new Set(),textures=new Set();gltf.scene.traverse(o=>{if(o.geometry)geometries.add(o.geometry);for(const m of Array.isArray(o.material)?o.material:o.material?[o.material]:[]){materials.add(m);for(const v of Object.values(m))if(v?.isTexture)textures.add(v);}});for(const x of textures)x.dispose();for(const x of materials)x.dispose();for(const x of geometries)x.dispose();}).catch(()=>{});
  npcFallbacks.length=0;npcSources.clear();scene.clear();}};
}
