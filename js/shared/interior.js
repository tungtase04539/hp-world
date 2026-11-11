import {DISHES} from './quan.js';
import { rbData } from '../rbdata.js';
export const ROOM_CAPACITY=16;
export const ROOM_LEASE=15000;
export const SHOP_TYPES=['CƠM','PHỞ','BÚN','BÁNH ĐA CUA','CÀ PHÊ','TRÀ CHANH','TẠP HOÁ','THỜI TRANG','ĐIỆN THOẠI','NHÀ THUỐC'];
export const MALL_ZONES=['THỜI TRANG','SIÊU THỊ','KHU ẨM THỰC','KHU VUI CHƠI','SÂN KHẤU SỰ KIỆN','ĐIỆN THOẠI'];
export const ROOM_BUDGETS=[{calls:40,triangles:12000},{calls:55,triangles:20000},{calls:70,triangles:35000},{calls:90,triangles:50000}];
let places;
// Deterministic RB01 footprint IDs are shared by authority and client; no synthetic street coordinates.
export function interiorPlaces(){
 if(places)return places;
 const d=rbData(),list=[];
 for(let b=0;b<d.nB;b++){
  const start=d.vStart[b],end=d.vStart[b+1];let cx=0,cz=0,area=0;
  for(let v=start;v<end;v++){const j=v+1===end?start:v+1;cx+=d.x[v];cz+=d.z[v];area+=d.x[v]*d.z[j]-d.x[j]*d.z[v];}
  cx/=end-start;cz/=end-start;area=Math.abs(area/2);
  if(Math.hypot(cx,cz)>1300||area<30)continue;
  let edge;for(let v=start;v<end;v++){const j=v+1===end?start:v+1,dx=d.x[j]-d.x[v],dz=d.z[j]-d.z[v],len=Math.hypot(dx,dz);if(!edge||len>edge.len)edge={x:(d.x[j]+d.x[v])/2,z:(d.z[j]+d.z[v])/2,dx,dz,len};}
  if(!edge||edge.len<4)continue;
  let nx=edge.dz/edge.len,nz=-edge.dx/edge.len;if(nx*(edge.x-cx)+nz*(edge.z-cz)<0){nx=-nx;nz=-nz;}
  list.push({id:'rb-'+b,building:b,x:edge.x+nx*1.4,z:edge.z+nz*1.4,wallX:edge.x,wallZ:edge.z,yaw:Math.atan2(nx,nz),area,floors:d.floors[b],type:SHOP_TYPES[b%SHOP_TYPES.length],label:SHOP_TYPES[b%SHOP_TYPES.length],kind:'shop',variant:b%3});
 }
 list.sort((a,b)=>Math.hypot(a.x,a.z)-Math.hypot(b.x,b.z));
 // Temporary large central footprint. Not asserted to be an OSM-tagged shopping mall.
 const mall=list.filter(p=>p.area>=500&&p.floors>=2&&Math.hypot(p.x,p.z)>180).sort((a,b)=>Math.hypot(a.x,a.z)-Math.hypot(b.x,b.z))[0]||list.slice().sort((a,b)=>b.area-a.area)[0];
 places=list.filter((p,i)=>i<70||p===mall);if(mall)Object.assign(mall,{kind:'mall',label:'Trung tâm thương mại',type:'mall',temporary:true});
 const breakfast=places.find(p=>p.id==='rb-22712');if(breakfast)Object.assign(breakfast,{type:'BÁNH ĐA CUA',label:'BÁNH ĐA CUA',storyId:'tour_breakfast'});
 return places;
}
export const placeById=id=>interiorPlaces().find(p=>p.id===id);
// A rented Club frontage becomes a private, server-authorised interior. The
// coordinates come from the persisted frontage catalog; the room id is the
// club UUID so every client joins the same durable room namespace.
export function clubInteriorPlace(club,front){
 if(!club?.id||!front)return null;
 return {id:`club:${club.id}`,kind:'club',clubId:club.id,label:club.name||'Hội',name:club.name||'Hội',badge:club.badge,level:Math.max(1,Math.min(10,Number(club.level)||1)),notice:club.notice||'',furnished:!!club.furnished,headquarters:club.headquarters,x:front.x,z:front.z,wallX:front.wallX??front.x,wallZ:front.wallZ??front.z,yaw:front.yaw??0,area:front.area??100,variant:(Number(club.level)||1)%3};
}
export const ARCADE={basketball:{vi:'Ném bóng rổ',price:1000,chance:60},racing:{vi:'Đua xe mini',price:1000,chance:75},claw:{vi:'Máy gắp thú',price:2000,chance:20}};
export const GOODS=[{id:'ingredients',vi:'Nguyên liệu quán',price:500},{id:'supplies',vi:'Đồ dùng',price:1000},{id:'medicine',vi:'Túi sơ cứu',price:1500},{id:'phone_case',vi:'Ốp điện thoại',price:2000},{id:'phone_wallpaper',vi:'Hình nền điện thoại',price:1000},...DISHES.map(d=>({id:'food_'+d.id,vi:d.vi,price:d.price})),...SHOP_TYPES.slice(0,6).map((vi,i)=>({id:'meal_'+i,vi,price:2000+i*500}))];

// G8 additive reader: no world coordinates are inferred from a semantic zone.
export function v2InteriorPlaces(tables,{holders=[],lotDoor=()=>null}={}){
 if(!Array.isArray(tables?.shops?.lots)||!Array.isArray(holders))return [];
 return holders.flatMap(holder=>{
  const row=tables.shops.lots.find(l=>l.id===holder.id),door=row&&lotDoor(row.id);
  if(!row||!['front','stall'].includes(row.kind)||holder.open!==true||!holder.holder||!door||![door.x,door.z].every(Number.isFinite))return [];
  const type=tables.shops.types.find(r=>r.id===holder.shopType);
  return [{id:'shop4:'+row.id,lotId:row.id,kind:'shop4',lotKind:row.kind,kitMaxLevel:tables.shops.places.find(p=>p.id===row.kind).maxLevel,shopType:holder.shopType,label:type?.name?.vi??'Cửa hàng',name:type?.name,
   zone:row.zone,zoneName:tables.places?.zones?.find(z=>z.id.toLowerCase()===row.id.split('.')[1])?.name,
   x:door.x,z:door.z,wallX:door.x,wallZ:door.z,yaw:0,area:24*16,variant:0}];
 });
}
