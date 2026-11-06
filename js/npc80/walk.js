/** Render a pooled existing humanoid; no movement decisions or allocation here. */
export function walkNpc(slot,state,world,dt,time){
 const group=slot.rig.group;
 group.position.set(state.x,world.footSurfaceY(state.x,state.z,world.groundHeight(state.x,state.z)),state.z);
 group.rotation.y=state.face;
 slot.rig.mesh.visible=true;
 slot.rig.animate(dt,state.moving?.65:0,time);
 slot.sprite.position.set(state.x,group.position.y+2.2,state.z);
 if(slot.board)slot.board.position.set(state.x,group.position.y+2,state.z);
}
export function disposeSlot(slot,scene){
 slot.rig.group.visible=false;slot.sprite.visible=false;if(slot.board)slot.board.visible=false;slot.npc80Record=null;
 scene.remove(slot.rig.group);scene.remove(slot.sprite);if(slot.board)scene.remove(slot.board);
 slot.rig.mesh.geometry.dispose();slot.rig.mesh.skeleton?.dispose();slot.rig.blob?.geometry.dispose();slot.rig.blob?.material.dispose();
 for(const s of [slot.sprite,slot.board]){s?.material?.map?.dispose();s?.material?.dispose();}
}
