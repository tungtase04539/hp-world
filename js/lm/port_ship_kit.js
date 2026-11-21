// Local +X is the bow, +Z is starboard. All coordinates in metres above the waterline.
import { Builder } from './kit.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import * as THREE from 'three';
import { hullParts, hullStations } from './port_fleet_layout.js';
import { panelUV, TILE } from './port_fleet_paint.js';

const ivory=0xeee9d8, edge=0xbfcac4, steel=0x475b62, rubber=0x252d30, brass=0xcba166;
const containers=[0xa44734,0x476b79,0xae6547,0x33726d,0xc19955,0x914435,0x597584,0xd5c9ad,0x415765];
const white=0xffffff;
function face(b,points,tile,color=white,uv=panelUV(tile)){
  b.mat('paint').color(color).poly(points,uv);b.mat('solid');
}
function box(b,color,x,y,z,l,h,w){ b.mat('solid').color(color).box(x,y,z,l,h,w); }
function pipe(b,color,a,c,r,sides=5){ b.mat('solid').color(color).tube([a,c],r,sides,{cap:false}); }
function porthole(b,x,y,z,r,side){
  // Raised bronze bezel and inset blue-black pane.
  for(const [scale,col,offset] of [[1,brass,0],[.72,0x263e49,.015]]){
    const pts=[];
    for(let i=0;i<8;i++){const a=side*i*Math.PI/4;pts.push([x+Math.cos(a)*r*scale,y+Math.sin(a)*r*scale,z+side*offset]);}
    b.mat('solid').color(col).poly(pts);
  }
}
function lifering(b,x,y,z,r){
  const pts=[];
  for(let i=0;i<=12;i++){const a=i*Math.PI/6;pts.push([x+r*Math.cos(a),y+r*Math.sin(a),z]);}
  for(let i=0;i<12;i++)pipe(b,i%3===0?ivory:0xd46a32,pts[i],pts[i+1],r*.24,4);
}
function lamp(b,x,y,z,r,tile,arc=null){
  // Local azimuth is measured from the bow towards starboard. The dark housing masks the rear of each lens.
  const angles=[];
  if(arc){
    const [lo,hi]=arc;
    for(let i=0;i<=4;i++)angles.push(hi-(hi-lo)*i/4);
    for(let i=1;i<4;i++)angles.push(lo-(360-hi+lo)*i/4);
  }else for(let i=0;i<6;i++)angles.push(-60*i);
  const ring=angles.map(deg=>[x+r*Math.cos(deg*Math.PI/180),z+r*Math.sin(deg*Math.PI/180)]);
  for(let i=0;i<ring.length;i++){
    const a=ring[i],c=ring[(i+1)%ring.length];
    const wall=[[a[0],y-r*.68,a[1]],[c[0],y-r*.68,c[1]],[c[0],y+r*.68,c[1]],[a[0],y+r*.68,a[1]]];
    if(!arc||i<4)face(b,wall,tile);
    else b.color(steel).poly(wall);
  }
  b.color(ivory).poly(ring.map(([u,v])=>[u,y+r*.7,v]));
}
function endRake(t){return Math.max(0,(Math.abs(t)-.17)/.33);}
function sheer(t,f,type){
  const bow=type==='fishing'?.93:.41, stern=type==='fishing'?.40:.14;
  return f*(.045+bow*Math.max(0,(t-.12)/.38)**2+stern*Math.max(0,(-t-.20)/.30)**2);
}

