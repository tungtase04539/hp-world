import * as THREE from 'three';
import {on} from '../gamehooks.js';
import {BENCHES,benchSeatWorld} from '../shared/benches.js';
import {teaSeat} from './bench.js';
// Original cups and ice; Linh's invitation has no wallet or inventory command.
export function serveTourTea(ctx){
 if(ctx.tourTea)return;
 const group=new THREE.Group(),resources=[];
 const glass=new THREE.MeshStandardMaterial({color:0xc0dfdb,transparent:true,opacity:.65,roughness:.25}),tea=new THREE.MeshStandardMaterial({color:0x986f35,roughness:.5}),ice=new THREE.MeshStandardMaterial({color:0xe4f7f2,roughness:.2});resources.push(glass,tea,ice);
 const cylinder=new THREE.CylinderGeometry(.055,.045,.13,12),liquid=new THREE.CylinderGeometry(.047,.04,.095,12),cube=new THREE.BoxGeometry(.035,.025,.035);resources.push(cylinder,liquid,cube);
 for(const x of [17.35,17.85]){const y=ctx.surfaceY(x,68.57)+.665,cup=new THREE.Mesh(cylinder,glass),drink=new THREE.Mesh(liquid,tea);cup.position.set(x,y,68.57);drink.position.set(x,y-.01,68.57);group.add(cup,drink);for(const dx of [-.02,.02]){const piece=new THREE.Mesh(cube,ice);piece.position.set(x+dx,y+.045,68.57);group.add(piece);}}
 const table=BENCHES.findIndex(b=>b.id==='opera-tea');
 let seated=false;
 const clear=()=>{if(seated){ctx.npc4?.seatNamed('linh_sang',null);seated=false;}};
 const stop=on('frame',()=>{
   if(ctx.tourQuest!=='story.6.3'||!ctx.pState.sit){clear();return;}
   if(seated)return;
   const k=[0,1,2,3].sort((a,b)=>{const p=benchSeatWorld(table,a),q=benchSeatWorld(table,b);return Math.hypot(q.x-ctx.pState.pos.x,q.z-ctx.pState.pos.z)-Math.hypot(p.x-ctx.pState.pos.x,p.z-ctx.pState.pos.z);})[0];
   const p=benchSeatWorld(table,k);seated=!!ctx.npc4?.seatNamed('linh_sang',teaSeat(table,k,ctx.surfaceY(p.x,p.z)));
 });
 ctx.scene.add(group);ctx.tourTea={dispose(){stop();clear();ctx.scene.remove(group);for(const resource of resources)resource.dispose();delete ctx.tourTea;}};
}
