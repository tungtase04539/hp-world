// Chùa Hang (Đồ Sơn): mô hình thủ tục, mét thật; M2 sẽ đăng ký sau, hiện chưa kích hoạt.
// Nguồn S: docs/v2/design/D9/SPEC.md §1, §6, §7.4, §12 M2.6;
// J: D9/data/landmarks.json, ds_lm_chua_hang_doson: cổng 3.2, sân 14×10, điện 12×7,
// diềm 3, hang 4×3, trần 20 000/7 000 và 5 lượt vẽ. SH: D9/assets/ds_landmarks.svg,
// 10 px/m, nền y470, bảng x1070–1410: đá rộng24, đỉnh14/16.5/12, nóc6, cổng5/4.2.
// O: © OpenStreetMap contributors, ODbL (https://www.openstreetmap.org/copyright);
// node6507010263 [11526,16579]; pháp tuyến phố
// way1319774609, node847694153→8656055377: (0.4453,0.8954), góc0.4615, tim cách11.07m.
// S cross_sections xs_town_single: nửa hành lang7m; mọi đỉnh z≤4.0 để chừa lối phố.
// d: tường1.2, trụ0.7/sâu1.2, nền điện+0.30, hang x+6/z−19, sâu3 + hốc bàn thờ0.5,
// ngưỡng+0.6 (SH vẽ+2.0), bàn thờ1.6×0.8×1.0; dốc sau về đất z−34, móng đá âm3m.
// d F2: hai đầu x−9/+15 vuốt2m về đất; neo đỉnh14/16.5/12 tại x−7/+3/+13.
// Màu S/SH: vữa BDB6A6, ngói 6E4A3C, cửa4A3E36, hang2A211A, sânB5AFA4;
// đá S§6 7E705E/4E4A3E; rêu/mưa, bậc≤0.17, cây, chi tiết và hạt nhiễu là thiết kế d.
// Tất cả vật liệu canvas tự vẽ của kit; không chữ khắc, biển hiệu hay ảnh dán.
import { tamQuan, vnRoof, vnRidge, rng, hashStr, mixc, shade } from './kit.js';

export const NAME = 'ds_chua_hang_doson';
export const TITLE = Object.freeze({vi:'Chùa Hang (Đồ Sơn)',en:'Hang Pagoda (Đồ Sơn)'});
export const BUDGET = Object.freeze({3:20000,1:7000,calls:5});
const TH = .4615, OX = 11526, OZ = 16579;
export function localToWorld(lx,lz) {
  const c=Math.cos(TH),s=Math.sin(TH);
  return [OX+lx*c+lz*s,OZ-lx*s+lz*c];
}
function freeze(o) { for(const v of Object.values(o))if(v&&typeof v==='object')freeze(v);return Object.freeze(o); }
export const TARGET = freeze({key:NAME,title:TITLE.vi,legacy:{},site:[[-10,-35],[16,-35],[16,4],[-10,4]].map(p=>localToWorld(...p).map(v=>+v.toFixed(2))),center:[OX,OZ]});
export const PLAN = freeze({
  frame:{origin:[OX,OZ],theta:TH,face:[.4453,.8954],streetClear:4},
  gate:{wm:3.2,ws:1.4,apex:3.8,sideApex:2.6,pier:.7,depth:1.2,roof:5,sideRoof:4.2},
  courtyard:{x:[-7,7],z:[-10.6,-.6],wall:1.2,urn:[0,-5,.9,1.2,.4],trees:[[-5.5,-2.5],[5.5,-2.5]]},
  hall:{x:[-6,6],z:[-17.6,-10.6],floor:.3,eave:3,ridge:6,over:.8,doors:[-4,0,4]},
  cave:{x:6,z:-19,width:4,height:3,sill:.6,depth:3,altarRecess:.5,altar:[1.6,.8,1]},
  rock:{x:[-9,15],face:-19,back:-34,crest:[14,16.5,12],buried:3}
});
const C={render:0xbdb6a6,trim:0xc9c2b2,roof:0x6e4a3c,wood:0x4a3e36,cave:0x2a211a,paving:0xb5afa4,rock:0x7e705e,wet:0x4e4a3e,moss:0x535d3c,leaf:0x55704a};
const rect=(x0,z0,x1,z1)=>[[x0,z0],[x1,z0],[x1,z1],[x0,z1]];