function hull(b,part,s,detail,paintName=true){
  const {length:l,beam:w,freeboard:f,draft}=part, wood=part.type==='fishing', a=hullStations(part.type);
  // The keel is shorter than the deck. Bilge, boot top, topsides and sheer strake follow separate lofts.
  const rows=(t,v,sign)=>{
    const rise=sheer(t,f,part.type), end=Math.sign(t)*endRake(t)*l*(part.type==='barge'?.027:.052);
    const deck=f+rise, side=v*w*.5*sign, stripe=Math.min(.31,.12*f);
    return [
      [t*l-end,-draft,side*.55],[t*l-end*.76,-draft*.55,side*.82],
      [t*l-end*.51,Math.min(.37,.17*f),side*.91],[t*l-end*.44,Math.min(.53,.25*f),side*.925],
      [t*l-.004*end,deck-stripe,side*.995],[t*l,deck,side],
    ];
  };
  const rings=a.map(([t,v])=>[rows(t,v,1),rows(t,v,-1)]);
  for(let i=0;i<a.length-1;i++){
    const R=rings[i],S=rings[i+1];
    for(let side=0;side<2;side++){
      const A=R[side],C=S[side];
      for(let k=0;k<5;k++){
        const pts=side?[C[k],A[k],A[k+1],C[k+1]]:[A[k],C[k],C[k+1],A[k+1]];
        if(k===3 && detail && paintName && i===4){
          face(b,pts,TILE.name+s.index);
        } else if(k===3 && detail)face(b,pts,wood?TILE.wood:TILE.plates,s.color);
        else b.mat('solid').color([0x823d38,wood?0x9d5142:0xb15242,0x383d40,s.color,wood?0xbb8a50:0xc2bc9d][k]).poly(pts);
      }
    }
    const deck=[R[0][5],S[0][5],S[1][5],R[1][5]];
    if(wood && detail)face(b,deck,TILE.deck,0xb99365);
    else b.color(wood?0xb58a57:part.type==='barge'?0x786854:0x76817a).poly(deck);
    b.color(0x783d35).poly([R[1][0],S[1][0],S[0][0],R[0][0]]);
  }
  for(const [i,rev] of [[0,true],[rings.length-1,false]]){
    const [P,Q]=rings[i];
    for(let k=0;k<5;k++){
      const q=[P[k],Q[k],Q[k+1],P[k+1]];
      b.color(k<2?0xae5142:k===4?edge:s.color).poly(rev?q.reverse():q);
    }
  }
  if(!detail)return;
  const high=detail>1, railH=l>80?1.02:l>20?.77:.54;
  for(const sign of [-1,1]){
    const line=a.map(([t,v])=>[t*l,f+sheer(t,f,part.type)+railH,v*w*.488*sign]);
    b.color(edge).tube(line,l>80?.081:.048,4,{cap:false});
    if(high)b.color(brass).tube(line.map(([x,y,z])=>[x,y-railH*.48,z]),l>80?.049:.03,4,{cap:false});
    for(let i=1;i<line.length;i++){
      const p=line[i-1],q=line[i],n=Math.max(1,Math.round((q[0]-p[0])/(high?4.2:8)));
      for(let j=0;j<n;j++){
        const t=j/n, x=p[0]+(q[0]-p[0])*t,y=p[1]+(q[1]-p[1])*t,z=p[2]+(q[2]-p[2])*t;
        box(b,edge,x,y-railH/2,z,.085,railH,.085);
      }
    }
    // On the parallel midbody the plating is almost vertical. Apertures stay on the hull at every LOD.
    for(let i=0;i<(l>80?5:3);i++)porthole(b,l*(-.155+i*.042),f*.72,w*.5*.986*sign,Math.min(.31,f*.135),sign);
  }
  if(high)for(const t of [-.39,.37])for(const v of [-.27,.27]){
    const y=f+sheer(t,f),r=Math.min(.43,w*.045);
    b.color(steel).cyl(t*l,v*w,y,y+r*1.8,r*.86,r*.82,6,{cap:true});
    box(b,edge,t*l,y+r*1.85,v*w,r*2.3,r*.25,r*2);
  }
}

