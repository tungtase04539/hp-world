// G8 GREY-BOX placeholders per shop type. DESIGN D3 replaces these templates.
// Original neutral boxes, material batching and TIER budgets; no external art.
import * as THREE from 'three';
import {ROOM_BUDGETS} from '../shared/interior.js';
import {SHOP_TYPE_META} from '../shared/v2/shop_sim.js';
export const SHOP4_TEMPLATES=Object.freeze({
 noodles:{seats:6,shelves:1,display:2},rolls:{seats:4,shelves:1,display:3},bread:{seats:2,shelves:3,display:3},
 tea:{seats:8,shelves:1,display:1},coffee:{seats:6,shelves:2,display:2},groceries:{seats:0,shelves:6,display:4},
 repairs:{seats:1,shelves:3,display:2},photos:{seats:2,shelves:2,display:4},market:{seats:2,shelves:4,display:4},clothing:{seats:1,shelves:5,display:3},
});
export function createShop4Scene(place,tier=1){
 const template=SHOP4_TEMPLATES[SHOP_TYPE_META[place.shopType]?.template]??SHOP4_TEMPLATES.market;
 const budget=ROOM_BUDGETS[tier]??ROOM_BUDGETS[1],scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(43,1,.1,120);
 scene.background=new THREE.Color('#263237');scene.add(new THREE.HemisphereLight('#e7e8e5','#6e777b',1.5));
 const light=new THREE.DirectionalLight('#ffffff',2);light.position.set(8,15,10);scene.add(light);
 const cube=new THREE.BoxGeometry(1,1,1),batches=new Map(),resources=[cube],dummy=new THREE.Object3D();let disposed=false;
 const box=(x,y,z,w,h,d,color)=>{if(!batches.has(color))batches.set(color,[]);batches.get(color).push([x,y,z,w,h,d]);};
 box(11.5,-.15,7.5,24,.3,16,'#b8bfbd');box(11.5,1.8,-.5,24,3.6,.2,'#d8dcda');box(-.5,1.8,7.5,.2,3.6,16,'#d8dcda');
 box(-.35,1.3,7,.2,2.6,2,'#566668');box(12,.55,2,15,1.1,1.5,'#82908e');box(12,1.15,2,15,.15,1.7,'#566668');
 for(let i=0;i<template.seats;i++){const x=5+(i%4)*4,z=6+Math.floor(i/4)*5;box(x,.4,z,1,.8,1,'#82908e');box(x,1,z-.4,1,.5,.15,'#82908e');if(i%2===0)box(x+1.5,.8,z,1.7,.15,1.4,'#566668');}
 for(let i=0;i<template.shelves;i++){const x=4+i*3;box(x,1.2,14,2.4,2.4,.6,'#82908e');for(const y of [.4,1.1,1.8])box(x,y,13.6,2.2,.12,.8,'#566668');}
 for(let i=0;i<template.display;i++)box(7+i*3,1.45,2,.9,.45,.7,'#d8dcda');
 let triangles=0,calls=0;
 for(const [color,list]of batches){const mat=new THREE.MeshStandardMaterial({color,roughness:1}),mesh=new THREE.InstancedMesh(cube,mat,list.length);list.forEach((b,i)=>{dummy.position.set(...b.slice(0,3));dummy.scale.set(...b.slice(3));dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix);});mesh.computeBoundingSphere();scene.add(mesh);resources.push(mat,mesh);calls++;triangles+=12*list.length;}
 const actorMat=new THREE.MeshStandardMaterial({color:'#596b70',roughness:1}),actors=new THREE.InstancedMesh(cube,actorMat,48);actors.count=0;scene.add(actors);resources.push(actorMat,actors);
 if(calls+1>budget.calls||triangles+48*12>budget.triangles)throw Error('shop4_room_budget');
 const update=snapshot=>{if(disposed)return;let n=0;for(const p of snapshot.people??[]){if(n>=48)break;for(const [y,w,h,d]of [[.4,.3,.8,.3],[1.1,.5,.6,.35],[1.65,.35,.4,.35]]){dummy.position.set(p.x,y,p.z);dummy.scale.set(w,h,d);dummy.updateMatrix();actors.setMatrixAt(n++,dummy.matrix);}}actors.count=n;actors.instanceMatrix.needsUpdate=true;actors.computeBoundingSphere();};
 const render=renderer=>{if(disposed)return;const size=renderer.getSize(new THREE.Vector2());camera.aspect=size.x/size.y;const k=Math.max(1,.9/camera.aspect);const wide=camera.aspect>2,kk=wide?k*.8:k;camera.position.set(28*kk,26*kk,32*kk);camera.lookAt(wide?14:11.5,0,wide?5:7.5);camera.updateProjectionMatrix();renderer.setRenderTarget(null);renderer.render(scene,camera);};
 return {scene,camera,update,render,budget,counts:{calls:calls+1,triangles:triangles+48*12},dispose(){if(disposed)return;disposed=true;for(const resource of resources)resource.dispose();scene.clear();}};
}
