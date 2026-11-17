import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { FIELD, PITCH, PENALTY, toWorld } from '../shared/match4v4/field.js';
import { PK } from '../shared/match4v4/penalty.js';

export const GOAL_BUDGET = Object.freeze({calls:4,lowNet:64,highNet:128,lineWidth:.12,ground:2,lowSegments:24,highSegments:48});
export function penaltyWorld(slot,p) {
  const f=PENALTY[slot],q=toWorld(f.goal.u-f.side*p.z,-f.side*p.x);
  return {x:q.x,y:GOAL_BUDGET.ground+p.y,z:q.z};
}
// Only the flag-gated penalty installation calls this builder. Four shared
// materials/draws cover BOTH goals, full solid markings, nets and both balls.
export function createPitchGoals({scene,tier=1,penalty=false}={}) {
  if(!penalty||!scene)return null;
  const root=new THREE.Group();root.name='m4-penalty-furniture';scene.add(root);
  const owned=new Set(),own=v=>(owned.add(v),v),white=new THREE.Color(0xf5f4e9);
  const parts=[],netParts=[],linePositions=[],dummy=new THREE.Object3D(),matrix=new THREE.Matrix4();
  const addCylinder=(a,b,r)=>{
    const from=new THREE.Vector3(a.x,a.y,a.z),to=new THREE.Vector3(b.x,b.y,b.z),dir=to.clone().sub(from);
    const g=new THREE.CylinderGeometry(r,r,dir.length(),tier<2?8:12,1);
    dummy.position.copy(from).add(to).multiplyScalar(.5);dummy.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),dir.normalize());dummy.scale.set(1,1,1);dummy.updateMatrix();g.applyMatrix4(dummy.matrix);parts.push(g);
  };
  const netPlane=(slot,corners,nx,ny)=>{
    const positions=[],uv=[],index=[];
    for(let iy=0;iy<=ny;iy++)for(let ix=0;ix<=nx;ix++){
      const a=ix/nx,b=iy/ny,p={};for(const k of ['x','y','z'])p[k]=(corners[0][k]*(1-a)+corners[1][k]*a)*(1-b)+(corners[2][k]*(1-a)+corners[3][k]*a)*b;
      const w=penaltyWorld(slot,p);positions.push(w.x,w.y,w.z);uv.push(a*nx,b*ny);
    }
    for(let iy=0;iy<ny;iy++)for(let ix=0;ix<nx;ix++){const a=iy*(nx+1)+ix,b=a+nx+1;index.push(a,b,a+1,a+1,b,b+1);}
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(index);g.computeVertexNormals();netParts.push(g);
  };
  const half=PK.width/2,top=PK.height,depth=-PK.depth;
  for(const f of PENALTY){
    for(const x of [-half-.06,half+.06])addCylinder(penaltyWorld(f.slot,{x,y:0,z:0}),penaltyWorld(f.slot,{x,y:top+.06,z:0}),.06);
    addCylinder(penaltyWorld(f.slot,{x:-half-.06,y:top+.06,z:0}),penaltyWorld(f.slot,{x:half+.06,y:top+.06,z:0}),.06);
    for(const x of [-half,half]){
      addCylinder(penaltyWorld(f.slot,{x,y:.03,z:0}),penaltyWorld(f.slot,{x,y:.03,z:depth}),.025);
      addCylinder(penaltyWorld(f.slot,{x,y:.03,z:depth}),penaltyWorld(f.slot,{x,y:top,z:depth}),.025);
    }
    addCylinder(penaltyWorld(f.slot,{x:-half,y:.03,z:depth}),penaltyWorld(f.slot,{x:half,y:.03,z:depth}),.025);
    const n=tier<2?GOAL_BUDGET.lowSegments:GOAL_BUDGET.highSegments,rows=tier<2?8:16;
    netPlane(f.slot,[{x:-half,y:0,z:depth},{x:half,y:0,z:depth},{x:-half,y:top,z:depth},{x:half,y:top,z:depth}],n,rows);
    netPlane(f.slot,[{x:-half,y:top,z:0},{x:half,y:top,z:0},{x:-half,y:top,z:depth},{x:half,y:top,z:depth}],n,4);
    for(const x of [-half,half])netPlane(f.slot,[{x,y:0,z:0},{x,y:0,z:depth},{x,y:top,z:0},{x,y:top,z:depth}],4,rows);
  }
  const frames=own(mergeGeometries(parts));parts.forEach(g=>g.dispose());
  const frameMesh=new THREE.Mesh(frames,own(new THREE.MeshLambertMaterial({color:white})));frameMesh.name='m4-goal-frames';root.add(frameMesh);
  const canvas=globalThis.document.createElement('canvas'),size=tier<2?GOAL_BUDGET.lowNet:GOAL_BUDGET.highNet;
  canvas.width=canvas.height=size;const ctx=canvas.getContext('2d');ctx.clearRect(0,0,size,size);ctx.strokeStyle='#e9ede5';ctx.lineWidth=Math.round(size*.08);
  ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(size,0);ctx.moveTo(0,0);ctx.lineTo(0,size);ctx.stroke();
  const texture=own(new THREE.CanvasTexture(canvas));texture.wrapS=texture.wrapT=THREE.RepeatWrapping;texture.colorSpace=THREE.SRGBColorSpace;texture.anisotropy=tier<2?1:4;
  const nets=own(mergeGeometries(netParts));netParts.forEach(g=>g.dispose());
  const netMesh=new THREE.Mesh(nets,own(new THREE.MeshBasicMaterial({map:texture,color:0xe8eee7,alphaTest:.05,side:THREE.DoubleSide})));netMesh.name='m4-goal-nets';root.add(netMesh);
  const rest=nets.attributes.position.array.slice(),C=Math.cos(FIELD.th),S=Math.sin(FIELD.th);
  function line(a,b,width=GOAL_BUDGET.lineWidth){
    const du=b.u-a.u,dd=b.d-a.d,length=Math.hypot(du,dd);if(length<1e-6)return;
    const u=-dd/length*width/2,d=du/length*width/2;
    const verts=[[a.u+u,a.d+d],[a.u-u,a.d-d],[b.u+u,b.d+d],[b.u-u,b.d-d]];
    for(const i of [0,1,2,2,1,3]){const w=toWorld(...verts[i]);linePositions.push(w.x,GOAL_BUDGET.ground+.035,w.z);}
  }
  const rectangle=(u0,u1,d0,d1)=>{const p=[{u:u0,d:d0},{u:u1,d:d0},{u:u1,d:d1},{u:u0,d:d1}];for(let i=0;i<4;i++)line(p[i],p[(i+1)%4]);};
  function arc(u,d,r,start=0,end=Math.PI*2,accept=()=>true){
    const steps=tier<2?64:128;
    for(let i=0;i<steps;i++){const a=start+(end-start)*i/steps,b=start+(end-start)*(i+1)/steps;
      const p={u:u+Math.cos(a)*r,d:d+Math.sin(a)*r},q={u:u+Math.cos(b)*r,d:d+Math.sin(b)*r};if(accept(p)&&accept(q))line(p,q);}
  }
  rectangle(-PITCH.halfLength,PITCH.halfLength,-PITCH.halfWidth,PITCH.halfWidth);
  line({u:0,d:-PITCH.halfWidth},{u:0,d:PITCH.halfWidth});arc(0,0,9.15);arc(0,0,.10,0,Math.PI*2);
  for(const f of PENALTY){
    for(const a of [f.area,f.goalArea])rectangle(a.u0,a.u1,a.d0,a.d1);
    arc(f.mark.u,0,f.arc.radius,0,Math.PI*2,p=>(p.u-f.goal.u)*(-f.side)>=f.area.depth);
    // Marks are filled discs, not hollow rings.
    for(let i=0;i<16;i++){const a=i/16*Math.PI*2,b=(i+1)/16*Math.PI*2;
      for(const [u,d]of [[f.mark.u,0],[f.mark.u+Math.cos(a)*.11,Math.sin(a)*.11],[f.mark.u+Math.cos(b)*.11,Math.sin(b)*.11]]){const w=toWorld(u,d);linePositions.push(w.x,GOAL_BUDGET.ground+.035,w.z);}}
  }
  for(const u of [-PITCH.halfLength,PITCH.halfLength])for(const d of [-PITCH.halfWidth,PITCH.halfWidth])arc(u,d,1,0,Math.PI*2,p=>Math.abs(p.u)<=PITCH.halfLength&&Math.abs(p.d)<=PITCH.halfWidth);
  const lines=own(new THREE.BufferGeometry());lines.setAttribute('position',new THREE.Float32BufferAttribute(linePositions,3));lines.computeVertexNormals();
  const lineMesh=new THREE.Mesh(lines,own(new THREE.MeshBasicMaterial({color:0xf3f3e5,side:THREE.DoubleSide,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1})));lineMesh.name='m4-full-solid-markings';root.add(lineMesh);
  const sphere=own(new THREE.IcosahedronGeometry(PK.radius,tier<2?1:2)),colours=[];
  for(let i=0;i<sphere.attributes.position.count;i++){const shade=Math.floor(i/3)%7===0?.76:1;colours.push(shade,shade,shade);}
  sphere.setAttribute('color',new THREE.Float32BufferAttribute(colours,3));
  const balls=own(new THREE.InstancedMesh(sphere,own(new THREE.MeshLambertMaterial({vertexColors:true})),2));balls.name='m4-generic-balls';balls.frustumCulled=false;root.add(balls);
  let disposed=false;
  function ball(slot,p,visible=true){const w=penaltyWorld(slot,p);matrix.makeTranslation(w.x,w.y,w.z);if(!visible)matrix.scale(new THREE.Vector3(0,0,0));balls.setMatrixAt(slot,matrix);balls.instanceMatrix.needsUpdate=true;}
  for(const f of PENALTY)ball(f.slot,{x:0,y:PK.radius,z:PK.spot});
  const impact=(slot,p,seconds)=>{
    if(disposed)return;const attr=nets.attributes.position,array=attr.array,f=PENALTY[slot],uGoal=f.goal.u+f.side*PK.depth;
    const strength=seconds<0||seconds>1.2?0:.38*Math.sin(Math.min(1,seconds/.32)*Math.PI/2)*Math.exp(-seconds*3);
    for(let i=0;i<array.length;i+=3){const dx=rest[i]-FIELD.x,dz=rest[i+2]-FIELD.z,u=C*dx-S*dz,d=S*dx+C*dz;
      if(Math.abs(u-uGoal)>.05)continue;
      const x=-f.side*d,y=rest[i+1]-GOAL_BUDGET.ground,bulge=strength*Math.exp(-((x-p.x)**2+(y-p.y)**2)*1.7);
      array[i]=rest[i]+C*f.side*bulge;array[i+2]=rest[i+2]-S*f.side*bulge;
    }attr.needsUpdate=true;
  };
  const stats=()=>({tier,calls:4,triangles:frames.index.count/3+nets.index.count/3+lines.attributes.position.count/3+sphere.attributes.position.count/3*2,
    textureBytes:size*size*4,textureBytesWithMipmaps:Math.ceil(size*size*4*4/3),netVertices:nets.attributes.position.count,markings:'full-solid',goals:2});
  return {root,ball,impact,stats,dispose(){if(disposed)return;disposed=true;scene.remove(root);for(const resource of owned)resource.dispose();owned.clear();root.clear();}};
}
