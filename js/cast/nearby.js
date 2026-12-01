// A stage owns one existing place. Outside the mesh band the host can keep a
// billboard without pinning the GLB. Release also covers async cell changes.
import {Group} from 'three';
export function nearbyCast(parent,base,tier,{pose='Idle',guard=false,standIn=null,seatTop=null,onChange=()=>{}}={}){
  const group=new Group();group.name='resident:'+base+(guard?':guard':'');parent.add(group);
  let actor=null,far=null,mode='',generation=0,disposed=false,retry=0,meshWeight=1;
  function clear(){
    generation++;actor?.dispose();far?.dispose();actor=far=null;
    if(standIn)standIn.visible=true;
  }
  function attach(value,farMode,request){
    if(disposed||request!==generation){value.dispose();return;}
    group.add(value.group);
    if(farMode)far=value;else{actor=value;value.play(pose);if(seatTop!==null){
      const hips=value.group.getObjectByName('Hips');if(hips){value.group.updateWorldMatrix(true,true);
        const local=value.group.worldToLocal(hips.getWorldPosition(hips.position.clone()));
        value.group.position.set(-local.x,seatTop+.085-local.y,-local.z);}
    }}
    if(!actor||!far)meshWeight=actor?1:0;
    if(actor)actor.weight.value=meshWeight;if(far)far.weight.value=1-meshWeight;
    if(standIn)standIn.visible=false;onChange();
  }
  function update(dt,distance=0,camera=null){
    if(disposed)return;
    const edge=tier===0?30:tier===1?45:55,max=tier===0?80:tier===1?110:140;
    const next=distance>max?'hidden':distance>edge+(mode==='mesh'?3:0)?'far':'mesh';
    if(next!==mode || retry && performance.now()>=retry){
      mode=next;retry=0;const request=++generation;
      if(next==='hidden'){clear();if(standIn)standIn.visible=false;}
      else if(next==='far'?!far:!actor){
        const farMode=next==='far';
        (farMode?import('./sprites.js').then(m=>m.castBillboard(base,tier,pose,guard)):import('./skin.js').then(m=>m.castInstance(base,tier,{guard}))).then(value=>attach(value,farMode,request))
          .catch(()=>{if(!disposed&&request===generation)retry=performance.now()+5000;});
      }
    }
    group.visible=next!=='hidden';actor?.update(dt);far?.update(camera);
    if(actor&&far){
      meshWeight=Math.max(0,Math.min(1,meshWeight+(mode==='mesh'?1:-1)*Math.max(0,dt)/.18));
      actor.weight.value=meshWeight;far.weight.value=1-meshWeight;
      if(meshWeight===0){actor.dispose();actor=null;}else if(meshWeight===1){far.dispose();far=null;}
    }
  }
  return {group,update,play(name,once=false){if(!once)pose=name;actor?.play(name,once);},get loaded(){return !!actor;},get tris(){return actor?.tris??(far?2:null);},
    dispose(){if(disposed)return;disposed=true;clear();group.removeFromParent();}};
}
