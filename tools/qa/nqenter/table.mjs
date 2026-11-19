// NQENTER1. Rebuild only the client room table from the pinned plan.
// Room numbers: owner SO_DO_PHONG_HOC.md (private reference, not distributed).
import fs from 'node:fs';
import {NQ_PLAN} from '../../../js/lm/thptnq_plan.js';
const E=NQ_PLAN.elements,rows=[],round=n=>Math.round(n*1000)/1000;
function frame(id,face){
  const q=E[id];let [a,b]=face??q.yard_face??[q.poly[0],q.poly[1]];
  let dx=b[0]-a[0],dz=b[1]-a[1],L=Math.hypot(dx,dz),n=[-dz/L,dx/L];
  const c=q.poly.reduce((s,p)=>[s[0]+p[0]/q.poly.length,s[1]+p[1]/q.poly.length],[0,0]);
  if((c[0]-a[0])*n[0]+(c[1]-a[1])*n[1]>0){[a,b]=[b,a];dx=-dx;dz=-dz;n=n.map(v=>-v);}
  return {a,u:[dx/L,dz/L],n,L};
}
function add(block,floor,bay,bays,number,type='classroom',label,options={}){
  const host=options.host??block,q=E[host],f=frame(host,options.face),u=(bay+.5)*f.L/bays,v=options.v??-(q.verandaDepth??0);
  const yaw=Math.atan2(f.n[0],f.n[1])*180/Math.PI;
  const named={30:['Hoàng Ngọc Phách','nq_lop_hoang_ngoc_phach'],31:['Nguyễn Văn Linh','nq_lop_nguyen_van_linh'],32:['Văn Cao','nq_lop_van_cao']}[number];
  const id=typeof number==='number'?'P'+number:number;
  const copy=named?{vi:'Phòng '+named[0],en:named[0]+' classroom'}:label??{vi:'Phòng '+number,en:'Room '+number};
  rows.push({id,block,host,floor,bay,bays,number:String(number),type:named?'namesake classroom':type,label:copy,
    cell:named?.[1]??(type==='hall'?'nq_hoi_truong':'nq_lop_hoc'),
    door:{x:round(f.a[0]+f.u[0]*u+f.n[0]*v),y:round((NQ_PLAN.Y0??2)+.08+(floor?(q.upperFloor??4.5):0)),z:round(f.a[1]+f.u[1]*u+f.n[1]*v),yaw:round(yaw)},
    windowFacing:round((yaw+180)%360),placement:options.opening?'existing-opening':'bay-fallback'});
}
// Arcades use the builder's outward frame (D8 runs east to west).
for(const floor of [0,1]){
  [1,4,7,10,11].forEach((bay,i)=>add('D8',floor,bay,13,floor?32-i:1+i,'classroom',null,{opening:!floor&&bay%3===1}));
  [0,1,4,6,7,9,10].forEach((bay,i)=>add('D7',floor,bay,13,floor?23-i:10+i,'classroom',null,{opening:!floor&&bay%3===1}));
  // D6 frame runs south to north; numbering runs from the D8 end to D7.
  // Floor 2 has no external balcony: its standing strip must remain ON the deck.
  [1,2,6,7].forEach((bay,i)=>add('D6',floor,bay,9,floor?27-i:6+i,'classroom',null,{v:floor?-2.2:0}));
  add('J2',floor,1,2,'A2-'+(floor+1),'hall',{vi:'Hội trường A2',en:'A2 hall'},{v:-2.2});
  for(const [i,bay]of [1,3,6].entries())add('D4',floor,bay,8,'D4-'+(floor*3+i+1),'office',{vi:'Văn phòng '+(floor*3+i+1),en:'Office '+(floor*3+i+1)});
}
add('D7',0,11,13,'health','health',{vi:'Phòng y tế',en:'Health room'});
add('D2',0,0,1,'gym','gym',{vi:'Nhà thi đấu',en:'Gym'},{face:[E.D2.poly[1],E.D2.poly[2]]});
// Five separate south-facing openings in D1; paired leaves are a single entry.
for(let bay=2;bay<7;bay++)add('D1',0,bay,9,'D1-'+(bay-1),bay<4?'library':'hall',bay<4?{vi:'Thư viện',en:'Library'}:{vi:'Hội trường',en:'Hall'},{face:[E.D1.poly[2],E.D1.poly[3]],opening:true});
rows.sort((a,b)=>a.block.localeCompare(b.block)||a.floor-b.floor||a.bay-b.bay);
const table={version:1,source:'NQENTER1: owner room map + thptnq_plan bay centres; bay-fallback requires the sibling shell door',
  enter:{vi:'E — Vào {room}',en:'E — Enter {room}'},touch:{vi:'Vào {room}',en:'Enter {room}'},
  numberTouch:{vi:'Vào phòng {number}',en:'Enter room {number}'},rooms:rows};
fs.writeFileSync(new URL('../../../content/nq/entries.json',import.meta.url),JSON.stringify(table,null,2)+'\n');
console.log('NQENTER1 entries='+rows.length);
