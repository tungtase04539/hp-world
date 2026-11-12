import { subsystemOf, RULES } from '../subsys.js';
import { LAMP_TYPES } from './lamps.js';
const HALOGEN=Object.freeze({id:'V_HEAD_HALOGEN',color:LAMP_TYPES.V_HEAD_HALOGEN.color,cct:LAMP_TYPES.V_HEAD_HALOGEN.cct});
const LED=Object.freeze({id:'V_HEAD_LED',color:LAMP_TYPES.V_HEAD_LED.color,cct:LAMP_TYPES.V_HEAD_LED.cct});
/** Permutation of the 256 kit seeds: 154 halogen / 102 LED (XD6 §7.1). */
export function headlightClassFor(seed){return (((seed&255)*149+37)&255)<Math.round(256*LAMP_TYPES.V_HEAD_HALOGEN.share)?HALOGEN:LED;}
/** Read-only local +Z vehicle matrices (models_kit convention). No renderer,
 * timers or browser globals are touched, including at module import. */
export function createHeadlights({profile,classFor=headlightClassFor}={}){
 const id=typeof profile==='string'?profile:profile?.id;
 if(!['T3','T2','T2M','T1','T0'].includes(id))throw Error('xb4c: unknown headlight profile '+id);
 // PROVISIONAL (XB10/XH1): dynamic sizes 256/256/128 and 96/64/32 vehicles.
 const cap=({T3:96,T2:64,T2M:32,T1:0,T0:0})[id],radius=120,size=({T3:256,T2:256,T2M:128,T1:0,T0:0})[id];
 const sources=[],meshes=[],candidates=Array.from({length:cap},()=>({})),pool=Array.from({length:cap*2},()=>({}));let scene=null,disposed=false,frames=0,visited=0,selected=0;
 function setScene(next){if(disposed)throw Error('xb4c: disposed headlights');scene=next;meshes.length=0;if(!cap||!scene)return;
  scene.traverse(o=>{if(!o.isInstancedMesh||!o.geometry?.attributes?.aOpt||/walk|ped|shadow/i.test(o.name))return;
   const classified=subsystemOf(o),named=RULES.some(([sys,re])=>sys==='traffic'&&re.test(`${o.name||''} ${o.parent?.name||''}`));
   if(classified==='traffic'||(classified==='other'&&named))meshes.push(o);
  });
 }
 // Discovery stays explicit; cached meshes must still belong to the visible scene.
 function visibleInScene(mesh){
  for(let ancestor=mesh;ancestor;ancestor=ancestor.parent){
   if(ancestor.visible===false)return false;if(ancestor===scene)return true;
  }return false;
 }
 function update(frame={}){
  if(disposed)throw Error('xb4c: disposed headlights');if(frame.scene!==undefined&&frame.scene!==scene)setScene(frame.scene);sources.length=0;selected=0;visited=0;frames++;
  if(!cap||(frame.night??1)<=0)return sources;
  const pos=frame.playerPos??frame.camera?.position??{x:0,z:0};let worst=0;
  for(const mesh of meshes){if(!visibleInScene(mesh))continue;const a=mesh.instanceMatrix.array,w=mesh.matrixWorld.elements,opt=mesh.geometry.attributes.aOpt;
   for(let i=0;i<Math.min(mesh.count,opt.count);i++){
    visited++;const k=i*16,lx=a[k+12],ly=a[k+13],lz=a[k+14],x=w[0]*lx+w[4]*ly+w[8]*lz+w[12],y=w[1]*lx+w[5]*ly+w[9]*lz+w[13],z=w[2]*lx+w[6]*ly+w[10]*lz+w[14],d2=(x-pos.x)**2+(z-pos.z)**2;
    if(d2>radius*radius||!Number.isFinite(d2))continue;
    const dx=w[0]*a[k+8]+w[4]*a[k+9]+w[8]*a[k+10],dz=w[2]*a[k+8]+w[6]*a[k+9]+w[10]*a[k+10],len=Math.hypot(dx,dz);if(len<1e-8)continue;
    let slot;if(selected<cap)slot=selected++;else{if(d2>=candidates[worst].d2)continue;slot=worst;}
    Object.assign(candidates[slot],{mesh,index:i,x,y,z,dirX:dx/len,dirZ:dz/len,d2,seed:Math.floor(opt.getX(i)/8192)&255});
    worst=0;for(let j=1;j<selected;j++)if(candidates[j].d2>candidates[worst].d2)worst=j;
   }
  }
  for(let i=0;i<selected;i++){
   const c=candidates[i],klass=classFor(c.seed),head=pool[i*2],tail=pool[i*2+1];if(!['V_HEAD_HALOGEN','V_HEAD_LED'].includes(klass?.id))throw Error('xb4c: invalid headlight class');
   // PROVISIONAL (XB10/XH1): combined head at +1m, tail at -1m, .65m high.
   Object.assign(head,{id:`head:${c.mesh.uuid}:${c.index}`,type:klass.id,x:c.x+c.dirX,y:c.y+.65,z:c.z+c.dirZ,dirX:c.dirX,dirZ:c.dirZ,seed:c.seed,color:klass.color,intensity:1,on:true});
   Object.assign(tail,{id:`tail:${c.mesh.uuid}:${c.index}`,type:'V_TAIL',x:c.x-c.dirX,y:c.y+.65,z:c.z-c.dirZ,dirX:-c.dirX,dirZ:-c.dirZ,seed:c.seed,intensity:1,on:true});sources.push(head,tail);
  }return sources;
 }
 return {sources,setScene,update,info:()=>({profile:id,cap,radiusM:radius,size}),stats:()=>({frames,visited,selected,splats:sources.length}),dispose(){disposed=true;scene=null;meshes.length=0;sources.length=0;}};
}