function groundPlan(k) {
  let floorMax=-Infinity,groundMin=Infinity,groundMax=-Infinity;
  for(let x=-7;x<=7;x++)for(let z=-.6;z>=-17.60001;z-=1) {
    if(z < -10.60001 && Math.abs(x)>6)continue;
    floorMax=Math.max(floorMax,k.ground(...localToWorld(x,z)));
  }
  for(let x=-10;x<=16;x++)for(let z=-35;z<=4;z++) {const g=k.ground(...localToWorld(x,z));groundMin=Math.min(groundMin,g);groundMax=Math.max(groundMax,g);}
  if(![floorMax,groundMin,groundMax].every(Number.isFinite))throw Error('nonfinite ground');
  return {y0:floorMax+.05,groundMin,groundMax};
}
function foundations(B,k,g) {
  const bottom=g.groundMin-g.y0-.5;
  B.mat('stone').color(C.paving).box2(-7,bottom,-10.6,7,0,-.6,{skip:['bottom']});
  B.box2(-6,bottom,-17.6,6,.3,-10.6,{skip:['bottom']});
  // Hai bậc điện, mỗi bậc 0.15m, toàn bộ nằm trong sân.
  for(let i=0;i<2;i++)B.box2(-2.2,bottom,-10.6+(1-i)*.3,2.2,(i+1)*.15,-10.6+(2-i)*.3,{skip:['bottom']});
  // Bậc tiền sân bám mép đất ở z+4; sân còn lại là hai dải lát bên.
  let road=-Infinity;for(let x=-4.4;x<=4.40001;x+=.4)road=Math.max(road,k.ground(...localToWorld(x,4))+.05);
  const delta=g.y0-road,terrace=Math.abs(delta)>30*.17;
  const count=terrace?0:Math.max(1,Math.ceil(Math.abs(delta)/.17));
  const rise=terrace?0:Math.abs(delta)/count;
  const landing=terrace?g.y0:road;
  // Chừa5mm tại mép phố để lượng tử Float32 ở tọa độ lớn vẫn giữ z≤4.
  const tread=(3.995-.6)/(count||1);
  if(terrace)B.box2(-4.4,bottom,.6,4.4,0,3.995,{skip:['bottom']});
  for(let i=0;i<count;i++) {
    const z0=.6+i*tread,z1=.6+(i+1)*tread;
    const y=-Math.sign(delta)*rise*(i+1);
    B.box2(-4.4,Math.min(bottom,y-.2),z0,4.4,y,z1,{skip:['bottom']});
  }
  // Dải xuyên cổng kết nối sân; giữ mặt trên tại cốt0.
  B.box2(-4.4,bottom,-.6,4.4,0,.6,{skip:['bottom']});
  return {count,rise,tread,terrace,roadY:road,landingY:landing};
}
function gate(B,k) {
  // Bộ thích nghi kích thước cho tamQuan: giữ lưới mái kit, bỏ búp trụ,
  // trụ thẳng đủ sâu1.2; mái giữa5.0, hai mái bên4.2, không thu hẹp chân cửa.
  let bay=-1;
  const adapter={
    get mk(){return B.mk;},
    mat(key){B.mat(key);return this;},color(c){B.color(c);return this;},
    box(x,y,z,w,h,d,o) {
      const inner=Math.abs(x)<3,scale=(inner?4.05:3.3)/(inner?4.95:3.95);
      B.box(x,y*scale,z,Math.min(w,.7),h*scale,Math.min(d*2,1.2),o);return this;
    },
    lathe(){return this;},
    box2(...a){bay++;B.box2(...a);return this;},
    poly(P,uv){const middle=bay===1,base=middle?4.25:3.25,eave=middle?4:3.3,scale=(middle?1:.9)/1.092;
      B.poly(P.map(([x,y,z])=>[middle?x:bay===0?Math.min(x,-1.6):Math.max(x,1.6),eave+(y-base)*scale,z]),uv);return this;}
  };
  tamQuan(adapter,0,0,0,{wm:3.2,ws:1.4,hm:4.15,hs:3.15,pierW:.7,depth:1.2,midTiers:1,pierColor:C.render,roofColor:shade(C.roof,2.5),ridge:false});
  // Vòm nông: phần thẳng giữa cao3.31, nên thể tích đi bộ lên3.30 luôn rỗng.
  B.mat('stucco').color(C.render);
  const n=k.hi?20:10;
  for(const [cx,w,apex,spring,top]of [[0,3.2,3.8,3.31,4],[-3,1.4,2.6,2.2,3.3],[3,1.4,2.6,2.2,3.3]]) {
    const p=t=>[cx-w/2+w*t,spring+(apex-spring)*Math.sqrt(Math.max(0,1-(2*t-1)**2))];
    for(let j=0;j<n;j++) {
      const a=p(j/n),b=p((j+1)/n);
      B.quad([a[0],a[1],.6],[b[0],b[1],.6],[b[0],top,.6],[a[0],top,.6]);
      B.quad([b[0],b[1],-.6],[a[0],a[1],-.6],[a[0],top,-.6],[b[0],top,-.6]);
      B.color(C.wood).quad([a[0],a[1],-.6],[b[0],b[1],-.6],[b[0],b[1],.6],[a[0],a[1],.6]).color(C.render);
    }
  }
  for(const [a,b]of [[-4.4,-3.7],[-2.3,-1.6],[1.6,2.3],[3.7,4.4]])k.solid(rect(a,-.6,b,.6),4.05);
  for(const x of [-3,3]) {
    B.mat('wood').color(0x752b21).cyl(x,1.05,2.3,2.9,.22,.22,k.seg(12),{cap:true,capBottom:true});
    B.color(0xff4d23).light(.95).cyl(x,1.05,2.36,2.84,.205,.205,k.seg(12));B.light(0);
    B.mat('stucco').color(C.trim).box(x,2.96,1.05,.5,.1,.5);
  }
  return {...PLAN.gate,piers:4};
}
function courtyard(B,k) {
  for(const s of [-1,1]) {
    B.mat('stucco').color(C.render).box2(s<0?-7:6.75,0,-10.6,s<0?-6.75:7,1.2,-.6,{skip:['bottom']});
    B.color(C.trim).box(s*6.875,1.24,-5.6,.32,.08,10);
    k.solid(rect(s<0?-7:6.75,-10.6,s<0?-6.75:7,-.6),1.2);
  }
  B.mat('stone').color(0x969083).cyl(0,-5,0,.4,.62,.62,k.seg(20),{cap:true});
  B.mat('stucco').color(0x6c6555).lathe(0,-5,[[.22,.4],[.28,.52],[.42,.65],[.45,1.1],[.37,1.38],[.45,1.48],[.45,1.6],[.34,1.6],[.31,1.4]],k.seg(24));
  B.mat('stone').color(0x57483b).cyl(0,-5,1.39,1.4,.31,.31,k.seg(20),{cap:true});
  B.mat('wood').color(0x9c5940);
  for(const x of [-.12,0,.12])B.box(x,1.72,-5,.018,.64,.018);
  k.collider(0,-5,.7);
  const trees=[];
  for(const [x,z]of PLAN.courtyard.trees) {
    const before=B.tris,n=k.hi?5:4,crowns=k.hi?5:3;
    B.mat('wood').color(0x6c6555).tube([[x,0,z],[x+.12,1.1,z-.1],[x,2,z]],.12,n);
    for(let j=0;j<crowns;j++) {
      const a=j*Math.PI*2/crowns,dx=Math.cos(a),dz=Math.sin(a),cx=x+dx*.8,cz=z+dz*.8;
      B.mat('wood').color(0x7e7562).tube([[x,1.2,z],[x+dx*.5,1.9,z+dz*.5],[cx,2.25,cz]],.07,n);
      B.mat('stucco').color(shade(C.leaf,.85+j*.045)).lathe(cx,cz,[[.05,2.12],[.65,2.23],[.7,2.48],[.35,2.68],[.01,2.73]],k.hi?7:5);
      B.color(0xeee5c5).quad([cx-.11,2.72,cz],[cx,2.72,cz+.11],[cx+.11,2.72,cz],[cx,2.72,cz-.11]);
    }
    k.collider(x,z,.35);trees.push({x,z,tris:B.tris-before});
  }
  return {width:14,depth:10,trees};
}
function hall(B,k) {
  B.mat('stucco').color(C.render);
  B.box2(-6,.3,-17.6,-5.75,3,-11.8,{skip:['bottom']});
  B.box2(5.75,.3,-17.6,6,3,-11.8,{skip:['bottom']});
  B.box2(-6,.3,-17.6,6,3,-17.35,{skip:['bottom']});
  B.push().translate(-6,0,-11.8);
  B.wall(12,.3,2.86,PLAN.hall.doors.map(x=>({u0:x+6-1.3,u1:x+6+1.3,v0:.3,v1:2.5,cap:false})),{depth:.25});
  B.pop();
  for(const x of [-5.7,-1.9,1.9,5.7]) {
    B.mat('wood').color(C.wood).cyl(x,-10.75,.3,2.86,.13,.11,k.seg(12),{cap:true});
    B.mat('stone').color(C.trim).cyl(x,-10.75,.3,.48,.19,.19,k.seg(12),{cap:true});
  }
  // Ba gian cửa mở: cánh gấp sát vách, lối giữa để trống.
  for(const x of PLAN.hall.doors)for(const s of [-1,1])B.mat('wood').color(C.wood).box(x+s*1.36,1.4,-12.05,.1,2.2,.4);
  B.mat('wood').color(C.wood).box(0,2.78,-10.75,11.7,.18,.18);
  const roof=vnRoof(B,-6,-17.6,6,-10.6,3,{rise:3,over:.8,lift:.5,flare:0,sag:.2,ridgeK:.55,color:shade(C.roof,2.5),under:0x786452,ns:k.seg(32),nt:k.lod(14,6),large:true});
  if(k.hi)vnRidge(B,roof,{w:.2,h:.23,color:C.render,dragons:false,pearl:false,curls:false,hipSegments:k.seg(10)});
  else B.mat('stucco').color(C.render).box(0,6.04,-14.1,7.6,.16,.2);
  k.solid([[-6,-17.6],[6,-17.6],[6,-11.8],[1.2,-11.8],[1.2,-13],[-1.2,-13],[-1.2,-11.8],[-6,-11.8]],3);
  return {width:12,depth:7,floor:.3,eave:3,ridge:6,doorBays:3,columns:4};
}
function rockAndCave(B,k,g) {
  const random=rng(hashStr(NAME)),phase=Array.from({length:8},()=>random()*Math.PI*2);
  const low=g.groundMin-g.y0-3,nx=k.lod(32,12),ny=k.lod(14,6),nz=k.lod(10,4);
  const xs=[...new Set(Array.from({length:nx+1},(_,i)=>-9+24*i/nx).concat([-8,-7,3,4,6,8,13,14]))].sort((a,b)=>a-b);
  // Nhiễu theo mét trong khung đá, chung cho mặt trước, lưng và hai đầu; không theo ô lưới.
  const noise=(x,y,z)=>.5*Math.sin(x*.73+y*.41+z*.33+phase[0])+.3*Math.sin(x*1.31-y*.62+z*.57+phase[1])+.2*Math.sin(x*.37+y*1.19-z*.83+phase[5]);
  const smooth=t=>t*t*(3-2*t),spread=x=>Math.min(1,(x+9)/2,(15-x)/2);
  const crest=x=>{
    const u=Math.max(-7,Math.min(13,x)),h=u<=3?16.5-2.5*((u-3)/10)**2:16.5-4.5*((u-3)/10)**2;
    const edge=k.ground(...localToWorld(x,-19))-g.y0;
    const taper=smooth(spread(x)),ripple=.4*noise(x,h,-20)*Math.sin(Math.PI*(u+7)/10);
    return edge+(h+ripple-edge)*taper;
  };
  const arch=x=>3.1+.5*Math.sqrt(Math.max(0,1-((x-6)/2)**2));
  const front=(x,y)=>{
    const height=Math.max(0,y-3.6),seam=Math.min(1,Math.abs(x-4),Math.abs(x-8));
    return -19+(.65*noise(x,y,-19)*seam-1.2*height/12.9)*Math.min(1,height/2)*spread(x);
  };
  const colour=(x,y,z)=>{
    const warp=noise(x*.7,y*.7,z*.7);
    const streak=.5+.5*Math.sin(x*1.55+y*.35+z*.41+warp*1.3+phase[2]),grain=.5+.5*Math.sin(x*3.17+y*4.23+z*2.11+phase[3]);
    const damp=Math.min(1,Math.max(0,1-y/4))*.35,moss=Math.max(0,Math.sin(x*.6+y*.45+z*.31+warp+phase[4]))*.19;
    return shade(mixc(mixc(C.rock,C.wet,damp),C.moss,moss),.78+streak*.19+grain*.12);
  };
  const patch=P=>{
    const key=B.mk+'|'+B.bk,start=B.bufs.get(key)?.c.length??0;
    B.color(0xffffff).poly(P);
    // Giữ AO của kit; nhân màu riêng từng đỉnh để vệt mưa đi xuyên đường chéo/ô lưới.
    const b=B.bufs.get(key);if(!b)return;
    for(let i=start;i<b.c.length;i+=3){const c=colour(...P[(i-start)/3]);for(let j=0;j<3;j++)b.c[i+j]*=c[j];}
  };
  const cap=(x,t)=>{
    const h=crest(x),z=front(x,h)*(1-t)-34*t,ground=k.ground(...localToWorld(x,-34))-g.y0;
    const y=ground+(h-ground)*Math.pow(1-t,1.35),wave=Math.sin(t*Math.PI)*spread(x);
    return [x+.18*noise(x,y,z)*wave,y+.55*noise(x+2,y,z-3)*wave,z+.35*noise(x,y+3,z)*wave];
  };
  B.mat('stucco');
  for(let i=0;i<xs.length-1;i++) {
    const xa=xs[i],xb=xs[i+1],hole=(xa+xb)/2>4&&(xa+xb)/2<8;
    const base=x=>hole?arch(x):low;
    const face=(x,t)=>{const y=base(x)+(crest(x)-base(x))*t,dy=.22*noise(x,y,-19)*Math.sin(Math.PI*t)*spread(x);return [x,y+dy,front(x,y+dy)];};
    for(let j=0;j<ny;j++) {
      const a=face(xa,j/ny),b=face(xb,j/ny),c=face(xb,(j+1)/ny),d=face(xa,(j+1)/ny);
      patch([a,b,c]);patch([a,c,d]);
    }
    for(let j=0;j<nz;j++) {const a=cap(xa,j/nz),b=cap(xb,j/nz),c=cap(xb,(j+1)/nz),d=cap(xa,(j+1)/nz);patch([a,b,c]);patch([a,c,d]);}
    patch([[xb,low,-34],[xa,low,-34],cap(xa,1)]);patch([[xb,low,-34],cap(xa,1),cap(xb,1)]);
  }
  for(const x of [-9,15]) {
    const end=(t,v)=>{
      const top=cap(x,t),wave=Math.sin(t*Math.PI)*Math.sin(v*Math.PI),y=low+(top[1]-low)*v;
      return [x-Math.sign(x)*.45*(.75+.25*noise(x,y,top[2]))*wave,y+.2*noise(x+1,y,top[2])*wave,top[2]+.28*noise(x,y,top[2]+2)*wave];
    };
    for(let j=0;j<nz;j++)for(let h=0;h<ny;h++) {
      const a=end(j/nz,h/ny),b=end(j/nz,(h+1)/ny),c=end((j+1)/nz,(h+1)/ny),d=end((j+1)/nz,h/ny);
      for(const P of [[a,b,c],[a,c,d]])patch(x<0?P:P.toReversed());
    }
  }
  // Thành hang thẳng lên3.1, vòm nông tới3.6; lòng hang không bị bịt.
  B.color(C.cave).quad([4,.6,-19],[4,.6,-22.5],[4,3.1,-22.5],[4,3.1,-19]);
  B.quad([8,.6,-22.5],[8,.6,-19],[8,3.1,-19],[8,3.1,-22.5]);
  const n=k.hi?20:10;
  for(let j=0;j<n;j++) {const x=4+4*j/n,xx=4+4*(j+1)/n;B.color(mixc(C.cave,C.rock,.12+j/n*.1)).quad([x,arch(x),-19],[x,arch(x),-22.5],[xx,arch(xx),-22.5],[xx,arch(xx),-19]);}
  B.color(C.cave).quad([4,.6,-22.5],[8,.6,-22.5],[8,3.1,-22.5],[4,3.1,-22.5]);
  for(let j=0;j<n;j++){const x=4+4*j/n,xx=4+4*(j+1)/n;B.quad([x,3.1,-22.5],[xx,3.1,-22.5],[xx,arch(xx),-22.5],[x,arch(x),-22.5]);}
  B.mat('stone').color(C.paving).box2(6.1,low,-18.5,8,.45,-10.6,{skip:['bottom']});
  B.box2(6.1,low,-19,8,.6,-18.5,{skip:['bottom']});
  B.mat('stone').color(0x897966).box2(4,.4,-22.5,8,.6,-19,{skip:['bottom']});
  // Bàn thờ trong hốc lùi0.5, phía sau thể tích bước đi z−21.5.
  B.mat('wood').color(0x6f4933).box(6,1.1,-22.05,1.6,1,.8);
  B.color(0xffa44e).light(.85).box(6,1.62,-22.02,1.65,.08,.82);
  B.mat('stucco').color(0xffa857).light(.75).lathe(6,-22.05,[[.3,1.66],[.35,1.8],[.18,2.08],[.13,2.25],[.08,2.5],[.001,2.58]],k.seg(16),{cap:true});
  for(const x of [5.4,6.6])B.color(0xffb45d).light(1).cyl(x,-21.9,1.67,2.02,.035,.025,k.seg(8),{cap:true});
  B.light(0);
  k.solid([[-9,-34],[15,-34],[15,-19],[8,-19],[8,-22.5],[4,-22.5],[4,-19],[-9,-19]],16.5);
  return {...PLAN.cave,rockBase:g.groundMin-3,crest:PLAN.rock.crest};
}
export default {
  build(k) {
    const g=groundPlan(k);k.frame(OX,OZ,TH,g.y0);
    const B=k.builder({night:{wash:.12,height:16.5}}).lodTier('core');
    const steps=foundations(B,k,g),gateInfo=gate(B,k),court=courtyard(B,k),hallInfo=hall(B,k),cave=rockAndCave(B,k,g);
    const info={...g,steps,gate:gateInfo,courtyard:court,hall:hallInfo,cave,tier:k.tier};
    if(steps.terrace)info.warn='forecourt terrace: ground change exceeds 30 risers';
    return info;
  }
};
