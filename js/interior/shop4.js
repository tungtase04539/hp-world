import {roomResidents} from './cast_residents.js';
// G8 GREY-BOX placeholders per shop type. DESIGN D3 replaces these templates.
// Original neutral boxes, material batching and TIER budgets; no external art.
import * as THREE from 'three';
import {ROOM_BUDGETS} from '../shared/interior.js';
import {SHOP_TYPE_META} from '../shared/v2/shop_sim.js';
import {gameHourFloat} from '../shared/v2/clock.js';
import {createShop4View} from './shop4_view.js';
import {PLACE_TEXT} from './place_text.js';
import {contentText,userText,uiPlain,uiSlice,drawUiText} from '../shared/ui_text.js';
import {checkBoardText} from '../shared/board_text.js';
export const SHOP4_TEMPLATES=Object.freeze({
 noodles:{seats:6,shelves:1,display:2},rolls:{seats:4,shelves:1,display:3},bread:{seats:2,shelves:3,display:3},
 tea:{seats:8,shelves:1,display:1},coffee:{seats:6,shelves:2,display:2},groceries:{seats:0,shelves:6,display:4},
 repairs:{seats:1,shelves:3,display:2},photos:{seats:2,shelves:2,display:4},market:{seats:2,shelves:4,display:4},clothing:{seats:1,shelves:5,display:3},
});
export function createShop4Scene(place,tier=1){
 if(place.shopKit?.version===1)return createShop4View(place,tier);
 const template=SHOP4_TEMPLATES[SHOP_TYPE_META[place.shopType]?.template]??SHOP4_TEMPLATES.market;
 const budget=ROOM_BUDGETS[tier]??ROOM_BUDGETS[1],scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(43,1,.1,120);
 const hemisphere=new THREE.HemisphereLight('#e7e8e5','#6e777b',1.5),light=new THREE.DirectionalLight('#ffffff',2);
 scene.background=new THREE.Color('#263237');light.position.set(8,15,10);scene.add(hemisphere,light);
 const floorColor='#98a69e',wallColor='#bec4ba',moodMaterials=[];
 const colors=Object.fromEntries(Object.entries({skyDay:'#e7e8e5',skyNight:'#ffe3bd',groundDay:'#6e777b',groundNight:'#737b7d',sunDay:'#ffffff',sunNight:'#ffd9a8',furnitureNight:'#c6b797',actorNight:'#abc0c8',backgroundDay:'#263237',backgroundNight:'#151d24'}).map(([key,value])=>[key,new THREE.Color(value)]));
 const cube=new THREE.BoxGeometry(1,1,1),batches=new Map(),resources=[cube],dummy=new THREE.Object3D();let disposed=false;
 const box=(x,y,z,w,h,d,color)=>{if(!batches.has(color))batches.set(color,[]);batches.get(color).push([x,y,z,w,h,d]);};
 box(11.5,-.15,7.5,24,.3,16,floorColor);box(11.5,1.8,-.5,24,3.6,.2,wallColor);box(-.5,1.8,7.5,.2,3.6,16,wallColor);
 box(-.35,1.3,7,.2,2.6,2,'#566668');box(12,.55,2,15,1.1,1.5,'#82908e');box(12,1.15,2,15,.15,1.7,'#566668');
 for(let i=0;i<template.seats;i++){const x=5+(i%4)*4,z=6+Math.floor(i/4)*5;box(x,.4,z,1,.8,1,'#82908e');box(x,1,z-.4,1,.5,.15,'#82908e');if(i%2===0)box(x+1.5,.8,z,1.7,.15,1.4,'#566668');}
 for(let i=0;i<template.shelves;i++){const x=4+i*3;box(x,1.2,14,2.4,2.4,.6,'#82908e');for(const y of [.4,1.1,1.8])box(x,y,13.6,2.2,.12,.8,'#566668');}
 for(let i=0;i<template.display;i++)box(7+i*3,1.45,2,.9,.45,.7,'#d8dcda');
 box(12,3.2,7.5,.06,.8,.06,wallColor);
 let triangles=0,calls=0;
 for(const [color,list]of batches){const mat=new THREE.MeshStandardMaterial({color,roughness:1}),mesh=new THREE.InstancedMesh(cube,mat,list.length);list.forEach((b,i)=>{dummy.position.set(...b.slice(0,3));dummy.scale.set(...b.slice(3));dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix);});mesh.computeBoundingSphere();scene.add(mesh);resources.push(mat,mesh);calls++;triangles+=12*list.length;
  if(color===floorColor||color===wallColor){mesh.name=color===floorColor?'shop4-floor':'shop4-walls';moodMaterials.push([mat,mat.color.clone(),new THREE.Color(color===floorColor?'#59645d':'#5f6a6a'),1]);}
  else moodMaterials.push([mat,mat.color.clone(),colors.furnitureNight,.5]);
 }
 // A lowered shade and one unshadowed light give nearby tables a warm pool.
 const shadeGeo = new THREE.CylinderGeometry(.32,.5,1,16,1,false);
 const lampMat=new THREE.MeshStandardMaterial({color:'#8a6a3c',emissive:'#ffd9a8',emissiveIntensity:.15,roughness:.8}),lamp=new THREE.InstancedMesh(shadeGeo,lampMat,1);
 lamp.name='shop4-lamp';dummy.position.set(12,2.6,7.5);dummy.scale.set(1.8,.4,1.2);dummy.updateMatrix();lamp.setMatrixAt(0,dummy.matrix);lamp.computeBoundingSphere();scene.add(lamp);resources.push(shadeGeo,lampMat,lamp);calls++;triangles+=shadeGeo.index.count/3;
 const lampLight=new THREE.PointLight(colors.sunNight,0,10,2);lampLight.name='shop4-lamp-light';lampLight.position.set(12,2.32,7.5);scene.add(lampLight);
 const roomText=()=>{
  const lang=globalThis.document?.documentElement?.lang==='en'?'en':'vi';
  if(place.sign!=null)return userText(checkBoardText(place.sign, {freeSay: true}))||contentText(PLACE_TEXT,'shop_default',lang);
  // Preserve a registered catalogue node by reference; older callers supply raw JSON.
  if(place.name){try{return contentText(place.name,lang,lang);}catch{}}
  const raw=place.name?.[lang]??place.label;
  return userText(checkBoardText(raw, {freeSay: true}))||contentText(PLACE_TEXT,'shop_default',lang);
 };
 const canvas=document.createElement('canvas');canvas.width=1024;canvas.height=128;const ink=canvas.getContext('2d');
 const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;
 const signMat=new THREE.MeshBasicMaterial({map:texture}),signGeo=new THREE.PlaneGeometry(12,1.5),sign=new THREE.Mesh(signGeo,signMat);
 sign.name='shop4-sign';sign.position.set(12,2.5,-.35);scene.add(sign);resources.push(texture,signMat,signGeo);calls++;triangles+=2;
 const paintLabel=()=>{const text=roomText();ink.fillStyle='#214746';ink.fillRect(0,0,1024,128);ink.fillStyle='#fff0cc';ink.font='bold 80px "Be Vietnam Pro",system-ui,sans-serif';ink.textAlign='center';ink.textBaseline='middle';drawUiText(ink,uiSlice(text,0,uiPlain(text).length),512,64,990);sign.userData.text=uiPlain(text);texture.needsUpdate=true;};
 paintLabel();
 const actorMat=new THREE.MeshStandardMaterial({color:'#596b70',roughness:1}),actors=new THREE.InstancedMesh(cube,actorMat,48);actors.count=0;scene.add(actors);resources.push(actorMat,actors);
 moodMaterials.push([actorMat,actorMat.color.clone(),colors.actorNight,.5]);
 if(calls+1>budget.calls||triangles+48*12>budget.triangles)throw Error('shop4_room_budget');
 const mood=()=>{
  const hour=place.gameHour?.()??gameHourFloat(Date.now()),night=1-THREE.MathUtils.smoothstep(hour,5.5,7)+THREE.MathUtils.smoothstep(hour,17.5,19);
  hemisphere.color.lerpColors(colors.skyDay,colors.skyNight,night);hemisphere.groundColor.lerpColors(colors.groundDay,colors.groundNight,night);hemisphere.intensity=1.5-.65*night;
  light.color.lerpColors(colors.sunDay,colors.sunNight,night);light.intensity=2-.7*night;scene.background.lerpColors(colors.backgroundDay,colors.backgroundNight,night);
  for(const [mat,day,dark,weight]of moodMaterials)mat.color.lerpColors(day,dark,night*weight);
  lampMat.emissiveIntensity=.15+.2*night;lampLight.intensity=28*night;
 };
 mood();
 let lastSnapshot={};
 const residents=roomResidents(actors,tier,16,{onChange:()=>update(lastSnapshot)});
 const update=snapshot=>{if(disposed)return;lastSnapshot=snapshot;if(snapshot.place){place=snapshot.place;if(uiPlain(roomText())!==sign.userData.text)paintLabel();}let n=0;for(const p of residents.sync(snapshot.people??[])){if(n>=48)break;for(const [y,w,h,d]of [[.4,.3,.8,.3],[1.1,.5,.6,.35],[1.65,.35,.4,.35]]){dummy.position.set(p.x,y,p.z);dummy.scale.set(w,h,d);dummy.updateMatrix();actors.setMatrixAt(n++,dummy.matrix);}}actors.count=n;actors.instanceMatrix.needsUpdate=true;actors.computeBoundingSphere();};
 const render=renderer=>{if(disposed)return;residents.frame();mood();const size=renderer.getSize(new THREE.Vector2());camera.aspect=size.x/size.y;sign.scale.setScalar(camera.aspect<.8?1.4:1);const k=Math.max(1,.9/camera.aspect);const wide=camera.aspect>2,kk=wide?k*.8:k;camera.position.set(28*kk,26*kk,32*kk);camera.lookAt(wide?14:11.5,0,wide?5:7.5);camera.updateProjectionMatrix();renderer.setRenderTarget(null);renderer.render(scene,camera);};
 return {scene,camera,update,render,budget,counts:{calls:calls+1,triangles:triangles+48*12},dispose(){if(disposed)return;disposed=true;residents.dispose();for(const resource of resources)resource.dispose();scene.clear();}};
}
