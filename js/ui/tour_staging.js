import {tourSceneAnchor} from '../shared/tour_anchors.js';
import {on} from '../gamehooks.js';

// Content actors have independent scene leases; closing the panel restores them.
export function createTourStaging(ctx) {
 const saved=new Map();
 on('frame',()=>{if(ctx.tourQuest!=='story.1.1')return;const n=ctx.npcs?.find(n=>n.data.id==='tour_toan');if(!n||Math.hypot(n.data.x-ctx.pState.pos.x,n.data.z-ctx.pState.pos.z)>60)return;const a=ctx.npc4?.actors?.find(a=>a.namedRef===n);if(a)a.state='GREET';if(n.rig?.armR){n.rig.armR.rotation.z=-1.5;n.rig.armR.rotation.x=-.4+Math.sin(performance.now()/250)*.15;}});
 function restore(){for(const [n,s] of saved){Object.assign(n.data,s.data);for(const [key,state] of Object.entries(s.objects)){const o=key==='rig'?n.rig.group:n[key];o.position.copy(state.position);o.visible=state.visible;}if(s.actor)Object.assign(s.actor.ref,s.actor.state);}saved.clear();}
 function apply(id){restore();for(const n of ctx.npcs??[]){if(!n.data.id.startsWith('tour_')&&n.data.id!=='linh_sang')continue;const s={data:{x:n.data.x,z:n.data.z,storyAnchor:n.data.storyAnchor,storySceneHidden:n.data.storySceneHidden,active:n.data.active},objects:{}};for(const key of ['rig','sprite','board']){const o=key==='rig'?n.rig.group:n[key];if(o)s.objects[key]={position:o.position.clone(),visible:o.visible};}const actor=ctx.npc4?.actors?.find(a=>a.namedRef===n);if(actor)s.actor={ref:actor,state:{x:actor.x,y:actor.y,z:actor.z,home:actor.home}};saved.set(n,s);const anchor=tourSceneAnchor(ctx.quest3Content.npcs.npcs,n.data.id,id);n.data.storySceneHidden=!anchor;if(!anchor)continue;Object.assign(n.data,anchor,{active:true,storyAnchor:anchor});const y=ctx.surfaceY(anchor.x,anchor.z);n.rig.group.position.set(anchor.x,y,anchor.z);n.sprite.position.set(anchor.x,y+2.2,anchor.z);if(n.board)n.board.position.set(anchor.x,y+2,anchor.z);}}
 return {apply,restore};
}
