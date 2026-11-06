// Original procedural D5 workshop. Own resources only; XB3 materials are injected.
import * as THREE from 'three';
import {mergeGeometries}from 'three/addons/utils/BufferGeometryUtils.js';
import {createPortProps}from './props.js';
import {PORT_DESIGN}from '../../shared/v2/jobs/port/design.js';
import {freezeData}from '../../shared/v2/econ.js';
import {weldPoint}from '../../shared/v2/jobs/port/weld_physics.js';
export const createWelderProps=Object.freeze(({profile='T1',design=PORT_DESIGN,materialFactory,task,reducedMotion=false}={})=>{
 if(!design.budgets.classes.profiles.includes(profile))throw TypeError('invalid_profile');
 const root=new THREE.Group();root.name='welder-workshop';
 const common=createPortProps({profile,design,materialFactory});root.add(common.root);
 const ownG=new Set(),ownM=new Set(),batches=new Map(),colours=design.props.colours;
 const rig=design.props.props.weld_rig,low=['T0','T1'].includes(profile),segments=profile==='T0'?4:low?6:8;
 let disposed=false;
 function keep(g){ownG.add(g);return g;}
 function colourGeometry(g,colour){const c=new THREE.Color(colour),a=new Float32Array(g.attributes.position.count*3);for(let i=0;i<a.length;i+=3){a[i]=c.r;a[i+1]=c.g;a[i+2]=c.b;}g.setAttribute('color',new THREE.BufferAttribute(a,3));return g;}
 function add(g,position,colour,curtain=false,rotation){
  if(rotation)g.rotateZ(rotation);g.translate(...position);colourGeometry(g,colours[colour]??colour);
  const key=curtain&&!low?'curtain':'rig';if(!batches.has(key))batches.set(key,[]);batches.get(key).push(g);
 }
 const box=(size,p,c='wr.plate',curtain=false)=>add(new THREE.BoxGeometry(...size),p,c,curtain);
 const cyl=(r,height,p,c='wr.cyl_grey')=>add(new THREE.CylinderGeometry(r,r,height,segments),p,c);
 common.quay({lengthM:4,widthM:3,withFenders:false});
 box([1.5,.05,.8],[0,.825,0]);for(const x of[-.65,.65])for(const z of[-.3,.3])box([.05,.8,.05],[x,.4,z]);
 box([.6,.5,.35],[-1.1,.4,.3],'wr.machine');box([.7,.04,.45],[-1.1,.12,.3],'wr.machine');
 for(const x of[-1.35,-.85])cyl(.09,.05,[x,.1,.3],'wr.cable_black');
 cyl(.115,1.4,[-1.1,.7,.75]);box([.6,.04,.04],[-1.1,1,.5]);
 box([1.5,.012,1],[0,.856,0]);box([1.5,.012,1],[0,1.906,0]);
 for(const x of[-.85,.85])box([.06,1.9,.06],[x,.95,0]);box([1.8,.06,.06],[0,1.96,0]);
 const pipe=new THREE.CylinderGeometry(.15,.15,1.2,segments,1,true);pipe.rotateZ(Math.PI/2);add(pipe,[.1,1.05,.9],'wr.plate');
 for(const x of[-.4,.6]){box([.5,.04,.4],[x,.12,.9]);box([.05,.8,.05],[x,.5,.9]);}
 for(const [x,z,rot]of[[0,-1.2,0],[-1.7,0,Math.PI/2],[1.7,0,Math.PI/2]]){
  const screen=new THREE.BoxGeometry(1.8,1.9,.015);screen.rotateY(rot);add(screen,[x,.95,z],'wr.screen_red',true);
 }
 box([.3,.07,.07],[.35,.94,.2],'wr.cable_black');box([.1,.04,.08],[.65,.91,.25],'wr.cable_black');
 box([.3,.12,.1],[-.5,.93,.2],'wr.machine');box([.3,.03,.03],[-.5,.95,.15],'wr.cyl_grey');
 box([3.5,.07,2.5],[0,2.25,0],'wr.machine');box([1.2,.03,.03],[0,2.16,-.3],'wr.arc');
 if(profile!=='T0')for(const z of[.2,.3]){
  const points=Array.from({length:9},(_,i)=>new THREE.Vector3(-1.1+i*.18,.08+.7*(i/8)**2,z));
  const g=new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points),8,.008,low?3:4,false);add(g,[0,0,0],z===.2?'wr.cable_red':'wr.cable_black');
 }
 for(const [kind,list]of batches){
  const g=keep(mergeGeometries(list));for(const part of list)part.dispose();
  const id=kind==='curtain'?'fabric.tarp_plastic':'metal.steel_painted',token=design.materials[id];
  const offered=materialFactory?.({id,profile,token,vertexColors:true,map:null});
  if(materialFactory&&!offered?.material?.isMaterial)throw TypeError('invalid_material_factory');
  const m=offered?.material??new THREE.MeshStandardMaterial({vertexColors:true,roughness:(token.roughness[0]+token.roughness[1])/2,metalness:token.metalness,side:THREE.FrontSide,transparent:kind==='curtain',opacity:kind==='curtain'?.55:1});
  if(!offered||offered.owned===true)ownM.add(m);
  const mesh=new THREE.Mesh(g,m);mesh.name=kind;root.add(mesh);
 }
 const maxLength=Math.max(0,...(task?.seams??[]).map(s=>s.lengthCm))/100;
 const spacing=profile==='T0'?.1:profile==='T1'?.01:.005; // D5 5mm ribbon; lower profiles cut detail to the prop ceiling.
 const count=Math.ceil(maxLength/spacing),positions=new Float32Array(count*18),cs=new Float32Array(count*18);
 const beadG=keep(new THREE.BufferGeometry());beadG.setAttribute('position',new THREE.BufferAttribute(positions,3));beadG.setAttribute('color',new THREE.BufferAttribute(cs,3));
 let normalMap=null;
 if(!low){const pixels=new Uint8Array(64*64*4);for(let y=0;y<64;y++)for(let x=0;x<64;x++){const i=(y*64+x)*4;pixels[i]=128;pixels[i+1]=128+Math.round(30*Math.sin(y/64*Math.PI*8));pixels[i+2]=250;pixels[i+3]=255;}
  normalMap=new THREE.DataTexture(pixels,64,64);normalMap.needsUpdate=true;
 }
 const normals=new Float32Array(count*18);for(let i=1;i<normals.length;i+=3)normals[i]=1;beadG.setAttribute('normal',new THREE.BufferAttribute(normals,3));
 const beadM=new THREE.MeshStandardMaterial({vertexColors:true,side:THREE.DoubleSide,normalMap,roughness:.65,metalness:.4});ownM.add(beadM);
 const bead=new THREE.Mesh(beadG,beadM);bead.name='cooling-bead';bead.frustumCulled=false;root.add(bead);
 const maxParticles=profile==='T0'?0:Math.ceil(rig.sparks.perSec[profile]*rig.sparks.lifeS[1]);
 let sparks,particleG;
 if(maxParticles){particleG=keep(new THREE.BufferGeometry());particleG.setAttribute('position',new THREE.BufferAttribute(new Float32Array(maxParticles*3),3));
  const m=new THREE.PointsMaterial({color:colours['wr.bead_hot'],size:.012,transparent:true,opacity:.9,depthWrite:false});ownM.add(m);sparks=new THREE.Points(particleG,m);sparks.name='weld-sparks';sparks.frustumCulled=false;root.add(sparks);}
 let lamp;if(!low){lamp=new THREE.PointLight(colours['wr.arc'],0,3);lamp.name='job-arc-only';root.add(lamp);}
 const hot=new THREE.Color(colours['wr.bead_hot']),cool=new THREE.Color(colours['wr.bead_cool']);
 const lab=c=>{const l=Math.cbrt(.41222147*c.r+.53633254*c.g+.05144599*c.b),m=Math.cbrt(.2119035*c.r+.68069955*c.g+.10739696*c.b),s=Math.cbrt(.08830246*c.r+.28171884*c.g+.6299787*c.b);return [.21045426*l+.79361779*m-.00407205*s,1.9779985*l-2.42859221*m+.45059371*s,.02590404*l+.78277177*m-.80867577*s];};
 const labHot=lab(hot),labCool=lab(cool);
 const fromLab=v=>{const l=(v[0]+.39633778*v[1]+.21580376*v[2])**3,m=(v[0]-.10556135*v[1]-.06385417*v[2])**3,s=(v[0]-.08948418*v[1]-1.29148555*v[2])**3;return new THREE.Color().setRGB(Math.max(0,4.07674166*l-3.30771159*m+.23096993*s),Math.max(0,-1.268438*l+2.6097574*m-.3413194*s),Math.max(0,-.00419609*l-.70341861*m+1.7076147*s));};
 const update=(state,{arc=state?.arc,reduced=reducedMotion}={})=>{
  if(disposed||!state)return;
  const index=Math.min(state.seamIndex,task.seams.length-1),seam=task.seams[index],r=state.seams[index];let n=0;
  if(seam&&r)for(let j=0;j<count;j++){
   const cm=j*spacing*100;if(cm>=seam.lengthCm)break;
   const seg=r.segments[Math.floor(cm/10)];if(!seg?.ranges.some(([a,b])=>cm>=a-1e-6&&cm<b))continue;
   const a=weldPoint(task,index,cm,seg.offsetMm/10,state.rotationRad),b=weldPoint(task,index,Math.min(seam.lengthCm,cm+spacing*100),seg.offsetMm/10,state.rotationRad);
   const age=Math.max(0,Math.min(1,(state.atMs-(seg.lastWeldAtMs??0))/6000)),colour=fromLab(labHot.map((v,k)=>v+(labCool[k]-v)*age));
   const edge=(p,cm,side)=>{
    if(seam.kind==='pipe'){const angle=cm/seam.radiusCm+state.rotationRad;return [p.x+side*.005,p.y+Math.cos(angle)*.001,p.z+Math.sin(angle)*.001];}
    return [p.x,p.y+(seam.kind==='overhead'?-.001:.001),p.z+side*.005];
   };
   const al=edge(a,cm,-1),ar=edge(a,cm,1),bl=edge(b,Math.min(seam.lengthCm,cm+spacing*100),-1),br=edge(b,Math.min(seam.lengthCm,cm+spacing*100),1);
   const verts=[al,bl,ar,ar,bl,br];
   for(const v of verts){positions.set(v,n*3);cs.set([colour.r,colour.g,colour.b],n*3);n++;}
  }
  beadG.setDrawRange(0,n);beadG.attributes.position.needsUpdate=beadG.attributes.color.needsUpdate=true;
  const tip=seam?weldPoint(task,index,state.torch.x,state.torch.y,state.rotationRad):{x:0,y:1,z:0};
  if(lamp){lamp.position.set(tip.x,tip.y+.05,tip.z);lamp.intensity=arc?1:0;}
  if(sparks){const a=particleG.attributes.position.array,limit=arc?Math.min(maxParticles,reduced?8:maxParticles):0;
   for(let i=0;i<limit;i++){const life=rig.sparks.lifeS[0]+(i%6)/5*(rig.sparks.lifeS[1]-rig.sparks.lifeS[0]),t=((state.atMs/1000+i*.017)%life),angle=i*2.399963;
    a[i*3]=tip.x+Math.cos(angle)*t*.3;a[i*3+2]=tip.z+Math.sin(angle)*t*.3;
    const y=tip.y+t*.5-9.81*t*t/2;a[i*3+1]=!low&&y<0?-y*.2:Math.max(0,y);
   }
   particleG.setDrawRange(0,limit);particleG.attributes.position.needsUpdate=true;
  }
 };
 function stats(){
  let calls=0,tris=0;root.traverse(o=>{if(o.isMesh){calls++;tris+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3;}else if(o.isPoints)calls++;});
  return freezeData({profile,calls,tris,texMiB:normalMap?64*64*4/1048576:0,particles:maxParticles,lights:lamp?1:0,
   rigCalls:calls-common.stats().calls,rigTris:tris-common.stats().tris,common:common.stats(),g:null,disposed});
 }
 const dispose=()=>{if(disposed)return;disposed=true;common.dispose();for(const g of ownG)g.dispose();for(const m of ownM)m.dispose();normalMap?.dispose();root.removeFromParent();root.clear();};
 const budget=stats(),cap=design.budgets.classes.outdoor;
 if(budget.rigCalls>rig.calls||budget.rigTris>rig.tris[profile]||Object.keys(cap).some(k=>budget[k]>cap[k][profile])){dispose();throw RangeError('welder_scene_budget:'+JSON.stringify(budget));}
 return Object.freeze({root,update:Object.freeze(update),stats:Object.freeze(stats),dispose:Object.freeze(dispose)});
});
