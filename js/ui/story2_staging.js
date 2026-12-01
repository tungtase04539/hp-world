import { story2Anchor } from '../shared/story2.js';

// Staging is a temporary lease on the public actors, never a new job location.
export function createStory2Staging(ctx) {
  const saved = new Map();
  const ids = new Set(['linh_sang','phuc_anh','thao_hoa','truc_so','sau_bien3']);
  function restore() {
    for (const [n, s] of saved) {
      for (const key of ['x','z','storyAnchor','storySceneHidden','active']) {
        if (Object.hasOwn(s.data,key)) n.data[key]=s.data[key];
        else delete n.data[key];
      }
      for (const key of ['rig','sprite','board']) {
        const object=key==='rig'?n.rig.group:n[key], state=s[key];
        if(object&&state){object.position.copy(state.position);object.scale.copy(state.scale);object.visible=state.visible;}
      }
      if(s.actor)Object.assign(s.actor.ref,s.actor.state);
    }
    saved.clear();
  }
  function apply(id) {
    restore();
    for(const n of ctx.npcs??[]) {
      if(!ids.has(n.data.id))continue;
      const s={data:{}};
      for(const key of ['x','z','storyAnchor','storySceneHidden','active'])if(Object.hasOwn(n.data,key))s.data[key]=n.data[key];
      for(const key of ['rig','sprite','board']){
        const object=key==='rig'?n.rig.group:n[key];
        if(object)s[key]={position:object.position.clone(),scale:object.scale.clone(),visible:object.visible};
      }
      const actor=ctx.npc4?.actors?.find(a=>a.namedRef===n);
      if(actor)s.actor={ref:actor,state:{x:actor.x,y:actor.y,z:actor.z,home:actor.home}};
      saved.set(n,s);
      const anchor=story2Anchor(id,n.data.id);
      n.data.storySceneHidden=!anchor;
      if(!anchor)continue;
      n.data.storyAnchor=anchor;Object.assign(n.data,{x:anchor.x,z:anchor.z});
      const y=ctx.surfaceY(anchor.x,anchor.z);
      n.rig.group.position.set(anchor.x,y,anchor.z);
      n.sprite.position.set(anchor.x,y+2.2,anchor.z);
      if(n.board)n.board.position.set(anchor.x,y+2,anchor.z);
    }
  }
  return {apply,restore};
}
