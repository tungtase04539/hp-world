// B2 massing. All world positions come from the generated v2b plan.
import {buildCampusDetail} from './thptnq_detail.js';
import {buildDrumR1,buildS9Rails,s9Layout} from './thptnq_r1.js';
import {finishCampusMesh} from './thptnq_mesh.js';
import {NQ_PLAN} from './thptnq_plan.js';
import {HI,flagpole,holePoly,terraceWalls,material as campusSourceMaterial} from './kit.js';
import {TIER} from '../device.js';
import {NQ_OPENINGS,campusOpeningMaterials,openingColourUV,openingAtlasUV,openingTransomY,campusColourUV,campusPavingMaterial,lightCampusPaving,campusPanelUV,GATE_DESIGNS,GATE_OPEN_DEG,gateLeafUV,gateRailHeight,gateBarX,gateBarBottom,gateKnuckleHeight} from './thptnq_campus_materials.js';
import {add,sub,mul,dot,unit,centre,signedArea,inside,clip,triangles,difference,basis,at,uv,rect} from './thptnq_geometry.js';
import {openingRoom,roomSpacePlan,roomSpaceUV,recordOpeningNight} from './thptnq_campus_materials.js'; // NQROOMS3

const E=NQ_PLAN.elements,LOT=NQ_PLAN.lot;
const C={wall:0xf0d796,trim:0xf3edda,roof:0xd29f91,green:0x275a49,iron:0x303b32,red:0x924c42,paving:0xb2b0a5};
export function campusPlan(){return {...NQ_PLAN,yard:{poly:E.Y1.poly,court:{width:14.68,length:27.06,lineWidth:.05}},clock:{...E.C1,eave:E.D6.eave},pole:E.F1};}
export function campusFeature(B,id,kind,draw,measurements={}){
  const before=new Map([...B.bufs].map(([key,b])=>[key,b.i.length]));
  draw();const ranges=[];
  for(const [key,b]of B.bufs){const start=before.get(key)||0;if(b.i.length>start)ranges.push({key,start,count:b.i.length-start});}
  const f={id,kind,ranges,...Object.fromEntries(Object.entries(measurements).filter(([,v])=>v!==undefined))};(B.nqCampusFeatures||=[]).push(f);return f;
}
const wallRing=P=>signedArea(P)<0?P:P.slice().reverse();
const frameOf=q=>{let P=q.yard_face??[q.poly[0],q.poly[1]],f=basis(...P);if(q.yard_face&&uv(f,centre(q.poly))[1]>0)f=basis(P[1],P[0]);return f;};
const boxOf=P=>({u0:Math.min(...P.map(p=>p[0])),u1:Math.max(...P.map(p=>p[0])),v0:Math.min(...P.map(p=>p[1])),v1:Math.max(...P.map(p=>p[1]))});
const point=p=>({x:p[0],z:p[1]});

// NQFENCE1: complete lot boundary, derived from the surveyed polygon. Street
// panels and both gate assemblies keep their existing planes and openings.
export function campusBoundaryPlan(){
  const ring=wallRing(LOT),segments=[],joins=[];
  for(let edge=0;edge<ring.length;edge++){
    const a=ring[edge],b=ring[(edge+1)%ring.length],f=basis(a,b),cuts=[];
    for(const id of ['W1','W2','W3','G1','G2']){
      const q=E[id],P=q.line??q.poly,vs=P.map(p=>uv(f,p));
      if(Math.max(...vs.map(p=>Math.abs(p[1])))>2)continue;
      const lo=Math.max(0,Math.min(...vs.map(p=>p[0]))),hi=Math.min(f.L,Math.max(...vs.map(p=>p[0])));
      if(hi<=lo)continue;
      cuts.push({lo,hi,id,kind:q.kind==='gate'?'gate':'retained-fence'});
      for(const u of [lo,hi]){
        // A panel crossing a lot vertex is continuous there, not an end.
        if(u===0&&Math.min(...vs.map(p=>p[0]))<-.01||u===f.L&&Math.max(...vs.map(p=>p[0]))>f.L+.01)continue;
        const nearest=P.reduce((best,p)=>Math.abs(uv(f,p)[0]-u)<Math.abs(uv(f,best)[0]-u)?p:best,P[0]);
        if(Math.abs(uv(f,nearest)[1])>.28)joins.push({id:id+'_'+edge+'_'+u,a:at(f,u,-.34),b:nearest});
      }
    }
    cuts.sort((a,b)=>a.lo-b.lo);let u=0;
    for(const c of cuts){if(c.lo>u+.001)segments.push({edge,f,lo:u,hi:c.lo,kind:'boundary-wall'});segments.push({edge,f,...c});u=Math.max(u,c.hi);}
    if(u<f.L-.001)segments.push({edge,f,lo:u,hi:f.L,kind:'boundary-wall'});
  }
  return {height:2.6,thickness:.24,inset:.34,segments,joins};
}

