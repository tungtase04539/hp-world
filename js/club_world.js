import * as THREE from 'three';
import { clubCanvas, badgeInk } from './club_badge.js';
import {PLACE_TEXT} from './interior/place_text.js';
import {contentText,userText,uiFormat,drawUiText} from './shared/ui_text.js';
import {checkBoardText} from './shared/board_text.js';
// Decoration only: no colliders or ownership of public space. Three leases max.
export function createClubWorld(ctx) {
 const root=new THREE.Group(),hqRoot=new THREE.Group(),flagRoot=new THREE.Group();root.name='club-frontages';root.add(hqRoot,flagRoot);ctx.scene.add(root);
 const plane=new THREE.PlaneGeometry(4,1.5),bench=new THREE.BoxGeometry(2,.12,.45),cup=new THREE.CylinderGeometry(.22,.08,.3,8),base=new THREE.BoxGeometry(.4,.1,.4),chairPart=new THREE.BoxGeometry(1,1,1);
 let signature='',flagSignature='',dead=false,version=0;
 const clear=target=>{for(const group of [...target.children]){group.traverse(o=>{if(o.material){o.material.map?.dispose();o.material.dispose();}if(o.isInstancedMesh)o.dispose();if(o.userData.clubDynamic)o.geometry?.dispose();});group.removeFromParent();}};
 async function apply(state){
  const live=(state.leasedClubs??state.clubs).filter(c=>c.headquarters&&Date.parse(c.lease_until)>state.serverAt).slice(0,3);
  const key=JSON.stringify([live.map(c=>[c.id,c.name,c.badge,c.level,c.headquarters,c.notice,c.furnished]),state.trophies]),flagKey=JSON.stringify(state.flags||[]);
  const hqChanged=signature!==key,flagsChanged=flagSignature!==flagKey;if(!hqChanged&&!flagsChanged)return;
  const mine=++version;if(hqChanged)clear(hqRoot);if(flagsChanged)clear(flagRoot);
  for(const club of hqChanged?live:[]){
   const f=state.headquarters.find(f=>f.id===club.headquarters);if(!f)continue;
   const emblem=await clubCanvas(club.badge);if(dead||mine!==version)return;
   const canvas=document.createElement('canvas');canvas.width=512;canvas.height=192;const g=canvas.getContext('2d');
   g.fillStyle=club.badge.color;g.fillRect(0,0,512,192);g.drawImage(emblem,8,32,128,128);g.fillStyle=badgeInk(club.badge.color);g.font='bold 28px sans-serif';const name=userText(checkBoardText(club.name, {freeSay: true}))||contentText(PLACE_TEXT,'club.label_default');drawUiText(g,name,145,72,355);g.font='20px sans-serif';const raw=club.notice?Array.from(club.notice).slice(0,140).reduce((a,b)=>a+b):club.notice;const notice=raw?(userText(checkBoardText(raw, {freeSay: true}))||contentText(PLACE_TEXT,'club.welcome')):contentText(PLACE_TEXT,'club.notice_default');drawUiText(g,notice,145,112,355);drawUiText(g,uiFormat(contentText(PLACE_TEXT,'club.level'),{level:Number(club.level)}),145,150);
   const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;
   const group=new THREE.Group();group.position.set(f.x,ctx.surfaceY(f.x,f.z)+3,f.z);group.rotation.y=f.yaw??0;
   group.add(new THREE.Mesh(plane,new THREE.MeshBasicMaterial({map:texture,side:THREE.DoubleSide,toneMapped:false})));
   const board=new THREE.Mesh(plane,new THREE.MeshBasicMaterial({map:texture.clone(),side:THREE.DoubleSide,toneMapped:false}));board.scale.set(.45,.6,1);board.position.set(0,-1.5,.6);group.add(board);
   for(let i=0;i<Math.min(3,Math.floor(club.level/3)+1);i++){const seat=new THREE.Mesh(bench,new THREE.MeshLambertMaterial({color:club.badge.color}));seat.position.set((i-1)*2.3,-2.5,1.8);group.add(seat);}
   if(club.furnished){const chair=new THREE.InstancedMesh(chairPart,new THREE.MeshLambertMaterial({color:club.badge.color}),3),matrix=new THREE.Matrix4();
    for(const [i,s]of [[1.2,.12,.45,-3,-2.5,1.8],[1.2,.42,.1,-3,-2.2,1.62],[.4,.5,.4,-3,-2.75,1.8]].entries()){matrix.makeScale(s[0],s[1],s[2]);matrix.setPosition(s[3],s[4],s[5]);chair.setMatrixAt(i,matrix);}chair.instanceMatrix.needsUpdate=true;group.add(chair);}
   if(state.trophies?.some(t=>t.club_id===club.id)){for(const [geometry,y]of [[cup,-1.95],[base,-2.15]]){const trophy=new THREE.Mesh(geometry,new THREE.MeshLambertMaterial({color:0xe2aa46}));trophy.position.set(1.2,y,1);trophy.name='club-season-trophy';group.add(trophy);}}
   hqRoot.add(group);
  }
  // Up to 120 ward flags share one 1024² atlas and two draw calls (cloth/poles).
  const flags=(state.flags||[]).slice(0,120);if(flagsChanged&&flags.length){
   const atlas=document.createElement('canvas');atlas.width=atlas.height=1024;const g=atlas.getContext('2d'),slots=new Map(),positions=[],uv=[],indices=[],poles=[],counts=new Map();
   for(const f of flags){const k=JSON.stringify(f.badge);if(!slots.has(k)){const slot=slots.size;if(slot>=64)continue;const emblem=await clubCanvas(f.badge);if(dead||mine!==version)return;slots.set(k,slot);g.drawImage(emblem,(slot%8)*128,Math.floor(slot/8)*128,128,128);}
    const slot=slots.get(k);if(slot===undefined)continue;const n=positions.length/3,offset=counts.get(f.point)||0;counts.set(f.point,offset+1);
    const x=f.x+(offset%8)*1.1,z=f.z+Math.floor(offset/8)*1.1,y=ctx.surfaceY(x,z),u=(slot%8)/8,v=1-Math.floor(slot/8)/8;
    positions.push(x,y+1.3,z,x+.7,y+1.3,z,x+.7,y+2,z,x,y+2,z);uv.push(u,v-.125,u+.125,v-.125,u+.125,v,u,v);indices.push(n,n+1,n+2,n,n+2,n+3);poles.push(x,y,z,x,y+2.05,z);
   }
   const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));geometry.setIndex(indices);
   const texture=new THREE.CanvasTexture(atlas);texture.colorSpace=THREE.SRGBColorSpace;const cloth=new THREE.Mesh(geometry,new THREE.MeshBasicMaterial({map:texture,side:THREE.DoubleSide,alphaTest:.05}));cloth.userData.clubDynamic=true;flagRoot.add(cloth);
   const lines=new THREE.BufferGeometry();lines.setAttribute('position',new THREE.Float32BufferAttribute(poles,3));const pole=new THREE.LineSegments(lines,new THREE.LineBasicMaterial({color:0xe2aa46}));pole.userData.clubDynamic=true;flagRoot.add(pole);
  }
  signature=key;flagSignature=flagKey;
 }
 return {apply,dispose(){dead=true;version++;clear(hqRoot);clear(flagRoot);plane.dispose();bench.dispose();cup.dispose();base.dispose();chairPart.dispose();root.removeFromParent();}};
}
