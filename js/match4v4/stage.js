import * as THREE from 'three';
import { FIELD, DUGOUTS, NOTICEBOARD, TUG as PLACES, toWorld } from '../shared/match4v4/field.js';
import { contentText, drawUiText } from '../shared/ui_text.js';
import { paintPictogram } from './pictograms.js';
import { makeHumanoid } from '../character.js';
import { TUG } from '../shared/match4v4/tug.js';
import { fromLo32 } from '../shared/match4v4/wire.js';
import { M4_EV as E } from '../shared/match4v4/consts.js';
const C=Math.cos(FIELD.th),S=Math.sin(FIELD.th);
const RED=0xc94850,BLUE=0x397bd4,GOLD=0xe4bd5d;
// Existing chair pans top out at 2.61 m at T0/1 and 2.58 m at T2/3.
export const DUGOUT_SEAT_TOP=2.70;
export const STAGE_LIMITS=Object.freeze({build:220,release:260,detail:15,idleCalls:3,oneCalls:8,twoCalls:13,spectatorsLow:16});
export function paintGuideAtlas(canvas,{cards,hud,lang='vi',penalty=false,tier=1}) {
  canvas.width=canvas.height=tier<2?512:1024;
  const c=canvas.getContext('2d'),size=canvas.width,cols=penalty?3:2,cw=size/cols;
  c.fillStyle='#edf0e9';c.fillRect(0,0,size,size);c.textAlign='center';c.textBaseline='middle';c.font='700 '+Math.floor(size/(penalty?32:28))+'px "Be Vietnam Pro",sans-serif';
  for(let column=0;column<cols;column++) {
    const mode='ABC'[column];c.fillStyle=column===0?'#263d51':column===1?'#a13b43':'#2868b0';
    drawUiText(c,contentText(hud,['strings','m4.tab.'+mode],lang),(column+.5)*cw,size*.075,cw-12);
    for(let row=0;row<3;row++){
      c.fillStyle='#d8dfdc';c.fillRect(column*cw+cw*.07,size*(.15+row*.28),cw*.86,size*.25);
      paintPictogram(c,mode+'-N'+(row+1),column*cw+cw*.08,size*(.16+row*.28),cw*.84,size*.22);
    }
  }
  return canvas;
}
// Limit only spectator tags owned by this module; never hide participants.
export function nearestSpectators(rows,centre,tier,out=[]) {
  out.length=0;for(const row of rows)if(!row.participant)out.push(row);
  out.sort((a,b)=>(a.x-centre.x)**2+(a.z-centre.z)**2-((b.x-centre.x)**2+(b.z-centre.z)**2));
  if(tier<=1)out.length=Math.min(out.length,16);return out;
}
export function createStage(env) {
  const {ctx,content,tier=1,penalty=false,lang='vi'}=env,scene=env.scene||ctx.scene;
  const root=new THREE.Group();root.name='match4v4';const matches=new Map();
  let remoteSeats=0;
  let built=false,disposed=false,atlas=null,plain=null,panel=null,staticParts=null,installed=false;
  const resources=new Set(),matrix=new THREE.Matrix4(),dummy=new THREE.Object3D(),color=new THREE.Color();
  const scratch=new THREE.Vector3(),end=new THREE.Vector3(),up=new THREE.Vector3(0,1,0);
  const stats={built:false,calls:0,triangles:0,poseCpuMs:0,textures:0,geometries:0,tier};
  const own=v=>(resources.add(v),v);
  const material=(c)=>own(new THREE.MeshBasicMaterial({color:c}));
  const place=(mesh,i,x,y,z,sx,sy,sz,yaw=0,c=0xffffff)=>{
    dummy.position.set(x,y,z);dummy.rotation.set(0,yaw,0);dummy.scale.set(sx,sy,sz);dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix);mesh.setColorAt(i,color.setHex(c));
  };
  function cushions(){if(!staticParts)return;let index=0;
    for(const d of DUGOUTS)for(const s of d.seats){const scale=remoteSeats&(1<<s.index)?0:1;
      place(staticParts,index++,s.x,DUGOUT_SEAT_TOP-.04,s.z,.79*scale,.08*scale,.59*scale,FIELD.th,s.team?BLUE:RED);
      if(s.captain)place(staticParts,index++,s.x,DUGOUT_SEAT_TOP-.065,s.z,.86*scale,.025*scale,.66*scale,FIELD.th,GOLD);
    }staticParts.instanceMatrix.needsUpdate=true;
  }
  function build() {
    if(built||disposed)return;built=true;stats.built=true;scene.add(root);
    staticParts=new THREE.InstancedMesh(own(new THREE.BoxGeometry(1,1,1)),material(0xffffff),15);staticParts.count=0;staticParts.frustumCulled=false;
    for(const d of DUGOUTS)for(const s of d.seats){place(staticParts,staticParts.count++,s.x,DUGOUT_SEAT_TOP-.04,s.z,.79,.08,.59,FIELD.th,s.team?BLUE:RED);
      if(s.captain)place(staticParts,staticParts.count++,s.x,DUGOUT_SEAT_TOP-.065,s.z,.86,.025,.66,FIELD.th,GOLD);}
    for(const du of [-1.15,1.15]){const p=toWorld(NOTICEBOARD.u+du,NOTICEBOARD.d);place(staticParts,staticParts.count++,p.x,3,p.z,.07,2,.07,FIELD.th,0x526577);}
    place(staticParts,staticParts.count++,NOTICEBOARD.x,3.65,NOTICEBOARD.z,3.2,1.65,.14,FIELD.th,0x526577);root.add(staticParts);
    plain=material(0xaab9ac);
    const canvas=globalThis.document?.createElement('canvas');
    if(canvas?.getContext){paintGuideAtlas(canvas,{...content,lang,penalty,tier});const texture=own(new THREE.CanvasTexture(canvas));texture.colorSpace=THREE.SRGBColorSpace;
      atlas=own(new THREE.MeshBasicMaterial({map:texture,side:THREE.DoubleSide}));stats.textures=1;}
    panel=new THREE.Mesh(own(new THREE.PlaneGeometry(3.08,1.55)),atlas||plain);panel.position.set(NOTICEBOARD.x,3.65,NOTICEBOARD.z);panel.rotation.y=NOTICEBOARD.yaw;
    panel.position.x+=Math.sin(NOTICEBOARD.yaw)*.085;panel.position.z+=Math.cos(NOTICEBOARD.yaw)*.085;root.add(panel);
    cushions();installed=true;env.onBuild?.(env);for(const m of matches.values())buildMatch(m);count();
  }
  function bakedNpc() {
    // Reuse the project's compatibility humanoid used by npc4. Bake its pull
    // pose once; all neighbours share this geometry and one instanced draw.
    const rig=makeHumanoid({shirt:0x96a3ab,shorts:0x34455b});rig.armL.rotation.x=-1.15;rig.armR.rotation.x=-1.15;
    rig.foreL.rotation.x=-.8;rig.foreR.rotation.x=-.8;rig.group.updateMatrixWorld(true);rig.mesh.skeleton.update();
    const geometry=rig.mesh.geometry.clone(),p=geometry.attributes.position;
    for(let i=0;i<p.count;i++){scratch.fromBufferAttribute(p,i);rig.mesh.applyBoneTransform(i,scratch);p.setXYZ(i,scratch.x,scratch.y,scratch.z);}
    geometry.computeVertexNormals();rig.mesh.geometry.dispose();rig.mesh.skeleton.dispose();rig.blob.geometry.dispose();rig.blob.material.dispose();rig.disposeHelmet?.();return own(geometry);
  }
  function buildMatch(m) {
    if(m.group)return;const group=m.group=new THREE.Group();root.add(group);const g=PLACES[m.start.slot];
    const ropeSegments=tier<2?24:48;
    const rope=m.rope=new THREE.InstancedMesh(own(new THREE.CylinderGeometry(1,1,1,tier<2?5:8)),material(0xd0ac73),ropeSegments);rope.frustumCulled=false;group.add(rope);
    m.decals=new THREE.InstancedMesh(own(new THREE.BoxGeometry(1,1,1)),material(0xffffff),2);
    for(let i=0;i<2;i++){const p=toWorld(g.centre.u+(i?2:-2),0);place(m.decals,i,p.x,2.018,p.z,.08,.015,8,FIELD.th);}group.add(m.decals);
    m.rings=new THREE.InstancedMesh(own(new THREE.RingGeometry(.32,.41,tier<2?12:24)),material(0xffffff),8);m.rings.material.side=THREE.DoubleSide;
    m.marker=new THREE.Mesh(own(new THREE.BoxGeometry(.16,.28,.16)),material(RED));group.add(m.rings,m.marker);
    m.npc=new THREE.InstancedMesh(bakedNpc(),own(new THREE.MeshLambertMaterial({vertexColors:true})),8);m.npc.frustumCulled=false;group.add(m.npc);
    m.ropeN=ropeSegments;updateMatch(m,m.now||m.start.startAt);
  }
  function updateMatch(m,now) {
    if(!m.group)return;const g=PLACES[m.start.slot],mark=(m.vals?.[3]||0)/1000;
    for(let team=0;team<2;team++){
      let t0=m.vals?fromLo32(m.vals[11+team],now):m.start.startAt+1000,period=TUG.periods[m.vals?.[5+team]??1];
      if(m.vals&&m.vals[7+team]>=0&&now>=fromLo32(m.vals[9+team],now)){t0=fromLo32(m.vals[9+team],now);period=TUG.periods[m.vals[7+team]];}
      m.pulses[team]=Math.max(0,1-((now-t0)%period+period)%period/260);
    }
    const cu=g.centre.u+mark;m.marker.position.set(FIELD.x+C*cu,2.84,FIELD.z-S*cu);
    for(let i=0;i<m.ropeN;i++){
      const a=-8+16*i/m.ropeN,b=-8+16*(i+1)/m.ropeN;
      const au=g.centre.u+a+mark,bu=g.centre.u+b+mark,px=FIELD.x+C*au,pz=FIELD.z-S*au,qx=FIELD.x+C*bu,qz=FIELD.z-S*bu;
      const ya=2.94-.18*(1-(a/8)**2),yb=2.94-.18*(1-(b/8)**2);
      dummy.position.set((px+qx)/2,(ya+yb)/2,(pz+qz)/2);end.set(qx-px,yb-ya,qz-pz);const length=end.length();end.normalize();dummy.quaternion.setFromUnitVectors(up,end);
      dummy.scale.set(.035,length+.01,.035);dummy.updateMatrix();m.rope.setMatrixAt(i,dummy.matrix);
    }
    m.npc.count=0;const judg=m.vals?.[16]>>>0;
    for(let i=0;i<8;i++){
      const s=g.teams[i>>2][i%4],u=s.u+mark*.35,px=FIELD.x+C*u+S*s.d,pz=FIELD.z-S*u+C*s.d,brace=!!(judg&(1<<(16+i)));
      dummy.position.set(px,2.03,pz);dummy.rotation.set(-Math.PI/2,0,0);dummy.scale.set(1,1,1);dummy.updateMatrix();m.rings.setMatrixAt(i,dummy.matrix);m.rings.setColorAt(i,color.setHex(i<4?RED:BLUE));
      if((m.start.npcMask|m.proxyMask)&(1<<i)){
        const seed=(Math.imul(m.start.seed,i+11)>>>0),pulse=m.pulses[i>>2];
        dummy.position.set(px,2,pz);dummy.rotation.set(brace?-.19:-.08-pulse*.14,s.yaw,0);dummy.scale.setScalar(.94+(seed%9)*.015);dummy.updateMatrix();
        m.npc.setMatrixAt(m.npc.count,dummy.matrix);m.npc.setColorAt(m.npc.count++,color.setHSL((seed%360)/360,.18,.62));
      }
    }
    m.rope.instanceMatrix.needsUpdate=true;m.rings.instanceMatrix.needsUpdate=true;m.npc.instanceMatrix.needsUpdate=true;
  }
  function count(){let calls=0,triangles=0;root.traverse(o=>{if(o.isMesh&&o.visible){calls++;triangles+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3*(o.isInstancedMesh?o.count:1);}});Object.assign(stats,{calls,triangles,geometries:[...resources].filter(r=>r.isBufferGeometry).length});}
  function releaseMatch(m){if(!m.group)return;const local=new Set();m.group.traverse(o=>{if(o.isMesh){local.add(o.geometry);local.add(o.material);if(o.isInstancedMesh)o.dispose();}});for(const r of local){r.dispose();resources.delete(r);}root.remove(m.group);m.group=null;count();}
  function release(){for(const m of matches.values())releaseMatch(m);staticParts?.dispose();staticParts=null;root.clear();scene.remove(root);for(const r of resources)r.dispose();resources.clear();built=false;stats.built=false;stats.calls=stats.triangles=stats.textures=stats.geometries=0;if(installed)env.onRelease?.();installed=false;}
  const api={
    // The remote API exposes no reversible rig/seat offset. Hide only our own
    // cushion under a confirmed remote human; never change that actor or its
    // shared block state. Free/local cushions and the original city chairs stay owned by their modules.
    lobby(rows,myId){remoteSeats=0;for(let i=0;i<rows.length;i++)if(rows[i].occupied&&rows[i].netId&&rows[i].netId!==myId)remoteSeats|=1<<i;cushions();},
    frame(pos,now){if(disposed)return;const distance=Math.hypot(pos.x-FIELD.x,pos.z-FIELD.z);if(!built&&distance<=220)build();else if(built&&distance>260)release();
      if(!built)return;panel.material=Math.hypot(pos.x-NOTICEBOARD.x,pos.z-NOTICEBOARD.z)<=15?(atlas||plain):plain;
      const at=performance.now();for(const m of matches.values())updateMatch(m,now);stats.poseCpuMs=performance.now()-at;},
    start(start){if(start.mode!==1)return;const old=matches.get(start.matchRef);if(old)releaseMatch(old);const m={start,group:null,vals:null,pulses:[0,0],proxyMask:0};matches.set(start.matchRef,m);if(built)buildMatch(m);count();},
    event(ref,vals){const m=matches.get(ref),[code,seat]=vals;if(!m||!Number.isInteger(seat)||seat<0||seat>7)return;
      if(code===E.MATE_LOST)m.proxyMask|=1<<seat;else if(code===E.MATE_BACK)m.proxyMask&=~(1<<seat);else return;
      updateMatch(m,m.now??m.start.startAt);count();},
    tick(ref,vals,now){const m=matches.get(ref);if(m){m.vals=vals;m.now=now;}},
    end(ref){const m=matches.get(ref);if(m){releaseMatch(m);matches.delete(ref);}},
    stats:()=>({...stats,matches:matches.size}),get root(){return root;},dispose(){if(disposed)return;disposed=true;release();matches.clear();}
  };return api;
}
