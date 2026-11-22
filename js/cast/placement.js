import {FISHING_SPOTS} from '../shared/fish_spots.js';
import {FISH_STALLS,STOOL,stallPoint} from '../lm/fish_stall_site.js';

const story={
  fisherman:'P9',captain:'P14',loc_ho:'P9',truc_so:'P9',tour_toan:'P9',man_ga:'P10',yen_tra:'P10',tour_nu:'P10',
  coba:'P11',thao_hoa:'P11',tour_thoa:'P11',sau_bien3:'P14',tour_bay:'P14',nghiem_buu:'P15',hien_lai:'P15',
};
const roles={'01':'P10','02':'P11','03':'P11','04':'P11','06':'P11','07':'P11','08':'P10','17':'P14','18':'P9','19':'P14','20':'P14','23':'P15','24':'P15','25':'P15','28':'P10','33':'P9'};
export function assignCityCast(actors,authored,world,radius,sites=FISH_STALLS,safePlacement) {
  const fish=actors.filter(a=>!a.authored&&!a.namedRef&&a.role.id==='07');
  const workers=actors.filter(a=>!a.authored&&!a.namedRef&&a.role.id==='17');
  const dock=actors.filter(a=>!a.authored&&!a.namedRef&&a.role.id==='19');
  function put(a,p,yaw,seat){
    Object.assign(a.home,{x:p.x,z:p.z});a.x=p.x;a.z=p.z;a.y=world.footSurfaceY(p.x,p.z,world.groundHeight(p.x,p.z));
    a.yaw=yaw;a.mobile=false;a.route=null;a.sit=!!seat;
    if(seat){a.seatAt=a.home;a.seatTop=seat;}
  }
  // Move existing jobs onto the three reserved stools and the landward end of the pier.
  sites.filter(s=>Math.hypot(s.x,s.z)<radius).slice(0,fish.length).forEach((s,i)=>{
    const seller=fish[i];
    put(seller,stallPoint(s,STOOL.x,STOOL.z),s.yaw,STOOL.top);
    seller.castSite='fish-stall';
  });
  if(dock[0]&&radius>1010){put(dock[0],{x:-24,z:-1007},-.6);dock[0].castSite='pier';}
  if(workers[0]&&radius>1010){put(workers[0],{x:-21.6,z:-1007.2},-.95);workers[0].castSite='quay';}
  // Use existing dry street positions, including square bystanders on tiers with
  // fewer walking routes. Each square receives at most one neighbourhood child.
  const neighbours=actors.filter(a=>{
    if(!a.authored||a.sit)return false;
    const p=authored[Number(a.id.slice(7))];
    return p&&!p.vendor&&!p.sp&&!p.mk;
  });
  function nearest(rows,x,z){
    let best=null,distance=Infinity;
    for(const actor of rows){
      const d=Math.hypot(actor.x-x,actor.z-z);
      if(d<distance){best=actor;distance=d;}
    }
    return best;
  }
  const children=[];
  for(const [x,z] of [[-234,166],[-9,82]]){
    const a=nearest(neighbours.filter(a=>!children.includes(a)),x,z);
    if(!a)continue;
    if(Math.hypot(a.x-x,a.z-z)>35){
      // Some squares have no bystander within 35 m. Reserve a dry place for
      // the same slot on the public square using the crowd's collision rules.
      let point=null;
      for(const [dx,dz] of [[8,12],[-8,10],[12,-9],[-11,-13],[17,7],[-18,4]]){
        point=safePlacement?.(x+dx,z+dz);if(point)break;
      }
      if(!point)continue;
      put(a,point,a.yaw);a.authoredKind='stand';
    }
    children.push(a);a.castSite='square';
  }
  const bank=FISHING_SPOTS.find(p=>p.id==='tam_bac_ke_1');
  const angler=nearest(neighbours.filter(a=>!a.mobile&&!children.includes(a)),bank.x,bank.z);
  if(angler&&Math.hypot(bank.x,bank.z)<radius){
    const offset=1.7;put(angler,{x:bank.x+Math.cos(bank.yaw)*offset,z:bank.z-Math.sin(bank.yaw)*offset},bank.yaw);
    angler.castSite='riverbank';
  }
  function baseFor(actor,child){
    if(actor.namedRef)return story[actor.id];
    if(actor.castSite==='riverbank')return 'P9';
    if(child>=0)return ['P12','P13'][child];
    const slot=actor.authored&&authored[Number(actor.id.slice(7))];
    if(!slot)return roles[actor.role.id];
    if(slot.vendor)return 'P11';
    if(slot.sp)return 'P10';
    if(slot.sit)return actor.timeSeed%2?'P9':'P10';
    return null;
  }
  for(const actor of actors){
    const child=children.indexOf(actor),base=baseFor(actor,child);
    if(!base)continue;
    const role={...actor.role,base};
    if(actor.castSite==='fish-stall'||(role.id==='17'&&role.prop==='helmet'))role.prop=null;
    if(actor.castSite==='riverbank'){role.prop='rod';role.loop='rest';}
    if(child>=0){role.prop=null;role.loop=actor.mobile?'commute':'rest';}
    actor.role=role;
    actor.cast=true;
    actor.preset={...actor.preset,base,look:0,face:0,hair:0};
    actor.appearance=base+':'+(actor.identity??actor.id);
  }
}
