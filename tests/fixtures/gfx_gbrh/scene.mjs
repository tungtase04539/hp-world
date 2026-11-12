import * as THREE from 'three';
import {empty,sign,rendererDouble,libraryDouble} from '../gfx_xb5b6/scene.mjs';
import {recording} from '../gfx_xb5b7/recording.mjs';

export const camera=(cell=0)=>({position:{x:cell*900+24,y:4,z:24}});
export function planFor({cells=64,segments=2800,signs=8,spacing=900}={}){
 const plan=empty('T1');
 for(let i=0;i<cells;i++){
  const x=i*spacing+24,cell=Math.floor(x/300)+':0',pts=[];
  for(let j=0;j<=segments;j++)pts.push(x+10*j/segments,7-Math.sin(j/segments*Math.PI),24);
  plan.wires.push({id:'wire/'+i,kind:'span',cell,d:.02,pts});
  for(let j=0;j<signs;j++)plan.signs.push({...sign('lightbox',x+j,5,24),id:'sign/'+i+'/'+j,cell});
 }
 return plan;
}
export function environment({upload,fontGate}={}){
 const renderer=rendererDouble(),shared=libraryDouble('T1'),record=recording({upload,fontGate}),entries=new Set();
 return {renderer,record,shared,entries,options:{renderer,...shared,signs:{...record.options,autoSchedule:true},
  registerWarm(entry){entries.add(entry);return ()=>entries.delete(entry);}}};
}
export const turn=()=>new Promise(resolve=>setTimeout(resolve,1));
export async function settled(api,view=camera()){
 const end=Date.now()+10000;
 while(Date.now()<end){
  api.update(view);const s=api.frameStats();if(s.failure)throw Error(s.failure.message);
  if(s.ready&&s.residency&&s.residency.pendingCells===0&&s.residency.pendingPages===0)return s;
  await turn();
 }
 throw Error('Fixture residency did not settle');
}
export function measuredGeometry(meshes){
 return meshes.reduce((n,m)=>n+Object.values(m.geometry.attributes).reduce((a,b)=>a+b.array.byteLength,0)+(m.geometry.index?.array.byteLength??0)+(m.instanceMatrix?.array.byteLength??0),0);
}
export function perspective(cell=0){const c=new THREE.PerspectiveCamera();c.position.set(cell*900+24,4,24);c.lookAt(cell*900+50,4,24);return c;}
