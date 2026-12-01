import * as THREE from 'three';
import { PORT_FLEET, FLEET_SECTORS, QUAY_CRANES, berthDepth, hullParts, hullRing, shipPoint } from './port_fleet_layout.js';
import { makeShipPaint, panelUV, TILE } from './port_fleet_paint.js';
import { shipBuilder, drawPortShip, finishShipBatch } from './port_ship_kit.js';

// Portal cranes on the dry working edge of Hoàng Diệu. Their jibs reach across the moored hatches.
function quayCrane(b,detail){
  const frame=0x516f78, pale=0x839c9b, ochre=0xb18b55;
  const bar=(a,c,r,color=frame)=>b.mat('solid').color(color).tube([a,c],r,4,{cap:false});
  const box=(x,y,z,l,h,w,col)=>b.mat('solid').color(col).box(x,y,z,l,h,w);
  for(const x of [-4.8,4.8])for(const z of [-3.1,3.1]){
    box(x,.45,z,1.7,.90,2.3,0x545b56);
    bar([x,.9,z],[x*.78,11.9,z*.66],.54);
  }
  for(const x of [-4,4]){
    bar([x,3,-3],[x,11.6,2.2],.23,pale);bar([x,3,3],[x,11.6,-2.2],.23,pale);
  }
  box(0,12,0,9.8,1.15,6.3,frame);
  b.color(ochre).cyl(0,0,12.5,14.1,2.4,2.3,8,{cap:true});
  box(0,15.7,1,5.9,3.3,9.4,pale);
  box(0,17.4,4.6,5.5,2.6,3.3,ochre);
  box(0,16.3,-4.2,3,2.5,2.6,0xe4dfc8);
  b.mat('paint').color(0xffffff).quad([1.3,16,-5.52],[-1.3,16,-5.52],[-1.3,17.15,-5.52],[1.3,17.15,-5.52],panelUV(TILE.glass));b.mat('solid');
  const tip=[0,34,-29];
  for(const sign of [-1,1]){
    const foot=[sign*1.3,16.9,-2.4], head=[sign*.53,34,-29], top=[sign*1.5,30,2.9];
    bar(foot,head,.30,ochre);bar([foot[0],foot[1]+2.2,foot[2]],head,.23,ochre);
    bar([sign*1.5,17,4.8],top,.34,frame);bar(top,[sign*1.1,17,-1],.30,frame);bar(top,head,.115,steelCable);
    if(detail)for(let i=0;i<7;i++){
      const f=i/7, t=(i+1)/7, mix=(a,c,v)=>a+(c-a)*v;
      bar([mix(foot[0],head[0],f),mix(foot[1],head[1],f),mix(foot[2],head[2],f)],
        [mix(foot[0],head[0],t),mix(foot[1]+2.2,head[1],t),mix(foot[2],head[2],t)],.095,pale);
    }
  }
  // Downward-facing working lamps on the machinery house and the jib.
  for(const [x,y,z] of [[-2.25,16,-3.8],[2.25,16,-3.8],[0,33.7,-28.7]]){
    box(x,y+.14,z,.72,.35,.64,frame);
    b.mat('paint').color(0xffffff).quad([x-.30,y-.16,z-.26],[x+.30,y-.16,z-.26],[x+.30,y-.16,z+.26],[x-.30,y-.16,z+.26],panelUV(TILE.amber));b.mat('solid');
  }
  bar(tip,[0,20.8,-29],.1,steelCable);
  box(0,20.5,-29,4,.5,.8,ochre);
}
const steelCable=0x515856;

function mooringLines(s,ground,level){
  const side=Math.sign(Math.cos(s.yaw));
  const lines=[];
  for(const end of [-1,1]){
    const [x,z]=shipPoint(s,end*.37*s.length,side*.345*s.beam);
    const [bx]=shipPoint(s,end*.57*s.length,0);
    // Walk from the actual ship to the first dry point on this section of quay.
    let bz=z;
    while(bz<z+55 && ground(bx,bz)<1.8)bz+=.5;
    if(bz>=z+55)continue;
    bz+=1.35;
    const y=level(s.x,s.z)+s.freeboard+.85,by=ground(bx,bz)+.52;
    lines.push({bx,bz,by,points:[[x,y,z],[(x+bx)/2,(y+by)/2-.72,(z+bz)/2],[bx,by,bz]]});
  }
  return lines;
}

export function buildPortFleet(parent,{tier,ground,level,night,solid}){
  const paint=makeShipPaint(tier,night), fleet=new THREE.Group();
  fleet.name='cam_river_fleet';
  const placed=PORT_FLEET.filter(s=>berthDepth(s,ground,level)>.18);
  for(const s of placed){
    // The player's 6.8 m boat tests a 1.6 m disc. Reserve its remaining 1.8 m overhang at the fenders.
    for(const p of hullParts(s))solid(hullRing(s,p,1.85),'port_ship_'+s.id);
  }
  const lines=placed.filter(s=>s.atQuay).flatMap(s=>mooringLines(s,ground,level));
  for(const {bx,bz} of lines)solid([[bx-.4,bz-.4],[bx+.4,bz-.4],[bx+.4,bz+.4],[bx-.4,bz+.4]],'port_bollard');
  // One shared crane mesh, including the lamps. The same transforms place its four solid feet.
  const craneBuilder=shipBuilder(paint);
  quayCrane(craneBuilder,tier>=2);
  const crane=finishShipBatch(craneBuilder,paint,'port_quay_cranes');
  const cranes=new THREE.InstancedMesh(crane.geometry,paint,QUAY_CRANES.length);
  cranes.name=crane.name;cranes.receiveShadow=true;
  for(const [index,[x,z]] of QUAY_CRANES.entries()){
    const matrix=new THREE.Matrix4().makeRotationY(.21).setPosition(x,ground(x,z),z);
    cranes.setMatrixAt(index,matrix);
    for(const dx of [-4.8,4.8])for(const dz of [-3.1,3.1]){
      const foot=new THREE.Vector3(dx,0,dz).applyMatrix4(matrix);
      solid([[foot.x-.9,foot.z-1.2],[foot.x+.9,foot.z-1.2],
        [foot.x+.9,foot.z+1.2],[foot.x-.9,foot.z+1.2]],'port_quay_foot');
    }
  }
  cranes.computeBoundingSphere();
  fleet.add(cranes);
  for(let i=0;i<FLEET_SECTORS.length;i++){
    const sector=FLEET_SECTORS[i], start=FLEET_SECTORS[i-1]?.end??-Infinity;
    const ships=placed.filter(s=>s.x>start&&s.x<=sector.end);
    for(const far of [false,true]){
      const b=shipBuilder(paint),detail=far?0:tier>=2?2:1;
      for(const s of ships){
        b.push().translate(s.x,level(s.x,s.z),s.z).rotateY(s.yaw);drawPortShip(b,s,detail);b.pop();
      }
      for(const {bx,bz,by,points} of lines){
        if(bx<=start||bx>sector.end)continue;
        b.mat('solid').color(0x776754).tube(points,.105,4,{cap:false});
        b.color(0x494d46).lathe(bx,bz,[[.43,by-.53],[.30,by-.11],[.45,by],[.39,by+.10]],6,{cap:true});
      }
      if(!b.tris)continue;
      const m=finishShipBatch(b,paint,'port_sector_'+i+(far?'_far':'_near'));
      m.userData.farHide={x:sector.x,z:sector.z,r:tier>=2?510:270,far};
      // Start on the far representation; freezeStatic registers both in the existing visibility list.
      m.visible=far;fleet.add(m);
    }
  }
  parent.add(fleet);
  return fleet;
}
