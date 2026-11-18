// HFH (owner 18/11/2026: "lên phòng không thấy gì"): the furnished NQ rooms are
// separate interior cells, so the open-world D7/D8 shells stay empty. Each room
// entry gets a cheap in-world hint instead of modelled interiors: a name plaque
// above the door, a lit "open doorway" leaf on the blank veranda wall and a floor
// chevron where walking in enters the room. One canvas atlas, one merged mesh,
// one draw call; every label is an existing content string.
import * as THREE from 'three';
import A2_IMPORT from '../../../content/nq/rooms/hanh_lang_a2.json' with {type:'json'};
import HALL_IMPORT from '../../../content/nq/rooms/hanh_lang.json' with {type:'json'};
import CLASS_IMPORT from '../../../content/nq/rooms/lop_hoc.json' with {type:'json'};
import NAMES_IMPORT from '../../../content/nq/namesakes.json' with {type:'json'};
import {contentTable,contentText,drawUiText,uiJoin,uiPlain} from '../../shared/ui_text.js';
import {canvasTexture,fontReady,createTracker} from '../kit.js';
import {NQ_PLAN} from '../../lm/thptnq_plan.js';
import {SITE} from '../site.js';

const A2=contentTable(A2_IMPORT,'content/nq/rooms/hanh_lang_a2.json');
const HALL=contentTable(HALL_IMPORT,'content/nq/rooms/hanh_lang.json');
const CLASS=contentTable(CLASS_IMPORT,'content/nq/rooms/lop_hoc.json');
const NAMES=contentTable(NAMES_IMPORT,'content/nq/namesakes.json');

export const SIGN_W=2.4, SIGN_H=.47, LEAF_W=1.3, LEAF_H=2.35, MAT_W=1.3, MAT_D=.9;
const ATLAS=512, ATLAS_H=408, ROW=100;
// Atlas regions in pixels [x,y,w,h]: two plaque rows, then leaf and mat.
// The stage D1 door keeps its ceremony backdrop and prompt (no plaque there).
const REGION={sign0:[0,0,512,ROW],sign1:[0,104,512,ROW],leaf:[0,208,160,200],mat:[176,208,336,200]};
const finite=Number.isFinite;

function faceFrame(host,plan) {
  const q=plan?.elements?.[host];if(!q?.yard_face||!q.poly)return null;
  const [a,b]=q.yard_face,dx=b[0]-a[0],dz=b[1]-a[1],L=Math.hypot(dx,dz);
  let nx=-dz/L,nz=dx/L;const c=q.poly.reduce((s,p)=>[s[0]+p[0]/q.poly.length,s[1]+p[1]/q.poly.length],[0,0]);
  if((c[0]-a[0])*nx+(c[1]-a[1])*nz<0){nx=-nx;nz=-nz;}
  return {a,n:{x:nx,z:nz},depth:finite(q.verandaDepth)?q.verandaDepth:0};
}
// Pure placement: door anchor yaw points out of the door (exit facing), so the
// way in is its opposite. The wall is the host veranda's back wall (D7/D8).
export function doorSpecs(anchors,{plan=NQ_PLAN}={}) {
  const rows=[];
  const add=(id,anchor,host,sign,{leaf=false,mat=true,signY=2.62}={})=>{
    if(!anchor||!finite(anchor.x)||!finite(anchor.z)||!finite(anchor.yaw))return;
    const r=anchor.yaw*Math.PI/180,inward={x:-Math.sin(r),z:-Math.cos(r)},f=faceFrame(host,plan);
    let wall=.6;
    if(f){const s=(anchor.x-f.a[0])*f.n.x+(anchor.z-f.a[1])*f.n.z;wall=Math.max(0,Math.min(3,f.depth-s));}
    rows.push({id,host,sign,leaf,mat,signY,x:anchor.x,z:anchor.z,y:finite(anchor.y)?anchor.y:null,inward,wall});
  };
  add('L2',anchors?.namesakeClassrooms,anchors?.namesakeClassrooms?.host??'D8','sign0',{leaf:true});
  // L1 sits in a real 1.4 x 3.0 m bay opening of D7: the plaque goes above it.
  add('L1',anchors?.classroom,'D7','sign1',{leaf:true,signY:3.3});
  return rows;
}