// Chamfered forward corners and a raked, wraparound wheelhouse. The frame/mullions are in the emissive atlas.
function deckhouse(b,x,y,l,w,h,color,glass=true,detail=2,rake=.13){
  const plan=(t,k=1)=>{
    const X=x+(t-.5)*rake*h, hx=l/2*k,hz=w/2*k, d=Math.min(.17*l,.26*w);
    return [[X-hx+d,hz],[X+hx-d,hz],[X+hx,hz*.59],[X+hx,-hz*.59],[X+hx-d,-hz],[X-hx+d,-hz],[X-hx,-hz*.70],[X-hx,hz*.70]];
  };
  function band(t0,t1,col,win=false){
    const a=plan(t0),c=plan(t1);
    for(let i=0;i<a.length;i++){
      const j=(i+1)%a.length;
      const q=[[...a[i]],[...a[j]],[...c[j]],[...c[i]]].map(([u,v],k)=>[u,y+h*(k<2?t0:t1),v]);
      if(win){
        const span=Math.hypot(a[j][0]-a[i][0],a[j][1]-a[i][1]);
        const tile=glass==='vent'?TILE.vent:glass==='berths'?TILE.berths:span>8?TILE.cabin:TILE.glass;
        face(b,q,tile,white,panelUV(tile,0,span<2?.24:1));
      }else b.color(col).poly(q);
    }
  }
  band(0,.40,color);
  band(.40,.88,color,glass);
  band(.88,1,color);
  const roof=plan(1,1.035);
  b.color(edge).poly(roof.map(([u,v])=>[u,y+h+.06,v]));
  if(detail)for(let i=0;i<roof.length;i++){
    const a=roof[i],c=roof[(i+1)%roof.length];b.color(color).poly([[a[0],y+h-.09,a[1]],[c[0],y+h-.09,c[1]],[c[0],y+h+.06,c[1]],[a[0],y+h+.06,a[1]]]);
  }
  return y+h;
}
function funnel(b,x,z,y,h,w,col){
  const prof=[[w*.49,y],[w*.46,y+h*.50],[w*.43,y+h*.77],[w*.44,y+h]];
  b.color(col).lathe(x,z,prof.slice(0,2),8);
  b.color(ivory).lathe(x,z,prof.slice(1,3),8);
  b.color(rubber).lathe(x,z,prof.slice(2),8,{cap:true});
}
function mast(b,s,x,roof,w,stern,detail){
  const large=s.length>80, height=large?7.3:s.type==='fishing'?4.2:3.8;
  const r=large?.26:.14, y=roof+height;
  pipe(b,ivory,[x,roof,0],[x-.10*height,y,0],r,6);
  pipe(b,edge,[x,roof+height*.64,-w*.32],[x,roof+height*.64,w*.32],r*.53,5);
  if(detail){
    box(b,ivory,x,roof+height*.82,0,r, .15,w*.43);
    pipe(b,steel,[x,roof,w*.32],[x-height*.09,y-.5,0],r*.20,4);
  }
  const lens=large?.46:s.type==='fishing'?.16:.24;
  for(const side of [-1,1]){
    const z=side*w*.49;
    box(b,steel,x,roof+.21,z,lens*2,.37,lens*1.7);
    lamp(b,x,roof+.47,z,lens,side<0?TILE.red:TILE.green,side<0?[-112.5,0]:[0,112.5]);
  }
  lamp(b,x-height*.10,y,0,lens*.88,TILE.white,[-112.5,112.5]);
  lamp(b,stern[0],stern[1],0,lens*.90,TILE.white,[112.5,247.5]);
}
function lifeboat(b,x,y,z,l,w){
  const a=[[x-l/2,z],[x-l*.34,z+w*.50],[x+l*.30,z+w*.48],[x+l/2,z],[x+l*.30,z-w*.48],[x-l*.34,z-w*.50]];
  b.color(0xd46c38).prism(a,y,y+w*.36);
  b.color(ivory).prism(a.map(([u,v])=>[x+(u-x)*.76,z+(v-z)*.66]),y+w*.36,y+w*.52);
}
function bridge(b,s,detail){
  const l=s.length,w=s.beam,f=s.freeboard,x=-l*.323;
  let y=f+.08;
  if(detail>1){
    y=deckhouse(b,x,y,l*.165,w*.82,4.3,ivory,'berths',detail);
    y=deckhouse(b,x-.4,y,l*.147,w*.71,3.0,ivory,'berths',detail);
  }else y=deckhouse(b,x,y,l*.159,w*.78,7.3,ivory,'berths',detail);
  const wing=w*.95;
  box(b,ivory,x+.9,y+.12,0,l*.092,.36,wing);
  y=deckhouse(b,x+1,y+.28,l*.105,wing,2.95,ivory,true,detail);
  box(b,0x566b66,x+1,y+.16,0,l*.109,.24,wing*1.015);
  funnel(b,-l*.423,-w*.14,f+1,10.1,w*.204,[0xad5740,0x47727a,0xc19752,0x685d52][s.index%4]);
  if(detail){
    for(const side of [-1,1]){
      lifeboat(b,x-l*.030,f+3.3,side*w*.45,l*.052,w*.12);
      for(const dx of [-.051,-.008])pipe(b,ivory,[x+l*dx,f+3,side*w*.39],[x+l*dx,f+5.2,side*w*.47],.11);
      pipe(b,edge,[x+l*.031,y-5.2,side*w*.31],[x+l*.069,y-3.2,side*w*.45],.13);
      const stairX=x-l*.062, stairZ=side*w*.387;
      pipe(b,steel,[stairX,f+.5,stairZ],[stairX+3.3,f+4.4,stairZ],.13);
      if(detail>1)for(let j=0;j<8;j++)box(b,edge,stairX+j*.42,f+.55+j*.49,stairZ,.67,.11,1.22);
      pipe(b,ivory,[stairX,f+1.4,stairZ+side*.57],[stairX+3.2,f+5.25,stairZ+side*.57],.064);
      // Stockless anchor at the hawse on the sloping bow, with paired flukes and a short shank.
      const ax=l*.347,ay=f*.70,az=w*.373*side;
      pipe(b,steel,[ax,ay+.62,az],[ax+.69,ay-.60,az-.22*side],.21);
      for(const flip of [-1,1])pipe(b,steel,[ax+.69,ay-.60,az-.22*side],[ax+.69+flip*.57,ay-.14,az],.23);
      for(let i=0;i<5;i++)lamp(b,l*(-.12+i*.112),f+1,side*w*.465,.23,TILE.amber);
    }
  }
  if(detail){
    const yBow=f+sheer(.365,f);
    for(const z of [-1.6,1.6]){
      pipe(b,rubber,[.326*l,yBow+.65,z],[.352*l,yBow+.65,z],.66,8);
      pipe(b,steel,[.343*l,yBow+.55,z],[.418*l,yBow+.28,z*1.36],.105);
    }
    box(b,ivory,x-.35,y+.53,w*.22,1.3,.50,1.1);
  }
  mast(b,s,x+1,y+.24,wing,[-l*.475,f+1.25],detail);
}
function loadContainers(b,s,detail){
  const l=s.length, cols=Math.floor(l*.65/12.4), rows=Math.floor(s.beam*.79/2.5);
  const start=-l*.20, f=s.freeboard+.22;
  const height=(i,j)=>2+((i+s.index)%4>0?1:0)+(i%3===1&&j>0&&j<rows-1?1:0);
  for(let i=0;i<cols;i++){
    const cx=start+6.05+i*12.35;
    const heights=Array.from({length:rows},(_,j)=>height(i,j));
    if(!detail){
      const h=Math.max(...heights)*2.59;
      box(b,containers[(s.index+i*3)%containers.length],cx,f+h/2,0,12.05,h,rows*2.46);
      continue;
    }
    for(let j=0;j<rows;j++)for(let k=0;k<heights[j];k++){
      const cz=(j-(rows-1)/2)*2.48,x0=cx-6.04,x1=cx+6.04,z0=cz-1.215,z1=cz+1.215,y=f+k*2.59,top=y+2.55;
      const col=containers[(i*17+j*5+k*11+s.index*3)%containers.length];
      if(!j||k>=heights[j-1])face(b,[[x1,y,z0],[x0,y,z0],[x0,top,z0],[x1,top,z0]],TILE.container,col);
      if(j===rows-1||k>=heights[j+1])face(b,[[x0,y,z1],[x1,y,z1],[x1,top,z1],[x0,top,z1]],TILE.container,col);
      // In lite, omit the end walls facing the 27 cm slot between occupied bays.
      if(detail>1||i===0||k>=height(i-1,j))face(b,[[x0,y,z0],[x0,y,z1],[x0,top,z1],[x0,top,z0]],TILE.doors,col);
      if(detail>1||i===cols-1||k>=height(i+1,j))face(b,[[x1,y,z1],[x1,y,z0],[x1,top,z0],[x1,top,z1]],TILE.doors,col);
      if(k===heights[j]-1)face(b,[[x0,top,z1],[x1,top,z1],[x1,top,z0],[x0,top,z0]],TILE.container,col);
    }
  }
}
function deckCrane(b,x,f,reach,side,detail){
  const paint=0xd3ab64,z=side*1.15;
  b.color(paint).cyl(x,z,f,f+6.7,1.1,.80,detail?8:5,{cap:true});
  box(b,ivory,x-.7,f+6.7,z,2.9,2.3,2.3);
  if(detail){
    face(b,[[x-1.7,f+6.6,z+1.16],[x+.23,f+6.6,z+1.16],[x+.23,f+7.42,z+1.16],[x-1.7,f+7.42,z+1.16]],TILE.glass);
    pipe(b,paint,[x+reach*.28,f+8.1,z+side*.73],[x+reach*.72,f+11.7,z+side*1.9],.19,4);
  }
  const foot=[x+.4,f+7.25,z], tip=[x+reach,f+13.7,z+side*2.6], peak=[x-.65,f+11.3,z];
  pipe(b,paint,foot,tip,.56,5);pipe(b,ivory,foot,peak,.36);
  pipe(b,steel,peak,tip,.11,4);
  pipe(b,steel,tip,[tip[0],f+4.2,tip[2]],.085,4);
  box(b,0xaf6139,tip[0],f+4.1,tip[2],.46,.7,.45);
}
function loadHatches(b,s,detail){
  const l=s.length,w=s.beam,f=s.freeboard;
  for(let i=0;i<3;i++){
    const x=(-.134+i*.202)*l;
    box(b,0x555f5c,x,f+.60,0,l*.18,1.25,w*.75);
    box(b,0xa47958,x,f+1.38,0,l*.183,.36,w*.78);
    if(detail)for(let j=-2;j<=2;j++)box(b,0x73604f,x+j*l*.032,f+1.59,0,.20,.16,w*.76);
  }
  deckCrane(b,-l*.031,f,-l*.133,1,detail);deckCrane(b,l*.167,f,l*.143,-1,detail);
}
function tug(b,s,detail){
  const w=s.beam,l=s.length,f=s.freeboard;
  let y=deckhouse(b,l*.054,f,l*.43,w*.63,2.45,0xb89964,'vent',detail);
  y=deckhouse(b,l*.129,y,l*.27,w*.75,2.43,ivory,true,detail,-.22);
  const fenders=hullStations('tug').filter(([t])=>t>=.24);
  const bowRub=[];
  for(const side of [1,-1]){
    const order=side>0?fenders:fenders.slice().reverse();
    for(const [t,v] of order)bowRub.push([t*l,f+sheer(t,f)-.14,side*v*w*.496]);
  }
  b.color(rubber).tube(bowRub,.32,6,{cap:false});
  for(const side of [-1,1]){
    funnel(b,-l*.175,side*w*.24,f+1,3.5,w*.14,0xbd723e);
    for(let j=0;j<5;j+=detail>1?1:2){
      const x=l*[-.33,-.19,-.04,.26,.34][j],z=side*w*(j===4?.439:.495);
      // Solid rubber rubbing tyres protect both shoulders of the tug.
      b.push().translate(x,f*.72,z).rotateX(Math.PI/2);
      b.color(rubber).lathe(0,0,[[.28,-.19],[.63,-.15],[.67,.10],[.31,.17],[.28,-.19]],detail>1?10:6);b.pop();
    }
  }
  box(b,rubber,-l*.28,f+.55,0,l*.115,.95,w*.42);
  pipe(b,steel,[-l*.28,f+1,-w*.19],[-l*.28,f+1,w*.19],.58,8);
  for(const side of [-1,1])pipe(b,0xd0a455,[-l*.39,f+.18,side*w*.31],[-l*.39,f+1.5,side*w*.26],.18);
  pipe(b,0xd0a455,[-l*.39,f+1.50,-w*.26],[-l*.39,f+1.50,w*.26],.18);
  mast(b,s,l*.13,y,w*.75,[-l*.47,f+.55],detail);
}
function riverBarge(b,s,detail){
  const l=s.length,w=s.beam,f=s.freeboard, lighter=l-15,x=7.5;
  box(b,0x67584b,x,f+.25,0,lighter*.82,.53,w*.80);
  for(const side of [-1,1])box(b,0x8e7961,x,f+.63,side*w*.405,lighter*.83,1.25,.24);
  for(const sign of [-1,1])box(b,0x8e7961,x+sign*lighter*.407,f+.63,0,.25,1.25,w*.82);
  // Three low mineral piles in an open hold, each with a ridgeline and four sloping shoulders.
  for(let i=0;i<3;i++){
    const cx=x+(i-1)*lighter*.255,h=lighter*.12,k=w*.36,y=f+.52;
    const A=[cx-h,y,k],C=[cx+h,y,k],D=[cx+h,y,-k],E=[cx-h,y,-k],P=[cx-h*.38,y+1.9,0],Q=[cx+h*.33,y+2.25,0];
    b.color(i===1?0x6c6255:0x797267).poly([A,C,Q,P]).poly([D,E,P,Q]).poly([C,D,Q]).poly([E,A,P]);
  }
  const join=-l/2+15;
  // Steel pushing knees and rubber pads bear against the transom, with two lines across the joint.
  for(const side of [-1,1]){
    box(b,0x5d635c,join-.72,f+.54,side*1.75,2.3,2.34,.54);
    box(b,rubber,join+.10,f+.53,side*1.75,.42,2.32,.72);
    pipe(b,brass,[join-2.35,1.65,side*2.20],[join+2.55,1.94,side*3.70],.09,4);
  }
  const p=-(l-15)/2;
  let y=deckhouse(b,p,1.3,8.7,5.2,2.7,0xb19d79,true,detail);
  y=deckhouse(b,p+1.1,y,5.9,5.4,2.35,ivory,true,detail);
  funnel(b,p-4.8,1.35,1.3,3.8,1.0,steel);
  mast(b,s,p+1,y,5.35,[-l*.483,2.05],detail);
}
function pilot(b,s,detail){
  const l=s.length,w=s.beam,f=s.freeboard;
  let y=deckhouse(b,-l*.07,f,l*.48,w*.76,1.88,0xd4843d,true,detail,-.72);
  box(b,0xe7ae61,-l*.10,y+.10,0,l*.50,.18,w*.79);
  if(detail)box(b,ivory,-l*.10,y+.72,-w*.16,.77,.35,.55);
  for(const sign of [-1,1])b.color(rubber).tube(hullStations(s.type).map(([t,v])=>[t*l,f+sheer(t,f)-.08,sign*v*w*.505]),.16,5,{cap:false});
  if(detail>1)lifering(b,-l*.18,f+1.0,w*.391,.27);
  mast(b,s,-l*.10,y,w*.76,[-l*.46,f+.46],detail);
}
function ferry(b,s,detail){
  const l=s.length,w=s.beam,f=s.freeboard;
  let y=deckhouse(b,0,f,l*.78,w*.88,2.28,ivory,true,detail);
  box(b,0x397078,0,y+.09,0,l*.79,.21,w*.92);
  const roof=y+2.23;
  for(const sign of [-1,1])for(let i=0;i<5;i++)box(b,ivory,l*(-.33+i*.135),y+1.1,sign*w*.384,.12,2.2,.12);
  box(b,0xb18050,-l*.04,roof,0,l*.68,.20,w*.85);
  if(detail)for(const side of [-1,1]){
    pipe(b,edge,[-l*.347,y+.91,side*w*.383],[l*.155,y+.91,side*w*.383],.071,4);
    for(let j=0;j<4;j++)box(b,0x947154,l*(-.28+j*.108),y+.55,side*w*.19,.68,.22,w*.26);
  }
  deckhouse(b,l*.245,y,5.4,w*.69,2.03,ivory,true,detail);
  if(detail>1)for(const sign of [-1,1])lifering(b,0,f+1.7,sign*w*.453,.43);
  mast(b,s,l*.24,roof+.1,w*.70,[-l*.46,f+.62],detail);
}
function fishing(b,s,detail){
  const l=s.length,w=s.beam,f=s.freeboard;
  const y=deckhouse(b,-l*.21,f,l*.32,w*.72,1.5,0xb99362,true,detail);
  box(b,0x557b71,-l*.20,y+.06,0,l*.38,.17,w*.82);
  for(const side of [-1,1]){
    const start=[l*.15,f+.32,side*w*.27], tip=[l*.26,f+2.7,side*w*.66];
    pipe(b,brass,start,tip,.091);
    pipe(b,steel,tip,[-l*.18,y+2.6,0],.038,4);
    if(detail)for(let n=0;n<5;n++){
      const t=n/4;
      const a=[l*(.10+.16*t),f+.43+t*2.27,side*w*(.28+.38*t)];
      const c=[l*(.29+.055*t),f+.24,side*w*.22];
      b.color(0x586357).tube([a,[(a[0]+c[0])/2,(a[1]+c[1])/2-.26,(a[2]+c[2])/2],c],.032,4,{cap:false});
    }
    if(detail)for(let i=0;i<3;i++)b.color(i%2?0x556657:0xa38956).cyl(l*(.04+i*.082),side*w*.17,f+.10,f+.66,.38,.32,7,{cap:true});
  }
  mast(b,s,-l*.21,y,w*.72,[-l*.46,f+.55],detail);
}

