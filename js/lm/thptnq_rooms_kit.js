// NQROOMS1: three merged batches, sharing the existing classroom palette/parts and one atlas.
import * as THREE from 'three';
import {CLASSROOM,cellUV,createRoomAtlas} from './thptnq_rooms_atlas.js';
import {roomPoint,roomObstacles,ROOM_LIMITS} from './thptnq_rooms_plan.js';

export function createRoomBatch(tier=3,night={value:0}) {
  const data=Array.from({length:3},()=>({p:[],n:[],uv:[],c:[],light:[]})),texture=createRoomAtlas(tier);
  const material=new THREE.MeshLambertMaterial({map:texture,vertexColors:true,side:THREE.DoubleSide});
  material.name='nqrooms1_shared';
  material.onBeforeCompile=shader=>{
    shader.uniforms.nqRoomNight=night;
    shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nattribute float nqRoomLight;\nvarying float vNqRoomLight;').replace('#include <begin_vertex>','#include <begin_vertex>\nvNqRoomLight = nqRoomLight;');
    shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nuniform float nqRoomNight;\nvarying float vNqRoomLight;').replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
      vec3 roomPool = diffuseColor.rgb * vec3(1.0, .87, .67) * vNqRoomLight * nqRoomNight;
      #ifdef HP_UNLIT_K
        roomPool *= HP_UNLIT_K;
      #endif
      totalEmissiveRadiance += roomPool;`);
  };
  material.customProgramCacheKey=()=> 'NQROOMS1-warm-pools-v1';
  function quad(room,P,{cell='white',colour='#ffffff',batch=1,light}={}) {
    const b=data[batch],t=cellUV(cell),C=new THREE.Color(colour);
    // Local z points inward; reversing restores outward normals after that reflection.
    const W=P.map(p=>roomPoint(room,p[0],p[2],p[1])),a=new THREE.Vector3(...W[2]).sub(new THREE.Vector3(...W[0])),z=new THREE.Vector3(...W[1]).sub(new THREE.Vector3(...W[0])),n=a.cross(z).normalize();
    for(const i of [0,2,1,0,3,2]){
      b.p.push(...W[i]);b.n.push(n.x,n.y,n.z);b.uv.push(...t[i]);b.c.push(C.r,C.g,C.b);
      const p=P[i],pool=Math.exp(-((p[0]-room.width/2)**2+(p[2]-room.depth*.52)**2)/14);
      b.light.push(light??(room.inUse?.10+.38*pool:.055));
    }
  }
  function box(room,p,s,opt={}) {
    const [x,y,z]=p,[w,h,d]=s.map(v=>v/2);
    const corners=[[-w,-h,-d],[w,-h,-d],[w,h,-d],[-w,h,-d],[-w,-h,d],[w,-h,d],[w,h,d],[-w,h,d]].map(([a,b,c])=>{
      const angle=opt.angle??0;return [x+a*Math.cos(angle)+c*Math.sin(angle),y+b,z+c*Math.cos(angle)-a*Math.sin(angle)];
    });
    for(const face of [[0,3,2,1],[4,5,6,7],[0,4,7,3],[1,2,6,5],[3,7,6,2],...(opt.bottom?[[0,1,5,4]]:[])])quad(room,face.map(i=>corners[i]),opt);
  }
  function face(room,x,y,z,w,h,cell,opt={}) {quad(room,[[x-w/2,y-h/2,z],[x+w/2,y-h/2,z],[x+w/2,y+h/2,z],[x-w/2,y+h/2,z]],{cell,...opt});}
  function floor(room,ceiling=false) {
    const W=room.width,D=room.depth,y=ceiling?room.height:0,step=ceiling?Math.max(W,D):2.4;
    for(let z=0;z<D;z+=step)for(let x=0;x<W;x+=step){
      const P=[[x,y,z],[x,y,Math.min(D,z+step)],[Math.min(W,x+step),y,Math.min(D,z+step)],[Math.min(W,x+step),y,z]];
      quad(room,ceiling?P.reverse():P,{cell:ceiling?'ceiling':'tile',batch:ceiling?2:0});
    }
  }
  function wall(room,p,s) {
    const band=room.height*.72,lo=p[1]-s[1]/2,hi=p[1]+s[1]/2;
    // A fixed elevation, including the door lintel: stretching a plaster
    // texture over shorter wall pieces would raise the white band over doors.
    for(const [a,b,colour]of [[lo,Math.min(hi,band),'#edcf8c'],[Math.max(lo,band),hi,CLASSROOM.palette.trim]])
      if(b>a)box(room,[p[0],(a+b)/2,p[2]],[s[0],b-a,s[2]],{colour,batch:0,bottom:true});
  }
  function parts(room,key,x,z,{scaleX=1,shiftY=0,angle=0,limit=Infinity}={}) {
    const selected=CLASSROOM.parts[key]?.filter(p=>p.t==='box'&&tier>=(p.minTier??0))??[];
    for(const part of selected.slice(0,limit)){
      const [px,py,pz]=part.p,s=part.s;
      box(room,[x+px*scaleX,py+shiftY,z+pz],[s[0]*scaleX,s[1],s[2]],{colour:CLASSROOM.palette[part.c]??part.c,angle});
    }
  }
  function finish() {
    const group=new THREE.Group();group.name='lmp_thptnq_rooms';
    for(let i=0;i<data.length;i++){
      const b=data[i];if(!b.p.length)continue;
      const geometry=new THREE.BufferGeometry();
      for(const [key,a,size]of [['position',b.p,3],['normal',b.n,3],['uv',b.uv,2],['color',b.c,3],['nqRoomLight',b.light,1]])geometry.setAttribute(key,new THREE.Float32BufferAttribute(a,size));
      geometry.computeBoundingBox();geometry.computeBoundingSphere();
      const mesh=new THREE.Mesh(geometry,material);mesh.name='nqrooms1_'+['walls_floors','furniture','ceilings'][i];mesh.castShadow=false;mesh.receiveShadow=false;mesh.userData.noMerge=true;mesh.userData.nqRooms=true;group.add(mesh);
    }
    group.updateMatrixWorld(true);
    const summary={triangles:data.reduce((s,b)=>s+b.p.length/9,0),calls:group.children.length,atlas:[texture.image.width,texture.image.height],tier};
    if(summary.triangles>(tier<=1?ROOM_LIMITS.low:ROOM_LIMITS.high))throw Error('NQROOMS1 triangle budget');
    return {group,summary,dispose(){for(const mesh of group.children)mesh.geometry.dispose();group.clear();material.dispose();texture.dispose();}};
  }
  return {quad,box,face,floor,wall,parts,finish,tier};
}

export function furnishClassroom(K,r,{tribute=false}={}) {
  const W=r.width,D=r.depth,H=r.height,P=CLASSROOM.palette;
  K.floor(r);K.floor(r,true);
  // Complete inward plaster, white upper band, door reveal and real partitions.
  for(const x of [0,W])K.wall(r,[x,H/2,D/2],[.16,H,D]);
  K.wall(r,[W/2,H/2,D],[W,H,.16]);
  const dw=r.door.width,side=(W-dw)/2;
  for(const x of [side/2,W-side/2])K.wall(r,[x,H/2,0],[side,H,.16]);
  K.wall(r,[W/2,(H+r.door.height)/2,0],[dw,H-r.door.height,.16]);
  if(r.level===0)K.face(r,W/2,3.2,-.091,.30,.23,'room'+r.number,{batch:0});
  for(const z of [D*.28,D*.68])K.box(r,[W/2,H-.13,z],[W,.22,.20],{colour:P.trim,batch:2});
  for(const x of [W*.18,W*.82]){
    K.box(r,[x,2.2,D-.11],[1.5,1.7,.08],{colour:P.shutter,batch:0});
    K.face(r,x,2.2,D-.16,1.38,1.58,'shutter',{batch:0});
    K.face(r,x-.66,2.28,D-.22,.3,1.8,'curtain',{batch:0});
  }
  if(r.status!=='furnished')return;
  K.box(r,[W/2,.07,D-1.25],[3.8,.14,2.1],{cell:'wood'});
  K.box(r,[W/2,2.05,D-.17],[3.7,1.52,.10],{colour:P.wood});
  K.face(r,W/2,2.05,D-.23,3.5,1.34,'chalk');
  K.box(r,[W/2,1.28,D-.3],[3.7,.075,.22],{colour:P.wood_light});
  K.parts(r,'teacher_desk',W/2-.55,D-1.65,{shiftY:.14});
  if(tribute){
    K.box(r,[W/2+.32,1.17,D-1.34],[.12,.22,.12],{colour:P.teal});
    for(const x of [-.08,0,.08]){
      K.box(r,[W/2+.32+x,1.37,D-1.34],[.018,.26,.018],{colour:P.leaf});
      K.box(r,[W/2+.32+x,1.51,D-1.34],[.10,.065,.10],{colour:x===0?'#ecd29b':'#cc8e93',angle:x*8});
    }
  }
  K.box(r,[W/2,.58,D-.70],[.45,.09,.42],{colour:P.wood});
  K.box(r,[W/2,.86,D-.50],[.45,.48,.06],{colour:P.wood});
  for(const x of [-.18,.18])K.box(r,[W/2+x,.32,D-.7],[.06,.5,.34],{colour:P.wood_shade});
  for(const bank of roomObstacles(r).slice(0,2))for(let j=0;j<r.rows;j++){
    const z=bank.z0+.43+j*(bank.z1-bank.z0-.9)/(r.rows-1),x=bank.x0;
    if(K.tier>1){
      K.parts(r,'desk',x,z,{scaleX:1.85/2.3,limit:9,angle:j===1&&bank.x0<W/2?.012:0});
      K.parts(r,'bench',x,z-.40,{scaleX:1.85/2.3,limit:4});
    }else{
      K.box(r,[x+.925,.78,z+.22],[1.85,.045,.45],{cell:'wood'});
      K.box(r,[x+.925,.41,z-.24],[1.85,.045,.28],{cell:'wood'});
      for(const dx of [.08,1.77])K.box(r,[x+dx,.38,z],[.07,.76,.72],{colour:P.wood_shade});
    }
  }
  for(const x of [W*.29,W*.71]){
    K.box(r,[x,H-.2,D*.52],[1.18,.06,.10],{colour:P.lamp,light:r.inUse?.75:.06});
    if(K.tier>1){
      K.box(r,[x,H-.48,D*.45],[.07,.55,.07],{colour:P.metal});
      K.box(r,[x,H-.77,D*.45],[.24,.10,.24],{colour:P.trim});
      for(let j=0;j<3;j++)K.box(r,[x,H-.82,D*.45],[1.1,.035,.10],{colour:P.trim,angle:j*Math.PI/3});
    }
  }
  K.face(r,W/2,H-.6,D-.19,.4,.4,'clock');
  K.box(r,[.8,1.8,D-.16],[1.1,.9,.09],{colour:P.wood});K.face(r,.8,1.8,D-.22,.98,.78,'notice');
  K.box(r,[W-.48,.22,.5],[.30,.44,.30],{colour:P.shutter});
}

export function closedLeaves(K,d) {
  const r={...d,depth:.16,inUse:false},W=d.width,H=d.height;
  for(const x of [W/4,3*W/4]){
    K.box(r,[x,H/2,0],[W/2-.018,H,.11],{cell:'door',batch:1,bottom:true});
  }
}

export function furnishLobby(K,r) {
  const W=r.width,D=r.depth,P=CLASSROOM.palette;
  K.floor(r);K.floor(r,true);
  K.wall(r,[W/2,r.height/2,D],[W,r.height,.16]);
  K.box(r,[W/2,.47,D-.7],[2.4,.12,.5],{colour:P.wood});
  for(const x of [W/2-.9,W/2+.9])K.box(r,[x,.23,D-.7],[.12,.46,.4],{colour:P.wood_shade});
  K.box(r,[W/2,.8,D-.5],[2.4,.55,.07],{colour:P.wood});
  K.face(r,W/2,2.1,D-.11,2.4,1.2,'notice');
  K.box(r,[.5,.27,D-.6],[.44,.54,.44],{colour:P.pot});
  for(let j=0;j<4;j++)K.box(r,[.5,.8+j*.14,D-.6],[.55-j*.1,.22,.46-j*.06],{cell:'leaf',angle:j});
}
