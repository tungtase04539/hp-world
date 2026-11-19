// HFH (owner 18/11/2026: "lên phòng không thấy gì"): the furnished NQ rooms are
// separate interior cells, so the open-world D7/D8 shells stay empty. Each room
// entry gets a cheap in-world hint instead of modelled interiors: a name plaque
// above the door, a lit "open doorway" leaf on the blank veranda wall and a floor
// chevron where walking in enters the room. One canvas atlas, one merged mesh,
// one draw call; every label is a content string.
// NQA34 (18/11/2026): the same mesh and atlas also carry the wayfinding plaques
// of the flower stalls, the class-photo corner and the school drum (two-sided
// board on posts + floor chevrons), so phones get no extra draw call or texture.
import * as THREE from 'three';
import A2_IMPORT from '../../../content/nq/rooms/hanh_lang_a2.json' with {type:'json'};
import HALL_IMPORT from '../../../content/nq/rooms/hanh_lang.json' with {type:'json'};
import WORLD_IMPORT from '../../../content/nq/world.json' with {type:'json'};
import NAMES_IMPORT from '../../../content/nq/namesakes.json' with {type:'json'};
import {contentTable,contentText,drawUiText,uiJoin,uiPlain} from '../../shared/ui_text.js';
import {canvasTexture,fontReady,createTracker} from '../kit.js';
import {NQ_PLAN} from '../../lm/thptnq_plan.js';
import {drumPose,r1Frame,r1At} from '../../lm/thptnq_r1_pose.js';
import {yardLayout} from '../yard/decor.js';
import {SITE} from '../site.js';
import ENTRIES_IMPORT from '../../../content/nq/entries.json' with {type:'json'}; // NQENTER1
const ENTRIES=contentTable(ENTRIES_IMPORT,'content/nq/entries.json');

const A2=contentTable(A2_IMPORT,'content/nq/rooms/hanh_lang_a2.json');
const HALL=contentTable(HALL_IMPORT,'content/nq/rooms/hanh_lang.json');
const WORLD=contentTable(WORLD_IMPORT,'content/nq/world.json');
const NAMES=contentTable(NAMES_IMPORT,'content/nq/namesakes.json');

export const SIGN_W=2.4, SIGN_H=.47, LEAF_W=1.3, LEAF_H=2.35, MAT_W=1.3, MAT_D=.9;
// Wayfinding board: same 4.94:1 shape as its 316 x 64 px atlas row.
export const SPOT_W=2.1, SPOT_H=.425, POST_W=.08;
// The atlas keeps its HFH size (512 x 408, no mipmaps = 835 584 bytes of RGBA):
// the plain leaf and chevron regions were narrowed to make room for three rows.
export const ATLAS_SIZE=Object.freeze({width:512,height:408});
const ATLAS=ATLAS_SIZE.width, ATLAS_H=ATLAS_SIZE.height, ROW=100;
// Atlas regions in pixels [x,y,w,h]: two door plaque rows, then leaf, chevrons,
// post colour and the three wayfinding rows. Regions never touch (4 px gutters).
// The stage D1 door keeps its ceremony backdrop and prompt (no plaque there).
export const REGION=Object.freeze({sign0:[0,0,512,ROW],sign1:[0,104,512,ROW],leaf:[0,208,64,200],mat:[68,208,124,140],post:[68,352,60,56],
  spot0:[196,208,316,64],spot1:[196,276,316,64],spot2:[196,344,316,64]});
const finite=Number.isFinite, DEG=Math.PI/180;