function plaque(ctx,key) {
  // School red plaque with a gold rule; cream copy (contrast > 7:1).
  const [x,y,w,h]=REGION[key];
  ctx.fillStyle='#8f1d1d';ctx.fillRect(x,y,w,h);ctx.strokeStyle='#e4bb61';ctx.lineWidth=5;ctx.strokeRect(x+5,y+5,w-10,h-10);
  return {cx:x+w/2,y,maxW:w-36};
}
const BIG='700 36px "Be Vietnam Pro",sans-serif', SMALL='600 24px "Be Vietnam Pro",sans-serif';
function paintAtlas(ctx,lang) {
  ctx.clearRect(0,0,ATLAS,ATLAS_H);ctx.textAlign='center';ctx.textBaseline='top';
  {
    const p=plaque(ctx,'sign0');
    ctx.fillStyle='#fff3da';ctx.font=BIG;drawUiText(ctx,contentText(A2,'strings.entry',lang),p.cx,p.y+14,p.maxW);
    ctx.fillStyle='#f3d58e';ctx.font=SMALL;
    drawUiText(ctx,uiJoin(NAMES.namesakes.slice(1).map((n,i)=>contentText(NAMES,['namesakes',i+1,'name'],lang)),uiPlain(contentText(NAMES,'labels.listSep',lang))),p.cx,p.y+58,p.maxW);
  }
  {
    const p=plaque(ctx,'sign1');
    ctx.fillStyle='#fff3da';ctx.font=BIG;drawUiText(ctx,contentText(CLASS,'label',lang),p.cx,p.y+14,p.maxW);
    ctx.fillStyle='#f3d58e';ctx.font=SMALL;
    drawUiText(ctx,uiJoin([contentText(HALL,'strings.room11.line1',lang),contentText(HALL,'strings.room11.line3',lang)],' '),p.cx,p.y+58,p.maxW);
  }
  {
    // Lit open doorway: cream frame, warm room light fading to a darker floor.
    const [x,y,w,h]=REGION.leaf,g=ctx.createLinearGradient(0,y,0,y+h);
    g.addColorStop(0,'#ffe2a0');g.addColorStop(.7,'#f0b35a');g.addColorStop(1,'#9a5a26');
    ctx.fillStyle='#f4ead2';ctx.fillRect(x,y,w,h);ctx.fillStyle=g;ctx.fillRect(x+12,y+12,w-24,h-12);
  }
  {
    // Floor chevrons pointing into the door (texture +v = towards the wall).
    const [x,y,w,h]=REGION.mat;ctx.lineJoin='round';
    for(const k of [0,1]) {
      const cy=y+h*(.62-k*.36);ctx.beginPath();ctx.moveTo(x+w*.18,cy+h*.16);ctx.lineTo(x+w/2,cy-h*.12);ctx.lineTo(x+w*.82,cy+h*.16);
      ctx.strokeStyle='#3a1a08';ctx.lineWidth=34;ctx.stroke();ctx.strokeStyle='#ffd25a';ctx.lineWidth=20;ctx.stroke();
    }
  }
}

function uvRect(key) {const [x,y,w,h]=REGION[key];return [x/ATLAS,1-(y+h)/ATLAS_H,(x+w)/ATLAS,1-y/ATLAS_H];}
// Builds the merged quads. Exported for tests (no canvas or WebGL needed).
export function doorGeometry(specs,floorY) {
  const pos=[],uv=[],idx=[];
  const quad=(c,r,u,hw,hh,key)=>{
    const [u0,v0,u1,v1]=uvRect(key),b=pos.length/3;
    for(const [sx,sy,tu,tv] of [[-1,-1,u0,v0],[1,-1,u1,v0],[1,1,u1,v1],[-1,1,u0,v1]]) {
      pos.push(c.x+r.x*sx*hw+u.x*sy*hh,c.y+r.y*sx*hw+u.y*sy*hh,c.z+r.z*sx*hw+u.z*sy*hh);uv.push(tu,tv);
    }
    idx.push(b,b+1,b+2,b,b+2,b+3);
  };
  for(const s of specs) {
    const y=floorY(s),i=s.inward,right={x:-i.z,y:0,z:i.x},up={x:0,y:1,z:0},flat={x:i.x,y:0,z:i.z};
    const at=(d,h)=>({x:s.x+i.x*d,y:y+h,z:s.z+i.z*d});
    quad(at(s.wall-.07,s.signY),right,up,SIGN_W/2,SIGN_H/2,s.sign);
    if(s.leaf)quad(at(s.wall-.035,LEAF_H/2),right,up,LEAF_W/2,LEAF_H/2,'leaf');
    if(s.mat)quad(at(Math.max(0,s.wall-.65),.035),right,flat,MAT_W/2,MAT_D/2,'mat');
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(idx);
  g.computeBoundingSphere();return g;
}

export function createDoorSigns({anchors,lang='vi',surfaceY,groundY=SITE.groundY??2,plan=NQ_PLAN,createCanvas}={}) {
  const tracker=createTracker(),specs=doorSpecs(anchors,{plan});
  const floorY=s=>{
    if(finite(s.y))return s.y;
    const h=typeof surfaceY==='function'?surfaceY(s.x,s.z,groundY+1.2):NaN;
    return finite(h)?h:groundY;
  };
  const texture=canvasTexture({width:ATLAS,height:ATLAS_H,tracker,draw:ctx=>paintAtlas(ctx,lang),...(createCanvas?{createCanvas}:{})});
  const material=tracker.own(new THREE.MeshBasicMaterial({map:texture,alphaTest:.5,side:THREE.FrontSide,fog:true}));
  const geometry=tracker.own(doorGeometry(specs,floorY));
  const mesh=new THREE.Mesh(geometry,material);mesh.name='nq_door_signs';mesh.castShadow=false;mesh.receiveShadow=false;
  mesh.renderOrder=1;mesh.userData.nqDoorSigns=specs.map(s=>s.id);
  const group=new THREE.Group();group.name='nq_door_signs_root';group.add(mesh);
  let disposed=false;
  const ready=fontReady().then(()=>{if(disposed)return;paintAtlas(texture.image.getContext('2d'),lang);texture.needsUpdate=true;}).catch(()=>{});
  return {group,mesh,specs,ready,dispose(){if(disposed)return;disposed=true;group.removeFromParent();tracker.dispose();}};
}
