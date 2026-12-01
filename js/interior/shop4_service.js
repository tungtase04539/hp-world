// Detached D3 service fixtures; the consumer owns routing and presentation.
import * as THREE from 'three';
import {createKit,rectMatrix,checkTier,measure} from './special/kit.js';
import {KIT_DATA,getShopKitLayout} from '../shared/shop4_service_data.js';
import {ROOM_BUDGETS} from '../shared/interior.js';

export function createShopKit({shopType,level,tier=1,materialPort,cellId}={}) {
  const layout=getShopKitLayout(shopType,level);
  checkTier(tier);
  const root=new THREE.Group();root.name=`shop-kit:${shopType}:L${level}`;
  let kit,disposed=false;
  // floor() owns its geometry/material, but not its plain Mesh. Enrol that
  // object before binding too, so a failing first bind can release it.
  const trackedPort=materialPort==null?materialPort:{
    get version(){return materialPort.version;},
    get then(){return materialPort.then;},
    get bind(){
      const bind=materialPort.bind;
      return typeof bind==='function'
        ? (mesh,descriptor)=>{kit.own(mesh);return bind.call(materialPort,mesh,descriptor);}
        : bind;
    },
  };
  function dispose() {
    if(disposed)return;disposed=true;
    try{root.removeFromParent();}
    finally{try{kit?.dispose();}finally{root.clear();}}
  }
  try{
    kit=createKit(KIT_DATA,tier,{materialPort:trackedPort,cellId});
    const {W,D,H}=layout.room,wall=layout.finish.wall.flags.colour;
    // Shopfronts are entirely open on the left; wall slots stay in the DTO.
    kit.box([W/2,H/2,-.12],[W,H,.24],'matte',wall);
    kit.box([0,H-.15,D/2],[.3,.3,D],'metal','m.steel');
    kit.box([W+.12,.15,D/2],[.24,.3,D],'matte',wall);
    kit.box([W/2,.15,D+.12],[W,.3,.24],'matte',wall);
    kit.box([-1,-.08,D/2],[2,.16,D],'matte','f.concrete');
    kit.box([-2,.15,D/2],[.16,.3,D],'matte','f.concrete');
    root.add(kit.own(kit.floor(layout.room,layout.finish.floor.flags.colour,layout.finish.floor.recipe)));
    for(const rect of layout.rects){
      if(!rect.key||rect.prop==='decor')continue;
      const pose=rectMatrix(rect);
      for(const part of KIT_DATA.props.parts[rect.key]){
        // The shared kit's prop policy omits text/photo atlas faces.
        if(part.m==='decal')continue;
        kit.add(part,pose);
      }
    }
    kit.build(root);
    const counts=measure(root),budget=ROOM_BUDGETS[tier];
    if(counts.calls>budget.calls*.75||counts.triangles>budget.triangles*.75)throw Error('shop_service_budget');
    return {version:1,shopType,designType:layout.designType,level,tier,root,layout,counts,dispose};
  }catch(error){
    try{dispose();}catch{}
    throw error;
  }
}