function faceFrame(host,plan) {
  const q=plan?.elements?.[host];if(!q?.yard_face||!q.poly)return null;
  const [a,b]=q.yard_face,dx=b[0]-a[0],dz=b[1]-a[1],L=Math.hypot(dx,dz);
  let nx=-dz/L,nz=dx/L;const c=q.poly.reduce((s,p)=>[s[0]+p[0]/q.poly.length,s[1]+p[1]/q.poly.length],[0,0]);
  if((c[0]-a[0])*nx+(c[1]-a[1])*nz<0){nx=-nx;nz=-nz;}
  return {a,n:{x:nx,z:nz},depth:finite(q.verandaDepth)?q.verandaDepth:0};
}
// Pure placement: door anchor yaw points out of the door (exit facing), so the
// way in is its opposite. The wall is the host veranda's back wall (D7/D8).
export const CARD_ONLY_ENTRIES=new Set(['gym','P24','P25','P26','P27','A2-1','A2-2']); // INTEG2: entries with no surveyed door opening (same list as tests/nqwin1_facades).
export function doorSpecs(anchors,{plan=NQ_PLAN,allRooms=false}={}) {
  const rows=[];
  // NQENTER1: retain the existing two plaque textures at their actual room doors.
  if(allRooms)anchors={...anchors,namesakeClassrooms:{...ENTRIES.rooms.find(r=>r.id==='P32').door,host:'D8'},classroom:ENTRIES.rooms.find(r=>r.id==='P11').door};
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
  // NQENTER1: reuse the existing lit doorway/chevron atlas for every entry.
  // Numbers/names are in the single nearest HUD prompt, with no per-door texture.
  if(allRooms){
    for(const s of rows){s.leaf=false;s.mat=false;}
    // INTEG2 (NQWIN2 merge): 40 of the 47 entries now stand at a surveyed glazed door of the campus shell, so the lit
    // doorway card would cover that door's glazing; only the seven entries without a built door keep the card.
    // The floor chevrons, the E/tap prompt and the entry itself are unchanged (tests/nq/integ2_door_cards.test.mjs).
    for(const room of ENTRIES.rooms){const a=room.door,r=a.yaw*DEG;rows.push({id:room.id,host:room.host,x:a.x,y:a.y,z:a.z,inward:{x:-Math.sin(r),z:-Math.cos(r)},wall:0,sign:null,leaf:CARD_ONLY_ENTRIES.has(room.id),mat:true});}
  }
  return rows;
}
// Wayfinding plaques by the real anchors. A yard prop's local frame is the one
// yard/decor.js builds with: +z out of its lettered front, +x to its right.
// x,z = centre of the two-sided board, boardY/postFrom = heights above the floor
// there, posts = lateral offsets along the board,
// mat = chevron centre and the way it points. Seasonal rows come last so the
// permanent ones stay drawn when the stalls are packed away.
export function spotSpecs({site=SITE,plan=NQ_PLAN,layout=yardLayout(site)}={}) {
  const rows=[];
  const prop=(id,sign,spot,{side,front,boardY,postFrom=0,posts=[0],mat,seasonal=false})=>{
    if(!spot||!finite(spot.x)||!finite(spot.z)||!finite(spot.yaw))return;
    const c=Math.cos(spot.yaw*DEG),s=Math.sin(spot.yaw*DEG),at=(x,z)=>({x:spot.x+x*c+z*s,z:spot.z-x*s+z*c});
    rows.push({id,sign,seasonal,...at(side,front),y:null,boardY,postFrom,posts,face:{x:s,z:c},
      mat:mat?{...at(mat[0],mat[1]),to:{x:-s*mat[2],z:-c*mat[2]}}:null});
  };
  // Photo frame (2 m wide, top bar at 2.71 m): header board on the frame posts.
  prop('photo','spot1',layout?.photo,{side:0,front:0,boardY:3.02,postFrom:2.7,posts:[-.92,.92],mat:[0,3.1,1]});
  try {
    // R1 drum stands in the D8 stair hall behind the ground veranda: the board
    // hangs in that bay's arch between the two pier capitals (7 cm clear each
    // side, 13 cm under the arch soffit), high enough to stay out of the camera's
    // view of the drum, reads from the yard and from the veranda, and the
    // chevrons end at the stand point.
    const host=(plan.elements??plan).D8,p=drumPose(plan),f=r1Frame(host),bays=host.bays??13,pier=host.pierWidth??1.15,bw=f.length/bays;
    const i=Math.max(0,Math.min(bays-1,Math.floor(p.local.u/bw))),edge=k=>Math.min(f.length-pier/2,Math.max(pier/2,k*bw));
    const [x,z]=r1At(f,(edge(i)+edge(i+1))/2,(host.pierDepth??.6)/2),n={x:f.n[0],z:f.n[1]},y=(plan.Y0??NQ_PLAN.Y0)+p.floorY;
    rows.push({id:'drum',sign:'spot2',seasonal:false,x,z,y,boardY:3.02,postFrom:3.5,posts:[-.6,.6],face:{x:-n.x,z:-n.z},
      mat:{x:p.standPoint.x-n.x*.55,z:p.standPoint.z-n.z*.55,y,to:n}});
  } catch { /* A plan without the D8/S9 survey simply has no drum plaque. */ }
  // Stall chevrons start beyond the greeter who stands 1.65 m in front of stall A.
  (layout?.stalls??[]).forEach((spot,k)=>prop('stall'+k,'spot0',spot,{side:0,front:0,boardY:3.2,postFrom:2.7,posts:[-.9,.9],mat:[0,2.7,1],seasonal:true}));
  return rows;
}