// At distance retain the hull profile, cargo outline, bridge glazing and four navigation lights.
// No deck furniture or hidden hold faces are sent to the GPU for these batches.
function distantShip(b,s){
  for(const p of hullParts(s)){
    const src=hullStations(p.type);
    const sections=[src[0],src[2],src[src.length-4],src[src.length-2],src.at(-1)];
    const rings=sections.map(([t,v])=>{
      const x=p.x+t*p.length,z=v*p.beam/2,h=p.freeboard+sheer(t,p.freeboard,p.type);
      return [x,z,h];
    });
    for(let i=1;i<rings.length;i++){
      const [ax,az,ah]=rings[i-1],[cx,cz,ch]=rings[i];
      for(const side of [-1,1]){
        for(const [y0,y1,col] of [[-.75,.32,0xa75143],[.32,1,s.color]]){
          const top=y1===1,pts=[[ax,y0,side*az*.94],[cx,y0,side*cz*.94],[cx,top?ch:y1,side*cz*(top?1:.94)],[ax,top?ah:y1,side*az*(top?1:.94)]];
          b.color(col).poly(side===1?pts:pts.reverse());
        }
      }
      b.color(0x82877b).quad([ax,ah,az],[cx,ch,cz],[cx,ch,-cz],[ax,ah,-az]);
    }
    // Both transoms are visible on the broad, square-ended lighter.
    for(const [x,z,h,sign] of [[...rings[0],1],[...rings.at(-1),-1]]){
      b.color(s.color).quad([x,-.3,-sign*z],[x,-.3,sign*z],[x,h,sign*z],[x,h,-sign*z]);
    }
  }
  const l=s.length,w=s.beam,f=s.freeboard,big=l>80;
  let x=-l*.31, roof=f+11, cabinW=w*.84, cabinL=l*.15;
  if(s.type==='feeder')loadContainers(b,s,0);
  if(s.type==='cargo')loadHatches(b,s,0);
  if(!big){
    x=l*({barge:-.38,pilot:-.04,tug:.08,ferry:0,fishing:-.21}[s.type]);
    roof=f+({barge:4.9,pilot:1.95,tug:4.3,ferry:4.6,fishing:1.5}[s.type]);
    cabinW=w*(s.type==='barge'?.5:.76);
    cabinL=l*({barge:.14,pilot:.49,tug:.42,ferry:.74,fishing:.32}[s.type]);
    if(s.type==='barge')box(b,0x827464,l*.09,f+.6,0,l*.63,1.2,w*.8);
  }
  const y=roof-(big?2.2:1.05),w2=cabinW/2,x0=x-cabinL/2,x1=x+cabinL/2;
  box(b,s.type==='pilot'?0xc98243:ivory,x,(f+roof)/2,0,cabinL,roof-f,cabinW);
  for(const side of [-1,1]){
    const z=side*(w2+.025);
    const q=[[x0,y,z],[x1,y,z],[x1,roof-.14,z],[x0,roof-.14,z]];
    face(b,side===1?q:q.reverse(),TILE.cabin);
  }
  face(b,[[x1+.025,y,w2],[x1+.025,y,-w2],[x1+.025,roof-.14,-w2],[x1+.025,roof-.14,w2]],TILE.glass);
  if(big)box(b,0x965b48,-l*.43,f+4.7,-w*.14,3.4,9.4,3.4);
  mast(b,s,x,roof,cabinW,[-l*.475,f+.6],0);
}

