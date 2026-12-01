import * as THREE from 'three';
import {on} from './gamehooks.js';
import {clubCanvas} from './club_badge.js';

export function createClubDecorations(ctx){
 let loadout=[],current=null,key='',restore=[],flag=null,generation=0;
 function clear(){generation++;for(const undo of restore)undo();restore=[];if(flag){flag.removeFromParent();flag.geometry.dispose();flag.material.map?.dispose();flag.material.dispose();flag=null;}current=null;}
 async function update(){
  const vehicle=ctx.pState?.mounted,item=loadout.find(x=>x.slot==='vehicle'),next=JSON.stringify(item||null);
  if(vehicle===current&&key===next)return;clear();current=vehicle;key=next;const mine=generation;
  if(!vehicle?.mesh||!item)return;
  if(item.item_id==='paint')vehicle.mesh.traverse(mesh=>{if(!mesh.isMesh)return;const original=mesh.material;const mats=(Array.isArray(original)?original:[original]).map(m=>{const out=m.clone();out.color?.set(item.badge.color);return out;});mesh.material=Array.isArray(original)?mats:mats[0];restore.push(()=>{mats.forEach(m=>m.dispose());mesh.material=original;});});
  const canvas=await clubCanvas(item.badge);if(mine!==generation)return;
  const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;
  flag=new THREE.Mesh(new THREE.PlaneGeometry(item.item_id==='decal'?.25:.5,item.item_id==='decal'?.25:.4),new THREE.MeshBasicMaterial({map:texture,transparent:true,side:THREE.DoubleSide,depthWrite:false}));
  flag.name='club-vehicle-decoration';flag.position.set(.2,item.item_id==='decal'?.7:1.4,-.3);vehicle.mesh.add(flag);
 }
 const off=on('frame',()=>{update().catch(()=>{});});
 return {set(items){loadout=items||[];update().catch(()=>{});},dispose(){off();clear();}};
}
// D4 can call this on its own in-game capture canvas. No image-upload interface.
export async function frameClubPhoto(canvas,badge){
 const emblem=await clubCanvas(badge),g=canvas.getContext('2d'),size=Math.max(4,Math.round(Math.min(canvas.width,canvas.height)*.025));
 g.save();g.strokeStyle=badge.color;g.lineWidth=size*2;g.strokeRect(0,0,canvas.width,canvas.height);g.drawImage(emblem,canvas.width-size*6,canvas.height-size*6,size*5,size*5);g.restore();return canvas;
}