function plaque(ctx,key) {
  // School red plaque with a gold rule; cream copy (contrast > 7:1).
  const [x,y,w,h]=REGION[key];
  ctx.fillStyle='#8f1d1d';ctx.fillRect(x,y,w,h);ctx.strokeStyle='#e4bb61';ctx.lineWidth=5;ctx.strokeRect(x+5,y+5,w-10,h-10);
  return {cx:x+w/2,y,maxW:w-36};
}
const face=px=>'700 '+px+'px "Be Vietnam Pro",sans-serif';
const BIG=face(36), SMALL='600 24px "Be Vietnam Pro",sans-serif';
// One-line board copy: the largest bold size (36..22 px) that fits the row.
export function spotFontPx(ctx,text,maxW) {
  for(let px=36;px>22;px-=2){ctx.font=face(px);if(ctx.measureText(uiPlain(text)).width<=maxW)return px;}
  ctx.font=face(22);return 22;
}
export const SPOT_COPY=Object.freeze({spot0:'signs.stall',spot1:'signs.classPhoto',spot2:'signs.drum'});
function paintAtlas(ctx,lang) {
  ctx.clearRect(0,0,ATLAS,ATLAS_H);ctx.textAlign='center';ctx.textBaseline='top';
  {
    const p=plaque(ctx,'sign0');
    ctx.fillStyle='#fff3da';ctx.font=BIG;drawUiText(ctx,contentText(A2,'strings.entry',lang),p.cx,p.y+14,p.maxW);
    ctx.fillStyle='#f3d58e';ctx.font=SMALL;
    drawUiText(ctx,uiJoin(NAMES.namesakes.slice(1).map((n,i)=>contentText(NAMES,['namesakes',i+1,'name'],lang)),uiPlain(contentText(NAMES,'labels.listSep',lang))),p.cx,p.y+58,p.maxW);
  }
  {
    // L1 opens the corridor that leads to classroom 11: the plaque says so (NQA34).
    const p=plaque(ctx,'sign1');
    ctx.fillStyle='#fff3da';ctx.font=BIG;drawUiText(ctx,contentText(WORLD,'signs.l1',lang),p.cx,p.y+14,p.maxW);
    ctx.fillStyle='#f3d58e';ctx.font=SMALL;
    drawUiText(ctx,uiJoin([contentText(HALL,'strings.room11.line1',lang),contentText(HALL,'strings.room11.line3',lang)],' '),p.cx,p.y+58,p.maxW);
  }
  {
    // Lit open doorway: cream frame, warm room light fading to a darker floor.
    const [x,y,w,h]=REGION.leaf,g=ctx.createLinearGradient(0,y,0,y+h);
    g.addColorStop(0,'#ffe2a0');g.addColorStop(.7,'#f0b35a');g.addColorStop(1,'#9a5a26');
    ctx.fillStyle='#f4ead2';ctx.fillRect(x,y,w,h);ctx.fillStyle=g;ctx.fillRect(x+5,y+12,w-10,h-12);
  }
  {
    // Floor chevrons pointing into the door (texture +v = towards the wall).
    const [x,y,w,h]=REGION.mat;ctx.lineJoin='round';
    for(const k of [0,1]) {
      const cy=y+h*(.66-k*.38);ctx.beginPath();ctx.moveTo(x+w*.17,cy+h*.19);ctx.lineTo(x+w/2,cy-h*.15);ctx.lineTo(x+w*.83,cy+h*.19);
      ctx.strokeStyle='#3a1a08';ctx.lineWidth=24;ctx.stroke();ctx.strokeStyle='#ffd25a';ctx.lineWidth=14;ctx.stroke();
    }
  }
  {
    // Board posts: plaque red with a gold collar under the board.
    const [x,y,w,h]=REGION.post;ctx.fillStyle='#7a1717';ctx.fillRect(x,y,w,h);ctx.fillStyle='#e4bb61';ctx.fillRect(x,y,w,5);
  }
  ctx.textBaseline='middle';
  for(const key of Object.keys(SPOT_COPY)) {
    const p=plaque(ctx,key),text=contentText(WORLD,SPOT_COPY[key],lang);
    ctx.fillStyle='#fff3da';spotFontPx(ctx,text,p.maxW);drawUiText(ctx,text,p.cx,p.y+REGION[key][3]/2+2,p.maxW);
  }
}