export function drawPortShip(b,s,detail){
  if(!detail){distantShip(b,s);return;}
  for(const p of hullParts(s)){
    b.push().translate(p.x,0,0);hull(b,p,s,detail,p.type===s.type);b.pop();
  }
  switch(s.type){
    case 'feeder': loadContainers(b,s,detail);bridge(b,s,detail);break;
    case 'cargo': loadHatches(b,s,detail);bridge(b,s,detail);break;
    case 'barge': riverBarge(b,s,detail);break;
    case 'tug': tug(b,s,detail);break;
    case 'pilot': pilot(b,s,detail);break;
    case 'ferry': ferry(b,s,detail);break;
    case 'fishing': fishing(b,s,detail);break;
  }
}

export function shipBuilder(paint){
  const b=new Builder();b.ao=false;
  b.use('paint',paint).use('solid',paint);
  return b;
}
// Fold solid-colour fittings into the white, unlit texel of the same atlas.
// Every vessel, its painted name, and all its lamps then share one draw per visible sector.
export function finishShipBatch(b,paint,name){
  const tmp=new THREE.Group(), {meshes}=b.flush(tmp,name);
  const solid=meshes.find(m=>m.name===name+'_solid');
  if(solid){
    const uv=solid.geometry.attributes.uv, blank=panelUV(TILE.plain)[0];
    for(let i=0;i<uv.count;i++)uv.setXY(i,blank[0],blank[1]);
  }
  const geometry=mergeGeometries(meshes.map(m=>m.geometry));
  for(const m of meshes)m.geometry.dispose();
  geometry.computeBoundingSphere();
  const mesh=new THREE.Mesh(geometry,paint);mesh.name=name;mesh.userData.noMerge=true;
  mesh.receiveShadow=true;
  return mesh;
}
