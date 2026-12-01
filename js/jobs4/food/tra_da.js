import * as THREE from 'three';
import {replayTraDa} from '../../shared/v2/jobs/food/tra_da.js';
import {mountFoodControls} from './phu_bep.js';
import {createFoodPresentation} from './presentation.js';
import {foodBatch,foodSegments,ownFoodObject} from './servings.js';
import {checkFoodBudget} from './kitchen_line.js';

// Pair-local presentation adapter. The host passes the same ports as G4b;
// its look table and presentation implementation remain unchanged.
export const createTraDaPresentation=Object.freeze(input=>{
 const source=input?.look;
 if(!source?.stations?.rot_tra||!source?.stations?.pha_tra)return {ok:false,code:'food_presentation_ports_required'};
 const stations={...source.stations};
 for(const id of ['rot_tra','pha_tra'])stations[id]={...stations[id],dynamic:[],workRect:[.82,.62],camera:{...stations[id].camera,pitchDeg:-48,fovV:45}};
 const look={...source,stations},p=createFoodPresentation({...input,look});if(!p.ok)return p;
 const counter=buildCounter(look,input.profile);p.object.add(counter.object);
 let dead=false;
 const reserved=input.scene.userData.foodRoomBudget?.actors,actors={calls:Number.isFinite(reserved?.calls)?reserved.calls:0,triangles:Number.isFinite(reserved?.triangles)?reserved.triangles:0};
 const combinedBudget=()=>{
  if(dead)return p.budget;
  const b=p.budget,delta={...b.delta};for(const k of Object.keys(delta))delta[k]+=counter.stats[k]||0;
  return checkFoodBudget({look,profile:input.profile,delta,base:{calls:b.total.calls-b.delta.calls-actors.calls,triangles:b.total.triangles-b.delta.triangles-actors.triangles},actors});
 };
 if(!combinedBudget().ok){counter.dispose();p.dispose();return {ok:false,code:'food_budget_exceeded'};}
 // Keep live getters (state/layout/budget) instead of copying a stale snapshot.
 return Object.create(p,{
  setStation:{value(id,anchor={}){
   if(dead)return {ok:false,code:'disposed'};
   if(!['rot_tra','pha_tra'].includes(id))return {ok:false,code:'unknown_station'};
   const result=p.setStation(id,anchor);if(result.ok&&['rot_tra','pha_tra'].includes(id)){
    counter.object.position.set(anchor.x??0,(anchor.y??0)+stations[id].surfaceH,anchor.z??0);counter.object.rotation.y=anchor.yaw??0;
   }
   return result;
  }},
  addServing:{value(foodId,lookName){
   const handle=p.addServing(foodId,lookName);if(handle.ok===false)return handle;
   if(!combinedBudget().ok){p.removeServing(handle);return {ok:false,code:'food_budget_exceeded'};}return handle;
  }},
  dispose:{value(){if(dead)return;dead=true;counter.dispose();p.dispose();}},
  // Diagnostics used by the host and QA include every owned counter mesh.
  budget:{get:combinedBudget},counterStats:{value:Object.freeze({...counter.stats})},
  look:{value:look}
 });
});

function buildCounter(look,profile){
 const c=look.materials.colours,t=look.tokens,n=foodSegments(profile),b={metal:foodBatch(),wood:foodBatch(),matte:foodBatch()};
 // Same inox / warm timber / tile palette and material classes as phu_bep.
 b.wood.box([.82,.035,.62],[0,-.0175,0],c['wd.light']);
 b.wood.box([.8,.18,.58],[0,-.125,0],c['wd.mid']);
 for(const x of [-.2,.2]){b.wood.box([.38,.15,.016],[x,-.12,.299],c['wd.mid']);b.metal.box([.075,.012,.012],[x,-.07,.313],c['m.alu']);}
 b.matte.box([.82,.40,.016],[0,.20,-.302],'#F4F1EA');
 for(let i=-3;i<=3;i++)b.matte.box([.002,.40,.001],[i*.1,.20,-.293],c['m.inox']);
 for(const y of [.1,.2,.3])b.matte.box([.82,.002,.001],[0,y,-.293],c['m.inox']);
 b.wood.box([.82,.018,.12],[0,.245,-.245],c['wd.light']);
 for(const x of [-.32,.32])b.metal.box([.018,.08,.08],[x,.20,-.26],c['m.alu']);
 // Tea kettle sits left of the serving, including its handle and spout.
 b.metal.add(new THREE.CylinderGeometry(.07,.085,.14,n),c['m.inox'],[-.23,.07,-.035]);
 b.metal.add(new THREE.CylinderGeometry(.076,.076,.012,n),c['m.alu'],[-.23,.146,-.035]);
 b.wood.blob([.018,.013,.018],[-.23,.161,-.035],c['wd.dark'],n);
 b.metal.add(new THREE.TorusGeometry(.06,.009,4,n,Math.PI),c['m.black'],[-.23,.14,-.035]);
 b.metal.add(new THREE.CylinderGeometry(.012,.026,.085,n),c['m.inox'],[-.133,.09,-.035],[1,1,1],[0,0,-Math.PI/3]);
 // Open ice tub: four separate walls and nine cubes, with clear space at x=0.
 b.metal.box([.23,.012,.23],[.23,.006,.005],c['m.steel']);
 for(const x of [.12,.34])b.metal.box([.01,.10,.23],[x,.06,.005],c['m.inox']);
 for(const z of [-.105,.115])b.metal.box([.21,.10,.01],[.23,.06,z],c['m.inox']);
 for(let i=0;i<9;i++)b.matte.box([.047,.048,.047],[.23+(i%3-1)*.062,.077+(i%2)*.012,.005+(Math.floor(i/3)-1)*.062],t['fd.da'],[.08*(i%2),i*.21,.08]);
 b.metal.box([.065,.009,.08],[.23,.125,.135],c['m.alu'],[.2,0,0]);
 b.wood.box([.018,.014,.085],[.23,.111,.211],c['wd.dark'],[.2,0,0]);
 // A small saucer grounds the upright G4b serving at its original centre.
 b.matte.disc(.064,.003,c['g.tint'],n);
 for(const [i,x] of [-.24,0,.24].entries()){
  b.matte.add(new THREE.CylinderGeometry(.035,.035,.075,n),[t['fd.tra'],t['fd.toi'],t['fd.rau_song']][i],[x,.292,-.24]);
  b.metal.add(new THREE.CylinderGeometry(.038,.038,.008,n),c['m.alu'],[x,.334,-.24]);
 }
 const object=new THREE.Group();object.name='food-tea-counter';const geometries=[],materials=[];
 for(const [kind,batch] of Object.entries(b)){
  const geometry=batch.finish(),material=kind==='metal'?new THREE.MeshStandardMaterial({vertexColors:true,roughness:.42,metalness:.55,envMapIntensity:.35}):kind==='wood'?new THREE.MeshStandardMaterial({vertexColors:true,roughness:.72}):new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide});
  const mesh=new THREE.Mesh(geometry,material);mesh.name='tea-counter:'+kind;object.add(mesh);geometries.push(geometry);materials.push(material);
 }
 return ownFoodObject(object,{geometries,materials,textures:[]});
}

export const mountTraDa=Object.freeze(options=>mountFoodControls(options,replayTraDa,'tra_da'));