function uvRect(key) {const [x,y,w,h]=REGION[key];return [x/ATLAS,1-(y+h)/ATLAS_H,(x+w)/ATLAS,1-y/ATLAS_H];}
// Builds the merged quads. Exported for tests (no canvas or WebGL needed).
// floorY(spec,x,z) is the walkable height under a point of that spec. Door rows
// come first, then permanent spots, then seasonal spots (see createDoorSigns).
export function doorGeometry(specs,floorY,spots=[]) {
  const pos=[],uv=[],idx=[];
  const quad=(c,r,u,hw,hh,key)=>{
    const [u0,v0,u1,v1]=uvRect(key),b=pos.length/3;
    for(const [sx,sy,tu,tv] of [[-1,-1,u0,v0],[1,-1,u1,v0],[1,1,u1,v1],[-1,1,u0,v1]]) {
      pos.push(c.x+r.x*sx*hw+u.x*sy*hh,c.y+r.y*sx*hw+u.y*sy*hh,c.z+r.z*sx*hw+u.z*sy*hh);uv.push(tu,tv);
    }
    idx.push(b,b+1,b+2,b,b+2,b+3);
  };
  const up={x:0,y:1,z:0};
  for(const s of specs) {
    const y=floorY(s,s.x,s.z),i=s.inward,right={x:-i.z,y:0,z:i.x},flat={x:i.x,y:0,z:i.z};
    const at=(d,h)=>({x:s.x+i.x*d,y:y+h,z:s.z+i.z*d});
    // NQWIN2: L1/P11 and L2 now have surveyed glazed screens and atlas
    // number plates. Drop both old over-door plaques and cream leaf pictures;
    // retain floor chevrons and all unrelated yard wayfinding.
    const replaced=s.id==='L1'||s.id==='L2';
    if(s.sign&&!replaced)quad(at(s.wall-.07,s.signY),right,up,SIGN_W/2,SIGN_H/2,s.sign);
    if(s.leaf&&!replaced)quad(at(s.wall-.035,LEAF_H/2),right,up,LEAF_W/2,LEAF_H/2,'leaf');
    if(s.mat) {
      // NQA34: the whole mat lies outside the wall plane (the L1 anchor is in its
      // bay opening, so half the chevrons were behind the doorway leaf) and rests
      // on the paving under its own centre, not on the height under the anchor.
      const d=s.wall-MAT_D/2-.14,m={x:s.x+i.x*d,z:s.z+i.z*d};
      quad({...m,y:Math.max(y,floorY(s,m.x,m.z))+.05},right,flat,MAT_W/2,MAT_D/2,'mat');
    }
  }
  const doorIndices=idx.length;let permanentIndices=doorIndices;
  for(const s of [...spots.filter(s=>!s.seasonal),...spots.filter(s=>s.seasonal)]) {
    const y=floorY(s,s.x,s.z),n=s.face,right={x:n.z,y:0,z:-n.x},left={x:-n.z,y:0,z:n.x},front={x:n.x,y:0,z:n.z},back={x:-n.x,y:0,z:-n.z};
    const centre=d=>({x:s.x+n.x*d,y:y+s.boardY,z:s.z+n.z*d});
    // Two faces 4 cm apart: the copy reads the right way round from both sides.
    quad(centre(.02),right,up,SPOT_W/2,SPOT_H/2,s.sign);quad(centre(-.02),left,up,SPOT_W/2,SPOT_H/2,s.sign);
    // Posts stand under the board (postFrom below it) or hang it (postFrom above).
    const above=s.postFrom>s.boardY,edge=s.boardY+(above?SPOT_H/2:-SPOT_H/2),h=Math.abs(s.postFrom-edge);
    if(h>.01)for(const offset of s.posts) {
      const px=s.x+right.x*offset,pz=s.z+right.z*offset,py=y+(s.postFrom+edge)/2;
      for(const [normal,along] of [[front,right],[back,left],[right,back],[left,front]])
        quad({x:px+normal.x*POST_W/2,y:py,z:pz+normal.z*POST_W/2},along,up,POST_W/2,h/2,'post');
    }
    if(s.mat) {
      const t=s.mat.to,my=finite(s.mat.y)?s.mat.y:floorY(s,s.mat.x,s.mat.z);
      quad({x:s.mat.x,y:my+.05,z:s.mat.z},{x:-t.z,y:0,z:t.x},{x:t.x,y:0,z:t.z},MAT_W/2,MAT_D/2,'mat');
    }
    if(!s.seasonal)permanentIndices=idx.length;
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(idx);
  g.computeBoundingSphere();g.userData.nqSignRanges={doors:doorIndices,permanent:permanentIndices,all:idx.length};return g;
}

// seasonal(): are the flower stalls out (ceremony decor window)? Their plaques
// follow through the draw range of the one mesh, never through a second object.
export function createDoorSigns({anchors,lang='vi',surfaceY,groundY=SITE.groundY??2,plan=NQ_PLAN,createCanvas,spots=spotSpecs({plan}),seasonal=()=>true,allRooms=false}={}) {
  const tracker=createTracker(),specs=doorSpecs(anchors,{plan,allRooms});
  const floorY=(s,x=s.x,z=s.z)=>{
    if(finite(s.y))return s.y;
    const h=typeof surfaceY==='function'?surfaceY(x,z,groundY+1.2):NaN;
    return finite(h)?h:groundY;
  };
  // NQMISC2: a callable locale repaints the existing atlas only when it changes.
  const language=()=>typeof lang==='function'?lang():lang;
  let painted=language();
  const texture=canvasTexture({width:ATLAS,height:ATLAS_H,tracker,draw:ctx=>paintAtlas(ctx,painted),...(createCanvas?{createCanvas}:{})});
  const material=tracker.own(new THREE.MeshBasicMaterial({map:texture,alphaTest:.5,side:THREE.FrontSide,fog:true}));
  const geometry=tracker.own(doorGeometry(specs,floorY,spots)),ranges=geometry.userData.nqSignRanges;
  const mesh=new THREE.Mesh(geometry,material);mesh.name='nq_door_signs';mesh.castShadow=false;mesh.receiveShadow=false;
  mesh.renderOrder=1;mesh.userData.nqDoorSigns=specs.map(s=>s.id);mesh.userData.nqSpotSigns=spots.map(s=>s.id);
  let shown=null,disposed=false;
  const sync=()=>{if(disposed)return;const next=language();if(next!==painted){painted=next;paintAtlas(texture.image.getContext('2d'),painted);texture.needsUpdate=true;}let on=true;try{on=!!seasonal();}catch{on=true;}if(on===shown)return;shown=on;geometry.setDrawRange(0,on?ranges.all:ranges.permanent);};
  // Runs just before this mesh is drawn: the draw range is read after it.
  mesh.onBeforeRender=sync;sync();
  const group=new THREE.Group();group.name='nq_door_signs_root';group.add(mesh);
  const repaint=()=>{if(disposed)return;painted=language();paintAtlas(texture.image.getContext('2d'),painted);texture.needsUpdate=true;},ready=fontReady(repaint).then(repaint).catch(()=>{});
  return {group,mesh,specs,spots,ready,sync,textureBytes:()=>texture.image.width*texture.image.height*4,dispose(){if(disposed)return;disposed=true;group.removeFromParent();tracker.dispose();}};
}
