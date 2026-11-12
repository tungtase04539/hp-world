import {STREET_KIT,STREET_RULES} from './street_data.js';
import {rng,sideId,weighted} from './seed.js';
export const KIT=Object.fromEntries(STREET_KIT.items.map(i=>[i.id,i]));
export const CLASSES=Object.fromEntries(Object.entries(STREET_RULES.classes).map(([k,v])=>[v.game_code,{...v,id:k}]));
export const toWorld=(p,v)=>[p.x+Math.cos(p.yaw)*v[0]+Math.sin(p.yaw)*v[2],p.y+v[1],p.z-Math.sin(p.yaw)*v[0]+Math.cos(p.yaw)*v[2]];
export function contacts(item){
 const ins=KIT[item].parts.filter(p=>p.c==='s.insulator'),h=Math.max(...ins.map(p=>p.p[1]));
 let pts=ins.filter(p=>p.p[1]>h-.1).map(p=>item==='pole_twin_trafo'?[p.p[0],p.p[1]+p.s[2]/2,p.p[2]]:[-p.p[2],p.p[1]+p.s[2]/2,p.p[0]]);
 if(pts.length===2)pts=[pts[0],pts[0].map((v,i)=>(v+pts[1][i])/2),pts[1]];return pts.slice(0,3);
}
export function addItem(state,parent,item,suffix,kind='attachment'){
 const rec={id:parent.id+'/'+suffix,kind,item,x:parent.x,y:parent.y,z:parent.z,yaw:parent.yaw,lod:0,side:parent.side,seq:state.seq++};
 state.items.push(rec);return rec;
}
export const poles={id:1,name:'poles',run(state){
 const input=state.input;
 const list=[...(input.poleI||[]),...(input.poleLampI||[]),...(input.trafoI||[])];
 list.sort((a,b)=>{const A=typeof a.S==='number'?input.sides[a.S]:a.S,B=typeof b.S==='number'?input.sides[b.S]:b.S;return A.ri-B.ri||A.si-B.si||A.side-B.side||a.x-b.x||a.z-b.z;});
 const slots=new Map();
 for(const original of list){
  const S=typeof original.S==='number'?input.sides[original.S]:original.S,C=CLASSES[S.c];if(!C)continue;
  const sid=sideId(S),slot=slots.get(sid)||0;slots.set(sid,slot+1);const r=rng(sid,slot,1);
  let item=weighted(r,C.poles.types,'pole_twin_trafo'),downgrade=false;
  if(original.kind===2){
   const shafts=[-1.1,1.1].map(v=>[original.x+S.ux*v,original.z+S.uz*v]);
   const valid=shafts.every(([x,z])=>input.clearDisc(x,z,.3)&&!input.inBuilding(x,z)&&!input.obstHit(x,z,.3,original));
   item=valid?'pole_twin_trafo':'pole_round_10';downgrade=!valid;
   if(valid)state.colliders.push(...shafts.map(([x,z])=>({x,z,r:.22})));
   if(downgrade)state.stats.twinDowngrades++;
  }
  const rec={id:`${sid}/${slot}/1`,kind:'pole',item,x:original.x,y:original.y||0,z:original.z,yaw:original.heading+Math.PI/2,lod:0,side:sid,seq:state.seq++};
  state.items.push(rec);const anchor={...rec,S,C,original,slot,downgrade,top:Math.max(...contacts(item).map(p=>p[1])),contacts:contacts(item).map(p=>toWorld(rec,p))};
  state.anchors.push(anchor);state.byLegacy.set(original,anchor);
  const k=C.id+':'+item;state.stats.polesByTypeClass[k]=(state.stats.polesByTypeClass[k]||0)+1;
  if(original.kind===1)addItem(state,rec,weighted(r,C.poles.lamp),'lamp','lamp');
  if(['t','r'].includes(S.c)&&r()<1/3)addItem(state,rec,'telecom_box','splice');
 }
}};
