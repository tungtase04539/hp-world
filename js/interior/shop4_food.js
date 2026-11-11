// Detached D3 food shops; the consumer owns the scene, actors and lighting.
import * as THREE from 'three';
import {createKit,rectMatrix,checkTier,measure} from './special/kit.js';
import {ROOM_BUDGETS} from '../shared/interior.js';
import {KIT_DATA,SHOP_KIT_SEAT_GROUPS,SHOP_KIT_FURNITURE,getShopKitLayout} from '../shared/shop4_food_data.js';

const DEG=Math.PI/180;
const translate=(x,y,z)=>new THREE.Matrix4().makeTranslation(x,y,z);
const CHAIRS={low4:'ghe_dau_thap',round4:'ghe_nhua_tua_do',cafe2:'ghe_go_tua_sang',tea4:'ghe_dau_thap'};
function seatGroup(kit,rect){
  const group=rect.o.group,definition=SHOP_KIT_SEAT_GROUPS[group],pose=rectMatrix(rect);
  const tablePose=pose.clone().multiply(translate(rect.w/2-.5,0,rect.d/2-.5));
  const emit=(parts,parent)=>{for(const part of parts)if(part.m!=='decal')kit.add(part,parent);};
  if(group==='tea4'){
    // The G7 home recipe is a single plank, not a full-size catalogue table.
    kit.add({t:'b',p:[.5,.32,.5],s:[1,.05,.35],m:'wood',c:'wd.mid'},tablePose);
  }else{
    const parts=KIT_DATA.props.parts[group==='round4'?'ban_nhua_vuong':'ban_thap_quan'];
    if(group==='round4'){
      const [top,...supports]=parts;
      kit.add({...top,t:'c',s:[.45,.45,top.s[1]]},tablePose);emit(supports,tablePose);
    }else if(group==='cafe2'){
      // The group note specifies a 0.6 m low wood top; retain low-table supports.
      const scale=.6/parts[0].s[0];
      emit(parts.map(part=>({...part,p:[.5+(part.p[0]-.5)*scale,part.p[1],part.p[2]],s:[part.s[0]*scale,...part.s.slice(1)],m:'wood',c:'wd.mid'})),tablePose);
    }else emit(parts,tablePose);
  }
  const chair=SHOP_KIT_FURNITURE[CHAIRS[group]],flag=chair.flags.seat[0],ys=group==='cafe2'?.32/.46:1;
  for(const [dx,dz,yaw] of definition.seats){
    // Align the furniture's seat flag, including its forward offset, to D3.
    const parent=pose.clone().multiply(translate(rect.w/2+dx,0,rect.d/2+dz))
      .multiply(new THREE.Matrix4().makeRotationY((yaw-flag.yaw)*DEG))
      .multiply(new THREE.Matrix4().makeScale(1,ys,1)).multiply(translate(-flag.x,0,-flag.z));
    emit(KIT_DATA.props.parts[chair.id],parent);
  }
}

export function createShopKit({shopType,level,tier=1,materialPort,cellId}={}){
  const layout=getShopKitLayout(shopType,level);checkTier(tier);
  const root=new THREE.Group();root.name='shop4-food:'+shopType;
  let kit,disposed=false;
  function dispose(){
    if(disposed)return;disposed=true;
    try{root.removeFromParent();}
    finally{try{kit?.dispose();}finally{root.clear();}}
  }
  try{
    // floor() owns its geometry/material but returns an unowned Mesh. Track
    // that Mesh before a borrowed bind can throw, using the same port checks.
    const trackedPort=materialPort==null?materialPort:{version:materialPort.version,then:materialPort.then,
      bind:typeof materialPort.bind==='function'?(mesh,descriptor)=>{kit.own(mesh);return materialPort.bind(mesh,descriptor);}:materialPort.bind};
    kit=createKit(KIT_DATA,tier,{materialPort:trackedPort,cellId});
    const {W,D,H}=layout.room,wall=layout.finish.wall.flags.colour;
    const floor=kit.own(kit.floor(layout.room,layout.finish.floor.flags.colour,layout.finish.floor.recipe));
    floor.name='shop4-food-floor';root.add(floor);
    const apron=kit.own(kit.floor({W:2,D},'f.concrete','plain'));apron.position.x=-1;apron.name='shop4-food-apron';root.add(apron);
    kit.box([W/2,H/2,0],[W,H,.18],'matte',wall);
    // Full-width entrance on x=0: only the shutter housing sits under the ceiling.
    kit.box([0,H-.15,D/2],[.3,.3,D],'metal','m.steel');
    kit.box([W,.15,D/2],[.18,.3,D],'matte',wall);
    kit.box([W/2,.15,D],[W,.3,.18],'matte',wall);
    kit.box([-2,.075,D/2],[.12,.15,D],'matte','f.concrete');
    for(const rect of layout.rects){
      if(rect.prop==='decor'||rect.o.kind==='zone')continue;
      if(rect.o.group)seatGroup(kit,rect);
      else if(rect.key)kit.prop(rect);
    }
    kit.build(root);
    const counts=measure(root),budget=ROOM_BUDGETS[tier];
    if(counts.calls>budget.calls*.75||counts.triangles>budget.triangles*.75)throw Error('shop_kit_budget');
    return {version:1,shopType,designType:layout.designType,level,tier,root,layout,counts,dispose};
  }catch(error){try{dispose();}catch{}throw error;}
}
