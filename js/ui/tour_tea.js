import * as THREE from 'three';
import {on} from '../gamehooks.js';
import {BENCHES,benchSeatWorld} from '../shared/benches.js';
// Original cups and ice; Linh's invitation has no wallet or inventory command.
export function serveTourTea(ctx){
 if(ctx.tourTea)return;
 const group=new THREE.Group(),resources=[];
 const glass=new THREE.MeshStandardMaterial({color:0xc0dfdb,transparent:true,opacity:.65,roughness:.25}),tea=new THREE.MeshStandardMaterial({color:0x986f35,roughness:.5}),ice=new THREE.MeshStandardMaterial({color:0xe4f7f2,roughness:.2});resources.push(glass,tea,ice);
 const cylinder=new THREE.CylinderGeometry(.055,.045,.13,12),liquid=new THREE.CylinderGeometry(.047,.04,.095,12),cube=new THREE.BoxGeometry(.035,.025,.035);resources.push(cylinder,liquid,cube);
 for(const x of [17.35,17.85]){const y=ctx.surfaceY(x,68.57)+.65,cup=new THREE.Mesh(cylinder,glass),drink=new THREE.Mesh(liquid,tea);cup.position.set(x,y,68.57);drink.position.set(x,y-.01,68.57);group.add(cup,drink);for(const dx of [-.02,.02]){const piece=new THREE.Mesh(cube,ice);piece.position.set(x+dx,y+.045,68.57);group.add(piece);}}
 const table=BENCHES.findIndex(b=>b.id==='opera-tea');
 const stop=on('frame',()=>{const n=ctx.npcs?.find(n=>n.data.id==='linh_sang');if(!n||ctx.tourQuest!=='story.6.3'||!ctx.pState.sit)return;const seat=[0,1,2,3].map(k=>benchSeatWorld(table,k)).sort((a,b)=>Math.hypot(b.x-ctx.pState.pos.x,b.z-ctx.pState.pos.z)-Math.hypot(a.x-ctx.pState.pos.x,a.z-ctx.pState.pos.z))[0];n.rig.sit(true);n.rig.group.position.set(seat.x,ctx.surfaceY(seat.x,seat.z)-.44,seat.z);n.rig.group.rotation.y=Math.atan2(17.6-seat.x,68.57-seat.z);});
 ctx.scene.add(group);ctx.tourTea={dispose(){stop();ctx.npcs?.find(n=>n.data.id==='linh_sang')?.rig.sit(false);ctx.scene.remove(group);for(const resource of resources)resource.dispose();delete ctx.tourTea;}};
}