export function buildCampus(k,{atlas,louvres}){
  k.frame(0,0,0,NQ_PLAN.Y0);
  // NQFINAL: closed window cards also close views from inside the shell.
  louvres=louvres.clone();louvres.side=k.THREE.DoubleSide;
  const B=k.builder();B.custom.set('nq_paving',{m:campusPavingMaterial(k.THREE),tile:1,raw:false});B.custom.set('sign_thptnq',{m:atlas,tile:1,raw:true});B.custom.set('nq_louvres',{m:louvres,tile:.5,raw:false});
  // NQWIN1
  const openingMats=campusOpeningMaterials(k.THREE);
  B.custom.set('nq_opening_frames',{m:openingMats.frame,tile:1,raw:true});
  if(k.world.facadeMats&&!k.world.facadeMats.includes(openingMats.frame))k.world.facadeMats.push(openingMats.frame);
  lightCampusPaving(B.custom.get('nq_paving').m,k.THREE,NQ_PLAN);
  // NQCAM3: private stucco keeps the existing batch, including worker/cache hydration. Other landmarks keep their material.
  const pierStucco=campusSourceMaterial('stucco').clone();
  // NQFINAL: the same closed masonry shell is visible through its doors from
  // both sides. This is campus-local and survives worker material hydration.
  pierStucco.side=k.THREE.DoubleSide;
  B.custom.set('stucco',{m:pierStucco,tile:4,raw:false});
  // The ground renderer has a 5 cm skin. Keep ground objects seated on the
  // paving without changing the surveyed elevations of eaves or podium.
  const boundaryPoint=p=>{
    let inside=false,best={d:Infinity};
    for(let i=0,j=LOT.length-1;i<LOT.length;j=i++){
      const a=LOT[j],b=LOT[i],v=sub(b,a),t=Math.max(0,Math.min(1,dot(sub(p,a),v)/dot(v,v))),q=add(a,mul(v,t)),d=Math.hypot(...sub(p,q));
      if(d<best.d)best={d,q};
      if((a[1]>p[1])!==(b[1]>p[1])&&p[0]<(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])+a[0])inside=!inside;
    }
    return !inside&&best.d<.07?add(best.q,mul(unit(sub(centre(LOT),best.q)),.001)):p;
  };
  const emit=B._emitFlat;
  B._emitFlat=function(W,n,uvs){
    const card=this.nqFlagCard&&this.mk==='flat'&&this.c[0]>.5&&this.c[1]<.08&&this.c[2]<.08;
    const seated=W.map(p=>{if(card)p=p.map((v,i)=>v+n[i]*.002);const q=boundaryPoint([p[0],p[2]]);return [q[0],Math.abs(p[1]-NQ_PLAN.Y0)<1e-7?p[1]+.04:p[1],q[1]];});
    const a=seated[1].map((v,i)=>v-seated[0][i]),b=seated[2].map((v,i)=>v-seated[0][i]),nn=[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
    if(Math.hypot(...nn)<1e-10)return this;
    const flip=nn.reduce((s,v,i)=>s+v*n[i],0)<0;
    return emit.call(this,flip?seated.reverse():seated,n,uvs?(flip?uvs.slice().reverse():uvs):(this.campusUV?seated.map(()=>this.campusUV):null));
  };
  const footprints={},doors={},surfaces=[],stairs=[],buildingInfo={},treeInfo=[];
  // NQCOLLIDE3: independent player data; ordinary 2D footprints stay unchanged.
  const playerSolids=[];
  const playerSolid=(id,ring,y0,y1,extra={})=>{if(ring.length>=3&&Math.abs(signedArea(ring))>1e-8)playerSolids.push({id,ring,y0,y1,...extra});};
  const originalSolid=k.solid;let solidCount=0;k.solid=(ring,...args)=>{solidCount++;const R=ring.map(boundaryPoint);if(args[0]>3&&R.some((p,i)=>Math.hypot(...sub(p,R[(i+1)%R.length]))>1.3))playerSolid('wall',R,0,args[0]);return originalSolid(R,...args);};
  const feature=(id,kind,draw,meta={})=>{
    const start=solidCount,f=campusFeature(B,id,kind,draw,meta);
    f.solidStart=start;f.solidCount=solidCount-start;return f;
  };
  const flat=(P,y,colour=C.paving,mat='stucco')=>B.mat(mat).color(colour).flatPoly(P,y);
  const material=B.mat;B.mat=function(...args){this.campusUV=null;return material.apply(this,args);};
  const colour=name=>{B.mat('sign_thptnq').color(0xffffff);B.campusUV=campusColourUV(name);return B;};
  const panel=(x0,y0,x1,y1,z=0)=>B.quad([x0,y0,z],[x1,y0,z],[x1,y1,z],[x0,y1,z]);
  const windowPanel=(x0,y0,x1,y1,z=.012,cell=0)=>{B.mat('nq_louvres').color(0xffffff);B.quad([x0,y0,z],[x1,y0,z],[x1,y1,z],[x0,y1,z],campusPanelUV(cell));};
  const stripSolid=(f,u0,u1,v0,v1,h)=>{if(u1-u0>.001&&v1-v0>.001)k.solid(rect(f,u0,u1,v0,v1),h,{local:false});};
  // Both portal elevations and the street archivolt are real geometry.
  function portal(L,H,hole,depth,wall=C.wall,trim=C.trim){
    B.mat('stucco').color(wall).wall(L,0,H,[hole],{depth,revealColor:trim});
    B.push().translate(L,0,-depth).rotateY(Math.PI);B.mat('stucco').color(wall).wall(L,0,H,[{...hole,u0:L-hole.u1,u1:L-hole.u0}],{depth:0});B.pop();
    B.mat('stucco').color(trim);const arc=holePoly(hole).slice(2);
    for(let i=1;i<arc.length;i++){const a=arc[i-1],b=arc[i];B.quad([a[0],a[1],-depth-.012],[b[0],b[1],-depth-.012],[b[0],b[1]+.12,-depth-.012],[a[0],a[1]+.12,-depth-.012]);}
  }
  // ceiling: underside of the soffit/roof above this floor (local m) for the
  // player camera (js/cam_volumes.js); open-air surfaces leave it out.
  // NQCAM2: camera-only roofs {ring,y0,y1,cover,under} (local m). Every roof stops the boom; `cover` = people walk
  // under it in the open (gate, bike shed, canopy) so it is also a ceiling; `under` = the camera lowers its pitch to
  // pass beneath it (main and side gate arches) instead of cutting the boom.
  const camWalls=[],camRoofs=[];
  const stairCameras=[]; // STAIRCAM1: enclosed halls, including the open approach. Camera data only.
  const stairCameraWalls=[]; // STAIRCAM1: INTEG1's six side returns, appended after the original camera records.
  function surface(id,P,y,{solidBelow=false,frame,rows,ceiling,walls}={}){
    P=P.map(boundaryPoint);const f=frame??basis(P[0],P[1]),b=boxOf(P.map(p=>uv(f,p)));
    const t=k.terrace({id,kind:'straight',frame:{ox:f.a[0],oz:f.a[1],th:Math.atan2(f.n[0],f.n[1]),y0:0},ring:P,u0:b.u0,u1:b.u1,rows:rows??[{d0:b.v0,d1:b.v1,y}],stairs:[],solidBelow,...(Number.isFinite(ceiling)?{ceiling}:{}),...(walls?{walls}:{})});
    surfaces.push({id,poly:P,y});return t;
  }
  function prism(P,y0,y1,colour,{top=true}={}){
    B.mat('stucco').color(colour);const R=wallRing(P);
    for(let i=0;i<R.length;i++){const a=R[i],b=R[(i+1)%R.length];B.quad([a[0],y0,a[1]],[b[0],y0,b[1]],[b[0],y1,b[1]],[a[0],y1,a[1]]);}
    if(top)flat(P,y1,colour);
  }
  function wallEdge(a,b,H,{holes=[],collisionHoles=holes,colour=C.wall,collision=true,exterior=null,joinOnly=false}={}){
    if(exterior){
      const v=sub(b,a),L=Math.hypot(...v),cross=(a,b)=>a[0]*b[1]-a[1]*b[0],ts=[0,1],others=['D6','D7','D8','J1','J2'].filter(id=>id!==exterior).map(id=>E[id].poly);
      for(const P of others)for(let i=0;i<P.length;i++){const c=P[i],w=sub(P[(i+1)%P.length],c),den=cross(v,w);if(Math.abs(den)<1e-8)continue;const t=cross(sub(c,a),w)/den,u=cross(sub(c,a),v)/den;if(t>0&&t<1&&u>=-.001&&u<=1.001)ts.push(t);}
      const near=(p,P)=>P.some((a,i)=>{const b=P[(i+1)%P.length],w=sub(b,a),t=Math.max(0,Math.min(1,dot(sub(p,a),w)/dot(w,w)));return Math.hypot(...sub(p,add(a,mul(w,t))))<.03;});
      ts.sort((a,b)=>a-b);for(let i=1;i<ts.length;i++){
        const t0=ts[i-1],t1=ts[i];if((t1-t0)*L<.01)continue;const m=add(a,mul(v,(t0+t1)/2));
        const adjoining=['D6','D7','D8','J1','J2'].filter(id=>id!==exterior&&(inside(m,E[id].poly)||near(m,E[id].poly)));
        if(adjoining.length){
          // NQFINAL: a lower neighbouring wing hides only the lower wall.
          const low=Math.max(...adjoining.map(id=>E[id].eave)),aa=add(a,mul(v,t0)),bb=add(a,mul(v,t1));
          if(low<H-.001)B.mat('stucco').color(colour).quad([aa[0],low-.22,aa[1]],[bb[0],low-.22,bb[1]],[bb[0],H,bb[1]],[aa[0],H,aa[1]]);
          continue;
        }
        if(joinOnly)continue;
        wallEdge(add(a,mul(v,t0)),add(a,mul(v,t1)),H,{holes:holes.map(h=>({...h,u0:Math.max(0,h.u0-t0*L),u1:Math.min((t1-t0)*L,h.u1-t0*L)})).filter(h=>h.u1>h.u0),colour,collision});
      }return basis(a,b);
    }
    const f=basis(a,b);B.push();B.onWall(a,b);B.mat('stucco').color(colour);
    // NQWIN2: phone rectangular service/rear bays bake the recess into the
    // opaque shutter/glass tile. The surveyed veranda/clock arches keep real
    // cutouts and 22.5 cm reveals on every tier. Collision holes are unchanged.
    const visibleHoles=HI?holes:holes.filter(h=>!h.nqwin1||h.arch||h.flushSurround||h.roomGlass||h.door||['D2','D3','D6'].includes(h.host)); // NQROOMS2
    if(!HI&&visibleHoles.length&&visibleHoles.every(h=>!h.arch)){
      // NQWIN2: aligned street shutters need only horizontal wall bands and
      // the piers between them, avoiding long triangulation bridges per hole.
      const ys=[...new Set([0,H,...visibleHoles.flatMap(h=>[h.v0,h.v1])])].sort((a,b)=>a-b);
      for(let j=1;j<ys.length;j++){
        const y0=ys[j-1],y1=ys[j],mid=(y0+y1)/2;let x=0;
        for(const h of visibleHoles.filter(h=>h.v0<mid&&h.v1>mid).sort((a,b)=>a.u0-b.u0)){
          if(h.u0>x)panel(x,y0,h.u0,y1);x=Math.max(x,h.u1);
        }
        if(x<f.L)panel(x,y0,f.L,y1);
      }
    }else B.wall(f.L,0,H,visibleHoles.map(h=>({...h,depth:h.nqwin1?h.depth:(HI?.18:0),cap:false})),{depth:HI?.18:0,revealColor:C.trim});
    if(collision){const ground=collisionHoles.filter(h=>h.v0<=.05).sort((a,b)=>a.u0-b.u0);let x=0;
      for(const h of ground){stripSolid(f,x,h.u0,-.18,0,H);x=h.u1;}stripSolid(f,x,f.L,-.18,0,H);
      // The player strip leaves the doorway open full height. The camera also
      // needs the wall above it (lintel, upper storey), except upper openings.
      // NQCAM2: a plain door (≤ 2 m wide) is closed for the camera over its full height: the boom no longer shoots
      // through each doorway into the empty shell and back. Wide stair/arch openings and passages stay open.
      for(const h of ground){
        let spans=[[h.u1-h.u0<=2&&!h.passage?0:h.v1,H]];
        for(const o of collisionHoles)if(o.v0>.05&&o.u0<h.u1&&o.u1>h.u0)spans=spans.flatMap(([y0,y1])=>[[y0,Math.min(y1,o.v0)],[Math.max(y0,o.v1),y1]]);
        for(const [y0,y1]of spans)if(y1-y0>.05&&h.u1-h.u0>.001)camWalls.push({ring:rect(f,h.u0,h.u1,-.18,0),y0,y1});
      }
    }B.pop();return f;
  }
  // NQWIN2: all opening parts share one campus-wide opaque atlas batch.
  const openingRecords=[];
  const winPaint=i=>{B.mat('nq_opening_frames').color(0xffffff);B.campusUV=openingColourUV(i);return B;};
  // NQWIN2: a sealed atlas quad replaces each cell/leaf collection. Ranges for
  // glass/backing/frame deliberately alias that same emitted quad for audits.
  function glazedOpening(o){
    o={depth:NQ_OPENINGS.reveal,roomDepth:4.7,lit:((o.room||o.bay)+o.row)%2===0,furnished:false,...o};
    // NQROOMS2: physically separated atlas layers create parallax with no
    // renderer hook, per-room mesh, material or per-frame builder work.
    o.roomView=o.type==='shutter'||o.corridor?null:openingRoom({...o,room:o.roomNumber??o.room},E); // D6CORE1: yard windows look into the real corridor.
    // NQROOMS3: all apertures share the room's night state, including D6's corridor.
    if(o.roomView)o.lit=o.roomView.seed%2===0;
    else if(o.type==='shutter')o.lit=false; // Closed timber does not expose a separately lit room.
    o.roomSample=o.roomView?{id:o.roomView.roomId,type:o.roomView.type}:o.corridor?{id:o.facade.startsWith('stair')?'D6-stair':'D6-corridor-'+o.row,type:o.facade.startsWith('stair')?'stair':'corridor'}:null;
    if(o.corridor)o.lit=o.row%2===0;
    o.rise=o.arch?o.rise??(o.u1-o.u0)*NQ_OPENINGS.archRatio:0;
    const spring=o.v1-o.rise,z=!HI&&!o.arch?(o.flushSurround||o.roomView?-.001:.009):-o.depth,w=o.u1-o.u0,leaves=[];
    o.planeZ=z;o.revealMode=!HI&&!o.arch&&!o.flushSurround?'atlas':'cut';
    if(o.roomView)o.revealMode='cut'; // NQROOMS2
    const frameColour=!HI&&o.host==='D6'?[1,2.8,2.3]:0xffffff; // NQROOMS2 C: shaded clock facade, same atlas and draw call.
    // Lot-edge tiles sit 1 mm inside a real cutout; an outward overlay would
    // be clamped behind the street wall and disappear on phone tiers.
    const f=feature(o.id,'glazed-opening',()=>{
      const base=feature(o.id+'_glass','opening-glass',()=>{
        B.mat('nq_opening_frames').color(frameColour);
        B.quad([o.u0,o.v0,z],[o.u1,o.v0,z],[o.u1,o.v1,z],[o.u0,o.v1,z],openingAtlasUV(o));
      },{interior:'opaque-atlas',sealed:true});
      for(const [suffix,kind]of [['frame','opening-frame'],['backing','opening-backing']])B.nqCampusFeatures.push({id:o.id+'_'+suffix,kind,ranges:base.ranges,interior:'opaque-atlas',closed:true,lit:o.lit});
      // NQROOMS3: room faces are emitted once after the complete opening catalogue.
      if(o.room)B.nqCampusFeatures.push({id:o.id+'_plate',kind:'opening-plate',ranges:base.ranges,room:o.room,door:o.door,atlas:true});
      // At most one ajar group per opening, also on T1. It opens toward the
      // veranda so the opaque room term cannot hide it. Entry collision and
      // NQENTER anchors/clear-width records remain the original authority.
      // INTEG2: a door leaf standing 90 degrees out of the wall reaches 0.49 m into the veranda, and the production camera's near plane cut
      // through it at every classroom door (NQCAM2 veranda walks: 46-72 clipped frames per walk, limit 8). The leaf is hooked fully open
      // instead: folded 180 degrees flat inside the reveal, still 12 mm in front of the screen and still clear of the 1.4 m doorway.
      // Only screens with a side light at least one leaf wide can host the folded leaf (the D7/D8 veranda arch-doors); narrow
      // doors without side lights (D1 entries, D4, D6, gate lodges) keep NQWIN2's 90 degree leaf, which would otherwise end up inside the wall.
      const doorClear=o.clearDoor??NQ_OPENINGS.clearDoor,folded=!!o.door&&(o.u1-o.u0-doorClear)/2>=doorClear/2;
      const turn=o.flushSurround?0:o.door?(folded?180:90):((o.room||o.bay)+o.row)%3===0?40:0;
      if(turn){
        const x0=o.door?(o.u0+o.u1-(o.clearDoor??NQ_OPENINGS.clearDoor))/2:o.u0+.05,x1=x0+(o.door?(o.clearDoor??NQ_OPENINGS.clearDoor)/2:w/4),y0=o.v0+.04,y1=openingTransomY(o)-.025;
        // NQROOMS2 D: narrow doors swing into the room, behind the jamb.
        // Their decorative leaf can no longer occupy the veranda walking line.
        const inward=o.door&&!folded,leafZ=inward?Math.min(z-.02,-.03):z+.012;
        const l={x0,x1,y0,y1,pivot:x0,turn,side:inward?1:-1,planeZ:leafZ,door:!!o.door,shutter:o.type==='shutter'};leaves.push(l);
        feature(o.id+'_leaf','opening-leaf',()=>{
          B.push().translate(x0,0,leafZ).rotateY(l.side*turn*Math.PI/180).mat('nq_opening_frames').color(frameColour);
          B.quad([0,y0,0],[x1-x0,y0,0],[x1-x0,y1,0],[0,y1,0],openingAtlasUV(o,{leaf:true}));B.pop();
        });
      }
      // True 5 cm structural returns only at T2/3; fine bars stay in the map.
      if(HI&&o.arch)feature(o.id+'_depth','opening-depth',()=>{
        winPaint(0);for(const x of [o.u0+.035,o.u1-.035])B.quad([x,o.v0,z+.05],[x,o.v0,z],[x,spring,z],[x,spring,z+.05]);
      });
      const surround=feature(o.id+'_surround','opening-surround',()=>{
        // White jambs are the actual wall reveal. The clock's white crown
        // remains real geometry so its tall silhouette reads from the yard.
        winPaint(1);
        if(o.type==='tall-arch'){
          const arc=holePoly(o).slice(2);for(let i=1;i<arc.length;i++){const a=arc[i-1],b=arc[i];B.quad([a[0],a[1],.015],[b[0],b[1],.015],[b[0],b[1]+.16,.015],[a[0],a[1]+.16,.015]);}
          B.box((o.u0+o.u1)/2,o.v1+.07,.045,.20,.28,.07,{skip:['bottom']});
        }else if(HI)B.quad([o.u0,o.v0-.035,.018],[o.u1,o.v0-.035,.018],[o.u1,o.v0,z],[o.u0,o.v0,z]);
      });
      if(!surround.ranges.length){surround.ranges=base.ranges;surround.atlas=true;}
    },{...o,leaves,clearWidth:o.door?(o.clearDoor??NQ_OPENINGS.clearDoor):0,glass:true,backing:true,interior:'opaque-atlas',frameDepth:HI&&o.arch?.05:0});
    openingRecords.push(f);return f;
  }
  function wideArchedScreen(o){return glazedOpening({...o,type:'wide-arch',arch:'seg',door:false});}
  function archedDoorScreen(o){return glazedOpening({...o,type:'arch-door',arch:'seg',door:true});}
  function tallArchedWindow(o){return glazedOpening({...o,type:'tall-arch',arch:'seg',door:false});}
  function rectangularShutter(o){return glazedOpening({...o,type:'shutter',arch:undefined,door:false});}
  function rectangularGlazing(o){return glazedOpening({...o,type:o.door?'rect-door':'rect-glass',arch:undefined});}
  function verandaOpenings(q,rf,bays,upper,eave,legacyHoles){
    const rule=NQ_OPENINGS[q.id],bw=rf.L/bays,holes=[],specs=[];
    for(let row=0;row<2;row++)for(let bay=0;bay<bays;bay++){
      if(rule.stairs.includes(bay)){holes.push(...legacyHoles.filter(h=>Math.floor((h.u0+h.u1)/2/bw)===bay&&(h.v0>.05?1:0)===row));continue;}
      const floor=row*upper,ceiling=row?eave:upper,w=bw*NQ_OPENINGS.bayFill,x=(bay+.5)*bw,door=rule.doors[row].includes(bay);
      const o={id:q.id+'_opening_'+row+'_'+bay,host:q.id,facade:'veranda',row,bay,room:rule.rooms[row][bay],door,frame:rf,u0:x-w/2,u1:x+w/2,v0:floor+(door?.08:.9),v1:ceiling-.35,arch:'seg',rise:w*NQ_OPENINGS.archRatio,depth:NQ_OPENINGS.reveal,nqwin1:true,cap:false,floor,ceiling,furnished:q.id==='D7'&&row===0&&bay===1};
      holes.push(o);specs.push(o);
    }
    wallEdge(rf.a,at(rf,rf.L,0),eave,{holes,collisionHoles:legacyHoles});
    B.push();B.onWall(rf.a,at(rf,rf.L,0));
    for(const o of specs)(o.door?archedDoorScreen:wideArchedScreen)(o);
    B.pop();return specs;
  }
  // NQWIN1: secondary facades use the same glass/reveal/backing path; only
  // photo-proven rear/service shutters select the opaque louvre leaf island.
  function facadeScreens(q,f,{facade='exterior',bays,rows,floors,ceilingStep=3.2,shutters=false,skip=[],doorsByRow=[],maxWidth=3.1,fill=.72,legacyHoles=[],exterior=null}={}){
    // NQWIN2 task B / N039 + N083: the north and west D4 faces have green
    // louvred shutters; the east loggia and south return keep their glazing.
    shutters||=q.id==='D4'&&(f.n[0]<-.5||f.n[1]<-.5);
    const bw=f.L/bays,specs=[];
    for(let row=0;row<rows.length;row++)for(let bay=0;bay<bays;bay++){
      if(skip[row]?.includes(bay))continue;
      const w=Math.min(maxWidth,bw*fill),x=(bay+.5)*bw,door=doorsByRow[row]?.includes(bay)||false,floor=floors?.[row]??Math.max(0,rows[row]-.85),ceiling=Math.min(q.eave,floor+ceilingStep);
      // Ray into the surveyed polygon bounds the backing depth of narrow lodges/offices.
      const P=q.poly.map(p=>uv(f,p)),depths=[];
      for(let j=0;j<P.length;j++){const a=P[j],b=P[(j+1)%P.length];if((a[0]<=x&&b[0]>=x)||(b[0]<=x&&a[0]>=x)){const t=(x-a[0])/(b[0]-a[0]);if(Number.isFinite(t)){const v=a[1]+t*(b[1]-a[1]);if(v<-.3)depths.push(-v);}}}
      specs.push({id:q.id+'_'+facade+'_'+row+'_'+bay,host:q.id,facade,row,bay,frame:f,room:0,door,floor,ceiling,u0:x-w/2,u1:x+w/2,v0:door?floor+.08:rows[row],v1:Math.min(ceiling-.25,rows[row]+1.9),depth:NQ_OPENINGS.reveal,nqwin1:true,cap:false,flushSurround:q.id==='D1'&&f.n[1]<-.5,sillProjection:q.id==='D1'&&f.n[1]<-.5?.001:.07,roomDepth:Math.max(.6,Math.min(4.7,...depths.map(d=>d-.25))),roomGlass:!shutters}); // NQROOMS2
    }
    wallEdge(f.a,at(f,f.L,0),q.eave,{holes:[...legacyHoles,...specs],collisionHoles:legacyHoles,exterior});
    B.push();B.onWall(f.a,at(f,f.L,0));for(const o of specs)(shutters?rectangularShutter:rectangularGlazing)(o);B.pop();return specs;
  }
  function windows(f,H,rows,bays,{openBay=-1,openBays=[],openRows=1,openUpper=[],recess=0,maxWidth=1.65,fill=.58,cell=0}={}){
    B.push();B.onWall(f.a,at(f,f.L,0));B.mat('nq_louvres').color(0x73b58b);const bw=f.L/bays;
    for(let row=0;row<rows.length;row++)for(let i=0;i<bays;i++){
      if((i===openBay||openBays.includes(i))&&row<openRows)continue;
      if(row>0&&openUpper.includes(i))continue;
      const w=Math.min(maxWidth,bw*fill),x=bw*(i+.5),y=rows[row];windowPanel(x-w/2,y,x+w/2,Math.min(y+1.9,H-.3),recess?-recess:.012,cell);if(HI&&recess){B.mat('stucco').color(C.trim);B.box(x,y-.05,-.05,w+.2,.1,.1,{skip:['bottom','nz']});}
    }B.pop();
  }
  function shell(q,{height=q.eave,portalEdge=-1,portalWidth=1.5,skipEdge=-1,rows,id=q.id}={}){
    const R=wallRing(q.poly);
    feature(id,'building',()=>R.forEach((a,i)=>{
      if(i===skipEdge)return;const b=R[(i+1)%R.length],L=Math.hypot(...sub(b,a));
      const holes=i===portalEdge?[{u0:L/2-portalWidth/2,u1:L/2+portalWidth/2,v0:0,v1:2.9}]:[];
      const f=wallEdge(a,b,height,{holes});if(rows&&L>3)windows(f,height,rows,Math.max(1,Math.round(L/4)),{openBay:i===portalEdge?Math.floor(L/8):-1});
    }),{footprint:q.poly,storeys:q.storeys,eave:height});
    footprints[q.id]=q.poly;buildingInfo[q.id]={storeys:q.storeys,eave:height,ridge:q.ridge,roof:q.roof};
  }
  // NQROOF1: clip a convex roof once, avoiding artificial diagonal seams.
  const roofParts=P=>{
    const turns=P.map((p,i)=>{const a=sub(p,P[(i+P.length-1)%P.length]),b=sub(P[(i+1)%P.length],p);return a[0]*b[1]-a[1]*b[0];});
    return turns.every(v=>v>=-1e-8)||turns.every(v=>v<=1e-8)?[P]:triangles(P);
  };
  // NQROOF1: cancel internal clipping edges before triangulating a plane.
  // Split T-junctions first; preserve genuine roof openings as inner rings.
  function roofFaces(parts){
    const key=p=>p.map(v=>Math.round(v*1e6)).join(','),points=new Map(),edges=new Map();
    for(const P of parts)for(const p of P)points.set(key(p),p);
    for(let P of parts){
      if(signedArea(P)<0)P=P.slice().reverse();
      for(let i=0;i<P.length;i++){
        const a=P[i],b=P[(i+1)%P.length],v=sub(b,a),l=dot(v,v);if(l<1e-14)continue;
        const split=[...points.values()].map(p=>({p,t:dot(sub(p,a),v)/l})).filter(({p,t})=>t>=-1e-7&&t<=1+1e-7&&Math.abs(v[0]*(p[1]-a[1])-v[1]*(p[0]-a[0]))<1e-6).sort((a,b)=>a.t-b.t);
        for(let j=1;j<split.length;j++){
          const x=key(split[j-1].p),y=key(split[j].p);if(x===y)continue;
          if(edges.has(y+'|'+x))edges.delete(y+'|'+x);else edges.set(x+'|'+y,[x,y]);
        }
      }
    }
    const rings=[];
    while(edges.size){
      const first=edges.values().next().value,ring=[first[0]];let next=first;
      while(next){edges.delete(next.join('|'));if(next[1]===ring[0])break;ring.push(next[1]);next=[...edges.values()].find(e=>e[0]===ring.at(-1));}
      let P=ring.map(k=>points.get(k));
      for(let i=0;i<P.length&&P.length>3;){
        const a=sub(P[i],P[(i+P.length-1)%P.length]),b=sub(P[(i+1)%P.length],P[i]);
        if(Math.abs(a[0]*b[1]-a[1]*b[0])<1e-7){P.splice(i,1);i=0;}else i++;
      }
      if(P.length>=3&&Math.abs(signedArea(P))>1e-8)rings.push(P);
    }
    const result=[];
    for(const outer of rings.filter(P=>signedArea(P)>0)){
      const holes=rings.filter(P=>signedArea(P)<0&&inside(P[0],outer)),all=[outer,...holes].flat();
      const vector=P=>P.map(p=>new k.THREE.Vector2(...p));
      for(const ids of k.THREE.ShapeUtils.triangulateShape(vector(outer),holes.map(vector)))result.push(ids.map(i=>all[i]));
    }
    return result;
  }
  let pedimentJoin;
  function roof(q,{P=q.poly,eave=q.eave,ridge=q.ridge,kind=q.roof,f=frameOf(q),id=q.id+'_roof',holes=[],reference=null,overhang=q.overhang??.5}={}){
    // NQFINAL: a tiled roof is not the interior ceiling. Keep the plan's
    // light wells/terraces open and cover only the surveyed building shell.
    if(id===q.id+'_roof'&&['D1','D2','D3','D4','D6','D7','D8','J1','J2','G1a','G1b'].includes(q.id)){
      feature(id+'_ceiling','interior-ceiling',()=>{B.mat('stucco').color(C.trim);B.flatPoly(q.poly,q.eave-.22,{up:false,holes});},{footprint:q.poly,height:q.eave-.22,openings:holes});
    }
    const wallP=wallRing(P),lp=P.map(p=>uv(f,p));let b=reference??boxOf(lp);
    const amounts=wallP.map((a,i)=>{
      const c=wallP[(i+1)%wallP.length],edge=basis(a,c),m=centre([a,c]);
      if(kind===0||kind===3||q.id==='D2'||id==='D1_street_cross_gable')return 0;
      if(q.id==='D1'&&edge.n[1]<-.5)return q.streetOverhang??0;
      return q.yardOverhang&&Math.abs(uv(f,m)[1])<.15?q.yardOverhang:overhang;
    });
    const grow=()=>wallP.map((p,i)=>{
      const j=(i+wallP.length-1)%wallP.length,a=wallP[j],c=wallP[(i+1)%wallP.length],u=unit(sub(p,a)),v=unit(sub(c,p)),n=[-u[1],u[0]],m=[-v[1],v[0]],A=add(p,mul(n,amounts[j])),C=add(p,mul(m,amounts[i])),den=u[0]*v[1]-u[1]*v[0];
      return Math.abs(den)<1e-7?add(p,mul(unit(add(n,m)),Math.max(amounts[j],amounts[i]))):add(A,mul(u,((C[0]-A[0])*v[1]-(C[1]-A[1])*v[0])/den));
    });
    // Lot-line eaves are inset rather than clamped onto a road. Keep the wall
    // and fence planes fixed; only the roof's local overhang can be reduced.
    let roofP=grow();
    for(let pass=0;pass<8;pass++){
      let bad=false;for(let i=0;i<roofP.length;i++)if(!inside(roofP[i],LOT)&&!LOT.some((a,j)=>{const v=sub(LOT[(j+1)%LOT.length],a),t=Math.max(0,Math.min(1,dot(sub(roofP[i],a),v)/dot(v,v)));return Math.hypot(...sub(roofP[i],add(a,mul(v,t))))<.003;})){
        amounts[i]*=.5;amounts[(i+amounts.length-1)%amounts.length]*=.5;bad=true;
      }if(!bad)break;roofP=grow();
    }
    // NQROOF1: use the emitted lot-edge polygon for planes and camera bounds.
    roofP=roofP.map(boundaryPoint);
    if(!reference)b=boxOf(roofP.map(p=>uv(f,p)));
    {
      // Canopies people walk under: both vehicle gates (the camera also dips to follow through the arch) and the bike shed.
      // NQROOF1: keep the shed's conservative camera clearance when lifting
      // its low sheet above the posts; the camera never enters that thin skin.
      const gateRoof=q.id==='G1'||q.id==='G2',cover=gateRoof||q.id==='N1',under=cover?(kind===3?.2:q.fascia??.35):.22,top=Math.max(ridge??eave,eave)+.05;
      for(const ring of holes.length?difference(triangles(roofP),holes):[roofP])camRoofs.push({ring,y0:eave-under,y1:top,...(cover?{cover:true}:{}),...(gateRoof?{under:true}:{})});
    }
    // NQFINAL: long school hips share the short-span pitch. Gate canopies
    // retain their approved pyramid; roofY also drives the valley and caps.
    const du=b.u1-b.u0,dv=b.v1-b.v0,alongU=du>=dv,hipRun=(q.southGable||['D6','D4','D2','J2'].includes(q.id)?Math.min(du,dv):du)/2;
    const planes=kind===3?[p=>(p[1]-b.v0)/dv]:kind===2?[
      ...(!q.northGable?[p=>(p[0]-b.u0)/hipRun]:[]),...(!q.southGable?[p=>(b.u1-p[0])/hipRun]:[]),p=>(p[1]-b.v0)/(dv/2),p=>(b.v1-p[1])/(dv/2)
    ]:[p=>(p[alongU?1:0]-(alongU?b.v0:b.u0))/((alongU?dv:du)/2),p=>((alongU?b.v1:b.u1)-p[alongU?1:0])/((alongU?dv:du)/2)];
    if(q.eastEnd===2&&kind===1)planes.push(p=>(b.u1-p[0])/(dv/2));
    // NQROOF1: a return wing is the upper envelope of joined roofs, never
    // an extrapolated slope below its walls. Preserve J1's D7 ridge at the join.
    const planeSets=[planes];
    if(q.id==='J1'){
      const r=boxOf(roofP.map(p=>uv(f,p))),run=Math.min(r.u1-r.u0,r.v1-r.v0)/2;
      planeSets.push([p=>(p[0]-r.u0)/run,p=>(r.u1-p[0])/run,p=>(p[1]-r.v0)/run,p=>(r.v1-p[1])/run]);
    }
    const roofY=p=>eave+(ridge-eave)*Math.max(...planeSets.map(set=>Math.min(...set.map(g=>g(uv(f,p))))));
    let streetGable=null;
    if(q.id==='D1'){
      const mid=b.u0+du*(1-q.crossGableFraction),half=q.crossGableWidth/2,front=b.v1,back=(b.v0+b.v1)/2;
      const slopes=[p=>eave+(ridge-eave)*(1-(uv(f,p)[0]-mid)/half),p=>eave+(ridge-eave)*(1+(uv(f,p)[0]-mid)/half)];
      let join=rect(f,mid-half,mid+half,back,front);
      for(const slope of slopes)join=clip(join,p=>slope(p)-roofY(p));
      holes=[...holes,join];streetGable={join,mid,half,front,slopes};
    }
    if(q.id==='D6'){
      // Union of the two roof envelopes: the cross-gable replaces the main
      // front slope only up to their actual valley, rather than leaving the
      // main overhang in front of the lowered dial or an open back triangle.
      const n=unit(sub(E.G1.point,E.C1.point)),c=add(E.C1.point,mul(n,q.projection-E.C1.frontOffset)),t=[n[1],-n[0]],h=E.C2.span/2;
      const local=p=>[dot(sub(p,c),t),dot(sub(p,c),n)],world=(u,v)=>add(c,add(mul(t,u),mul(n,v)));
      let join=[world(-h,-E.C2.roofDepth),world(h,-E.C2.roofDepth),world(h,E.C2.vergeForward),world(-h,E.C2.vergeForward)];
      for(const side of [-1,1])join=clip(join,p=>E.C2.base+(E.C2.top-E.C2.base)*(1+side*local(p)[0]/h)-roofY(p));
      holes=[...holes,join];pedimentJoin=join.map(local);
    }

    feature(id,q.id==='D6'?'clock-roof':'roof',()=>{
      if(kind===0){flat(P,eave,0xc6c4b7);B.mat('stucco').color(C.trim).flatPoly(P,eave-.1,{up:false});return;} // NQROOF1: closed flat-roof underside.
      // Difference emits convex pieces. Clip those before triangulating so
      // each valley does not subdivide every pre-existing triangle again.
      const surfacePieces=new Map();
      for(const world of difference(roofParts(roofP),holes))for(const set of planeSets)for(let i=0;i<set.length;i++){
        let part=world.map(p=>uv(f,p));for(let j=0;j<set.length;j++)if(i!==j)part=clip(part,p=>set[j](p)-set[i](p));
        if(part.length<3||Math.abs(signedArea(part))<1e-8)continue;
        let pieces=[part];
        for(const other of planeSets)if(other!==set){
          let higher=part;for(const plane of other)higher=clip(higher,p=>plane(p)-set[i](p));
          if(higher.length>=3&&Math.abs(signedArea(higher))>1e-8)pieces=difference(pieces,[higher]);
        }
        if(!surfacePieces.has(set[i]))surfacePieces.set(set[i],[]);
        surfacePieces.get(set[i]).push(...pieces);
      }
      for(const [plane,pieces]of surfacePieces)for(const piece of roofFaces(pieces)){
          const points=piece.map(p=>{const w=at(f,...p);return [w[0],eave+(ridge-eave)*plane(p),w[1]];});
          B.mat(kind===3?'flat':'tileFR').color(kind===3?0x71372d:C.roof);if(signedArea(piece)>0)points.reverse();B.poly(points);if(kind===3)B.poly(points.map(p=>[p[0],p[1]-.04,p[2]]).reverse());
      }
      if(kind===3){ // NQROOF1: the thin sheet has closed edges as well as two faces.
        B.mat('flat').color(0x71372d);for(let i=0;i<roofP.length;i++){
          const a=roofP[i],c=roofP[(i+1)%roofP.length],y0=roofY(a),y1=roofY(c);
          B.quad([a[0],y0-.04,a[1]],[c[0],y1-.04,c[1]],[c[0],y1,c[1]],[a[0],y0,a[1]]);
        }
      }
      if(kind===1||q.northGable){const drawGable=()=>{B.mat('stucco').color(C.wall);
        // NQFINAL: close the actual skewed boundary, not the bounding box.
        // Plane crossings preserve the ridge while shared roof references
        // (J1/D7) cannot emit an end cap outside this roof's footprint.
        for(let edge=0;edge<roofP.length;edge++){
          const a=roofP[edge],c=roofP[(edge+1)%roofP.length],v=sub(c,a),L=Math.hypot(...v),ts=[0,1],A=uv(f,a),Z=uv(f,c);
          for(let i=0,all=planeSets.flat();i<all.length;i++)for(let j=i+1;j<all.length;j++){
            const d0=all[i](A)-all[j](A),d1=all[i](Z)-all[j](Z),t=d0/(d0-d1);
            if(t>1e-7&&t<1-1e-7)ts.push(t);
          }
          const profile=ts.sort((a,b)=>a-b).map(t=>[t*L,roofY(add(a,mul(v,t)))]);
          const outline=clip([[0,eave],[L,eave],...profile.reverse()],p=>p[1]-eave),y0=roofY(a),y1=roofY(c),fascia=p=>y0+(y1-y0)*p[0]/L-p[1];
          // Cut the complete fascia strip before triangulation; cutting its
          // two triangles later would fragment the thin skew-edge closures.
          for(let face of [clip(outline,fascia,false),clip(outline,p=>fascia(p)-(q.fascia??.35))]){
            face=face.filter((p,i)=>Math.hypot(...sub(p,face[(i+1)%face.length]))>1e-7);
            for(let i=0;i<face.length&&face.length>2;){
              const u=sub(face[i],face[(i+face.length-1)%face.length]),w=sub(face[(i+1)%face.length],face[i]);
              if(Math.abs(u[0]*w[1]-u[1]*w[0])<1e-7){face.splice(i,1);i=0;}else i++;
            }
            if(face.length>=3)B.poly(face.map(([d,y])=>{const p=add(a,mul(v,d/L));return [p[0],y,p[1]];}));
          }
        }
        };if(q.northGable)feature(q.id+'_north_pediment','pediment',drawGable);else drawGable();
      }
    },{eave,ridge,storeys:q.storeys,roofKind:kind,slopes:kind===2?(q.southGable?3:4):kind===0?0:2,hipEnds:kind===2?(q.southGable?1:2):0,wallPolygon:wallP,eavePolygon:roofP,overhangs:amounts});
    // NQROOF1: street gable shares the exact main-roof valleys and ridge.
    // Only its street edge has masonry/verge; no fascia crosses a valley.
    if(streetGable){
      const {join,mid,half,front,slopes}=streetGable;
      feature('D1_street_cross_gable','pediment-roof',()=>{
        for(const side of [-1,1]){
          const P=clip(join,p=>side*(uv(f,p)[0]-mid));
          const points=P.map(p=>[p[0],Math.min(...slopes.map(s=>s(p))),p[1]]);
          B.mat('tileFR').color(C.roof).poly(signedArea(P)>0?points.reverse():points);
        }
        const a=at(f,mid-half,front),c=at(f,mid+half,front),m=at(f,mid,front);
        B.mat('stucco').color(C.wall).poly([[a[0],eave,a[1]],[c[0],eave,c[1]],[m[0],ridge,m[1]]]);
        colour('iron');for(const [a,c]of [[at(f,mid-half,front),m],[m,at(f,mid+half,front)]]){
          const y0=Math.min(...slopes.map(s=>s(a))),y1=Math.min(...slopes.map(s=>s(c)));
          B.quad([a[0],y0-.12,a[1]],[c[0],y1-.12,c[1]],[c[0],y1,c[1]],[a[0],y0,a[1]]);
        }
      },{eave,ridge,eavePolygon:join,valley:join});
    }
    if(kind!==0&&kind!==3){
      feature(id+'_fascia','roof-fascia',()=>{
        colour('iron');for(let i=0;i<roofP.length;i++){const a=roofP[i],c=roofP[(i+1)%roofP.length],y0=roofY(a),y1=roofY(c),h=q.fascia??.35;B.quad([a[0],y0-h,a[1]],[c[0],y1-h,c[1]],[c[0],y1,c[1]],[a[0],y0,a[1]]);}
      });
      feature(id+'_soffit','roof-soffit',()=>{
        colour('soffit');for(let i=0;i<roofP.length;i++)if(amounts[i]>.001){const a=roofP[i],c=roofP[(i+1)%roofP.length],w=wallP[i],v=wallP[(i+1)%wallP.length],h=q.fascia??.35;B.quad([c[0],roofY(c)-h,c[1]],[a[0],roofY(a)-h,a[1]],[w[0],eave-h,w[1]],[v[0],eave-h,v[1]]);
          // NQLINK1: J1's sloping corner soffit hangs below the nominal eave.
          // Give the existing camera its actual envelope at the D7/D6 junction.
          if(q.id==='J1')camWalls.push({ring:[c,a,w,v],y0:Math.min(roofY(c)-h,roofY(a)-h,eave-h),y1:Math.max(roofY(c)-h,roofY(a)-h,eave-h)+.05});}
        // Gate roofs are canopies: their interior is visible from below too.
        if(q.id==='G1'||q.id==='G2'||q.id.startsWith('G1_side_'))B.flatPoly(P,eave-(q.fascia??.35),{up:false});
      },{edges:amounts.map((overhang,i)=>({wall:[wallP[i],wallP[(i+1)%wallP.length]],edge:[roofP[i],roofP[(i+1)%roofP.length]],overhang}))});
      if((HI||['D6','D7','D8'].includes(q.id))&&q.id!=='J1')feature(id+'_caps','roof-caps',()=>{
        const u0=alongU?b.u0+Math.min(du,dv)/2:(b.u0+b.u1)/2,u1=alongU?b.u1-Math.min(du,dv)/2:u0,v0=alongU?(b.v0+b.v1)/2:b.v0+Math.min(du,dv)/2,v1=alongU?v0:b.v1-Math.min(du,dv)/2;
        const a0=at(f,Math.min(u0,u1),Math.min(v0,v1)),c0=at(f,Math.max(u0,u1),Math.max(v0,v1));
        // RIDGE1: a cap belongs only where the tiles really reach ridge height; a pyramid hip (gate canopy) meets in a point and gets none.
        let s0=-1,s1=-1;for(let i=0;i<=96;i++){const t=i/96;if(roofY([a0[0]+(c0[0]-a0[0])*t,a0[1]+(c0[1]-a0[1])*t])>=ridge-.005){if(s0<0)s0=t;s1=t;}}
        const a=[a0[0]+(c0[0]-a0[0])*Math.max(s0,0),a0[1]+(c0[1]-a0[1])*Math.max(s0,0)],c=[a0[0]+(c0[0]-a0[0])*Math.max(s1,0),a0[1]+(c0[1]-a0[1])*Math.max(s1,0)];
        if(s0>=0&&Math.hypot(...sub(c,a))>.3){const cap=basis(a,c),top=ridge+(q.id==='D2'?0:.025);B.mat('tileFR').color(0xc98b75);const left=at(cap,0,-.08),right=at(cap,0,.08),le=at(cap,cap.L,-.08),re=at(cap,cap.L,.08);B.quad([left[0],ridge-.015,left[1]],[le[0],ridge-.015,le[1]],[c[0],top,c[1]],[a[0],top,a[1]]);B.quad([a[0],top,a[1]],[c[0],top,c[1]],[re[0],ridge-.015,re[1]],[right[0],ridge-.015,right[1]]);}
      });
      if(HI){
        // A hip is the active diagonal intersection of two roof planes.
        // Derive it from the same envelope, including clipped/asymmetric ends.
        const R=roofP.map(p=>uv(f,p)),hips=[],capWidth=q.hipCapWidth??E.G1.hipCapWidth,capLift=q.hipCapLift??E.G1.hipCapLift;
        for(let i=0;i<planes.length;i++)for(let j=i+1;j<planes.length;j++){
          const d=p=>planes[i](p)-planes[j](p),c=d([0,0]),a=d([1,0])-c,b=d([0,1])-c;if(Math.abs(a*b)<1e-10)continue;
          const ties=[];for(let k=0;k<R.length;k++){const p=R[k],r=R[(k+1)%R.length],x=d(p),y=d(r);if(Math.abs(x)<1e-8)ties.push(p);if(x*y<0)ties.push(add(p,mul(sub(r,p),x/(x-y))));}
          const unique=ties.filter((p,k)=>!ties.slice(0,k).some(v=>Math.hypot(...sub(p,v))<1e-7));if(unique.length<2)continue;
          let A=unique[0],Z=unique.reduce((best,p)=>Math.hypot(...sub(p,A))>Math.hypot(...sub(best,A))?p:best,unique[1]);
          for(let k=0;k<planes.length;k++){const x=planes[k](A)-planes[i](A),y=planes[k](Z)-planes[i](Z);if(x<-1e-8&&y<-1e-8){A=null;break;}if((x<-1e-8)!==(y<-1e-8)){const p=add(A,mul(sub(Z,A),x/(x-y)));if(x<0)A=p;else Z=p;}}
          if(!A)continue;const w=capWidth,l=Math.hypot(...sub(Z,A));if(l<=2*w)continue;const u=mul(sub(Z,A),1/l);hips.push([at(f,...add(A,mul(u,w))),at(f,...add(Z,mul(u,-w)))]);
        }
        if(hips.length)feature(id+'_hip_caps','roof-hip-caps',()=>{
          B.mat('tileFR').color(0xc98b75);for(const [a,c]of hips){const cap=basis(a,c),h=capWidth/2,lift=capLift,A=[a[0],roofY(a)+lift,a[1]],Z=[c[0],roofY(c)+lift,c[1]];for(const side of [-1,1]){const p=at(cap,0,side*h),r=at(cap,cap.L,side*h),P=[p[0],roofY(p)+lift*.2,p[1]],Q=[r[0],roofY(r)+lift*.2,r[1]];B.quad(...(side<0?[P,Q,Z,A]:[A,Z,Q,P]));}}
        },{hips,width:capWidth,lift:capLift});
      }
    }

  }
  function arcade(q,{P=q.poly,face=q.yard_face,bays=q.bays??3,depth=q.verandaDepth??2.2,upper=q.upperFloor??4.05,eave=q.eave,backWall=true,id=q.id,collision=true}={}){
    let [a,b]=face,f=basis(a,b);
    if(centre(P.map(p=>uv(f,p)))[1]>0){[a,b]=[b,a];f=basis(a,b);}
    const L=f.L,bw=L/bays,pier=q.pierWidth??1.15,pierDepth=q.pierDepth??.6,n=HI?8:4;
    feature(id+'_arcade','inward',()=>{
      B.push();B.onWall(a,b);B.mat('stucco').color(C.wall);
      for(const y of [0,upper]){
        const ceiling=y===0?upper:eave,rise=(bw-pier)*(q.archRiseSpan??.15),spring=ceiling-rise-.24;
        for(let i=0;i<bays;i++){
          const left=i*bw+pier/2,right=(i+1)*bw-pier/2,span=right-left;
          for(let j=0;j<n;j++){
            const x0=left+span*j/n,x1=left+span*(j+1)/n,y0=spring+rise*Math.sin(Math.PI*j/n),y1=spring+rise*Math.sin(Math.PI*(j+1)/n);
            B.poly([[x0,y0,0],[x1,y1,0],[x1,ceiling,0],[x0,ceiling,0]]);
            // NQWIN1: photographed white archivolt, seated on the existing impost blocks.
            B.color(C.trim);B.quad([x0,y0,.016],[x1,y1,.016],[x1,y1+.075,.016],[x0,y0+.075,.016]);B.color(C.wall);
            if(HI){colour('soffit');B.quad([x1,y1,0],[x0,y0,0],[x0,y0,-pierDepth],[x1,y1,-pierDepth]);B.mat('stucco').color(C.wall);}
          }
          if(y>0){windowPanel(left,y+.12,right,y+.95,0,3);
            // NQLINK1: connector parapets must also be visible from the walkway.
            // Keep the existing outward face/material; return only J1/J2 inside.
            if(id==='J1'||id==='J2')B.quad([right,y+.12,-.025],[left,y+.12,-.025],[left,y+.95,-.025],[right,y+.95,-.025],campusPanelUV(3));
            B.mat('stucco').color(C.wall);}
        }
        for(let i=0;i<=bays;i++){const x=Math.min(L-pier/2,Math.max(pier/2,i*bw));feature(id+'_pier_'+(y>0?1:0)+'_'+i,'arcade-pier',()=>B.box(x,(y+ceiling)/2,-pierDepth/2,pier,ceiling-y,pierDepth,{skip:['top','bottom','nz']}));if(HI){B.color(C.trim);B.box(x,ceiling-rise-.24-.25,-pierDepth/2,pier+2*(q.capitalOverhang??.09),q.capitalHeight??.5,pierDepth+.18,{skip:['top','bottom','nz']});B.color(C.wall);}}
        B.color(C.trim);panel(0,ceiling-.14,L,ceiling+.005,.009);if(y>0)B.quad([0,y+.95,0],[L,y+.95,0],[L,y+.95,-.1],[0,y+.95,-.1]);B.color(C.wall);
      }B.pop();
      if(collision)for(let i=0;i<=bays;i++){const x=Math.min(L-pier/2,Math.max(pier/2,i*bw));stripSolid(f,x-pier/2,x+pier/2,-pierDepth,0,eave);}
      // HFF: camera-only face bands (no player collider) — ground arch spandrel up to the floor-2 parapet, and
      // the upper spandrel. Without them a yard camera settles inside the upper veranda behind the parapet.
      if(collision){const rise=(bw-pier)*(q.archRiseSpan??.15),band=rect(f,0,L,-.18,0);camWalls.push({ring:band,y0:upper-rise-.24,y1:upper+.95},{ring:band,y0:eave-rise-.24,y1:eave});}
      if(backWall){
        const ra=at(f,0,-depth),rb=at(f,L,-depth),rf=basis(ra,rb),holes=[];
        for(let i=0;i<bays;i++){
          const x=bw*(i+.5),isStair=(q.id==='D7'&&(i===2||i===bays-1))||(q.id==='D8'&&i===0);
          if(isStair||i%3===1){const w=isStair?bw/2-.18:.7;holes.push({u0:x-w,u1:x+w,v0:0,v1:3.0});if(isStair)holes.push({u0:x-w,u1:x+w,v0:upper,v1:upper+2.8});}
        }
        // NQWIN1: remove both the old rectangular cards and their solid shaded overpaint.
        const screens=verandaOpenings(q,rf,bays,upper,eave,holes);
        // INTEG2 (owner photo N124, FUFU contract): the sampled shaded ochre of the upper rear wall is not part of the old window
        // design, so it returns around the new screens: piers, sill bands and the spandrels above every segmental arch.
        // The upper stair doorways stay open exactly as before (HFF); nothing is painted over glass, frames or doors.
        {
          const y0=upper+.12,y1=eave-.25,z=.003,gaps=[...holes.filter(h=>h.v0>.05).map(h=>[h.u0,h.u1]),...screens.filter(o=>o.row===1).map(o=>[o.u0,o.u1,o])].sort((a,b)=>a[0]-b[0]);
          B.push();B.onWall(ra,rb);colour('shadedOchre');let px=0;
          for(const [u0,u1,o]of gaps){
            panel(px,y0,u0,y1,z);px=u1;if(!o)continue;
            if(o.v0>y0)panel(u0,y0,u1,o.v0,z);
            const arc=holePoly(o).slice(2).reverse(),m=arc.length>>1,TL=[u0,y1,z],TR=[u1,y1,z],at3=p=>[p[0],p[1],z];
            for(let i=0;i<arc.length-1;i++)B.poly([at3(arc[i]),at3(arc[i+1]),i<m?TL:TR]);
            B.poly([at3(arc[m]),TR,TL]);
          }
          panel(px,y0,L,y1,z);B.pop();
        }
        for(const [row,y]of [[0,0],[1,upper]]){
          const ring=rect(f,0,L,-depth,-.03);feature(id+'_floor_'+row,'corridor',()=>flat(ring,y+.08,0xbfae95));surface(id+'_veranda_'+row,ring,y+.08,{ceiling:(row?eave:upper)-.22});
        }
      }
      // NQFINAL: roof() owns the complete upper ceiling, including its
      // veranda. The separate D4 loggia still needs its own upper soffit.
      for(const y of id==='D4_east'?[upper-.22,eave-.22]:[upper-.22]){
        const soffit=rect(f,0,L,-depth,-.18);colour('soffit');B.flatPoly(soffit,y,{up:false});
      }
    },{footprint:P,face:[a,b],floors:2,bays,span:bw-pier,pierWidth:pier,pierDepth,archRise:((bw-pier)*(q.archRiseSpan??.15)),riseSpan:q.archRiseSpan??.15,verandaWidth:depth-.03,doorWidth:1.4,top:eave});return f;
  }
  function flight(id,P,y0,y1,{steps=12,solidBelow=false,ceiling}={}){
    const f=basis(P[0],P[1]),b=boxOf(P.map(p=>uv(f,p))),len=b.v1-b.v0,rows=[];
    feature(id,'stair',()=>{
      for(let i=0;i<steps;i++){
        const d0=b.v0+len*i/steps,d1=b.v0+len*(i+1)/steps,h=y0+(y1-y0)*(i+1)/steps;
        flat(rect(f,b.u0,b.u1,d0,d1),h,C.red);
        const a=at(f,b.u0,d0),c=at(f,b.u1,d0),prev=y0+(y1-y0)*i/steps;B.mat('stucco').color(C.red);B.quad([a[0],prev,a[1]],[c[0],prev,c[1]],[c[0],h,c[1]],[a[0],h,a[1]]);
        rows.push({d0,d1,y:h});
      }
    },{footprint:P,treads:steps,width:b.u1-b.u0,rise:(y1-y0)/steps,motifs:2});surface(id,P,y1,{frame:f,rows,solidBelow,ceiling});stairs.push({id,poly:P,y0,y1,steps});
    // NQCOLLIDE6: cap each upper-flight underside below the adjacent return
    // tread, including two risers reached by the .45 m body disc. Keep the full
    // footprint so ground-side low-headroom strips cannot become walkable.
    if(steps>6){
      const a=at(f,0,b.v0),slope=(y1-y0)/len,lower=id.endsWith('_upper')?stairs.find(s=>s.id===id.replace('_upper','_lower')):null;
      for(let i=0;i<(lower?steps:1);i++){
        const top=lower?Math.min(y1,lower.y1+(lower.y0-lower.y1)*(i+1)/steps-.45):y1;
        if(top>0)playerSolid(id+'_under'+(lower?'_'+i:''),lower?rect(f,b.u0,b.u1,b.v0+len*i/steps,b.v0+len*(i+1)/steps):P,0,top,{under:{x0:a[0],z0:a[1],y:NQ_PLAN.Y0+y0-.16,dx:f.n[0]*slope,dz:f.n[1]*slope}});
      }
    }
  }
  function stairwell(q,host){
    const f=frameOf(host),b=boxOf(q.poly.map(p=>uv(f,p))),w=b.u1-b.u0,um=(b.u0+b.u1)/2,vb=b.v0+(q.id==='D6_stair'?host.centralStair.landing:1.4); // D6CORE1
    let a=[at(f,um-.12,b.v1),at(f,b.u0+.12,b.v1),at(f,b.u0+.12,vb),at(f,um-.12,vb)];
    // PC12: the bay-3 passage continues to Y5 below the upper flight.
    // Its half landing needs enough underside clearance above the paving.
    const upperLeft=um+(q.id==='S2'?-.08:.12);let c=rect(f,upperLeft,b.u1-.12,vb,b.v1),half=q.id==='S2'?2.35:(host.upperFloor+.08)/2,steps=q.id==='D6_stair'?host.centralStair.steps:12,landing=rect(f,b.u0+.12,b.u1-.12,b.v0,vb); // D6CORE1
    if(q.id==='S9'){
      ({a,c,landing,half,steps}=s9Layout(host,q));
    }
    const ceiling=host.eave-.22;
    // STAIRCAM1: a camera may remain in the hall or its open veranda apron.
    stairCameras.push({id:q.id,ring:rect(f,b.u0+.02,b.u1-.02,b.v0,b.v1+.95),transition:rect(f,b.u0-2,b.u1+2,b.v1-.1,b.v1+2.5),allowed:rect(f,b.u0+.02,b.u1-.02,b.v0,b.v1+4),y0:0,y1:ceiling});
    flight(q.id+'_lower',a,.08,half,{steps,ceiling});
    flight(q.id+'_upper',c,half,host.upperFloor+.08,{steps,ceiling});
    // The shell's back wall below the soffit has no player collider; give the
    // camera the same slab (S2: only above its 2.3 m passage) so it stops there.
    camWalls.push({ring:rect(f,b.u0+.02,b.u1-.02,b.v0-.16,b.v0),y0:q.id==='S2'?2.3:0,y1:ceiling});
    // STAIRCAM1: veranda booms must also stop at the restored side walls.
    for(const side of [-1,1]){const inner=side<0?b.u0+.02:b.u1-.02,outer=inner+side*.16;stairCameraWalls.push({ring:rect(f,Math.min(inner,outer),Math.max(inner,outer),b.v0-.16,b.v1),y0:0,y1:ceiling});}
    feature(q.id+'_landing','landing',()=>flat(landing,half,C.red));surface(q.id+'_landing',landing,half,{ceiling});
    if(q.id==='D6_stair'){
      // D6CORE1: solid centre balustrades follow each flight; never a rail across an exit.
      playerSolid('D6_stair_landing_pocket',landing,0,half-.3);
      feature('D6_stair_balustrades','stair-balustrade',()=>{
        for(const [P,y0,y1] of [[a,.08,half],[c,half,host.upperFloor+.08]]){
          const ff=basis(P[0],P[1]),bb=boxOf(P.map(p=>uv(ff,p))),L=bb.v1-bb.v0;
          const edge=bb.u0,other=edge-.12;
          const ends=[bb.v0,bb.v1].map((v,i)=>[at(ff,edge,v),at(ff,other,v),i?y1:y0]);
          const [lo,hi]=ends,quad=(aa,bb,cc,dd)=>B.mat('stucco').color(C.trim).quad(aa,bb,cc,dd);
          for(const j of [0,1])quad([lo[j][0],y0,lo[j][1]],[hi[j][0],y1,hi[j][1]],[hi[j][0],y1+1,hi[j][1]],[lo[j][0],y0+1,lo[j][1]]);
          quad([lo[0][0],y0+1,lo[0][1]],[hi[0][0],y1+1,hi[0][1]],[hi[1][0],y1+1,hi[1][1]],[lo[1][0],y0+1,lo[1][1]]);
          for(const end of ends)quad([end[0][0],end[2],end[0][1]],[end[1][0],end[2],end[1][1]],[end[1][0],end[2]+1,end[1][1]],[end[0][0],end[2]+1,end[0][1]]);
          for(let i=0;i<steps;i++)playerSolid('D6_stair_balustrade',rect(ff,other,edge,bb.v0+L*i/steps,bb.v0+L*(i+1)/steps),y0+(y1-y0)*i/steps-.05,y0+(y1-y0)*(i+1)/steps+1);
        }
      });
      for(const side of [-1,1]){const inner=side<0?b.u0+.02:b.u1-.02,outer=inner+side*.16;playerSolid('D6_stair_side',rect(f,Math.min(inner,outer),Math.max(inner,outer),b.v0-.16,b.v1),0,ceiling);}
    }
    if(q.id==='S8'||q.id==='S9')playerSolid(q.id+'_landing_pocket',landing,0,half-.3); // NQCOLLIDE3: fill the two low-headroom pockets, preserving the landing top.
    if(q.id==='S9')playerSolid('S9_landing_pocket_inner',clip(c,p=>uv(f,p)[1]+3,false),0,.5); // NQCOLLIDE3: enclosed extension behind the drum; retain its public front approach.
    feature(q.id+'_shell','stair-shell',()=>{
      for(const [P,y0,y1]of [[a,.08,half],[c,half,host.upperFloor+.08]]){
        const ff=basis(P[0],P[1]),bb=boxOf(P.map(p=>uv(ff,p))),L=bb.v1-bb.v0,verts=P.map(p=>[p[0],y0+(y1-y0)*(uv(ff,p)[1]-bb.v0)/L-.16,p[1]]);
        // WALLGAME: all flight soffits face the occupied space below them.
        B.mat('stucco').color(C.trim);B.poly(verts);
        // WALLGAME: close the stepped sides as well as the sloping underside.
        // T0/T1 use a continuous stringer over the step profile (at most one
        // riser proud); T2/T3 follow every tread. Walking faces are untouched.
        for(const u of [bb.u0,bb.u1]){
          if(HI)for(let i=0;i<steps;i++){
            const d0=bb.v0+L*i/steps,d1=bb.v0+L*(i+1)/steps,p0=at(ff,u,d0),p1=at(ff,u,d1),h0=y0+(y1-y0)*i/steps,h1=y0+(y1-y0)*(i+1)/steps;
            const face=[[p0[0],h0-.16,p0[1]],[p1[0],h1-.16,p1[1]],[p1[0],h1,p1[1]],[p0[0],h1,p0[1]]];
            B.poly(u===bb.u0?face:face.slice().reverse());
          }else{
            const p0=at(ff,u,bb.v0),p1=at(ff,u,bb.v1),last=at(ff,u,bb.v1-L/steps);
            const face=[[p0[0],y0-.16,p0[1]],[p1[0],y1-.16,p1[1]],[p1[0],y1,p1[1]],[last[0],y1,last[1]],[p0[0],y0+(y1-y0)/steps,p0[1]]];
            B.poly(u===bb.u0?face:face.slice().reverse());
          }
        }
      }
      B.mat('stucco').color(C.trim).flatPoly(landing,half-.16,{up:false});
      for(let i=0;i<landing.length;i++){const a=landing[i],b=landing[(i+1)%landing.length];B.quad([a[0],half-.16,a[1]],[b[0],half-.16,b[1]],[b[0],half,b[1]],[a[0],half,a[1]]);}
      if(q.id==='S2')wallEdge(at(f,b.u0+.02,b.v0),at(f,b.u1-.02,b.v0),host.eave-.22,{holes:[{u0:upperLeft-b.u0-.02,u1:b.u1-.12-b.u0-.02,v0:0,v1:2.3}],collision:false});
      else if(q.id==='D6_stair'){
        // D6CORE1: N119 landing window; the existing rear facade stays untouched.
        const a=at(f,b.u0+.02,b.v0),z=at(f,b.u1-.02,b.v0),ff=basis(a,z),hole={u0:.9,u1:ff.L-.9,v0:half+.7,v1:half+3.7,depth:.16,cap:false};
        wallEdge(a,z,ceiling,{holes:[hole],collision:false});B.push();B.onWall(a,z);
        rectangularGlazing({...hole,id:'D6_stair_window',host:'D6',facade:'stair-landing',row:0,bay:4,frame:ff,floor:half,ceiling,door:false,room:0,corridor:true,flushSurround:true});B.pop();
      }else prism(rect(f,b.u0+.02,b.u1-.02,b.v0-.16,b.v0),0,host.eave-.22,C.wall,{top:false});
      // NQFINAL: roof() owns this ceiling, continuous across room and stair.
      // INTEG2: STAIRCAM1 restores the WALLGAME walls below; the duplicate hall soffit stays removed.
      // WALLGAME: continue the plinth/storey/cornice bands across the back.
      // Keep S2's existing ground passage clear beneath its 2.3 m lintel.
      for(const [y0,y1]of [[0,.45],[host.upperFloor-.14,host.upperFloor+.08],[ceiling-.14,ceiling]]){
        const spans=q.id==='S2'&&y0<2.3?[[b.u0+.02,upperLeft],[b.u1-.12,b.u1-.02]]:[[b.u0+.02,b.u1-.02]];
        for(const [left,right]of spans){
          const a=at(f,left,b.v0+.006),c=at(f,right,b.v0+.006);
          B.mat('stucco').color(C.trim).quad([a[0],y0,a[1]],[c[0],y0,c[1]],[c[0],y1,c[1]],[a[0],y1,a[1]]);
        }
      }
      // WALLGAME: full-height masonry side returns close each stair hall at
      // the host shell. The surveyed rear passage and every collision record
      // remain unchanged. Bands are separate coplanar-free wall faces.
      for(const side of [-1,1]){
        const inner=side<0?b.u0+.02:b.u1-.02,outer=inner+side*.16;
        const face=(u,reverse,y0,y1,colour)=>{
          const a=at(f,u,b.v0-.16),c=at(f,u,b.v1);
          const P=[[a[0],y0,a[1]],[c[0],y0,c[1]],[c[0],y1,c[1]],[a[0],y1,a[1]]];
          B.mat('stucco').color(colour).poly(reverse?P.slice().reverse():P);
        };
        for(const [lo,hi,colour]of [[0,.45,C.trim],[.45,host.upperFloor-.14,C.wall],
          [host.upperFloor-.14,host.upperFloor+.08,C.trim],[host.upperFloor+.08,ceiling-.14,C.wall],[ceiling-.14,ceiling,C.trim]])
          face(inner,side<0,lo,hi,colour);
        face(outer,side>0,0,ceiling,C.wall);
        for(const v of [b.v0-.16,b.v1]){
          const a=at(f,inner,v),c=at(f,outer,v),P=[[a[0],0,a[1]],[c[0],0,c[1]],[c[0],ceiling,c[1]],[a[0],ceiling,a[1]]];
          B.mat('stucco').color(C.wall).poly((v===b.v1)===(side<0)?P.slice().reverse():P);
        }
      }
    },{footprint:q.poly});
  }

  for(const id of ['D1','D2','D3','D4','D6','D7','D8','D9','J1','J2','G1a','G1b','N1','P1'])footprints[id]=E[id].poly;
  const holes=Object.values(footprints).concat([E.D4.loggia],['H1','H2','H3','H4'].map(id=>E[id].poly),NQ_PLAN.publicSurfaceExclusions);
  const ground=difference(triangles(LOT),holes);
  feature('Y1','yard',()=>{for(const P of ground)flat(P,.08,0xcacbc3,'nq_paving');},{polygons:ground,footprint:E.Y1.poly});
  const yardSurface=surface('ground_yard',LOT,.08);
  for(const [id,P]of Object.entries(footprints)){
    feature('ground_'+id,'room-floor',()=>flat(P,.08,C.paving),{footprint:P});surface('ground_'+id,P,.08);
  }

  for(const id of ['D7','D8']){
    const q=E[id],front=frameOf(q),R=wallRing(q.poly);
    feature(id,'building',()=>R.forEach((a,i)=>{
      const b=R[(i+1)%R.length],m=centre([a,b]);if(Math.abs(uv(front,m)[1])<.12)return;
      const eastEnd=Math.abs(a[0]-b[0])<5&&m[0]>centre(q.poly)[0];
      if(eastEnd){const L=Math.hypot(...sub(b,a)),closed=id==='D8',end=closed?Math.min(L-.55,4.1):L-.55;wallEdge(a,b,q.eave,{holes:[{u0:.55,u1:end,v0:0,v1:3.1,...(closed?{arch:'seg',rise:.45}:{})},{u0:.55,u1:end,v0:q.upperFloor+.95,v1:q.eave-.3,...(closed?{arch:'seg',rise:.38}:{})}]});if(closed){B.push();B.onWall(a,b);windowPanel(L-2.2,.2,L-.8,2.65,.012);B.pop();}}
      else {
        const holes=[];
        // NQLINK1: D7's skewed west end is just outside J1's polygon, so the
        // exterior-wall cull kept a wall across both verandas (PC24, N111–116).
        // Open only the corridor width; the visible arch and collision share it.
        if(id==='D7'&&Math.abs(uv(front,m)[0])<.3){
          const edge=basis(a,b),us=[-.6,-q.verandaDepth].map(v=>{
            const t=(v-uv(front,a)[1])/(uv(front,b)[1]-uv(front,a)[1]);
            return t*edge.L;
          }).sort((a,b)=>a-b);
          for(const y of [0,q.upperFloor])holes.push({u0:us[0],u1:us[1],v0:y,v1:y+3,arch:'seg',rise:.2,passage:true});
          // The retained 0.6 m jamb is below the generic long-wall filter.
          playerSolid('NQLINK1_D7_end_jamb',rect(edge,us[1],edge.L,-.18,0),0,q.eave);
        }
        if(id==='D7'&&uv(front,m)[1]<-4&&Math.abs(dot(unit(sub(b,a)),front.u))>.9){
          const box=boxOf(E.S2.poly.map(p=>uv(front,p))),middle=(box.u0+box.u1)/2,edge=basis(a,b),us=[middle-.08,box.u1-.12].map(u=>uv(edge,at(front,u,0))[0]).sort((a,b)=>a-b);
          holes.push({u0:us[0],u1:us[1],v0:0,v1:2.3,passage:true});
        }
        const rear=uv(front,m)[1]<-4&&Math.abs(dot(unit(sub(b,a)),front.u))>.9;
        if(rear)facadeScreens(q,basis(a,b),{facade:'rear',bays:13,rows:[1.05,q.upperFloor+1.0],floors:[0,q.upperFloor],ceilingStep:q.upperFloor,shutters:true,maxWidth:1.85,skip:id==='D7'?[[0,10],[0,10]]:[[12],[12]],legacyHoles:holes,exterior:id});
        else wallEdge(a,b,q.eave,{exterior:id,holes});
      }
    }),{storeys:2,eave:q.eave,footprint:q.poly});
    const f=arcade(q);roof(q);
    const room=clip(q.poly,p=>uv(f,p)[1]+q.verandaDepth,false),cuts=id==='D7'?[E.S2.poly,E.S8.poly]:[E.S9.poly];
    for(const [i,P]of difference(triangles(room),cuts).entries()){feature(id+'_room_'+i,'room-floor',()=>flat(P,q.upperFloor+.08,0xc3ac94));surface(id+'_room_'+i,P,q.upperFloor+.08,{ceiling:q.eave-.22});}
    // D6CORE1 D: D7/D8 already put doors behind the veranda. Complete their
    // mapped room divisions and lower ceilings without touching any stair bay.
    for(const [row,rooms]of NQ_OPENINGS[id].rooms.entries())for(const number of new Set(rooms.filter(Boolean))){
      const bays=rooms.flatMap((n,i)=>n===number?[i]:[]),lo=Math.min(...bays)*f.L/q.bays,hi=(Math.max(...bays)+1)*f.L/q.bays;
      const P=clip(clip(clip(q.poly,p=>uv(f,p)[0]-lo),p=>hi-uv(f,p)[0]),p=>-q.verandaDepth-.225-uv(f,p)[1]);
      const floor=row*q.upperFloor,ceiling=row?q.eave-.22:q.upperFloor-.22;
      feature(id+'_classroom_'+number,'classroom-shell',()=>{
        for(const u of [lo,hi]){
          const ends=P.filter(p=>Math.abs(uv(f,p)[0]-u)<.001).sort((a,b)=>uv(f,a)[1]-uv(f,b)[1]);
          if(ends.length<2||u<.01||u>f.L-.01)continue;
          const [a,b]=[ends[0],ends.at(-1)];B.mat('stucco').color(C.wall).quad([a[0],floor+.08,a[1]],[b[0],floor+.08,b[1]],[b[0],ceiling,b[1]],[a[0],ceiling,a[1]]);
        }
        if(!row){colour('soffit');B.flatPoly(P,ceiling,{up:false});}
      },{room:number,row,host:id,footprint:P,floor,ceiling,rearWindows:true,interior:'NQROOMS2'});
    }
    buildingInfo[id]={storeys:2,bays:q.bays,eave:q.eave,ridge:q.ridge,arcadeFloors:2,eastEnd:id==='D7'?'loggia':'gable'};
  }
  // NQLINK1: close the surveyed 0.12–0.16 m seam between D7 and J1.
  // Emit only the uncovered floor, avoiding coplanar patches on either block.
  const link7=frameOf(E.D7),link1=frameOf(E.J1),link7End=rect(link7,-2.4,0,-2.2,-.6);
  const link7Gap=difference(triangles(link7End),[E.J1.poly]);
  for(const [i,P]of link7Gap.entries()){
    feature('NQLINK1_D7_J1_floor_'+i,'corridor',()=>flat(P,E.D7.upperFloor+.08,0xbfae95));
    surface('NQLINK1_D7_J1_floor_'+i,P,E.D7.upperFloor+.08,{ceiling:E.D7.eave-.22});
  }
  // Complete the short corner soffit; the block soffits remain NQFINAL's scope.
  const link7Soffits=difference(triangles(link7End),[rect(link1,0,link1.L,-2.2,-.18)]);
  feature('NQLINK1_D7_J1_soffit','corridor-soffit',()=>{
    colour('soffit');for(const y of [E.D7.upperFloor-.22,E.D7.eave-.22])for(const P of link7Soffits)B.flatPoly(P,y,{up:false});
  });
  const d6=E.D6,cf=frameOf(d6),R6=wallRing(d6.poly);
  const d6Stair={id:'D6_stair',poly:rect(cf,cf.L/2-d6.centralStair.width/2,cf.L/2+d6.centralStair.width/2,d6.centralStair.front-d6.centralStair.depth,d6.centralStair.front)}; // D6CORE1
  const d6Slab=difference(triangles(d6.poly),[d6Stair.poly]); // D6CORE1: the stair void is absent from both slab faces and the deck index.
  feature('D6','building',()=>{
    for(let i=0;i<R6.length;i++){
      const a=R6[i],b=R6[(i+1)%R6.length];if(Math.abs(uv(cf,centre([a,b]))[1])<.12)continue;const f=basis(a,b);
      if(f.n[0]<-.8&&f.L>30){
        // D6CORE1 C: the landing window reaches the real rear facade, rather than a blind pocket.
        const half=(d6.upperFloor+.08)/2,hole={u0:f.L/2-1.8,u1:f.L/2+1.8,v0:half+.7,v1:half+3.7,depth:.225,cap:false};
        facadeScreens(d6,f,{facade:'rear',bays:9,rows:[1.05,6.0],floors:[0,5],ceilingStep:5,shutters:true,maxWidth:2.1,exterior:'D6',skip:[[4],[4]],legacyHoles:[hole]});
        B.push();B.onWall(a,b);rectangularGlazing({...hole,id:'D6_stair_rear_glass',host:'D6',facade:'stair-rear',row:0,bay:4,frame:f,floor:half,ceiling:d6.eave,door:false,room:0,corridor:true,flushSurround:true});B.pop();
      }else wallEdge(a,b,d6.eave,{exterior:'D6'});
    }
    const L=cf.L,bw=L/9;B.push();B.onWall(cf.a,at(cf,L,0));
    for(let i=0;i<9;i++){
      if(i===4||i===5)continue;
      const count=i===3?3:1,w=count*bw,x0=i*bw,x1=x0+w,projection=i===3?d6.projection:0;
      const opening=i===3?{u0:(w-d6.stageWidth)/2,u1:(w+d6.stageWidth)/2,v0:0,v1:3.5,depth:d6.stageReveal,cap:false}:null,upper=[];
      // NQWIN1: tall glazed arches survive every tier; all six lower side bays are glazed too.
      for(let j=0;j<count;j++)upper.push({u0:j*bw+bw*.22,u1:j*bw+bw*.78,v0:5.7,v1:9.3,arch:'seg',rise:d6.windowArchRise,depth:d6.windowReveal,cap:false});
      const lower=opening?[]:[{u0:bw*.20,u1:bw*.80,v0:.85,v1:3.6,depth:d6.windowReveal,cap:false}]; // D6CORE1: corridor windows, never classroom doors.
      B.push().translate(x0,0,projection);B.mat('stucco').color(C.wall);
      B.wall(w,0,d6.eave,[...(opening?[opening]:lower),...upper],{depth:d6.windowReveal,revealColor:C.trim});
      for(let j=0;j<count;j++){
        const frame=basis(at(cf,x0,projection),at(cf,x1,projection)),bay=i+j;
        if(!opening)rectangularGlazing({...lower[0],id:'D6_opening_0_'+bay,host:'D6',facade:'yard',row:0,bay,frame,floor:0,ceiling:d6.upperFloor,room:0,door:false,corridor:true}); // D6CORE1
        feature('D6_window_'+bay,'window-reveal',()=>{
          tallArchedWindow({...upper[j],id:'D6_opening_1_'+bay,host:'D6',facade:'yard',row:1,bay,frame,floor:d6.upperFloor,ceiling:d6.eave,room:0,corridor:true}); // D6CORE1
        },{reveal:d6.windowReveal,arch:1,wallProjection:projection});
      }
      B.mat('stucco').color(C.trim);if(HI)B.box(w/2,4.75,.04,w,.28,.08,{skip:['nz']});else panel(0,4.61,w,4.89,.012);panel(0,d6.eave-.22,w,d6.eave,.08);
      if(i===3){B.color(C.wall);for(const x of [0,w])B.quad([x,0,0],[x,0,-projection],[x,d6.eave,-projection],[x,d6.eave,0]);}
      B.pop();
      if(opening){stripSolid(cf,x0,x0+opening.u0,-.18,projection,d6.eave);stripSolid(cf,x0+opening.u1,x1,-.18,projection,d6.eave);}else stripSolid(cf,x0,x1,-.18,projection,d6.eave);
    }B.pop();
  },{footprint:d6.poly,storeys:2,bays:9,projectingBays:3,eave:d6.eave});roof(d6);
  // D6CORE1: owner 20/11: D6 corridor section and central stair.
  // Reserve the middle hall; four actual room shells occupy the rear wings.
  const d6Inner=basis(at(cf,0,-2.2),at(cf,cf.L,-2.2)),d6Bay=cf.L/9;
  function d6Classrooms(row){
    const floor=row*d6.upperFloor,ceiling=row?d6.eave-.22:d6.upperFloor-.22;
    const spans=[[0,2,1],[2,3.8,2],[5.2,7,6],[7,9,7]],specs=[];
    for(const [lo,hi,bay] of spans){
      const room=NQ_OPENINGS.D6.rooms[row][bay],x=(bay+.5)*d6Bay;
      const common={host:'D6',facade:row?'upper-corridor':'ground-corridor',row,bay,frame:d6Inner,floor,ceiling,room,
        depth:NQ_OPENINGS.reveal,nqwin1:true,cap:false,roomGlass:true,grille:true};
      specs.push({...common,id:row?'D6_corridor_entry_'+bay:'D6_ground_entry_'+bay,u0:x-1.3,u1:x+1.3,v0:floor+.08,v1:floor+3.6,door:true});
      const wx=(bay+.5>(lo+hi)/2?lo+.65:hi-.65)*d6Bay;
      specs.push({...common,id:'D6_room_window_'+row+'_'+bay,u0:wx-.85,u1:wx+.85,v0:floor+1,v1:floor+3.6,door:false,room:0,roomNumber:room,grille:false});
      const P=clip(clip(clip(d6.poly,p=>uv(cf,p)[0]-lo*d6Bay),p=>hi*d6Bay-uv(cf,p)[0]),p=>-2.425-uv(cf,p)[1]);
      feature('D6_room_'+room,'classroom-shell',()=>{
        for(const u of [lo*d6Bay,hi*d6Bay]){
          const edge=P.filter(p=>Math.abs(uv(cf,p)[0]-u)<.001).sort((a,b)=>uv(cf,a)[1]-uv(cf,b)[1]);
          if(edge.length<2||lo===0&&u===0||hi===9&&u===9*d6Bay)continue;
          const [a,b]=[edge[0],edge.at(-1)];B.mat('stucco').color(C.wall).quad([a[0],floor+.08,a[1]],[b[0],floor+.08,b[1]],[b[0],ceiling,b[1]],[a[0],ceiling,a[1]]);
        }
      },{room,row,footprint:P,floor,ceiling,rearWindows:true,interior:'NQROOMS2'});
    }
    const hall={u0:3.8*d6Bay,u1:5.2*d6Bay,v0:floor,v1:ceiling,passage:true,cap:false};
    B.push();B.onWall(d6Inner.a,at(d6Inner,d6Inner.L,0));
    feature(row?'NQEND1_D6_corridor_wall':'D6_partition_0','room-wall',()=>B.mat('stucco').color(C.wall).wall(cf.L,floor,ceiling,[...specs,hall],{depth:NQ_OPENINGS.reveal,revealColor:C.trim}));
    for(const o of specs)rectangularGlazing(o);B.pop();
    camWalls.push(...[rect(cf,0,3.8*d6Bay,-2.425,-2.2),rect(cf,5.2*d6Bay,cf.L,-2.425,-2.2)].map(ring=>({ring,y0:floor,y1:ceiling})));
  }
  d6Classrooms(0);
  feature('D6_ground_ceiling','corridor-soffit',()=>{colour('soffit');for(const P of d6Slab)B.flatPoly(P,d6.upperFloor-.22,{up:false});});
  surface('D6_ground_corridor',rect(cf,0,cf.L,-2.2,-.18),.08,{ceiling:d6.upperFloor-.22});
  // D6CORE1: the existing podium is 0.72 m above the corridor. Its central
  // doorway needs a real threshold flight and a matching rear-collider gap.
  flight('D6_entrance_steps',rect(cf,cf.L/2-2.75,cf.L/2+2.75,-.95,.01),.08,.8,{steps:5,solidBelow:true});
  d6Classrooms(1); // D6CORE1 B: P27-P24 use the same door screen and rear room section as P6-P9.
  feature('D6_stage_canopy','canopy',()=>{B.push();B.onWall(cf.a,at(cf,cf.L,0));B.mat('stucco').color(C.trim);B.box(cf.L/2,d6.canopyHeight+.15,d6.projection+d6.canopyDepth/2,cf.L/3,.3,d6.canopyDepth,{skip:['nz']});B.pop();},{opening:d6.stageWidth,reveal:d6.stageReveal,front:d6.projection+d6.canopyDepth,underside:d6.canopyHeight});
  // NQCAM2: the stage-door canopy is a camera ceiling for whoever stands at the D1 door under it.
  camRoofs.push({ring:rect(cf,cf.L/3,2*cf.L/3,d6.projection,d6.projection+d6.canopyDepth),y0:d6.canopyHeight,y1:d6.canopyHeight+.3,cover:true});
  const clockCentre=E.C1.point,clockNormal=unit(sub(E.G1.point,clockCentre)),clockT=[clockNormal[1],-clockNormal[0]],half=E.C2.span/2,clockWall=add(clockCentre,mul(clockNormal,d6.projection-E.C1.frontOffset)),clockA=add(clockWall,mul(clockT,-half));
  feature('C2','clock',()=>{
    B.push();B.onWall(clockA,add(clockA,mul(clockT,E.C2.span)));
    const q=E.C2,span=q.span,apex=q.top,base=q.base,front=q.vergeForward,tympanum=front-q.recess,dial=E.C1.frontOffset-d6.projection;
    colour('ochre');B.poly([[0,base,tympanum],[span,base,tympanum],[half,apex-q.fascia,tympanum]]);
    feature('C2_tile_planes','pediment-roof',()=>{
      B.mat('tileFR').color(C.roof);
      for(const side of [-1,1]){
        const P=clip(pedimentJoin,p=>side*p[0]);
        B.poly((signedArea(P)>0?P.slice().reverse():P).map(([u,v])=>[u+half,base+(apex-base)*(1-Math.abs(u)/half),v]));
      }
    },{backDepth:q.roofDepth});
    feature('C2_verge','pediment-fascia',()=>{
      colour('iron');for(const [a,b]of [[[0,base],[half,apex]],[[half,apex],[span,base]]])B.quad([a[0],a[1]-q.fascia,front],[b[0],b[1]-q.fascia,front],[b[0],b[1],front],[a[0],a[1],front]);
    },{outerSpan:span,outerRise:apex-base,forward:front});
    feature('C2_soffit','pediment-soffit',()=>{
      colour('soffit');for(const [a,b]of [[[0,base],[half,apex]],[[half,apex],[span,base]]])B.quad([a[0],a[1]-q.fascia,tympanum],[b[0],b[1]-q.fascia,tympanum],[b[0],b[1]-q.fascia,front],[a[0],a[1]-q.fascia,front]);
    });
    feature('C2_moulding','pediment-moulding',()=>{
      colour('trim');for(const [a,b]of [[[.2,base-.12],[half,apex-q.fascia-.1]],[[half,apex-q.fascia-.1],[span-.2,base-.12]]])B.quad([a[0],a[1]-q.moulding,tympanum+.04],[b[0],b[1]-q.moulding,tympanum+.04],[b[0],b[1],tympanum+.04],[a[0],a[1],tympanum+.04]);
      panel(half-1.2,base-.45,half+1.2,base+1.25,tympanum+.018);colour('ochre');panel(half-1.12,base-.37,half+1.12,base+1.16,tympanum+.022);
      colour('trim');for(let j=0;j<5;j++)for(const sign of [-1,1]){const x=half+sign*.68;panel(sign<0?x-.42:x,base+.38+j*.14,sign<0?x:x+.42,base+.42+j*.14,tympanum+.027);}
    });
    feature('C1','round-clock',()=>{
      const c=E.C1,n=HI?32:20,P=Array.from({length:n},(_,i)=>[half+c.radius*Math.cos(i*Math.PI*2/n),c.centre+c.radius*Math.sin(i*Math.PI*2/n)]);
      B.mat('flat').color(0xfaf8e8);B.flatPolyZ(P,dial);
      B.color(C.iron);for(let i=0;i<12;i++){const a=Math.PI/2-i*Math.PI/6;B.push().translate(half+Math.cos(a)*c.radius*.84,c.centre+Math.sin(a)*c.radius*.84,dial+.003).rotateZ(a);B.quad([-.035,-.01,0],[.035,-.01,0],[.035,.01,0],[-.035,.01,0]);B.pop();}
      for(const [angle,len]of [[Math.PI*.67,.26],[Math.PI*.17,.4]]){B.push().translate(half,c.centre,dial+.008).rotateZ(angle);panel(-.03,-.02,len,.02);B.pop();}
    });
    feature('C1_ring_stem','clock-surround',()=>{
      const c=E.C1,n=HI?32:20;colour('trim');for(let i=0;i<n;i++){const P=(r,j)=>[half+r*Math.cos(j*Math.PI*2/n),c.centre+r*Math.sin(j*Math.PI*2/n),dial+.002];B.quad(P(c.radius+.025,i),P(c.ringRadius,i),P(c.ringRadius,i+1),P(c.radius+.025,i+1));}
      panel(half-.105,base-1.4,half+.105,c.centre-c.ringRadius,dial+.025);
    });
    feature('C2_consoles','lattice-console',()=>{
      const top=base-.12,bottom=top-q.consoleHeight;
      for(const offset of [-q.consoleOffset,q.consoleOffset]){
        const x=half+offset,w=q.consoleWidth;colour('iron');
        if(!HI){panel(x-w/2,bottom,x+w/2,top,.07);colour('iron');for(const sign of [-1,1])B.quad([x-sign*w*.4,bottom+.2,.071],[x-sign*w*.4+.035,bottom+.2,.071],[x+sign*w*.4+.035,top-.2,.071],[x+sign*w*.4,top-.2,.071]);colour('iron');continue;}
        for(const side of [-1,1])B.box(x+side*(w/2-.05),(top+bottom)/2,.08,.1,q.consoleHeight,.1,{skip:['bottom','top','nz']});
        for(const y of [bottom+.15,top-.15])B.box(x,y,q.consoleDepth/2,w,.1,q.consoleDepth,{skip:['bottom','top','nz']});
        for(const sign of [-1,1]){const dx=w*.8,dy=q.consoleHeight*.72;B.push().translate(x,(top+bottom)/2,.13).rotateZ(sign*Math.atan2(dy,dx));B.box(0,0,0,Math.hypot(dx,dy),.05,.05,{skip:['bottom','top','nz']});B.pop();}
        colour('iron');for(const y of [bottom,top-.1])panel(x-w/2-.05,y,x+w/2+.05,y+.1,HI?.14:.072);
      }
    },{width:q.consoleWidth,height:q.consoleHeight,depth:q.consoleDepth});
    B.pop();
  },{centre:[clockCentre[0],NQ_PLAN.Y0+E.C1.centre,clockCentre[1]],normal:clockNormal,radius:E.C1.radius});
  for(const u of [0,cf.L-.3])feature('D6_parapet_'+u,'parapet',()=>prism(rect(cf,u,u+.3,-5.8,0),d6.eave,d6.eave+1.1,C.wall));
  feature('D6_upper_floor','corridor',()=>{for(const P of d6Slab)flat(P,d6.upperFloor+.08,C.red);});for(const [i,P]of d6Slab.entries())surface('D6_upper_floor'+(i?'_'+i:''),P,d6.upperFloor+.08,{ceiling:d6.eave-.22}); // D6CORE1
  stairwell(d6Stair,d6); // D6CORE1: one additional hall record; cam_stairs.js solver remains unchanged.
  feature('D6_braces','eave-braces',()=>{B.push();B.onWall(cf.a,at(cf,cf.L,0));B.mat('stucco').color(C.trim);for(const u of [1,cf.L-1])B.poly([[u-.25,d6.eave-.8,.04],[u+.25,d6.eave-.1,.04],[u-.25,d6.eave-.1,.04]]);B.pop();});
  buildingInfo.D6={storeys:2,bays:9,projectingBays:3,eave:d6.eave,ridge:d6.ridge,upperFloor:d6.upperFloor};

  for(const id of ['J1','J2']){
    const q=E[id],R=wallRing(q.poly),ff=frameOf(q);
    feature(id,'building',()=>{for(let i=0;i<R.length;i++){
      const a=R[i],b=R[(i+1)%R.length];
      if(Math.abs(uv(ff,centre([a,b]))[1])<.5){
        // NQFINAL: only the real arcade span replaces the facade. A collinear
        // wing extension still needs its shell above a lower neighbour.
        const ua=uv(ff,a)[0],ub=uv(ff,b)[0],ts=[0,1];
        for(const end of [0,ff.L]){const t=(end-ua)/(ub-ua);if(t>0&&t<1)ts.push(t);}
        ts.sort((a,b)=>a-b);
        for(let j=1;j<ts.length;j++){
          const lo=ts[j-1],hi=ts[j],u=ua+(ub-ua)*(lo+hi)/2;
          if(u<-.001||u>ff.L+.001)wallEdge(add(a,mul(sub(b,a),lo)),add(a,mul(sub(b,a),hi)),q.eave,{exterior:id,joinOnly:true});
        }
        continue;
      }
      const edge=basis(a,b),rear=(id==='J1'&&i===2)||(id==='J2'&&(i===2||i===3));
      if(rear)facadeScreens(q,edge,{facade:'rear'+i,bays:2,rows:[1.05,q.upperFloor+1],floors:[0,q.upperFloor],ceilingStep:q.upperFloor,shutters:true,maxWidth:1.85,exterior:id});
      else wallEdge(a,b,q.eave,{exterior:id});
    }},{footprint:q.poly,storeys:2,eave:q.eave});
    arcade(q,{face:q.yard_face,bays:2,depth:2.2,backWall:false});
    // NQEND1 B: A2 hall entries sit behind the existing open arcade. Give
    // each its own recessed arched timber/glass screen in the room wall.
    if(id==='J2'){
      const f=basis(at(ff,0,-2.2),at(ff,ff.L,-2.2)),x=ff.L*.75,w=2.2;
      const specs=[0,1].map(row=>({id:'J2_hall_entry_'+row,host:id,facade:'hall',row,bay:1,frame:f,
        u0:x-w/2,u1:x+w/2,v0:row*q.upperFloor+.08,v1:(row+1)*q.upperFloor-.35,
        floor:row*q.upperFloor,ceiling:(row+1)*q.upperFloor,arch:'seg',rise:w*NQ_OPENINGS.archRatio,
        depth:NQ_OPENINGS.reveal,nqwin1:true,cap:false,door:true,room:0}));
      wallEdge(f.a,at(f,f.L,0),q.eave,{holes:specs,collision:false});
      B.push();B.onWall(f.a,at(f,f.L,0));for(const o of specs)archedDoorScreen(o);B.pop();
    }
    const well=id==='J1'?rect(ff,.7,Math.min(ff.L-.5,3.7),-10.2,-2.2):[],terrace=id==='J2'?rect(cf,...q.terraceBox):[];
    for(const [i,P]of difference(triangles(q.poly),well.length?[well]:[]).entries()){feature(id+'_deck_'+i,'corridor',()=>flat(P,q.upperFloor+.08,C.red));surface(id+'_deck_'+i,P,q.upperFloor+.08,terrace.length&&(inside(centre(P),terrace)||terrace.some(p=>inside(p,P))||P.some(p=>inside(p,terrace)))?{}:{ceiling:q.eave-.22});}
    roof(q,{holes:well.length?[well]:terrace.length?[terrace]:[],...(id==='J1'?{f:frameOf(E.D7),reference:boxOf(E.D7.poly.map(p=>uv(frameOf(E.D7),p)))}:{})});
    if(id==='J2'){feature('J2_terrace_rail','balustrade',()=>{B.mat('stucco').color(C.trim);const a=terrace[0],b=terrace[1];if(a&&b)prism(rect(basis(a,b),0,Math.hypot(...sub(b,a)),-.08,.08),q.upperFloor+.08,q.upperFloor+1.0,C.trim);});}
    // NQLINK1 / PC22: six real treads approach D6 from the connector. The
    // former transverse flight sat inside D6's higher slab and was bypassed.
    const end=basis(id==='J1'?d6.poly[1]:d6.poly[0],id==='J1'?d6.poly[2]:d6.poly.at(-1));
    const near=at(end,.6,0),far=at(end,2.2,0),approach=id==='J1'?basis(far,near):basis(near,far);
    flight(id+'_A3_steps',rect(approach,0,approach.L,-1.8,0),q.upperFloor+.08,d6.upperFloor+.08,{steps:6,ceiling:q.eave-.22});
    buildingInfo[id]={storeys:2,eave:q.eave,ridge:q.ridge,upperFloor:q.upperFloor,lightWell:id==='J1'?[3,8]:null};
  }
  const d1=E.D1,r1=wallRing(d1.poly);
  feature('D1','building',()=>{for(let i=0;i<r1.length;i++){
    const a=r1[i],b=r1[(i+1)%r1.length],f=basis(a,b),south=f.n[1]>.5,holes=[];
    if(south&&f.L>25)for(let j=2;j<7;j++)holes.push({u0:j*f.L/9+.25,u1:(j+1)*f.L/9-.25,v0:0,v1:5.3});
    const bays=Math.max(3,Math.round(f.L/4.3)),north=f.n[1]<-.5,open=south&&f.L>25?[2,3,4,5,6]:[];
    facadeScreens(d1,f,{facade:'edge'+i,bays,rows:[.8,3.5,6.75,9.65],floors:[0,3.2,6.1,9.2],ceilingStep:3.2,shutters:north||f.n[0]<-.5,skip:[open,open],legacyHoles:holes});
    // The hall/library portals stay their full original width and open height.
    B.push();B.onWall(a,b);for(const [j,h]of holes.entries())rectangularGlazing({...h,v0:.08,id:'D1_entry_'+j,host:'D1',facade:'yard-entry',row:0,bay:j+2,frame:f,floor:0,ceiling:6.1,door:true,room:0,clearDoor:h.u1-h.u0,depth:.225});B.pop();
  }},{footprint:d1.poly,storeys:3,windowRows:4,groundFloor:d1.groundFloor,eave:d1.eave});roof(d1);
  // NQROOF1: the street cross gable is emitted by roof(d1)'s union above.
  buildingInfo.D1={storeys:3,windowRows:4,groundFloor:6.1,eave:d1.eave,ridge:d1.ridge,crossGables:1,crossGableFraction:.49};
  const d2=E.D2,d2ring=wallRing(d2.poly),north2=d2ring.map((a,i)=>[a,d2ring[(i+1)%d2ring.length]]).sort((a,b)=>centre(a)[1]-centre(b)[1])[0],nf2=basis(...north2);
  feature('D2','building',()=>{
    for(let i=0;i<d2ring.length;i++){
      const a=d2ring[i],b=d2ring[(i+1)%d2ring.length],f=basis(a,b),isNorth=a===north2[0];
      if(isNorth){const count=Math.max(4,Math.round(f.L/3.6)),bw=f.L/count,holes=[];for(let j=0;j<count;j++)holes.push({u0:j*bw+bw*.05,u1:(j+1)*bw-bw*.05,v0:d2.slabHeight+.38,v1:7.6,depth:.225,nqwin1:true});wallEdge(a,b,d2.eave,{holes,collisionHoles:[]});}
      if(!isNorth){
        const west=f.n[0]<-.5,bays=Math.max(2,Math.round(f.L/4));
        if(west){
          // NQEND1 B: a rectangular glazed gym portal between the two
          // surveyed west-face window bays; keep the original player wall.
          const x=f.L/2,o={id:'D2_gym_entry',host:'D2',facade:'west-entry',row:0,bay:0,frame:f,
            u0:x-.85,u1:x+.85,v0:.08,v1:3.5,floor:0,ceiling:d2.slabHeight,
            depth:NQ_OPENINGS.reveal,nqwin1:true,flushSurround:true,cap:false,door:true,room:0};
          wallEdge(a,b,d2.eave,{holes:[o],collisionHoles:[]});windows(f,d2.eave,[1.1,5.4],bays,{cell:3});
          B.push();B.onWall(a,b);rectangularGlazing(o);B.pop();
        }
        else facadeScreens(d2,f,{facade:'edge'+i,bays,rows:[1.1,5.4],floors:[0,4.65],ceilingStep:4.65,maxWidth:2.1});
        if(west&&HI)feature('D2_west_panels','panel-moulding',()=>{
          B.push();B.onWall(a,b);B.mat('stucco').color(C.trim);const bw=f.L/bays,z=d2.westPanelProjection;
          for(const y of [1.1,5.4])for(let j=0;j<bays;j++){const x=bw*(j+.5),w=Math.min(1.65,bw*.58);for(const u of [x-w/2,x+w/2])B.box(u,y+.95,z/2,.12,2.02,z,{skip:['top','bottom','nz']});for(const h of [y,y+1.9])B.box(x,h,z/2,w,.12,z,{skip:['bottom','nz']});}B.pop();
        });
      }
    }
    k.solid(d2.poly,d2.eave,{local:false});
  },{footprint:d2.poly,storeys:2,eave:d2.eave,closedGroundFloor:true});
  // INTEG2: one owner per plane. NQROOF1's parapet street face owns the slab plane from 7.82 m up to the ridge;
  // NQWIN2's rebuilt bay walls stop there instead of running to the eave underneath it (the finisher used to drop the overlap).
  const d2StreetTop=7.82;
  feature('D2_NDC_facade','solid-relief',()=>{
    const L=nf2.L,bays=Math.max(4,Math.round(L/3.6)),bw=L/bays;B.push();B.onWall(...north2);
    B.mat('stucco').color(C.trim);B.box(L/2,d2.slabHeight-d2.slabThickness/2,d2.slabDepth/2,L,d2.slabThickness,d2.slabDepth,{skip:['nz']});
    for(let i=0;i<bays;i++){
      const x=bw*(i+.5),h={u0:x-bw*.45,u1:x+bw*.45,v0:d2.slabHeight+.38,v1:7.6,depth:d2.glassRecess,cap:false};
      B.push().translate(i*bw,0,d2.slabDepth);B.mat('stucco').color(C.wall);B.wall(bw,d2.slabHeight,d2StreetTop,[{...h,u0:bw*.05,u1:bw*.95}],{depth:d2.glassRecess,revealColor:C.trim});B.pop();
      B.push().translate(0,0,d2.slabDepth);rectangularGlazing({...h,id:'D2_north_1_'+i,host:'D2',facade:'north',row:1,bay:i,frame:basis(at(nf2,0,d2.slabDepth),at(nf2,L,d2.slabDepth)),floor:d2.slabHeight,ceiling:d2.eave,room:0});B.pop();
      windowPanel(i*bw+.08,d2.slabHeight-.27,(i+1)*bw-.08,d2.slabHeight-.04,d2.slabDepth+.005,3);
      B.mat('stucco').color(C.trim);const rise=(bw-.4)*.15,spring=3.75-rise;
      for(let j=0;j<4;j++){const u0=i*bw+.2+(bw-.4)*j/4,u1=i*bw+.2+(bw-.4)*(j+1)/4,y0=spring+rise*Math.sin(j*Math.PI/4),y1=spring+rise*Math.sin((j+1)*Math.PI/4);B.quad([u0,y0-.12,.08],[u1,y1-.12,.08],[u1,y1,.08],[u0,y0,.08]);}
      windowPanel(i*bw+.22,.45,(i+1)*bw-.22,1.2,.014,3);
    }
    B.mat('stucco').color(C.trim);for(let i=0;i<=bays;i++){const x=Math.max(.12,Math.min(L-.12,i*bw));B.box(x,2.15,.05,.24,4.3,.1,{skip:['bottom','top','nz']});}
    B.box(L/2,7.82,d2.slabDepth/2,L,.3,d2.slabDepth,{skip:['nz']});
    for(const y of [8.2,8.72])B.box(L/2,y,d2.slabDepth/2,L,.18,d2.slabDepth,{skip:['bottom','nz']});
    B.pop();
  },{slabDepth:d2.slabDepth,glassRecess:d2.glassRecess});
  // The upper extension is enclosed, never an invented open arcade.
  feature('D2_upper_returns','upper-wall',()=>{
    B.mat('stucco').color(C.wall);for(const u of [0,nf2.L]){const a=at(nf2,u,0),b=at(nf2,u,d2.slabDepth);B.quad([a[0],d2.slabHeight,a[1]],[b[0],d2.slabHeight,b[1]],[b[0],d2.eave,b[1]],[a[0],d2.eave,a[1]]);}
  });
  const roofFrame=basis(d2.poly[0],d2.poly[1]),roofBox=boxOf(d2.poly.map(p=>uv(roofFrame,p))),roofInner=rect(roofFrame,roofBox.u0+d2.roofInset,roofBox.u1-d2.roofInset,roofBox.v0+d2.roofInset,roofBox.v1-d2.roofInset),roofShort=Math.min(roofBox.u1-roofBox.u0,roofBox.v1-roofBox.v0)-2*d2.roofInset,tileEave=d2.eave+.08;
  roof(d2,{P:roofInner,eave:tileEave,ridge:d2.ridge,overhang:0});
  // NQROOF1: photos N140/N141 show an inset roof behind a solid parapet.
  // Its finished deck includes the enclosed street extension; the tiles sit
  // above the ceiling and the coping has an inner face down to that deck.
  // Keep both old corners: moving them alone cuts a wedge off the skewed
  // east wall. This boundary is the union of the shell and its extension.
  const d2deck=d2ring.flatMap(p=>p===north2[0]?[p,add(p,mul(nf2.n,d2.slabDepth))]:p===north2[1]?[add(p,mul(nf2.n,d2.slabDepth)),p]:[p]),deckY=d2.eave+.015;
  feature('D2_roof_deck','roof',()=>flat(d2deck,deckY,0xc8b69b),{finished:true,roofKind:0,eavePolygon:d2deck});
  feature('D2_roof_gutter','roof-gutter',()=>{
    const r=d2.roofInset-.08,P=rect(roofFrame,roofBox.u0+r,roofBox.u1-r,roofBox.v0+r,roofBox.v1-r);
    B.mat('stucco').color(0x6b6658).flatPoly(P,deckY+.003,{holes:[roofInner]});
  },{width:.08});
  feature('D2_parapet','parapet',()=>{
    const P=d2deck,inner=centre(P),inset=P.map(p=>add(inner,mul(sub(p,inner),.96)));
    B.mat('stucco').color(C.trim);B.flatPoly(P,d2.ridge,{holes:[inset]});
    for(const [P,reverse]of [[wallRing(d2deck),false],[wallRing(inset),true]])for(let i=0;i<P.length;i++){
      const a=P[i],b=P[(i+1)%P.length],street=Math.abs(uv(nf2,centre([a,b]))[1]-d2.slabDepth)<.01;
      const low=reverse?deckY:street?d2StreetTop:d2.eave,points=[[a[0],low,a[1]],[b[0],low,b[1]],[b[0],d2.ridge,b[1]],[a[0],d2.ridge,a[1]]];
      B.mat('stucco').color(reverse?0xc8b69b:C.wall).poly(reverse?points.reverse():points);
    }
  });
  camRoofs.push({ring:d2deck,y0:d2.eave-.22,y1:d2.ridge+.05});
  feature('D2_west_south_relief','blind-arch-ladder',()=>{
    const south=d2ring.map((a,i)=>[a,d2ring[(i+1)%d2ring.length]]).sort((a,b)=>centre(b)[1]-centre(a)[1])[0],f=basis(...south);B.push();B.onWall(...south);B.mat('stucco').color(C.trim);
    const count=Math.max(2,Math.round(f.L/3));for(let i=0;i<count;i++){const lo=i*f.L/count+.2,hi=(i+1)*f.L/count-.2;for(let j=0;j<4;j++){const x0=lo+(hi-lo)*j/4,x1=lo+(hi-lo)*(j+1)/4,y0=3.4+.38*Math.sin(j*Math.PI/4),y1=3.4+.38*Math.sin((j+1)*Math.PI/4);B.quad([x0,y0-.1,.04],[x1,y1-.1,.04],[x1,y1,.04],[x0,y0,.04]);}}
    B.mat('flat').color(C.iron);const x=Math.min(f.L-.8,1.1);for(const u of [x-.25,x+.25])if(HI)B.box(u,4.2,.12,.045,8.4,.08,{skip:['bottom','top','nz']});else panel(u-.022,.2,u+.022,8.4,.16);
    for(let y=.4;y<8.4;y+=HI?.4:.8)B.quad([x-.25,y,.172],[x+.25,y,.172],[x+.25,y+.04,.172],[x-.25,y+.04,.172]);B.pop();
  });
  feature('D2_corner_planter','corner-planter',()=>{const q=E.T24,f=basis(q.point,add(q.point,E.W1.basis.u)),w=q.planterWidth/2,P=rect(f,-w,w,-w,w);prism(P,0,q.planterHeight,C.wall);flat(P,q.planterHeight+.002,0x69754a);});
  buildingInfo.D2={storeys:2,eave:d2.eave,ridge:d2.ridge,roof:2,tileEave,tilePitch:Math.atan((d2.ridge-tileEave)/(roofShort/2))*180/Math.PI,closedGroundFloor:true};
  const d3=E.D3,d3f=frameOf(d3),d3ring=wallRing(d3.poly),south=d3ring.map((a,i)=>[a,d3ring[(i+1)%d3ring.length]]).sort((a,b)=>centre(b)[1]-centre(a)[1])[0],sface=basis(...south),doorWidth=2.8;
  feature('D3','building',()=>{
    for(let i=0;i<d3ring.length;i++){
      const a=d3ring[i],b=d3ring[(i+1)%d3ring.length],f=basis(a,b),isSouth=a===south[0],west=f.n[0]<-.5;
      if(isSouth){
        const mid=f.L/2,old=[{u0:(f.L-doorWidth)/2,u1:(f.L+doorWidth)/2,v0:0,v1:3.28}],specs=[
          ...[.19,.81].map((t,bay)=>({u0:f.L*t-.85,u1:f.L*t+.85,v0:.9,v1:2.8,row:0,bay:bay*2,type:'rect'})),
          {u0:mid-doorWidth/2-.07,u1:mid+doorWidth/2+.07,v0:.48,v1:3.28,row:0,bay:1,door:true,clearDoor:doorWidth,type:'door'},
          {u0:mid-1.15,u1:mid+1.15,v0:6,v1:7.75,arch:'seg',rise:.30,row:1,bay:0,type:'arch'},
        ];
        wallEdge(a,b,d3.eave,{holes:specs.map(o=>({...o,depth:.225,nqwin1:true})),collisionHoles:old});
        B.push();B.onWall(a,b);for(const [j,o]of specs.entries())(o.arch?tallArchedWindow:rectangularGlazing)({...o,id:'D3_south_'+j,host:'D3',facade:'south',frame:f,floor:o.row?4.3:.38,ceiling:o.row?8.6:4.3,room:0});B.pop();
      }else if(west){
        const arch={u0:f.L*.32,u1:f.L*.68,v0:5.3,v1:7.5,arch:'seg',rise:.38,depth:.225,nqwin1:true,cap:false};
        // One broad upper arched screen, as N129/N130; five rectangular lower bays.
        facadeScreens(d3,f,{facade:'west',bays:5,rows:[1.05],floors:[0],ceilingStep:4.3,maxWidth:d3.windowWidth,legacyHoles:[arch]});
        B.push();B.onWall(a,b);tallArchedWindow({...arch,id:'D3_west_arch',host:'D3',facade:'west-upper',row:1,bay:0,frame:f,floor:4.3,ceiling:d3.eave,room:0});B.pop();
      }else facadeScreens(d3,f,{facade:'edge'+i,bays:Math.max(2,Math.round(f.L/4)),rows:[1.05,5.4],floors:[0,4.3],ceilingStep:4.3,maxWidth:d3.windowWidth});
    }
  },{footprint:d3.poly,storeys:2,eave:d3.eave,windowRows:2});roof(d3);
  feature('D3_south_facade','facade',()=>{
    B.push();B.onWall(...south);B.mat('stucco').color(C.trim);panel(0,3.38,sface.L,3.58,.045);panel(0,8.42,sface.L,8.6,.045);B.pop();
  },{doorLeaves:2,doorHeight:2.8,cornice:3.48,upperArchedWindows:1});
  feature('D3_south_pediment','pediment',()=>{
    B.push();B.onWall(...south);B.mat('stucco').color(C.wall);B.poly([[0,d3.eave,0],[sface.L,d3.eave,0],[sface.L/2,d3.ridge,0]]);
    B.color(C.trim);for(const [a,b]of [[[0,d3.eave],[sface.L/2,d3.ridge]],[[sface.L/2,d3.ridge],[sface.L,d3.eave]]])B.quad([a[0],a[1]-.16,.035],[b[0],b[1]-.16,.035],[b[0],b[1],.035],[a[0],a[1],.035]);B.pop();
  });
  if(HI)feature('D3_south_relief','pilaster-rake',()=>{B.push();B.onWall(...south);B.mat('stucco').color(C.trim);for(const u of [.35,sface.L*.33,sface.L*.67,sface.L-.35])B.box(u,4.25,.05,d3.pilasterWidth,8.5,.1,{skip:['bottom','top','nz']});B.box(sface.L/2,3.9,.05,sface.L,.2,.1,{skip:['bottom','nz']});for(const [a,b]of [[[.08,d3.eave],[sface.L/2,d3.ridge-.12]],[[sface.L/2,d3.ridge-.12],[sface.L-.08,d3.eave]]])B.quad([a[0],a[1]-.25,.065],[b[0],b[1]-.25,.065],[b[0],b[1],.065],[a[0],a[1],.065]);B.pop();});
  // Actual step support permits the original Y4 -> south-door route.
  {const P=rect(sface,(sface.L-doorWidth)/2-.35,(sface.L+doorWidth)/2+.35,1.05,0);flight('D3_south_steps',[P[1],P[0],P[3],P[2]],.08,.48,{steps:3});}
  doors.D3=point(centre(south));buildingInfo.D3={storeys:2,eave:d3.eave,ridge:d3.ridge,windowRows:2,southGable:true};
  // INTEG2: NQWIN2 owns the D4 wall screens; NQROOF1 owns its roof, gable and loggia ceiling.
  const office=E.D4,officeRing=wallRing(office.poly);
  feature('D4','building',()=>officeRing.forEach((a,i)=>{const f=basis(a,officeRing[(i+1)%officeRing.length]),east=f.n[0]>.8;
    facadeScreens(office,f,{facade:'edge'+i,bays:east?8:Math.max(1,Math.round(f.L/4)),rows:[1.2,5.7],floors:[0,4.5],ceilingStep:4.5,doorsByRow:east?[[1,2,3,4,6,7],[1,3,6]]:[] /* NQEND1 A: accessible entries for the three upper offices in spare ground-loggia bays. */});
  }),{footprint:office.poly,storeys:2,eave:office.eave});footprints.D4=office.poly;
  // NQROOF1: N076/N077, one tiled roof reaches beyond the street pier line.
  const lg=E.D4.loggia,d4Roof=[lg[3],lg[2],E.D4.poly[2],E.D4.poly[3]];
  roof({...E.D4,northGable:true},{P:d4Roof});
  arcade(E.D4,{P:lg,face:[lg[3],lg[2]],bays:8,depth:3,backWall:false,id:'D4_east'});
  feature('D4_loggia_roof','interior-ceiling',()=>{B.mat('stucco').color(C.trim).flatPoly(lg,E.D4.eave-.1,{up:false});});
  for(const y of [.08,4.58]){feature('D4_loggia_'+y,'corridor',()=>flat(lg,y,0xc3ac94));surface('D4_loggia_'+y,lg,y,y>1?{ceiling:E.D4.eave-.1}:{});}
  buildingInfo.D4={storeys:2,eave:9,ridge:11.66,westArcade:false,eastArcadeFloors:2};

  const ramp=E.D9,rf=basis(ramp.poly[0],ramp.poly[1]),rb=boxOf(ramp.poly.map(p=>uv(rf,p))),rows=[];
  feature('D9','ramp',()=>{
    B.mat('stucco').color(0xa9aaa3);const aa=ramp.poly.map(p=>{const u=uv(rf,p)[0];return [p[0],ramp.rise*u/rf.L,p[1]];});if(signedArea(ramp.poly)>0)aa.reverse();B.poly(aa);
    const south=[ramp.poly[2],ramp.poly[3]];B.color(C.wall);B.quad([south[0][0],3.2,south[0][1]],[south[1][0],0,south[1][1]],[south[1][0],.9,south[1][1]],[south[0][0],4.1,south[0][1]]);
    for(let u=5;u<rf.L;u+=5){const p=at(rf,u,(rb.v0+rb.v1)/2),h=ramp.rise*u/rf.L;if(h>=2)B.box(p[0],h/2,p[1],.24,h,.24,{skip:['bottom','top']});}
    for(let u=0;u<rf.L;u+=.25)rows.push({d0:u,d1:Math.min(rf.L,u+.25),y:ramp.rise*Math.min(rf.L,u+.125)/rf.L});
  },{footprint:ramp.poly,rise:ramp.rise,maxSlope:ramp.rise/rf.L});
  feature('D9_west_parapet','parapet',()=>{const [a,b]=[ramp.poly[1],ramp.poly[2]];B.mat('stucco').color(C.wall);B.quad([a[0],ramp.rise,a[1]],[b[0],ramp.rise,b[1]],[b[0],ramp.rise+ramp.parapet,b[1]],[a[0],ramp.rise+ramp.parapet,a[1]]);});
  surface('D9',ramp.poly,3.2,{frame:basis(ramp.poly[0],ramp.poly[3]),rows});buildingInfo.D9={rise:3.2,length:rf.L,maxSlope:3.2/rf.L};
  playerSolid('D9_under',ramp.poly,0,ramp.rise,{under:{x0:rf.a[0],z0:rf.a[1],y:NQ_PLAN.Y0-.16,dx:rf.u[0]*ramp.rise/rf.L,dz:rf.u[1]*ramp.rise/rf.L}}); // NQCOLLIDE3
  for(const id of ['S2','S8','S9'])stairwell(E[id],E[id==='S9'?'D8':'D7']);
  feature('P1','podium',()=>{
    prism(E.P1.poly,0,.8,0xd8ceaf);
    // The shared deck step-up is 1.2 m. Thin perimeter solids keep this 0.8 m
    // podium accessible through its three real flights, including at ground.
    for(let j=0;j<E.P1.poly.length;j++){
      const a=E.P1.poly[j],b=E.P1.poly[(j+1)%E.P1.poly.length],f=basis(a,b),N=Math.ceil(f.L/.2);let run=null;
      for(let i=0;i<=N;i++){
        const u=Math.min(f.L,i*f.L/N),sample=Math.min(f.L,u+f.L/N/2),d6Door=uv(cf,at(f,sample,0)); // D6CORE1
        const open=Math.abs(d6Door[1])<.15&&Math.abs(d6Door[0]-cf.L/2)<2.75||['S1','S6','S7'].some(id=>{const P=E[id].poly.map(p=>uv(f,p));return Math.min(...P.map(p=>Math.abs(p[1])))<.25&&sample>=Math.min(...P.map(p=>p[0]))-.08&&sample<=Math.max(...P.map(p=>p[0]))+.08;});
        if(i<N&&!open){if(run===null)run=u;}else if(run!==null){stripSolid(f,run,u,-.04,.04,.8);run=null;}
      }
    }
  });surface('P1',E.P1.poly,.8,{solidBelow:true});
  for(const id of ['S1','S6','S7']){
    const Q=E[id].poly,c=centre(E.P1.poly),inner=Q.reduce((best,a,i)=>Math.hypot(...sub(centre([a,Q[(i+1)%4]]),c))<Math.hypot(...sub(centre([Q[best],Q[(best+1)%4]]),c))?i:best,0),o=(inner+2)%4;
    let P=Array.from({length:4},(_,i)=>Q[(o+i)%4]);if(uv(basis(P[0],P[1]),centre(P))[1]<0)P=[P[1],P[0],P[3],P[2]];
    flight(id,P,.08,.8,{steps:5,solidBelow:true});
  }
  for(const id of ['S3','S4','S5','S11','S12','S13','S14','S15','S16','S17','S18','S19'])feature(id,'door-pad',()=>flat(E[id].poly,.09,C.red));
  for(const id of ['B1','B2','B3','B4','B5','B6','B7','B8']){
    const q=E[id],h=q.height_m.top;feature(id,id==='B4'||id==='B5'?'front-planter':id==='B3'||id==='B8'?'corner-bed':'bed',()=>{
      prism(q.poly,0,h,C.wall,{top:false});const c=centre(q.poly),inner=q.poly.map(p=>add(c,mul(sub(p,c),.91)));
      B.mat('stucco').color(C.trim).flatPoly(q.poly,h,{holes:[inner]});flat(inner,h-.08,0x5e6744);
    },{footprint:q.poly,height:h});k.solid(q.poly,h,{local:false});
  }
  for(const q of Object.values(E).filter(q=>q.kind==='paving_band'))feature(q.id,'band',()=>flat(q.poly,.082,0x96584a,'nq_paving'),{colour:'#96584a',authoredJoints:true});
  for(const q of Object.values(E).filter(q=>q.kind==='court_line'))feature(q.id,'court-line',()=>{
    const paths=[...(q.poly?[q.poly.concat([q.poly[0]])]:[]),...(q.poly2?[q.poly2.concat([q.poly2[0]])]:[]),...(q.line?[q.line]:[])];
    for(const P of paths)for(let i=0;i<P.length-1;i++){const f=basis(P[i],P[i+1]);flat(rect(f,0,f.L,-.025,.025),.086,0xeae4d3,'flat');}
  },{lineWidth:.05,size:q.size_m});
  const x=E.X1;feature('X1','ground-emblem',()=>{
    const n=HI?48:24;for(const r of [x.diameter_m/2,x.diameter_m/2-.32])for(let i=0;i<n;i++){
      const p=(radius,j)=>add(x.point,[Math.cos(j*Math.PI*2/n)*radius,Math.sin(j*Math.PI*2/n)*radius]);
      flat([p(r,i),p(r,i+1),p(r-.12,i+1),p(r-.12,i)],.088,0x875348,'nq_paving');
    }
  },{diameter:x.diameter_m,rings:2,lineWidth:.12,fillOpacity:0});
  for(const id of ['Q1','Q2','Q3']){const q=E[id];feature(id,'lamp',()=>{B.mat('flat').color(C.iron);B.cyl(...q.point,.04,q.height_m.top_est,.065,.04,HI?8:4);B.color(0xf8edcf);B.cyl(...q.point,4.15,4.5,.24,.18,HI?8:4);});}
  for(const q of Object.values(E).filter(q=>q.kind==='manhole'))feature(q.id,'manhole',()=>flat(rect(basis(q.point,add(q.point,[1,0])),-.3,.3,-.3,.3),.083,0x737873));
  buildDrumR1(B,E,{k,feature,surfaces});buildS9Rails(B,E,{k,feature,surfaces});
  feature('N1','shed',()=>{const q=E.N1,f=frameOf(q),b=boxOf(q.poly.map(p=>uv(f,p)));for(let i=0;i<=8;i++)for(const v of [b.v0+.06,b.v1-.06]){const p=at(f,.06+(f.L-.12)*i/8,v);B.mat('flat').color(C.iron);B.box(p[0],1.3,p[1],.09,2.6,.09);k.solid(rect(f,.06+(f.L-.12)*i/8-.045,.06+(f.L-.12)*i/8+.045,v-.045,v+.045),2.6,{local:false});}},{footprint:E.N1.poly,corrugations:HI?32:8});roof({...E.N1,eave:2.65,ridge:2.83},{kind:3}); // NQROOF1: low sheet covers the 2.60 m posts.
  for(const id of ['H1','H2','H3','H4']){const q={...E[id],eave:E[id].height_m.top,ridge:E[id].height_m.top+.6};shell(q);roof(q);}
  for(const id of ['W1','W2','W3'])feature(id,'fence',()=>{
    const q=E[id],P=q.line,f=basis(...P),count=Math.round(f.L/2.6),thickness=Math.max(...q.poly.map(p=>Math.abs(uv(f,p)[1])))*2;
    prism(q.poly,0,2.6,C.wall);B.push();B.onWall(...P);B.mat('stucco').color(C.trim);
    B.box(f.L/2,2.6-q.copingHeight/2,0,f.L,q.copingHeight,thickness+2*q.relief,{skip:['bottom']});
    B.box(f.L/2,q.plinthHeight/2,0,f.L,q.plinthHeight,thickness+.1,{skip:['bottom']});
    for(let i=0;i<=count;i++){
      const x=Math.max(q.capitalWidth/2,Math.min(f.L-q.capitalWidth/2,i*f.L/count));
      if(HI){
        B.box(x,1.15,0,q.pilasterWidth,2.3,thickness+2*q.relief,{skip:['top','bottom']});
        B.box(x,2.25,0,q.capitalWidth,.5,thickness+2*q.relief,{skip:['top','bottom']});
      }
    }
    if(HI)for(let i=0;i<count;i++)for(const side of [-1,1]){
      const lo=i*f.L/count+.18,hi=(i+1)*f.L/count-.18,span=hi-lo,z=side*(thickness/2+.035);
      for(let j=0;j<4;j++){const x0=lo+span*j/4,x1=lo+span*(j+1)/4,y0=1.85+.3*Math.sin(Math.PI*j/4),y1=1.85+.3*Math.sin(Math.PI*(j+1)/4);B.quad([x0,y0-.1,z],[x1,y1-.1,z],[x1,y1,z],[x0,y0,z]);}
      const x=(lo+hi)/2;B.box(x,2.1,z,.12,.2,.05,{skip:['bottom','top']});
    }
    B.pop();k.solid(q.poly,2.6,{local:false});
    // NQFENCE1: the height-aware campus collision path must retain low fences.
    playerSolid(id+'_boundary',q.poly,-.1,2.6);camWalls.push({ring:q.poly,y0:0,y1:3.2});
  },{panelPitch:2.6,planeUnchanged:true,relief:E[id].relief});
  // NQFENCE1: real thickness and independently lit inward faces, including N1's
  // back wall. The former single outward face was culled from inside the yard.
  // NQFENCE1: inset the wall inside the surveyed line. At the west curb,
  // follow its existing exclusion so the service lane retains its width.
  const boundary=campusBoundaryPlan(),innerMat=campusSourceMaterial('stucco').clone();
  innerMat.name='lm_nq_boundary_inner';innerMat.emissive.setHex(0x18150f);innerMat.emissiveIntensity=0;
  B.custom.set('nq_boundary_inner',{m:innerMat,tile:4,raw:false});k.world.facadeMats?.push(innerMat);
  function boundaryWall(id,a,b,corner=null){
    const f=basis(a,b);if(f.L<.001)return;
    // Closed ends overlap at corners; clipping keeps every vertex inside LOT.
    // The north edge is slightly concave: intersecting every half-plane would
    // incorrectly erase it. Seat only the short end overhangs at the lot line.
    const seat=p=>{
      if(inside(p,LOT))return p;
      let best={d:Infinity};
      for(let i=0;i<LOT.length;i++){
        const a=LOT[i],d=sub(LOT[(i+1)%LOT.length],a),t=Math.max(0,Math.min(1,dot(sub(p,a),d)/dot(d,d))),q=add(a,mul(d,t)),gap=Math.hypot(...sub(p,q));
        if(gap<best.d)best={d:gap,q};
      }
      return add(best.q,mul(unit(sub(centre(LOT),best.q)),.001));
    };
    const R=(corner??rect(f,-.025,f.L+.025,-.12,.12)).map(seat);
    if(R.length<3)return;
    feature(id,'boundary-wall',()=>{
      const ring=wallRing(R);
      for(let i=0;i<ring.length;i++){
        const A=ring[i],Z=ring[(i+1)%ring.length],n=basis(A,Z).n,inward=dot(n,f.n)<-.5;
        B.mat(inward?'nq_boundary_inner':'stucco').color(C.wall);
        B.quad([A[0],0,A[1]],[Z[0],0,Z[1]],[Z[0],2.6,Z[1]],[A[0],2.6,A[1]]);
        // Trim shares the face plane but occupies disjoint height bands.
      }
      B.mat('stucco').color(C.trim).flatPoly(R,2.6);
      B.push();B.onWall(a,b);B.mat('nq_boundary_inner').color(C.trim);
      for(const [y0,y1]of corner?[]:[[.04,.22],[2.45,2.6]])B.quad([f.L,y0,-.121],[0,y0,-.121],[0,y1,-.121],[f.L,y1,-.121]);
      // Boom aims 0.6 m above the visible head: reserve that margin so a
      // steep camera cannot clear the coping while the player stays hidden.
      B.pop();k.solid(R,2.6,{local:false});playerSolid(id,R,-.1,2.6);camWalls.push({ring:R,y0:0,y1:3.2});
    },{footprint:R,height:2.6,thickness:.24,insideMaterial:'nq_boundary_inner'});
  }
  for(const [i,s]of boundary.segments.entries())if(s.kind==='boundary-wall'){
    // Follow the existing curb exclusion only where it reaches this edge.
    // A uniform maximum setback pinches the service lane behind D6/J2.
    const curb=(NQ_PLAN.publicSurfaceExclusions??[]).flat().map(p=>uv(s.f,p)).filter(([u,v])=>u>s.lo&&u<s.hi&&v<=.01&&v>-.5);
    let points=[[s.lo,boundary.inset],[s.hi,boundary.inset]];
    if(curb.length){
      const lo=Math.min(...curb.map(p=>p[0])),hi=Math.max(...curb.map(p=>p[0]));
      points=[[s.lo,.14],[Math.max(s.lo,lo-.5),.14],[Math.min(s.hi,hi+.5),Math.max(...curb.map(p=>-p[1]))+.15],[Math.min(s.hi,hi+2),.14],[s.hi,.14]];
    }
    for(let j=1;j<points.length;j++)boundaryWall('boundary_'+i+'_'+j,at(s.f,points[j-1][0],-points[j-1][1]),at(s.f,points[j][0],-points[j][1]));
  }
  for(const j of boundary.joins)boundaryWall('boundary_return_'+j.id,j.a,j.b);
  // Seal convex lot tips with a small masonry return. A setback rectangle
  // alone leaves a triangular wedge visible along the first boundary pixel.
  for(let i=0;i<LOT.length;i++){
    const v=LOT[i],prev=LOT[(i+LOT.length-1)%LOT.length],next=LOT[(i+1)%LOT.length],u=sub(v,prev),w=sub(next,v);
    if(u[0]*w[1]-u[1]*w[0]>=0)continue;
    const a=add(v,mul(unit(sub(prev,v)),.65)),b=add(v,mul(unit(sub(next,v)),.65));
    boundaryWall('boundary_corner_'+i,v,b,[v,a,b]);
  }

  // NQFENCE1: small pots against N1's back, clear of its walking aisle. No
  // additional light sources, textures or draw calls for the edge dressing.
  const boundaryPots=[];
  feature('boundary_dressing','boundary-dressing',()=>{
    const f=basis(E.N1.poly[0],E.N1.poly[1]);
    // Match positions/collisions at every tier; only the radial detail varies.
    for(const t of [.16,.39,.62,.85]){
      const p=at(f,f.L*t,.8),sides=HI?8:4;
      B.mat('flat').color(0x826650).cyl(...p,.04,.4,.19,.27,sides);
      B.color(0x3e6544).cyl(...p,.35,.75,.29,.13,sides);
      boundaryPots.push(p);
    }
    for(const t of [.2,.5,.8]){
      const p=at(f,f.L*t,.5);B.push();B.onWall(p,add(p,f.u));
      B.mat('flat').color(C.iron).box(0,2.12,0,.14,.25,.12);
      B.mat('nq_paving').color(C.trim);const lamp=B.custom.get('nq_paving').m.userData.nqLampUV;
      B.quad([-.05,2.02,.061],[.05,2.02,.061],[.05,2.22,.061],[-.05,2.22,.061],Array(4).fill(lamp));B.pop();
    }
  },{pots:4,lamps:3});

  const gate=E.G1,gt=[Math.cos(gate.facing_deg*Math.PI/180),Math.sin(gate.facing_deg*Math.PI/180)],gf=basis(add(gate.point,mul(gt,-9.6)),add(gate.point,mul(gt,9.6)));
  function gateLeaf(id,kind,u,dir){
    const d=GATE_DESIGNS[kind],angle=GATE_OPEN_DEG*Math.PI/180,c=Math.cos(angle),s=Math.sin(angle),z=.02;
    feature(id,'gate-leaf',()=>{
      B.push().translate(u,.08,z).rotateY(dir===1?-angle:angle-Math.PI);
      // One thin alpha card retains the authored scrollwork at every tier.
      B.mat('sign_thptnq').color(0xffffff);B.quad([0,0,.003],[d.width,0,.003],[d.width,d.height,.003],[0,d.height,.003],gateLeafUV(kind));
      if(HI){
        feature(id+'_frame','gate-frame',()=>{
          B.mat('flat').color(0x24272b);
          for(const x of [.0475,d.width-.0475])B.box(x,(gateRailHeight(kind,x)-.10)/2,-.006,.095,gateRailHeight(kind,x)-.10,.055,{skip:['top','bottom']});
          // The card paints the kick plate; real edges give it thickness.
          B.box(d.width/2,d.kick/2,-.002,d.width,d.kick,.052,{skip:['pz','nz','bottom']});
          const n=TIER===3?16:10;
          for(let i=0;i<n;i++){
            const a=d.width*i/n,b=d.width*(i+1)/n,ya=gateRailHeight(kind,a),yb=gateRailHeight(kind,b);
            for(const zz of [-.030,.025])B.quad([a,ya-.10,zz],[b,yb-.10,zz],[b,yb,zz],[a,ya,zz]);
            for(const dy of [-.10,0])B.quad([a,ya+dy,-.030],[a,ya+dy,.025],[b,yb+dy,.025],[b,yb+dy,-.030]);
          }
        },{segments:TIER===3?16:10});
        feature(id+'_bars','gate-bars',()=>{
          B.mat('flat').color(0x24272b);
          for(let i=0;i<d.bars;i++){const x=gateBarX(kind,i),a=gateBarBottom(kind,x),b=gateRailHeight(kind,x)-.10;B.box(x,(a+b)/2,-.008,.028,b-a,.028,{skip:['top','bottom']});}
        },{count:d.bars});
        if(TIER===3){
          feature(id+'_finials','gate-finials',()=>{
            B.mat('flat').color(0x8a7a62);
            for(let i=0;i<=d.bars;i++){
              const x=i===d.bars?d.width-.065:gateBarX(kind,i),y=gateRailHeight(kind,x)+.005,h=d.finial;
              // Folded lance has a raised central rib. Side fleur curls remain
              // in the alpha artwork behind it, instead of a costly tube mesh.
              const rim=[[x,y+.06],[x-.026,y+h*.63],[x,y+h],[x+.026,y+h*.63]];
              for(let j=0;j<4;j++){
                const a=rim[j],b=rim[(j+1)%4];B.poly([[x,y+h*.63,-.044],[...a,-.018],[...b,-.018]]);B.poly([[x,y+h*.63,.013],[...b,-.018],[...a,-.018]]);
              }
            }
          },{count:d.bars+1,fleurWings:'atlas'});
          feature(id+'_rosettes','gate-rosettes',()=>{
            B.mat('flat').color(0x8a7a62);
            for(let i=0;i<d.rosettes;i++){
              const x=d.width*(.05+.92*i/(d.rosettes-1)),y=gateRailHeight(kind,x)-.05;
              for(let j=0;j<12;j++){
                const a=j*Math.PI/6,b=(j+1)*Math.PI/6,r=j%2?.029:.036,r1=j%2?.036:.029;
                B.poly([[x,y,-.048],[x+r*Math.cos(a),y+r*Math.sin(a),-.032],[x+r1*Math.cos(b),y+r1*Math.sin(b),-.032]]);
              }
            }
          },{count:d.rosettes,petals:12});
          for(const part of ['collars','knuckles'])feature(id+'_'+part,'gate-'+part,()=>{
            B.mat('flat').color(0x6c5c45);
            for(let i=0;i<d.bars;i++){
              const x=gateBarX(kind,i),y=part==='collars'?gateRailHeight(kind,x)-(kind==='big'?.45:.33):gateKnuckleHeight(kind,i);
              const profile=part==='collars'?[[.027,y-.035],[.018,y+.035]]:[[.016,y-.055],[.026,y-.029],[.015,y],[.026,y+.029],[.016,y+.055]];
              B.lathe(x,-.008,profile,4);
            }
          },{count:d.bars,radialSegments:4});
          feature(id+'_buds','gate-buds',()=>{
            B.mat('flat').color(0x6c5c45);
            for(let i=0;i<d.buds;i++){const x=gateBarX(kind,d.bars-d.buds+i)+.060,y=d.kick+.13;B.lathe(x,-.008,[[.012,y-.018],[.023,y+.005],[0,y+.045]],4);}
          },{count:d.buds});
          feature(id+'_handle','gate-handle',()=>{
            B.mat('flat').color(0x8a7a62);const x=d.width-.14,y=kind==='big'?1.17:1.02;
            for(let i=0;i<6;i++){const t=i/6,a=x+.032*Math.sin(t*Math.PI*2),b=x+.032*Math.sin((t+1/6)*Math.PI*2);B.quad([a,y-.12+t*.24,-.07],[b,y-.12+(t+1/6)*.24,-.07],[b+.016,y-.12+(t+1/6)*.24,-.07],[a+.016,y-.12+t*.24,-.07]);}
          },{count:1});
        }
      }
      B.pop();
      // Same hinge, angle, width and thickness as the emitted leaf, rather
      // than a conservative axis-aligned box that closes the walkway.
      const ring=[[0,-.032],[d.width,-.032],[d.width,.032],[0,.032]].map(([x,off])=>at(gf,u+dir*c*x-s*off,z+s*x+dir*c*off));
      k.solid(ring,d.height+.08,{local:false});
    },{design:kind,hingeU:u,direction:dir,width:d.width,height:d.height,openDeg:GATE_OPEN_DEG,bars:d.bars,finials:d.bars+1,rosettes:d.rosettes,collars:d.bars,knuckles:d.bars,buds:d.buds,swags:d.swags,atlas:kind,openwork:HI,geometryTier:HI?TIER:0});
  }
  function gateKeystone(u,crown,top,width){
    B.mat('stucco').color(0xe4e6e2);
    const P=[[u-width*.33,crown-.05],[u+width*.33,crown-.05],[u+width/2,top],[u-width/2,top]];
    B.poly(P.slice().reverse().map(([x,y])=>[x,y,-.585]));if(!HI)return;
    B.poly(P.map(([x,y])=>[x,y,-.525]));
    for(let i=0;i<4;i++){const a=P[i],b=P[(i+1)%4];B.quad([...a,-.585],[...b,-.585],[...b,-.525],[...a,-.525]);}
  }
  feature('G1','gate',()=>{
    B.push();B.onWall(gf.a,at(gf,gf.L,0));B.mat('stucco').color(0xc4bb9a);
    for(const u of [9.6-(gate.passage+gate.pierWidth)/2,9.6+(gate.passage+gate.pierWidth)/2]){
      B.box(u,2.525,0,gate.pierWidth,5.05,.8,{skip:['bottom']});stripSolid(gf,u-gate.pierWidth/2,u+gate.pierWidth/2,-.4,.4,5.05);
      // Lower returns sit 1 mm inside the pier: no 7–8 cm ledge across the
      // hinge, and no coplanar pier face for the mesh finisher to subdivide.
      B.color(0xe4e6e2);for(const [y,h,w]of [[.39,.04,gate.pierWidth-.002],[.62,.08,gate.pierWidth-.002],[3.1,.16,.92],[4.14,.2,.98],[4.96,.18,1.0]])B.box(u,y,0,w,h,.94,{skip:['bottom']});B.color(0xc4bb9a);
    }
    B.push().translate(7.5,0,0);portal(4.2,5.05,{u0:0,u1:4.2,v0:0,v1:gate.archCrown,arch:'seg',rise:gate.archRise,cap:false},.5,0xc4bb9a,0xe4e6e2);B.pop();
    // Keep the N031 photo-fit elevations (crown 3.50, board 4.20–4.93).
    B.mat('sign_thptnq').color(0xffffff);B.quad([7.5,4.2,-.525],[11.7,4.2,-.525],[11.7,4.93,-.525],[7.5,4.93,-.525],[[1,11/12],[0,11/12],[0,1],[1,1]]);
    B.mat('stucco').color(C.trim);B.box(9.6,5.02,0,5.3,.16,1.0,{skip:['bottom']});
    B.box(9.6,4.155,-.30,4.2,.09,.57,{skip:['bottom']});gateKeystone(9.6,gate.archCrown,4.20,.19);
    B.mat('flat').color(C.iron);for(const u of [7.15,12.05])B.poly([[u-.12,5.05,.55],[u+.12,5.05,.55],[u+.12,4.45,.1]]);
    gateLeaf('G1_leaf_big_n','big',7.54,1);gateLeaf('G1_leaf_big_s','big',11.66,-1);
    // Continuous street wall: only the three photographed arch apertures pass.
    for(const [lo,hi,cu]of [[0,6.7,9.6-gate.pedestrianOffset],[12.5,19.2,9.6+gate.pedestrianOffset]]){
      B.push().translate(lo,0,0);portal(hi-lo,3.25,{u0:cu-gate.pedestrianWidth/2-lo,u1:cu+gate.pedestrianWidth/2-lo,v0:0,v1:2.75,arch:'seg',rise:.24,cap:false},.5,0xc4bb9a,0xd2c9a2);B.pop();
      // Cream segmental archivolt against the white rectangular spandrel.
      const smallHole={u0:cu-.825,u1:cu+.825,v0:0,v1:2.75,arch:'seg',rise:.24},arc=holePoly(smallHole).slice(2);
      B.mat('stucco').color(0xe4e6e2);
      for(let i=1;i<arc.length;i++){const a=arc[i-1],b=arc[i];B.quad([a[0],a[1]+.145,-.516],[b[0],b[1]+.145,-.516],[b[0],3.20,-.516],[a[0],3.20,-.516]);}
      B.color(0xd2c9a2);for(let i=1;i<arc.length;i++){const a=arc[i-1],b=arc[i];B.quad([a[0],a[1],-.530],[b[0],b[1],-.530],[b[0],b[1]+.145,-.530],[a[0],a[1]+.145,-.530]);}
      gateKeystone(cu,2.75,3.20,.16);
      stripSolid(gf,lo,cu-gate.pedestrianWidth/2,-.5,.03,3.25);stripSolid(gf,cu+gate.pedestrianWidth/2,hi,-.5,.03,3.25);
      B.mat('stucco').color(C.trim);B.box((lo+hi)/2,3.4,-.235,hi-lo,.3,.73,{skip:['bottom','nz']});for(const [a,b]of [[lo,cu-gate.pedestrianWidth/2],[cu+gate.pedestrianWidth/2,hi]])if(b-a>.01)B.box((a+b)/2,.09,-.235,b-a,.18,.63,{skip:['bottom','nz']});
      B.mat('stucco').color(C.trim);B.box(cu,3.32,0,2.45,.18,.7,{skip:['bottom']});B.poly([[cu-1.15,3.41,-.53],[cu,3.82,-.53],[cu+1.15,3.41,-.53]]);
      const north=cu<9.6,dir=north?-1:1,u=cu-dir*(gate.pedestrianWidth/2-.02);
      gateLeaf('G1_leaf_small_'+(north?'n':'s'),'small',u,dir);
      B.mat('stucco').color(0xe4e6e2);
      const outer=cu+(north?-.825:.825),a=north?outer-.22:outer,b=north?outer:outer+.22;
      for(const [y,h]of [[.39,.04],[.62,.08],[2.50,.09]]){
        // Recess the wall-side end 1 mm and seat lower returns flush with
        // the wall (-.5). The T0/1 paint card needs 1 mm to avoid z-fighting.
        const inset=y<1?.001:0,aa=a+(north?inset:0),bb=b-(north?0:inset),front=y<1?(HI?-.5:-.501):-.555;
        if(HI)B.box((aa+bb)/2,y,(front+.015)/2,bb-aa,h,.015-front,{skip:['bottom','nz']});
        else B.quad([bb,y-h/2,front],[aa,y-h/2,front],[aa,y+h/2,front],[bb,y+h/2,front]);
      }
    }B.pop();
  },{centre:gate.point,passage:4.2,pedestrianWidth:gate.pedestrianWidth,pierWidth:gate.pierWidth,archSpring:gate.archCrown-gate.archRise,archCrown:gate.archCrown,leavesOpen:true,openDeg:GATE_OPEN_DEG,pedestrianArchCrown:2.75,pedestrianArchRise:.24});
  // NQROOF1: cover the street coping (top 5.10 m) without moving its walls
  // or pushing tiles across the lot line. roof() updates the camera volume.
  const gateRoof=rect(gf,6.1,13.1,-.4,2.4);roof({...gate,poly:gateRoof,storeys:1},{eave:gate.eave+.06});
  // NQCAM2: the wall over the 4.2 m vehicle arch (crown 3.50, haunches lower) — the camera passes under it.
  camWalls.push({ring:rect(gf,7.5,11.7,-.4,.4),y0:gate.archCrown-.6*gate.archRise,y1:5.05,under:true});
  // The two 1.65 m pedestrian doors are too low to follow through (lintel 2.51–2.75 m): their lintel wall stops the
  // boom like any doorway, so the player stays in view instead of vanishing behind the wall for ~2 s.
  for(const cu of [9.6-gate.pedestrianOffset,9.6+gate.pedestrianOffset])camWalls.push({ring:rect(gf,cu-gate.pedestrianWidth/2,cu+gate.pedestrianWidth/2,-.5,.03),y0:2.51,y1:3.25});
  for(const cu of [9.6-gate.pedestrianOffset,9.6+gate.pedestrianOffset])roof({id:'G1_side_'+cu,poly:rect(gf,cu-1.3,cu+1.3,-.6,.65),roof:2,eave:3.85,ridge:4.15,storeys:1});
  for(const id of ['G1a','G1b']){
    const q=E[id];shell(q,{portalEdge:0,portalWidth:1.3});roof(q);
    const R=wallRing(q.poly),f=basis(R[0],R[1]);B.push();B.onWall(f.a,at(f,f.L,0));rectangularGlazing({id:id+'_door',host:id,facade:'yard',row:0,bay:0,frame:f,u0:f.L/2-.72,u1:f.L/2+.72,v0:.08,v1:2.9,floor:0,ceiling:q.eave,room:0,door:true,clearDoor:1.3,roomDepth:2.7});B.pop();
  }
  const g2=E.G2,g2dir=[Math.cos(g2.facing_deg*Math.PI/180),Math.sin(g2.facing_deg*Math.PI/180)],g2f=basis(add(g2.point,mul(g2dir,-4.27)),add(g2.point,mul(g2dir,4.27)));
  feature('G2','gate',()=>{B.push();B.onWall(g2f.a,at(g2f,g2f.L,0));B.mat('stucco').color(C.wall);portal(8.54,g2.eave,{u0:1.47,u1:7.07,v0:0,v1:3.95,arch:'seg',rise:1.05,cap:false},.5);B.color(C.trim);panel(1.55,4.05,6.99,4.55,.02);B.pop();stripSolid(g2f,0,1.47,-.45,.45,g2.eave);stripSolid(g2f,7.07,8.54,-.45,.45,g2.eave);},{centre:g2.point,passage:5.6,archSpring:2.9,archCrown:3.95,blankBoard:true});roof({...g2,poly:rect(g2f,0,8.54,-.7,.7)});
  camWalls.push({ring:rect(g2f,1.47,7.07,-.45,.45),y0:3.95-.6*1.05,y1:g2.eave,under:true});
  for(const q of Object.values(E).filter(q=>q.kind==='tree'&&q.include!==0)){
    k.plant(q.id==='T7'?'bang':'park',...q.point,{h:q.height_m.top_est,r:q.height_m.crown_radius,exact:1,seed:Number(q.id.slice(1))},{local:false});treeInfo.push({id:q.id,point:q.point,h:q.height_m.top_est,r:q.height_m.crown_radius});
  }
  const pole=E.F1;
  const l1=E.L1,f1=frameOf(E.D7),l1c=centre(l1.poly),door=at(f1,uv(f1,l1c)[0],-2.2);doors.L1={...point(door),bay:2,yaw:Math.atan2(f1.n[0],f1.n[1])*180/Math.PI};
  // NQROOMS3: room-wide atlas surfaces share an origin and real depth. The
  // existing masonry supplies the apertures; no wall/door/stair is moved.
  const rooms=roomSpacePlan(openingRecords,B.nqCampusFeatures,E);
  for(const r of rooms){
    const x0=r.u0+.018,x1=r.u1-.018,y0=r.floor,y1=r.ceiling,z0=r.far,z1=r.near;
    let P=r.footprint.map(p=>uv(r.frame,p));
    // Keep the artwork just inside the masonry, including its oblique rear
    // edges; coplanar atlas paint would retriangulate the protected shell.
    const ring=signedArea(P)>0?P:P.slice().reverse(),inset=r.type==='classroom'?.018:.1;
    P=ring.map((a,i)=>{
      const prev=ring[(i+ring.length-1)%ring.length],next=ring[(i+1)%ring.length],u=unit(sub(a,prev)),v=unit(sub(next,a));
      const n0=[-u[1],u[0]],n1=[-v[1],v[0]],scale=inset/Math.max(.05,1+dot(n0,n1));
      return add(a,mul(add(n0,n1),scale));
    });
    P=clip(clip(clip(clip(P,p=>p[0]-x0),p=>x1-p[0]),p=>p[1]-z0),p=>z1-p[1]);
    const edges=P.map((a,i)=>({a,b:P[(i+1)%P.length],i}));
    const right=edges.filter(({a,b})=>Math.abs(a[1]-b[1])>.1).sort((a,b)=>(b.a[0]+b.b[0])-(a.a[0]+a.b[0]))[0]?.i;
    const f=feature('room_space_'+r.id,'room-atlas-layers',()=>{
      B.push();B.onWall(r.frame.a,at(r.frame,r.frame.L,0));
      const quad=(P,layer)=>{B.mat('nq_opening_frames').color(0xffffff);B.quad(...P,roomSpaceUV(r,layer));};
      for(let i=0;i<P.length;i++){
        const a=P[i],b=P[(i+1)%P.length];if(a[1]>z1-.001&&b[1]>z1-.001)continue;
        // Secondary facades keep their real apertures. Their masonry already
        // supplies this wall; an opaque atlas face here would cover its glass.
        const edge=unit(sub(b,a)),normal=[edge[1],-edge[0]];
        const apertured=r.openings.some(o=>{
          const n=[dot(o.frame.n,r.frame.u),dot(o.frame.n,r.frame.n)],p=uv(r.frame,at(o.frame,(o.u0+o.u1)/2,0));
          return dot(n,normal)>.95&&Math.abs(dot(sub(p,a),normal))<.35;
        });
        if(apertured)continue;
        const board=r.type==='classroom'&&i===right;
        const layer=board?'teaching':Math.abs(a[0]-b[0])>Math.abs(a[1]-b[1])?'back':'side';
        const draw=()=>quad([[a[0],y0,a[1]],[b[0],y0,b[1]],[b[0],y1,b[1]],[a[0],y1,a[1]]],layer);
        if(board)feature('room_board_'+r.id,'room-blackboard',draw,{roomId:r.id,plane:r.u1,edge:[a,b]});else draw();
      }
      for(const [y,layer]of [[y0,'floor'],[y1,'ceiling']]){
        const t=roomSpaceUV(r,layer),tex=([x,z])=>[t[0][0]+(x-x0)/(x1-x0)*(t[1][0]-t[0][0]),t[0][1]+(z-z1)/(z0-z1)*(t[3][1]-t[0][1])];
        B.mat('nq_opening_frames').color(0xffffff);for(const tri of triangles(P))B.poly(tri.map(([x,z])=>[x,y,z]),tri.map(tex));
      }
      if(r.type==='classroom')for(let i=1;i<=r.columns;i++){
        const z=z1+(z0-z1)*i/(r.columns+1);
        quad([[x0,y0,z],[x1-.75,y0,z],[x1-.75,y1,z],[x0,y1,z]],'desks');
      }
      if(r.type==='classroom'){
        const platform=clip(P,p=>p[0]-(x1-.9)),t=roomSpaceUV(r,'floor');
        feature('room_platform_'+r.id,'room-platform',()=>{
          B.mat('nq_opening_frames').color(0xffffff);for(const tri of triangles(platform))B.poly(tri.map(([x,z])=>[x,y0+.15,z]),tri.map(([x,z])=>[t[0][0]+(x-x1+.9)/.9*(t[1][0]-t[0][0]),t[0][1]+(z-z1)/(z0-z1)*(t[3][1]-t[0][1])]));
        },{roomId:r.id,height:.15});
      }
      B.pop();
    },{...r,id:'room_space_'+r.id,openings:r.openingIds,merged:true,fans:r.type==='classroom'?3*r.columns:0,boardWall:r.type==='classroom'?r.u1:null});
    for(const o of r.openings){
      o.roomView={...o.roomView,roomId:r.id,near:r.near,far:r.far,depth:r.depth};
      B.nqCampusFeatures.push({id:o.id+'_room',kind:'room-atlas-view',ranges:f.ranges,...o.roomView,merged:true});
      B.nqCampusFeatures.find(f=>f.id===o.id+'_backing').ranges=f.ranges;
    }
    if(r.id==='P11')B.nqCampusFeatures.push({id:'L1_furniture',kind:'classroom',ranges:f.ranges,places:12,boards:1,fans:f.fans,roomId:r.id});
  }
  feature('F1','pole',()=>{
    let best;for(let i=0;i<LOT.length;i++){const a=LOT[i],b=LOT[(i+1)%LOT.length],u=unit(sub(b,a)),n=[-u[1],u[0]],U=LOT.map(p=>dot(p,u)),V=LOT.map(p=>dot(p,n)),w=Math.max(...U)-Math.min(...U),d=Math.max(...V)-Math.min(...V);if(!best||w*d<best.area)best={area:w*d,t:w>=d?u:n};}
    // FLAGGAME: same topology/collider; the event-off cloth matches the raised ceremony flag.
    const t=best.t[1]>0?mul(best.t,-1):best.t;B.push();B.onWall(pole.point,add(pole.point,t));B.nqFlagCard=true;flagpole(B,0,0,pole.base,pole.top-pole.base,{w:2.4,clothHeight:1.6,shaftScale:1.25});B.nqFlagCard=false;B.pop();
  },{height:pole.top,base:pole.base,radius:.4});k.collider(...pole.point,.4,{local:false});
  const campus={...campusPlan(),features:B.nqCampusFeatures,openings:openingRecords,footprints,buildings:buildingInfo,doors,treeInfo,surfaces,stairs,clock:{side:'W',point:E.C1.point,y:E.C1.centre,r:E.C1.radius,eave:d6.eave,normal:clockNormal},classroom:{poly:l1.poly,bay:2}};
  campus.rooms=rooms.map(({openings,...r})=>r); // NQROOMS3: serializable room-to-opening table.
  // NQWIN1: the old detail pass paints opaque door slabs in front of the new
  // glass. Retain its public plate IDs as aliases of the correct mapped plate.
  const openingDetail=(id,kind,draw,meta={})=>{
    if(id==='detail_D4_door'){
      const o=openingRecords.find(o=>o.host==='D4'&&o.row===0&&o.bay===3&&o.door);
      if(o){const f={...meta,id,kind,ranges:o.ranges,position:at(o.frame,(o.u0+o.u1)/2,-o.depth)};B.nqCampusFeatures.push(f);return f;}
    }
    // INTEG2: room 23's own door is the surveyed D7 upper bay 0 (room map P23; NQWIN1 OPENING_BY_BAY "D7,veranda,1,0,23 arch-door").
    // Its old J1 door card and second "23" plate are therefore an alias of that door's plate as well, not a second drawn door.
    if(kind==='room-plate'&&(meta.host==='D7'||meta.host==='J1')){
      const room=Number(meta.key.slice(4)),o=openingRecords.find(o=>o.host==='D7'&&o.room===room&&o.row===meta.row&&o.door);
      const plate=o&&B.nqCampusFeatures.find(f=>f.id===o.id+'_plate');
      if(plate){const f={...meta,...(meta.host==='J1'?{host:'D7',veranda:'D7_veranda_'+meta.row}:{}),id,kind,ranges:plate.ranges,bay:o.bay+1,position:at(o.frame,(o.u0+o.u1)/2,-o.depth+.07),solidCount:0};B.nqCampusFeatures.push(f);return f;}
      if(meta.host==='D7')return null;
    }
    return feature(id,kind,draw,meta);
  };
  buildCampusDetail(B,E,{k,feature:openingDetail,colour,surface,footprints,doors,stairs,camRoofs});
  // NQFENCE1: append pots after existing colliders; preserve the pole's index.
  for(const p of boundaryPots)k.collider(...p,.29,{local:false});
  // NQROOF1: the folded Y5 cover starts 12 cm away from D1. A matching
  // folded flashing closes that wall junction at both detail tiers.
  {
    const R=wallRing(d1.poly),f=R.map((p,i)=>basis(p,R[(i+1)%R.length])).sort((a,b)=>b.n[1]-a.n[1])[0],L=Math.min(13.8,f.L*.36),folds=HI?20:6;
    feature('detail_Y5_canopy_flashing','roof-flashing',()=>{
      colour('iron');for(let i=0;i<folds;i++){
        const a=at(f,L*i/folds,0),b=at(f,L*(i+1)/folds,0),c=at(f,L*(i+1)/folds,.12),d=at(f,L*i/folds,.12),y0=3.75+(i%2)*.12,y1=3.75+((i+1)%2)*.12;
        B.quad([a[0],y0,a[1]],[b[0],y1,b[1]],[c[0],y1,c[1]],[d[0],y0,d[1]]);
      }
    },{wallGap:.12,folds});
    camRoofs.push({ring:rect(f,0,L,0,.12),y0:3.3,y1:3.9,cover:true});
  }
  finishCampusMesh(B,B.nqCampusFeatures);
  // D6CORE1 D: adjacent rooms share walls. If both divisions already belong
  // to neighbours/stair shells, the room record references its existing slab.
  for(const f of B.nqCampusFeatures)if(f.kind==='classroom-shell'&&f.host&&!f.ranges.length){
    f.ranges=B.nqCampusFeatures.filter(q=>f.row?q.id.startsWith(f.host+'_room_'):q.id==='ground_'+f.host).flatMap(q=>q.ranges);f.sharedSlab=true;
  }
  recordOpeningNight(openingMats.frame,B,openingRecords); // NQROOMS2 B
  // NQCAM3: index ranges survive the mesh finisher; only arcade-pier vertices may dither. No extra draw/pass.
  pierStucco.userData.nqCam3Piers=B.nqCampusFeatures.filter(f=>f.kind==='arcade-pier').flatMap(f=>f.ranges.filter(r=>r.key==='stucco|core').map(r=>[r.start,r.count]));
  // Camera-only walls ride on the yard terrace (plan data, js/cam_volumes.js).
  // STAIRCAM1: the camera uses the emitted faces, including soffits/rails;
  // this does not add render geometry or alter any walking/collision record.
  // NQPASS1: continue the enclosed S2 camera through its rear doorway and
  // the low Y5 awning. The original S2 hall keeps priority inside the stairs.
  {
    const f=frameOf(E.D7),b=boxOf(E.S2.poly.map(p=>uv(f,p)));
    stairCameras.push({id:'NQPASS1_Y5_S2',corridor:true,
      ring:rect(f,b.u0,b.u1+4,-15.2,b.v0+.15),
      transition:rect(f,b.u0-.3,b.u1+4.3,-15.5,b.v0+.4),
      allowed:rect(f,b.u0-2,b.u1+6,-17,b.v0+2),y0:0,y1:3.3});
  }
  // NQEND1 C: upper verandas and both clock-block junctions use the same
  // constrained orbit as the stairs. Floors, walls and render batches stay put.
  for(const id of ['J1','J2','D6','D7','D8']){
    const q=E[id],f=frameOf(q),y=q.upperFloor;
    stairCameras.push({id:'NQEND1_'+id,corridor:true,ring:rect(f,-1.8,f.L+1.8,-3,.6),
      transition:rect(f,-2.1,f.L+2.1,-3.2,1),allowed:rect(f,-5,f.L+5,-5.5,3.5),
      y0:id==='D6'?-.2:y-.2,y1:q.eave-.22}); // D6CORE1 A: the newly occupied ground corridor uses the same volume; solver unchanged.
  }
  yardSurface.stairCameras=terraceWalls(stairCameras,k.F).map((h,i)=>{
    const q=stairCameras[i],allowed=terraceWalls([{...q,ring:q.allowed}],k.F)[0].ring,transition=terraceWalls([{...q,ring:q.transition}],k.F)[0].ring;
    const xs=[...allowed,...transition].map(p=>p[0]),zs=[...allowed,...transition].map(p=>p[1]),x0=Math.min(...xs)-.5,x1=Math.max(...xs)+.5,z0=Math.min(...zs)-.5,z1=Math.max(...zs)+.5,faces=[];
    for(const buf of B.bufs.values())for(let n=0;n<buf.i.length;n+=3){
      const p=buf.i.slice(n,n+3).flatMap(j=>buf.p.slice(j*3,j*3+3));
      if(Math.max(p[0],p[3],p[6])>=x0&&Math.min(p[0],p[3],p[6])<=x1&&Math.max(p[2],p[5],p[8])>=z0&&Math.min(p[2],p[5],p[8])<=z1)faces.push(p);
    }
    return {...h,id:q.id,allowed,transition,faces,...(q.corridor?{corridor:true}:{})}; // NQEND1 C
  });
  if(camWalls.length)yardSurface.walls=terraceWalls(camWalls,k.F).map((w,i)=>camWalls[i].under?{...w,under:true}:w);
  yardSurface.walls.push(...terraceWalls(stairCameraWalls,k.F).map(w=>({...w,stairHall:true}))); // STAIRCAM1: camera only; preserve the original prefix.
  if(camRoofs.length)yardSurface.roofs=terraceWalls(camRoofs,k.F).map((r,i)=>({...r,...(camRoofs[i].cover?{cover:true}:{}),...(camRoofs[i].under?{under:true}:{})}));
  // NQCOLLIDE3: close empty shells while retaining the verandas, stair wells
  // and the S2 ground passage to the rear yard. Door interactions run outside.
  for(const id of ['D1','D3','D6','D7','D8','J1','J2']){
    const q=E[id],f=frameOf(q),cuts=[];
    let shell=q.poly;
    if(['D6','D7','D8','J1','J2'].includes(id))shell=clip(shell,p=>uv(f,p)[1]+2.2,false); // D6CORE1: the ground corridor is occupied space.
    if(id==='D6'){
      cuts.push(rect(f,3.8*f.L/9,5.2*f.L/9,-14,-1.7)); // D6CORE1: central entrance hall, between P7 and P8.
      const rear=clip(clip(clip(q.poly,p=>uv(f,p)[0]-3.8*f.L/9),p=>5.2*f.L/9-uv(f,p)[0]),p=>d6.centralStair.front-d6.centralStair.depth-uv(f,p)[1]);
      playerSolid('D6_stair_rear_pocket',rear,-.1,q.eave);
    }
    if(id==='D6')for(const ring of difference(triangles(shell),cuts))playerSolid(id+'_shell_upper',ring,q.upperFloor-.15,q.eave); // D6CORE1 B
    for(const stairId of id==='D7'?['S2','S8']:id==='D8'?['S9']:[]){const b=boxOf(E[stairId].poly.map(p=>uv(f,p)));cuts.push(rect(f,b.u0-.12,b.u1+.12,b.v0-.12,-1.7));}
    if(id==='D3')cuts.push(rect(sface,(sface.L-doorWidth)/2-.6,(sface.L+doorWidth)/2+.6,-2.1,1.1));
    // NQCOLLIDE7: continuous stairwell clearance prevents a body entering the gap between room shells.
    if(id==='D7'||id==='D8')for(const ring of difference(triangles(shell),cuts)){playerSolid(id+'_shell_stairband',ring,q.upperFloor-1.25,q.upperFloor-.15);playerSolid(id+'_shell_upper',ring,q.upperFloor-.15,q.eave);}
    // NQPASS1: the drawn S2/Y5 passage crosses the rear shell before reaching
    // the stair footprint. Open that ground-only strip to the actual rear wall.
    if(id==='D7'){
      const b=boxOf(E.S2.poly.map(p=>uv(f,p))),rear=boxOf(q.poly.map(p=>uv(f,p))).v0;
      cuts.push(rect(f,(b.u0+b.u1)/2-.08,b.u1-.12,rear-.2,b.v0+.12));
    }
    if(id==='D7'){const u=uv(f,[doors.L1.x,doors.L1.z])[0];cuts.push(rect(f,u-1.15,u+1.15,-3.6,-1.5));}
    for(const ring of difference(triangles(shell),cuts))playerSolid(id+'_shell_ground',ring,-.1,q.upperFloor?q.upperFloor-1.25:q.eave);
  }
  // NQCOLLIDE3: non-interactive shell/orphan surfaces found by the ALL-surface
  // census (never seeded into the gate graph): neighbouring shells, D4's closed
  // upper loggia. The existing west boundary walking lane stays open.
  for(const id of ['H1','H2','H3','H4','D4'])playerSolid(id+'_closed_shell',E[id].poly,-.1,E[id].eave??8);
  playerSolid('D4_closed_upper_loggia',E.D4.loggia,4.3,E.D4.eave);
  // NQFENCE1: keep the baked recovery table intact, but retire its old poses
  // now occupied by the perimeter. Never recover a saved player into a wall.
  const boundaryVolumes=playerSolids.filter(s=>s.id.startsWith('boundary_')||s.id.startsWith('D6_')); // D6CORE1: retire old saves inside the new rooms/stair shell.
  const boundaryClear=p=>{
    const q=[p.x,p.z];
    const wall=boundaryVolumes.some(s=>p.y>=NQ_PLAN.Y0+s.y0&&p.y<NQ_PLAN.Y0+s.y1&&(inside(q,s.ring)||s.ring.some((a,i)=>{
      const d=sub(s.ring[(i+1)%s.ring.length],a),t=Math.max(0,Math.min(1,dot(sub(q,a),d)/dot(d,d)));
      return Math.hypot(...sub(q,add(a,mul(d,t))))<.45;
    })));
    return !wall&&boundaryPots.every(c=>Math.hypot(p.x-c[0],p.z-c[1])>=.74);
  };
  const d6Safe=[]; // D6CORE1: bounded plan-derived points on the two occupied corridors.
  for(const floor of [0,1])for(let u=2;u<cf.L-1;u+=3){const [x,z]=at(cf,u,-1.4);d6Safe.push({x,y:NQ_PLAN.Y0+.08+floor*d6.upperFloor,z});}
  const nearD6=p=>inside([p.x,p.z],d6.poly)||d6.poly.some((a,i)=>{
    const d=sub(d6.poly[(i+1)%d6.poly.length],a),q=sub([p.x,p.z],a),t=Math.max(0,Math.min(1,dot(q,d)/dot(d,d)));
    return Math.hypot(...sub(q,mul(d,t)))<.6;
  });
  yardSurface.playerSafePoints=[...NQCOLLIDE3_SAFE_POINTS.map(([x,y,z])=>({x,y,z})).filter(p=>!nearD6(p)),...d6Safe].filter(boundaryClear); // D6CORE1: old D6 upper poses may now lie above the stair void or its changed end deck.
  yardSurface.playerCollisionRing=yardSurface.ring; // NQCOLLIDE3: unchanged movement outside this campus.
  yardSurface.playerSolids=terraceWalls(playerSolids,k.F).map((v,i)=>({...v,id:playerSolids[i].id,...(playerSolids[i].under?{under:playerSolids[i].under}:{})}));
  k.solid=originalSolid;
  return {layout:{version:4,KV_YARD:NQ_PLAN.KV_YARD,footprints,buildings:buildingInfo,doors,gate:{point:gate.point,pedestrian:gate.pedestrian,facing_deg:gate.facing_deg},sideGate:{point:g2.point,facing_deg:g2.facing_deg},yard:E.Y1.poly,podium:E.P1.poly,flagpole:{...point(pole.point),base:pole.base,h:pole.top,r:.4},clock:{side:'W',point:E.C1.point,centre:E.C1.centre,normal:clockNormal},solids:solidCount},campus};
}
// NQCOLLIDE3_SAFE_POINTS_BEGIN
// World-space metres; collision_bake.mjs, verified by collision_audit on the pinned base and branch.
const NQCOLLIDE3_SAFE_POINTS = [
  [-198.2,2.08,274.55],
  [-227.7,2.08,222.55],
  [-198.7,2.08,270.8],
  [-197.95,2.08,278.3],
  [-201.7,2.08,276.55],
  [-202.45,2.08,272.55],
  [-204.45,2.08,279.55],
  [-205.2,2.08,269.55],
  [-205.7,2.08,275.05],
  [-207.45,2.08,282.3],
  [-201.7,2.08,282.55],
  [-208.2,2.08,266.8],
  [-208.45,2.08,272.05],
  [-208.45,2.08,278.05],
  [-202.7,2.08,266.3],
  [-204.7,2.08,285.3],
  [-210.2,2.08,285.3],
  [-199.2,2.08,285.8],
  [-210.95,2.08,263.8],
  [-211.2,2.08,275.05],
  [-205.7,2.08,263.55],
  [-211.45,2.08,269.3],
  [-211.45,2.08,280.8],
  [-200.7,2.08,262.8],
  [-213.2,2.08,288.05],
  [-207.45,2.08,288.3],
  [-202.2,2.08,288.55],
  [-213.95,2.08,261.05],
  [-214.2,2.08,272.3],
  [-214.2,2.08,277.8],
  [-214.2,2.08,266.3],
  [-208.45,2.08,260.55],
  [-214.45,2.08,283.55],
  [-197.7,2.08,289.55],
  [-203.7,2.08,260.05],
  [-210.45,2.08,291.05],
  [-215.95,2.08,291.05],
  [-204.95,2.08,291.55],
  [-216.7,2.08,258.05],
  [-216.95,2.08,269.3],
  [-211.45,2.08,257.8],
  [-217.2,2.08,275.05],
  [-217.2,2.08,280.55],
  [-217.2,2.08,263.55],
  [-217.2,2.08,286.55],
  [-200.7,2.08,292.3],
  [-206.45,2.08,257.05],
  [-201.2,2.08,256.8],
  [-209.95,2.213333,256.8],
  [-208.7,2.346667,256.3],
  [-209.45,2.48,256.05],
  [-196.95,2.08,293.8],
  [-213.2,2.08,294.05],
  [-207.95,2.08,294.3],
  [-219.45,2.08,293.05],
  [-219.7,2.08,255.3],
  [-219.95,2.08,272.05],
  [-219.95,2.08,266.55],
  [-219.95,2.08,283.55],
  [-219.95,2.08,260.55],
  [-220.2,2.08,277.8],
  [-220.45,2.08,289.05],
  [-209.45,2.08,254.3],
  [-215.2,2.08,254.3],
  [-202.95,2.08,253.05],
  [-204.7,2.08,296.8],
  [-210.7,2.08,297.3],
  [-198.7,2.08,297.55],
  [-222.95,2.08,274.8],
  [-222.95,2.08,269.3],
  [-222.95,2.08,280.8],
  [-222.95,2.08,257.8],
  [-221.7,2.08,251.8],
  [-223.2,2.08,286.05],
  [-223.45,2.08,291.8],
  [-214.7,2.08,297.8],
  [-217.7,2.08,251.05],
  [-224.45,2.08,261.55],
  [-222.2,2.245417,250.3],
  [-207.45,2.08,299.8],
  [-224.95,2.08,254.3],
  [-221.7,2.410833,249.8],
  [-222.45,2.57625,249.55],
  [-222.95,2.741667,249.3],
  [-225.7,2.08,277.8],
  [-202.95,2.08,249.05],
  [-225.95,2.08,272.05],
  [-222.45,2.907083,248.8],
  [-196.7,2.08,301.05],
  [-212.2,2.08,301.05],
  [-217.2,2.08,301.05],
  [-226.2,2.08,283.3],
  [-226.2,2.08,288.8],
  [-223.2,3.0725,248.55],
  [-226.45,2.08,267.3],
  [-226.7,2.08,294.3],
  [-222.7,3.237917,248.05],
  [-226.95,2.08,258.3],
  [-220.95,2.08,247.8],
  [-223.45,3.403333,247.8],
  [-203.95,2.08,302.05],
  [-215.95,2.08,247.3],
  [-222.95,3.56875,247.3],
  [-223.45,3.734167,247.05],
  [-222.95,3.899583,246.55],
  [-228.45,2.08,262.05],
  [-228.45,2.08,252.3],
  [-223.7,4.065,246.3],
  [-208.95,2.08,303.55],
  [-228.7,2.08,275.05],
  [-228.95,2.08,280.3],
  [-219.95,2.08,304.05],
  [-229.2,2.08,286.05],
  [-214.7,2.08,304.3],
  [-220.45,2.08,298.55],
  [-229.45,2.08,270.05],
  [-229.45,2.08,291.3],
  [-202.95,2.08,245.05],
  [-222.2,4.237083,245.8],
  [-197.7,2.08,305.05],
  [-222.2,4.409167,246.05],
  [-230.45,2.08,256.3],
  [-218.7,2.08,244.3],
  [-221.45,4.58125,246.3],
  [-205.45,2.08,305.8],
  [-230.95,2.08,295.05],
  [-220.95,4.753333,246.55],
  [-221.45,4.925417,247.05],
  [-220.7,5.0975,247.3],
  [-207.2,2.245417,306.8],
  [-231.95,2.08,277.55],
  [-231.95,2.08,283.05],
  [-231.95,2.08,260.05],
  [-221.2,5.269583,247.8],
  [-207.2,2.410833,307.05],
  [-223.2,2.08,301.55],
  [-223.2,2.08,306.55],
  [-232.2,2.08,273.05],
  [-220.45,5.441667,248.05],
  [-217.45,2.08,307.3],
  [-232.45,2.08,288.55],
  [-207.2,2.57625,307.55],
  [-221.2,5.61375,248.55],
  [-207.2,2.741667,307.8],
  [-220.45,5.785833,248.8],
  [-233.2,2.08,268.55],
  [-233.2,2.08,253.3],
  [-207.2,2.907083,308.3],
  [-220.95,5.957917,249.3],
  [-206.95,3.0725,308.55],
  [-195.7,2.08,308.55],
  [-202.95,2.08,241.05],
  [-220.2,6.13,249.55],
  [-206.2,3.237917,308.8],
  [-233.95,2.08,292.3],
  [-233.95,2.08,263.55],
  [-216.7,2.08,240.8],
  [-220.7,2.08,240.8],
  [-203.45,2.08,309.3],
  [-206.7,3.403333,309.3],
  [-234.7,2.08,257.05],
  [-207.2,3.56875,309.8],
  [-234.95,2.08,280.3],
  [-232.45,2.08,298.8],
  [-206.7,3.734167,310.05],
  [-235.2,2.08,285.55],
  [-226.45,2.08,304.05],
  [-226.2,2.08,309.3],
  [-235.45,2.08,275.55],
  [-235.45,2.08,296.05],
  [-207.2,3.899583,310.55],
  [-206.45,4.065,310.8],
  [-226.95,2.08,299.8],
  [-235.95,2.08,271.55],
  [-223.2,6.13,252.3],
  [-207.45,4.237083,311.3],
  [-236.7,2.08,289.3],
  [-236.7,2.08,260.55],
  [-223.45,2.08,237.8],
  [-208.2,4.409167,311.05],
  [-204.45,2.08,237.3],
  [-218.7,2.08,237.3],
  [-207.7,4.58125,310.55],
  [-196.95,2.08,312.55],
  [-237.7,2.08,254.3],
  [-208.2,4.753333,310.3],
  [-224.7,2.08,241.8],
  [-237.95,2.08,268.05],
  [-238.2,2.08,282.8],
  [-238.2,2.08,293.05],
  [-203.45,2.08,313.3],
  [-207.95,4.925417,309.8],
  [-229.45,2.08,306.8],
  [-238.45,2.08,278.3],
  [-230.45,2.08,302.3],
  [-208.45,5.0975,309.55],
  [-234.45,2.08,302.3],
  [-238.7,2.08,264.05],
  [-209.2,5.269583,309.3],
  [-239.2,2.08,274.05],
  [-208.7,5.441667,308.8],
  [-239.7,2.08,286.55],
  [-239.7,2.08,296.8],
  [-239.7,2.08,257.8],
  [-226.45,2.08,235.05],
  [-208.2,5.61375,308.3],
  [-208.7,5.785833,308.05],
  [-227.2,6.13,252.05],
  [-208.2,5.957917,307.55],
  [-221.7,2.08,234.05],
  [-208.95,6.13,307.3],
  [-227.7,2.08,239.05],
  [-194.95,2.08,316.05],
  [-231.95,2.08,310.05],
  [-241.2,2.08,270.55],
  [-241.2,2.08,290.3],
  [-237.2,2.08,305.3],
  [-203.95,2.08,233.3],
  [-241.7,2.08,280.8],
  [-241.7,2.08,261.3],
  [-228.7,2.08,243.05],
  [-201.95,2.08,317.05],
  [-242.2,2.08,276.8],
  [-242.7,2.08,294.05],
  [-229.2,2.08,232.05],
  [-242.95,2.08,255.3],
  [-229.7,2.18447,240.8],
  [-243.2,2.08,284.55],
  [-243.2,2.08,265.05],
  [-224.7,2.08,231.3],
  [-205.7,2.08,318.55],
  [-198.2,2.08,318.55],
  [-230.45,2.28509,241.05],
  [-230.7,6.13,254.05],
  [-244.2,2.08,273.3],
  [-244.2,2.08,297.8],
  [-239.95,2.08,302.3],
  [-239.95,2.08,308.3],
  [-231.2,2.385711,241.05],
  [-212.7,6.13,305.8],
  [-244.7,2.08,288.3],
  [-244.95,2.08,258.8],
  [-194.45,2.08,320.05],
  [-235.95,2.08,310.55],
  [-231.95,2.486331,241.05],
  [-245.45,2.08,279.3],
  [-204.2,2.08,229.3],
  [-232.7,2.08,242.3],
  [-232.7,2.586951,241.05],
  [-202.45,2.08,321.05],
  [-246.2,2.08,292.05],
  [-246.45,2.08,262.55],
  [-227.45,2.08,228.3],
  [-208.45,2.08,321.55],
  [-233.45,2.687571,241.05],
  [-246.95,2.08,283.05],
  [-242.7,2.08,305.3],
  [-223.2,2.08,227.55],
  [-209.45,2.08,317.05],
  [-247.45,2.08,275.8],
  [-234.2,2.788191,241.05],
  [-198.7,2.08,322.55],
  [-247.7,2.08,271.3],
  [-247.7,2.08,295.8],
  [-241.95,2.08,311.8],
  [-234.7,6.13,253.55],
  [-234.95,2.888811,241.3],
  [-216.45,6.13,307.3],
  [-248.45,2.08,286.8],
  [-248.45,2.08,266.05],
  [-248.45,2.08,256.55],
  [-244.7,2.08,308.8],
  [-230.7,2.08,225.8],
  [-235.7,2.989431,241.3],
  [-205.2,2.08,324.05],
  [-211.45,2.08,324.3],
  [-249.45,2.08,279.3],
  [-249.2,2.08,299.55],
  [-204.7,2.08,225.3],
  [-236.2,2.08,244.3],
  [-236.45,3.090051,241.3],
  [-249.95,2.08,290.55],
  [-249.95,2.08,260.55],
  [-212.2,2.08,320.05],
  [-237.2,3.190672,241.55],
  [-246.45,2.08,303.55],
  [-250.95,2.08,273.8],
  [-250.95,2.08,283.05],
  [-246.2,2.08,312.55],
  [-223.45,2.08,223.55],
  [-237.95,3.291292,241.55],
  [-251.45,2.08,294.3],
  [-238.2,6.13,255.55],
  [-251.95,2.08,264.05],
  [-238.7,3.391912,241.55],
  [-220.45,6.13,306.8],
  [-252.45,2.08,286.8],
  [-252.45,2.08,257.3],
  [-239.2,3.492532,242.8],
  [-248.45,2.08,307.05],
  [-214.95,2.08,326.3],
  [-252.95,2.08,277.3],
  [-252.95,2.08,298.05],
  [-253.45,2.224,288.55],
  [-205.2,2.08,221.3],
  [-219.95,2.08,221.55],
  [-240.2,2.08,243.8],
  [-240.2,3.593152,241.8],
  [-215.7,2.08,318.05],
  [-215.7,2.08,322.05],
  [-253.7,2.368,288.8],
  [-240.7,3.693772,243.05],
  [-254.2,2.512,288.05],
  [-249.95,2.08,310.8],
  [-254.45,2.08,271.8],
  [-254.45,2.224,283.8],
  [-254.45,2.656,288.3],
  [-254.45,2.08,260.8],
  [-254.45,2.08,267.3],
  [-254.7,2.368,284.05],
  [-254.7,2.8,288.55],
  [-254.7,2.224,293.3],
  [-241.45,3.794392,243.05],
  [-251.45,2.08,304.3],
  [-255.2,2.512,283.3],
  [-255.2,2.368,293.05],
  [-255.45,2.656,283.55],
  [-255.45,2.08,293.55],
  [-254.95,2.512,292.55],
  [-242.2,3.895012,243.3],
  [-242.2,6.13,255.3],
  [-255.7,2.8,283.8],
  [-223.95,6.13,308.8],
  [-255.95,2.656,292.3],
  [-208.7,2.08,219.3],
  [-242.95,3.995633,243.3],
  [-204.2,2.08,216.55],
  [-256.45,2.08,275.3],
  [-256.45,2.08,300.05],
  [-256.7,2.8,292.05],
  [-218.95,2.08,325.3],
  [-252.7,2.08,313.8],
  [-256.95,2.08,264.05],
  [-243.7,2.08,245.8],
  [-243.7,4.096253,243.3],
  [-219.2,2.08,320.05],
  [-252.95,2.08,308.05],
  [-216.2,2.08,223.05],
  [-244.45,4.196873,243.55],
  [-257.95,2.08,279.05],
  [-257.95,2.08,269.8],
  [-257.95,2.08,258.8],
  [-257.7,2.224,279.3],
  [-257.7,2.368,279.55],
  [-258.45,2.8,286.8],
  [-258.45,2.08,296.3],
  [-245.2,4.297493,243.55],
  [-257.7,2.512,279.8],
  [-258.7,2.8,281.05],
  [-258.7,2.224,293.8],
  [-257.45,2.656,280.05],
  [-258.95,2.512,293.05],
  [-255.45,2.08,304.8],
  [-211.7,2.08,222.05],
  [-245.7,6.13,257.3],
  [-259.2,2.368,293.55],
  [-259.2,2.08,303.05],
  [-245.95,4.398113,243.55],
  [-246.2,2.08,242.55],
  [-227.95,6.13,308.05],
  [-259.95,2.656,292.8],
  [-256.45,2.08,310.05],
  [-246.7,4.498733,243.8],
  [-222.2,2.08,322.8],
  [-222.45,2.08,327.3],
  [-260.45,2.08,274.8],
  [-260.45,2.08,266.55],
  [-260.45,2.8,290.3],
  [-260.45,2.08,262.05],
  [-247.45,4.599353,243.8],
  [-256.7,2.08,314.05],
  [-247.7,2.08,246.3],
  [-261.2,2.08,299.3],
  [-261.2,2.269167,258.3],
  [-261.45,2.656,281.05],
  [-261.45,2.8,284.05],
  [-261.45,2.458333,258.05],
  [-248.2,4.699974,243.8],
  [-261.7,2.224,280.05],
  [-261.7,2.368,280.3],
  [-261.7,2.512,280.55],
  [-261.95,2.08,278.55],
  [-261.95,2.6475,257.8],
  [-224.2,2.08,319.3],
  [-261.45,2.836667,257.3],
  [-260.95,2.08,256.05],
  [-248.95,4.800594,243.8],
  [-262.45,2.08,295.05],
  [-262.2,3.025833,257.05],
  [-262.7,2.224,294.55],
  [-259.2,2.08,307.05],
  [-262.95,2.512,293.8],
  [-261.7,3.215,256.55],
  [-249.7,4.901214,244.05],
  [-249.7,6.13,256.8],
  [-262.2,3.404167,256.3],
  [-231.45,6.13,310.05],
  [-263.45,2.8,287.55],
  [-262.95,3.593333,256.05],
  [-225.7,2.08,324.8],
  [-263.7,2.08,269.05],
  [-260.2,2.08,311.8],
  [-250.45,2.08,243.3],
  [-250.45,5.001834,244.05],
  [-263.95,2.08,264.55],
  [-263.95,2.08,259.8],
  [-262.45,3.7825,255.55],
  [-263.2,3.971667,255.3],
  [-264.45,2.08,274.8],
  [-261.7,4.943333,255.3],
  [-251.2,5.102454,244.05],
  [-260.45,2.08,315.8],
  [-261.7,4.795,254.8],
  [-262.7,4.160833,254.8],
  [-264.95,2.8,282.05],
  [-261.45,5.091667,255.55],
  [-261.7,4.646667,254.55],
  [-263.2,4.35,254.55],
  [-251.7,2.08,247.3],
  [-261.45,5.24,255.8],
  [-265.45,2.08,280.55],
  [-265.45,2.656,281.8],
  [-260.95,5.388333,256.05],
  [-261.7,4.498333,254.05],
  [-227.7,2.08,321.3],
  [-265.7,2.224,280.8],
  [-265.7,2.368,281.05],
  [-265.7,2.512,281.55],
  [-260.2,5.536667,256.3],
  [-228.2,2.08,328.05],
  [-260.7,5.685,256.8],
  [-259.95,5.833333,257.05],
  [-253.2,6.13,258.8],
  [-266.95,2.08,271.55],
  [-260.45,5.981667,257.55],
  [-267.2,2.08,267.05],
  [-259.95,6.13,257.8],
  [-235.45,6.13,309.55],
  [-267.45,2.08,262.55],
  [-254.45,2.08,244.3],
  [-230.2,2.08,324.55],
  [-258.95,2.08,319.55],
  [-255.7,2.08,248.3],
  [-231.7,2.08,320.55],
  [-262.95,6.13,260.55],
  [-232.2,2.08,328.05],
  [-238.95,6.13,311.55],
  [-271.2,2.08,264.55],
  [-258.7,2.08,245.55],
  [-234.2,2.08,323.8],
  [-260.2,2.08,249.3],
  [-266.95,6.13,260.3],
  [-236.2,2.08,327.3],
  [-260.95,2.23,248.3],
  [-261.45,2.38,247.3],
  [-242.95,6.13,310.8],
  [-271.7,2.08,260.55],
  [-237.45,2.08,321.3],
  [-239.45,2.08,324.8],
  [-264.2,2.08,249.55],
  [-239.7,2.08,329.3],
  [-246.45,6.13,312.8],
  [-273.2,2.08,256.8],
  [-242.45,2.08,322.05],
  [-242.95,2.08,326.8],
  [-267.95,2.08,248.05],
  [-250.45,6.13,312.05],
  [-244.95,2.08,330.3],
  [-270.45,2.08,251.3],
  [-245.95,2.08,324.05],
  [-270.7,2.08,245.05],
  [-247.95,2.08,327.55],
  [-253.95,6.13,314.05],
  [-273.2,2.08,248.3],
  [-274.45,2.08,243.55],
  [-249.95,2.08,323.3],
  [-249.95,2.08,331.05],
  [-274.7,2.08,252.05],
  [-251.95,2.08,326.8],
  [-257.95,6.13,313.3],
  [-276.95,2.08,246.8],
  [-278.45,2.08,250.55],
  [-253.95,2.08,330.3],
  [-254.95,2.08,324.05],
  [-260.95,6.13,316.05],
  [-261.7,6.13,311.8],
  [-280.45,2.08,244.8],
  [-281.2,2.08,253.55],
  [-256.95,2.08,327.55],
  [-281.95,2.08,248.55],
  [-257.7,2.08,331.8],
  [-263.7,6.13,319.05],
  [-258.95,6.13,319.55],
  [-264.45,6.13,308.8],
  [-264.7,6.13,314.55],
  [-264.45,7.08,308.3],
  [-284.45,2.08,245.3],
  [-259.95,2.08,324.8],
  [-284.7,2.08,251.55],
  [-260.7,2.08,329.05],
  [-266.7,6.13,321.8],
  [-261.7,6.13,322.55],
  [-267.45,6.13,317.55],
  [-267.7,7.08,305.8],
  [-286.7,2.08,255.05],
  [-262.45,2.08,332.8],
  [-262.2,7.08,304.8],
  [-287.2,2.08,248.3],
  [-269.45,6.13,324.8],
  [-263.7,2.08,326.3],
  [-270.45,6.13,320.3],
  [-270.45,7.08,302.8],
  [-270.7,7.08,308.55],
  [-288.7,2.08,244.55],
  [-265.45,7.08,302.3],
  [-271.2,6.13,316.05],
  [-265.45,2.08,330.05],
  [-285.95,2.08,259.05],
  [-273.45,7.08,305.55],
  [-273.45,7.08,300.05],
  [-267.7,2.08,326.05],
  [-267.95,2.08,333.3],
  [-268.2,7.08,299.3],
  [-263.7,7.08,298.55],
  [-289.45,2.08,240.55],
  [-284.7,2.08,233.05],
  [-269.7,2.08,329.55],
  [-285.2,2.08,263.05],
  [-275.95,7.08,296.8],
  [-271.2,7.08,296.55],
  [-266.45,7.08,295.55],
  [-271.95,2.08,333.05],
  [-272.45,2.08,326.55],
  [-273.7,7.08,293.3],
  [-284.45,2.08,267.05],
  [-269.45,7.08,292.8],
  [-265.2,7.08,291.55],
  [-277.2,7.08,291.3],
  [-273.95,2.08,322.8],
  [-281.45,2.08,269.8],
  [-271.95,7.08,289.55],
  [-267.95,7.08,288.55],
  [-279.45,2.08,266.3],
  [-275.45,7.08,287.55],
  [-273.95,2.08,318.8],
  [-283.2,2.08,273.55],
  [-276.95,2.08,269.55],
  [-270.7,7.08,285.55],
  [-278.45,7.08,284.8],
  [-266.7,7.08,284.55],
  [-274.2,7.08,283.55],
  [-275.45,2.08,315.05],
  [-281.7,2.08,277.3],
  [-269.45,7.08,281.55],
  [-271.95,2.08,313.05],
  [-277.2,7.08,280.8],
  [-272.95,7.08,279.55],
  [-275.45,2.08,311.05],
  [-281.7,2.08,281.3],
  [-269.2,2.08,310.05],
  [-279.95,7.08,277.8],
  [-268.2,7.08,277.55],
  [-275.95,7.08,276.8],
  [-276.95,2.08,307.3],
  [-271.7,7.08,275.55],
  [-280.2,2.08,285.05],
  [-278.7,7.08,273.8],
  [-274.7,7.08,272.8],
  [-269.45,7.08,272.05],
  [-276.45,2.08,303.3],
  [-280.2,2.08,289.05],
  [-274.45,6.13,269.55],
  [-272.45,7.08,269.3],
  [-271.45,6.841667,268.8],
  [-270.45,7.08,268.55],
  [-277.95,2.08,299.55],
  [-278.7,2.08,292.8],
  [-271.95,6.13,264.8],
  [-274.95,6.13,262.05],
  [-271.95,6.13,259.3],
  [-277.7,6.13,259.05],
  [-278.2,6.13,264.55],
  [-274.7,6.13,256.3],
  [-280.7,6.13,256.3],
  [-280.95,6.13,261.55],
  [-283.2,6.13,265.05],
  [-283.95,6.13,258.8],
];
// NQCOLLIDE3_SAFE_POINTS_END
